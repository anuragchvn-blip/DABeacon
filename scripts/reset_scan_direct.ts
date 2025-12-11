import dotenv from 'dotenv';
dotenv.config();
import pg from 'pg';
const { Pool } = pg;

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });

  console.log('Resetting last_l1_block_scanned to 0...');
  await pool.query('UPDATE l2s SET last_l1_block_scanned = 0');
  console.log('Reset complete.');
  await pool.end();
  process.exit(0);
}

main().catch((err) => {
  console.error('Error in reset_scan:', err);
  process.exit(1);
});
