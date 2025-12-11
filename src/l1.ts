import { ethers } from 'ethers';

let provider: ethers.JsonRpcProvider | null = null;

/**
 * Initialize L1 RPC provider
 */
export function initL1Provider(): ethers.JsonRpcProvider {
  if (provider) {
    return provider;
  }

  const rpcUrl = process.env.L1_RPC_URL;
  if (!rpcUrl) {
    throw new Error('L1_RPC_URL environment variable is required');
  }

  provider = new ethers.JsonRpcProvider(rpcUrl);
  return provider;
}

/**
 * Get L1 provider instance
 */
export function getL1Provider(): ethers.JsonRpcProvider {
  if (!provider) {
    throw new Error('L1 provider not initialized. Call initL1Provider() first.');
  }
  return provider;
}

/**
 * Get transaction timestamp from L1
 * Returns null if transaction not found or provider fails
 */
export async function getTxTimestamp(
  txHash: string,
  retries = parseInt(process.env.L1_RETRY_ATTEMPTS || '3')
): Promise<Date | null> {
  const provider = getL1Provider();

  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      // Get transaction receipt
      const receipt = await provider.getTransactionReceipt(txHash);
      
      if (!receipt) {
        console.warn(`Transaction ${txHash} not found on L1`);
        return null;
      }

      // Get block to retrieve timestamp
      const block = await provider.getBlock(receipt.blockNumber);
      
      if (!block) {
        console.warn(`Block ${receipt.blockNumber} not found for tx ${txHash}`);
        return null;
      }

      // Convert Unix timestamp to Date
      return new Date(block.timestamp * 1000);
      
    } catch (error) {
      console.error(
        `Error fetching tx ${txHash} (attempt ${attempt + 1}/${retries}):`,
        error
      );
      
      if (attempt === retries - 1) {
        return null;
      }
      
      // Exponential backoff
      await new Promise((resolve) => setTimeout(resolve, Math.pow(2, attempt) * 1000));
    }
  }

  return null;
}

/**
 * Fetch transaction receipt data for L1Log DA verification
 */
export async function getTxReceiptData(
  txHash: string
): Promise<string | null> {
  try {
    const provider = getL1Provider();
    const receipt = await provider.getTransactionReceipt(txHash);
    
    if (!receipt) {
      return null;
    }

    // Extract data from logs - implementation depends on specific L2
    // For now, return serialized receipt data
    return JSON.stringify(receipt.logs);
    
  } catch (error) {
    console.error(`Error fetching receipt data for ${txHash}:`, error);
    return null;
  }
}
