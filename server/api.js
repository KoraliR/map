import express from 'express';
import { db, nowIso, touchMap, uid } from './db.js';
import {
  clearSessionCookie,
  createSession,
  publicUser,
  requireAuth,
  sessionCookie,
} from './session.js';
import { hashPassword, newShareCode, verifyPassword } from './security.js';

export const router = express.Router();

export const CATEGORIES = new Set([
  'landmark',
  'park',
  'museum',
  'food',
  'culture',
  'viewpoint',
  'walk',
  'shopping',
  'event',
  'other',
]);
const STATUSES = new Set(['planned', 'visited']);
const ROLES = new Set(['owner', 'editor', 'viewer']);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const fail = (status, message) => {
  throw new HttpError(status, message);
};

function str(value, field, { min = 0, max = 500, required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) fail(400, `Поле «${field}» обязательно`);
    return '';
  }
  if (typeof value !== 'string') fail(400, `Поле «${field}» должно быть строкой`);
  const trimmed = value.trim();
  if (required && trimmed.length < Math.max(1, min)) fail(400, `Поле «${field}» обязательно`);
  if (trimmed.length < min) fail(400, `Поле «${field}» слишком короткое`);
  if (trimmed.length > max) fail(400, `Поле «${field}» длиннее ${max} символов`);
  return trimmed;
}

function num(value, field, { min = -Infinity, max = Infinity } = {}) {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) fail(400, `Поле «${field}» должно быть числом`);
  if (parsed < min || parsed > max) fail(400, `Поле «${field}» вне допустимого диапазона`);
  return parsed;
}

function normalizeEmail(value) {
  const email = str(value, 'почта', { required: true, max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fail(400, 'Похоже, почта указана неверно');
  return email;
}

function normalizeEventAt(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') fail(400, 'Некорректная дата события');
  const raw = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/.test(raw)) fail(400, 'Некорректная дата события');
  const withTime = raw.length === 10 ? `${raw}T12:00` : raw.slice(0, 16);
  if (Number.isNaN(new Date(withTime).getTime())) fail(400, 'Некорректная дата события');
  return withTime;
}

function normalizeRating(value) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 5) fail(400, 'Оценка должна быть от 1 до 5');
  return n;
}

/* ------------------------------------------------------------------ */
/* Row mappers                                                         */
/* ------------------------------------------------------------------ */

const MAP_SELECT = `
  SELECT m.id, m.owner_id, m.title, m.description, m.emoji, m.share_code,
         m.created_at, m.updated_at, mm.role,
         u.name AS owner_name, u.avatar_color AS owner_color,
         (SELECT COUNT(*) FROM places p WHERE p.map_id = m.id) AS place_count,
         (SELECT COUNT(*) FROM places p WHERE p.map_id = m.id AND p.status = 'visited') AS visited_count,
         (SELECT COUNT(*) FROM places p WHERE p.map_id = m.id AND p.status = 'planned') AS planned_count,
         (SELECT COUNT(*) FROM places p WHERE p.map_id = m.id AND p.category = 'event' AND p.status = 'planned') AS event_count,
         (SELECT COUNT(*) FROM map_members x WHERE x.map_id = m.id) AS member_count
  FROM maps m
  JOIN map_members mm ON mm.map_id = m.id AND mm.user_id = ?
  JOIN users u ON u.id = m.owner_id
`;

