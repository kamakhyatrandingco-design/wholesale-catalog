/**
 * Shared domain configuration, phone helpers, canonical pricing, and
 * India Apparel GST calculations (pure ESM — safe in browser, server, and node --test).
 */

export const RETAIL_URL =
  process.env.NEXT_PUBLIC_RETAIL_URL || 'https://ktcfashion.netlify.app';

export const WHOLESALE_URL =
  process.env.NEXT_PUBLIC_WHOLESALE_URL || 'https://wholesale-catalog-ktc8.vercel.app';

export const CATEGORIES = [
  'All Collections',
  'Ethnic Wear',
  'Western Wear',
  'Girls Partywear',
  'Bridal',
  'Loungewear',
];

export const FABRIC_OPTIONS = [
  'Pure Cotton',
  'Katan Silk Blend',
  'Pure Chanderi Silk',
  'Rayon Slub',
  'Viscose Georgette',
  'Heavy Micro Velvet',
  'Organza Silk',
  'Linen Blend',
  'Poly Chiffon',
  'Raw Silk',
];

export const SIZE_OPTIONS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'];

export const SHIPPING_COPY = {
  retail: 'Dispatched within 24–48 hrs • Delivery in 4–7 working days',
  wholesale: 'Ready stock dispatched in 24–48 hrs via freight partner',
};

export const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&q=80&w=900';

export const PRICE_TIERS = {
  standard: { id: 'standard', name: 'Standard Wholesale', minMoq: 20, discountPct: 0 },
  gold: { id: 'gold', name: 'Boutique Gold', minMoq: 50, discountPct: 8 },
  diamond: { id: 'diamond', name: 'Diamond Distributor', minMoq: 150, discountPct: 15, freeFreight: true },
};

export const PROMOTIONS = [
  {
    code: 'VOLUME5',
    type: 'percentage',
    value: 5,
    description: '5% extra rebate on prepaid wholesale orders above ₹30,000',
    minSubtotal: 30000,
    minPieces: 0,
    active: true,
    expiry: '2027-12-31',
  },
  {
    code: 'FESTIVE10',
    type: 'percentage',
    value: 10,
    description: '10% festive discount on wholesale lots above ₹50,000',
    minSubtotal: 50000,
    minPieces: 0,
    active: true,
    expiry: '2027-12-31',
  },
  {
    code: 'FREESHIP',
    type: 'free_freight',
    value: 0,
    description: 'Free pan-India surface freight on orders of 100+ pieces',
    minSubtotal: 0,
    minPieces: 100,
    active: true,
    expiry: '2027-12-31',
  },
];

export const TRUSTED_IMAGE_HOSTS = [
  'images.unsplash.com',
  'raw.githubusercontent.com',
];

export function isOptimizedImageSrc(src) {
  if (!src || typeof src !== 'string') return false;
  if (src.startsWith('/') && !src.startsWith('//')) return true;
  try {
    const { hostname, protocol } = new URL(src);
    if (protocol !== 'https:') return false;
    return (
      TRUSTED_IMAGE_HOSTS.includes(hostname) ||
      hostname.endsWith('.githubusercontent.com') ||
      hostname.endsWith('.supabase.co') ||
      hostname.endsWith('.supabase.in')
    );
  } catch {
    return false;
  }
}

