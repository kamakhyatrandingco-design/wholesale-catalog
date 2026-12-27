'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import ModalShell from '../ui/ModalShell';
import ProductImage from '../catalog/ProductImage';
import {
  buildWhatsAppUrl,
  calculateOrderQuote,
  formatINR,
  getPublicWhatsAppNumber,
} from '@/app/lib/commerce.mjs';

export default function BulkPoDrawer({
  isOpen,
  onClose,
  items = [],
  onUpdateQuantity,
  onRemoveItem,
  onClearItems,
  isRetail = false,
}) {
  const mode = isRetail ? 'retail' : 'wholesale';
  const [promoCode, setPromoCode] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerGstin, setBuyerGstin] = useState('');
  const [copiedQuote, setCopiedQuote] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [createdOrder, setCreatedOrder] = useState(null);

  const quote = useMemo(() => {
    const lines = items.map((it) => ({
      product: {
        id: it.id,
        sku: it.sku,
        title: it.title,
        hsn_code: it.hsn_code || '6204',
        is_unstitched: Boolean(it.is_unstitched),
        wholesale_price: it.wholesale_price ?? it.price,
        retail_price: it.retail_price ?? it.price,
      },
      quantity: it.quantity,
      color: it.color,
      size: it.size,
    }));
    const buyerStateCode = /^[0-9]{2}/.test(buyerGstin.trim()) ? buyerGstin.trim().slice(0, 2) : '';
    return calculateOrderQuote(lines, {
      purchaseMode: mode,
      promoCode: promoCode.trim(),
      buyerStateCode,
    });
  }, [items, mode, promoCode, buyerGstin]);

  const itemsSig = items.map((it) => `${it.id}:${it.color}:${it.size}:${it.quantity}`).join('|');
  const activeCreatedOrder = createdOrder?.sig === itemsSig ? createdOrder : null;

  const buildOrderMessage = (orderUrl = null, displayId = null) => {
    const header = isRetail
      ? `Namaste KTC Fashion!\n\nI want to place a retail order${displayId ? ` (${displayId})` : ''}:\n`
      : `Namaste Kamakhya Trading Co!\n\nBulk Wholesale Purchase Order${displayId ? ` (${displayId})` : ''}:\n`;

    const lines = quote.items.map(
      (it, idx) =>
        `${idx + 1}. *${it.title}* (${it.sku})\n   • ${it.color} | ${it.size} | Qty: ${it.quantity} @ ${formatINR(it.unit_price)} | GST ${it.gst_rate}% = ${formatINR(it.line_total)}`
    );

    const parts = [
      header,
      lines.join('\n'),
      '\n-------------------------',
      `Pieces: ${quote.totalPieces}`,
      `Subtotal: ${formatINR(quote.subtotal)}`,
      quote.discountTotal > 0 ? `Discounts: -${formatINR(quote.discountTotal)}` : null,
      `Taxable Value: ${formatINR(quote.taxableTotal)}`,
      `Est. GST: ${formatINR(quote.gstTotal)}`,
      `Freight: ${quote.freightTotal === 0 ? 'FREE' : formatINR(quote.freightTotal)}`,
      `*Est. Grand Total: ${formatINR(quote.grandTotal)}*`,
      buyerName ? `\nName: ${buyerName}` : null,
      buyerPhone ? `Phone: ${buyerPhone}` : null,
      buyerGstin ? `GSTIN: ${buyerGstin.toUpperCase()}` : null,
      orderUrl ? `\nProforma / Order Summary: ${orderUrl}` : null,
    ].filter(Boolean);

    return parts.join('\n');
  };

  const handleSubmitOrder = async () => {
    setSubmitError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purchaseMode: mode,
          promoCode: promoCode.trim(),
          buyer: {
            name: buyerName.trim(),
            phone: buyerPhone.trim(),
            gstin: buyerGstin.trim().toUpperCase(),
          },
          items: items.map((it) => ({
            id: it.id,
            sku: it.sku,
            quantity: it.quantity,
            color: it.color,
            size: it.size,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setSubmitError(data.error || 'Could not submit order. You can still send via WhatsApp.');
        return;
      }

      const waUrl = buildWhatsAppUrl(
        getPublicWhatsAppNumber(),
        buildOrderMessage(data.orderUrl, data.order?.display_id)
      );
      setCreatedOrder({
        sig: itemsSig,
        displayId: data.order?.display_id || null,
        orderUrl: data.orderUrl || null,
        persisted: Boolean(data.persisted),
        waUrl,
      });
    } catch {
      setSubmitError('Network error submitting order. Use the WhatsApp link below to send manually.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildOrderMessage(activeCreatedOrder?.orderUrl, activeCreatedOrder?.displayId));
      setCopiedQuote(true);
      setTimeout(() => setCopiedQuote(false), 2000);
    } catch {}
  };

  const directWaUrl = buildWhatsAppUrl(
    getPublicWhatsAppNumber(),
    buildOrderMessage(activeCreatedOrder?.orderUrl, activeCreatedOrder?.displayId)
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      variant="drawer"
      title={isRetail ? 'Shopping Bag' : 'Bulk Purchase Order Bag'}
    >
      <div className="relative w-screen max-w-md lg:max-w-lg bg-white shadow-2xl flex flex-col border-l border-neutral-200 z-10 h-full">
        <div className="p-4 sm:p-5 border-b border-neutral-800 bg-[#0c0c0e] text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm sm:text-base">
              {isRetail ? 'Your Shopping Bag' : 'Bulk Purchase Order Bag'}
            </h3>
            <p className="text-[11px] text-neutral-400">
              {items.length} {items.length === 1 ? 'line' : 'lines'} • {quote.totalPieces} pcs
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 cursor-pointer"
            aria-label="Close drawer"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {!isRetail && items.length > 0 && (
          <div className="bg-neutral-50 border-b border-neutral-200 px-4 py-2.5 text-xs">
            <div className="font-bold text-neutral-900">{quote.volumeTier.title}</div>
            {quote.volumeTier.note && (
              <p className="text-[11px] text-neutral-500">{quote.volumeTier.note}</p>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {items.length === 0 ? (
            <div className="text-center py-20 text-neutral-400 space-y-2">
              <p className="text-sm font-bold text-neutral-700">
                {isRetail ? 'Your shopping bag is empty' : 'Your bulk PO bag is empty'}
              </p>
              <p className="text-xs">
                Add garments from the catalog or line-sheet to build your quote.
              </p>
            </div>
          ) : (
            items.map((item, idx) => (
              <div
                key={`${item.id}-${item.color}-${item.size}`}
                className="flex gap-3 p-3 bg-neutral-50 rounded-xl border border-neutral-200"
              >
                <div className="relative w-16 h-20 rounded-lg overflow-hidden border border-neutral-200 flex-shrink-0">
                  <ProductImage src={item.image} alt={item.title} fill sizes="64px" className="object-cover" />
                </div>
                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="flex justify-between items-start gap-2">
                      <h4 className="text-xs font-bold text-neutral-900 truncate">{item.title}</h4>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(idx)}
                        className="text-neutral-400 hover:text-rose-600 cursor-pointer"
                        aria-label={`Remove ${item.title}`}
                      >
                        ×
                      </button>
                    </div>
                    <span className="text-[10px] text-neutral-500 font-mono block">{item.sku}</span>
                    <div className="text-[10px] text-neutral-600 mt-0.5">
                      {item.color} • {item.size}
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-neutral-200">
                    <span className="text-xs font-black text-neutral-950">
                      {formatINR(item.price * item.quantity)}
                    </span>
                    <div className="flex items-center border border-neutral-300 rounded-lg bg-white">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(idx, -1)}
                        aria-label="Decrease quantity"
                        className="px-2 py-0.5 text-xs hover:bg-neutral-100 rounded-l cursor-pointer"
                      >
                        -
                      </button>
                      <span className="px-2.5 text-xs font-bold font-mono">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(idx, 1)}
                        aria-label="Increase quantity"
                        className="px-2 py-0.5 text-xs hover:bg-neutral-100 rounded-r cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}

          {items.length > 0 && (
            <div className="pt-3 border-t border-neutral-200 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Your name (optional)"
                  className="px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg"
                />
                <input
                  type="tel"
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="WhatsApp (optional)"
                  className="px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg"
                />
              </div>

              {!isRetail && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={buyerGstin}
                    onChange={(e) => setBuyerGstin(e.target.value)}
                    placeholder="GSTIN (optional)"
                    className="px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg uppercase font-mono"
                  />
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder="Promo (VOLUME5 / FESTIVE10)"
                    className="px-2.5 py-1.5 text-xs border border-neutral-200 rounded-lg uppercase font-mono"
                  />
                </div>
              )}

              {quote.promoApplied && (
                <p className="text-[11px] text-emerald-700 font-semibold">
                  Promo {quote.promoApplied} applied.
                </p>
              )}
              {quote.promoError && (
                <p className="text-[11px] text-amber-700">{quote.promoError}</p>
              )}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-4 sm:p-5 border-t border-neutral-200 bg-neutral-50 space-y-3">
            <div className="space-y-1 text-xs text-neutral-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono font-bold text-neutral-900">{formatINR(quote.subtotal)}</span>
              </div>
              {quote.discountTotal > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Discounts ({quote.discountPct}%)</span>
                  <span className="font-mono">-{formatINR(quote.discountTotal)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Est. GST ({quote.isIntraState ? 'CGST+SGST' : 'IGST'})</span>
                <span className="font-mono">{formatINR(quote.gstTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Est. Freight</span>
                <span className="font-mono">{quote.freightTotal === 0 ? 'FREE' : formatINR(quote.freightTotal)}</span>
              </div>
              <div className="flex justify-between text-base font-black text-neutral-950 pt-2 border-t border-neutral-200">
                <span>Est. Grand Total</span>
                <span className="font-mono">{formatINR(quote.grandTotal)}</span>
              </div>
            </div>

            {submitError && (
              <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 p-2 rounded-lg">
                {submitError}
              </p>
            )}

            {activeCreatedOrder ? (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2 text-xs">
                <p className="font-bold text-emerald-900">
                  {activeCreatedOrder.persisted && activeCreatedOrder.displayId
                    ? `Order ${activeCreatedOrder.displayId} saved!`
                    : 'Quote prepared!'}
                </p>
                {activeCreatedOrder.orderUrl && (
                  <Link
                    href={activeCreatedOrder.orderUrl.replace(/^https?:\/\/[^/]+/, '')}
                    className="block text-emerald-800 underline font-semibold"
                  >
                    Open Printable Proforma / Invoice →
                  </Link>
                )}
                <a
                  href={activeCreatedOrder.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full text-center py-2.5 bg-[#25D366] hover:bg-[#1EBE5A] text-white font-bold rounded-lg"
                >
                  Confirm on WhatsApp →
                </a>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSubmitOrder}
                disabled={submitting}
                className="w-full py-3 bg-neutral-950 hover:bg-neutral-800 disabled:opacity-50 text-white font-bold rounded-xl text-xs sm:text-sm cursor-pointer"
              >
                {submitting
                  ? 'Calculating & Saving...'
                  : isRetail
                  ? 'Generate Order & Confirm'
                  : 'Create Proforma & Submit PO'}
              </button>
            )}

            <div className="flex gap-2">
              <a
                href={directWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 text-center bg-[#25D366] hover:bg-[#1EBE5A] text-white text-xs font-bold py-2 px-3 rounded-lg"
              >
                Direct WhatsApp
              </a>
              <button
                type="button"
                onClick={handleCopy}
                className="bg-white border border-neutral-300 hover:bg-neutral-100 text-neutral-800 text-xs font-bold py-2 px-3 rounded-lg cursor-pointer"
              >
                {copiedQuote ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatedOrder(null);
                  onClearItems();
                }}
                className="text-xs text-rose-600 hover:underline px-2 font-semibold cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
}
