-- Quick fix: Add last_l1_block_scanned column if it doesn't exist
ALTER TABLE l2s ADD COLUMN IF NOT EXISTS last_l1_block_scanned BIGINT DEFAULT 0;
