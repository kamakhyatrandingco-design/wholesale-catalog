/**
 * Unified Server-Side Database Adapter (Supabase & Neon Postgres Parity)
 *
 * SECURITY: Uses ONLY SUPABASE_SERVICE_ROLE_KEY server-side (never anon key).
 * Every caller for PII / admin mutations MUST verify requireAdmin(req) first.
 */
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { neon } from '@neondatabase/serverless';
import { isValidId } from './validation.mjs';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DATABASE_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL;

let supabaseClient = null;
if (SUPABASE_URL && SUPABASE_SERVICE_KEY) {
  try {
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } catch (err) {
    console.warn('[db] Supabase init warning:', err.message);
  }
}

let neonSql = null;
if (
  DATABASE_URL &&
  (DATABASE_URL.startsWith('postgres://') || DATABASE_URL.startsWith('postgresql://'))
) {
  try {
    neonSql = neon(DATABASE_URL);
  } catch (err) {
    console.warn('[db] Neon init warning:', err.message);
  }
}

// Local dev fallback rate-limiter (shared across bundled routes in this process when no DB is configured)
const memRateLimits = (globalThis.__ktcMemRateLimits ??= new Map());

export function isDatabaseConfigured() {
  return Boolean(supabaseClient || neonSql);
}

export function getDatabaseProvider() {
  if (supabaseClient) return 'supabase';
  if (neonSql) return 'neon';
  return 'local';
}

export function getSupabaseAdminConfig() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) return null;
  return {
    url: SUPABASE_URL.replace(/\/+$/, ''),
    serviceKey: SUPABASE_SERVICE_KEY,
    bucket: process.env.SUPABASE_STORAGE_BUCKET || 'product-images',
  };
}

function parseJsonArray(val) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function normalizeProductRow(row) {
  if (!row) return null;
  const sizes = parseJsonArray(row.sizes);
  const colorVariants = parseJsonArray(row.color_variants);
  return {
    id: String(row.id || row.slug),
    slug: String(row.slug || row.id),
    title: String(row.title || 'Untitled Apparel'),
    sku: String(row.sku || ''),
    hsn_code: String(row.hsn_code || '6204'),
    category: String(row.category || 'Ethnic Wear'),
    fabric: String(row.fabric || 'Pure Cotton'),
    is_unstitched: Boolean(row.is_unstitched),
    retail_price: Number(row.retail_price ?? 0),
    wholesale_price: Number(row.wholesale_price ?? 0),
    moq: Math.max(1, Number(row.moq ?? 1)),
    sizes: sizes.length ? sizes : ['Free Size'],
    image: String(row.image || ''),
    ai_model_image: row.ai_model_image ? String(row.ai_model_image) : null,
    description: String(row.description || ''),
    stock: Math.max(0, Number(row.stock ?? 0)),
    reserved_stock: Math.max(0, Number(row.reserved_stock ?? 0)),
    color_variants: colorVariants,
    is_active: row.is_active !== false,
    is_featured: Boolean(row.is_featured),
    created_at: row.created_at || null,
    updated_at: row.updated_at || null,
  };
}

// ---------------------------------------------------------------------------
// PRODUCTS
// ---------------------------------------------------------------------------
export async function getDbProducts({ includeInactive = false } = {}) {
  if (supabaseClient) {
    let query = supabaseClient
      .from('products')
      .select('*')
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false });
    if (!includeInactive) query = query.eq('is_active', true);

    const { data, error } = await query;
    if (error) throw new Error(`Supabase products query failed: ${error.message}`);
    return (data || []).map(normalizeProductRow);
  }

  if (neonSql) {
    const rows = includeInactive
      ? await neonSql`SELECT * FROM products ORDER BY is_featured DESC, created_at DESC;`
      : await neonSql`SELECT * FROM products WHERE is_active = TRUE ORDER BY is_featured DESC, created_at DESC;`;
    return (rows || []).map(normalizeProductRow);
  }

  return null;
}

