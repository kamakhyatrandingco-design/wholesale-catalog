import { NextResponse } from 'next/server';
import { getClientIp, requireAdmin } from '@/app/lib/auth';
import {
  checkAndIncrementRateLimit,
  getDbInquiries,
  isDatabaseConfigured,
  saveDbInquiry,
} from '@/app/lib/db';
import { validateGstin, validatePhone } from '@/app/lib/validation.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Admin-only read endpoint for buyer inquiries & restock requests. */
export async function GET(req) {
  const auth = requireAdmin(req);
  if (!auth.authorized) return auth.response;

  try {
    const inquiries = await getDbInquiries();
    return NextResponse.json({ success: true, inquiries });
  } catch (err) {
    console.error('[api/inquiries GET]', err);
    return NextResponse.json(
      { success: false, error: 'Failed to load inquiries.' },
      { status: 500 }
    );
  }
}

/** Public validated & rate-limited inquiry / restock submission. */
export async function POST(req) {
  try {
    const ip = getClientIp(req);
    const limit = await checkAndIncrementRateLimit(`inquiries_post:${ip}`, {
      maxAttempts: 20,
      windowMinutes: 15,
      lockMinutes: 15,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many inquiries submitted. Please try again shortly.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const inquiryType = ['quote', 'restock', 'contact'].includes(body?.inquiry_type)
      ? body.inquiry_type
      : 'quote';

    let phone = '';
    if (body?.phone) {
      const pCheck = validatePhone(body.phone);
      if (!pCheck.ok) {
        return NextResponse.json({ success: false, error: pCheck.error }, { status: 400 });
      }
      phone = pCheck.value;
    }

    const gCheck = validateGstin(body?.gstin);
    if (!gCheck.ok) {
      return NextResponse.json({ success: false, error: gCheck.error }, { status: 400 });
    }

    const payload = {
      inquiry_type: inquiryType,
      customer_name: String(body?.customer_name || body?.name || 'Guest Buyer').trim().slice(0, 120),
      business_name: String(body?.business_name || body?.shop || '').trim().slice(0, 140),
      phone,
      city: String(body?.city || '').trim().slice(0, 80),
      gstin: gCheck.value,
      purchase_mode: body?.purchase_mode === 'retail' ? 'retail' : 'wholesale',
      items: Array.isArray(body?.items) ? body.items.slice(0, 50) : [],
      notes: String(body?.notes || '').trim().slice(0, 1000),
    };

    if (!isDatabaseConfigured()) {
      return NextResponse.json({
        success: true,
        persisted: false,
        message: 'Inquiry captured locally (connect database for persistent tracking).',
      });
    }

    const saved = await saveDbInquiry(payload);
    return NextResponse.json(
      { success: true, persisted: true, inquiryId: saved.id },
      { status: 201 }
    );
  } catch (err) {
    console.error('[api/inquiries POST]', err);
    return NextResponse.json(
      { success: false, error: 'Failed to save inquiry.' },
      { status: 500 }
    );
  }
}
