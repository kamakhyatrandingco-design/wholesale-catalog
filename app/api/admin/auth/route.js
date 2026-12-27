import { NextResponse } from 'next/server';
import {
  attachSessionCookie,
  clearSessionCookie,
  createSessionToken,
  getClientIp,
  isAuthConfigured,
  requireAdmin,
  verifyPassword,
  verifySameOrigin,
} from '@/app/lib/auth';
import { checkAndIncrementRateLimit, clearRateLimit, recordAuditLog } from '@/app/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req) {
  const auth = requireAdmin(req);
  return NextResponse.json({
    authenticated: auth.authorized,
    configured: isAuthConfigured(),
    expiresAt: auth.authorized ? auth.session.exp : null,
  });
}

export async function POST(req) {
  const originCheck = verifySameOrigin(req);
  if (!originCheck.ok) return originCheck.response;

  try {
    const body = await req.json().catch(() => ({}));
    const action = body?.action;
    const ip = getClientIp(req);

    if (action === 'logout') {
      return clearSessionCookie(NextResponse.json({ success: true }));
    }

    if (action === 'login') {
      if (!isAuthConfigured()) {
        return NextResponse.json(
          {
            success: false,
            error:
              'Admin authentication is not configured. Set ADMIN_PASSWORD_HASH and ADMIN_SESSION_SECRET (32+ chars) in server environment variables.',
          },
          { status: 503 }
        );
      }

      const limitKey = `admin_login:${ip}`;
      const limit = await checkAndIncrementRateLimit(limitKey, {
        maxAttempts: 5,
        windowMinutes: 15,
        lockMinutes: 30,
      });
      if (!limit.allowed) {
        return NextResponse.json(
          { success: false, error: 'Too many failed attempts. Locked temporarily.' },
          { status: 429 }
        );
      }

      const candidate = String(body?.password ?? body?.pin ?? '');
      if (!verifyPassword(candidate)) {
        await recordAuditLog({
          actor: 'anonymous',
          action: 'admin_login_failed',
          entityType: 'auth',
          ipAddress: ip,
        });
        return NextResponse.json(
          { success: false, error: 'Invalid admin password.' },
          { status: 401 }
        );
      }

      await clearRateLimit(limitKey);
      const token = createSessionToken({ role: 'admin' });
      await recordAuditLog({
        actor: 'admin',
        action: 'admin_login_succeeded',
        entityType: 'auth',
        ipAddress: ip,
      });

      return attachSessionCookie(NextResponse.json({ success: true }), token);
    }

    return NextResponse.json(
      { success: false, error: 'Unsupported action.' },
      { status: 400 }
    );
  } catch (err) {
    console.error('[api/admin/auth]', err);
    return NextResponse.json(
      { success: false, error: 'Authentication service error.' },
      { status: 500 }
    );
  }
}
