import axios from 'axios';
import {
  getL2s,
  insertSubmission,
  tryAcquireLockForL2,
  releaseLockForL2,
  resetL2Health,
  updateL2Health,
  getLastL1BlockScanned,
  updateLastL1BlockScanned,
  L2Config,
} from './db.js';
import { queueDAFetch } from './daFetcher.js';
import { logger } from './logger.js';
import { metrics, MetricNames, Timer } from './metrics.js';
import { circuitBreaker, CircuitState } from './circuitBreaker.js';
import { fetchNewL1Batches, getLatestL1Block } from './l1BatchMonitor.js';
import { streamManager } from './stream.js';
import { securityScanner } from './security/SecurityScanner.js';

const DEFAULT_BASE_FEE = '20';

const POLL_INTERVAL_SECONDS = parseFloat(process.env.POLL_INTERVAL_SECONDS || '30');

let pollerRunning = false;
let pollerInterval: NodeJS.Timeout | null = null;

/**
 * Interface for sequencer batch (legacy - keeping for non-L1Log types)
 */
interface SequencerBatch {
  batchSeq: number;
  publishedAt: Date;
  daReference: string;
  txCount?: number;
  byteSize?: number;
}

/**
 * Check if poller is running
 */
export function isPollerRunning(): boolean {
  return pollerRunning;
}

/**
 * Process batches from L1 for L1Log data availability type
 */
async function processL1Batches(l2: L2Config): Promise<number> {
  const l2Logger = logger.child({ l2_id: l2.id });
  
  // Get the last L1 block we scanned
  const lastBlock = await getLastL1BlockScanned(l2.id);
  const currentBlock = await getLatestL1Block();
  
  // If this is the first time, start from recent blocks (last 1000)
  const startBlock = lastBlock === 0 ? Math.max(0, currentBlock - 1000) : lastBlock + 1;
  
  if (startBlock > currentBlock) {
    l2Logger.debug('No new L1 blocks to scan', { lastBlock, currentBlock });
    return 0;
  }

  l2Logger.info('Scanning L1 for batch submissions', {
    fromBlock: startBlock,
    toBlock: currentBlock,
    contractAddress: l2.l1_contract_address,
  });

  // Fetch batches from L1
  const l1Batches = await fetchNewL1Batches(l2.l1_contract_address!, startBlock);
  
  l2Logger.info('Found L1 batch submissions', { count: l1Batches.length });
  console.log(`[Poller] Found ${l1Batches.length} batches for L2 ${l2.id}`);

  // Broadcast to dashboard
  if (l1Batches.length > 0) {
    console.log(`[Poller] Broadcasting ${l1Batches.length} batches...`);
    // Group by block to simulate block feed
    const batchesByBlock = new Map<number, any>();
    
    for (const batch of l1Batches) {
      if (!batchesByBlock.has(batch.blockNumber)) {
        batchesByBlock.set(batch.blockNumber, {
          number: batch.blockNumber,
          hash: batch.transactionHash, // Use tx hash as ID for now
          time: new Date(batch.timestamp * 1000).toLocaleTimeString(),
          txCount: 0,
          gasUsed: '0',
          lag: Math.floor(Date.now() / 1000 - batch.timestamp),
          transactions: [],
          baseFeePerGas: DEFAULT_BASE_FEE
        });
      }
      
      const blockData = batchesByBlock.get(batch.blockNumber);
      blockData.txCount++;
      blockData.transactions.push({
        hash: batch.transactionHash,
        from: 'Sequencer',
        to: l2.l1_contract_address,
        value: '0'
      });
    }

    // Broadcast each "block"
    for (const block of batchesByBlock.values()) {
      // Analyze block for security risks
      const analysis = securityScanner.analyzeBlock(block, l2.id);
      
      // Attach analysis to block
      block.security = analysis;

      if (analysis.riskLevel !== 'SAFE') {
         console.log(`[Security] Block #${block.number} flagged as ${analysis.riskLevel}: ${analysis.flags.join(', ')}`);
      }

      streamManager.broadcastBlock(block);
    }
  }

  // Process each batch
  for (const batch of l1Batches) {
    try {
      // Create unique submission ID
      const submissionId = `${l2.id}-${batch.batchIndex}-${batch.transactionHash.slice(0, 10)}`;

      // Check if already exists
      const existing = await getSubmission(submissionId);
      if (existing) {
        l2Logger.debug('Submission already exists', { submissionId });
        continue;
      }

      // Get L1 timestamp
      const postedAtL1 = new Date(batch.timestamp * 1000);
      l2Logger.info('Inserted L1 batch submission', {
        submissionId,
        batchIndex: batch.batchIndex,
        txHash: batch.transactionHash,
      });

      // Calculate priority based on lag (older batches = higher priority)
      // Base priority 1, add 1 for every hour of lag
      const lagHours = (Date.now() - postedAtL1.getTime()) / (1000 * 60 * 60);
      const priority = 1 + Math.floor(lagHours);

      // Queue DA fetch to verify availability
      await queueDAFetch(submissionId, batch.transactionHash, l2.da_type, priority);

      // Update submission with L1 posting time
      await updateSubmission(submissionId, {
        posted_at_l1: postedAtL1,
      });

    } catch (error) {
      l2Logger.error('Failed to process L1 batch', {
        batchIndex: batch.batchIndex,
        txHash: batch.transactionHash,
        error,
      });
    }
  }

  // Update last scanned block
  if (l1Batches.length > 0) {
    const maxBlock = Math.max(...l1Batches.map(b => b.blockNumber));
    await updateLastL1BlockScanned(l2.id, maxBlock);
  } else {
    // Even if no batches, update to current block
    await updateLastL1BlockScanned(l2.id, currentBlock);
  }

  return l1Batches.length;
}

