async function command(parts) {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error('Upstash Redis environment variables are missing');
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(parts)
  });
  if (!response.ok) throw new Error('Redis request failed: ' + response.status);
  const data = await response.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}
module.exports = { command };
