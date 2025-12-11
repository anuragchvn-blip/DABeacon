import { getDb } from './db.js';
import { logger } from './logger.js';

/**
 * Predictive Analytics Module
 * Uses simple ML/statistical methods to forecast batch times and costs
 */

interface BatchPrediction {
  l2_id: string;
  predicted_next_batch_time: Date;
  predicted_cost_eth?: number;
  predicted_cost_usd?: number;
  confidence_score: number;
}

interface TimeSeriesData {
  timestamps: Date[];
  intervals: number[]; // seconds between batches
}

/**
 * Get recent batch timing data for an L2
 */
async function getBatchTimingSeries(l2_id: string, limit: number = 50): Promise<TimeSeriesData> {
  const db = getDb();
  
  const result = await db.query(
    `SELECT posted_at_l1
     FROM submissions
     WHERE l2_id = $1 AND posted_at_l1 IS NOT NULL
     ORDER BY posted_at_l1 DESC
     LIMIT $2`,
    [l2_id, limit]
  );

  const timestamps = result.rows.map(r => r.posted_at_l1);
  const intervals: number[] = [];

  for (let i = 0; i < timestamps.length - 1; i++) {
    const interval = (timestamps[i].getTime() - timestamps[i + 1].getTime()) / 1000;
    intervals.push(interval);
  }

  return { timestamps, intervals };
}

/**
 * Simple moving average for interval prediction
 */
function predictNextBatchTime(timeSeries: TimeSeriesData, weight: 'recent' | 'average' = 'recent'): Date | null {
  if (timeSeries.intervals.length === 0) return null;

  let predictedInterval: number;

  if (weight === 'recent') {
    // Weighted average favoring recent intervals
    const weights = timeSeries.intervals.map((_, i) => 1 / (i + 1));
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    predictedInterval = timeSeries.intervals.reduce(
      (sum, interval, i) => sum + interval * weights[i],
      0
    ) / totalWeight;
  } else {
    // Simple average
    predictedInterval = timeSeries.intervals.reduce((sum, v) => sum + v, 0) / timeSeries.intervals.length;
  }

  const lastBatchTime = timeSeries.timestamps[0];
  const predictedTime = new Date(lastBatchTime.getTime() + predictedInterval * 1000);

  return predictedTime;
}

/**
 * Calculate confidence score based on interval variance
 */
function calculateConfidence(intervals: number[]): number {
  if (intervals.length < 3) return 0.3;

  const mean = intervals.reduce((sum, v) => sum + v, 0) / intervals.length;
  const variance = intervals.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / intervals.length;
  const stdDev = Math.sqrt(variance);
  const coefficientOfVariation = stdDev / mean;

  // Lower CV = higher confidence
  // CV < 0.2 = high confidence, CV > 0.5 = low confidence
  if (coefficientOfVariation < 0.2) return 0.9;
  if (coefficientOfVariation < 0.35) return 0.75;
  if (coefficientOfVariation < 0.5) return 0.6;
  return 0.4;
}

/**
 * Predict cost based on recent trends
 */
async function predictBatchCost(l2_id: string): Promise<{ eth: number; usd: number; confidence: number } | null> {
  const db = getDb();

  const result = await db.query(
    `SELECT cost_eth, cost_usd
     FROM da_costs
     WHERE l2_id = $1
     ORDER BY timestamp DESC
     LIMIT 20`,
    [l2_id]
  );

  if (result.rows.length === 0) return null;

  const costs_eth = result.rows.map(r => parseFloat(r.cost_eth));
  const costs_usd = result.rows.map(r => parseFloat(r.cost_usd));

  const avg_eth = costs_eth.reduce((sum, v) => sum + v, 0) / costs_eth.length;
  const avg_usd = costs_usd.reduce((sum, v) => sum + v, 0) / costs_usd.length;

  // Simple variance check for confidence
  const variance_eth = costs_eth.reduce((sum, v) => sum + Math.pow(v - avg_eth, 2), 0) / costs_eth.length;
  const cv = Math.sqrt(variance_eth) / avg_eth;
  const confidence = cv < 0.3 ? 0.8 : 0.5;

  return {
    eth: avg_eth,
    usd: avg_usd,
    confidence
  };
}