function mapJson(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    emoji: row.emoji,
    role: row.role,
    shareCode: row.role === 'viewer' ? undefined : row.share_code,
    owner: { id: row.owner_id, name: row.owner_name, avatarColor: row.owner_color },
    counts: {
      places: row.place_count,
      visited: row.visited_count,
      planned: row.planned_count,
      events: row.event_count,
      members: row.member_count,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function placeJson(row) {
  return {
    id: row.id,
    mapId: row.map_id,
    name: row.name,
    description: row.description,
    category: row.category,
    status: row.status,
    address: row.address,
    lat: row.lat,
    lng: row.lng,
    eventAt: row.event_at,
    rating: row.rating,
    createdBy: row.created_by,
    authorName: row.author_name || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const PLACE_SELECT = `
  SELECT p.*, u.name AS author_name
  FROM places p LEFT JOIN users u ON u.id = p.created_by
`;

function membership(mapId, userId) {
  return db.prepare('SELECT role FROM map_members WHERE map_id = ? AND user_id = ?').get(mapId, userId);
}

function requireMap(mapId, userId, minRole = 'viewer') {
  const row = db.prepare(`SELECT id, title FROM maps WHERE id = ?`).get(mapId);
  if (!row) fail(404, 'Карта не найдена');
  const member = membership(mapId, userId);
  if (!member) fail(403, 'У вас нет доступа к этой карте');
  const rank = { viewer: 1, editor: 2, owner: 3 };
  if (rank[member.role] < rank[minRole]) fail(403, 'Недостаточно прав для этого действия');
  return { map: row, role: member.role };
}

function mapDetail(mapId, userId) {
  const row = db.prepare(`${MAP_SELECT} WHERE m.id = ?`).get(userId, mapId);
  if (!row) fail(404, 'Карта не найдена');
  const members = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.avatar_color, mm.role
       FROM map_members mm JOIN users u ON u.id = mm.user_id
       WHERE mm.map_id = ?
       ORDER BY CASE mm.role WHEN 'owner' THEN 0 WHEN 'editor' THEN 1 ELSE 2 END, u.name`,
    )
    .all(mapId)
    .map((m) => ({
      id: m.id,
      name: m.name,
      email: m.email,
      avatarColor: m.avatar_color,
      role: m.role,
    }));
  const places = db
    .prepare(
      `${PLACE_SELECT} WHERE p.map_id = ?
       ORDER BY CASE p.status WHEN 'planned' THEN 0 ELSE 1 END,
                p.event_at IS NULL, p.event_at, p.created_at DESC`,
    )
    .all(mapId)
    .map(placeJson);
  return { map: { ...mapJson(row), members }, places };
}

function summaryFor(mapId, userId) {
  const row = db.prepare(`${MAP_SELECT} WHERE m.id = ?`).get(userId, mapId);
  return row ? mapJson(row) : null;
}

function createMapFor(userId, { title, description = '', emoji = '🗺️' }) {
  const id = uid();
  const ts = nowIso();
  let shareCode = newShareCode();
  for (let i = 0; i < 5; i += 1) {
    const taken = db.prepare('SELECT 1 FROM maps WHERE share_code = ?').get(shareCode);
    if (!taken) break;
    shareCode = newShareCode();
  }
  db.prepare(
    `INSERT INTO maps (id, owner_id, title, description, emoji, share_code, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, title, description, emoji, shareCode, ts, ts);
  db.prepare(`INSERT INTO map_members (map_id, user_id, role, joined_at) VALUES (?, ?, 'owner', ?)`).run(
    id,
    userId,
    ts,
  );
  return id;
}

/* ------------------------------------------------------------------ */
/* Auth                                                               */
/* ------------------------------------------------------------------ */

const attempts = new Map();
function rateLimit(req, res, next) {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt < now) {
    attempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    next();
    return;
  }
  entry.count += 1;
  if (entry.count > 40) {
    res.status(429).json({ error: 'Слишком много попыток. Попробуйте через 15 минут.' });
    return;
  }
  next();
}

router.get('/health', (_req, res) => res.json({ ok: true }));

router.get('/config', (_req, res) => {
  res.json({ demoMode: process.env.SEED_DEMO !== '0' });
});

router.get('/auth/me', (req, res) => {
  res.json({ user: req.user || null });
});

router.post('/auth/register', rateLimit, (req, res) => {
  const name = str(req.body?.name, 'имя', { required: true, min: 2, max: 60 });
  const email = normalizeEmail(req.body?.email);
  const password = str(req.body?.password, 'пароль', { required: true, min: 8, max: 200 });
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
    fail(409, 'Пользователь с такой почтой уже зарегистрирован');
  }
  const { hash, salt } = hashPassword(password);
  const id = uid();
  const palette = ['#f5c451', '#ff5c8a', '#5ad1ff', '#8bf58b', '#c69bff', '#ff9d5c'];
  const color = palette[Math.floor(Math.random() * palette.length)];
  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, password_salt, avatar_color, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, name, email, hash, salt, color, nowIso());
  createMapFor(id, {
    title: 'Моя Москва',
    description: 'Личная карта мест и событий. Отмечайте то, что уже посетили, и планируйте следующее.',
    emoji: '🌆',
  });
  const token = createSession(id);
  const user = publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
  const secure = req.secure || process.env.COOKIE_SECURE === '1';
  res.setHeader('Set-Cookie', sessionCookie(token, secure));
  res.status(201).json({ user });
});

router.post('/auth/login', rateLimit, (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = str(req.body?.password, 'пароль', { required: true, max: 200 });
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!row || !verifyPassword(password, row.password_hash, row.password_salt)) {
    fail(401, 'Неверная почта или пароль');
  }
  const token = createSession(row.id);
  const secure = req.secure || process.env.COOKIE_SECURE === '1';
  res.setHeader('Set-Cookie', sessionCookie(token, secure));
  res.json({ user: publicUser(row) });
});

