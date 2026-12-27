'use client';

import { useState } from 'react';
import Link from 'next/link';
import ProductImage from './ProductImage';
import {
  SHIPPING_COPY,
  buildWhatsAppUrl,
  formatINR,
  getApparelGstRate,
  getPublicWhatsAppNumber,
  getUnitPrice,
  slugifyCategory,
} from '@/app/lib/commerce.mjs';
import { useIsRetail } from '@/app/lib/platform';

export default function ProductDetailClient({ product, relatedProducts = [] }) {
  const isRetail = useIsRetail();
  const mode = isRetail ? 'retail' : 'wholesale';
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes?.[0] || 'Free Size');
  const [activeImage, setActiveImage] = useState('primary');
  const [copiedLink, setCopiedLink] = useState(false);

  const colors = product.color_variants || [];
  const activeColor = colors[selectedColorIdx] || null;
  const price = getUnitPrice(product, mode);
  const retailPrice = getUnitPrice(product, 'retail');
  const moq = isRetail ? 1 : product.moq || 1;
  const availableStock = Math.max(0, Number(product.stock || 0) - Number(product.reserved_stock || 0));
  const gstRate = getApparelGstRate({
    unitTaxableValue: price,
    isUnstitched: Boolean(product.is_unstitched),
  });

  const displayImg =
    activeImage === 'model' && product.ai_model_image
      ? product.ai_model_image
      : activeColor?.image || product.image;

  const waMessage = isRetail
    ? `Namaste KTC Fashion!\n\nI want to order:\n*Product:* ${product.title}\n*SKU:* ${product.sku}\n*Color:* ${activeColor?.color_name || 'Standard'}\n*Size:* ${selectedSize}\n*Price:* ${formatINR(price)}\n*Qty:* 1 pc`
    : `Namaste Kamakhya Trading Co!\n\nWholesale inquiry:\n*Product:* ${product.title}\n*SKU:* ${product.sku}\n*Color:* ${activeColor?.color_name || 'Standard'}\n*Size:* ${selectedSize}\n*Rate:* ${formatINR(price)}/pc\n*MOQ:* ${moq} pcs`;

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {}
  };

  return (
    <div className="min-h-screen bg-[#FBFBFB] text-neutral-900">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-neutral-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="font-serif-display text-xl font-black uppercase tracking-tight">
            {isRetail ? 'KTC Fashion' : 'Kamakhya Trading Co'}
          </Link>
          <div className="flex items-center gap-3 text-xs font-bold">
            <button
              type="button"
              onClick={handleShare}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:border-neutral-900 cursor-pointer"
            >
              {copiedLink ? 'Link Copied' : 'Share'}
            </button>
            <Link
              href="/"
              className="px-3 py-1.5 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800"
            >
              ← Catalog
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <nav aria-label="Breadcrumb" className="text-xs text-neutral-500 mb-6 flex items-center gap-2">
          <Link href="/" className="hover:text-neutral-900">Home</Link>
          <span>/</span>
          <Link href={`/collections/${slugifyCategory(product.category)}`} className="hover:text-neutral-900">
            {product.category}
          </Link>
          <span>/</span>
          <span className="text-neutral-900 font-semibold truncate">{product.title}</span>
        </nav>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 bg-white border border-neutral-200 rounded-3xl p-5 sm:p-8 shadow-xs">
          {/* Media Gallery */}
          <div className="md:col-span-6 space-y-3">
            <div className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-neutral-100 border border-neutral-200">
              <ProductImage
                src={displayImg}
                alt={product.title}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
              />
            </div>

            {product.ai_model_image && (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setActiveImage('primary')}
                  className={`relative w-20 aspect-[4/5] rounded-xl overflow-hidden border-2 cursor-pointer ${
                    activeImage === 'primary' ? 'border-neutral-950' : 'border-neutral-200'
                  }`}
                  aria-label="View primary garment image"
                >
                  <ProductImage src={product.image} alt={`${product.title} primary`} fill sizes="80px" className="object-cover" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveImage('model')}
                  className={`relative w-20 aspect-[4/5] rounded-xl overflow-hidden border-2 cursor-pointer ${
                    activeImage === 'model' ? 'border-neutral-950' : 'border-neutral-200'
                  }`}
                  aria-label="View styled drape preview"
                >
                  <ProductImage src={product.ai_model_image} alt={`${product.title} alternate view`} fill sizes="80px" className="object-cover" />
                </button>
              </div>
            )}
          </div>

          {/* Details */}
          <div className="md:col-span-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider bg-neutral-100 border border-neutral-200 px-2.5 py-1 rounded-md">
                  {product.category}
                </span>
                <span className="text-xs font-mono text-neutral-500">{product.sku}</span>
                <span className={`text-[11px] font-bold px-2.5 py-1 rounded-md ${
                  availableStock > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                }`}>
                  {availableStock > 0 ? `${availableStock} in stock` : 'Made to order'}
                </span>
              </div>

              <h1 className="font-serif-display text-3xl sm:text-4xl font-black tracking-tight text-neutral-950">
                {product.title}
              </h1>

              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-black text-neutral-950">{formatINR(price)}</span>
                  {!isRetail && <span className="text-sm font-semibold text-neutral-500">/ piece</span>}
                </div>
                {!isRetail && retailPrice > price && (
                  <p className="text-xs text-emerald-700 font-bold mt-1">
                    Suggested Retail MRP: {formatINR(retailPrice)}
                  </p>
                )}
                <p className="text-[11px] text-neutral-500 mt-1">
                  HSN {product.hsn_code} • Applicable GST: {gstRate}% (evaluated per piece post-discount)
                </p>
              </div>

              {colors.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-2 flex justify-between">
                    <span>Color</span>
                    <span className="text-neutral-900">{activeColor?.color_name}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {colors.map((c, idx) => (
                      <button
                        key={c.color_name}
                        type="button"
                        onClick={() => {
                          setSelectedColorIdx(idx);
                          setActiveImage('primary');
                        }}
                        aria-label={`Select color ${c.color_name}`}
                        aria-pressed={selectedColorIdx === idx}
                        className={`w-7 h-7 rounded-full border cursor-pointer transition-transform ${
                          selectedColorIdx === idx
                            ? 'border-neutral-950 scale-110 ring-2 ring-neutral-950/20'
                            : 'border-neutral-300'
                        }`}
                        style={{ backgroundColor: c.hex_code }}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-2">
                  Size
                </div>
                <div className="flex flex-wrap gap-2">
                  {(product.sizes || ['Free Size']).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      aria-pressed={selectedSize === size}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        selectedSize === size
                          ? 'bg-neutral-950 text-white border-neutral-950'
                          : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-900'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-neutral-50 rounded-2xl border border-neutral-200 p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-neutral-500 font-medium">Fabric</span>
                  <span className="font-bold text-neutral-900">{product.fabric}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500 font-medium">Minimum Order</span>
                  <span className="font-bold text-neutral-900">
                    {isRetail ? '1 piece' : `${moq} pieces`}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-neutral-500 font-medium">Dispatch</span>
                  <span className="font-bold text-neutral-900 text-right">
                    {isRetail ? SHIPPING_COPY.retail : SHIPPING_COPY.wholesale}
                  </span>
                </div>
                {product.description && (
                  <p className="pt-2 border-t border-neutral-200 text-neutral-600 leading-relaxed">
                    {product.description}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <a
                href={buildWhatsAppUrl(getPublicWhatsAppNumber(), waMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#1EBE5A] text-white font-bold text-sm flex items-center justify-center shadow-md transition-colors"
              >
                {isRetail ? 'Order on WhatsApp' : `Inquire Lot on WhatsApp (MOQ ${moq})`}
              </a>
              <Link
                href="/"
                className="w-full py-3 px-4 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white font-bold text-xs flex items-center justify-center"
              >
                {isRetail ? 'Browse Full Collection' : 'Open Wholesale Line-Sheet'}
              </Link>
            </div>
          </div>
        </div>

        {relatedProducts.length > 0 && (
          <section className="mt-14">
            <h2 className="font-serif-display text-2xl font-bold mb-6">More from the Catalog</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
              {relatedProducts.map((item) => (
                <Link
                  key={item.id}
                  href={`/products/${item.slug}`}
                  className="bg-white rounded-2xl border border-neutral-200 overflow-hidden hover:shadow-md transition-shadow"
                >
                  <div className="relative aspect-[4/5] bg-neutral-100">
                    <ProductImage
                      src={item.image}
                      alt={item.title}
                      fill
                      sizes="(max-width: 768px) 50vw, 25vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="p-3">
                    <p className="text-xs font-bold truncate">{item.title}</p>
                    <p className="text-sm font-black mt-1">{formatINR(getUnitPrice(item, mode))}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
