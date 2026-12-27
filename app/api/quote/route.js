import { NextResponse } from 'next/server';
import { loadCatalogProducts } from '@/app/lib/catalog';
import { calculateOrderQuote } from '@/app/lib/commerce.mjs';
import { extractStateCodeFromGstin } from '@/app/lib/validation.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Authoritative server-side quote calculation.
 * Never trusts client-supplied unit prices — always resolves from catalog records.
 */
export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawItems = Array.isArray(body?.items) ? body.items : [];
    const purchaseMode = body?.purchaseMode === 'retail' ? 'retail' : 'wholesale';
    const promoCode = String(body?.promoCode || '').trim();
    const buyerStateCode =
      String(body?.buyerStateCode || '').trim() || extractStateCodeFromGstin(body?.gstin);

    if (rawItems.length === 0 || rawItems.length > 100) {
      return NextResponse.json(
        { success: false, error: 'Provide between 1 and 100 line items.' },
        { status: 400 }
      );
    }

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
      buyerStateCode,
    });

    return NextResponse.json({ success: true, purchaseMode, quote });
  } catch (err) {
    console.error('[api/quote]', err);
    return NextResponse.json(
      { success: false, error: 'Failed to calculate quote.' },
      { status: 500 }
    );
  }
}
