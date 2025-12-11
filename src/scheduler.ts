import { computeLeaderboard } from './leaderboard.js';
import { runIncidentDetection } from './incidents.js';
import { runPredictionsForAllL2s } from './predictions.js';
import { computeDailyCostSummary } from './economics.js';
import { getL2s } from './db.js';
import { logger } from './logger.js';

/**
 * Background Jobs Scheduler
 * Runs periodic tasks for analytics, predictions, and monitoring
 */

let schedulerRunning = false;
let intervals: NodeJS.Timeout[] = [];

/**
 * Start all background jobs
 */
export function startScheduler(): void {
  if (schedulerRunning) {
    logger.warn('Scheduler already running');
    return;
  }

  logger.info('Starting background job scheduler');
  schedulerRunning = true;

  // Run incident detection every 2 minutes
  const incidentInterval = setInterval(async () => {
    try {
      await runIncidentDetection();
    } catch (err) {
      logger.error('Error in incident detection job', { error: err });
    }
  }, 2 * 60 * 1000);
  intervals.push(incidentInterval);

  // Run predictions every 5 minutes
  const predictionInterval = setInterval(async () => {
    try {
      await runPredictionsForAllL2s();
    } catch (err) {
      logger.error('Error in prediction job', { error: err });
    }
  }, 5 * 60 * 1000);
  intervals.push(predictionInterval);

  // Compute daily cost summaries every hour
  const costSummaryInterval = setInterval(async () => {
    try {
      const l2s = await getL2s();
      const today = new Date();
      
      for (const l2 of l2s) {
        await computeDailyCostSummary(l2.id, today);
      }
      
      logger.info('Daily cost summaries updated', { l2_count: l2s.length });
    } catch (err) {
      logger.error('Error in cost summary job', { error: err });
    }
  }, 60 * 60 * 1000);
  intervals.push(costSummaryInterval);

  // Compute leaderboard daily at 00:05 UTC
  const leaderboardInterval = setInterval(async () => {
    const now = new Date();
    const hours = now.getUTCHours();
    const minutes = now.getUTCMinutes();
    
    // Run at 00:05 UTC
    if (hours === 0 && minutes >= 5 && minutes < 10) {
      try {
        await computeLeaderboard();
        logger.info('Daily leaderboard computed');
      } catch (err) {
        logger.error('Error in leaderboard job', { error: err });
      }
    }
  }, 5 * 60 * 1000); // Check every 5 minutes
  intervals.push(leaderboardInterval);

  // Run initial jobs immediately
  setTimeout(async () => {
    try {
      await runIncidentDetection();
      await runPredictionsForAllL2s();
      logger.info('Initial background jobs completed');
    } catch (err) {
      logger.error('Error in initial jobs', { error: err });
    }
  }, 10000); // Wait 10 seconds after startup

  logger.info('Background jobs scheduled', {
    incident_detection: '2 minutes',
    predictions: '5 minutes',
    cost_summaries: '1 hour',
    leaderboard: 'daily at 00:05 UTC'
  });
}

/**
 * Stop all background jobs
 */
export function stopScheduler(): void {
  if (!schedulerRunning) return;

  logger.info('Stopping background job scheduler');
  
  intervals.forEach(interval => clearInterval(interval));
  intervals = [];
  
  schedulerRunning = false;
  logger.info('Background jobs stopped');
}

/**
 * Check if scheduler is running
 */
export function isSchedulerRunning(): boolean {
  return schedulerRunning;
}
