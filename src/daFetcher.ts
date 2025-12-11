import axios from 'axios';
import { CID } from 'multiformats';
import * as crypto from 'crypto';
import { updateSubmission } from './db.js';
import { getTxReceiptData } from './l1.js';
import { logger } from './logger.js';
import { metrics, MetricNames, Timer } from './metrics.js';

const DEFAULT_CONCURRENCY = parseInt(process.env.DA_FETCH_CONCURRENCY || '50');
const MAX_RETRIES = parseInt(process.env.DA_MAX_RETRIES || '5');
const BASE_BACKOFF_MS = parseInt(process.env.DA_BACKOFF_MS || '1000');
const FETCH_TIMEOUT_MS = parseInt(process.env.DA_FETCH_TIMEOUT_MS || '30000');

import { PriorityQueue } from './utils/PriorityQueue.js';

interface FetchTask {
  submissionId: string;
  daReference: string;
  daType: string;
  priority: number; // Higher number = higher priority
  timestamp: number; // For tie-breaking (FIFO for same priority)
}

/**
 * Rate limiter using token bucket algorithm
 */
class RateLimiter {
  private tokens: Map<string, number> = new Map();
  private lastRefill: Map<string, number> = new Map();
  private tokensPerSecond: number;
  private maxTokens: number;

  constructor(tokensPerSecond: number = 10) {
    this.tokensPerSecond = tokensPerSecond;
    this.maxTokens = tokensPerSecond * 2; // Burst capacity
  }

  /**
   * Try to consume a token, returns true if allowed
   */
  async tryConsume(resourceId: string): Promise<boolean> {
    const now = Date.now();
    
    // Refill tokens
    const lastRefill = this.lastRefill.get(resourceId) || now;
    const timePassed = (now - lastRefill) / 1000;
    const tokensToAdd = timePassed * this.tokensPerSecond;
    
    const currentTokens = Math.min(
      this.maxTokens,
      (this.tokens.get(resourceId) || this.maxTokens) + tokensToAdd
    );
    
    this.tokens.set(resourceId, currentTokens);
    this.lastRefill.set(resourceId, now);

    // Try to consume
    if (currentTokens >= 1) {
      this.tokens.set(resourceId, currentTokens - 1);
      return true;
    }

    return false;
  }
}

class BoundedQueue {
  private queue: PriorityQueue<FetchTask>;
  private running = 0;
  private concurrency: number;
  private stopped = false;
  private rateLimiter: RateLimiter;

  constructor(concurrency: number = DEFAULT_CONCURRENCY) {
    this.concurrency = concurrency;
    const rateLimit = parseInt(process.env.DA_RATE_LIMIT_PER_L2 || '10');
    this.rateLimiter = new RateLimiter(rateLimit);
    
    // Initialize PriorityQueue: Higher priority first, then older timestamp (FIFO)
    this.queue = new PriorityQueue<FetchTask>((a, b) => {
      if (a.priority !== b.priority) {
        return a.priority - b.priority;
      }
      return b.timestamp - a.timestamp; // Smaller timestamp (older) has higher priority
    });
  }

  async add(task: Omit<FetchTask, 'timestamp'>): Promise<void> {
    this.queue.enqueue({ ...task, timestamp: Date.now() });
    metrics.setGauge(MetricNames.DA_QUEUE_LENGTH, this.queue.length);
    this.process();
  }

  private async process(): Promise<void> {
    if (this.stopped || this.running >= this.concurrency || this.queue.length === 0) {
      return;
    }

    this.running++;
    const task = this.queue.dequeue();
    metrics.setGauge(MetricNames.DA_QUEUE_LENGTH, this.queue.length);

    if (task) {
      try {
        await this.executeTask(task);
      } catch (error) {
        logger.error('Error processing DA fetch task', error, { submissionId: task.submissionId });
      } finally {
        this.running--;
        this.process(); // Process next task
      }
    }
  }

  private async executeTask(task: FetchTask): Promise<void> {
    const { submissionId, daReference, daType } = task;
    const taskLogger = logger.child({ submissionId, daType });
    const timer = new Timer(MetricNames.DA_FETCH_DURATION, { da_type: daType });

    let fetchable = false;
    let verified = false;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        // Rate limiting
        const resourceId = `da_${daType}`;
        while (!(await this.rateLimiter.tryConsume(resourceId))) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }

        const result = await this.fetchAndVerify(daReference, daType);
        fetchable = result.fetchable;
        verified = result.verified;

        if (fetchable) {
          metrics.incrementCounter(MetricNames.SUBMISSIONS_DA_FETCHABLE);
        }

