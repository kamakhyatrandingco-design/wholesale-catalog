'use client';

import {
  buildWhatsAppUrl,
  formatDisplayPhone,
  getPublicWhatsAppNumber,
} from '@/app/lib/commerce.mjs';

export default function TopAnnouncement({
  onOpenGuide,
  onOpenAuth,
  isRetail = false,
}) {
  const waNumber = getPublicWhatsAppNumber();
  const displayPhone = formatDisplayPhone(waNumber);

  return (
    <div className="bg-[#0f0f11] text-neutral-300 text-[11px] py-2 px-4 border-b border-neutral-800 tracking-wide">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />
          <span className="font-semibold text-neutral-200 uppercase tracking-wider text-[10px] sm:text-[11px]">
            {isRetail
              ? "KTC Fashion • Curated Women's & Girls' Apparel"
              : "Kamakhya Trading Co • Direct Wholesale Apparel"}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-neutral-400">
          <button
            type="button"
            onClick={onOpenGuide}
            className="hover:text-white transition-colors hover:underline cursor-pointer"
          >
            {isRetail ? 'Shopping Guide' : 'Buyer Guide'}
          </button>

          <button
            type="button"
            onClick={onOpenAuth}
            className="hover:text-amber-300 transition-colors hover:underline cursor-pointer"
          >
            {isRetail ? 'Customer Account' : 'Buyer Account'}
          </button>

          <a
            href={buildWhatsAppUrl(waNumber)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald-400 hover:text-emerald-300 font-bold transition-colors"
          >
            WhatsApp: {displayPhone}
          </a>
        </div>
      </div>
    </div>
  );
}
