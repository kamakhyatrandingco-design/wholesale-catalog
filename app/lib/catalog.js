/**
 * Single authoritative server-side catalog loader shared by SSR pages,
 * /products/[slug], /collections/[slug], sitemap.js, /api/products, /api/orders, and /api/chat.
 */
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { getDbProducts, getDbProductBySlug, isDatabaseConfigured } from './db';
import { isValidId } from './validation.mjs';

const LOCAL_PRODUCTS_DIR = path.join(process.cwd(), 'content/products');

function loadBundledProducts({ includeInactive = false } = {}) {
  try {
    if (!fs.existsSync(LOCAL_PRODUCTS_DIR)) return [];
    return fs
      .readdirSync(LOCAL_PRODUCTS_DIR)
      .filter((f) => f.endsWith('.md'))
      .map((fileName) => {
        const raw = fs.readFileSync(path.join(LOCAL_PRODUCTS_DIR, fileName), 'utf8');
        const { data, content } = matter(raw);
        const slug = fileName.replace(/\.md$/, '');
        return {
          id: slug,
          slug,
          title: String(data.title || 'Untitled Apparel'),
          sku: String(data.sku || ''),
          hsn_code: String(data.hsn_code || '6204'),
          category: String(data.category || 'Ethnic Wear'),
          fabric: String(data.fabric || 'Pure Cotton'),
          is_unstitched: Boolean(data.is_unstitched),
          retail_price: Number(data.retail_price ?? 0),
          wholesale_price: Number(data.wholesale_price ?? 0),
          moq: Math.max(1, Number(data.moq ?? 1)),
          sizes: Array.isArray(data.sizes) && data.sizes.length ? data.sizes : ['Free Size'],
          image: String(data.image || ''),
          ai_model_image: data.ai_model_image ? String(data.ai_model_image) : null,
          description: String(data.description || content || '').trim(),
          stock: Math.max(0, Number(data.stock ?? 0)),
          reserved_stock: 0,
          color_variants: Array.isArray(data.color_variants) ? data.color_variants : [],
          is_active: data.is_active !== false,
          is_featured: Boolean(data.is_featured),
        };
      })
      .filter((p) => includeInactive || p.is_active);
  } catch (err) {
    console.warn('[catalog] Bundled markdown load warning:', err.message);
    return [];
  }
}

export async function loadCatalogProducts({ includeInactive = false } = {}) {
  if (isDatabaseConfigured()) {
    try {
      const dbRows = await getDbProducts({ includeInactive });
      if (Array.isArray(dbRows)) {
        return dbRows;
      }
    } catch (err) {
      console.warn('[catalog] Database read failed, using bundled fallback:', err.message);
    }
  }
  return loadBundledProducts({ includeInactive });
}

export async function loadProductBySlug(slug) {
  if (!isValidId(slug)) return null;
  if (isDatabaseConfigured()) {
    try {
      const row = await getDbProductBySlug(slug);
      if (row && row.is_active) return row;
      return null;
    } catch (err) {
      console.warn('[catalog] DB single product lookup fallback:', err.message);
    }
  }
  const bundled = loadBundledProducts();
  return bundled.find((p) => p.slug === slug || p.id === slug) || null;
}
