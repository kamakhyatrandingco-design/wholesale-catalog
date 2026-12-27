'use client';

import { useState } from 'react';
import Link from 'next/link';
import ModalShell from '../ui/ModalShell';
import ProductImage from './ProductImage';
import {
  SHIPPING_COPY,
  buildWhatsAppUrl,
  formatINR,
  getApparelGstRate,
  getPublicWhatsAppNumber,
  getUnitPrice,
} from '@/app/lib/commerce.mjs';

export default function ProductQuickView({
  product,
  onClose,
  onAddToQuote,
  isRetail = false,
}) {
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product?.sizes?.[0] || 'Free Size');
  const [showAlternate, setShowAlternate] = useState(false);

  if (!product) return null;

  const mode = isRetail ? 'retail' : 'wholesale';
  const displayPrice = getUnitPrice(product, mode);
  const retailPrice = getUnitPrice(product, 'retail');
  const displayMoq = isRetail ? 1 : product.moq || 1;
  const gstRate = getApparelGstRate({
    unitTaxableValue: displayPrice,
    isUnstitched: Boolean(product.is_unstitched),
  });

  const colors = product.color_variants || [];
  const activeColor = colors[selectedColorIdx] || null;
  const imageSrc =
    showAlternate && product.ai_model_image
      ? product.ai_model_image
      : activeColor?.image || product.image;

  const waMessage = isRetail
    ? `Namaste KTC Fashion!\n\n*Product:* ${product.title}\n*SKU:* ${product.sku}\n*Color:* ${activeColor?.color_name || 'Standard'}\n*Size:* ${selectedSize}\n*Price:* ${formatINR(displayPrice)}\n*Qty:* 1 pc`
    : `Namaste Kamakhya Trading Co!\n\n*Product:* ${product.title}\n*SKU:* ${product.sku}\n*Color:* ${activeColor?.color_name || 'Standard'}\n*Size:* ${selectedSize}\n*Rate:* ${formatINR(displayPrice)}/pc\n*MOQ:* ${displayMoq} pcs`;

  return (
    <ModalShell isOpen={Boolean(product)} onClose={onClose} title={product.title}>
      <div className="relative bg-white rounded-2xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl z-10 overflow-hidden border border-neutral-200 animate-fade-in">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-neutral-500 hover:text-black font-bold p-2 rounded-lg hover:bg-neutral-100 cursor-pointer"
          aria-label="Close Quick View"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 items-start">
          <div className="space-y-2.5">
            <div className="relative aspect-[4/5] bg-neutral-100 rounded-xl overflow-hidden border border-neutral-200">
              <ProductImage
                src={imageSrc}
                alt={product.title}
                fill
                sizes="(max-width: 640px) 100vw, 380px"
                className="object-cover"
              />
            </div>

            {product.ai_model_image && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAlternate(false)}
                  className={`flex-1 py-1.5 text-[11px] font-bold rounded-lg border cursor-pointer ${
                    !showAlternate ? 'bg-neutral-950 text-white border-neutral-950' : 'border-neutral-200 text-neutral-700'
                  }`}
                >
                  Garment View
                </button>
                <button
                  type="button"
                  onClick={() => setShowAlternate(true)}
                  className={`flex-1 py-1.5 text-[11px] font-bold rounded-lg border cursor-pointer ${
                    showAlternate ? 'bg-neutral-950 text-white border-neutral-950' : 'border-neutral-200 text-neutral-700'
                  }`}
                >
                  Styled View
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between space-y-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-neutral-800 bg-neutral-100 px-2.5 py-1 rounded-md border border-neutral-300">
                  {product.category}
                </span>
                <span className="text-xs text-neutral-500 font-mono">{product.sku}</span>
              </div>

              <h3 className="font-serif-display text-2xl font-black text-neutral-950 mt-2 mb-2 leading-tight">
                {product.title}
              </h3>

              <div className="mb-4">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-neutral-950">
                    {formatINR(displayPrice)}
                  </span>
                  {!isRetail && <span className="text-xs text-neutral-500 font-semibold">/ piece</span>}
                </div>
                {!isRetail && retailPrice > displayPrice && (
                  <p className="text-xs text-emerald-700 font-semibold">
                    Suggested Retail MRP: {formatINR(retailPrice)}
                  </p>
                )}
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  HSN {product.hsn_code} • GST {gstRate}% (post-discount)
                </p>
              </div>

              {colors.length > 0 && (
                <div className="mb-4">
                  <div className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider mb-1.5 flex justify-between">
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
                          setShowAlternate(false);
                        }}
                        aria-label={`Select color ${c.color_name}`}
                        aria-pressed={selectedColorIdx === idx}
                        className={`w-6 h-6 rounded-full border cursor-pointer ${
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

              {product.sizes?.length > 0 && (
                <div className="mb-4">
                  <div className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
                    Size
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {product.sizes.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSelectedSize(s)}
                        aria-pressed={selectedSize === s}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                          selectedSize === s
                            ? 'bg-neutral-950 text-white border-neutral-950'
                            : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2 text-xs text-neutral-600 bg-neutral-50 p-4 rounded-xl border border-neutral-200/80">
                <div className="flex justify-between">
                  <span className="font-semibold text-neutral-500">Fabric</span>
                  <span className="font-bold text-neutral-900">{product.fabric}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-semibold text-neutral-500">Minimum Order</span>
                  <span className="font-bold text-neutral-900">
                    {isRetail ? '1 piece' : `${displayMoq} pieces`}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="font-semibold text-neutral-500">Dispatch</span>
                  <span className="font-bold text-neutral-900 text-right">
                    {isRetail ? SHIPPING_COPY.retail : SHIPPING_COPY.wholesale}
                  </span>
                </div>
                {product.description && (
                  <p className="pt-2 border-t border-neutral-200 text-[11px] leading-relaxed">
                    {product.description}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <a
                href={buildWhatsAppUrl(getPublicWhatsAppNumber(), waMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full bg-[#25D366] hover:bg-[#1EBE5A] text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center text-xs shadow-md"
              >
                Order Directly on WhatsApp
              </a>
              <button
                type="button"
                onClick={() => {
                  onAddToQuote({
                    ...product,
                    selectedColor: activeColor?.color_name,
                    selectedSize,
                  });
                  onClose();
                }}
                className="w-full bg-neutral-950 hover:bg-neutral-800 text-white font-bold py-3 px-4 rounded-xl text-xs cursor-pointer"
              >
                {isRetail ? '+ Add to Shopping Bag' : '+ Add Lot to Bulk PO'}
              </button>
              <Link
                href={`/products/${product.slug}`}
                onClick={onClose}
                className="block text-center text-[11px] font-bold text-neutral-600 hover:text-black underline pt-1"
              >
                Open full product page →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
