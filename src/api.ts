import express, { Request, Response, NextFunction } from 'express';
import {
  getL2s,
  getL2,
  insertL2,
  getSubmissions,
  getSubmission,
  getMetrics,
  getAlerts,
  L2Config,
  getSubmissions as getSubmissionsFromDb,
} from './db.js';
import { computeScore, ScoreInputs } from './score.js';
import { getDAFetcherStats } from './daFetcher.js';
import { isPollerRunning } from './poller.js';
import { requestLoggingMiddleware } from './logger.js';
import { metrics } from './metrics.js';
import { circuitBreaker } from './circuitBreaker.js';
import { getCostAnalytics, getL2CostComparison } from './economics.js';
import { getLeaderboard, getL2RankingHistory } from './leaderboard.js';
import { getActiveIncidents } from './incidents.js';
import { predictNextBatch, getPredictionAccuracy } from './predictions.js';
import cors from 'cors';

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Request logging middleware
app.use(requestLoggingMiddleware);

/**
 * Admin authentication middleware
 */
function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const apiKey = req.headers['x-api-key'];
  const adminKey = process.env.ADMIN_API_KEY;

  if (!adminKey) {
    res.status(500).json({ error: 'Admin API key not configured' });
    return;
  }

  if (apiKey !== adminKey) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  next();
}

/**
 * Health check endpoint
 */