router.post('/auth/logout', (req, res) => {
  if (req.sessionTokenHash) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.sessionTokenHash);
  }
  const secure = req.secure || process.env.COOKIE_SECURE === '1';
  res.setHeader('Set-Cookie', clearSessionCookie(secure));
  res.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Maps                                                               */
/* ------------------------------------------------------------------ */

router.get('/maps', requireAuth, (req, res) => {
  const rows = db
    .prepare(`${MAP_SELECT} ORDER BY CASE mm.role WHEN 'owner' THEN 0 ELSE 1 END, m.updated_at DESC`)
    .all(req.user.id);
  res.json({ maps: rows.map(mapJson) });
});

router.post('/maps', requireAuth, (req, res) => {
  const title = str(req.body?.title, 'название', { required: true, min: 2, max: 80 });
  const description = str(req.body?.description, 'описание', { max: 600 });
  const emoji = str(req.body?.emoji, 'эмодзи', { max: 8 }) || '🗺️';
  const id = createMapFor(req.user.id, { title, description, emoji });
  res.status(201).json({ map: summaryFor(id, req.user.id) });
});

router.post('/maps/join', requireAuth, (req, res) => {
  const code = str(req.body?.code, 'код приглашения', { required: true, min: 4, max: 16 })
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  const map = db.prepare('SELECT id, owner_id FROM maps WHERE share_code = ?').get(code);
  if (!map) fail(404, 'Код не найден. Проверьте раскладку и попробуйте снова.');
  const existing = membership(map.id, req.user.id);
  if (!existing) {
    db.prepare(`INSERT INTO map_members (map_id, user_id, role, joined_at) VALUES (?, ?, 'editor', ?)`).run(
      map.id,
      req.user.id,
      nowIso(),
    );
    touchMap(map.id);
  }
  res.json({ map: summaryFor(map.id, req.user.id), alreadyMember: Boolean(existing) });
});

router.get('/maps/:id', requireAuth, (req, res) => {
  requireMap(req.params.id, req.user.id);
  res.json(mapDetail(req.params.id, req.user.id));
});

router.patch('/maps/:id', requireAuth, (req, res) => {
  requireMap(req.params.id, req.user.id, 'owner');
  const map = db.prepare('SELECT * FROM maps WHERE id = ?').get(req.params.id);
  const title =
    req.body?.title === undefined
      ? map.title
      : str(req.body.title, 'название', { required: true, min: 2, max: 80 });
  const description =
    req.body?.description === undefined
      ? map.description
      : str(req.body.description, 'описание', { max: 600 });
  const emoji = req.body?.emoji === undefined ? map.emoji : str(req.body.emoji, 'эмодзи', { max: 8 }) || '🗺️';
  db.prepare('UPDATE maps SET title = ?, description = ?, emoji = ?, updated_at = ? WHERE id = ?').run(
    title,
    description,
    emoji,
    nowIso(),
    map.id,
  );
  res.json({ map: summaryFor(map.id, req.user.id) });
});

