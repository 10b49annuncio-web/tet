import { createApp } from '../server/app.js';
import { getDb } from '../server/db.js';

let appPromise;

export default async function handler(req, res) {
  const missing = ['MONGODB_URI', 'SESSION_SECRET'].filter((name) => !process.env[name]?.trim());
  if (missing.length) {
    console.error('Missing Vercel environment variables:', missing.join(', '));
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'The server configuration is incomplete.' }));
    return;
  }

  let app;
  try {
    appPromise ??= getDb().then((db) => createApp(db, { uploadLimitMb: 4 })).catch((error) => {
      appPromise = undefined;
      throw error;
    });
    app = await appPromise;
  } catch (error) {
    console.error('MongoDB initialization failed', error.name);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Database unavailable. Check the server configuration.' }));
    return;
  }
  // A Vercel rewrite may expose the function path instead of the public API path.
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/dispatch' && url.searchParams.has('__tet_route')) {
    const route = url.searchParams.get('__tet_route');
    url.searchParams.delete('__tet_route');
    req.url = `/api/${route.split('/').map(encodeURIComponent).join('/')}${url.search}`;
  }
  return app(req, res);
}
