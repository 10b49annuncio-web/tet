import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createApp } from './app.js';
import { getDb, seedInitialDataIfEmpty } from './db.js';

const PORT = Number(process.env.PORT || 3001);
const db = await getDb();
try {
  await seedInitialDataIfEmpty(db);
} catch (error) {
  await db.client.close();
  throw error;
}
const app = createApp(db);

// Serve built frontend in production when dist exists
const DIST_DIR = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`TET Information System server listening on http://localhost:${PORT}`);
});

