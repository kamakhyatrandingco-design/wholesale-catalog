import { NextResponse } from 'next/server';
import { getClientIp, requireAdmin } from '@/app/lib/auth';
import { getDbOrders, recordAuditLog, updateDbOrderStatus } from '@/app/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req) {
  const auth = requireAdmin(req);
  if (!auth.authorized) return auth.response;

  try {
    const orders = await getDbOrders();
    return NextResponse.json({ success: true, orders });
  } catch (err) {
    console.error('[api/admin/orders GET]', err);
    return NextResponse.json(
      { success: false, error: 'Failed to load orders.' },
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
    if (!id) {
      return NextResponse.json({ success: false, error: 'Order id is required.' }, { status: 400 });
    }

    const updated = await updateDbOrderStatus(id, {
      status: body?.status,
      payment_status: body?.payment_status,
    });

    await recordAuditLog({
      actor: 'admin',
      action: 'order_status_updated',
      entityType: 'order',
      entityId: id,
      metadata: { status: updated.status, payment_status: updated.payment_status },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ success: true, order: updated });
  } catch (err) {
    console.error('[api/admin/orders PATCH]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to update order.' },
      { status: 400 }
    );
  }
}
