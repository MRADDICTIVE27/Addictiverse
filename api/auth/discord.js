const crypto = require('crypto');
const { setCookie } = require('../_lib/session');
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).send('Method not allowed');
  const { DISCORD_CLIENT_ID, DISCORD_REDIRECT_URI, APP_ORIGIN, SESSION_SECRET } = process.env;
  if (!DISCORD_CLIENT_ID || !DISCORD_REDIRECT_URI || !APP_ORIGIN || !SESSION_SECRET) return res.status(500).send('Discord authentication is not configured.');
  try {
    new URL(APP_ORIGIN);
    new URL(DISCORD_REDIRECT_URI);
    if (Buffer.byteLength(SESSION_SECRET, 'utf8') < 32) throw new Error('Weak session secret');
  } catch { return res.status(500).send('Discord authentication configuration is invalid.'); }
  const state = crypto.randomBytes(32).toString('base64url');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Set-Cookie', setCookie('echo_oauth_state', state, 600));
  const url = new URL('https://discord.com/oauth2/authorize');
  url.searchParams.set('client_id', DISCORD_CLIENT_ID);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('redirect_uri', DISCORD_REDIRECT_URI);
  url.searchParams.set('scope', 'identify');
  url.searchParams.set('state', state);
  return res.redirect(302, url.toString());
};
