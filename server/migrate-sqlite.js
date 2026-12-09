import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { getDb, transaction } from './db.js';

const sqlitePath = path.resolve(process.argv[2] || 'data/tet_system.db');
const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });
let data;
try {
  // Read every table from the same snapshot, including any committed WAL changes.
  sqlite.exec('BEGIN');
  const sequences = new Map(sqlite.prepare('SELECT name, seq FROM sqlite_sequence').all()
    .map(({ name, seq }) => [name, seq]));
  data = [
    ['schools', 'schools'],
    ['users', 'users'],
    ['teachers', 'teachers'],
    ['audit', 'audit_logs'],
  ].map(([collection, table]) => ({
    collection,
    table,
    documents: sqlite.prepare(`SELECT * FROM ${table}`).all(),
    sequence: sequences.get(table) ?? 0,
  }));
} finally {
  sqlite.close();
}

const db = await getDb();
try {
  await transaction(db, async (tx) => {
    for (const { collection } of data) {
      if (await tx[collection].findOne({}, tx.options)) {
        throw new Error('The target MongoDB database contains app records. Choose an empty database for migration.');
      }
    }

    for (const { collection, table, documents, sequence } of data) {
      if (documents.length) await tx[collection].insertMany(documents, tx.options);
      if (table !== 'schools') {
        const maxId = documents.reduce((max, { id }) => Math.max(max, id), sequence);
        await tx.counters.updateOne(
          { _id: table },
          { $max: { value: maxId } },
          { ...tx.options, upsert: true }
        );
      }
    }
  });

  console.log('Migration completed:', Object.fromEntries(
    data.map(({ table, documents }) => [table, documents.length])
  ));
} finally {
  await db.client.close();
}