export async function getDbProductBySlug(slug) {
  if (!isValidId(slug)) return null;

  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from('products')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();
    if (error) throw new Error(`Supabase product lookup failed: ${error.message}`);
    return data ? normalizeProductRow(data) : null;
  }

  if (neonSql) {
    const rows = await neonSql`SELECT * FROM products WHERE slug = ${slug} LIMIT 1;`;
    return rows?.[0] ? normalizeProductRow(rows[0]) : null;
  }

  return null;
}

export async function saveDbProduct(product) {
  if (!isDatabaseConfigured()) throw new Error('Database is not configured.');

  const payload = {
    id: product.id,
    slug: product.slug,
    title: product.title,
    sku: product.sku,
    hsn_code: product.hsn_code || '6204',
    category: product.category,
    fabric: product.fabric,
    is_unstitched: Boolean(product.is_unstitched),
    retail_price: Number(product.retail_price),
    wholesale_price: Number(product.wholesale_price),
    moq: Number(product.moq),
    sizes: product.sizes,
    image: product.image,
    ai_model_image: product.ai_model_image || null,
    description: product.description || '',
    stock: Number(product.stock ?? 0),
    color_variants: product.color_variants || [],
    is_active: product.is_active !== false,
    is_featured: Boolean(product.is_featured),
    updated_at: new Date().toISOString(),
  };

  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from('products')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single();
    if (error) throw new Error(`Supabase product save failed: ${error.message}`);
    return normalizeProductRow(data);
  }

  const rows = await neonSql`
    INSERT INTO products (
      id, slug, title, sku, hsn_code, category, fabric, is_unstitched,
      retail_price, wholesale_price, moq, sizes, image, ai_model_image,
      description, stock, color_variants, is_active, is_featured, updated_at
    ) VALUES (
      ${payload.id}, ${payload.slug}, ${payload.title}, ${payload.sku}, ${payload.hsn_code},
      ${payload.category}, ${payload.fabric}, ${payload.is_unstitched},
      ${payload.retail_price}, ${payload.wholesale_price}, ${payload.moq},
      ${JSON.stringify(payload.sizes)}::jsonb, ${payload.image}, ${payload.ai_model_image},
      ${payload.description}, ${payload.stock}, ${JSON.stringify(payload.color_variants)}::jsonb,
      ${payload.is_active}, ${payload.is_featured}, ${payload.updated_at}
    )
    ON CONFLICT (id) DO UPDATE SET
      slug = EXCLUDED.slug,
      title = EXCLUDED.title,
      sku = EXCLUDED.sku,
      hsn_code = EXCLUDED.hsn_code,
      category = EXCLUDED.category,
      fabric = EXCLUDED.fabric,
      is_unstitched = EXCLUDED.is_unstitched,
      retail_price = EXCLUDED.retail_price,
      wholesale_price = EXCLUDED.wholesale_price,
      moq = EXCLUDED.moq,
      sizes = EXCLUDED.sizes,
      image = EXCLUDED.image,
      ai_model_image = EXCLUDED.ai_model_image,
      description = EXCLUDED.description,
      stock = EXCLUDED.stock,
      color_variants = EXCLUDED.color_variants,
      is_active = EXCLUDED.is_active,
      is_featured = EXCLUDED.is_featured,
      updated_at = EXCLUDED.updated_at
    RETURNING *;
  `;
  return normalizeProductRow(rows[0]);
}

export async function deleteDbProduct(id) {
  if (!isValidId(id)) throw new Error('Invalid product ID.');
  if (!isDatabaseConfigured()) throw new Error('Database is not configured.');

  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from('products')
      .delete()
      .eq('id', id)
      .select('id');
    if (error) throw new Error(`Supabase delete failed: ${error.message}`);
    return (data || []).length > 0;
  }

  const rows = await neonSql`DELETE FROM products WHERE id = ${id} RETURNING id;`;
  return (rows || []).length > 0;
}