/**
 * Generate prediction for next batch submission
 */
export async function predictNextBatch(l2_id: string): Promise<BatchPrediction | null> {
  try {
    const timeSeries = await getBatchTimingSeries(l2_id, 50);

    if (timeSeries.intervals.length < 3) {
      logger.debug('Insufficient data for prediction', { l2_id });
      return null;
    }

    const predictedTime = predictNextBatchTime(timeSeries, 'recent');
    if (!predictedTime) return null;

    const confidence = calculateConfidence(timeSeries.intervals);
    const costPrediction = await predictBatchCost(l2_id);

    const prediction: BatchPrediction = {
      l2_id,
      predicted_next_batch_time: predictedTime,
      predicted_cost_eth: costPrediction?.eth,
      predicted_cost_usd: costPrediction?.usd,
      confidence_score: Math.min(confidence, costPrediction?.confidence || 1)
    };

    // Store prediction
    await storePrediction(prediction);

    return prediction;
  } catch (err) {
    logger.error('Error generating prediction', { error: err, l2_id });
    return null;
  }
}

/**
 * Store prediction in database
 */
async function storePrediction(prediction: BatchPrediction): Promise<void> {
  const db = getDb();

  await db.query(
    `INSERT INTO batch_predictions (
      l2_id, predicted_next_batch_time, predicted_cost_eth, 
      predicted_cost_usd, confidence_score
    ) VALUES ($1, $2, $3, $4, $5)`,
    [
      prediction.l2_id,
      prediction.predicted_next_batch_time,
      prediction.predicted_cost_eth || null,
      prediction.predicted_cost_usd || null,
      prediction.confidence_score
    ]
  );
}

/**
 * Validate prediction accuracy when actual batch arrives
 */
export async function validatePrediction(l2_id: string, actualTime: Date, actualCostEth?: number): Promise<void> {
  const db = getDb();

  // Find most recent prediction for this L2
  const result = await db.query(
    `SELECT id, predicted_next_batch_time, predicted_cost_eth
     FROM batch_predictions
     WHERE l2_id = $1 AND actual_batch_time IS NULL
     ORDER BY created_at DESC
     LIMIT 1`,
    [l2_id]
  );

  if (result.rows.length === 0) return;

  const prediction = result.rows[0];
  const predictedTime = new Date(prediction.predicted_next_batch_time);
  const errorSeconds = Math.abs((actualTime.getTime() - predictedTime.getTime()) / 1000);

  await db.query(
    `UPDATE batch_predictions
     SET actual_batch_time = $1,
         actual_cost_eth = $2,
         prediction_error_seconds = $3
     WHERE id = $4`,
    [actualTime, actualCostEth || null, errorSeconds, prediction.id]
  );

  logger.debug('Prediction validated', {
    l2_id,
    error_seconds: errorSeconds,
    accuracy: errorSeconds < 300 ? 'good' : errorSeconds < 600 ? 'fair' : 'poor'
  });
}

/**
 * Get prediction accuracy stats for an L2
 */
export async function getPredictionAccuracy(l2_id: string, days: number = 7): Promise<any> {
  const db = getDb();

  const result = await db.query(
    `SELECT 
      COUNT(*) as total_predictions,
      AVG(prediction_error_seconds) as avg_error_seconds,
      AVG(confidence_score) as avg_confidence,
      SUM(CASE WHEN prediction_error_seconds < 300 THEN 1 ELSE 0 END)::FLOAT / COUNT(*) as accuracy_5min,
      SUM(CASE WHEN prediction_error_seconds < 600 THEN 1 ELSE 0 END)::FLOAT / COUNT(*) as accuracy_10min
    FROM batch_predictions
    WHERE l2_id = $1
      AND actual_batch_time IS NOT NULL
      AND created_at >= NOW() - INTERVAL '${days} days'`,
    [l2_id]
  );

  return result.rows[0] || null;
}

/**
 * Run predictions for all active L2s
 */
export async function runPredictionsForAllL2s(): Promise<void> {
  const db = getDb();

  const result = await db.query(`SELECT id FROM l2s`);

  for (const row of result.rows) {
    await predictNextBatch(row.id);
  }

  logger.info('Predictions generated for all L2s', { count: result.rows.length });
}