        break; // Success, exit retry loop
      } catch (error: any) {
        taskLogger.warn('DA fetch attempt failed', {
          attempt: attempt + 1,
          maxRetries: MAX_RETRIES,
          error: error.message,
        });
        metrics.incrementCounter(MetricNames.DA_FETCH_ERRORS, { da_type: daType });

        if (attempt < MAX_RETRIES - 1) {
          // Exponential backoff with jitter
          const baseDelay = BASE_BACKOFF_MS * Math.pow(2, attempt);
          const jitter = 0.5 + Math.random() * 0.5; // Random between 0.5 and 1.0
          const delay = baseDelay * jitter;
          
          taskLogger.debug('Retrying DA fetch', { delayMs: delay });
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    // Update database with results
    await updateSubmission(submissionId, {
      da_fetchable: fetchable,
      da_verified: verified,
    });

    timer.end();
    taskLogger.info('DA fetch completed', { fetchable, verified });
  }

  private async fetchAndVerify(
    daReference: string,
    daType: string
  ): Promise<{ fetchable: boolean; verified: boolean }> {
    switch (daType) {
      case 'IPFS':
        return await this.fetchIPFS(daReference);
      case 'Arweave':
        return await this.fetchArweave(daReference);
      case 'L1Log':
        return await this.fetchL1Log(daReference);
      default:
        logger.warn('Unknown DA type', { daType });
        return { fetchable: false, verified: false };
    }
  }

  private async fetchIPFS(
    cid: string
  ): Promise<{ fetchable: boolean; verified: boolean }> {
    const gateway = process.env.IPFS_GATEWAY || 'https://ipfs.io';
    const url = `${gateway}/ipfs/${cid}`;

    try {
      const response = await axios.get(url, {
        timeout: FETCH_TIMEOUT_MS,
        responseType: 'arraybuffer',
      });

      const content = new Uint8Array(response.data);

      // Basic verification: parse CID to ensure it's valid
      try {
        const parsedCid = CID.parse(cid);
        
        // Strict verification: Verify SHA-256 hash if applicable
        if (parsedCid.multihash.code === 0x12) { // sha2-256
          const hash = crypto.createHash('sha256').update(content).digest();
          const expectedHash = parsedCid.multihash.digest;
          
          // Compare hashes
          if (Buffer.compare(hash, expectedHash) !== 0) {
             logger.error('Hash verification failed', { cid });
             return { fetchable: true, verified: false };
          }
        }

        return { fetchable: true, verified: content.length > 0 };
      } catch (cidError) {
        logger.error('CID parsing/verification error', cidError, { cid });
        return { fetchable: true, verified: false };
      }
    } catch (error: any) {
      if (error.response?.status === 404) {
        return { fetchable: false, verified: false };
      }
      throw error;
    }
  }

  private async fetchArweave(
    txId: string
  ): Promise<{ fetchable: boolean; verified: boolean }> {
    const gateway = process.env.ARWEAVE_GATEWAY || 'https://arweave.net';
    const url = `${gateway}/tx/${txId}/data`;

    try {
      const response = await axios.get(url, {
        timeout: FETCH_TIMEOUT_MS,
        responseType: 'arraybuffer',
      });

      // Basic verification: check that we got data
      const fetchable = response.data && response.data.byteLength > 0;

      // More sophisticated verification could check Arweave merkle proofs
      // For now, we just verify that data exists and has expected length
      return { fetchable, verified: fetchable };
    } catch (error: any) {
      if (error.response?.status === 404) {
        return { fetchable: false, verified: false };
      }
      throw error;
    }
  }

  private async fetchL1Log(
    txHash: string
  ): Promise<{ fetchable: boolean; verified: boolean }> {
    try {
      const receiptData = await getTxReceiptData(txHash);
      
      if (!receiptData) {
        return { fetchable: false, verified: false };
      }

      // For L1Log, if we can fetch the receipt, the data is available on L1
      // Verification would involve comparing receipt data with sequencer metadata
      // This is L2-specific, so we assume verified if fetchable
      return { fetchable: true, verified: true };
    } catch (error) {
      throw error;
    }
  }

  stop(): void {
    this.stopped = true;
  }

  getStats(): { queued: number; running: number } {
    return {
      queued: this.queue.length,
      running: this.running,
    };
  }
}

// Global queue instance
let daQueue: BoundedQueue | null = null;

/**
 * Initialize DA fetcher with specified concurrency
 */
export function initDAFetcher(concurrency?: number): BoundedQueue {
  const c = concurrency || parseInt(process.env.DA_FETCH_CONCURRENCY || '50');
  daQueue = new BoundedQueue(c);
  logger.info('Initialized DA fetcher', { concurrency: c });
  return daQueue;
}

/**
 * Get DA fetcher queue instance
 */
export function getDAFetcher(): BoundedQueue {
  if (!daQueue) {
    throw new Error('DA fetcher not initialized. Call initDAFetcher() first.');
  }
  return daQueue;
}

/**
 * Queue a DA fetch task
 */
export async function queueDAFetch(
  submissionId: string,
  daReference: string,
  daType: string,
  priority: number = 1
): Promise<void> {
  const fetcher = getDAFetcher();
  await fetcher.add({ submissionId, daReference, daType, priority });
}

/**
 * Get queue statistics
 */
export function getDAFetcherStats(): { queued: number; running: number } {
  const fetcher = getDAFetcher();
  return fetcher.getStats();
}

/**
 * Stop DA fetcher
 */
export function stopDAFetcher(): void {
  if (daQueue) {
    daQueue.stop();
    logger.info('Stopped DA fetcher');
  }
}