export async function adjustDbProductStock(id, delta) {
  if (!isValidId(id)) throw new Error('Invalid product ID.');
  const intDelta = Number(delta);
  if (!Number.isInteger(intDelta)) throw new Error('Stock delta must be an integer.');
  if (!isDatabaseConfigured()) throw new Error('Database is not configured.');

  if (supabaseClient) {
    const { data: current, error: readErr } = await supabaseClient
      .from('products')
      .select('id, stock, reserved_stock')
      .eq('id', id)
      .single();
    if (readErr || !current) throw new Error('Product not found.');
    const nextStock = Math.max(Number(current.reserved_stock || 0), Number(current.stock || 0) + intDelta);
    const { data, error } = await supabaseClient
      .from('products')
      .update({ stock: nextStock, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('id, stock, reserved_stock')
      .single();
    if (error) throw new Error(`Supabase stock update failed: ${error.message}`);
    return data;
  }

  const rows = await neonSql`
    UPDATE products
    SET stock = GREATEST(reserved_stock, stock + ${intDelta}), updated_at = NOW()
    WHERE id = ${id}
    RETURNING id, stock, reserved_stock;
  `;
  if (!rows?.[0]) throw new Error('Product not found.');
  return rows[0];
}

// ---------------------------------------------------------------------------
// CUSTOMERS (insert-only on public registration to prevent unauthenticated overwrites)
// ---------------------------------------------------------------------------
export async function createCustomerIfNew(customer) {
  const id = `cust_${customer.phone}_${customer.account_type}`;
  const nowIso = new Date().toISOString();
  const payload = {
    id,
    name: customer.name,
    business_name: customer.business_name || '',
    phone: customer.phone,
    email: customer.email || '',
    city: customer.city || '',
    state: customer.state || '',
    pincode: customer.pincode || '',
    gstin: customer.gstin || '',
    account_type: customer.account_type || 'retail',
    updated_at: nowIso,
  };

  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from('customers')
      .insert(payload)
      .select('id, name, business_name, phone, city, account_type')
      .single();
    if (error) {
      if (error.code === '23505' || /duplicate key/i.test(error.message || '')) {
        return { created: false, customer: null };
      }
      throw new Error(`Supabase customer save failed: ${error.message}`);
    }
    return { created: true, customer: data };
  }

  if (neonSql) {
    const rows = await neonSql`
      INSERT INTO customers (
        id, name, business_name, phone, email, city, state, pincode, gstin, account_type, updated_at
      ) VALUES (
        ${payload.id}, ${payload.name}, ${payload.business_name}, ${payload.phone},
        ${payload.email}, ${payload.city}, ${payload.state}, ${payload.pincode},
        ${payload.gstin}, ${payload.account_type}, ${payload.updated_at}
      )
      ON CONFLICT DO NOTHING
      RETURNING id, name, business_name, phone, city, account_type;
    `;
    if (!rows?.length) {
      return { created: false, customer: null };
    }
    return { created: true, customer: rows[0] };
  }

  throw new Error('Database is not configured.');
}

export async function getDbCustomers() {
  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from('customers')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Supabase customers fetch failed: ${error.message}`);
    return data || [];
  }

  if (neonSql) {
    const rows = await neonSql`SELECT * FROM customers ORDER BY created_at DESC;`;
    return rows || [];
  }

  return [];
}

// ---------------------------------------------------------------------------
// INQUIRIES & RESTOCK REQUESTS
// ---------------------------------------------------------------------------
export async function saveDbInquiry(inquiry) {
  const payload = {
    id: `inq_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    inquiry_type: inquiry.inquiry_type || 'quote',
    customer_name: inquiry.customer_name || 'Guest',
    business_name: inquiry.business_name || '',
    phone: inquiry.phone || '',
    city: inquiry.city || '',
    gstin: inquiry.gstin || '',
    purchase_mode: inquiry.purchase_mode === 'retail' ? 'retail' : 'wholesale',
    items: Array.isArray(inquiry.items) ? inquiry.items : [],
    notes: String(inquiry.notes || '').slice(0, 1000),
    status: 'pending',
    created_at: new Date().toISOString(),
  };

  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from('inquiries')
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(`Supabase inquiry save failed: ${error.message}`);
    return data;
  }

  if (neonSql) {
    const rows = await neonSql`
      INSERT INTO inquiries (
        id, inquiry_type, customer_name, business_name, phone, city, gstin,
        purchase_mode, items, notes, status, created_at
      ) VALUES (
        ${payload.id}, ${payload.inquiry_type}, ${payload.customer_name},
        ${payload.business_name}, ${payload.phone}, ${payload.city}, ${payload.gstin},
        ${payload.purchase_mode}, ${JSON.stringify(payload.items)}::jsonb,
        ${payload.notes}, ${payload.status}, ${payload.created_at}
      )
      RETURNING *;
    `;
    return rows[0];
  }

  throw new Error('Database is not configured.');
}

