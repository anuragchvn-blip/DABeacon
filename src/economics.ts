import axios from 'axios';
import { getDb } from './db.js';
import { logger } from './logger.js';

/**
 * Economic Analytics Module
 * Tracks DA costs, calculates efficiency metrics, and monitors spending
 */

interface CostData {
  l2_id: string;
  submission_id: string;
  l1_block_number: number;
  gas_used: bigint;
  gas_price: bigint;
  data_size_bytes: number;
  da_type: string;
}

interface ETHPrice {
  usd: number;
  timestamp: Date;
}

let cachedEthPrice: ETHPrice | null = null;
const ETH_PRICE_CACHE_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Fetch current ETH price from CoinGecko
 */
export async function fetchEthPrice(): Promise<number> {
  try {
    // Use cache if fresh
    if (cachedEthPrice && Date.now() - cachedEthPrice.timestamp.getTime() < ETH_PRICE_CACHE_MS) {
      return cachedEthPrice.usd;
    }

    const response = await axios.get('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd', {
      timeout: 5000
    });

    const price = response.data.ethereum.usd;
    cachedEthPrice = { usd: price, timestamp: new Date() };
    
    logger.info('Fetched ETH price', { price });
    return price;
  } catch (err) {
    logger.warn('Failed to fetch ETH price, using fallback', { error: err });
    // Fallback price if API fails
    return cachedEthPrice?.usd || 3000;
  }
}

/**
 * Record DA cost for a submission
 */
export async function recordDACost(costData: CostData): Promise<void> {
  const db = getDb();
  
  try {
    const ethPrice = await fetchEthPrice();
    
    // Calculate costs
    const costEth = Number(costData.gas_used * costData.gas_price) / 1e18;
    const costUsd = costEth * ethPrice;
    const costPerKbUsd = costUsd / (costData.data_size_bytes / 1024);

    await db.query(
      `INSERT INTO da_costs (
        l2_id, submission_id, l1_block_number, gas_used, gas_price,
        eth_price_usd, cost_eth, cost_usd, data_size_bytes, cost_per_kb_usd, da_type
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (submission_id) DO NOTHING`,
      [
        costData.l2_id,
        costData.submission_id,
        costData.l1_block_number,
        costData.gas_used.toString(),
        costData.gas_price.toString(),
        ethPrice,
        costEth,
        costUsd,
        costData.data_size_bytes,
        costPerKbUsd,
        costData.da_type
      ]
    );

    logger.debug('Recorded DA cost', { 
      l2_id: costData.l2_id, 
      cost_usd: costUsd.toFixed(2),
      cost_per_kb: costPerKbUsd.toFixed(4)
    });
  } catch (err) {
    logger.error('Failed to record DA cost', { error: err, costData });
  }
}

/**
 * Calculate daily cost summary for an L2
 */
export async function computeDailyCostSummary(l2_id: string, date: Date): Promise<void> {
  const db = getDb();
  
  try {
    await db.query(
      `INSERT INTO daily_cost_summary (
        l2_id, date, total_submissions, total_bytes, total_cost_eth, 
        total_cost_usd, avg_cost_per_kb_usd, avg_gas_price
      )
      SELECT 
        $1,
        $2,
        COUNT(*),
        SUM(data_size_bytes),
        SUM(cost_eth),
        SUM(cost_usd),
        AVG(cost_per_kb_usd),
        AVG(gas_price)
      FROM da_costs
      WHERE l2_id = $1 AND DATE(timestamp) = $2
      ON CONFLICT (l2_id, date) DO UPDATE SET
        total_submissions = EXCLUDED.total_submissions,
        total_bytes = EXCLUDED.total_bytes,
        total_cost_eth = EXCLUDED.total_cost_eth,
        total_cost_usd = EXCLUDED.total_cost_usd,
        avg_cost_per_kb_usd = EXCLUDED.avg_cost_per_kb_usd,
        avg_gas_price = EXCLUDED.avg_gas_price`,
      [l2_id, date.toISOString().split('T')[0]]
    );

    logger.info('Computed daily cost summary', { l2_id, date });
  } catch (err) {
    logger.error('Failed to compute daily cost summary', { error: err, l2_id, date });
  }
}

/**
 * Get cost analytics for an L2
 */
export async function getCostAnalytics(l2_id: string, days: number = 7): Promise<any> {
  const db = getDb();
  
  const result = await db.query(
    `SELECT 
      date,
      total_submissions,
      total_cost_usd,
      avg_cost_per_kb_usd,
      total_bytes
    FROM daily_cost_summary
    WHERE l2_id = $1 
      AND date >= CURRENT_DATE - INTERVAL '${days} days'
    ORDER BY date DESC`,
    [l2_id]
  );

  const totalCost = result.rows.reduce((sum, row) => sum + parseFloat(row.total_cost_usd || 0), 0);
  const totalBytes = result.rows.reduce((sum, row) => sum + parseInt(row.total_bytes || 0), 0);
  const avgCostPerKb = totalBytes > 0 ? totalCost / (totalBytes / 1024) : 0;

  return {
    l2_id,
    period_days: days,
    total_cost_usd: totalCost.toFixed(2),
    total_data_gb: (totalBytes / 1e9).toFixed(3),
    avg_cost_per_kb_usd: avgCostPerKb.toFixed(4),
    daily_breakdown: result.rows
  };
}

/**
 * Compare costs across all L2s
 */
export async function getL2CostComparison(days: number = 7): Promise<any[]> {
  const db = getDb();
  
  const result = await db.query(
    `SELECT 
      l2_id,
      SUM(total_cost_usd) as total_cost_usd,
      SUM(total_bytes) as total_bytes,
      AVG(avg_cost_per_kb_usd) as avg_cost_per_kb_usd,
      SUM(total_submissions) as total_submissions
    FROM daily_cost_summary
    WHERE date >= CURRENT_DATE - INTERVAL '${days} days'
    GROUP BY l2_id
    ORDER BY total_cost_usd DESC`
  );

  return result.rows.map(row => ({
    l2_id: row.l2_id,
    total_cost_usd: parseFloat(row.total_cost_usd || 0).toFixed(2),
    total_data_gb: (parseInt(row.total_bytes || 0) / 1e9).toFixed(3),
    avg_cost_per_kb_usd: parseFloat(row.avg_cost_per_kb_usd || 0).toFixed(4),
    total_submissions: parseInt(row.total_submissions || 0)
  }));
}
