import { getDb } from './db.js';
import { logger } from './logger.js';

/**
 * Leaderboard System
 * Ranks L2s by performance, efficiency, and reliability
 */

interface LeaderboardEntry {
  l2_id: string;
  l2_name: string;
  speed_score: number;
  reliability_score: number;
  efficiency_score: number;
  overall_score: number;
  speed_rank: number;
  reliability_rank: number;
  efficiency_rank: number;
  overall_rank: number;
  metrics: {
    avg_lag_seconds: number;
    da_availability_percent: number;
    avg_cost_per_kb_usd: number;
    total_batches: number;
  };
}

/**
 * Calculate score from 0-100 based on metric value
 * Lower is better for lag and cost, higher is better for availability
 */
function calculateScore(value: number, min: number, max: number, invertLower: boolean = false): number {
  if (value === null || value === undefined) return 0;
  
  const clamped = Math.max(min, Math.min(max, value));
  const normalized = (clamped - min) / (max - min);
  
  // For metrics where lower is better (lag, cost)
  if (invertLower) {
    return (1 - normalized) * 100;
  }
  
  // For metrics where higher is better (availability)
  return normalized * 100;
}

/**
 * Compute leaderboard metrics for a specific date
 */
export async function computeLeaderboard(date: Date = new Date()): Promise<void> {
  const db = getDb();
  const dateStr = date.toISOString().split('T')[0];
  
  logger.info('Computing leaderboard', { date: dateStr });

  // Get metrics for each L2
  const metricsResult = await db.query(
    `WITH l2_metrics AS (
      SELECT 
        s.l2_id,
        l2s.name as l2_name,
        AVG(EXTRACT(EPOCH FROM (s.posted_at_l1 - s.published_at_l2))) as avg_lag_seconds,
        COUNT(*) as total_batches,
        SUM(CASE WHEN s.da_fetchable = true THEN 1 ELSE 0 END)::FLOAT / NULLIF(COUNT(*), 0) * 100 as da_availability_percent,
        COALESCE(AVG(dc.cost_per_kb_usd), 0) as avg_cost_per_kb_usd
      FROM submissions s
      JOIN l2s ON s.l2_id = l2s.id
      LEFT JOIN da_costs dc ON s.id = dc.submission_id
      WHERE DATE(s.posted_at_l1) >= $1 - INTERVAL '7 days'
        AND DATE(s.posted_at_l1) <= $1
        AND s.posted_at_l1 IS NOT NULL
        AND s.published_at_l2 IS NOT NULL
      GROUP BY s.l2_id, l2s.name
      HAVING COUNT(*) >= 10
    )
    SELECT 
      l2_id,
      l2_name,
      avg_lag_seconds,
      da_availability_percent,
      avg_cost_per_kb_usd,
      total_batches
    FROM l2_metrics
    ORDER BY l2_id`,
    [dateStr]
  );

  if (metricsResult.rows.length === 0) {
    logger.warn('No data available for leaderboard computation');
    return;
  }

  const metrics = metricsResult.rows;

  // Find min/max for scoring
  const lags = metrics.map(m => m.avg_lag_seconds).filter(v => v !== null);
  const costs = metrics.map(m => parseFloat(m.avg_cost_per_kb_usd)).filter(v => v !== null && v > 0);
  
  const minLag = Math.min(...lags);
  const maxLag = Math.max(...lags);
  const minCost = Math.min(...costs);
  const maxCost = Math.max(...costs);

  // Calculate scores for each L2
  const scored = metrics.map(m => {
    const speedScore = calculateScore(m.avg_lag_seconds, minLag, maxLag, true);
    const reliabilityScore = m.da_availability_percent || 0;
    const efficiencyScore = calculateScore(parseFloat(m.avg_cost_per_kb_usd), minCost, maxCost, true);
    
    // Overall score: weighted average
    const overallScore = (
      speedScore * 0.35 +
      reliabilityScore * 0.40 +
      efficiencyScore * 0.25
    );

    return {
      l2_id: m.l2_id,
      l2_name: m.l2_name,
      speed_score: speedScore,
      reliability_score: reliabilityScore,
      efficiency_score: efficiencyScore,
      overall_score: overallScore,
      avg_lag_seconds: m.avg_lag_seconds,
      da_availability_percent: m.da_availability_percent,
      avg_cost_per_kb_usd: parseFloat(m.avg_cost_per_kb_usd),
      total_batches: m.total_batches,
      speed_rank: 0,
      reliability_rank: 0,
      efficiency_rank: 0,
      overall_rank: 0
    };
  });

  // Rank by each category
  const sortedBySpeed = [...scored].sort((a, b) => b.speed_score - a.speed_score);
  const sortedByReliability = [...scored].sort((a, b) => b.reliability_score - a.reliability_score);
  const sortedByEfficiency = [...scored].sort((a, b) => b.efficiency_score - a.efficiency_score);
  const sortedByOverall = [...scored].sort((a, b) => b.overall_score - a.overall_score);

  // Assign ranks
  sortedBySpeed.forEach((item, idx) => { item.speed_rank = idx + 1; });
  sortedByReliability.forEach((item, idx) => { item.reliability_rank = idx + 1; });
  sortedByEfficiency.forEach((item, idx) => { item.efficiency_rank = idx + 1; });
  sortedByOverall.forEach((item, idx) => { item.overall_rank = idx + 1; });

  // Insert into database
  for (const item of scored) {
    await db.query(
      `INSERT INTO leaderboard_metrics (
        l2_id, date, speed_score, reliability_score, efficiency_score, overall_score,
        avg_lag_seconds, da_availability_percent, avg_cost_per_kb_usd, total_batches,
        speed_rank, reliability_rank, efficiency_rank, overall_rank
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      ON CONFLICT (l2_id, date) DO UPDATE SET
        speed_score = EXCLUDED.speed_score,
        reliability_score = EXCLUDED.reliability_score,
        efficiency_score = EXCLUDED.efficiency_score,
        overall_score = EXCLUDED.overall_score,
        avg_lag_seconds = EXCLUDED.avg_lag_seconds,
        da_availability_percent = EXCLUDED.da_availability_percent,
        avg_cost_per_kb_usd = EXCLUDED.avg_cost_per_kb_usd,
        total_batches = EXCLUDED.total_batches,
        speed_rank = EXCLUDED.speed_rank,
        reliability_rank = EXCLUDED.reliability_rank,
        efficiency_rank = EXCLUDED.efficiency_rank,
        overall_rank = EXCLUDED.overall_rank`,
      [
        item.l2_id,
        dateStr,
        item.speed_score,
        item.reliability_score,
        item.efficiency_score,
        item.overall_score,
        item.avg_lag_seconds,
        item.da_availability_percent,
        item.avg_cost_per_kb_usd,
        item.total_batches,
        item.speed_rank,
        item.reliability_rank,
        item.efficiency_rank,
        item.overall_rank
      ]
    );
  }

  logger.info('Leaderboard computed successfully', { 
    date: dateStr, 
    l2_count: scored.length,
    top_l2: sortedByOverall[0]?.l2_id
  });
}

