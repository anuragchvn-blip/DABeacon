import dotenv from 'dotenv';
dotenv.config();
import { getL2s } from '../src/db.js';
import { initDb, closeDb } from '../src/db.js';

async function main() {
  await initDb();
  const l2s = await getL2s();
  console.log('Configured L2s:', JSON.stringify(l2s, null, 2));
  await closeDb();
}

main().catch(console.error);
