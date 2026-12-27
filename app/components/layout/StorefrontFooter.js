'use client';

import Link from 'next/link';
import {
  buildWhatsAppUrl,
  formatDisplayPhone,
  getPublicWhatsAppNumber,
} from '@/app/lib/commerce.mjs';

export default function StorefrontFooter({
  onOpenGuide,
  onOpenAuth,
  onOpenAbout,
  isRetail = false,
}) {
  const waNumber = getPublicWhatsAppNumber();
  const displayPhone = formatDisplayPhone(waNumber);
  const waUrl = buildWhatsAppUrl(
    waNumber,
    isRetail
      ? 'Namaste KTC Fashion! I would like help with an order.'
      : 'Namaste Kamakhya Trading Co! I want to discuss wholesale lots.'
  );

  return (
    <footer className="bg-[#0c0c0e] text-neutral-400 text-xs border-t border-neutral-800/90 pt-14 pb-24 md:pb-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 pb-10 border-b border-neutral-800/80">
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-neutral-200 uppercase tracking-wider">
              {isRetail ? 'Single-Piece Ordering' : 'Wholesale Lot Pricing'}
            </h4>
            <p className="leading-relaxed">
              {isRetail
                ? 'Order individual designs with zero minimum quantity requirement.'
                : 'Transparent per-piece wholesale rates and MOQs listed on every product.'}
            </p>
          </div>
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-neutral-200 uppercase tracking-wider">
              Protective Packaging
            </h4>
            <p className="leading-relaxed">
              {isRetail
                ? 'Inspected and securely packed for doorstep delivery.'
                : 'Reinforced water-resistant bale packing for interstate transit.'}
            </p>
          </div>
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-neutral-200 uppercase tracking-wider">
              {isRetail ? 'Pan-India Shipping' : 'Commercial Freight'}
            </h4>
            <p className="leading-relaxed">
              {isRetail
                ? 'Dispatched in 24–48 hrs with delivery in 4–7 working days and tracking on WhatsApp.'
                : 'Dispatched via V-Trans, TCI Freight, SafeXpress, Delhivery, or BlueDart with LR slip on WhatsApp.'}
            </p>
          </div>
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-neutral-200 uppercase tracking-wider">
              GST Compliant Billing
            </h4>
            <p className="leading-relaxed">
              India Sep 2025 apparel slabs: 5% unstitched sarees/fabrics; readymade 5% ≤ ₹2,500/pc, 18% &gt; ₹2,500/pc (post-discount).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2">
              <span className="font-serif-display text-2xl font-black text-white uppercase">
                {isRetail ? 'KTC' : 'Kamakhya'}
              </span>
              <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 bg-neutral-800 text-white rounded-xs">
                {isRetail ? 'Fashion' : 'Trading Co'}
              </span>
            </div>
            <p className="leading-relaxed max-w-md">
              {isRetail
                ? "Curated women's and girls' ethnic wear, festive sarees, western silhouettes, and celebration apparel delivered across India."
                : "B2B wholesale apparel sourcing for boutiques, retailers, and regional stockists across India."}
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <h5 className="text-xs font-bold uppercase tracking-wider text-neutral-200">
              Navigation
            </h5>
            <ul className="space-y-2">
              <li>
                <button type="button" onClick={onOpenAbout} className="hover:text-white cursor-pointer">
                  {isRetail ? 'About KTC Fashion' : 'About Kamakhya'}
                </button>
              </li>
              <li>
                <button type="button" onClick={onOpenGuide} className="hover:text-white cursor-pointer">
                  {isRetail ? 'Shopping Guide' : 'Buyer Guide'}
                </button>
              </li>
              <li>
                <button type="button" onClick={onOpenAuth} className="hover:text-white cursor-pointer">
                  {isRetail ? 'Customer Account' : 'Buyer Account'}
                </button>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white">
                  {isRetail ? 'Terms & Returns' : 'Wholesale Terms'}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white">
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h5 className="text-xs font-bold uppercase tracking-wider text-neutral-200">
              {isRetail ? 'Order Concierge' : 'Wholesale Trade Desk'}
            </h5>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-colors"
            >
              <span>WhatsApp: {displayPhone}</span>
            </a>
          </div>
        </div>

        <div className="pt-6 border-t border-neutral-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-neutral-500">
          <span>
            &copy; 2026 {isRetail ? 'KTC Fashion' : 'Kamakhya Trading Co'}. All rights reserved.
          </span>
          <span>{isRetail ? 'Direct Retail Storefront' : 'B2B Wholesale Portal'}</span>
        </div>
      </div>
    </footer>
  );
}
