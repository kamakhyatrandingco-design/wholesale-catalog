'use client';

import { useState } from 'react';
import ProductImage from './ProductImage';
import {
  buildWhatsAppUrl,
  formatINR,
  getPublicWhatsAppNumber,
  getUnitPrice,
} from '@/app/lib/commerce.mjs';

export default function WholesaleLineSheet({
  products = [],
  onAddToQuote,
  onQuickView,
  isRetail = false,
}) {
  const mode = isRetail ? 'retail' : 'wholesale';
  const [lineQuantities, setLineQuantities] = useState({});

  const getMinQty = (product) => (isRetail ? 1 : Math.max(1, Number(product.moq || 1)));
  const getStep = () => (isRetail ? 1 : 5);
  const getEffectiveQty = (product) => {
    const minQty = getMinQty(product);
    return Math.max(minQty, lineQuantities[product.id] ?? minQty);
  };

  const handleQtyChange = (product, delta) => {
    const minQty = getMinQty(product);
    const step = getStep();
    setLineQuantities((prev) => {
      const current = Math.max(minQty, prev[product.id] ?? minQty);
      const next = Math.max(minQty, current + delta * step);
      return { ...prev, [product.id]: next };
    });
  };

  if (products.length === 0) {
    return null;
  }

  return (
    <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-xs overflow-hidden">
      <div className="p-4 sm:p-5 bg-neutral-950 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-widest font-black text-emerald-400">
              {isRetail ? 'Collection List View' : 'B2B Line-Sheet Order Matrix'}
            </span>
            <span className="bg-neutral-800 text-neutral-300 px-2 py-0.5 rounded text-[10px] font-mono">
              {products.length} {isRetail ? 'Designs' : 'SKUs'}
            </span>
          </div>
          <p className="text-xs text-neutral-400 mt-0.5">
            {isRetail
              ? 'Compare designs and add directly to your shopping bag.'
              : 'Rapid MOQ-enforced quantity selection for multi-SKU wholesale orders.'}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-neutral-50/80 border-b border-neutral-200 text-neutral-500 font-bold uppercase tracking-wider text-[10px]">
              <th className="py-3.5 px-4">Garment / SKU</th>
              <th className="py-3.5 px-4 hidden md:table-cell">Category &amp; Fabric</th>
              <th className="py-3.5 px-4 hidden lg:table-cell">Sizes</th>
              <th className="py-3.5 px-4">{isRetail ? 'Price' : 'Rate / MOQ'}</th>
              <th className="py-3.5 px-4">Quantity</th>
              <th className="py-3.5 px-4 text-right">Line Total</th>
              <th className="py-3.5 px-4 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {products.map((product) => {
              const unitPrice = getUnitPrice(product, mode);
              const moq = getMinQty(product);
              const qty = getEffectiveQty(product);
              const lineTotal = unitPrice * qty;
              const waUrl = buildWhatsAppUrl(
                getPublicWhatsAppNumber(),
                `Namaste! Order inquiry:\n*Product:* ${product.title}\n*SKU:* ${product.sku}\n*Qty:* ${qty} pcs @ ${formatINR(unitPrice)} = ${formatINR(lineTotal)}`
              );

              return (
                <tr key={product.id} className="hover:bg-neutral-50/70 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onQuickView(product)}
                        className="relative w-12 h-16 rounded-lg overflow-hidden border border-neutral-200 flex-shrink-0 cursor-pointer"
                        aria-label={`Quick view ${product.title}`}
                      >
                        <ProductImage
                          src={product.image}
                          alt={product.title}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      </button>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onQuickView(product)}
                          className="font-bold text-neutral-950 text-xs sm:text-sm hover:underline text-left block truncate max-w-[180px] sm:max-w-xs cursor-pointer"
                        >
                          {product.title}
                        </button>
                        <span className="text-[10px] text-neutral-500 font-mono block mt-0.5">
                          {product.sku}
                        </span>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 hidden md:table-cell">
                    <span className="font-semibold text-neutral-800 block">{product.category}</span>
                    <span className="text-[11px] text-neutral-500 block">{product.fabric}</span>
                  </td>

                  <td className="py-3.5 px-4 hidden lg:table-cell">
                    <div className="flex flex-wrap gap-1 max-w-[160px]">
                      {(product.sizes || ['Free Size']).map((s) => (
                        <span
                          key={s}
                          className="px-1.5 py-0.5 bg-neutral-100 text-neutral-700 rounded text-[9px] font-bold border border-neutral-200"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="font-black text-neutral-950 text-sm">
                      {formatINR(unitPrice)}
                      {!isRetail && <span className="text-[10px] font-normal text-neutral-500"> /pc</span>}
                    </div>
                    {!isRetail && (
                      <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-bold inline-block mt-0.5">
                        MOQ: {moq} pcs
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="flex items-center border border-neutral-300 rounded-lg bg-white w-max">
                      <button
                        type="button"
                        onClick={() => handleQtyChange(product, -1)}
                        disabled={qty <= moq}
                        aria-label={`Decrease quantity for ${product.title}`}
                        className="px-2.5 py-1 text-neutral-700 hover:bg-neutral-100 disabled:opacity-30 rounded-l font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <span className="px-3 text-xs font-mono font-bold text-neutral-900 min-w-[36px] text-center">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQtyChange(product, 1)}
                        aria-label={`Increase quantity for ${product.title}`}
                        className="px-2.5 py-1 text-neutral-700 hover:bg-neutral-100 rounded-r font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono font-bold text-neutral-900 text-xs sm:text-sm">
                    {formatINR(lineTotal)}
                  </td>

                  <td className="py-3.5 px-4 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => onAddToQuote({ ...product, customQty: qty }, e)}
                        className="px-3 py-1.5 bg-neutral-950 hover:bg-neutral-800 text-white rounded-lg font-bold text-[11px] cursor-pointer"
                      >
                        {isRetail ? '+ Bag' : '+ PO'}
                      </button>
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 bg-[#25D366] hover:bg-[#1EBE5A] text-white rounded-lg font-bold text-[11px]"
                      >
                        WA
                      </a>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
