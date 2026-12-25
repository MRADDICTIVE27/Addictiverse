const { makeSession } = require('./_lib/session');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const code = req.body && req.body.code;
  if (typeof code !== 'string' || code.length < 8 || code.length > 2048) return res.status(400).json({ error: 'Invalid Discord authorization code' });
  const { DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET } = process.env;
  if (!DISCORD_CLIENT_ID || !DISCORD_CLIENT_SECRET || !process.env.SESSION_SECRET) return res.status(500).json({ error: 'Discord Activity authentication is not configured' });
  try {
    const tokenResponse = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: DISCORD_CLIENT_ID,
        client_secret: DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code
      })
    });
    if (!tokenResponse.ok) return res.status(401).json({ error: 'Discord authorization code could not be exchanged' });
    const token = await tokenResponse.json();
    if (!token.access_token) return res.status(401).json({ error: 'Discord did not return an access token' });
    const userResponse = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: 'Bearer ' + token.access_token } });
    if (!userResponse.ok) return res.status(401).json({ error: 'Discord identity verification failed' });
    const user = await userResponse.json();
    if (!user.id || !user.username) return res.status(401).json({ error: 'Discord returned an incomplete identity' });
    const avatar = user.avatar ? 'https://cdn.discordapp.com/avatars/' + user.id + '/' + user.avatar + '.png?size=128' : null;
    const profile = { id: String(user.id), username: user.global_name || user.username, avatar };
    const sessionToken = makeSession(profile);
    return res.status(200).json({ access_token: token.access_token, session_token: sessionToken, user: profile });
  } catch {
    return res.status(502).json({ error: 'Discord Activity sign-in failed' });
  }
};
