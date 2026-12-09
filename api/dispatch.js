import { createApp } from '../server/app.js';
import { ensureRuntimeSessionSecret, getDb, seedInitialDataIfEmpty } from '../server/db.js';

let appPromise;

export default async function handler(req, res) {
  if (!process.env.MONGODB_URI?.trim()) {
    console.error('Missing Vercel environment variable: MONGODB_URI');
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: 'Database is not configured. Set MONGODB_URI in Vercel Project Settings -> Environment Variables.',
      })
    );
    return;
  }

  let app;
  try {
    appPromise ??= (async () => {
      const db = await getDb();
      await ensureRuntimeSessionSecret(db);
      await seedInitialDataIfEmpty(db);
      return createApp(db, { uploadLimitMb: 4 });
    })().catch((error) => {
      appPromise = undefined;
      throw error;
    });
    app = await appPromise;
  } catch (error) {
    console.error('MongoDB initialization failed:', error?.name, error?.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: `Database unavailable (${error?.name || 'ConnectionError'}). Check MONGODB_URI and Atlas Network Access (0.0.0.0/0).`,
      })
    );
    return;
  }

  // Restore original /api/... path when invoked via vercel.json rewrite.
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/dispatch' && url.searchParams.has('__tet_route')) {
    const route = url.searchParams.get('__tet_route') || '';
    url.searchParams.delete('__tet_route');
    const cleanPath = route.split('/').filter(Boolean).map(encodeURIComponent).join('/');
    req.url = cleanPath ? `/api/${cleanPath}${url.search}` : `/api${url.search}`;
  }

  await new Promise((resolve, reject) => {
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    res.once('finish', finish);
    res.once('close', finish);
    app(req, res, (err) => {
      if (err && !settled) {
        settled = true;
        reject(err);
      } else {
        finish();
      }
    });
  });
}
