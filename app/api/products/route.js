import { NextResponse } from 'next/server';
import { loadCatalogProducts } from '@/app/lib/catalog';
import { parseSearchQuery, getUnitPrice } from '@/app/lib/commerce.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const categoryFilter = searchParams.get('category') || '';
    const searchParam = searchParams.get('q') || '';
    const mode = searchParams.get('mode') === 'retail' ? 'retail' : 'wholesale';

    let products = await loadCatalogProducts();

    if (categoryFilter && categoryFilter !== 'All Collections') {
      products = products.filter(
        (p) => p.category.toLowerCase() === categoryFilter.toLowerCase()
      );
    }

    if (searchParam.trim()) {
      const parsed = parseSearchQuery(searchParam);
      products = products.filter((p) => {
        if (parsed.category && p.category !== parsed.category) return false;
        if (getUnitPrice(p, mode) > parsed.maxPrice) return false;
        if (parsed.keywords.length === 0) return true;
        const colors = (p.color_variants || []).map((c) => c.color_name).join(' ');
        const haystack = `${p.title} ${p.sku} ${p.category} ${p.fabric} ${(p.sizes || []).join(' ')} ${colors}`.toLowerCase();
        return parsed.keywords.every((kw) => haystack.includes(kw));
      });
    }

    return NextResponse.json(products, {
      headers: {
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
      },
    });
  } catch (err) {
    console.error('[api/products]', err);
    return NextResponse.json(
      { error: 'Unable to load catalog products.' },
      { status: 500 }
    );
  }
}