export async function getDbInquiries() {
  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from('inquiries')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Supabase inquiries fetch failed: ${error.message}`);
    return data || [];
  }

  if (neonSql) {
    const rows = await neonSql`SELECT * FROM inquiries ORDER BY created_at DESC;`;
    return rows || [];
  }

  return [];
}

export async function updateDbInquiryStatus(id, status) {
  const allowed = new Set(['pending', 'contacted', 'converted', 'closed']);
  if (!allowed.has(status)) throw new Error('Invalid inquiry status.');
  if (!isDatabaseConfigured()) throw new Error('Database is not configured.');

  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from('inquiries')
      .update({ status })
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(`Supabase inquiry update failed: ${error.message}`);
    return data;
  }

  const rows = await neonSql`UPDATE inquiries SET status = ${status} WHERE id = ${id} RETURNING *;`;
  if (!rows?.[0]) throw new Error('Inquiry not found.');
  return rows[0];
}

// ---------------------------------------------------------------------------
// ORDERS & ORDER ITEMS (Real server-persisted POs & proforma invoices)
// ---------------------------------------------------------------------------
export async function createDbOrder({ purchaseMode, customerSnapshot, quote, notes = '' }) {
  if (!isDatabaseConfigured()) throw new Error('Database is not configured.');

  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  const shortNum = `${Date.now().toString().slice(-5)}${rand.slice(0, 2)}`;
  const id = `ord_${crypto.randomBytes(8).toString('hex')}`;
  const displayId = purchaseMode === 'retail' ? `KTC-R-${shortNum}` : `KTC-PO-${shortNum}`;
  const trackingToken = crypto.randomBytes(16).toString('hex');
  const nowIso = new Date().toISOString();

  const orderRow = {
    id,
    display_id: displayId,
    tracking_token: trackingToken,
    customer_id: null,
    purchase_mode: purchaseMode === 'retail' ? 'retail' : 'wholesale',
    status: 'pending_confirmation',
    payment_status: 'pending',
    customer_snapshot: customerSnapshot || {},
    subtotal: quote.subtotal,
    discount_total: quote.discountTotal,
    taxable_total: quote.taxableTotal,
    gst_total: quote.gstTotal,
    cgst_total: quote.cgstTotal,
    sgst_total: quote.sgstTotal,
    igst_total: quote.igstTotal,
    freight_total: quote.freightTotal,
    grand_total: quote.grandTotal,
    notes: String(notes || '').slice(0, 1000),
    created_at: nowIso,
    updated_at: nowIso,
  };

  const itemRows = quote.items.map((it, idx) => ({
    id: `${id}_it_${idx + 1}`,
    order_id: id,
    product_id: isValidId(it.product_id) ? it.product_id : null,
    sku: it.sku,
    title: it.title,
    hsn_code: it.hsn_code || '6204',
    color: it.color || 'Standard',
    size: it.size || 'Free Size',
    quantity: it.quantity,
    unit_price: it.unit_price,
    discount_amount: it.discount_amount,
    taxable_amount: it.taxable_amount,
    gst_rate: it.gst_rate,
    gst_amount: it.gst_amount,
    line_total: it.line_total,
  }));

  if (supabaseClient) {
    const { data: savedOrder, error: orderErr } = await supabaseClient
      .from('orders')
      .insert(orderRow)
      .select()
      .single();
    if (orderErr) throw new Error(`Supabase order insert failed: ${orderErr.message}`);

    if (itemRows.length > 0) {
      const { error: itemsErr } = await supabaseClient.from('order_items').insert(itemRows);
      if (itemsErr) {
        await supabaseClient.from('orders').delete().eq('id', id);
        throw new Error(`Supabase order items insert failed: ${itemsErr.message}`);
      }
    }
    return { ...savedOrder, items: itemRows };
  }

  const results = await neonSql.transaction((txn) => [
    txn`
      INSERT INTO orders (
        id, display_id, tracking_token, purchase_mode, status, payment_status,
        customer_snapshot, subtotal, discount_total, taxable_total, gst_total,
        cgst_total, sgst_total, igst_total, freight_total, grand_total, notes,
        created_at, updated_at
      ) VALUES (
        ${orderRow.id}, ${orderRow.display_id}, ${orderRow.tracking_token},
        ${orderRow.purchase_mode}, ${orderRow.status}, ${orderRow.payment_status},
        ${JSON.stringify(orderRow.customer_snapshot)}::jsonb,
        ${orderRow.subtotal}, ${orderRow.discount_total}, ${orderRow.taxable_total},
        ${orderRow.gst_total}, ${orderRow.cgst_total}, ${orderRow.sgst_total},
        ${orderRow.igst_total}, ${orderRow.freight_total}, ${orderRow.grand_total},
        ${orderRow.notes}, ${orderRow.created_at}, ${orderRow.updated_at}
      )
      RETURNING *;
    `,
    ...itemRows.map(
      (it) => txn`
        INSERT INTO order_items (
          id, order_id, product_id, sku, title, hsn_code, color, size,
          quantity, unit_price, discount_amount, taxable_amount, gst_rate,
          gst_amount, line_total
        ) VALUES (
          ${it.id}, ${it.order_id}, ${it.product_id}, ${it.sku}, ${it.title},
          ${it.hsn_code}, ${it.color}, ${it.size}, ${it.quantity}, ${it.unit_price},
          ${it.discount_amount}, ${it.taxable_amount}, ${it.gst_rate},
          ${it.gst_amount}, ${it.line_total}
        );
      `
    ),
  ]);

  return { ...results[0][0], items: itemRows };
}

export async function getDbOrders() {
  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Supabase orders fetch failed: ${error.message}`);
    return (data || []).map((row) => ({ ...row, items: row.order_items || [] }));
  }

  if (neonSql) {
    const orders = await neonSql`SELECT * FROM orders ORDER BY created_at DESC;`;
    if (!orders?.length) return [];
    const items = await neonSql`SELECT * FROM order_items;`;
    const grouped = new Map();
    for (const it of items || []) {
      const list = grouped.get(it.order_id) || [];
      list.push(it);
      grouped.set(it.order_id, list);
    }
    return orders.map((o) => ({ ...o, items: grouped.get(o.id) || [] }));
  }

  return [];
}

