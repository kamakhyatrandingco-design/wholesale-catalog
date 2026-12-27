import { NextResponse } from 'next/server';
import { requireAdmin } from '@/app/lib/auth';
import { getDbAuditLogs } from '@/app/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req) {
  const auth = requireAdmin(req);
  if (!auth.authorized) return auth.response;

  try {
    const logs = await getDbAuditLogs(100);
    return NextResponse.json({ success: true, logs });
  } catch (err) {
    console.error('[api/admin/audit-logs GET]', err);
    return NextResponse.json(
      { success: false, error: 'Failed to load audit logs.' },
      { status: 500 }
    );
  }
}
