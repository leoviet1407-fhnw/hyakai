// Runs the site on an ordinary Node server: npm start.
import { createServer } from 'node:http';
import { createSite } from './site.mjs';

const env = process.env, port = env.PORT || 3000, siteUrl = env.SITE_URL || `http://localhost:${port}/`;
const { respond, open } = createSite(env, { siteUrl });
await open(); // wrong settings show up at the start
createServer(async (req, res) => {
  const parts = []; let size = 0;
  for await (const p of req) { size += p.length; if (size > 1000000) { res.writeHead(413).end(); return; } parts.push(p); }
  const ip = (env.TRUST_PROXY && req.headers['x-forwarded-for']?.split(',')[0].trim()) || req.socket.remoteAddress;
  try {
    const r = await respond(new Request(new URL(req.url, siteUrl), { method: req.method, headers: req.headers, body: parts.length && !['GET', 'HEAD'].includes(req.method) ? Buffer.concat(parts) : undefined }), { ip });
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
  } catch (e) { console.error(e); res.writeHead(500).end(); }
}).listen(port, () => console.log(`Hyakai: ${siteUrl}`));