export async function getDbOrderByToken(trackingToken) {
  if (!trackingToken || !/^[a-f0-9]{16,64}$/i.test(trackingToken)) return null;

  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from('orders')
      .select('*, order_items(*)')
      .eq('tracking_token', trackingToken)
      .maybeSingle();
    if (error) throw new Error(`Supabase order lookup failed: ${error.message}`);
    return data ? { ...data, items: data.order_items || [] } : null;
  }

  if (neonSql) {
    const rows = await neonSql`SELECT * FROM orders WHERE tracking_token = ${trackingToken} LIMIT 1;`;
    if (!rows?.[0]) return null;
    const items = await neonSql`SELECT * FROM order_items WHERE order_id = ${rows[0].id};`;
    return { ...rows[0], items: items || [] };
  }

  return null;
}

export async function updateDbOrderStatus(id, { status, payment_status }) {
  const allowedStatus = new Set([
    'draft',
    'pending_confirmation',
    'pending_payment',
    'processing',
    'fulfilled',
    'shipped',
    'delivered',
    'cancelled',
  ]);
  const allowedPayment = new Set(['pending', 'authorized', 'paid', 'terms_30d', 'refunded']);
  const patch = { updated_at: new Date().toISOString() };
  if (status) {
    if (!allowedStatus.has(status)) throw new Error('Invalid order status.');
    patch.status = status;
  }
  if (payment_status) {
    if (!allowedPayment.has(payment_status)) throw new Error('Invalid payment status.');
    patch.payment_status = payment_status;
  }

  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from('orders')
      .update(patch)
      .eq('id', id)
      .select('*, order_items(*)')
      .single();
    if (error) throw new Error(`Supabase order update failed: ${error.message}`);
    return { ...data, items: data.order_items || [] };
  }

  if (neonSql) {
    const rows = await neonSql`
      UPDATE orders
      SET
        status = COALESCE(${patch.status || null}, status),
        payment_status = COALESCE(${patch.payment_status || null}, payment_status),
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *;
    `;
    if (!rows?.[0]) throw new Error('Order not found.');
    const items = await neonSql`SELECT * FROM order_items WHERE order_id = ${id};`;
    return { ...rows[0], items: items || [] };
  }

  throw new Error('Database is not configured.');
}

