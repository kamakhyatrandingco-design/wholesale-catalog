import { NextResponse } from 'next/server';
import { loadCatalogProducts } from '@/app/lib/catalog';
import {
  SHIPPING_COPY,
  formatDisplayPhone,
  formatINR,
  getPublicWhatsAppNumber,
  getUnitPrice,
  parseSearchQuery,
} from '@/app/lib/commerce.mjs';
import { checkAndIncrementRateLimit } from '@/app/lib/db';
import { getClientIp } from '@/app/lib/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function matchProducts(products, message, mode) {
  const parsed = parseSearchQuery(message);
  if (!parsed.category && parsed.keywords.length === 0 && parsed.maxPrice === Infinity) {
    return [];
  }
  return products
    .filter((p) => {
      if (parsed.category && p.category !== parsed.category) return false;
      if (getUnitPrice(p, mode) > parsed.maxPrice) return false;
      if (parsed.keywords.length === 0) return true;
      const colors = (p.color_variants || []).map((c) => c.color_name).join(' ');
      const haystack = `${p.title} ${p.sku} ${p.category} ${p.fabric} ${(p.sizes || []).join(' ')} ${colors}`.toLowerCase();
      return parsed.keywords.some((kw) => haystack.includes(kw));
    })
    .slice(0, 3);
}

function deterministicReply({ message, mode, products }) {
  const q = message.toLowerCase();
  const isHindi =
    /(namaste|kya|hai|batao|chahiye|kitna|bhejo|sasta|kaunsa|milega|mujhe|dikhao|andar|tak)/i.test(q);
  const phone = formatDisplayPhone(getPublicWhatsAppNumber());

  if (/moq|minimum|kitne piece|how many|single piece/.test(q)) {
    return {
      text:
        mode === 'retail'
          ? isHindi
            ? 'KTC Fashion par sabhi designs single piece order ke liye available hain — koi MOQ nahi hai.'
            : 'Every design on KTC Fashion is available as a single-piece retail order with no minimum quantity.'
          : isHindi
          ? 'Wholesale MOQ har design card par listed hai (typically 20–30 pcs). Bulk lots ke liye Line-Sheet use karein ya WhatsApp par confirm karein.'
          : 'Wholesale MOQs are shown on every product card (typically 20–30 pcs per design). Use the Line-Sheet view to assemble multi-SKU purchase orders.',
      action: 'info',
    };
  }

  if (/gst|tax|invoice|bill|rate|price|margin/.test(q)) {
    return {
      text:
        mode === 'retail'
          ? isHindi
            ? 'Hamare retail rates transparent hain. Final GST invoice aur payment link WhatsApp confirmation par share kiya jata hai.'
            : 'Retail prices are clearly listed per piece. GST invoicing (India Sep 2025 slabs: 5% up to ₹2,500/pc, 18% above ₹2,500/pc; unstitched fabrics/sarees 5%) is confirmed on WhatsApp.'
          : isHindi
          ? 'Apparel GST (Sep 2025 rules): unstitched sarees/fabrics 5%, readymade garments ₹2,500/pc tak 5% aur ₹2,500 ke upar 18% — post-discount taxable value par.'
          : 'B2B invoices follow India’s Sep 2025 apparel GST rules: 5% for unstitched fabrics/sarees, 5% for readymade apparel ≤ ₹2,500/pc, and 18% above ₹2,500/pc (calculated on post-discount value). Volume tiers unlock free freight at 50+ pcs and a 3% rebate at 100+ pcs.',
      action: 'info',
    };
  }

  if (/size|sizing|fit|alteration/.test(q)) {
    return {
      text: isHindi
        ? 'Available sizes har product card par dikhaye gaye hain (Free Size ya S–XXL). Exact measurements ke liye WhatsApp par message karein.'
        : 'Exact available sizes are shown on each product card and detail page (Free Size or S–XXL depending on style). Ask on WhatsApp for garment measurements before ordering.',
      action: 'info',
    };
  }

  if (/shipping|delivery|dispatch|kab milega|pincode|track|freight/.test(q)) {
    const sla = mode === 'retail' ? SHIPPING_COPY.retail : SHIPPING_COPY.wholesale;
    return {
      text: isHindi
        ? `${sla}. Dispatch ke baad tracking / LR slip WhatsApp par share ki jaati hai.`
        : `${sla}. Tracking or LR consignment details are shared on WhatsApp once dispatched.`,
      action: 'info',
    };
  }

  if (/contact|owner|number|phone|restock|call|whatsapp/.test(q)) {
    return {
      text: isHindi
        ? `Aap seedhe humari team se WhatsApp par sampark kar sakte hain: ${phone}.`
        : `Reach our team directly on WhatsApp at ${phone} for stock checks, measurements, or restock requests.`,
      action: 'open_whatsapp',
    };
  }

  const matched = matchProducts(products, message, mode);
  if (matched.length > 0) {
    const lines = matched.map((p) => {
      const price = formatINR(getUnitPrice(p, mode));
      return mode === 'retail'
        ? `• ${p.title} (${price})`
        : `• ${p.title} (${price}/pc, MOQ: ${p.moq} pcs)`;
    });
    return {
      text: isHindi
        ? `Catalog me matching designs:\n\n${lines.join('\n')}`
        : `Matching items from our live catalog:\n\n${lines.join('\n')}`,
      recommended: matched,
    };
  }

  return {
    text: isHindi
      ? `Abhi catalog me is query se exact match nahi mila (${products.length} active designs). WhatsApp par inquiry karein: ${phone}.`
      : `I couldn't find an exact match across our ${products.length} active listing(s). Try asking about fabric, budget, or MOQ — or message us on WhatsApp at ${phone}.`,
    action: 'open_whatsapp',
  };
}

