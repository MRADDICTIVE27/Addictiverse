const { command } = require('./_lib/redis');
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const requested = Number(req.query && req.query.limit);
  const limit = Number.isFinite(requested) ? Math.max(1, Math.min(10000, Math.floor(requested))) : 100;
  try {
    const ids = await command(['ZREVRANGE', 'echo:leaderboard', '0', String(limit - 1)]);
    if (!Array.isArray(ids) || !ids.length) return res.status(200).json({ entries: [] });
    const values = await command(['HMGET', 'echo:leaderboard:profiles', ...ids]);
    const entries = ids.map((id, i) => {
      try { return values && values[i] ? JSON.parse(values[i]) : null; } catch { return null; }
    }).filter(Boolean);
    return res.status(200).json({ entries });
  } catch {
    return res.status(503).json({ entries: [], error: 'Leaderboard temporarily unavailable' });
  }
};
