import { NextResponse } from 'next/server';
import { getClientIp, requireAdmin } from '@/app/lib/auth';
import { adjustDbProductStock, recordAuditLog } from '@/app/lib/db';
import { isValidId } from '@/app/lib/validation.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req) {
  const auth = requireAdmin(req);
  if (!auth.authorized) return auth.response;

  try {
    const body = await req.json().catch(() => ({}));
    const id = String(body?.id || '').trim();
    const delta = Number(body?.delta);
    const reason = String(body?.reason || 'manual_adjustment').slice(0, 120);

    if (!isValidId(id)) {
      return NextResponse.json({ success: false, error: 'Valid product id is required.' }, { status: 400 });
    }
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 100000) {
      return NextResponse.json({ success: false, error: 'Delta must be a non-zero integer.' }, { status: 400 });
    }

    const updated = await adjustDbProductStock(id, delta);
    await recordAuditLog({
      actor: 'admin',
      action: 'stock_adjusted',
      entityType: 'product',
      entityId: id,
      metadata: { delta, reason, newStock: updated.stock },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ success: true, product: updated });
  } catch (err) {
    console.error('[api/admin/inventory POST]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Stock adjustment failed.' },
      { status: 400 }
    );
  }
}
