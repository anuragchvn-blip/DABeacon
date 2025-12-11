import dotenv from 'dotenv';
dotenv.config();

async function main() {
  const { initDb, getDb } = await import('../src/db.js');
  initDb();
  const pool = getDb();
  console.log('Resetting last_l1_block_scanned to 0...');
  await pool.query('UPDATE l2_config SET last_l1_block_scanned = 0');
  console.log('Reset complete.');
  process.exit(0);
}

main().catch((err) => {
  console.error('Error in reset_scan:', err);
  process.exit(1);
});
