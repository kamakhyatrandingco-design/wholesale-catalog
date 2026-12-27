'use client';

import Link from 'next/link';
import ProductImage from './ProductImage';
import {
  buildWhatsAppUrl,
  formatINR,
  getPublicWhatsAppNumber,
  getUnitPrice,
} from '@/app/lib/commerce.mjs';

const CATEGORY_PREVIEW_META = {
  'Ethnic Wear': {
    subtitle: 'Sarees, Kurtis & Festive Sets',
    image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&q=80&w=800',
  },
  Bridal: {
    subtitle: 'Lehengas & Occasion Silks',
    image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&q=80&w=800',
  },
  'Western Wear': {
    subtitle: 'Blazers, Co-ords & Contemporary',
    image: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&q=80&w=800',
  },
  'Girls Partywear': {
    subtitle: 'Designer Frocks & Gowns',
    image: 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&q=80&w=800',
  },
};

export default function EditorialHero({
  products = [],
  onExploreCatalog,
  onSelectCategory,
  isRetail = false,
}) {
  const mode = isRetail ? 'retail' : 'wholesale';
  const featured = products.find((p) => p.is_featured) || products[0] || null;
  const featuredPrice = featured ? getUnitPrice(featured, mode) : 0;

  // Compute real live counts & minimum prices per category (never show fake prices)
  const categoryStats = new Map();
  for (const p of products) {
    const price = getUnitPrice(p, mode);
    const prev = categoryStats.get(p.category);
    if (!prev) {
      categoryStats.set(p.category, { count: 1, minPrice: price, image: p.image });
    } else {
      prev.count += 1;
      if (price < prev.minPrice) prev.minPrice = price;
    }
  }

  const categoryTiles = Object.entries(CATEGORY_PREVIEW_META).map(([title, meta]) => {
    const stats = categoryStats.get(title);
    return {
      title,
      subtitle: meta.subtitle,
      image: stats?.image || meta.image,
      badge: stats
        ? `${stats.count} ${stats.count === 1 ? 'Design' : 'Designs'} • From ${formatINR(stats.minPrice)}${isRetail ? '' : '/pc'}`
        : 'Browse Category',
    };
  });

  const waUrl = buildWhatsAppUrl(
    getPublicWhatsAppNumber(),
    isRetail
      ? 'Namaste KTC Fashion! I am interested in ordering from your collection.'
      : 'Namaste Kamakhya Trading Co! I want to view your latest wholesale line-sheets.'
  );

  return (
    <section className="relative bg-[#f8f8f9] text-neutral-900 border-b border-neutral-200/80 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 md:py-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="md:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-md bg-white border border-neutral-200 text-[11px] font-bold text-neutral-800 uppercase tracking-widest shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>{isRetail ? 'Curated Designer Apparel' : 'Direct Wholesale Apparel'}</span>
            </div>

            <h1 className="font-serif-display text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.08] text-neutral-950 uppercase">
              {isRetail ? (
                <>
                  Designer Ethnic <br />
                  <span className="font-serif italic font-normal text-neutral-600 lowercase tracking-normal">
                    women&apos;s &amp; girls&apos; festive silhouettes
                  </span>
                </>
              ) : (
                <>
                  Direct Wholesale <br />
                  <span className="font-serif italic font-normal text-neutral-600 lowercase tracking-normal">
                    women&apos;s &amp; girls&apos; boutique apparel
                  </span>
                </>
              )}
            </h1>

            <p className="text-neutral-600 text-sm sm:text-base max-w-xl leading-relaxed">
              {isRetail
                ? "Explore curated ethnic wear, silk sarees, and festive silhouettes crafted with quality weaves. Order single pieces with tracked doorstep delivery across India."
                : "Supplying verified ready-stock lots to boutiques, retailers, and regional stockists across India with transparent MOQs and Sep 2025 GST-compliant proforma invoices."}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-3">
              <button
                type="button"
                onClick={onExploreCatalog}
                className="px-6 py-3.5 bg-neutral-950 hover:bg-neutral-800 text-white font-bold text-xs uppercase tracking-wider rounded-lg transition-all shadow-md cursor-pointer"
              >
                {isRetail
                  ? `Shop Collection (${products.length} ${products.length === 1 ? 'Design' : 'Designs'})`
                  : `Explore Catalog (${products.length} ${products.length === 1 ? 'SKU' : 'SKUs'})`}
              </button>

              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3.5 bg-white hover:bg-neutral-50 text-neutral-950 border border-neutral-300 font-bold text-xs uppercase tracking-wider rounded-lg transition-all shadow-2xs"
              >
                {isRetail ? 'Order on WhatsApp' : 'WhatsApp Trade Desk'}
              </a>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-6 text-[11px] font-semibold text-neutral-500">
              <span>{isRetail ? '✓ Single Piece Orders' : '✓ Transparent MOQs'}</span>
              <span>✓ Dispatch in 24–48 hrs</span>
              <span>{isRetail ? '✓ Pan-India Delivery' : '✓ GST Proforma Billing'}</span>
            </div>
          </div>

          <div className="md:col-span-5">
            <div className="relative aspect-[4/5] rounded-3xl overflow-hidden shadow-2xl border border-neutral-200 bg-neutral-100 group">
              <ProductImage
                src={featured?.image}
                alt={featured?.title || 'Kamakhya Trading Co Featured Collection'}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 42vw"
                className="object-cover group-hover:scale-102 transition-transform duration-700 ease-out"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10 pointer-events-none" />

              {featured && (
                <Link
                  href={`/products/${featured.slug}`}
                  className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-md p-3.5 rounded-2xl border border-neutral-200/90 flex items-center justify-between gap-3 text-xs shadow-xl hover:bg-white transition-colors"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block">
                      {isRetail ? 'Featured Design' : 'Featured Lot'}
                    </span>
                    <span className="font-bold text-neutral-950 text-sm block truncate">
                      {featured.title}
                    </span>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className="bg-neutral-950 text-white px-3 py-1 rounded-lg text-xs font-black inline-block">
                      {formatINR(featuredPrice)}{isRetail ? '' : '/pc'}
                    </span>
                    {!isRetail && (
                      <span className="block text-[9px] text-neutral-500 font-bold mt-0.5">
                        MOQ: {featured.moq} pcs
                      </span>
                    )}
                  </div>
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-neutral-200/80">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              {isRetail ? 'Curated Collections' : 'Wholesale Category Lines'}
            </h2>
            <span className="text-xs font-semibold text-neutral-400">
              Tap a category to filter
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {categoryTiles.map((cat) => (
              <button
                key={cat.title}
                type="button"
                onClick={() => onSelectCategory(cat.title)}
                className="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-neutral-200/90 text-left shadow-2xs hover:shadow-md transition-all cursor-pointer"
              >
                <ProductImage
                  src={cat.image}
                  alt={cat.title}
                  fill
                  sizes="(max-width: 768px) 50vw, 25vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <span className="text-[10px] text-neutral-200 font-bold uppercase tracking-wider block">
                    {cat.badge}
                  </span>
                  <span className="text-sm font-bold tracking-tight block">{cat.title}</span>
                  <span className="text-[11px] text-neutral-300 hidden sm:block">
                    {cat.subtitle}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
