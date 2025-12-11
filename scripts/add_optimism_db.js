import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function main() {
  try {
    console.log('Connecting to database...');
    const client = await pool.connect();
    console.log('Connected!');

    const query = `
      INSERT INTO l2s (id, name, type, da_type, l1_contract_address, last_l1_block_scanned, sequencer_api)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (id) DO UPDATE 
      SET l1_contract_address = EXCLUDED.l1_contract_address,
          da_type = EXCLUDED.da_type,
          sequencer_api = EXCLUDED.sequencer_api;
    `;

    const values = [
      'optimism-mainnet',
      'Optimism Mainnet',
      'optimistic',
      'L1Log',
      '0xFF00000000000000000000000000000000000010',
      0,
      'https://mainnet-sequencer.optimism.io'
    ];

    console.log('Inserting Optimism L2...');
    await client.query(query, values);
    console.log('✅ Optimism L2 added successfully!');

    const res = await client.query('SELECT * FROM l2s WHERE id = $1', ['optimism-mainnet']);
    console.log('Current L2 config:', res.rows[0]);

    client.release();
  } catch (err) {
    console.error('❌ Error:', err);
  } finally {
    await pool.end();
  }
}

main();
