import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  SESSION_TTL_MS,
  createSessionToken,
  verifyPassword,
  verifySessionToken,
} from './authCore.mjs';

export { ADMIN_COOKIE_NAME, createSessionToken, verifyPassword, verifySessionToken };

export function isAuthConfigured() {
  return Boolean(
    process.env.ADMIN_PASSWORD_HASH &&
      process.env.ADMIN_SESSION_SECRET &&
      process.env.ADMIN_SESSION_SECRET.length >= 32
  );
}

export function attachSessionCookie(response, token) {
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
  return response;
}

export function clearSessionCookie(response) {
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function verifySameOrigin(req) {
  const method = String(req.method || 'GET').toUpperCase();
  if (!STATE_CHANGING_METHODS.has(method)) return { ok: true };

  const secFetchSite = req.headers.get('sec-fetch-site');
  if (secFetchSite === 'cross-site') {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Cross-site request rejected.' },
        { status: 403 }
      ),
    };
  }

  const origin = req.headers.get('origin');
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const rawHost =
        req.headers.get('x-forwarded-host')?.split(',')[0].trim() ||
        req.headers.get('host') ||
        '';
      if (rawHost && originHost !== rawHost.toLowerCase()) {
        return {
          ok: false,
          response: NextResponse.json(
            { success: false, error: 'Origin mismatch rejected.' },
            { status: 403 }
          ),
        };
      }
    } catch {
      return {
        ok: false,
        response: NextResponse.json(
          { success: false, error: 'Invalid Origin header.' },
          { status: 403 }
        ),
      };
    }
  }

  return { ok: true };
}

export function requireAdmin(req) {
  const originCheck = verifySameOrigin(req);
  if (!originCheck.ok) {
    return { authorized: false, response: originCheck.response };
  }

  const token = req.cookies?.get(ADMIN_COOKIE_NAME)?.value || null;
  const session = verifySessionToken(token);
  if (!session) {
    return {
      authorized: false,
      response: NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 }),
    };
  }
  return { authorized: true, session };
}

export function getClientIp(req) {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}
