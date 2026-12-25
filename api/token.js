module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(410).json({ error: 'This legacy token endpoint is retired. Use /api/auth/discord.' });
};