/**
 * Fetch batches from sequencer API (for non-L1Log types like IPFS/Arweave)
 * This is a fallback for L2s that expose a sequencer API
 */
async function fetchBatchesFromSequencer(
  sequencerApi: string,
  sinceSeq: number
): Promise<SequencerBatch[]> {
  try {
    const response = await axios.get(sequencerApi, {
      params: {
        since: sinceSeq,
        limit: 100,
      },
      timeout: 10000,
    });

    return response.data.batches || [];
  } catch (error: any) {
    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
      logger.warn('Sequencer API not available', {
        sequencerApi,
        code: error.code,
      });
      return [];
    }
    throw error;
  }
}

/**
 * Process a single L2's new batches
 */
async function processL2(l2: L2Config): Promise<void> {
  const l2Logger = logger.child({ l2_id: l2.id });
  const timer = new Timer(MetricNames.POLL_DURATION, { l2_id: l2.id });

  try {
    l2Logger.debug('Processing L2');

    let batchCount = 0;

    // Different logic based on DA type
    if (l2.da_type === 'L1Log') {
      // Monitor L1 for batch submissions
      if (!l2.l1_contract_address) {
        throw new Error('l1_contract_address required for L1Log DA type');
      }
      
      batchCount = await processL1Batches(l2);
      
    } else {
      // Use sequencer API for IPFS/Arweave/Custom
      if (!l2.sequencer_api) {
        throw new Error('sequencer_api required for non-L1Log DA types');
      }

      // Get last batch sequence from database
      // This is simplified - implement getLastBatchSeq() in db.ts if needed
      const lastSeq = 0;
      
      const batches = await fetchBatchesFromSequencer(l2.sequencer_api, lastSeq);
      batchCount = batches.length;

      for (const batch of batches) {
        const submissionId = `${l2.id}-${batch.batchSeq}`;
        
        await insertSubmission({
          id: submissionId,
          l2_id: l2.id,
          batch_seq: batch.batchSeq,
          published_at_l2: batch.publishedAt,
          da_reference: batch.daReference,
          tx_count: batch.txCount,
          byte_size: batch.byteSize,
        });

        metrics.incrementCounter(MetricNames.SUBMISSIONS_TOTAL, { l2_id: l2.id });
        // For sequencer API, assume recent batches have lower priority than lagging L1 batches
        // But if we are catching up (batch.publishedAt is old), prioritize it
        const lagHours = (Date.now() - new Date(batch.publishedAt).getTime()) / (1000 * 60 * 60);
        const priority = 1 + Math.floor(lagHours);
        
        await queueDAFetch(submissionId, batch.daReference, l2.da_type, priority);
      }
    }

    l2Logger.info('Processed L2 batches', { batchCount });
    await resetL2Health(l2.id);
    timer.end();

  } catch (error) {
    l2Logger.error('Error processing L2', error);
    metrics.incrementCounter(MetricNames.POLL_ERRORS, { l2_id: l2.id });
    throw error;
  }
}

/**
 * Single poll iteration - checks all L2s
 */
async function pollOnce(): Promise<void> {
  const l2s = await getL2s();

  logger.info('Starting poll iteration', { l2_count: l2s.length });

  // Process each L2 in parallel with circuit breaker
  await Promise.allSettled(
    l2s.map(async (l2) => {
      // Try to acquire lock for this L2
      const lockAcquired = await tryAcquireLockForL2(l2.id);
      
      if (!lockAcquired) {
        logger.debug('Could not acquire lock for L2', { l2_id: l2.id });
        return;
      }

      try {
        // Use circuit breaker to wrap L2 processing
        const state = circuitBreaker.getState(l2.id);
        
        // Skip if circuit is open
        if (state === CircuitState.OPEN) {
          logger.warn('Circuit breaker is OPEN, skipping L2', { l2_id: l2.id });
          await updateL2Health(l2.id, 'failing', circuitBreaker.getFailureCount(l2.id));
          return;
        }
        
        // Use circuit breaker execute
        await circuitBreaker.execute(l2.id, async () => {
          await processL2(l2);
        });

        // Update circuit breaker metric
        const newState = circuitBreaker.getState(l2.id);
        const stateValue = newState === CircuitState.CLOSED ? 0 : newState === CircuitState.HALF_OPEN ? 0.5 : 1;
        metrics.setGauge(MetricNames.CIRCUIT_BREAKER_STATE, stateValue, { l2_id: l2.id });

      } finally {
        // Always release the lock
        await releaseLockForL2(l2.id);
      }
    })
  );

  logger.info('Completed poll iteration', { l2_count: l2s.length });
}

/**
 * Start the poller
 */
export function startPoller(): void {
  if (pollerRunning) {
    logger.warn('Poller already running');
    return;
  }

  logger.info('Starting poller', { interval_seconds: POLL_INTERVAL_SECONDS });
  pollerRunning = true;

  // Run immediately, then on interval
  pollOnce().catch((error) => {
    logger.error('Poll error', error);
  });

  pollerInterval = setInterval(() => {
    pollOnce().catch((error) => {
      logger.error('Poll error', error);
    });
  }, POLL_INTERVAL_SECONDS * 1000);
}

/**
 * Stop the poller
 */
export async function stopPoller(): Promise<void> {
  if (!pollerRunning) {
    return;
  }

  logger.info('Stopping poller');
  pollerRunning = false;

  if (pollerInterval) {
    clearInterval(pollerInterval);
    pollerInterval = null;
  }
}

// Import getSubmission and updateSubmission from db
import { getSubmission, updateSubmission } from './db.js';