router.delete('/maps/:id', requireAuth, (req, res) => {
  requireMap(req.params.id, req.user.id, 'owner');
  db.prepare('DELETE FROM maps WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

router.get('/maps/:id/members', requireAuth, (req, res) => {
  requireMap(req.params.id, req.user.id);
  const members = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.avatar_color, mm.role
       FROM map_members mm JOIN users u ON u.id = mm.user_id
       WHERE mm.map_id = ?
       ORDER BY CASE mm.role WHEN 'owner' THEN 0 WHEN 'editor' THEN 1 ELSE 2 END, u.name`,
    )
    .all(req.params.id)
    .map((member) => ({
      id: member.id,
      name: member.name,
      email: member.email,
      avatarColor: member.avatar_color,
      role: member.role,
    }));
  res.json({ members });
});

router.post('/maps/:id/members', requireAuth, (req, res) => {
  requireMap(req.params.id, req.user.id, 'owner');
  const email = normalizeEmail(req.body?.email);
  const role = str(req.body?.role, 'роль', { max: 10 }) || 'editor';
  if (!ROLES.has(role) || role === 'owner') fail(400, 'Некорректная роль');
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) fail(404, 'Пользователь с такой почтой не найден. Отправьте ему ссылку-приглашение.');
  if (membership(req.params.id, user.id)) fail(409, 'Этот пользователь уже участник карты');
  db.prepare('INSERT INTO map_members (map_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)').run(
    req.params.id,
    user.id,
    role,
    nowIso(),
  );
  touchMap(req.params.id);
  res.status(201).json({ member: { id: user.id, name: user.name, email: user.email, avatarColor: user.avatar_color, role } });
});

router.patch('/maps/:id/members/:userId', requireAuth, (req, res) => {
  requireMap(req.params.id, req.user.id, 'owner');
  const role = str(req.body?.role, 'роль', { required: true, max: 10 });
  if (!ROLES.has(role) || role === 'owner') fail(400, 'Некорректная роль');
  const target = membership(req.params.id, req.params.userId);
  if (!target) fail(404, 'Участник не найден');
  if (target.role === 'owner') fail(400, 'Нельзя изменить роль владельца');
  db.prepare('UPDATE map_members SET role = ? WHERE map_id = ? AND user_id = ?').run(
    role,
    req.params.id,
    req.params.userId,
  );
  touchMap(req.params.id);
  res.json({ ok: true });
});

router.delete('/maps/:id/members/:userId', requireAuth, (req, res) => {
  requireMap(req.params.id, req.user.id, 'owner');
  const target = membership(req.params.id, req.params.userId);
  if (!target) fail(404, 'Участник не найден');
  if (target.role === 'owner') fail(400, 'Нельзя удалить владельца карты');
  db.prepare('DELETE FROM map_members WHERE map_id = ? AND user_id = ?').run(
    req.params.id,
    req.params.userId,
  );
  touchMap(req.params.id);
  res.json({ ok: true });
});

router.post('/maps/:id/leave', requireAuth, (req, res) => {
  const { role } = requireMap(req.params.id, req.user.id);
  if (role === 'owner') fail(400, 'Владелец не может покинуть свою карту');
  db.prepare('DELETE FROM map_members WHERE map_id = ? AND user_id = ?').run(req.params.id, req.user.id);
  touchMap(req.params.id);
  res.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Places                                                             */
/* ------------------------------------------------------------------ */

router.get('/maps/:id/places', requireAuth, (req, res) => {
  requireMap(req.params.id, req.user.id);
  const places = db.prepare(`${PLACE_SELECT} WHERE p.map_id = ?`).all(req.params.id).map(placeJson);
  res.json({ places });
});

router.post('/maps/:id/places', requireAuth, (req, res) => {
  requireMap(req.params.id, req.user.id, 'editor');
  const body = req.body || {};
  const name = str(body.name, 'название', { required: true, min: 1, max: 120 });
  const description = str(body.description, 'описание', { max: 1000 });
  const category = str(body.category, 'категория', { max: 20 }) || 'other';
  if (!CATEGORIES.has(category)) fail(400, 'Неизвестная категория');
  const status = str(body.status, 'статус', { max: 10 }) || 'planned';
  if (!STATUSES.has(status)) fail(400, 'Неизвестный статус');
  const address = str(body.address, 'адрес', { max: 200 });
  const lat = num(body.lat, 'широта', { min: -90, max: 90 });
  const lng = num(body.lng, 'долгота', { min: -180, max: 180 });
  const eventAt = normalizeEventAt(body.eventAt);
  const rating = normalizeRating(body.rating);
  const id = uid();
  const ts = nowIso();
  db.prepare(
    `INSERT INTO places (id, map_id, name, description, category, status, address, lat, lng, event_at, rating, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, req.params.id, name, description, category, status, address, lat, lng, eventAt, rating, req.user.id, ts, ts);
  touchMap(req.params.id);
  const place = db.prepare(`${PLACE_SELECT} WHERE p.id = ?`).get(id);
  res.status(201).json({ place: placeJson(place) });
});

router.patch('/places/:id', requireAuth, (req, res) => {
  const current = db.prepare('SELECT * FROM places WHERE id = ?').get(req.params.id);
  if (!current) fail(404, 'Место не найдено');
  requireMap(current.map_id, req.user.id, 'editor');
  const body = req.body || {};

  const name = body.name === undefined ? current.name : str(body.name, 'название', { required: true, min: 1, max: 120 });
  const description =
    body.description === undefined ? current.description : str(body.description, 'описание', { max: 1000 });
  const category = body.category === undefined ? current.category : str(body.category, 'категория', { max: 20 });
  if (!CATEGORIES.has(category)) fail(400, 'Неизвестная категория');
  const status = body.status === undefined ? current.status : str(body.status, 'статус', { max: 10 });
  if (!STATUSES.has(status)) fail(400, 'Неизвестный статус');
  const address = body.address === undefined ? current.address : str(body.address, 'адрес', { max: 200 });
  const lat = body.lat === undefined ? current.lat : num(body.lat, 'широта', { min: -90, max: 90 });
  const lng = body.lng === undefined ? current.lng : num(body.lng, 'долгота', { min: -180, max: 180 });
  const eventAt = body.eventAt === undefined ? current.event_at : normalizeEventAt(body.eventAt);
  const rating = body.rating === undefined ? current.rating : normalizeRating(body.rating);

  db.prepare(
    `UPDATE places SET name = ?, description = ?, category = ?, status = ?, address = ?, lat = ?, lng = ?,
       event_at = ?, rating = ?, updated_at = ? WHERE id = ?`,
  ).run(name, description, category, status, address, lat, lng, eventAt, rating, nowIso(), current.id);
  touchMap(current.map_id);
  const place = db.prepare(`${PLACE_SELECT} WHERE p.id = ?`).get(current.id);
  res.json({ place: placeJson(place) });
});

router.delete('/places/:id', requireAuth, (req, res) => {
  const current = db.prepare('SELECT * FROM places WHERE id = ?').get(req.params.id);
  if (!current) fail(404, 'Место не найдено');
  requireMap(current.map_id, req.user.id, 'editor');
  db.prepare('DELETE FROM places WHERE id = ?').run(current.id);
  touchMap(current.map_id);
  res.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Error handling                                                     */
/* ------------------------------------------------------------------ */

export function apiErrorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Некорректный JSON в запросе' });
    return;
  }
  console.error('[api]', err);
  res.status(500).json({ error: 'Что-то пошло не так на сервере' });
}
