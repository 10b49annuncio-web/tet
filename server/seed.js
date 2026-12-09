import path from 'node:path';
import { getDb, importParsedConsolidate, seedInitialDataIfEmpty } from './db.js';
import { parseConsolidateWorkbook } from './excelParser.js';

const excelPath = path.resolve(process.cwd(), 'data', 'govt-consolidate.xlsx');
const parsed = parseConsolidateWorkbook(excelPath);
const db = await getDb();
try {
  await seedInitialDataIfEmpty(db, { loadWorkbook: false });
  const result = await importParsedConsolidate(db, parsed, {
    mode: 'replace',
    actorUsername: 'seed-cli',
    actorRole: 'admin',
  });
  console.log('Seed completed:', result);
} finally {
  await db.client.close();
}
