/**
 * Fail-closed cryptographic auth helpers (zero hardcoded secrets or PINs).
 * Pure Node crypto module — directly testable via `node --test`.
 */
import crypto from 'node:crypto';

export const ADMIN_COOKIE_NAME = 'ktc_admin_session';
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export function verifyPassword(candidate, storedHash = process.env.ADMIN_PASSWORD_HASH) {
  if (!storedHash || !candidate) return false;
  const parts = String(storedHash).split(':');
  if (parts.length !== 2) return false;
  const [saltHex, expectedHex] = parts;
  if (!saltHex || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(String(candidate), Buffer.from(saltHex, 'hex'), 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function getSecret(overrideSecret) {
  const secret = overrideSecret ?? process.env.ADMIN_SESSION_SECRET;
  if (!secret || String(secret).length < 32) {
    throw new Error('ADMIN_SESSION_SECRET must be set to at least 32 random characters.');
  }
  return String(secret);
}

function sign(payloadB64, secret) {
  return crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

export function createSessionToken({ role = 'admin', secret, now = Date.now() } = {}) {
  const resolvedSecret = getSecret(secret);
  const payload = {
    role,
    iat: now,
    exp: now + SESSION_TTL_MS,
    jti: crypto.randomBytes(16).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return `${payloadB64}.${sign(payloadB64, resolvedSecret)}`;
}

export function verifySessionToken(token, { secret, now = Date.now() } = {}) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  try {
    const resolvedSecret = getSecret(secret);
    const expectedSig = sign(payloadB64, resolvedSecret);
    const a = Buffer.from(sigB64, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload || payload.role !== 'admin' || typeof payload.exp !== 'number') return null;
    if (now > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}