export function slugifyCategory(category) {
  return String(category || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function categoryFromSlug(slug) {
  const clean = String(slug || '').toLowerCase().trim();
  return (
    CATEGORIES.find((c) => c !== 'All Collections' && slugifyCategory(c) === clean) ||
    null
  );
}

/** Normalizes Indian mobile numbers to digits with country code 91 (fixes 9191... bug). */
export function normalizeIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function getPublicWhatsAppNumber() {
  return normalizeIndianPhone(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '916350626582');
}

export function formatDisplayPhone(raw) {
  const digits = normalizeIndianPhone(raw);
  if (digits.length === 12 && digits.startsWith('91')) {
    const local = digits.slice(2);
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return digits ? `+${digits}` : '';
}

export function buildWhatsAppUrl(phone, text) {
  const target = normalizeIndianPhone(phone || getPublicWhatsAppNumber());
  const base = `https://wa.me/${target}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function getBuildStoreMode() {
  const envMode = String(process.env.NEXT_PUBLIC_STORE_MODE || '').toLowerCase().trim();
  if (envMode === 'retail') return 'retail';
  if (envMode === 'wholesale') return 'wholesale';
  if (process.env.NETLIFY === 'true') return 'retail';
  return 'wholesale';
}

export function getSiteUrl(mode = getBuildStoreMode()) {
  return mode === 'retail' ? RETAIL_URL : WHOLESALE_URL;
}

export function getBrandMeta(mode = getBuildStoreMode()) {
  if (mode === 'retail') {
    return {
      shortName: 'KTC',
      badge: 'Fashion',
      fullName: 'KTC Fashion',
      legalName: 'Kamakhya Trading Co',
      siteUrl: RETAIL_URL,
      tagline: "Curated Designer Women's & Girls' Apparel",
      title: "KTC Fashion | Curated Women's & Girls' Ethnic & Festive Apparel",
      description:
        "Shop curated ethnic wear, Banarasi silk sarees, festive suits, western silhouettes, and girls' partywear with single-piece doorstep delivery across India.",
    };
  }
  return {
    shortName: 'Kamakhya',
    badge: 'Trading Co',
    fullName: 'Kamakhya Trading Co',
    legalName: 'Kamakhya Trading Co',
    siteUrl: WHOLESALE_URL,
    tagline: "Direct Mill-Sourced Women's & Girls' Wholesale Apparel",
    title: "Kamakhya Trading Co | B2B Wholesale Apparel Catalog & Line-Sheet",
    description:
      "Wholesale ethnic wear, silk sarees, kurtis, bridal lehengas, and girls' partywear for boutiques and stockists across India. Transparent MOQs and GST proforma invoices.",
  };
}

/** Single canonical unit price resolver used everywhere across UI and APIs. */
export function getUnitPrice(product, mode = 'wholesale') {
  const wholesale = Math.max(0, Number(product?.wholesale_price ?? 0));
  const rawRetail = product?.retail_price ?? product?.sample_price;
  const retail =
    rawRetail !== undefined && rawRetail !== null && rawRetail !== '' && Number.isFinite(Number(rawRetail))
      ? Math.max(0, Number(rawRetail))
      : Math.round(wholesale * 1.4);
  return mode === 'retail' ? retail : wholesale;
}

export function formatINR(amount) {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: num % 1 === 0 ? 0 : 2 })}`;
}

/**
 * India GST — Apparel & Textiles (Notification No. 9/2025-Central Tax (Rate), effective Sep 22, 2025)
 * - Unstitched fabrics / sarees (e.g. HSN 5007 / 5208 / 5407): 5%
 * - Readymade apparel (Chapters 61 & 62):
 *     - Post-discount taxable value <= ₹2,500 per piece => 5%
 *     - Post-discount taxable value >  ₹2,500 per piece => 18%
 */
export function getApparelGstRate({ unitTaxableValue, isUnstitched = false }) {
  if (isUnstitched) return 5;
  return Number(unitTaxableValue) <= 2500 ? 5 : 18;
}

/** Evaluate promotional code with active + expiry + threshold checks. */
export function evaluatePromotion({ code, subtotal = 0, totalPieces = 0, now = new Date() }) {
  const clean = String(code || '').toUpperCase().trim();
  if (!clean) return { valid: false, error: 'Enter a promo code.' };

  const promo = PROMOTIONS.find((p) => p.code === clean);
  if (!promo || !promo.active) {
    return { valid: false, error: 'Invalid or inactive promo code.' };
  }

  const expiryDate = new Date(`${promo.expiry}T23:59:59Z`);
  if (Number.isFinite(expiryDate.getTime()) && now > expiryDate) {
    return { valid: false, error: `Promo code ${promo.code} has expired.` };
  }

  if (promo.minSubtotal > 0 && subtotal < promo.minSubtotal) {
    return {
      valid: false,
      error: `Minimum subtotal for ${promo.code} is ${formatINR(promo.minSubtotal)}.`,
    };
  }

  if (promo.minPieces > 0 && totalPieces < promo.minPieces) {
    return {
      valid: false,
      error: `Minimum quantity for ${promo.code} is ${promo.minPieces} pieces.`,
    };
  }

  return {
    valid: true,
    promo,
    discountPct: promo.type === 'percentage' ? promo.value : 0,
    freeFreight: promo.type === 'free_freight',
  };
}

/**
 * Authoritative order economics calculator.
 * Always computes prices from verified product records, evaluates GST per piece on
 * post-discount taxable value, and splits CGST/SGST (intra-state) vs IGST (inter-state).
 */
export function calculateOrderQuote(
  validatedLines,
  {
    purchaseMode = 'wholesale',
    priceTier = 'standard',
    promoCode = '',
    sellerStateCode = process.env.NEXT_PUBLIC_BUSINESS_STATE_CODE || '24',
    buyerStateCode = '',
    now = new Date(),
  } = {}
) {
  const tierInfo =
    purchaseMode === 'wholesale'
      ? PRICE_TIERS[priceTier] || PRICE_TIERS.standard
      : { discountPct: 0, freeFreight: true };

  const totalPieces = validatedLines.reduce((sum, l) => sum + l.quantity, 0);
  const rawSubtotal = validatedLines.reduce(
    (sum, l) => sum + getUnitPrice(l.product, purchaseMode) * l.quantity,
    0
  );

  const promoResult =
    purchaseMode === 'wholesale' && promoCode
      ? evaluatePromotion({ code: promoCode, subtotal: rawSubtotal, totalPieces, now })
      : { valid: false, discountPct: 0, freeFreight: false };

  const volumeRebatePct = purchaseMode === 'wholesale' && totalPieces >= 100 ? 3 : 0;
  const combinedPct = Math.min(
    30,
    (tierInfo.discountPct || 0) + (promoResult.valid ? promoResult.discountPct : 0) + volumeRebatePct
  );

  let subtotal = 0;
  let discountTotal = 0;
  let taxableTotal = 0;
  let gstTotal = 0;

  const items = validatedLines.map((line) => {
    const baseUnit = getUnitPrice(line.product, purchaseMode);
    const discountedUnit = Math.round(baseUnit * (1 - combinedPct / 100) * 100) / 100;
    const lineSubtotal = Math.round(baseUnit * line.quantity * 100) / 100;
    const lineTaxable = Math.round(discountedUnit * line.quantity * 100) / 100;
    const lineDiscount = Math.round((lineSubtotal - lineTaxable) * 100) / 100;

    const gstRate = getApparelGstRate({
      unitTaxableValue: discountedUnit,
      isUnstitched: Boolean(line.product.is_unstitched),
    });
    const gstAmount = Math.round(lineTaxable * (gstRate / 100) * 100) / 100;
    const lineTotal = Math.round((lineTaxable + gstAmount) * 100) / 100;

    subtotal += lineSubtotal;
    discountTotal += lineDiscount;
    taxableTotal += lineTaxable;
    gstTotal += gstAmount;

    return {
      product_id: line.product.id,
      sku: line.product.sku,
      title: line.product.title,
      hsn_code: line.product.hsn_code || '6204',
      color: line.color || 'Standard',
      size: line.size || 'Free Size',
      quantity: line.quantity,
      unit_price: baseUnit,
      discount_amount: lineDiscount,
      taxable_amount: lineTaxable,
      gst_rate: gstRate,
      gst_amount: gstAmount,
      line_total: lineTotal,
    };
  });

  const roundedSubtotal = Math.round(subtotal * 100) / 100;
  const roundedDiscount = Math.round(discountTotal * 100) / 100;
  const roundedTaxable = Math.round(taxableTotal * 100) / 100;
  const roundedGst = Math.round(gstTotal * 100) / 100;

  const isIntraState =
    !buyerStateCode || String(buyerStateCode).trim() === String(sellerStateCode).trim();
  const cgstTotal = isIntraState ? Math.round((roundedGst / 2) * 100) / 100 : 0;
  const sgstTotal = isIntraState ? Math.round((roundedGst - cgstTotal) * 100) / 100 : 0;
  const igstTotal = isIntraState ? 0 : roundedGst;

  const freeFreight =
    purchaseMode === 'retail' ||
    totalPieces >= 50 ||
    Boolean(tierInfo.freeFreight) ||
    Boolean(promoResult.valid && promoResult.freeFreight);
  const freightTotal = freeFreight || totalPieces === 0 ? 0 : Math.max(300, totalPieces * 8);
  const grandTotal = Math.round((roundedTaxable + roundedGst + freightTotal) * 100) / 100;

  let volumeTier = {
    level: 1,
    title: 'Tier 1: Standard Wholesale Rates',
    note: totalPieces < 50 ? `Add ${50 - totalPieces} more pieces for free pan-India freight.` : '',
  };
  if (purchaseMode === 'wholesale') {
    if (totalPieces >= 100) {
      volumeTier = {
        level: 3,
        title: 'Tier 3: Free Freight + 3% Volume Rebate',
        note: 'Maximum wholesale tier unlocked.',
      };
    } else if (totalPieces >= 50) {
      volumeTier = {
        level: 2,
        title: 'Tier 2: Free Pan-India Freight',
        note: `Add ${100 - totalPieces} more pieces for an extra 3% volume rebate.`,
      };
    }
  }

  return {
    items,
    totalLots: items.length,
    totalPieces,
    subtotal: roundedSubtotal,
    discountTotal: roundedDiscount,
    discountPct: combinedPct,
    promoApplied: promoResult.valid ? promoResult.promo.code : null,
    promoError: promoCode && !promoResult.valid ? promoResult.error : null,
    taxableTotal: roundedTaxable,
    gstTotal: roundedGst,
    cgstTotal,
    sgstTotal,
    igstTotal,
    isIntraState,
    freightTotal,
    freeFreight,
    volumeTier,
    grandTotal,
  };
}

/** Natural language search query parser shared between Search Bar & Chatbot. */
export function parseSearchQuery(rawQuery) {
  const query = String(rawQuery || '').toLowerCase().trim();
  let maxPrice = Infinity;
  const priceMatch = query.match(
    /(?:under|below|<|less than|max|andar|tak)\s*(?:rs\.?|inr|₹)?\s*(\d+)/i
  );
  if (priceMatch) {
    maxPrice = parseInt(priceMatch[1], 10);
  }

  const cleanText = query
    .replace(/(?:under|below|<|less than|max|andar|tak)\s*(?:rs\.?|inr|₹)?\s*\d+/gi, ' ')
    .trim();

  const STOP_WORDS = new Set([
    'a', 'an', 'the', 'is', 'are', 'in', 'on', 'for', 'of', 'to', 'me', 'my',
    'show', 'give', 'find', 'want', 'need', 'can', 'i', 'you', 'please', 'pls',
    'hai', 'kya', 'mujhe', 'batao', 'bhejo', 'chahiye', 'dikhao', 'designs',
    'design', 'pieces', 'piece', 'rs', 'inr', 'with', 'and', 'or', 'do', 'what',
  ]);

  const keywords = cleanText
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9-]/g, ''))
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));

  let category = null;
  if (/ethnic|kurti|anarkali|sharara|saree|bandhani|chanderi|suit/.test(query)) {
    category = 'Ethnic Wear';
  } else if (/bridal|wedding|velvet|lehenga|choli/.test(query)) {
    category = 'Bridal';
  } else if (/western|cargo|blazer|tshirt|tee|skirt|midi|co-?ord/.test(query)) {
    category = 'Western Wear';
  } else if (/party|frock|girl|kid|gown/.test(query)) {
    category = 'Girls Partywear';
  } else if (/lounge|kaftan|nightsuit/.test(query)) {
    category = 'Loungewear';
  }

  return { raw: query, maxPrice, keywords, category };
}

/** CSV cell escaping with formula-injection protection (Excel/Sheets safe). */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(headers, rows) {
  const headerLine = headers.map((h) => escapeCsvCell(h.label)).join(',');
  const dataLines = rows.map((row) =>
    headers.map((h) => escapeCsvCell(typeof h.get === 'function' ? h.get(row) : row[h.key])).join(',')
  );
  return [headerLine, ...dataLines].join('\r\n');
}
