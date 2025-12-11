-- DABeacon Production Enhancements
-- Schema improvements for scalability and reliability

-- Add unique constraint to submissions (prevent duplicates)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'submissions_id_unique'
    ) THEN
        ALTER TABLE submissions ADD CONSTRAINT submissions_id_unique UNIQUE (id);
    END IF;
END $$;

-- Add compound index for efficient L2 batch queries
CREATE INDEX IF NOT EXISTS idx_submissions_l2_batch ON submissions(l2_id, batch_seq);

-- Add alert deduplication fields
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'alerts' AND column_name = 'last_sent'
    ) THEN
        ALTER TABLE alerts ADD COLUMN last_sent TIMESTAMPTZ;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'alerts' AND column_name = 'trigger_count'
    ) THEN
        ALTER TABLE alerts ADD COLUMN trigger_count INT DEFAULT 1;
    END IF;
END $$;

-- Add index for alert deduplication lookups
CREATE INDEX IF NOT EXISTS idx_alerts_dedup ON alerts(l2_id, alert_type, sent_at DESC);

-- Add L2 health tracking fields for circuit breaker
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'l2s' AND column_name = 'health_status'
    ) THEN
        ALTER TABLE l2s ADD COLUMN health_status TEXT DEFAULT 'healthy';
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'l2s' AND column_name = 'consecutive_failures'
    ) THEN
        ALTER TABLE l2s ADD COLUMN consecutive_failures INT DEFAULT 0;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'l2s' AND column_name = 'last_failure_at'
    ) THEN
        ALTER TABLE l2s ADD COLUMN last_failure_at TIMESTAMPTZ;
    END IF;
END $$;

-- Mark migration as applied
INSERT INTO migrations (name) VALUES ('002_enhancements.sql')
ON CONFLICT (name) DO NOTHING;
