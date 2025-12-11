-- DABeacon Database Schema
-- Exact schema from specification

-- L2 configurations table
CREATE TABLE IF NOT EXISTS l2s (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL, -- zk-rollup | optimistic | sequencer
    sequencer_api TEXT NOT NULL,
    l1_contract_address TEXT,
    da_type TEXT NOT NULL, -- L1Log | IPFS | Arweave | Custom
    notes JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Submission records table
CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY,
    l2_id TEXT NOT NULL REFERENCES l2s(id) ON DELETE CASCADE,
    batch_seq BIGINT NOT NULL,
    published_at_l2 TIMESTAMPTZ NOT NULL,
    posted_tx_hash TEXT,
    posted_at_l1 TIMESTAMPTZ,
    da_reference TEXT NOT NULL,
    da_fetchable BOOLEAN DEFAULT NULL,
    da_verified BOOLEAN DEFAULT NULL,
    tx_count INT,
    byte_size BIGINT,
    raw_meta JSONB DEFAULT '{}',
    inserted_at TIMESTAMPTZ DEFAULT NOW()
);

-- Metrics table (computed/materialized)
CREATE TABLE IF NOT EXISTS metrics (
    id SERIAL PRIMARY KEY,
    l2_id TEXT NOT NULL REFERENCES l2s(id) ON DELETE CASCADE,
    window_start TIMESTAMPTZ NOT NULL,
    window_end TIMESTAMPTZ NOT NULL,
    total_submissions INT NOT NULL,
    da_available_count INT NOT NULL,
    median_da_delay_seconds FLOAT,
    da_health_score FLOAT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Alerts table
CREATE TABLE IF NOT EXISTS alerts (
    id SERIAL PRIMARY KEY,
    l2_id TEXT NOT NULL REFERENCES l2s(id) ON DELETE CASCADE,
    alert_type TEXT NOT NULL,
    message TEXT NOT NULL,
    severity TEXT NOT NULL, -- warning | critical
    metadata JSONB DEFAULT '{}',
    sent_at TIMESTAMPTZ DEFAULT NOW()
);

-- Migration tracking
CREATE TABLE IF NOT EXISTS migrations (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    applied_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_submissions_l2_id ON submissions(l2_id);
CREATE INDEX IF NOT EXISTS idx_submissions_batch_seq ON submissions(l2_id, batch_seq);
CREATE INDEX IF NOT EXISTS idx_submissions_inserted_at ON submissions(inserted_at);
CREATE INDEX IF NOT EXISTS idx_submissions_posted_at_l1 ON submissions(posted_at_l1);
CREATE INDEX IF NOT EXISTS idx_submissions_da_fetchable ON submissions(da_fetchable);

CREATE INDEX IF NOT EXISTS idx_metrics_l2_id ON metrics(l2_id);
CREATE INDEX IF NOT EXISTS idx_metrics_window ON metrics(l2_id, window_start, window_end);

CREATE INDEX IF NOT EXISTS idx_alerts_l2_id ON alerts(l2_id);
CREATE INDEX IF NOT EXISTS idx_alerts_sent_at ON alerts(sent_at);

-- Mark migration as applied
INSERT INTO migrations (name) VALUES ('001_schema.sql')
ON CONFLICT (name) DO NOTHING;
