/**
 * Strict input validation, sanitization, and magic-byte image inspection.
 * Zero external dependencies — safe in Next.js server routes & node --test.
 */
import { normalizeIndianPhone } from './commerce.mjs';

const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,100}$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PINCODE_RE = /^[1-9][0-9]{5}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const HSN_RE = /^[0-9]{4,8}$/;

export function sanitizeSlug(input) {
  const slug = String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  return SAFE_SLUG_RE.test(slug) ? slug : null;
}

export function isValidId(id) {
  return typeof id === 'string' && SAFE_SLUG_RE.test(id);
}

export function sanitizeImageUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.toString();
    return null;
  } catch {
    return null;
  }
}

export function validateGstin(gstin) {
  const clean = String(gstin || '').trim().toUpperCase();
  if (!clean) return { ok: true, value: '' };
  if (!GSTIN_RE.test(clean)) {
    return { ok: false, error: 'GSTIN must be a valid 15-character Indian GST number.' };
  }
  return { ok: true, value: clean };
}

export function validateEmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return { ok: true, value: '' };
  if (!EMAIL_RE.test(clean) || clean.length > 160) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  return { ok: true, value: clean };
}

export function validatePhone(rawPhone) {
  const normalized = normalizeIndianPhone(rawPhone);
  if (!/^[0-9]{10,15}$/.test(normalized)) {
    return { ok: false, error: 'Please enter a valid 10-digit WhatsApp mobile number.' };
  }
  return { ok: true, value: normalized };
}

export function validatePincode(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return { ok: true, value: '' };
  if (!PINCODE_RE.test(clean)) {
    return { ok: false, error: 'PIN code must be a 6-digit Indian postal code.' };
  }
  return { ok: true, value: clean };
}

export function validateProductInput(body, { requireId = false } = {}) {
  const title = String(body?.title || '').trim();
  const sku = String(body?.sku || '').trim().toUpperCase();
  const slug = sanitizeSlug(
    requireId ? body?.id || body?.slug : body?.slug || `${title}-${sku}`
  );

  if (!slug) return { ok: false, error: 'Invalid product ID or slug.' };
  if (title.length < 2 || title.length > 160) {
    return { ok: false, error: 'Product title must be between 2 and 160 characters.' };
  }
  if (sku.length < 2 || sku.length > 64) {
    return { ok: false, error: 'SKU must be between 2 and 64 characters.' };
  }

  const retailPrice = Number(body?.retail_price);
  const wholesalePrice = Number(body?.wholesale_price);
  const moq = Number(body?.moq ?? 1);
  const stock = Number(body?.stock ?? 0);

  if (!Number.isFinite(retailPrice) || retailPrice < 0) {
    return { ok: false, error: 'Retail price must be a non-negative number.' };
  }
  if (!Number.isFinite(wholesalePrice) || wholesalePrice < 0) {
    return { ok: false, error: 'Wholesale price must be a non-negative number.' };
  }
  if (!Number.isInteger(moq) || moq < 1) {
    return { ok: false, error: 'MOQ must be a whole number >= 1.' };
  }
  if (!Number.isInteger(stock) || stock < 0) {
    return { ok: false, error: 'Stock must be a whole number >= 0.' };
  }

  const image = sanitizeImageUrl(body?.image);
  if (!image) {
    return { ok: false, error: 'Primary image must be an https:// URL or relative /path.' };
  }

  const rawAiImage = body?.ai_model_image ? String(body.ai_model_image).trim() : '';
  const aiModelImage = rawAiImage ? sanitizeImageUrl(rawAiImage) : null;
  if (rawAiImage && !aiModelImage) {
    return { ok: false, error: 'Alternate model image must be an https:// URL or relative /path.' };
  }

  const hsnRaw = String(body?.hsn_code || '6204').trim();
  const hsnCode = HSN_RE.test(hsnRaw) ? hsnRaw : '6204';

  const sizes = Array.isArray(body?.sizes)
    ? [...new Set(body.sizes.map((s) => String(s).trim()).filter(Boolean))].slice(0, 12)
    : ['Free Size'];

  const colorVariants = Array.isArray(body?.color_variants)
    ? body.color_variants
        .map((c) => {
          const name = String(c?.color_name || '').trim().slice(0, 50);
          const hex = HEX_COLOR_RE.test(String(c?.hex_code || '')) ? String(c.hex_code) : '#111111';
          const img = c?.image ? sanitizeImageUrl(c.image) : null;
          return name ? { color_name: name, hex_code: hex, ...(img ? { image: img } : {}) } : null;
        })
        .filter(Boolean)
        .slice(0, 20)
    : [];

  return {
    ok: true,
    data: {
      id: slug,
      slug,
      title,
      sku,
      hsn_code: hsnCode,
      category: String(body?.category || 'Ethnic Wear').trim().slice(0, 60),
      fabric: String(body?.fabric || 'Pure Cotton').trim().slice(0, 80),
      is_unstitched: Boolean(body?.is_unstitched),
      retail_price: Math.round(retailPrice * 100) / 100,
      wholesale_price: Math.round(wholesalePrice * 100) / 100,
      moq,
      stock,
      sizes: sizes.length ? sizes : ['Free Size'],
      image,
      ai_model_image: aiModelImage,
      description: String(body?.description || '').trim().slice(0, 2000),
      color_variants: colorVariants,
      is_active: body?.is_active !== false,
      is_featured: Boolean(body?.is_featured),
    },
  };
}

export function validateCustomerInput(body) {
  const name = String(body?.name || body?.buyerName || '').trim();
  if (name.length < 2 || name.length > 120) {
    return { ok: false, error: 'Full name must be between 2 and 120 characters.' };
  }

  const phoneCheck = validatePhone(body?.phone);
  if (!phoneCheck.ok) return phoneCheck;

  const emailCheck = validateEmail(body?.email);
  if (!emailCheck.ok) return emailCheck;

  const gstinCheck = validateGstin(body?.gstin);
  if (!gstinCheck.ok) return gstinCheck;

  const pinCheck = validatePincode(body?.pincode);
  if (!pinCheck.ok) return pinCheck;

  const accountType = body?.account_type === 'wholesale' ? 'wholesale' : 'retail';

  return {
    ok: true,
    data: {
      name,
      business_name: String(body?.business_name || body?.shop || body?.shopName || '').trim().slice(0, 140),
      phone: phoneCheck.value,
      email: emailCheck.value,
      city: String(body?.city || '').trim().slice(0, 80),
      state: String(body?.state || '').trim().slice(0, 80),
      pincode: pinCheck.value,
      gstin: gstinCheck.value,
      account_type: accountType,
    },
  };
}

/** Magic-byte verification blocks disguised HTML/SVG/JS XSS uploads. */
export function detectSafeImageFormat(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

export function extractStateCodeFromGstin(gstin) {
  const clean = String(gstin || '').trim();
  return /^[0-9]{2}/.test(clean) ? clean.slice(0, 2) : '';
}
