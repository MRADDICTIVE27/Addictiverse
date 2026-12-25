const { readSession } = require('./_lib/session');
const { command } = require('./_lib/redis');
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  let user;
  try { user = readSession(req); } catch { return res.status(500).json({ error: 'Session configuration error' }); }
  if (!user) return res.status(401).json({ error: 'Discord sign-in required' });
  if (req.method === 'PUT' && !(req.headers.authorization || '').startsWith('Bearer ') && req.headers.origin && req.headers.origin !== process.env.APP_ORIGIN) return res.status(403).json({ error: 'Origin not allowed' });
  const key = 'echo:save:' + user.id;
  try {
    if (req.method === 'GET') {
      const raw = await command(['GET', key]);
      if (!raw) return res.status(200).json({ save: null });
      try { return res.status(200).json({ save: JSON.parse(raw) }); }
      catch { return res.status(200).json({ save: null, recovered: true }); }
    }
    if (req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed' });
    const save = req.body && req.body.save;
    if (!save || save.version !== 3 || !Number.isFinite(save.updatedAt) || !Number.isFinite(save.shards) || save.shards < 0 || save.shards > 1e9 || !Array.isArray(save.history) || !Array.isArray(save.pilots) || !Array.isArray(save.weapons)) return res.status(400).json({ error: 'Invalid save structure' });
    const payload = JSON.stringify(save);
    if (Buffer.byteLength(payload, 'utf8') > 250000) return res.status(413).json({ error: 'Save is too large' });
    await command(['SET', key, payload]);
    const latest = save.history[0];
    if (latest && Number.isInteger(latest.asc) && latest.asc >= 1 && latest.asc <= 5 && Number.isInteger(latest.round) && latest.round >= 1 && latest.round <= 5 && Number.isInteger(latest.kills) && latest.kills >= 0 && latest.kills <= 50000 && Number.isInteger(latest.level) && latest.level >= 1 && latest.level <= 5000) {
      const score = latest.asc * 100000 + latest.round * 10000 + latest.kills * 10 + latest.level;
      const entry = { id: user.id, username: user.username, avatar: user.avatar, score, ascension: latest.asc, round: latest.round, kills: latest.kills, level: latest.level, updatedAt: save.updatedAt };
      const previous = await command(['ZSCORE', 'echo:leaderboard', user.id]);
      if (previous === null || Number(previous) <= score) {
        await command(['ZADD', 'echo:leaderboard', score, user.id]);
        await command(['HSET', 'echo:leaderboard:profiles', user.id, JSON.stringify(entry)]);
      }
    }
    return res.status(200).json({ ok: true, updatedAt: save.updatedAt });
  } catch {
    return res.status(503).json({ error: 'Cloud storage temporarily unavailable' });
  }
};
