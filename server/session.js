import { db, nowIso } from './db.js';
import { hashToken, newSessionToken } from './security.js';

export const SESSION_COOKIE = 'msk_session';
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

export function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    if (!key) continue;
    out[key] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

export function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    avatarColor: row.avatar_color,
    createdAt: row.created_at,
  };
}

export function createSession(userId) {
  const token = newSessionToken();
  const ts = nowIso();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(ts);
  db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
    hashToken(token),
    userId,
    ts,
    expiresAt,
  );
  return token;
}

export function sessionCookie(token, secure = false) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${
    secure ? '; Secure' : ''
  }`;
}

export function clearSessionCookie(secure = false) {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;
}

export function attachUser(req, _res, next) {
  const cookies = parseCookies(req.headers.cookie || '');
  const auth = req.headers.authorization || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const token = bearer || cookies[SESSION_COOKIE];
  if (token) {
    const row = db
      .prepare(
        `SELECT s.token_hash, s.expires_at,
                u.id, u.name, u.email, u.avatar_color, u.created_at
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?`,
      )
      .get(hashToken(token));
    if (row) {
      if (new Date(row.expires_at).getTime() < Date.now()) {
        db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(row.token_hash);
      } else {
        req.user = publicUser(row);
        req.sessionTokenHash = row.token_hash;
      }
    }
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    res.status(401).json({ error: 'Нужно войти в аккаунт' });
    return;
  }
  next();
}
