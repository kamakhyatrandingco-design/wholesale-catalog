'use client';

import { buildWhatsAppUrl, getPublicWhatsAppNumber } from '@/app/lib/commerce.mjs';

export default function MobileBottomDock({
  quoteItemCount = 0,
  onOpenCart,
  onOpenAuth,
  onScrollToCatalog,
  isRetail = false,
}) {
  const waUrl = buildWhatsAppUrl(
    getPublicWhatsAppNumber(),
    isRetail
      ? 'Namaste KTC Fashion! I want to inquire about your collection.'
      : 'Namaste Kamakhya Trading Co! I want to inquire about wholesale lots.'
  );

  return (
    <aside
      aria-label="Mobile quick actions"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-neutral-200/90 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] py-2 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-center justify-around gap-1 text-[10px] font-bold text-neutral-600">
        <button
          type="button"
          onClick={onScrollToCatalog}
          className="flex flex-col items-center justify-center p-1.5 rounded-lg hover:text-black flex-1 cursor-pointer"
        >
          <svg className="w-5 h-5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          <span>Catalog</span>
        </button>

        <button
          type="button"
          onClick={onOpenAuth}
          className="flex flex-col items-center justify-center p-1.5 rounded-lg text-neutral-700 hover:text-black flex-1 cursor-pointer"
        >
          <svg className="w-5 h-5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          <span>Account</span>
        </button>

        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center justify-center p-1.5 rounded-lg text-emerald-600 hover:text-emerald-700 flex-1"
        >
          <svg className="w-5 h-5 mb-0.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <span>WhatsApp</span>
        </a>

        <button
          type="button"
          onClick={onOpenCart}
          className="relative flex flex-col items-center justify-center p-1.5 px-3 rounded-xl bg-neutral-950 text-white font-bold flex-1 shadow-sm cursor-pointer"
        >
          <div className="relative">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
            {quoteItemCount > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-emerald-500 text-black text-[9px] font-black min-w-4 h-4 px-1 rounded-md flex items-center justify-center">
                {quoteItemCount}
              </span>
            )}
          </div>
          <span className="text-[9px] mt-0.5">{isRetail ? 'Bag' : 'Bulk PO'}</span>
        </button>
      </div>
    </aside>
  );
}
