import { NextResponse } from 'next/server';
import { loadCatalogProducts } from '@/app/lib/catalog';
import {
  calculateOrderQuote,
  formatINR,
  getSiteUrl,
} from '@/app/lib/commerce.mjs';
import {
  checkAndIncrementRateLimit,
  createDbOrder,
  isDatabaseConfigured,
  saveDbInquiry,
} from '@/app/lib/db';
import { getClientIp } from '@/app/lib/auth';
import {
  extractStateCodeFromGstin,
  validateGstin,
  validatePhone,
} from '@/app/lib/validation.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req) {
  try {
    const ip = getClientIp(req);
    const limit = await checkAndIncrementRateLimit(`orders_post:${ip}`, {
      maxAttempts: 20,
      windowMinutes: 10,
      lockMinutes: 10,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many order submissions. Please wait a few minutes.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawItems = Array.isArray(body?.items) ? body.items : [];
    const purchaseMode = body?.purchaseMode === 'retail' ? 'retail' : 'wholesale';
    const promoCode = String(body?.promoCode || '').trim();
    const notes = String(body?.notes || '').trim().slice(0, 1000);

    if (rawItems.length === 0 || rawItems.length > 100) {
      return NextResponse.json(
        { success: false, error: 'Add at least 1 item to submit an order.' },
        { status: 400 }
      );
    }

    // Optional buyer snapshot (validated if provided)
    const buyerName = String(body?.buyer?.name || '').trim().slice(0, 120);
    const businessName = String(body?.buyer?.business_name || body?.buyer?.shop || '').trim().slice(0, 140);
    const city = String(body?.buyer?.city || '').trim().slice(0, 80);
    let phone = '';
    if (body?.buyer?.phone) {
      const pCheck = validatePhone(body.buyer.phone);
      if (!pCheck.ok) return NextResponse.json({ success: false, error: pCheck.error }, { status: 400 });
      phone = pCheck.value;
    }
    const gstinCheck = validateGstin(body?.buyer?.gstin);
    if (!gstinCheck.ok) {
      return NextResponse.json({ success: false, error: gstinCheck.error }, { status: 400 });
    }

    // Recompute prices strictly from authoritative catalog records
    const catalog = await loadCatalogProducts();
    const byId = new Map(catalog.map((p) => [p.id, p]));
    const bySku = new Map(catalog.map((p) => [p.sku.toUpperCase(), p]));

    const validatedLines = [];
    for (const raw of rawItems) {
      const product =
        (raw?.id && byId.get(String(raw.id))) ||
        (raw?.sku && bySku.get(String(raw.sku).toUpperCase()));
      if (!product) {
        return NextResponse.json(
          { success: false, error: `Unknown product: ${raw?.id || raw?.sku || 'item'}` },
          { status: 400 }
        );
      }

      const qty = Number(raw?.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 10000) {
        return NextResponse.json(
          { success: false, error: `Invalid quantity for ${product.title}.` },
          { status: 400 }
        );
      }

      if (purchaseMode === 'wholesale' && qty < (product.moq || 1)) {
        return NextResponse.json(
          {
            success: false,
            error: `Minimum order quantity for ${product.title} is ${product.moq} pcs.`,
          },
          { status: 400 }
        );
      }

      validatedLines.push({
        product,
        quantity: qty,
        color: String(raw?.color || 'Standard').slice(0, 50),
        size: String(raw?.size || 'Free Size').slice(0, 20),
      });
    }

    const quote = calculateOrderQuote(validatedLines, {
      purchaseMode,
      promoCode,
      buyerStateCode: extractStateCodeFromGstin(gstinCheck.value),
    });

    const customerSnapshot = {
      name: buyerName,
      business_name: businessName,
      phone,
      city,
      gstin: gstinCheck.value,
    };

    if (!isDatabaseConfigured()) {
      // Honest non-persisted response when DB isn't connected yet
      return NextResponse.json({
        success: true,
        persisted: false,
        quote,
        orderUrl: null,
        message: 'Quote calculated. Order sent via WhatsApp (connect database to persist tracking links).',
      });
    }

    const savedOrder = await createDbOrder({
      purchaseMode,
      customerSnapshot,
      quote,
      notes,
    });

    // Also log in inquiries feed for quick admin visibility
    await saveDbInquiry({
      inquiry_type: 'quote',
      customer_name: buyerName || 'Guest Buyer',
      business_name: businessName,
      phone,
      city,
      gstin: gstinCheck.value,
      purchase_mode: purchaseMode,
      items: quote.items,
      notes: `Order ${savedOrder.display_id} • ${quote.totalPieces} pcs • Grand Total ${formatINR(quote.grandTotal)}`,
    }).catch(() => {});

    const siteUrl = getSiteUrl(purchaseMode);
    const orderUrl = `${siteUrl}/order/${savedOrder.tracking_token}`;

    return NextResponse.json(
      {
        success: true,
        persisted: true,
        order: {
          id: savedOrder.id,
          display_id: savedOrder.display_id,
          tracking_token: savedOrder.tracking_token,
          status: savedOrder.status,
          grand_total: savedOrder.grand_total,
        },
        quote,
        orderUrl,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[api/orders]', err);
    return NextResponse.json(
      { success: false, error: 'Failed to create order.' },
      { status: 500 }
    );
  }
}
