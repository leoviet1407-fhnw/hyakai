// Staff login: one shared password, a signed cookie that lasts twelve hours.
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

export function teamLogin({ password, secret, secure = true, now = Date.now }) {
  if (!password || password.length < 12) throw new Error('TEAM_PASSWORD must have at least 12 characters.');
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must have at least 32 characters.');
  // The password is part of the key, so changing it signs everyone out.
  const sign = t => createHmac('sha256', secret + password).update(t).digest('hex');
  const cookie = (v, age) => `team=${v}; Path=/api/team; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? '; Secure' : ''}`;
  return {
    login(given) { if (!same(given, password)) return null; const t = String(now() + 432e5); return cookie(`${t}.${sign(t)}`, 43200); },
    logout: () => cookie('', 0),
    allowed(request) {
      const [t, s] = (/(?:^|;\s*)team=([^;]+)/.exec(request.headers.get('cookie') ?? '')?.[1] ?? '').split('.');
      return !!t && !!s && same(s, sign(t)) && Number(t) > now();
    },
  };
}
