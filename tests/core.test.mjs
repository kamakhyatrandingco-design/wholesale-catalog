import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppUrl,
  calculateOrderQuote,
  escapeCsvCell,
  evaluatePromotion,
  getApparelGstRate,
  getUnitPrice,
  normalizeIndianPhone,
  parseSearchQuery,
} from '../app/lib/commerce.mjs';
import {
  detectSafeImageFormat,
  isValidId,
  sanitizeImageUrl,
  sanitizeSlug,
  validateCustomerInput,
  validateGstin,
  validateProductInput,
} from '../app/lib/validation.mjs';
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from '../app/lib/authCore.mjs';

test('normalizeIndianPhone avoids double 91 country code prefix', () => {
  assert.equal(normalizeIndianPhone('9876543210'), '919876543210');
  assert.equal(normalizeIndianPhone('+91 98765-43210'), '919876543210');
  assert.equal(normalizeIndianPhone('09876543210'), '919876543210');
  assert.ok(buildWhatsAppUrl('+91 98765 43210', 'hi').startsWith('https://wa.me/919876543210?text=hi'));
});

test('getUnitPrice resolves retail and wholesale consistently', () => {
  assert.equal(getUnitPrice({ wholesale_price: 1000, retail_price: 1800 }, 'wholesale'), 1000);
  assert.equal(getUnitPrice({ wholesale_price: 1000, retail_price: 1800 }, 'retail'), 1800);
  assert.equal(getUnitPrice({ wholesale_price: 1000 }, 'retail'), 1400);
});

test('GST slabs follow India Sep 22, 2025 notification (5% <= 2500, 18% > 2500, unstitched 5%)', () => {
  assert.equal(getApparelGstRate({ unitTaxableValue: 2500, isUnstitched: false }), 5);
  assert.equal(getApparelGstRate({ unitTaxableValue: 2501, isUnstitched: false }), 18);
  assert.equal(getApparelGstRate({ unitTaxableValue: 5000, isUnstitched: true }), 5);
});

test('calculateOrderQuote evaluates GST on post-discount per-piece taxable value', () => {
  // ₹2,600 garment with 10% promo => ₹2,340 post-discount => drops into 5% GST slab!
  const quote = calculateOrderQuote(
    [
      {
        product: {
          id: 'kurtiset',
          sku: 'SKU-1',
          title: 'Festive Set',
          hsn_code: '6204',
          is_unstitched: false,
          wholesale_price: 2600,
          retail_price: 3999,
        },
        quantity: 20,
      },
    ],
    {
      purchaseMode: 'wholesale',
      promoCode: 'FESTIVE10',
      sellerStateCode: '24',
      buyerStateCode: '27', // inter-state => IGST
      now: new Date('2026-12-01T00:00:00Z'),
    }
  );

  assert.equal(quote.subtotal, 52000);
  assert.equal(quote.discountTotal, 5200);
  assert.equal(quote.taxableTotal, 46800);
  assert.equal(quote.items[0].gst_rate, 5);
  assert.equal(quote.igstTotal, 2340);
  assert.equal(quote.cgstTotal, 0);
  assert.equal(quote.sgstTotal, 0);
});

test('evaluatePromotion rejects expired promo codes', () => {
  const res = evaluatePromotion({
    code: 'FESTIVE10',
    subtotal: 60000,
    totalPieces: 50,
    now: new Date('2029-01-01T00:00:00Z'),
  });
  assert.equal(res.valid, false);
});

test('parseSearchQuery strips stop words and extracts budget', () => {
  const parsed = parseSearchQuery('Show me silk saree under 2000');
  assert.equal(parsed.maxPrice, 2000);
  assert.equal(parsed.category, 'Ethnic Wear');
  assert.ok(parsed.keywords.includes('silk'));
  assert.ok(!parsed.keywords.includes('me'));
  assert.ok(!parsed.keywords.includes('show'));
});

test('escapeCsvCell neutralizes spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
  assert.equal(escapeCsvCell('+1234'), "'+1234");
});

test('validation rejects path traversal, javascript URLs, and disguised SVG', () => {
  assert.equal(isValidId('../../etc/passwd'), false);
  assert.equal(isValidId('banarasi-silk-saree'), true);
  assert.equal(sanitizeSlug('../Admin Product!'), 'admin-product');
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeImageUrl('http://example.com/a.jpg'), null);
  assert.equal(sanitizeImageUrl('https://images.unsplash.com/a.jpg'), 'https://images.unsplash.com/a.jpg');
  assert.equal(validateGstin('24AABCK1234F1Z5').ok, true);
  assert.equal(validateGstin('BADGST').ok, false);

  const svgBuf = Buffer.from('<svg onload=alert(1)></svg>', 'utf8');
  assert.equal(detectSafeImageFormat(svgBuf), null);
  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.deepEqual(detectSafeImageFormat(pngBuf), { ext: 'png', mime: 'image/png' });

  assert.equal(validateProductInput({ title: 'S', sku: 'A', wholesale_price: -1, retail_price: 10, image: 'https://x.com/a.jpg' }).ok, false);
  assert.equal(validateCustomerInput({ name: 'Priya', phone: '9876543210', email: 'bad' }).ok, false);
});

test('authCore scrypt password hashing and HMAC session tokens are strict', () => {
  const hash = hashPassword('super-strong-passphrase');
  assert.equal(verifyPassword('super-strong-passphrase', hash), true);
  assert.equal(verifyPassword('970771', hash), false);
  assert.equal(verifyPassword('wrong', hash), false);

  const secret = 'a'.repeat(40);
  const token = createSessionToken({ secret, now: 1000 });
  assert.ok(verifySessionToken(token, { secret, now: 2000 }));
  assert.equal(verifySessionToken(token + 'x', { secret, now: 2000 }), null);
  assert.equal(verifySessionToken(token, { secret: 'b'.repeat(40), now: 2000 }), null);
  assert.equal(verifySessionToken(token, { secret, now: 1000 + 13 * 60 * 60 * 1000 }), null);
  assert.throws(() => createSessionToken({ secret: 'too-short' }));
});
