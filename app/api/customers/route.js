import { NextResponse } from 'next/server';
import { getClientIp, requireAdmin } from '@/app/lib/auth';
import {
  checkAndIncrementRateLimit,
  createCustomerIfNew,
  getDbCustomers,
  isDatabaseConfigured,
  saveDbInquiry,
} from '@/app/lib/db';
import { validateCustomerInput } from '@/app/lib/validation.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Admin-only PII read endpoint. */
export async function GET(req) {
  const auth = requireAdmin(req);
  if (!auth.authorized) return auth.response;

  try {
    const customers = await getDbCustomers();
    return NextResponse.json({ success: true, customers });
  } catch (err) {
    console.error('[api/customers GET]', err);
    return NextResponse.json(
      { success: false, error: 'Failed to load customers.' },
      { status: 500 }
    );
  }
}

/** Public validated & rate-limited customer profile registration. */
export async function POST(req) {
  try {
    const ip = getClientIp(req);
    const limit = await checkAndIncrementRateLimit(`customers_post:${ip}`, {
      maxAttempts: 15,
      windowMinutes: 15,
      lockMinutes: 15,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Please try again later.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const checked = validateCustomerInput(body);
    if (!checked.ok) {
      return NextResponse.json({ success: false, error: checked.error }, { status: 400 });
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json({
        success: true,
        persisted: false,
        customer: checked.data,
        message: 'Saved on this device only (cloud database not connected yet).',
      });
    }

    const result = await createCustomerIfNew(checked.data);
    if (!result.created) {
      // Never overwrite an existing profile from an unauthenticated submission
      // and avoid exposing whether the phone number is already registered.
      await saveDbInquiry({
        inquiry_type: 'contact',
        customer_name: checked.data.name,
        business_name: checked.data.business_name,
        phone: checked.data.phone,
        city: checked.data.city,
        gstin: checked.data.gstin,
        purchase_mode: checked.data.account_type,
        items: [],
        notes: 'Profile update request submitted for existing phone number.',
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        success: true,
        persisted: true,
        message: 'Details received. Any updates to an existing number will be verified by our team.',
        customer: {
          name: checked.data.name,
          business_name: checked.data.business_name,
          phone: checked.data.phone,
          city: checked.data.city,
          account_type: checked.data.account_type,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('[api/customers POST]', err);
    return NextResponse.json(
      { success: false, error: 'Failed to save customer profile.' },
      { status: 500 }
    );
  }
}
