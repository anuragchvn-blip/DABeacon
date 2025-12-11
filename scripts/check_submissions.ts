import dotenv from 'dotenv';
dotenv.config();
import { getSubmissions } from '../src/db.js';
import { initDb, closeDb } from '../src/db.js';

async function main() {
  await initDb();
  const submissions = await getSubmissions(undefined, undefined, undefined, 10);
  console.log(`Found ${submissions.length} submissions in DB`);
  if (submissions.length > 0) {
      console.log('Sample:', JSON.stringify(submissions[0], null, 2));
  }
  await closeDb();
}

main().catch(console.error);
