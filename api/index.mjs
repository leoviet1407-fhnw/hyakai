// Entry point on Vercel. vercel.json sends every page and every /api/ call here; pictures, fonts and scripts are served as plain files.
import { attachDatabasePool } from '@vercel/functions';
import { createSite } from '../server/site.mjs';
import { site } from '../server/config.mjs';

const env = process.env;
// Test versions link to themselves, the live site to its domain.
const siteUrl = env.VERCEL_ENV !== 'production' ? `https://${env.VERCEL_URL}/` : env.LIVE === '1' ? env.SITE_URL || site.siteUrl : `https://${env.VERCEL_PROJECT_PRODUCTION_URL}/`;
const { respond } = createSite(env, { siteUrl, onPool: attachDatabasePool });
export default {
  // Vercel sets x-forwarded-for itself, so guests cannot fake it.
  fetch: async request => respond(request, { ip: request.headers.get('x-forwarded-for')?.split(',')[0].trim() }),
};