// ---------------------------------------------------------------------------
// AUDIT LOGS
// ---------------------------------------------------------------------------
export async function recordAuditLog({ actor = 'admin', action, entityType, entityId = null, metadata = {}, ipAddress = null }) {
  if (!isDatabaseConfigured()) return;
  try {
    if (supabaseClient) {
      await supabaseClient.from('admin_audit_logs').insert({
        actor,
        action,
        entity_type: entityType,
        entity_id: entityId,
        metadata,
        ip_address: ipAddress,
      });
    } else if (neonSql) {
      await neonSql`
        INSERT INTO admin_audit_logs (actor, action, entity_type, entity_id, metadata, ip_address)
        VALUES (${actor}, ${action}, ${entityType}, ${entityId}, ${JSON.stringify(metadata)}::jsonb, ${ipAddress});
      `;
    }
  } catch (err) {
    console.warn('[audit] failed to record audit log:', err.message);
  }
}

export async function getDbAuditLogs(limit = 50) {
  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from('admin_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(safeLimit);
    if (error) throw new Error(`Supabase audit fetch failed: ${error.message}`);
    return data || [];
  }
  if (neonSql) {
    const rows = await neonSql`SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT ${safeLimit};`;
    return rows || [];
  }
  return [];
}

// ---------------------------------------------------------------------------
// RATE LIMITING (atomic SQL on Neon & Supabase RPC, with safe fallback)
// ---------------------------------------------------------------------------
function pruneExpiredMemRateLimits(now, windowMs) {
  if (memRateLimits.size <= 1000) return;
  for (const [k, v] of memRateLimits.entries()) {
    const expiredLock = !v.lockedUntil || v.lockedUntil <= now;
    if (expiredLock && v.windowStart <= now - windowMs) {
      memRateLimits.delete(k);
    }
  }
}