/**
 * Get current leaderboard
 */
export async function getLeaderboard(date?: Date): Promise<LeaderboardEntry[]> {
  const db = getDb();
  
  const dateStr = date ? date.toISOString().split('T')[0] : undefined;
  
  const query = dateStr
    ? `SELECT lm.*, l2s.name as l2_name 
       FROM leaderboard_metrics lm
       JOIN l2s ON lm.l2_id = l2s.id
       WHERE date = $1
       ORDER BY overall_rank`
    : `SELECT DISTINCT ON (lm.l2_id) lm.*, l2s.name as l2_name
       FROM leaderboard_metrics lm
       JOIN l2s ON lm.l2_id = l2s.id
       ORDER BY lm.l2_id, lm.date DESC`;
  
  const params = dateStr ? [dateStr] : [];
  const result = await db.query(query, params);

  return result.rows.map(row => ({
    l2_id: row.l2_id,
    l2_name: row.l2_name,
    speed_score: parseFloat(row.speed_score),
    reliability_score: parseFloat(row.reliability_score),
    efficiency_score: parseFloat(row.efficiency_score),
    overall_score: parseFloat(row.overall_score),
    speed_rank: row.speed_rank,
    reliability_rank: row.reliability_rank,
    efficiency_rank: row.efficiency_rank,
    overall_rank: row.overall_rank,
    metrics: {
      avg_lag_seconds: parseFloat(row.avg_lag_seconds),
      da_availability_percent: parseFloat(row.da_availability_percent),
      avg_cost_per_kb_usd: parseFloat(row.avg_cost_per_kb_usd),
      total_batches: row.total_batches
    }
  }));
}

/**
 * Get historical ranking for an L2
 */
export async function getL2RankingHistory(l2_id: string, days: number = 30): Promise<any[]> {
  const db = getDb();
  
  const result = await db.query(
    `SELECT 
      date,
      overall_rank,
      overall_score,
      speed_rank,
      reliability_rank,
      efficiency_rank
    FROM leaderboard_metrics
    WHERE l2_id = $1
      AND date >= CURRENT_DATE - INTERVAL '${days} days'
    ORDER BY date DESC`,
    [l2_id]
  );

  return result.rows;
}
