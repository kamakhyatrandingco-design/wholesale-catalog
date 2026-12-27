import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import nextConfig from '../next.config.mjs';
import {
  calculateOrderQuote,
  categoryFromSlug,
  evaluatePromotion,
  getApparelGstRate,
  slugifyCategory,
  toCsv,
} from '../app/lib/commerce.mjs';
import {
  detectSafeImageFormat,
  extractStateCodeFromGstin,
  sanitizeImageUrl,
  validatePincode,
  validateProductInput,
} from '../app/lib/validation.mjs';
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from '../app/lib/authCore.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(js|jsx|mjs|ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

test('authCore generates unique salts and rejects tampered/non-admin tokens', () => {
  const h1 = hashPassword('same-password');
  const h2 = hashPassword('same-password');
  assert.notEqual(h1, h2);
  assert.equal(verifyPassword('same-password', h1), true);
  assert.equal(verifyPassword('same-password', h2), true);
  assert.equal(verifyPassword('', h1), false);
  assert.equal(verifyPassword('x', 'malformed'), false);

  const secret = 's'.repeat(40);
  const viewerToken = createSessionToken({ role: 'viewer', secret, now: 1000 });
  assert.equal(verifySessionToken(viewerToken, { secret, now: 2000 }), null);
  assert.equal(verifySessionToken('', { secret, now: 2000 }), null);
  assert.equal(verifySessionToken('onlyonepart', { secret, now: 2000 }), null);

  const valid = createSessionToken({ role: 'admin', secret, now: 1000 });
  const [, sig] = valid.split('.');
  const forgedPayload = Buffer.from(
    JSON.stringify({ role: 'admin', iat: 1000, exp: 9999999999999, jti: '00' }),
    'utf8'
  ).toString('base64url');
  assert.equal(verifySessionToken(`${forgedPayload}.${sig}`, { secret, now: 2000 }), null);
});

test('GST intra-state split, boundary prices, discount cap, and freight tiers', () => {
  assert.equal(getApparelGstRate({ unitTaxableValue: 2500, isUnstitched: false }), 5);
  assert.equal(getApparelGstRate({ unitTaxableValue: 2500.01, isUnstitched: false }), 18);
  assert.equal(getApparelGstRate({ unitTaxableValue: 9999, isUnstitched: true }), 5);

  const makeLine = (unitPrice, qty) => [
    {
      product: {
        id: 'kurti-1',
        sku: 'K-1',
        title: 'Cotton Kurti',
        hsn_code: '6204',
        is_unstitched: false,
        wholesale_price: unitPrice,
        retail_price: unitPrice * 1.5,
      },
      quantity: qty,
    },
  ];

  // 49 pcs => freight charged; 50 pcs => free freight
  const q49 = calculateOrderQuote(makeLine(500, 49), { purchaseMode: 'wholesale' });
  const q50 = calculateOrderQuote(makeLine(500, 50), { purchaseMode: 'wholesale' });
  assert.equal(q49.freeFreight, false);
  assert.equal(q49.freightTotal, 392);
  assert.equal(q50.freeFreight, true);
  assert.equal(q50.freightTotal, 0);

  // CGST + SGST always sum exactly to gstTotal (odd paisa check)
  const oddQuote = calculateOrderQuote(makeLine(333, 3), {
    purchaseMode: 'wholesale',
    sellerStateCode: '24',
    buyerStateCode: '24',
  });
  assert.equal(oddQuote.isIntraState, true);
  assert.equal(Math.round((oddQuote.cgstTotal + oddQuote.sgstTotal) * 100) / 100, oddQuote.gstTotal);

  // Stacking diamond tier (15%) + FESTIVE10 (10%) + volume >=100 (3%) => 28% (<= 30% cap)
  const q100 = calculateOrderQuote(makeLine(1000, 100), {
    purchaseMode: 'wholesale',
    priceTier: 'diamond',
    promoCode: 'FESTIVE10',
    now: new Date('2026-12-01T00:00:00Z'),
  });
  assert.equal(q100.discountPct, 28);
  assert.equal(q100.freeFreight, true);

  const freeship = evaluatePromotion({
    code: 'FREESHIP',
    subtotal: 20000,
    totalPieces: 100,
    now: new Date('2026-12-01T00:00:00Z'),
  });
  assert.equal(freeship.valid, true);
  assert.equal(freeship.freeFreight, true);
});

