-- ==============================================================================
-- Kamakhya Trading Co (KTC) — Production PostgreSQL / Supabase Schema
-- Run once in the Supabase SQL Editor (or against Neon Postgres).
-- Safe to re-run (idempotent).
-- ==============================================================================

-- 1. Products Catalog
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-z0-9][a-z0-9-]{0,100}$'),
  slug TEXT UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9][a-z0-9-]{0,100}$'),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 2 AND 160),
  sku TEXT UNIQUE NOT NULL CHECK (char_length(sku) BETWEEN 2 AND 64),
  hsn_code TEXT NOT NULL DEFAULT '6204' CHECK (hsn_code ~ '^[0-9]{4,8}$'),
  category TEXT NOT NULL DEFAULT 'Ethnic Wear',
  fabric TEXT NOT NULL DEFAULT 'Pure Cotton',
  is_unstitched BOOLEAN NOT NULL DEFAULT FALSE,
  retail_price NUMERIC(10, 2) NOT NULL CHECK (retail_price >= 0),
  wholesale_price NUMERIC(10, 2) NOT NULL CHECK (wholesale_price >= 0),
  moq INTEGER NOT NULL DEFAULT 1 CHECK (moq >= 1),
  sizes JSONB NOT NULL DEFAULT '["Free Size"]'::jsonb,
  image TEXT NOT NULL,
  ai_model_image TEXT,
  description TEXT NOT NULL DEFAULT '',
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  reserved_stock INTEGER NOT NULL DEFAULT 0 CHECK (reserved_stock >= 0 AND reserved_stock <= stock),
  color_variants JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_active_cat ON products(is_active, category);
CREATE INDEX IF NOT EXISTS idx_products_featured ON products(is_featured) WHERE is_active = TRUE;

-- 2. Customers & Verified Boutique Directory
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  business_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL CHECK (phone ~ '^[0-9]{10,15}$'),
  email TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '',
  pincode TEXT NOT NULL DEFAULT '',
  gstin TEXT NOT NULL DEFAULT '',
  account_type TEXT NOT NULL DEFAULT 'retail' CHECK (account_type IN ('retail', 'wholesale')),
  price_tier TEXT NOT NULL DEFAULT 'standard' CHECK (price_tier IN ('standard', 'gold', 'diamond')),
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_phone_type ON customers(phone, account_type);

-- 3. Persistent Orders / Wholesale Purchase Orders
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  display_id TEXT UNIQUE NOT NULL,
  tracking_token TEXT UNIQUE NOT NULL,
  customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  purchase_mode TEXT NOT NULL CHECK (purchase_mode IN ('retail', 'wholesale')),
  status TEXT NOT NULL DEFAULT 'pending_confirmation'
    CHECK (status IN ('draft', 'pending_confirmation', 'pending_payment', 'processing', 'fulfilled', 'shipped', 'delivered', 'cancelled')),
  payment_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'authorized', 'paid', 'terms_30d', 'refunded')),
  customer_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
  discount_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
  taxable_total NUMERIC(12, 2) NOT NULL CHECK (taxable_total >= 0),
  gst_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (gst_total >= 0),
  cgst_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (cgst_total >= 0),
  sgst_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (sgst_total >= 0),
  igst_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (igst_total >= 0),
  freight_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (freight_total >= 0),
  grand_total NUMERIC(12, 2) NOT NULL CHECK (grand_total >= 0),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  sku TEXT NOT NULL,
  title TEXT NOT NULL,
  hsn_code TEXT NOT NULL DEFAULT '6204',
  color TEXT NOT NULL DEFAULT 'Standard',
  size TEXT NOT NULL DEFAULT 'Free Size',
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  taxable_amount NUMERIC(12, 2) NOT NULL CHECK (taxable_amount >= 0),
  gst_rate NUMERIC(5, 2) NOT NULL CHECK (gst_rate IN (0, 5, 12, 18)),
  gst_amount NUMERIC(12, 2) NOT NULL CHECK (gst_amount >= 0),
  line_total NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

