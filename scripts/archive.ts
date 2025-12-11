import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import { logger } from '../src/logger';

interface ArchiveOptions {
  cutoffDays: number;
  outputDir: string;
  dryRun: boolean;
}

function parseArgs(): ArchiveOptions {
  const args = process.argv.slice(2);
  const options: Partial<ArchiveOptions> = {
    cutoffDays: 90,
    outputDir: './archives',
    dryRun: false,
  };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--cutoff-days' && args[i + 1]) {
      options.cutoffDays = parseInt(args[i + 1]);
      i++;
    } else if (args[i] === '--output-dir' && args[i + 1]) {
      options.outputDir = args[i + 1];
      i++;
    } else if (args[i] === '--dry-run') {
      options.dryRun = true;
    }
  }

  return options as ArchiveOptions;
}

async function archive(options: ArchiveOptions): Promise<void> {
  logger.info('Starting archive job', options);

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  const pool = new Pool({ connectionString });

  try {
    // Calculate cutoff date
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - options.cutoffDays);

    logger.info('Archive cutoff date', { cutoffDate: cutoffDate.toISOString() });

    // Count submissions to archive
    const countResult = await pool.query(
      'SELECT COUNT(*) as count FROM submissions WHERE inserted_at < $1',
      [cutoffDate]
    );
    
    const archiveCount = parseInt(countResult.rows[0].count);
    logger.info('Submissions to archive', { count: archiveCount });

    if (archiveCount === 0) {
      logger.info('No submissions to archive');
      return;
    }

    if (options.dryRun) {
      logger.info('Dry run - would archive', { count: archiveCount });
      return;
    }

    // Create output directory
    if (!fs.existsSync(options.outputDir)) {
      fs.mkdirSync(options.outputDir, { recursive: true });
    }

    // Export to CSV (simplified - for Parquet, use parquetjs or apache-arrow)
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const outputFile = path.join(options.outputDir, `submissions_archive_${timestamp}.csv`);

    logger.info('Exporting to CSV', { outputFile });

    const submissions = await pool.query(
      'SELECT * FROM submissions WHERE inserted_at < $1 ORDER BY inserted_at',
      [cutoffDate]
    );

    // Generate CSV
    const headers = Object.keys(submissions.rows[0] || {});
    let csv = headers.join(',') + '\\n';

    for (const row of submissions.rows) {
      const values = headers.map(h => {
        const val = row[h];
        if (val === null || val === undefined) return '';
        if (val instanceof Date) return val.toISOString();
        if (typeof val === 'object') return JSON.stringify(val).replace(/"/g, '""');
        return String(val).replace(/"/g, '""');
      });
      csv += values.join(',') + '\\n';
    }

    fs.writeFileSync(outputFile, csv);
    logger.info('Export complete', { file: outputFile, rows: submissions.rows.length });

    // Delete archived submissions
    const deleteResult = await pool.query(
      'DELETE FROM submissions WHERE inserted_at < $1',
      [cutoffDate]
    );

    logger.info('Deleted archived submissions', { count: deleteResult.rowCount });

    logger.info('Archive job complete');

  } catch (error) {
    logger.error('Archive job failed', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

const options = parseArgs();
archive(options);
