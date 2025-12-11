// Quick test script for DABeacon
import { initDb, getDb, closeDb } from './src/db';
import { initL1Provider } from './src/l1';
import { logger } from './src/logger';

async function test() {
  try {
    logger.info('🚀 Testing DABeacon setup...');

    // Test 1: Database connection
    logger.info('Test 1: Checking database connection...');
    initDb();
    const db = getDb();
    const result = await db.query('SELECT NOW() as time, version() as version');
    logger.info('✅ Database connected', {
      time: result.rows[0].time,
      dbVersion: result.rows[0].version.split(' ')[0] + ' ' + result.rows[0].version.split(' ')[1]
    });

    // Test 2: Check tables
    logger.info('Test 2: Checking tables...');
    const tables = await db.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    logger.info('✅ Tables found', { 
      count: tables.rows.length, 
      tables: tables.rows.map(r => r.table_name) 
    });

    // Test 3: L1 Provider
    logger.info('Test 3: Checking L1 RPC connection...');
    const provider = initL1Provider();
    const blockNumber = await provider.getBlockNumber();
    logger.info('✅ L1 RPC connected', { latestBlock: blockNumber });

    logger.info('🎉 All tests passed! DABeacon setup is working correctly.');
    
    await closeDb();
    process.exit(0);
  } catch (error) {
    logger.error('❌ Test failed', error);
    process.exit(1);
  }
}

test();
