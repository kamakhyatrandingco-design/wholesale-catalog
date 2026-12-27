import { NextResponse } from 'next/server';
import { getClientIp, requireAdmin } from '@/app/lib/auth';
import { getDbInquiries, recordAuditLog, updateDbInquiryStatus } from '@/app/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req) {
  const auth = requireAdmin(req);
  if (!auth.authorized) return auth.response;

  try {
    const inquiries = await getDbInquiries();
    return NextResponse.json({ success: true, inquiries });
  } catch (err) {
    console.error('[api/admin/inquiries GET]', err);
    return NextResponse.json(
      { success: false, error: 'Failed to load inquiries.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req) {
  const auth = requireAdmin(req);
  if (!auth.authorized) return auth.response;

  try {
    const body = await req.json().catch(() => ({}));
    const id = String(body?.id || '').trim();
    const status = String(body?.status || '').trim();
    if (!id || !status) {
      return NextResponse.json(
        { success: false, error: 'Inquiry id and status are required.' },
        { status: 400 }
      );
    }

    const updated = await updateDbInquiryStatus(id, status);
    await recordAuditLog({
      actor: 'admin',
      action: 'inquiry_status_updated',
      entityType: 'inquiry',
      entityId: id,
      metadata: { status },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ success: true, inquiry: updated });
  } catch (err) {
    console.error('[api/admin/inquiries PATCH]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to update inquiry.' },
      { status: 400 }
    );
  }
}
