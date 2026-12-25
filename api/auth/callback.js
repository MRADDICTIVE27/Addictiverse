const crypto = require('crypto');
const { getCookies, makeSession, setCookie, clearCookie } = require('../_lib/session');
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).send('Method not allowed');
  const { code, state, error } = req.query || {};
  const cookies = getCookies(req);
  const origin = process.env.APP_ORIGIN;
  const fail = (status, message) => {
    res.setHeader('Set-Cookie', clearCookie('echo_oauth_state'));
    return res.status(status).send(message);
  };
  if (!origin || !process.env.DISCORD_CLIENT_ID || !process.env.DISCORD_CLIENT_SECRET || !process.env.DISCORD_REDIRECT_URI) return fail(500, 'Discord authentication is not configured.');
  if (error || typeof code !== 'string' || typeof state !== 'string' || !cookies.echo_oauth_state) return fail(400, 'Discord sign-in was cancelled or expired. Return to the game and try again.');
  const expected = Buffer.from(cookies.echo_oauth_state);
  const received = Buffer.from(state);
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) return fail(400, 'Discord sign-in state did not match. Please try again.');
  try {
    const tokenResponse = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: process.env.DISCORD_REDIRECT_URI
      })
    });
    if (!tokenResponse.ok) throw new Error('Discord token exchange failed');
    const token = await tokenResponse.json();
    if (!token.access_token) throw new Error('Discord did not return an access token');
    const userResponse = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: 'Bearer ' + token.access_token } });
    if (!userResponse.ok) throw new Error('Discord identity lookup failed');
    const user = await userResponse.json();
    if (!user.id || !user.username) throw new Error('Discord returned an incomplete identity');
    const avatar = user.avatar ? 'https://cdn.discordapp.com/avatars/' + user.id + '/' + user.avatar + '.png?size=128' : null;
    const session = makeSession({ id: user.id, username: user.global_name || user.username, avatar });
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Set-Cookie', [setCookie('echo_session', session, 30 * 86400), clearCookie('echo_oauth_state')]);
    return res.redirect(302, origin + '/?discord=connected');
  } catch {
    return fail(502, 'Discord sign-in failed. Return to the game and try again.');
  }
};
