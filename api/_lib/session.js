const crypto = require('crypto');

function getCookies(req) {
  const raw = req.headers.cookie || '';
  const result = {};
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i < 1) continue;
    try { result[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch {}
  }
  return result;
}
function secret() {
  const value = process.env.SESSION_SECRET || '';
  if (Buffer.byteLength(value, 'utf8') < 32) throw new Error('SESSION_SECRET must contain at least 32 bytes');
  return value;
}
function sign(payload) {
  return crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
}
function makeSession(user) {
  const payload = Buffer.from(JSON.stringify({ id: String(user.id), username: String(user.username).slice(0, 80), avatar: user.avatar || null, exp: Date.now() + 30 * 86400000 })).toString('base64url');
  return payload + '.' + sign(payload);
}
function readSession(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : getCookies(req).echo_session;
  if (!token) return null;
  const dot = token.lastIndexOf('.');
  if (dot < 1) return null;
  const payload = token.slice(0, dot), signature = token.slice(dot + 1);
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data && typeof data.id === 'string' && data.exp > Date.now() ? data : null;
  } catch { return null; }
}
function setCookie(name, value, maxAge) {
  return name + '=' + encodeURIComponent(value) + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + maxAge;
}
function clearCookie(name) {
  return name + '=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
}
module.exports = { getCookies, makeSession, readSession, setCookie, clearCookie };
