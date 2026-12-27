# Kamakhya Trading Co (KTC) — Retail & Wholesale Apparel Platform

A hardened, single-codebase **Next.js 16 + React 19 + Tailwind CSS v4** storefront and admin platform serving both:
- **Retail Storefront (Netlify):** `https://ktcfashion.netlify.app` (`NEXT_PUBLIC_STORE_MODE=retail`)
- **B2B Wholesale Portal (Vercel):** `https://wholesale-catalog-ktc8.vercel.app` (`NEXT_PUBLIC_STORE_MODE=wholesale`)

---

## Key Capabilities

- **Dual-Channel Isolation:** Per-deployment branding, metadata, canonical URLs, OpenGraph tags, legal terms, `robots.txt`, and dynamic `sitemap.xml` driven by `NEXT_PUBLIC_STORE_MODE`.
- **SEO Product & Collection Pages:** Server-rendered `/products/[slug]` (with `Product` + `Offer` + `BreadcrumbList` JSON-LD and alternate view switcher) and `/collections/[slug]`.
- **Server-Verified Quote & GST Engine (`app/lib/commerce.mjs`):**
  - Never trusts client-supplied unit prices.
  - Implements India's **Notification No. 9/2025-Central Tax (Rate)** apparel GST slabs (effective Sep 22, 2025): `5%` for unstitched sarees/fabrics; for readymade apparel, `5%` up to ₹2,500/pc and `18%` above ₹2,500/pc, evaluated **per piece on post-discount taxable value**.
  - Splits CGST/SGST (intra-state) vs IGST (inter-state) using GSTIN state codes.
- **Shareable Proforma / Order Tracking (`/order/[token]`):** Print/Save-as-PDF ready invoice view with HSN codes and full tax breakdown.
- **Hardened Admin Console (`/admin`):**
  - Fail-closed `scrypt` password verification (`ADMIN_PASSWORD_HASH`) + HMAC-SHA256 `HttpOnly; Secure; SameSite=Lax` session cookies (`ADMIN_SESSION_SECRET`).
  - Rate-limited logins, audit logging, magic-byte validated JPEG/PNG/WebP uploads (≤ 4 MB) to Supabase Storage, real Postgres CRUD, stock ledger, order status management, customer/inquiry tracking, and formula-safe CSV exports.
- **Live Bilingual Assistant (`/api/chat`):** Grounded Gemini assistant when `GEMINI_API_KEY` is set, with deterministic stop-word-safe catalog search fallback.

---

## Local Setup

```bash
npm install
cp .env.example .env.local
```

Generate admin credentials (never commit them):

```bash
npm run hash-password -- "YourStrongPasswordHere"
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Paste the values into `.env.local` as `ADMIN_PASSWORD_HASH` and `ADMIN_SESSION_SECRET`, then run `database-schema.sql` once in your Supabase SQL Editor (or Neon Postgres).

```bash
npm run dev      # http://localhost:3000 (retail preview: /?mode=retail)
npm test         # Unit tests (Node built-in test runner)
npm run lint     # ESLint
npm run build    # Production build
```

---

## Deployment Checklist

1. **Rotate any previously exposed credentials** (`GITHUB_TOKEN`, Supabase/Postgres passwords, old admin PINs).
2. **Netlify (Retail):** Set `NEXT_PUBLIC_STORE_MODE=retail`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET`.
3. **Vercel (Wholesale):** Set `NEXT_PUBLIC_STORE_MODE=wholesale` plus the same server env vars.
4. Create a public Supabase Storage bucket named `product-images` for image uploads.
5. Run `database-schema.sql` once (idempotent, deny-by-default RLS).
6. Verify `GET /api/customers` returns `401` when logged out and `GET /api/health` returns `database.configured: true`.