app.get('/health', async (_req, res) => {
  const daStats = getDAFetcherStats();
  const l2s = await getL2s();
  const circuitStates = circuitBreaker.getAllStates();
  
  res.json({
    status: 'ok',
    poller: {
      running: isPollerRunning(),
    },
    daFetcher: {
      queued: daStats.queued,
      running: daStats.running,
    },
    circuitBreakers: Object.fromEntries(
      Array.from(circuitStates.entries()).map(([l2_id, state]) => [
        l2_id,
        { state: state.state, failures: state.failures },
      ])
    ),
    l2Count: l2s.length,
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /l2s - List all configured L2s
 */
app.get('/l2s', async (_req, res) => {
  try {
    const l2s = await getL2s();
    res.json({ l2s });
  } catch (error: any) {
    console.error('Error fetching L2s:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /l2s - Add new L2 configuration (admin only)
 */
app.post('/l2s', requireAdmin, async (req, res) => {
  try {
    const config: L2Config = req.body;

    // Validate required fields
    if (!config.id || !config.name || !config.type || !config.da_type) {
      res.status(400).json({
        error: 'Missing required fields: id, name, type, da_type',
      });
      return;
    }

    // Validate da_type enum
    const validDaTypes = ['L1Log', 'IPFS', 'Arweave', 'Custom'];
    if (!validDaTypes.includes(config.da_type)) {
      res.status(400).json({
        error: `Invalid da_type. Must be one of: ${validDaTypes.join(', ')}`,
      });
      return;
    }

    // Validate type-specific required fields
    if (config.da_type === 'L1Log' && !config.l1_contract_address) {
      res.status(400).json({
        error: 'l1_contract_address is required for da_type=L1Log',
      });
      return;
    }

    if ((config.da_type === 'IPFS' || config.da_type === 'Arweave') && !config.sequencer_api) {
      res.status(400).json({
        error: 'sequencer_api is required for da_type=IPFS or Arweave',
      });
      return;
    }

    // Check if L2 already exists
    const existing = await getL2(config.id);
    if (existing) {
      res.status(409).json({ error: 'L2 already exists' });
      return;
    }

    await insertL2(config);
    res.status(201).json({ message: 'L2 created', id: config.id });
  } catch (error: any) {
    console.error('Error creating L2:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /submissions - Query submissions with filters
 */
app.get('/submissions', async (req, res) => {
  try {
    const { l2_id, from, to, limit } = req.query;

    const submissions = await getSubmissions(
      l2_id as string | undefined,
      from ? new Date(from as string) : undefined,
      to ? new Date(to as string) : undefined,
      limit ? parseInt(limit as string) : 100
    );

    res.json({ submissions, count: submissions.length });
  } catch (error: any) {
    console.error('Error fetching submissions:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /submissions/:id - Get single submission
 */
app.get('/submissions/:id', async (req, res) => {
  try {
    const submission = await getSubmission(req.params.id);

    if (!submission) {
      res.status(404).json({ error: 'Submission not found' });
      return;
    }

    res.json(submission);
  } catch (error: any) {
    console.error('Error fetching submission:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /metrics - Get health metrics for L2 and time window
 */
app.get('/metrics', async (req, res) => {
  try {
    const { l2_id, window } = req.query;

    // Fetch stored metrics
    const storedMetrics = await getMetrics(
      l2_id as string | undefined,
      window as string | undefined
    );

    // Also compute real-time metrics if requested
    if (l2_id && window) {
      const now = new Date();
      const unit = (window as string).slice(-1);
      const amount = parseInt((window as string).slice(0, -1));

      let windowStart = new Date(now);
      if (unit === 'h') {
        windowStart.setHours(windowStart.getHours() - amount);
      } else if (unit === 'd') {
        windowStart.setDate(windowStart.getDate() - amount);
      }

      // Fetch submissions in window
      const submissions = await getSubmissionsFromDb(
        l2_id as string,
        windowStart,
        now,
        10000
      );

      // Compute score
      const fetchableCount = submissions.filter((s) => s.da_fetchable === true).length;
      const delays = submissions
        .filter((s) => s.posted_at_l1 && s.published_at_l2)
        .map((s) => {
          const delay =
            (s.posted_at_l1!.getTime() - s.published_at_l2.getTime()) / 1000;
          return delay;
        });

      const scoreInputs: ScoreInputs = {
        totalSubmissions: submissions.length,
        fetchableCount,
        delays,
      };

      const score = computeScore(scoreInputs);

      res.json({
        storedMetrics,
        realtimeMetrics: {
          l2_id,
          window_start: windowStart.toISOString(),
          window_end: now.toISOString(),
          total_submissions: submissions.length,
          da_available_count: fetchableCount,
          median_da_delay_seconds: score.medianDelay,
          da_health_score: score.healthScore,
          components: {
            availability: score.availability,
            normalized_delay: score.normalizedDelay,
            missing_rate: score.missingRate,
          },
        },
      });
    } else {
      res.json({ metrics: storedMetrics });
    }
  } catch (error: any) {
    console.error('Error fetching metrics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /alerts - Get recent alerts
 */
app.get('/alerts', async (req, res) => {
  try {
    const { l2_id, limit } = req.query;

    const alerts = await getAlerts(
      l2_id as string | undefined,
      limit ? parseInt(limit as string) : 50
    );

    res.json({ alerts, count: alerts.length });
  } catch (error: any) {
    console.error('Error fetching alerts:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /prom-metrics - Prometheus metrics endpoint
 */
app.get('/prom-metrics', (_req, res) => {
  res.set('Content-Type', 'text/plain; version=0.0.4');
  res.send(metrics.exportMetrics());
});

/**
 * POST /export - Generate CSV export
 */
app.post('/export', async (req, res) => {
  try {
    const { l2_id, from, to } = req.body;

    if (!l2_id) {
      res.status(400).json({ error: 'l2_id is required' });
      return;
    }

    const submissions = await getSubmissions(
      l2_id,
      from ? new Date(from) : undefined,
      to ? new Date(to) : undefined,
      100000 // Large limit for export
    );

    // Generate CSV
    const headers = [
      'id',
      'l2_id',
      'batch_seq',
      'published_at_l2',
      'posted_at_l1',
      'da_reference',
      'da_fetchable',
      'da_verified',
      'tx_count',
      'byte_size',
    ];

    let csv = headers.join(',') + '\n';

    for (const sub of submissions) {
      const row = [
        sub.id,
        sub.l2_id,
        sub.batch_seq,
        sub.published_at_l2.toISOString(),
        sub.posted_at_l1?.toISOString() || '',
        sub.da_reference,
        sub.da_fetchable?.toString() || '',
        sub.da_verified?.toString() || '',
        sub.tx_count?.toString() || '',
        sub.byte_size?.toString() || '',
      ];
      csv += row.join(',') + '\n';
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${l2_id}_submissions.csv"`);
    res.send(csv);
  } catch (error: any) {
    console.error('Error exporting CSV:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/v1/economics/:l2_id - Get cost analytics for an L2
 */
app.get('/api/v1/economics/:l2_id', async (req, res) => {
  try {
    const { l2_id } = req.params;
    const days = parseInt(req.query.days as string) || 7;
    
    const analytics = await getCostAnalytics(l2_id, days);
    res.json(analytics);
  } catch (error: any) {
    console.error('Error fetching cost analytics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/v1/economics/compare - Compare costs across all L2s
 */
app.get('/api/v1/economics/compare', async (req, res) => {
  try {
    const days = parseInt(req.query.days as string) || 7;
    const comparison = await getL2CostComparison(days);
    res.json({ comparison, period_days: days });
  } catch (error: any) {
    console.error('Error fetching cost comparison:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/v1/leaderboard - Get current L2 performance rankings
 */
app.get('/api/v1/leaderboard', async (req, res) => {
  try {
    const date = req.query.date ? new Date(req.query.date as string) : undefined;
    const leaderboard = await getLeaderboard(date);
    res.json({ leaderboard, generated_at: new Date().toISOString() });
  } catch (error: any) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/v1/leaderboard/:l2_id/history - Get ranking history for an L2
 */
app.get('/api/v1/leaderboard/:l2_id/history', async (req, res) => {
  try {
    const { l2_id } = req.params;
    const days = parseInt(req.query.days as string) || 30;
    
    const history = await getL2RankingHistory(l2_id, days);
    res.json({ l2_id, history, period_days: days });
  } catch (error: any) {
    console.error('Error fetching ranking history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/v1/incidents - Get active incidents
 */
app.get('/api/v1/incidents', async (req, res) => {
  try {
    const l2_id = req.query.l2_id as string | undefined;
    const incidents = await getActiveIncidents(l2_id);
    res.json({ incidents, count: incidents.length });
  } catch (error: any) {
    console.error('Error fetching incidents:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/v1/predictions/:l2_id - Get next batch prediction
 */
app.get('/api/v1/predictions/:l2_id', async (req, res) => {
  try {
    const { l2_id } = req.params;
    const prediction = await predictNextBatch(l2_id);
    
    if (!prediction) {
      res.status(404).json({ error: 'Insufficient data for prediction' });
      return;
    }
    
    res.json(prediction);
  } catch (error: any) {
    console.error('Error generating prediction:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/v1/predictions/:l2_id/accuracy - Get prediction accuracy stats
 */
app.get('/api/v1/predictions/:l2_id/accuracy', async (req, res) => {
  try {
    const { l2_id } = req.params;
    const days = parseInt(req.query.days as string) || 7;
    
    const accuracy = await getPredictionAccuracy(l2_id, days);
    res.json({ l2_id, accuracy, period_days: days });
  } catch (error: any) {
    console.error('Error fetching prediction accuracy:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Error handler
 */
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

export default app;
