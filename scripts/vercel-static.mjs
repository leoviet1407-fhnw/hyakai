// After build.mjs, on Vercel: copies everything except the pages from dist/ to static/, because the pages must go through the server.
import { cpSync, rmSync } from 'node:fs';
rmSync('static', { recursive: true, force: true });
cpSync('dist', 'static', { recursive: true, filter: f => !f.endsWith('.html') });
