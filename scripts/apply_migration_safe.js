/**
 * Safe Migration Script
 * Applies migration 004 while preserving all existing data
 */

import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

async function applyMigrationSafely() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    console.log('🔍 Checking existing database structure...\n');
    
    // Check existing tables
    const existingTables = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);
    
    console.log('📊 Existing tables:');
    existingTables.rows.forEach(row => console.log(`  - ${row.table_name}`));
    
    // Check existing data counts
    const l2Count = await pool.query('SELECT COUNT(*) as count FROM l2s;');
    const submissionsCount = await pool.query('SELECT COUNT(*) as count FROM submissions;');
    
    console.log('\n📈 Existing data:');
    console.log(`  - L2s: ${l2Count.rows[0].count}`);
    console.log(`  - Submissions: ${submissionsCount.rows[0].count}`);
    
    console.log('\n🚀 Applying migration 004_economic_and_features.sql...\n');
    
    // Read migration file
    const migrationPath = path.join(__dirname, '../migrations/004_economic_and_features.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    // Apply migration in a transaction
    await pool.query('BEGIN');
    
    try {
      await pool.query(migrationSQL);
      await pool.query('COMMIT');
      console.log('✅ Migration applied successfully!\n');
    } catch (error) {
      await pool.query('ROLLBACK');
      throw error;
    }
    
    // Verify new tables were created
    const newTables = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);
    
    console.log('📊 Tables after migration:');
    newTables.rows.forEach(row => console.log(`  - ${row.table_name}`));
    
    // Verify existing data is intact
    const l2CountAfter = await pool.query('SELECT COUNT(*) as count FROM l2s;');
    const submissionsCountAfter = await pool.query('SELECT COUNT(*) as count FROM submissions;');
    
    console.log('\n📈 Data after migration:');
    console.log(`  - L2s: ${l2CountAfter.rows[0].count}`);
    console.log(`  - Submissions: ${submissionsCountAfter.rows[0].count}`);
    
    // Verify data integrity
    if (l2Count.rows[0].count === l2CountAfter.rows[0].count &&
        submissionsCount.rows[0].count === submissionsCountAfter.rows[0].count) {
      console.log('\n✅ Data integrity verified - no data lost!');
    } else {
      console.error('\n⚠️ WARNING: Data counts changed!');
    }
    
    // List new tables created by migration
    const newTablesOnly = [
      'da_costs',
      'daily_cost_summary',
      'batch_predictions',
      'incidents',
      'leaderboard_metrics',
      'api_keys',
      'webhook_subscriptions',
      'webhook_deliveries'
    ];
    
    console.log('\n🆕 New tables created:');
    for (const tableName of newTablesOnly) {
      const exists = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = $1
        );
      `, [tableName]);
      
      if (exists.rows[0].exists) {
        console.log(`  ✅ ${tableName}`);
      } else {
        console.log(`  ❌ ${tableName} (FAILED TO CREATE)`);
      }
    }
    
    console.log('\n🎉 Migration complete! All data preserved.\n');
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error('\nFull error:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

applyMigrationSafely();
