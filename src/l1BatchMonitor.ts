import { ethers } from 'ethers';
import { logger } from './logger.js';
import { getL1Provider } from './l1.js';

/**
 * L1 Batch Monitor
 * Monitors Ethereum L1 for Layer 2 batch submissions
 */

export interface L1Batch {
  batchIndex: number;
  transactionHash: string;
  blockNumber: number;
  timestamp: number;
  dataSize: number;
  batchData?: string; // Raw calldata or blob reference
}

/**
 * Fetch recent batches submitted to an L1 contract address
 * This monitors transactions TO the batch inbox contract
 */
export async function fetchL1Batches(
  contractAddress: string,
  fromBlock: number,
  toBlock: number | 'latest' = 'latest'
): Promise<L1Batch[]> {
  const provider = getL1Provider();
  const batchLogger = logger.child({ contractAddress });

  try {
    batchLogger.debug('Fetching L1 batches', { fromBlock, toBlock });

    const currentBlock = toBlock === 'latest' ? await provider.getBlockNumber() : toBlock;
    const batches: L1Batch[] = [];

    // Optimization: Try to use Alchemy's getAssetTransfers if available
    // This avoids scanning every block and transaction
    try {
      const hexFromBlock = '0x' + fromBlock.toString(16);
      const hexToBlock = '0x' + currentBlock.toString(16);
      
      const response = await provider.send('alchemy_getAssetTransfers', [{
        fromBlock: hexFromBlock,
        toBlock: hexToBlock,
        toAddress: contractAddress,
        category: ['external'],
        withMetadata: false,
        excludeZeroValue: false,
        maxCount: '0x64' // 100
      }]);

      if (response && response.transfers) {
        batchLogger.info('Found transfers via Alchemy API', { count: response.transfers.length });
        
        for (const transfer of response.transfers) {
          try {
            // We need the full transaction for input data
            const tx = await provider.getTransaction(transfer.hash);
            if (!tx) continue;
            
            // Get block for timestamp
            const block = await provider.getBlock(tx.blockNumber!);
            if (!block) continue;

            const batch: L1Batch = {
              batchIndex: batches.length, // Placeholder
              transactionHash: tx.hash,
              blockNumber: tx.blockNumber!,
              timestamp: block.timestamp,
              dataSize: tx.data ? tx.data.length / 2 - 1 : 0,
              batchData: tx.data,
            };

            const batchIndex = extractBatchIndex(tx.data);
            if (batchIndex !== null) {
              batch.batchIndex = batchIndex;
            }

            batches.push(batch);
          } catch (err) {
            batchLogger.warn('Error processing transfer', { hash: transfer.hash, error: err });
          }
        }
        
        return batches;
      }
    } catch (alchemyError) {
      batchLogger.debug('Alchemy API not available or failed, falling back to block scan', { error: alchemyError });
    }
    
    // Fallback: Scan blocks (slow)
    for (let blockNum = fromBlock; blockNum <= currentBlock && batches.length < 100; blockNum++) {
      try {
        const block = await provider.getBlock(blockNum, true);
        
        if (!block || !block.transactions) {
          continue;
        }

        // Check each transaction
        for (const tx of block.transactions) {
          if (typeof tx === 'string') continue; // Skip if not full transaction object
          
          const transaction = tx as ethers.TransactionResponse;
          
          // Check if transaction is TO our batch inbox
          if (transaction.to?.toLowerCase() === contractAddress.toLowerCase()) {
            // This is a batch submission!
            const batch: L1Batch = {
              batchIndex: batches.length, // Will be replaced with actual index
              transactionHash: transaction.hash,
              blockNumber: blockNum,
              timestamp: block.timestamp,
              dataSize: transaction.data ? transaction.data.length / 2 - 1 : 0, // Hex bytes
              batchData: transaction.data,
            };

            // Try to extract batch index from calldata
            const batchIndex = extractBatchIndex(transaction.data);
            if (batchIndex !== null) {
              batch.batchIndex = batchIndex;
            }

            batches.push(batch);
            batchLogger.info('Found L1 batch submission', {
              batchIndex: batch.batchIndex,
              txHash: transaction.hash,
              blockNumber: blockNum,
            });
          }
        }
      } catch (blockError) {
        batchLogger.warn('Error fetching block', { blockNum, error: blockError });
        continue;
      }
    }

    batchLogger.info('Fetched L1 batches', { count: batches.length, fromBlock, toBlock: currentBlock });
    return batches;

  } catch (error) {
    batchLogger.error('Failed to fetch L1 batches', error);
    throw error;
  }
}

/**
 * Extract batch index from transaction calldata
 * Different L2s encode this differently
 */
function extractBatchIndex(calldata: string): number | null {
  try {
    if (!calldata || calldata === '0x') {
      return null;
    }

    // For Optimism/Base batch inbox (address 0xFF...):
    // Calldata is the raw batch data, no function selector
    // Batch index is embedded in the batch format
    
    // For Arbitrum SequencerInbox:
    // Has function selectors like addSequencerL2BatchFromOrigin(...)
    
    // Simplified: We'll use transaction index as batch index for now
    // In production, parse the actual batch format
    return null;

  } catch (error) {
    logger.warn('Failed to extract batch index', { error });
    return null;
  }
}

/**
 * Get the latest L1 block number for a batch inbox
 * Used to track where we left off
 */
export async function getLatestL1Block(): Promise<number> {
  const provider = getL1Provider();
  return await provider.getBlockNumber();
}

/**
 * Fetch batch submissions since a specific block
 * This is used by the poller to get new batches
 */
export async function fetchNewL1Batches(
  contractAddress: string,
  sinceBlock: number
): Promise<L1Batch[]> {
  const currentBlock = await getLatestL1Block();
  
  // Don't scan more than 1000 blocks at a time to avoid rate limits
  const fromBlock = Math.max(sinceBlock, currentBlock - 1000);
  
  return await fetchL1Batches(contractAddress, fromBlock, currentBlock);
}

/**
 * Get transaction timestamp from L1
 * This is used for DA delay calculation
 */
export async function getL1BatchTimestamp(txHash: string): Promise<number> {
  const provider = getL1Provider();
  
  try {
    const tx = await provider.getTransaction(txHash);
    if (!tx || !tx.blockNumber) {
      throw new Error('Transaction not found or not mined');
    }

    const block = await provider.getBlock(tx.blockNumber);
    if (!block) {
      throw new Error('Block not found');
    }

    return block.timestamp;
  } catch (error) {
    logger.error('Failed to get L1 batch timestamp', { txHash, error });
    throw error;
  }
}

/**
 * Verify that batch data is available on L1
 * For L1Log type, if the transaction exists and is confirmed, data is available
 */
export async function verifyL1BatchAvailability(txHash: string): Promise<boolean> {
  const provider = getL1Provider();
  
  try {
    const tx = await provider.getTransaction(txHash);
    
    if (!tx) {
      return false; // Transaction not found
    }

    // Check if transaction is confirmed (has block number)
    if (!tx.blockNumber) {
      return false; // Transaction exists but not mined
    }

    // Check if block has enough confirmations (e.g., 6 blocks)
    const currentBlock = await provider.getBlockNumber();
    const confirmations = currentBlock - tx.blockNumber;
    
    return confirmations >= 6;

  } catch (error) {
    logger.error('Failed to verify L1 batch availability', { txHash, error });
    return false;
  }
}
