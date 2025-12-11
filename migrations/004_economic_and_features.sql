-- Economic Analytics Tables
-- Track DA costs, gas spending, and efficiency metrics

-- DA Cost Tracking
CREATE TABLE IF NOT EXISTS da_costs (
    id SERIAL PRIMARY KEY,
    l2_id TEXT NOT NULL REFERENCES l2s(id) ON DELETE CASCADE,
    submission_id TEXT REFERENCES submissions(id) ON DELETE CASCADE,
    l1_block_number BIGINT NOT NULL,
    gas_used BIGINT NOT NULL,
    gas_price BIGINT NOT NULL, -- in wei
    eth_price_usd DECIMAL(10, 2), -- ETH price at time of submission
    cost_eth DECIMAL(18, 9) NOT NULL, -- gas_used * gas_price / 1e18
    cost_usd DECIMAL(10, 2), -- cost_eth * eth_price_usd
    data_size_bytes BIGINT NOT NULL,
    cost_per_kb_usd DECIMAL(10, 4), -- cost_usd / (data_size_bytes / 1024)
    da_type TEXT NOT NULL, -- calldata | blob | compressed
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(submission_id)
);

-- Daily aggregated costs per L2
CREATE TABLE IF NOT EXISTS daily_cost_summary (
    id SERIAL PRIMARY KEY,
    l2_id TEXT NOT NULL REFERENCES l2s(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    total_submissions INT NOT NULL,
    total_bytes BIGINT NOT NULL,
    total_cost_eth DECIMAL(18, 9) NOT NULL,
    total_cost_usd DECIMAL(12, 2),
    avg_cost_per_kb_usd DECIMAL(10, 4),
    avg_gas_price BIGINT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(l2_id, date)
);

-- Predictive Analytics Tables
CREATE TABLE IF NOT EXISTS batch_predictions (
    id SERIAL PRIMARY KEY,
    l2_id TEXT NOT NULL REFERENCES l2s(id) ON DELETE CASCADE,
    predicted_next_batch_time TIMESTAMPTZ NOT NULL,
    predicted_cost_eth DECIMAL(18, 9),
    predicted_cost_usd DECIMAL(10, 2),
    confidence_score FLOAT, -- 0-1
    actual_batch_time TIMESTAMPTZ,
    actual_cost_eth DECIMAL(18, 9),
    prediction_error_seconds INT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Incident tracking
CREATE TABLE IF NOT EXISTS incidents (
    id SERIAL PRIMARY KEY,
    l2_id TEXT NOT NULL REFERENCES l2s(id) ON DELETE CASCADE,
    incident_type TEXT NOT NULL, -- da_failure | delayed_batch | high_cost | reorg | censorship
    severity TEXT NOT NULL, -- low | medium | high | critical
    title TEXT NOT NULL,
    description TEXT,
    detected_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ,
    auto_resolved BOOLEAN DEFAULT false,
    metadata JSONB DEFAULT '{}',
    webhook_sent BOOLEAN DEFAULT false
);

-- Leaderboard metrics (computed daily)
CREATE TABLE IF NOT EXISTS leaderboard_metrics (
    id SERIAL PRIMARY KEY,
    l2_id TEXT NOT NULL REFERENCES l2s(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    
    -- Performance scores
    speed_score FLOAT, -- 0-100, based on avg lag
    reliability_score FLOAT, -- 0-100, based on DA availability
    efficiency_score FLOAT, -- 0-100, based on cost per KB
    overall_score FLOAT, -- weighted average
    
    -- Raw metrics
    avg_lag_seconds FLOAT,
    da_availability_percent FLOAT,
    avg_cost_per_kb_usd DECIMAL(10, 4),
    total_batches INT,
    
    -- Rankings
    speed_rank INT,
    reliability_rank INT,
    efficiency_rank INT,
    overall_rank INT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(l2_id, date)
);

-- API Keys for developer access
CREATE TABLE IF NOT EXISTS api_keys (
    id SERIAL PRIMARY KEY,
    key_hash TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    tier TEXT NOT NULL DEFAULT 'free', -- free | pro | enterprise
    rate_limit_per_minute INT DEFAULT 60,
    created_by TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT true
);

-- Webhook subscriptions
CREATE TABLE IF NOT EXISTS webhook_subscriptions (
    id SERIAL PRIMARY KEY,
    api_key_id INT REFERENCES api_keys(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    event_types TEXT[] NOT NULL, -- ['incident', 'batch_submitted', 'cost_spike']
    l2_filter TEXT[], -- null = all L2s
    is_active BOOLEAN DEFAULT true,
    secret TEXT, -- for HMAC signature
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_triggered_at TIMESTAMPTZ,
    failed_attempts INT DEFAULT 0
);

-- Webhook delivery log
CREATE TABLE IF NOT EXISTS webhook_deliveries (
    id SERIAL PRIMARY KEY,
    subscription_id INT REFERENCES webhook_subscriptions(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    payload JSONB NOT NULL,
    http_status INT,
    response_time_ms INT,
    error_message TEXT,
    delivered_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_da_costs_l2_timestamp ON da_costs(l2_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_da_costs_timestamp ON da_costs(timestamp);
CREATE INDEX IF NOT EXISTS idx_daily_cost_summary_l2_date ON daily_cost_summary(l2_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_l2_detected ON incidents(l2_id, detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_unresolved ON incidents(resolved_at) WHERE resolved_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_leaderboard_date ON leaderboard_metrics(date DESC, overall_rank);
CREATE INDEX IF NOT EXISTS idx_webhook_subs_active ON webhook_subscriptions(is_active) WHERE is_active = true;

-- Mark migration as applied
INSERT INTO migrations (name) VALUES ('004_economic_and_features.sql')
ON CONFLICT (name) DO NOTHING;
