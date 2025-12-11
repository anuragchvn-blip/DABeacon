import { Pool } from 'pg';

// Database connection pool
let pool: Pool | null = null;

/**
 * Initialize database connection pool
 */
export function initDb(): Pool {
  if (pool) {
    return pool;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  pool = new Pool({
    connectionString,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  });

  // Log pool errors
  pool.on('error', (err) => {
    console.error('Unexpected database pool error:', err);
  });

  return pool;
}

/**
 * Get database pool instance
 */
export function getDb(): Pool {
  if (!pool) {
    throw new Error('Database not initialized. Call initDb() first.');
  }
  return pool;
}

/**
 * Close database connection pool
 */
export async function closeDb(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

// L2 operations
export interface L2Config {
  id: string;
  name: string;
  type: string;
  sequencer_api: string;
  l1_contract_address?: string;
  da_type: string;
  notes?: Record<string, any>;
}

export async function getL2s(): Promise<L2Config[]> {
  const db = getDb();
  const result = await db.query('SELECT * FROM l2s ORDER BY id');
  return result.rows;
}

export async function getL2(id: string): Promise<L2Config | null> {
  const db = getDb();
  const result = await db.query('SELECT * FROM l2s WHERE id = $1', [id]);
  return result.rows[0] || null;
}

export async function insertL2(config: L2Config): Promise<void> {
  const db = getDb();
  await db.query(
    `INSERT INTO l2s (id, name, type, sequencer_api, l1_contract_address, da_type, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      config.id,
      config.name,
      config.type,
      config.sequencer_api,
      config.l1_contract_address || null,
      config.da_type,
      config.notes || {},
    ]
  );
}

// Submission operations
export interface Submission {
  id: string;
  l2_id: string;
  batch_seq: number;
  published_at_l2: Date;
  posted_tx_hash?: string;
  posted_at_l1?: Date;
  da_reference: string;
  da_fetchable?: boolean;
  da_verified?: boolean;
  tx_count?: number;
  byte_size?: number;
  raw_meta?: Record<string, any>;
}

export async function insertSubmission(submission: Submission): Promise<void> {
  const db = getDb();
  await db.query(
    `INSERT INTO submissions (
      id, l2_id, batch_seq, published_at_l2, posted_tx_hash, 
      posted_at_l1, da_reference, da_fetchable, da_verified,
      tx_count, byte_size, raw_meta
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    ON CONFLICT (id) DO NOTHING`,
    [
      submission.id,
      submission.l2_id,
      submission.batch_seq,
      submission.published_at_l2,
      submission.posted_tx_hash || null,
      submission.posted_at_l1 || null,
      submission.da_reference,
      submission.da_fetchable !== undefined ? submission.da_fetchable : null,
      submission.da_verified !== undefined ? submission.da_verified : null,
      submission.tx_count || null,
      submission.byte_size || null,
      submission.raw_meta || {},
    ]
  );
}

export async function updateSubmission(
  id: string,
  updates: Partial<Submission>
): Promise<void> {
  const db = getDb();
  const fields: string[] = [];
  const values: any[] = [];
  let paramIndex = 1;

  if (updates.posted_at_l1 !== undefined) {
    fields.push(`posted_at_l1 = $${paramIndex++}`);
    values.push(updates.posted_at_l1);
  }
  if (updates.da_fetchable !== undefined) {
    fields.push(`da_fetchable = $${paramIndex++}`);
    values.push(updates.da_fetchable);
  }
  if (updates.da_verified !== undefined) {
    fields.push(`da_verified = $${paramIndex++}`);
    values.push(updates.da_verified);
  }

  if (fields.length === 0) return;

  values.push(id);
  await db.query(
    `UPDATE submissions SET ${fields.join(', ')} WHERE id = $${paramIndex}`,
    values
  );
}

export async function getSubmission(id: string): Promise<Submission | null> {
  const db = getDb();
  const result = await db.query('SELECT * FROM submissions WHERE id = $1', [id]);
  return result.rows[0] || null;
}

export async function getSubmissions(
  l2_id?: string,
  from?: Date,
  to?: Date,
  limit: number = 100
): Promise<Submission[]> {
  const db = getDb();
  const conditions: string[] = [];
  const values: any[] = [];
  let paramIndex = 1;

  if (l2_id) {
    conditions.push(`l2_id = $${paramIndex++}`);
    values.push(l2_id);
  }
  if (from) {
    conditions.push(`published_at_l2 >= $${paramIndex++}`);
    values.push(from);
  }
  if (to) {
    conditions.push(`published_at_l2 <= $${paramIndex++}`);
    values.push(to);
  }

  const whereClause = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';
  values.push(limit);

  const result = await db.query(
    `SELECT * FROM submissions ${whereClause} ORDER BY published_at_l2 DESC LIMIT $${paramIndex}`,
    values
  );
  return result.rows;
}

export async function getLastSeenSeq(l2_id: string): Promise<number> {
  const db = getDb();
  const result = await db.query(
    'SELECT COALESCE(MAX(batch_seq), 0) as max_seq FROM submissions WHERE l2_id = $1',
    [l2_id]
  );
  return result.rows[0].max_seq;
}

// Metrics operations
export interface Metric {
  l2_id: string;
  window_start: Date;
  window_end: Date;
  total_submissions: number;
  da_available_count: number;
  median_da_delay_seconds?: number;
  da_health_score: number;
}

export async function insertMetric(metric: Metric): Promise<void> {
  const db = getDb();
  await db.query(
    `INSERT INTO metrics (
      l2_id, window_start, window_end, total_submissions,
      da_available_count, median_da_delay_seconds, da_health_score
    ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      metric.l2_id,
      metric.window_start,
      metric.window_end,
      metric.total_submissions,
      metric.da_available_count,
      metric.median_da_delay_seconds || null,
      metric.da_health_score,
    ]
  );
}

export async function getMetrics(
  l2_id?: string,
  window?: string
): Promise<Metric[]> {
  const db = getDb();
  let query = 'SELECT * FROM metrics';
  const values: any[] = [];
  const conditions: string[] = [];
  let paramIndex = 1;

  if (l2_id) {
    conditions.push(`l2_id = $${paramIndex++}`);
    values.push(l2_id);
  }

  if (window) {
    // Parse window like "1h", "1d"
    const now = new Date();
    const unit = window.slice(-1);
    const amount = parseInt(window.slice(0, -1));
    
    let windowStart = new Date(now);
    if (unit === 'h') {
      windowStart.setHours(windowStart.getHours() - amount);
    } else if (unit === 'd') {
      windowStart.setDate(windowStart.getDate() - amount);
    }
    
    conditions.push(`window_end >= $${paramIndex++}`);
    values.push(windowStart);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' ORDER BY window_end DESC';

  const result = await db.query(query, values);
  return result.rows;
}

// Alert operations
export interface Alert {
  l2_id: string;
  alert_type: string;
  message: string;
  severity: 'warning' | 'critical';
  metadata?: Record<string, any>;
}

export async function insertAlert(alert: Alert): Promise<void> {
  const db = getDb();
  await db.query(
    `INSERT INTO alerts (l2_id, alert_type, message, severity, metadata)
     VALUES ($1, $2, $3, $4, $5)`,
    [alert.l2_id, alert.alert_type, alert.message, alert.severity, alert.metadata || {}]
  );
}

export async function getAlerts(l2_id?: string, limit: number = 50): Promise<Alert[]> {
  const db = getDb();
  let query = 'SELECT * FROM alerts';
  const values: any[] = [];

  if (l2_id) {
    query += ' WHERE l2_id = $1';
    values.push(l2_id);
  }

  query += ' ORDER BY sent_at DESC LIMIT $' + (values.length + 1);
  values.push(limit);

  const result = await db.query(query, values);
  return result.rows;
}

/**
 * Generate deterministic lock ID from string (for per-L2 locks)
 */
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

/**
 * Try to acquire advisory lock for poller leadership (global)
 */
export async function tryAcquireLock(lockId: number): Promise<boolean> {
  const db = getDb();
  const result = await db.query('SELECT pg_try_advisory_lock($1)', [lockId]);
  return result.rows[0].pg_try_advisory_lock;
}

/**
 * Release advisory lock (global)
 */
export async function releaseLock(lockId: number): Promise<void> {
  const db = getDb();
  await db.query('SELECT pg_advisory_unlock($1)', [lockId]);
}

/**
 * Try to acquire per-L2 advisory lock (enables horizontal scaling)
 */
export async function tryAcquireLockForL2(l2_id: string): Promise<boolean> {
  const lockId = hashString(`l2:${l2_id}`);
  return tryAcquireLock(lockId);
}

/**
 * Release per-L2 advisory lock
 */
export async function releaseLockForL2(l2_id: string): Promise<void> {
  const lockId = hashString(`l2:${l2_id}`);
  return releaseLock(lockId);
}

/**
 * Insert or update alert with deduplication
 * Prevents spam by incrementing count if same alert exists within dedup window
 */
export async function insertAlertWithDedup(alert: Alert, dedupWindowMinutes: number = 60): Promise<void> {
  const db = getDb();
  
  // Check for existing alert within dedup window
  const dedupCheck = await db.query(
    `SELECT id, trigger_count FROM alerts 
     WHERE l2_id = $1 AND alert_type = $2 
     AND sent_at > NOW() - INTERVAL '${dedupWindowMinutes} minutes'
     ORDER BY sent_at DESC LIMIT 1`,
    [alert.l2_id, alert.alert_type]
  );

  if (dedupCheck.rows.length > 0) {
    // Update existing alert
    const existingId = dedupCheck.rows[0].id;
    const newCount = (dedupCheck.rows[0].trigger_count || 1) + 1;
    
    await db.query(
      `UPDATE alerts 
       SET last_sent = NOW(), trigger_count = $1, message = $2, metadata = $3
       WHERE id = $4`,
      [newCount, alert.message, alert.metadata || {}, existingId]
    );
  } else {
    // Insert new alert
    await db.query(
      `INSERT INTO alerts (l2_id, alert_type, message, severity, metadata, last_sent, trigger_count)
       VALUES ($1, $2, $3, $4, $5, NOW(), 1)`,
      [alert.l2_id, alert.alert_type, alert.message, alert.severity, alert.metadata || {}]
    );
  }
}

/**
 * Update L2 health status (for circuit breaker)
 */
export async function updateL2Health(
  l2_id: string,
  status: 'healthy' | 'degraded' | 'failing',
  consecutiveFailures: number
): Promise<void> {
  const db = getDb();
  await db.query(
    `UPDATE l2s 
     SET health_status = $1, consecutive_failures = $2, last_failure_at = NOW()
     WHERE id = $3`,
    [status, consecutiveFailures, l2_id]
  );
}

/**
 * Reset L2 health on successful poll
 */
export async function resetL2Health(l2_id: string): Promise<void> {
  const db = getDb();
  await db.query(
    `UPDATE l2s 
     SET health_status = 'healthy', consecutive_failures = 0, last_failure_at = NULL
     WHERE id = $1`,
    [l2_id]
  );
}

/**
 * Get last L1 block scanned for an L2
 */
export async function getLastL1BlockScanned(l2_id: string): Promise<number> {
  const db = getDb();
  const result = await db.query(
    'SELECT last_l1_block_scanned FROM l2s WHERE id = $1',
    [l2_id]
  );
  
  if (result.rows.length === 0) {
    return 0;
  }
  
  return parseInt(result.rows[0].last_l1_block_scanned) || 0;
}

/**
 * Update last L1 block scanned for an L2
 */
export async function updateLastL1BlockScanned(
  l2_id: string,
  blockNumber: number
): Promise<void> {
  const db = getDb();
  await db.query(
    'UPDATE l2s SET last_l1_block_scanned = $1 WHERE id = $2',
    [blockNumber, l2_id]
  );
}

