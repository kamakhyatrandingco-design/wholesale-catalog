'use client';

import Link from 'next/link';
import { formatINR } from '@/app/lib/commerce.mjs';

export default function LuxuryNavbar({
  quoteItemCount = 0,
  quoteTotalAmount = 0,
  onOpenCart,
  onOpenAuth,
  onOpenAbout,
  onResetFilters,
  isRetail = false,
}) {
  return (
    <nav className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200/80 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          <button
            type="button"
            onClick={onResetFilters}
            className="flex-shrink-0 cursor-pointer flex flex-col items-start text-left group"
          >
            <span className="flex items-center gap-2">
              <span className="font-serif-display text-2xl sm:text-3xl font-black tracking-tight text-neutral-950 uppercase group-hover:opacity-90">
                {isRetail ? 'KTC' : 'Kamakhya'}
              </span>
              <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 bg-neutral-900 text-white rounded-xs">
                {isRetail ? 'Fashion' : 'Trading Co'}
              </span>
            </span>
            <span className="text-[9px] sm:text-[10px] tracking-widest uppercase font-semibold text-neutral-500 mt-0.5">
              {isRetail
                ? "Curated Ethnic & Festive Apparel"
                : "Women's & Girls' Wholesale Apparel"}
            </span>
          </button>

          <div className="hidden lg:flex items-center space-x-6 text-xs font-bold uppercase tracking-wider text-neutral-600">
            <button
              type="button"
              onClick={onResetFilters}
              className="hover:text-black transition-colors cursor-pointer"
            >
              All Collections
            </button>
            <button
              type="button"
              onClick={onOpenAbout}
              className="hover:text-black transition-colors cursor-pointer"
            >
              {isRetail ? 'About KTC' : 'About Kamakhya'}
            </button>
            <Link href="/terms" className="hover:text-black transition-colors">
              {isRetail ? 'Terms & Returns' : 'Wholesale Terms'}
            </Link>
            <Link href="/privacy" className="hover:text-black transition-colors">
              Privacy
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onOpenAuth}
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border border-neutral-200 transition-colors cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <span className="hidden md:inline">{isRetail ? 'Account' : 'Buyer Account'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              className="relative flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white transition-all shadow-xs active:scale-95 cursor-pointer"
              aria-label={isRetail ? 'Open Shopping Bag' : 'Open Bulk Purchase Order Drawer'}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
              <span className="hidden sm:inline">{isRetail ? 'Bag' : 'Bulk PO'}</span>
              {quoteItemCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-black rounded-md bg-emerald-500 text-black leading-none">
                  {quoteItemCount}
                </span>
              )}
              {quoteTotalAmount > 0 && (
                <span className="hidden xl:inline text-neutral-300 font-mono text-[11px] border-l border-neutral-700 pl-2">
                  {formatINR(quoteTotalAmount)}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
