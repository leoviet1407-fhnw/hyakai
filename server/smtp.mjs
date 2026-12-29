// Sends the newsletter through the restaurant's own mailbox at Hostpoint.
import nodemailer from 'nodemailer';
export function newsMailer(env) {
  const { NEWSLETTER_USER: user, NEWSLETTER_PASSWORD: pass } = env; if (!user || !pass) return undefined;
  const port = Number(env.SMTP_PORT) || 465;
  const t = nodemailer.createTransport({ host: env.SMTP_HOST || 'asmtp.mail.hostpoint.ch', port, secure: port === 465, requireTLS: port !== 465, auth: { user, pass }, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000 });
  return async ({ fromName, ...m }) => {
    try { await t.sendMail({ ...m, from: { name: fromName, address: env.NEWSLETTER_FROM || user } }); } catch (e) { throw Object.assign(e, { kind: kindOf(e) }); }
  };
}
// refused: this address only · later: surely not sent, for a reason that concerns all · undefined: it may have gone out
export function kindOf(e) {
  const code = e.responseCode ?? 0;
  if (e.command === 'RCPT TO' && code >= 500) return 'refused';
  if (code || ['EAUTH', 'EDNS', 'ETLS'].includes(e.code) || e.command === 'CONN') return 'later';
  return undefined;
}
