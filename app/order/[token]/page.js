import Link from 'next/link';
import { notFound } from 'next/navigation';
import PrintInvoiceButton from '@/app/components/order/PrintInvoiceButton';
import {
  buildWhatsAppUrl,
  formatDisplayPhone,
  formatINR,
  getPublicWhatsAppNumber,
} from '@/app/lib/commerce.mjs';
import { getDbOrderByToken } from '@/app/lib/db';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Order Summary & Proforma Invoice',
  robots: { index: false, follow: false },
};

export default async function OrderTrackingPage({ params }) {
  const { token } = await params;
  const order = await getDbOrderByToken(token);
  if (!order) notFound();

  const customer = order.customer_snapshot || {};
  const isWholesale = order.purchase_mode === 'wholesale';
  const sellerGstin = process.env.NEXT_PUBLIC_BUSINESS_GSTIN || 'Configured on final tax invoice';
  const sellerAddress = process.env.NEXT_PUBLIC_BUSINESS_ADDRESS || 'India';
  const waPhone = getPublicWhatsAppNumber();

  return (
    <div className="min-h-screen bg-[#FBFBFB] text-neutral-900 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="no-print flex items-center justify-between">
          <Link href="/" className="text-xs font-bold text-neutral-600 hover:text-neutral-950">
            ← Back to Storefront
          </Link>
          <div className="flex items-center gap-2">
            <a
              href={buildWhatsAppUrl(
                waPhone,
                `Namaste! Checking status for order ${order.display_id}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-lg bg-[#25D366] text-white text-xs font-bold"
            >
              WhatsApp Support
            </a>
            <PrintInvoiceButton />
          </div>
        </div>

        <article className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-10 shadow-xs space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-neutral-200 pb-6">
            <div>
              <h1 className="font-serif-display text-2xl font-black uppercase">
                {isWholesale ? 'Kamakhya Trading Co' : 'KTC Fashion'}
              </h1>
              <p className="text-xs text-neutral-500 mt-1">
                {isWholesale ? 'Proforma Invoice / Wholesale Purchase Order' : 'Retail Order Summary'}
              </p>
              <p className="text-[11px] text-neutral-500 mt-1">
                GSTIN: {sellerGstin} • {sellerAddress}
              </p>
              <p className="text-[11px] text-neutral-500">
                WhatsApp: {formatDisplayPhone(waPhone)}
              </p>
            </div>
            <div className="text-left sm:text-right text-xs space-y-1">
              <div className="font-mono font-black text-base">{order.display_id}</div>
              <div className="inline-block px-2.5 py-0.5 rounded-full bg-neutral-100 border border-neutral-200 font-bold uppercase text-[10px]">
                {String(order.status || '').replace(/_/g, ' ')}
              </div>
              <div className="text-neutral-500">
                Date: {new Date(order.created_at).toLocaleDateString('en-IN')}
              </div>
              <div className="text-neutral-500">
                Payment: {String(order.payment_status || 'pending').replace(/_/g, ' ')}
              </div>
            </div>
          </div>

          {(customer.name || customer.business_name || customer.phone) && (
            <div className="bg-neutral-50 rounded-xl border border-neutral-200 p-4 text-xs grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <span className="text-neutral-500 block">Buyer</span>
                <span className="font-bold">
                  {customer.business_name || customer.name || 'Guest Buyer'}
                </span>
                {customer.business_name && customer.name && (
                  <span className="block text-neutral-600">{customer.name}</span>
                )}
              </div>
              <div>
                <span className="text-neutral-500 block">Contact / GSTIN</span>
                {customer.phone && <span className="font-mono block">{customer.phone}</span>}
                {customer.city && <span className="block text-neutral-600">{customer.city}</span>}
                {customer.gstin && <span className="font-mono block">GSTIN: {customer.gstin}</span>}
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 text-[10px] uppercase tracking-wider text-neutral-500">
                  <th className="py-2 pr-3">Item / HSN</th>
                  <th className="py-2 px-2">Variant</th>
                  <th className="py-2 px-2 text-right">Qty</th>
                  <th className="py-2 px-2 text-right">Rate</th>
                  <th className="py-2 px-2 text-right">Taxable</th>
                  <th className="py-2 px-2 text-right">GST</th>
                  <th className="py-2 pl-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {(order.items || []).map((it) => (
                  <tr key={it.id}>
                    <td className="py-3 pr-3">
                      <div className="font-bold text-neutral-900">{it.title}</div>
                      <div className="text-[10px] text-neutral-500 font-mono">
                        {it.sku} • HSN {it.hsn_code}
                      </div>
                    </td>
                    <td className="py-3 px-2 text-neutral-600">
                      {it.color} / {it.size}
                    </td>
                    <td className="py-3 px-2 text-right font-mono">{it.quantity}</td>
                    <td className="py-3 px-2 text-right font-mono">{formatINR(it.unit_price)}</td>
                    <td className="py-3 px-2 text-right font-mono">{formatINR(it.taxable_amount)}</td>
                    <td className="py-3 px-2 text-right font-mono">
                      {it.gst_rate}% ({formatINR(it.gst_amount)})
                    </td>
                    <td className="py-3 pl-2 text-right font-mono font-bold">
                      {formatINR(it.line_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <div className="w-full sm:w-80 space-y-2 text-xs">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span className="font-mono">{formatINR(order.subtotal)}</span>
              </div>
              {Number(order.discount_total) > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Discounts / Rebates</span>
                  <span className="font-mono">-{formatINR(order.discount_total)}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-700">
                <span>Taxable Value</span>
                <span className="font-mono">{formatINR(order.taxable_total)}</span>
              </div>
              {Number(order.igst_total) > 0 ? (
                <div className="flex justify-between text-neutral-600">
                  <span>IGST</span>
                  <span className="font-mono">{formatINR(order.igst_total)}</span>
                </div>
              ) : (
                <>
                  <div className="flex justify-between text-neutral-600">
                    <span>CGST</span>
                    <span className="font-mono">{formatINR(order.cgst_total)}</span>
                  </div>
                  <div className="flex justify-between text-neutral-600">
                    <span>SGST</span>
                    <span className="font-mono">{formatINR(order.sgst_total)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-neutral-600">
                <span>Freight</span>
                <span className="font-mono">
                  {Number(order.freight_total) === 0 ? 'FREE' : formatINR(order.freight_total)}
                </span>
              </div>
              <div className="flex justify-between text-base font-black border-t border-neutral-200 pt-2">
                <span>Grand Total</span>
                <span className="font-mono">{formatINR(order.grand_total)}</span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-neutral-500 border-t border-neutral-200 pt-4">
            GST computed per piece on post-discount taxable value under Notification No. 9/2025-Central Tax (Rate)
            (effective Sep 22, 2025: 5% unstitched sarees/fabrics; readymade apparel 5% ≤ ₹2,500/pc, 18% &gt; ₹2,500/pc).
            Final invoice confirmation is issued upon dispatch.
          </p>
        </article>
      </div>
    </div>
  );
}
