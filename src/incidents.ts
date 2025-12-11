import { getDb } from './db.js';
import { logger } from './logger.js';

/**
 * Incident Detection & Response System
 * Monitors for DA failures, delays, cost spikes, and anomalies
 */

export type IncidentType = 'da_failure' | 'delayed_batch' | 'high_cost' | 'reorg' | 'censorship' | 'anomaly';
export type IncidentSeverity = 'low' | 'medium' | 'high' | 'critical';

interface Incident {
  l2_id: string;
  incident_type: IncidentType;
  severity: IncidentSeverity;
  title: string;
  description?: string;
  metadata?: Record<string, any>;
}

// Thresholds for incident detection
const THRESHOLDS = {
  MAX_BATCH_DELAY_SECONDS: 3600, // 1 hour
  DA_FAILURE_THRESHOLD: 0.95, // 95% availability
  COST_SPIKE_MULTIPLIER: 3, // 3x normal cost
  MIN_BATCH_INTERVAL_SECONDS: 60, // Expected minimum
  MAX_BATCH_INTERVAL_SECONDS: 1800 // 30 minutes
};

/**
 * Create an incident record
 */
export async function createIncident(incident: Incident): Promise<number> {
  const db = getDb();
  
  const result = await db.query(
    `INSERT INTO incidents (l2_id, incident_type, severity, title, description, metadata)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [
      incident.l2_id,
      incident.incident_type,
      incident.severity,
      incident.title,
      incident.description || null,
      JSON.stringify(incident.metadata || {})
    ]
  );

  const incidentId = result.rows[0].id;
  
  logger.warn('Incident created', {
    incident_id: incidentId,
    l2_id: incident.l2_id,
    type: incident.incident_type,
    severity: incident.severity,
    title: incident.title
  });

  // Trigger webhook notifications
  await triggerWebhooksForIncident(incidentId, incident);

  return incidentId;
}

/**
 * Resolve an incident
 */
export async function resolveIncident(incidentId: number, autoResolved: boolean = false): Promise<void> {
  const db = getDb();
  
  await db.query(
    `UPDATE incidents 
     SET resolved_at = NOW(), auto_resolved = $1
     WHERE id = $2 AND resolved_at IS NULL`,
    [autoResolved, incidentId]
  );

  logger.info('Incident resolved', { incident_id: incidentId, auto_resolved: autoResolved });
}

/**
 * Check for delayed batches
 */
export async function detectDelayedBatches(): Promise<void> {
  const db = getDb();
  
  // Find L2s with no recent submissions
  const result = await db.query(
    `SELECT 
      l2s.id,
      l2s.name,
      MAX(submissions.posted_at_l1) as last_submission,
      EXTRACT(EPOCH FROM (NOW() - MAX(submissions.posted_at_l1))) as delay_seconds
    FROM l2s
    LEFT JOIN submissions ON l2s.id = submissions.l2_id
    GROUP BY l2s.id, l2s.name
    HAVING EXTRACT(EPOCH FROM (NOW() - MAX(submissions.posted_at_l1))) > $1`,
    [THRESHOLDS.MAX_BATCH_DELAY_SECONDS]
  );

  for (const row of result.rows) {
    // Check if incident already exists
    const existing = await db.query(
      `SELECT id FROM incidents 
       WHERE l2_id = $1 AND incident_type = 'delayed_batch' AND resolved_at IS NULL`,
      [row.id]
    );

    if (existing.rows.length === 0) {
      await createIncident({
        l2_id: row.id,
        incident_type: 'delayed_batch',
        severity: row.delay_seconds > 7200 ? 'critical' : 'high',
        title: `${row.name} batch submission delayed`,
        description: `No batch submitted in ${Math.floor(row.delay_seconds / 60)} minutes`,
        metadata: {
          delay_seconds: row.delay_seconds,
          last_submission: row.last_submission
        }
      });
    }
  }
}

/**
 * Check for DA failures
 */
export async function detectDAFailures(): Promise<void> {
  const db = getDb();
  
  // Check last 100 submissions for each L2
  const result = await db.query(
    `SELECT 
      l2_id,
      COUNT(*) as total,
      SUM(CASE WHEN da_fetchable = false THEN 1 ELSE 0 END) as failed,
      CAST(SUM(CASE WHEN da_fetchable = false THEN 1 ELSE 0 END) AS FLOAT) / COUNT(*) as failure_rate
    FROM (
      SELECT l2_id, da_fetchable
      FROM submissions
      WHERE da_fetchable IS NOT NULL
      ORDER BY posted_at_l1 DESC
      LIMIT 100
    ) recent
    GROUP BY l2_id
    HAVING CAST(SUM(CASE WHEN da_fetchable = false THEN 1 ELSE 0 END) AS FLOAT) / COUNT(*) > $1`,
    [1 - THRESHOLDS.DA_FAILURE_THRESHOLD]
  );

  for (const row of result.rows) {
    const existing = await db.query(
      `SELECT id FROM incidents 
       WHERE l2_id = $1 AND incident_type = 'da_failure' AND resolved_at IS NULL`,
      [row.l2_id]
    );

    if (existing.rows.length === 0) {
      await createIncident({
        l2_id: row.l2_id,
        incident_type: 'da_failure',
        severity: row.failure_rate > 0.2 ? 'critical' : 'high',
        title: `High DA failure rate detected`,
        description: `${(row.failure_rate * 100).toFixed(1)}% of recent batches have failed DA verification`,
        metadata: {
          failure_rate: row.failure_rate,
          failed_count: row.failed,
          total_checked: row.total
        }
      });
    }
  }
}

/**
 * Check for cost spikes
 */
export async function detectCostSpikes(): Promise<void> {
  const db = getDb();
  
  // Compare today's costs to 7-day average
  const result = await db.query(
    `WITH recent_avg AS (
      SELECT 
        l2_id,
        AVG(cost_per_kb_usd) as avg_cost
      FROM da_costs
      WHERE timestamp >= NOW() - INTERVAL '7 days'
        AND timestamp < CURRENT_DATE
      GROUP BY l2_id
    ),
    today_costs AS (
      SELECT 
        l2_id,
        AVG(cost_per_kb_usd) as current_cost
      FROM da_costs
      WHERE DATE(timestamp) = CURRENT_DATE
      GROUP BY l2_id
    )
    SELECT 
      t.l2_id,
      t.current_cost,
      r.avg_cost,
      t.current_cost / r.avg_cost as cost_multiplier
    FROM today_costs t
    JOIN recent_avg r ON t.l2_id = r.l2_id
    WHERE t.current_cost / r.avg_cost > $1`,
    [THRESHOLDS.COST_SPIKE_MULTIPLIER]
  );

  for (const row of result.rows) {
    const existing = await db.query(
      `SELECT id FROM incidents 
       WHERE l2_id = $1 AND incident_type = 'high_cost' 
         AND detected_at > CURRENT_DATE AND resolved_at IS NULL`,
      [row.l2_id]
    );

    if (existing.rows.length === 0) {
      await createIncident({
        l2_id: row.l2_id,
        incident_type: 'high_cost',
        severity: row.cost_multiplier > 5 ? 'high' : 'medium',
        title: `Unusual DA cost spike detected`,
        description: `Current cost is ${row.cost_multiplier.toFixed(1)}x higher than 7-day average`,
        metadata: {
          current_cost: row.current_cost,
          avg_cost: row.avg_cost,
          multiplier: row.cost_multiplier
        }
      });
    }
  }
}

/**
 * Run all incident detection checks
 */
export async function runIncidentDetection(): Promise<void> {
  logger.info('Running incident detection checks');
  
  try {
    await Promise.all([
      detectDelayedBatches(),
      detectDAFailures(),
      detectCostSpikes()
    ]);
  } catch (err) {
    logger.error('Error during incident detection', { error: err });
  }
}

/**
 * Trigger webhooks for an incident
 */
async function triggerWebhooksForIncident(incidentId: number, incident: Incident): Promise<void> {
  const db = getDb();
  
  // Find active webhook subscriptions for this event type
  const subscriptions = await db.query(
    `SELECT ws.id, ws.url, ws.secret, ak.name
     FROM webhook_subscriptions ws
     JOIN api_keys ak ON ws.api_key_id = ak.id
     WHERE ws.is_active = true
       AND 'incident' = ANY(ws.event_types)
       AND (ws.l2_filter IS NULL OR $1 = ANY(ws.l2_filter))`,
    [incident.l2_id]
  );

  for (const sub of subscriptions.rows) {
    // This would actually send the webhook
    // For now, just log it
    logger.info('Webhook triggered', {
      subscription_id: sub.id,
      url: sub.url,
      incident_id: incidentId
    });
    
    // TODO: Implement actual HTTP webhook delivery
  }
}

/**
 * Get active incidents for an L2
 */
export async function getActiveIncidents(l2_id?: string): Promise<any[]> {
  const db = getDb();
  
  const query = l2_id
    ? `SELECT * FROM incidents WHERE l2_id = $1 AND resolved_at IS NULL ORDER BY detected_at DESC`
    : `SELECT * FROM incidents WHERE resolved_at IS NULL ORDER BY detected_at DESC`;
    
  const params = l2_id ? [l2_id] : [];
  const result = await db.query(query, params);
  
  return result.rows;
}
