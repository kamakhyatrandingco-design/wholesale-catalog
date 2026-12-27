'use client';

import Link from 'next/link';
import ProductImage from './ProductImage';
import {
  buildWhatsAppUrl,
  formatINR,
  getPublicWhatsAppNumber,
  getUnitPrice,
} from '@/app/lib/commerce.mjs';

export default function ProductCard({
  product,
  selectedColorIndex = 0,
  onSelectColor,
  selectedSize,
  onSelectSize,
  onQuickView,
  onAddToQuote,
  onRestockRequest,
  isRetail = false,
}) {
  const mode = isRetail ? 'retail' : 'wholesale';
  const displayPrice = getUnitPrice(product, mode);
  const retailPrice = getUnitPrice(product, 'retail');
  const displayMoq = isRetail ? 1 : product.moq || 1;
  const availableStock = Math.max(
    0,
    Number(product.stock ?? 0) - Number(product.reserved_stock ?? 0)
  );

  const colors = product.color_variants || [];
  const activeColor = colors[selectedColorIndex] || null;
  const sizes = product.sizes?.length ? product.sizes : ['Free Size'];
  const activeSize = selectedSize || sizes[0];
  const currentImageSrc = activeColor?.image || product.image;

  const message = isRetail
    ? `Namaste KTC Fashion!\n\nI want to order:\n*Product:* ${product.title}\n*SKU:* ${product.sku}\n*Color:* ${activeColor?.color_name || 'Standard'}\n*Size:* ${activeSize}\n*Price:* ${formatINR(displayPrice)}\n*Qty:* 1 pc`
    : `Namaste Kamakhya Trading Co!\n\nWholesale inquiry:\n*Product:* ${product.title}\n*SKU:* ${product.sku}\n*Color:* ${activeColor?.color_name || 'Standard'}\n*Size:* ${activeSize}\n*Price:* ${formatINR(displayPrice)}/pc\n*Order Qty:* ${displayMoq} pcs`;

  const waUrl = buildWhatsAppUrl(getPublicWhatsAppNumber(), message);

  return (
    <article className="group flex flex-col bg-white rounded-2xl shadow-2xs hover:shadow-xl transition-all duration-300 overflow-hidden border border-neutral-200/80">
      <button
        type="button"
        onClick={() => onQuickView(product)}
        className="relative aspect-[4/5] w-full bg-neutral-100 overflow-hidden cursor-pointer text-left"
        aria-label={`Quick view ${product.title}`}
      >
        <span className="absolute top-3 left-3 z-20 flex flex-col gap-1 items-start">
          <span className="bg-neutral-950/90 text-white backdrop-blur-xs px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded-md shadow-xs">
            {isRetail ? 'Single Piece' : `MOQ: ${displayMoq} pcs`}
          </span>
          {availableStock <= 0 && (
            <span className="bg-amber-500 text-black px-2 py-0.5 text-[10px] font-bold rounded-md">
              Made to Order
            </span>
          )}
        </span>

        <ProductImage
          src={currentImageSrc}
          alt={product.title}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-cover group-hover:scale-103 transition-transform duration-500 ease-out"
        />

        <span className="absolute inset-0 bg-neutral-950/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center z-10 pointer-events-none">
          <span className="bg-white/95 text-neutral-950 text-xs font-bold px-3 py-1.5 rounded-md shadow-md">
            Quick View
          </span>
        </span>
      </button>

      <div className="p-4 sm:p-5 flex flex-col flex-grow">
        {sizes.length > 0 && (
          <div className="mb-2.5">
            <div className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
              Sizes
            </div>
            <div className="flex flex-wrap gap-1.5">
              {sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => onSelectSize(product.id, size)}
                  aria-pressed={activeSize === size}
                  className={`px-2 py-0.5 text-[10px] font-bold border rounded-md transition-all cursor-pointer ${
                    activeSize === size
                      ? 'bg-neutral-950 text-white border-neutral-950'
                      : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        )}

        {colors.length > 0 && (
          <div className="mb-3">
            <div className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Colors</span>
              <span className="text-neutral-600 font-semibold">{activeColor?.color_name}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {colors.map((color, idx) => (
                <button
                  key={color.color_name}
                  type="button"
                  onClick={() => onSelectColor(product.id, idx)}
                  aria-label={`Select color ${color.color_name}`}
                  aria-pressed={selectedColorIndex === idx}
                  className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border transition-transform cursor-pointer ${
                    selectedColorIndex === idx
                      ? 'border-neutral-950 scale-125 shadow-xs ring-1 ring-neutral-950'
                      : 'border-neutral-300'
                  }`}
                  style={{ backgroundColor: color.hex_code }}
                />
              ))}
            </div>
          </div>
        )}

        <div>
          <Link
            href={`/products/${product.slug}`}
            className="text-sm sm:text-base font-bold text-neutral-950 leading-snug line-clamp-1 hover:underline"
          >
            {product.title}
          </Link>
          <div className="flex items-center gap-2 mt-1 mb-3">
            <span className="text-[10px] text-neutral-500 font-mono">{product.sku}</span>
            {product.fabric && (
              <span className="text-[9px] bg-neutral-100 text-neutral-700 font-semibold px-1.5 py-0.5 rounded">
                {product.fabric}
              </span>
            )}
          </div>
        </div>

        <div className="mt-auto pt-3 border-t border-neutral-100 mb-4">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="text-xl sm:text-2xl font-black text-neutral-950">
                {formatINR(displayPrice)}
              </span>
              {!isRetail && (
                <span className="text-xs text-neutral-500 ml-1 font-semibold">/ pc</span>
              )}
            </div>
            {!isRetail && retailPrice > displayPrice && (
              <div className="text-right">
                <span className="block text-[10px] font-semibold text-neutral-500">
                  MRP: {formatINR(retailPrice)}
                </span>
                <span className="block text-[10px] font-bold text-emerald-700">
                  {formatINR(retailPrice - displayPrice)} margin
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full bg-[#25D366] hover:bg-[#1EBE5A] text-white font-bold py-2.5 px-3 rounded-xl transition-colors flex items-center justify-center shadow-2xs text-xs"
          >
            Order on WhatsApp
          </a>

          <button
            type="button"
            onClick={(e) => onAddToQuote(product, e)}
            className="w-full bg-neutral-100 hover:bg-neutral-950 hover:text-white text-neutral-800 font-bold py-2 px-3 rounded-xl transition-all text-xs cursor-pointer"
          >
            {isRetail ? '+ Add to Bag' : '+ Add to Bulk PO'}
          </button>

          <button
            type="button"
            onClick={() => onRestockRequest(product)}
            className="text-[11px] font-semibold text-neutral-500 hover:text-black underline pt-1 text-center cursor-pointer"
          >
            {isRetail ? 'Ask About Sizing / Restock' : 'Request Restock / Custom Lot'}
          </button>
        </div>
      </div>
    </article>
  );
}