export async function POST(req) {
  try {
    const ip = getClientIp(req);
    const limit = await checkAndIncrementRateLimit(`chat:${ip}`, {
      maxAttempts: 30,
      windowMinutes: 5,
      lockMinutes: 5,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many messages. Please wait a moment.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const message = String(body?.message || '').trim().slice(0, 500);
    const mode = body?.mode === 'retail' ? 'retail' : 'wholesale';
    if (!message) {
      return NextResponse.json({ success: false, error: 'Message is required.' }, { status: 400 });
    }

    const products = await loadCatalogProducts();
    const matched = matchProducts(products, message, mode);

    // Optional live Gemini response grounded strictly on catalog rows
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      try {
        const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
        const catalogSummary = products.slice(0, 40).map((p) => ({
          title: p.title,
          sku: p.sku,
          category: p.category,
          fabric: p.fabric,
          price: getUnitPrice(p, mode),
          moq: mode === 'retail' ? 1 : p.moq,
          sizes: p.sizes,
          colors: (p.color_variants || []).map((c) => c.color_name),
          in_stock: p.stock - (p.reserved_stock || 0) > 0,
        }));

        const systemPrompt = [
          `You are the concise ${mode === 'retail' ? 'KTC Fashion retail concierge' : 'Kamakhya Trading Co wholesale trade assistant'}.`,
          'Answer ONLY using the provided catalog JSON and verified policy facts below. Never invent products, prices, discounts, addresses, or delivery guarantees.',
          'Respond in the same language as the user (English or Hinglish/Hindi). Keep replies under 90 words.',
          `Verified shipping SLA: ${mode === 'retail' ? SHIPPING_COPY.retail : SHIPPING_COPY.wholesale}.`,
          'India GST (Sep 22, 2025): unstitched sarees/fabrics 5%; readymade apparel <= ₹2,500/pc is 5%, > ₹2,500/pc is 18% (post-discount).',
          mode === 'wholesale' ? 'Wholesale tiers: 50+ pcs = free freight; 100+ pcs = free freight + 3% rebate.' : 'Retail orders: no minimum order quantity (1 pc+).',
          `WhatsApp: ${formatDisplayPhone(getPublicWhatsAppNumber())}.`,
          `Catalog JSON: ${JSON.stringify(catalogSummary)}`,
        ].join('\n');

        const apiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: message }] }],
              generationConfig: { temperature: 0.3, maxOutputTokens: 250 },
            }),
            signal: AbortSignal.timeout(7000),
          }
        );

        if (apiRes.ok) {
          const json = await apiRes.json();
          const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (text) {
            return NextResponse.json({
              success: true,
              source: 'gemini',
              text,
              recommended: matched.length ? matched : null,
            });
          }
        }
      } catch (aiErr) {
        console.warn('[api/chat] Gemini fallback to deterministic:', aiErr.message);
      }
    }

    const fallback = deterministicReply({ message, mode, products });
    return NextResponse.json({
      success: true,
      source: 'catalog-engine',
      ...fallback,
    });
  } catch (err) {
    console.error('[api/chat]', err);
    return NextResponse.json(
      { success: false, error: 'Assistant temporarily unavailable.' },
      { status: 500 }
    );
  }
}
