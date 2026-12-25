const { readSession } = require('./_lib/session');
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = readSession(req);
    return res.status(200).json({ authenticated: !!user, user: user ? { id: user.id, username: user.username, avatar: user.avatar } : null });
  } catch {
    return res.status(500).json({ authenticated: false, error: 'Session configuration error' });
  }
};