test('category slugs, CSV formula guard, and validation edge cases', () => {
  assert.equal(slugifyCategory('Girls Partywear'), 'girls-partywear');
  assert.equal(categoryFromSlug('girls-partywear'), 'Girls Partywear');
  assert.equal(categoryFromSlug('non-existent'), null);

  const csv = toCsv(
    [
      { key: 'a', label: 'A' },
      { key: 'b', label: 'B' },
    ],
    [{ a: '@SUM(1,1)', b: 'hello, "world"' }]
  );
  assert.equal(csv, 'A,B\r\n"\'@SUM(1,1)","hello, ""world"""');

  assert.equal(sanitizeImageUrl('//evil.example/x.png'), null);
  assert.equal(sanitizeImageUrl('/images/sample.jpg'), '/images/sample.jpg');
  assert.equal(validatePincode('395002').ok, true);
  assert.equal(validatePincode('012345').ok, false);
  assert.equal(extractStateCodeFromGstin('24AABCK1234F1Z5'), '24');
  assert.equal(extractStateCodeFromGstin(''), '');

  // Magic bytes: JPEG, WebP, and short buffer
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const webp = Buffer.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  assert.deepEqual(detectSafeImageFormat(jpg), { ext: 'jpg', mime: 'image/jpeg' });
  assert.deepEqual(detectSafeImageFormat(webp), { ext: 'webp', mime: 'image/webp' });
  assert.equal(detectSafeImageFormat(Buffer.from([0xff, 0xd8])), null);

  const product = validateProductInput({
    title: 'Anarkali Set',
    sku: 'ktc-an-01',
    hsn_code: 'bad-hsn',
    wholesale_price: 900,
    retail_price: 1500,
    moq: 10,
    stock: 25,
    sizes: ['M', 'M', 'L'],
    image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c',
    color_variants: [{ color_name: 'Ivory', hex_code: 'not-hex' }],
  });
  assert.equal(product.ok, true);
  assert.equal(product.data.sku, 'KTC-AN-01');
  assert.equal(product.data.hsn_code, '6204');
  assert.deepEqual(product.data.sizes, ['M', 'L']);
  assert.equal(product.data.color_variants[0].hex_code, '#111111');
});

test('next.config.mjs enforces security and noindex headers on all platforms', async () => {
  assert.equal(nextConfig.poweredByHeader, false);
  const rules = await nextConfig.headers();
  const findRule = (source) => rules.find((r) => r.source === source);

  const globalRule = findRule('/(.*)');
  assert.ok(globalRule);
  const globalKeys = new Set(globalRule.headers.map((h) => h.key));
  for (const key of [
    'X-Frame-Options',
    'X-Content-Type-Options',
    'Referrer-Policy',
    'Permissions-Policy',
    'Strict-Transport-Security',
  ]) {
    assert.ok(globalKeys.has(key), `Missing header ${key}`);
  }

  for (const priv of ['/admin', '/admin/:path*', '/api/admin/:path*', '/order/:path*']) {
    const r = findRule(priv);
    assert.ok(r, `Missing header rule for ${priv}`);
    assert.ok(r.headers.some((h) => h.key === 'X-Robots-Tag' && h.value.includes('noindex')));
    assert.ok(r.headers.some((h) => h.key === 'Cache-Control' && h.value.includes('no-store')));
  }
});

test('database-schema.sql enforces deny-by-default RLS and locked-down rate-limit RPC', () => {
  const sql = fs.readFileSync(path.join(ROOT, 'database-schema.sql'), 'utf8');
  const tables = [...sql.matchAll(/CREATE TABLE IF NOT EXISTS\s+([a-z_]+)/gi)].map((m) => m[1]);
  assert.ok(tables.length >= 7);

  for (const table of tables) {
    assert.match(
      sql,
      new RegExp(`ALTER TABLE\\s+${table}\\s+ENABLE ROW LEVEL SECURITY;`, 'i'),
      `Missing RLS on ${table}`
    );
  }
  assert.equal(/CREATE POLICY[\s\S]*?USING\s*\(\s*true\s*\)/i.test(sql), false);
  assert.match(sql, /CREATE OR REPLACE FUNCTION consume_rate_limit/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION consume_rate_limit[\s\S]*?FROM PUBLIC/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION consume_rate_limit[\s\S]*?FROM anon/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION consume_rate_limit[\s\S]*?TO service_role/i);
});

test('static security audit finds no legacy secrets, localStorage admin bypass, or unescaped JSON-LD', () => {
  const appFiles = walkFiles(path.join(ROOT, 'app'));
  const scriptFiles = walkFiles(path.join(ROOT, 'scripts'));
  const extraFiles = [
    path.join(ROOT, '.env.example'),
    path.join(ROOT, 'database-schema.sql'),
  ];
  // Match standalone legacy PINs (using word boundaries so public WhatsApp number 916350626582 isn't flagged)
  const forbidden = /(\b970771\b|\b63506265\b|\b635062\b|ktc-admin-key|hariomjoshi45|harijoshi215|ktc_admin_auth)/;

  for (const file of [...appFiles, ...scriptFiles, ...extraFiles]) {
    const src = fs.readFileSync(file, 'utf8');
    assert.equal(forbidden.test(src), false, `Forbidden legacy literal found in ${file}`);
    if (src.includes('dangerouslySetInnerHTML')) {
      assert.match(
        src,
        /\.replace\(\/</g,
        `dangerouslySetInnerHTML in ${file} must escape '<'`
      );
    }
  }
});