export async function checkAndIncrementRateLimit(
  key,
  { maxAttempts = 5, windowMinutes = 15, lockMinutes = 30 } = {}
) {
  const now = Date.now();
  const windowMs = windowMinutes * 60 * 1000;
  const lockMs = lockMinutes * 60 * 1000;

  if (supabaseClient) {
    try {
      const { data: rpcRows, error: rpcErr } = await supabaseClient.rpc('consume_rate_limit', {
        p_key: key,
        p_max_attempts: maxAttempts,
        p_window_minutes: windowMinutes,
        p_lock_minutes: lockMinutes,
      });
      if (!rpcErr && Array.isArray(rpcRows) && rpcRows[0]) {
        const res = rpcRows[0];
        const retryAfterMs = res.locked_until
          ? Math.max(0, new Date(res.locked_until).getTime() - now)
          : 0;
        return {
          allowed: Boolean(res.allowed),
          remaining: Number(res.remaining ?? 0),
          ...(retryAfterMs > 0 ? { retryAfterMs } : {}),
        };
      }

      // Fallback if consume_rate_limit RPC hasn't been migrated yet
      const { data: row } = await supabaseClient
        .from('auth_rate_limits')
        .select('*')
        .eq('key', key)
        .maybeSingle();

      if (row?.locked_until && new Date(row.locked_until).getTime() > now) {
        return { allowed: false, retryAfterMs: new Date(row.locked_until).getTime() - now };
      }

      const lockExpired = row?.locked_until && new Date(row.locked_until).getTime() <= now;
      const windowStartMs = row?.window_start ? new Date(row.window_start).getTime() : 0;
      const inWindow = !lockExpired && windowStartMs > now - windowMs;
      const attempts = inWindow ? Number(row?.attempts || 0) + 1 : 1;
      const lockedUntil = attempts > maxAttempts ? new Date(now + lockMs).toISOString() : null;
      const nextWindowStart = inWindow ? row.window_start : new Date(now).toISOString();

      await supabaseClient.from('auth_rate_limits').upsert(
        { key, attempts, window_start: nextWindowStart, locked_until: lockedUntil },
        { onConflict: 'key' }
      );

      return { allowed: attempts <= maxAttempts, remaining: Math.max(0, maxAttempts - attempts) };
    } catch (err) {
      console.warn('[rate-limit] Supabase rate limit fallback to memory:', err.message);
    }
  }

  if (neonSql) {
    try {
      const rows = await neonSql`
        INSERT INTO auth_rate_limits (key, attempts, window_start, locked_until)
        VALUES (${key}, 1, NOW(), NULL)
        ON CONFLICT (key) DO UPDATE SET
          attempts = CASE
            WHEN auth_rate_limits.locked_until IS NOT NULL AND auth_rate_limits.locked_until > NOW()
              THEN auth_rate_limits.attempts + 1
            WHEN (auth_rate_limits.locked_until IS NOT NULL AND auth_rate_limits.locked_until <= NOW())
              OR auth_rate_limits.window_start <= NOW() - (${windowMinutes} * INTERVAL '1 minute')
              THEN 1
            ELSE auth_rate_limits.attempts + 1
          END,
          window_start = CASE
            WHEN auth_rate_limits.locked_until IS NOT NULL AND auth_rate_limits.locked_until > NOW()
              THEN auth_rate_limits.window_start
            WHEN (auth_rate_limits.locked_until IS NOT NULL AND auth_rate_limits.locked_until <= NOW())
              OR auth_rate_limits.window_start <= NOW() - (${windowMinutes} * INTERVAL '1 minute')
              THEN NOW()
            ELSE auth_rate_limits.window_start
          END,
          locked_until = CASE
            WHEN auth_rate_limits.locked_until IS NOT NULL AND auth_rate_limits.locked_until > NOW()
              THEN auth_rate_limits.locked_until
            WHEN (
              CASE
                WHEN (auth_rate_limits.locked_until IS NOT NULL AND auth_rate_limits.locked_until <= NOW())
                  OR auth_rate_limits.window_start <= NOW() - (${windowMinutes} * INTERVAL '1 minute')
                  THEN 1
                ELSE auth_rate_limits.attempts + 1
              END
            ) > ${maxAttempts}
              THEN NOW() + (${lockMinutes} * INTERVAL '1 minute')
            ELSE NULL
          END
        RETURNING attempts, locked_until;
      `;
      const row = rows?.[0];
      if (row) {
        const lockedMs = row.locked_until ? new Date(row.locked_until).getTime() : 0;
        const isLocked = lockedMs > now;
        return {
          allowed: !isLocked,
          remaining: Math.max(0, maxAttempts - Number(row.attempts || 0)),
          ...(isLocked ? { retryAfterMs: lockedMs - now } : {}),
        };
      }
    } catch (err) {
      console.warn('[rate-limit] Neon rate limit fallback to memory:', err.message);
    }
  }

  // Memory fallback (shared across bundled routes in this process)
  pruneExpiredMemRateLimits(now, windowMs);
  const entry = memRateLimits.get(key);
  if (entry?.lockedUntil && entry.lockedUntil > now) {
    return { allowed: false, retryAfterMs: entry.lockedUntil - now };
  }
  const lockExpired = entry?.lockedUntil && entry.lockedUntil <= now;
  const inWindow = !lockExpired && entry && entry.windowStart > now - windowMs;
  const attempts = inWindow ? entry.attempts + 1 : 1;
  const lockedUntil = attempts > maxAttempts ? now + lockMs : null;
  memRateLimits.set(key, {
    attempts,
    windowStart: inWindow ? entry.windowStart : now,
    lockedUntil,
  });
  return { allowed: attempts <= maxAttempts, remaining: Math.max(0, maxAttempts - attempts) };
}

export async function clearRateLimit(key) {
  memRateLimits.delete(key);
  try {
    if (supabaseClient) {
      await supabaseClient.from('auth_rate_limits').delete().eq('key', key);
    } else if (neonSql) {
      await neonSql`DELETE FROM auth_rate_limits WHERE key = ${key};`;
    }
  } catch {}
}
