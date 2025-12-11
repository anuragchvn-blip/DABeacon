import { Pool } from 'pg';
import { logger } from '../src/logger';

interface BackfillOptions {
  l2_id: string;
  from: Date;
  to: Date;
  batchSize: number;
  dryRun: boolean;
}

function parseArgs(): BackfillOptions {
  const args = process.argv.slice(2);
  const options: Partial<BackfillOptions> = {
    batchSize: 100,
    dryRun: false,
  };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--l2_id' && args[i + 1]) {
      options.l2_id = args[i + 1];
      i++;
    } else if (args[i] === '--from' && args[i + 1]) {
      options.from = new Date(args[i + 1]);
      i++;
    } else if (args[i] === '--to' && args[i + 1]) {
      options.to = new Date(args[i + 1]);
      i++;
    } else if (args[i] === '--batch-size' && args[i + 1]) {
      options.batchSize = parseInt(args[i + 1]);
      i++;
    } else if (args[i] === '--dry-run') {
      options.dryRun = true;
    }
  }

  if (!options.l2_id || !options.from || !options.to) {
    console.error('Usage: npm run backfill -- --l2_id <id> --from <date> --to <date> [--batch-size <n>] [--dry-run]');
    console.error('Example: npm run backfill -- --l2_id optimism --from 2024-01-01 --to 2024-01-31');
    process.exit(1);
  }

  return options as BackfillOptions;
}

async function backfill(options: BackfillOptions): Promise<void> {
  logger.info('Starting backfill', options);

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  const pool = new Pool({ connectionString });

  try {
    // Get L2 configuration
    const l2Result = await pool.query('SELECT * FROM l2s WHERE id = $1', [options.l2_id]);
    
    if (l2Result.rows.length === 0) {
      throw new Error(`L2 ${options.l2_id} not found`);
    }

    const l2 = l2Result.rows[0];
    logger.info('Found L2 configuration', { l2_id: l2.id, sequencer_api: l2.sequencer_api });

    // Get existing submissions count
    const existingResult = await pool.query(
      `SELECT COUNT(*) as count FROM submissions 
       WHERE l2_id = $1 AND published_at_l2 BETWEEN $2 AND $3`,
      [options.l2_id, options.from, options.to]
    );
    
    const existingCount = parseInt(existingResult.rows[0].count);
    logger.info('Existing submissions in range', { count: existingCount });

    // Fetch batches from sequencer (mock - implement based on L2's API)
    logger.info('Fetching batches from sequencer', {
      sequencerApi: l2.sequencer_api,
      from: options.from.toISOString(),
      to: options.to.toISOString(),
    });

    // This is a placeholder - actual implementation depends on L2's sequencer API
    // You would need to implement pagination and batch fetching logic here
    logger.warn('Backfill requires custom sequencer API integration');
    logger.info('Example: Iterate through date range, fetch batches, insert missing submissions');

    if (options.dryRun) {
      logger.info('Dry run complete - no changes made');
    } else {
      logger.info('Backfill complete');
    }

  } catch (error) {
    logger.error('Backfill failed', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

const options = parseArgs();
backfill(options);
