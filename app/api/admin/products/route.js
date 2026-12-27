import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { NextResponse } from 'next/server';
import { getClientIp, requireAdmin } from '@/app/lib/auth';
import { loadCatalogProducts } from '@/app/lib/catalog';
import {
  deleteDbProduct,
  getDatabaseProvider,
  isDatabaseConfigured,
  recordAuditLog,
  saveDbProduct,
} from '@/app/lib/db';
import { isValidId, validateProductInput } from '@/app/lib/validation.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const LOCAL_PRODUCTS_DIR = path.join(process.cwd(), 'content', 'products');

export async function GET(req) {
  const auth = requireAdmin(req);
  if (!auth.authorized) return auth.response;

  try {
    const products = await loadCatalogProducts({ includeInactive: true });
    return NextResponse.json({
      success: true,
      provider: getDatabaseProvider(),
      products,
    });
  } catch (err) {
    console.error('[api/admin/products GET]', err);
    return NextResponse.json(
      { success: false, error: 'Failed to load products.' },
      { status: 500 }
    );
  }
}

async function persistProduct(req, { requireId }) {
  const auth = requireAdmin(req);
  if (!auth.authorized) return auth.response;

  try {
    const body = await req.json().catch(() => ({}));
    const checked = validateProductInput(body, { requireId });
    if (!checked.ok) {
      return NextResponse.json({ success: false, error: checked.error }, { status: 400 });
    }

    const product = checked.data;
    const ip = getClientIp(req);

    if (isDatabaseConfigured()) {
      const saved = await saveDbProduct(product);
      await recordAuditLog({
        actor: 'admin',
        action: requireId ? 'product_updated' : 'product_created',
        entityType: 'product',
        entityId: saved.id,
        metadata: { sku: saved.sku, title: saved.title },
        ipAddress: ip,
      });
      return NextResponse.json(
        {
          success: true,
          provider: getDatabaseProvider(),
          product: saved,
        },
        { status: requireId ? 200 : 201 }
      );
    }

    // Local dev fallback only — never pretends success on read-only serverless filesystems
    fs.mkdirSync(LOCAL_PRODUCTS_DIR, { recursive: true });
    const filePath = path.join(LOCAL_PRODUCTS_DIR, `${product.slug}.md`);
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(path.resolve(LOCAL_PRODUCTS_DIR) + path.sep)) {
      return NextResponse.json({ success: false, error: 'Invalid product path.' }, { status: 400 });
    }
    const { description, ...frontMatter } = product;
    const md = matter.stringify(description || '', { ...frontMatter, description: description || '' });
    fs.writeFileSync(resolved, md, 'utf8');

    return NextResponse.json(
      { success: true, provider: 'local', product },
      { status: requireId ? 200 : 201 }
    );
  } catch (err) {
    console.error('[api/admin/products SAVE]', err);
    const msg = String(err?.message || '');
    const isConflict = err?.code === '23505' || /duplicate key|already exists/i.test(msg);
    return NextResponse.json(
      { success: false, error: msg || 'Failed to save product.' },
      { status: isConflict ? 409 : 500 }
    );
  }
}

export async function POST(req) {
  return persistProduct(req, { requireId: false });
}

export async function PUT(req) {
  return persistProduct(req, { requireId: true });
}

export async function DELETE(req) {
  const auth = requireAdmin(req);
  if (!auth.authorized) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, error: 'Valid product id is required.' },
        { status: 400 }
      );
    }

    const ip = getClientIp(req);

    if (isDatabaseConfigured()) {
      const deleted = await deleteDbProduct(id);
      if (!deleted) {
        return NextResponse.json(
          { success: false, error: 'Product not found.' },
          { status: 404 }
        );
      }
      await recordAuditLog({
        actor: 'admin',
        action: 'product_deleted',
        entityType: 'product',
        entityId: id,
        ipAddress: ip,
      });
      return NextResponse.json({ success: true, deletedId: id });
    }

    const filePath = path.join(LOCAL_PRODUCTS_DIR, `${id}.md`);
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(path.resolve(LOCAL_PRODUCTS_DIR) + path.sep)) {
      return NextResponse.json({ success: false, error: 'Invalid product path.' }, { status: 400 });
    }
    if (!fs.existsSync(resolved)) {
      return NextResponse.json({ success: false, error: 'Product not found.' }, { status: 404 });
    }
    fs.unlinkSync(resolved);
    return NextResponse.json({ success: true, deletedId: id });
  } catch (err) {
    console.error('[api/admin/products DELETE]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to delete product.' },
      { status: 500 }
    );
  }
}
