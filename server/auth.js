import crypto from 'node:crypto';

const SESSION_COOKIE_NAME = 'giro_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const loginAttempts = new Map();
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 5 * 60 * 1000;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `${salt}:${derived.toString('hex')}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

export function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) cookies[k] = decodeURIComponent(v);
  }
  return cookies;
}

function isSecureRequest(req) {
  if (!req) return false;
  const proto = String(req.headers?.['x-forwarded-proto'] || '').toLowerCase();
  if (proto.includes('https')) return true;
  if (req.socket?.encrypted) return true;
  const origin = String(req.headers?.origin || '').toLowerCase();
  const referer = String(req.headers?.referer || '').toLowerCase();
  return origin.startsWith('https://') || referer.startsWith('https://');
}

export function extractSessionToken(req, { allowQueryToken = false } = {}) {
  const authHeader = String(req?.headers?.authorization || '');
  if (authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  if (allowQueryToken && req?.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      const tokenParam = parsed.searchParams.get('token');
      if (tokenParam) return tokenParam.trim();
    } catch {
      // ignore malformed URL
    }
  }
  return null;
}

export function getSessionCookieHeader(
  token,
  maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000),
  req = null
) {
  const encoded = encodeURIComponent(token);
  if (isSecureRequest(req)) {
    return `${SESSION_COOKIE_NAME}=${encoded}; Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=${maxAgeSeconds}`;
  }
  return `${SESSION_COOKIE_NAME}=${encoded}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export function getClearSessionCookieHeader(req = null) {
  if (isSecureRequest(req)) {
    return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=0`;
  }
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function createSession(db, userId, userAgent = '') {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  const safeUa = String(userAgent || '').trim().slice(0, 300);

  db.prepare(
    'INSERT INTO sessions (id, user_id, token_hash, user_agent, last_active_at, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(crypto.randomUUID(), userId, tokenHash, safeUa, nowIso, expiresAt, nowIso);

  return { token, expiresAt };
}

export function getAuthenticatedUser(db, req, options = {}) {
  const token = extractSessionToken(req, options);
  if (!token) return null;

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const row = db
    .prepare(
      `SELECT u.*, s.id as session_id, s.expires_at, s.last_active_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash);

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
    return null;
  }

  // Throttle last_active_at updates to at most once every 60 seconds
  const lastActiveMs = row.last_active_at ? new Date(row.last_active_at).getTime() : 0;
  if (!lastActiveMs || Date.now() - lastActiveMs > 60_000) {
    db.prepare('UPDATE sessions SET last_active_at = ? WHERE id = ?').run(new Date().toISOString(), row.session_id);
  }

  const user = sanitizeUser(row);
  if (user) {
    user.currentSessionId = row.session_id;
  }
  return user;
}

export function listUserSessions(db, userId, currentSessionId = null) {
  const nowIso = new Date().toISOString();
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?').run(userId, nowIso);
  return db
    .prepare(
      `SELECT id, user_agent, last_active_at, expires_at, created_at
       FROM sessions
       WHERE user_id = ?
       ORDER BY COALESCE(NULLIF(last_active_at, ''), created_at) DESC`
    )
    .all(userId)
    .map((s) => ({
      id: s.id,
      userAgent: s.user_agent || 'Navegador / API Client',
      lastActiveAt: s.last_active_at || s.created_at,
      expiresAt: s.expires_at,
      createdAt: s.created_at,
      isCurrent: Boolean(currentSessionId && s.id === currentSessionId),
    }));
}

export function revokeUserSession(db, userId, sessionId) {
  const res = db.prepare('DELETE FROM sessions WHERE id = ? AND user_id = ?').run(sessionId, userId);
  return Number(res.changes || 0) > 0;
}

export function deleteSessionByReq(db, req) {
  const token = extractSessionToken(req);
  if (!token) return;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function checkRateLimit(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    return { allowed: true, remaining: MAX_ATTEMPTS };
  }
  if (entry.count >= MAX_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true, remaining: MAX_ATTEMPTS - entry.count };
}

export function recordFailedLogin(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearFailedLogins(key) {
  loginAttempts.delete(key);
}

export const DEFAULT_PREFERENCES = {
  themePalette: 'azure',
  themeMode: 'dark',
  density: 'comfortable',
  motionLevel: 'dynamic',
  defaultView: 'board',
  showTriageOnBoard: true,
  confirmDelete: true,
};

export function sanitizeUser(row) {
  if (!row) return null;
  let preferences = { ...DEFAULT_PREFERENCES };
  try {
    if (row.preferences_json) {
      preferences = { ...preferences, ...JSON.parse(row.preferences_json) };
    }
  } catch {
    // ignore malformed json
  }
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    roleTitle: row.role,
    initials: row.initials,
    avatarColor: row.avatar_color,
    color: row.avatar_color,
    onboardingCompleted: Boolean(row.onboarding_completed),
    preferences,
  };
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export function computeInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'US';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
