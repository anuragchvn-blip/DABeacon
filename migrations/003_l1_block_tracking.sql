-- Migration 003: L1 Block Tracking for Batch Monitoring
-- This migration adds fields to track L1 block scanning progress

BEGIN;

-- Add last_l1_block_scanned to l2s table
-- This tracks which L1 block we've scanned up to for each L2
ALTER TABLE l2s ADD COLUMN IF NOT EXISTS last_l1_block_scanned BIGINT DEFAULT 0;

-- Add index for efficient querying
CREATE INDEX IF NOT EXISTS idx_l2s_last_l1_block ON l2s(last_l1_block_scanned);

-- Add l1_block_number to submissions table
-- This is the L1 block where the batch was submitted
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS l1_block_number BIGINT;

-- Add index for L1 block queries
CREATE INDEX IF NOT EXISTS idx_submissions_l1_block ON submissions(l1_block_number);

-- Record this migration
INSERT INTO migrations (name, applied_at)
VALUES ('003_l1_block_tracking', NOW())
ON CONFLICT (name) DO NOTHING;

COMMIT;
