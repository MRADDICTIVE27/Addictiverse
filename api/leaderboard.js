const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEY = "echo_survivor_global_lb";

async function redis(cmd) {
  const res = await fetch(REDIS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${REDIS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(cmd),
  });
  return res.json();
}

export default async function handler(req, res) {
  if (!REDIS_URL || !REDIS_TOKEN) {
    return res.status(500).json({ error: "Redis env vars not configured" });
  }

  // GET -> Fetch Top 25 Runs
  if (req.method === "GET") {
    try {
      const data = await redis(["GET", KEY]);
      const list = data?.result ? JSON.parse(data.result) : [];
      return res.status(200).json({ leaderboard: list });
    } catch (e) {
      return res.status(200).json({ leaderboard: [] });
    }
  }

  // POST -> Submit a New Run
  if (req.method === "POST") {
    try {
      const { name, char, round, kills, lvl } = req.body || {};
      if (typeof round !== "number" || typeof kills !== "number") {
        return res.status(400).json({ error: "Invalid run data" });
      }

      const safeName = String(name || "Pilot").slice(0, 20);
      const safeChar = String(char || "Nova").slice(0, 20);

      const data = await redis(["GET", KEY]);
      const list = data?.result ? JSON.parse(data.result) : [];

      list.push({
        name: safeName,
        char: safeChar,
        round: Math.max(1, Math.floor(round)),
        kills: Math.max(0, Math.floor(kills)),
        lvl: Math.max(1, Math.floor(lvl || 1)),
        ts: Date.now(),
      });

      // Sort by highest Round first, then highest Kills
      list.sort((a, b) => (b.round - a.round) || (b.kills - a.kills));
      const top25 = list.slice(0, 25);

      await redis(["SET", KEY, JSON.stringify(top25)]);
      return res.status(200).json({ leaderboard: top25 });
    } catch (e) {
      return res.status(500).json({ error: "Failed to save run" });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