-- 4. Inquiries & Restock Requests
CREATE TABLE IF NOT EXISTS inquiries (
  id TEXT PRIMARY KEY,
  inquiry_type TEXT NOT NULL DEFAULT 'quote' CHECK (inquiry_type IN ('quote', 'restock', 'contact')),
  customer_name TEXT NOT NULL DEFAULT 'Guest',
  business_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  gstin TEXT NOT NULL DEFAULT '',
  purchase_mode TEXT NOT NULL DEFAULT 'wholesale' CHECK (purchase_mode IN ('retail', 'wholesale')),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'contacted', 'converted', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inquiries_created_at ON inquiries(created_at DESC);

-- 5. Admin Audit Log
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_created_at ON admin_audit_logs(created_at DESC);

-- 6. Server-side Auth & Public API Rate Limits
CREATE TABLE IF NOT EXISTS auth_rate_limits (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_until TIMESTAMPTZ
);

-- Atomic rate-limit consumer (avoids read-then-upsert races under concurrency).
CREATE OR REPLACE FUNCTION consume_rate_limit(
  p_key TEXT,
  p_max_attempts INTEGER,
  p_window_minutes INTEGER,
  p_lock_minutes INTEGER
)
RETURNS TABLE(allowed BOOLEAN, remaining INTEGER, locked_until TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_row auth_rate_limits%ROWTYPE;
BEGIN
  INSERT INTO auth_rate_limits (key, attempts, window_start, locked_until)
  VALUES (p_key, 1, v_now, NULL)
  ON CONFLICT (key) DO UPDATE SET
    attempts = CASE
      WHEN auth_rate_limits.locked_until IS NOT NULL AND auth_rate_limits.locked_until > v_now
        THEN auth_rate_limits.attempts + 1
      WHEN (auth_rate_limits.locked_until IS NOT NULL AND auth_rate_limits.locked_until <= v_now)
        OR auth_rate_limits.window_start <= v_now - make_interval(mins => p_window_minutes)
        THEN 1
      ELSE auth_rate_limits.attempts + 1
    END,
    window_start = CASE
      WHEN auth_rate_limits.locked_until IS NOT NULL AND auth_rate_limits.locked_until > v_now
        THEN auth_rate_limits.window_start
      WHEN (auth_rate_limits.locked_until IS NOT NULL AND auth_rate_limits.locked_until <= v_now)
        OR auth_rate_limits.window_start <= v_now - make_interval(mins => p_window_minutes)
        THEN v_now
      ELSE auth_rate_limits.window_start
    END,
    locked_until = CASE
      WHEN auth_rate_limits.locked_until IS NOT NULL AND auth_rate_limits.locked_until > v_now
        THEN auth_rate_limits.locked_until
      WHEN (
        CASE
          WHEN (auth_rate_limits.locked_until IS NOT NULL AND auth_rate_limits.locked_until <= v_now)
            OR auth_rate_limits.window_start <= v_now - make_interval(mins => p_window_minutes)
            THEN 1
          ELSE auth_rate_limits.attempts + 1
        END
      ) > p_max_attempts
        THEN v_now + make_interval(mins => p_lock_minutes)
      ELSE NULL
    END
  RETURNING * INTO v_row;

  RETURN QUERY SELECT
    (v_row.locked_until IS NULL OR v_row.locked_until <= v_now),
    GREATEST(0, p_max_attempts - v_row.attempts),
    v_row.locked_until;
END;
$$;

REVOKE ALL ON FUNCTION consume_rate_limit(TEXT, INTEGER, INTEGER, INTEGER) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION consume_rate_limit(TEXT, INTEGER, INTEGER, INTEGER) FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON FUNCTION consume_rate_limit(TEXT, INTEGER, INTEGER, INTEGER) FROM authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION consume_rate_limit(TEXT, INTEGER, INTEGER, INTEGER) TO service_role;
  END IF;
END;
$$;

-- 7. Automatic updated_at Trigger
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_updated_at ON products;
CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_customers_updated_at ON customers;
CREATE TRIGGER trg_customers_updated_at BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON orders;
CREATE TRIGGER trg_orders_updated_at BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 8. Strict Row Level Security (Deny-by-Default)
-- All writes & PII reads go through server-side Next.js API routes using
-- SUPABASE_SERVICE_ROLE_KEY after strict authentication & validation.
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_rate_limits ENABLE ROW LEVEL SECURITY;

-- Remove any legacy permissive policies
DROP POLICY IF EXISTS "Public read products" ON products;
DROP POLICY IF EXISTS "Full access products" ON products;
DROP POLICY IF EXISTS "Public insert inquiries" ON inquiries;
DROP POLICY IF EXISTS "Full access inquiries" ON inquiries;
DROP POLICY IF EXISTS "Public read customers" ON customers;
DROP POLICY IF EXISTS "Full access customers" ON customers;
DROP POLICY IF EXISTS "Public read active products" ON products;

-- Only active products are publicly readable via anon key
CREATE POLICY "Public read active products"
  ON products FOR SELECT
  USING (is_active = TRUE);

-- 9. Initial Demo Product (will NOT overwrite admin edits on re-run)
INSERT INTO products (
  id, slug, title, sku, hsn_code, category, fabric, is_unstitched,
  retail_price, wholesale_price, moq, sizes, image, ai_model_image,
  description, stock, is_featured, color_variants
) VALUES (
  'banarasi-silk-saree',
  'banarasi-silk-saree',
  'Heritage Katan Banarasi Silk Saree',
  'KTC-ET-002',
  '5007',
  'Ethnic Wear',
  'Katan Silk Blend',
  TRUE,
  2899,
  1450,
  20,
  '["Free Size"]'::jsonb,
  'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&q=80&w=900',
  'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&q=80&w=900',
  'Classic Varanasi woven katan silk saree embellished with antique gold zari kadwa motifs and contrast rich pallu. Includes 0.8m unstitched blouse piece.',
  120,
  TRUE,
  '[
    {"color_name": "Vermillion Red", "hex_code": "#C21807"},
    {"color_name": "Peacock Teal", "hex_code": "#005F73"},
    {"color_name": "Wine Maroon", "hex_code": "#581845"},
    {"color_name": "Rani Pink", "hex_code": "#E91E63"}
  ]'::jsonb
) ON CONFLICT (id) DO NOTHING;
