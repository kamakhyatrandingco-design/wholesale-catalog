'use client';

import ModalShell from './ui/ModalShell';
import { RETAIL_URL, WHOLESALE_URL } from '@/app/lib/commerce.mjs';

export default function AboutModal({ isOpen, onClose }) {
  return (
    <ModalShell isOpen={isOpen} onClose={onClose} title="About Kamakhya Trading Co">
      <div className="relative bg-white text-neutral-900 rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-neutral-200 z-10 space-y-6 animate-fade-in">
        <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-neutral-950 text-white flex items-center justify-center font-black text-sm">
              KTC
            </div>
            <div>
              <h2 className="text-xl font-black font-serif-display uppercase tracking-tight">
                Kamakhya Trading Co
              </h2>
              <p className="text-xs text-neutral-500 font-semibold">
                Women&apos;s &amp; Girls&apos; Retail &amp; Wholesale Apparel
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-600 cursor-pointer"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <p className="text-sm text-neutral-600 leading-relaxed">
          Kamakhya Trading Co supplies curated ethnic wear, silk sarees, western ensembles, and girls&apos; partywear across India through two dedicated portals — single-piece retail orders on KTC Fashion and bulk MOQ lots on our B2B wholesale portal.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href={RETAIL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="p-4 rounded-xl border border-neutral-200 hover:border-neutral-900 transition-colors space-y-1"
          >
            <div className="text-xs font-black uppercase tracking-wider">Retail Storefront</div>
            <div className="text-[11px] font-mono text-neutral-500 truncate">
              {RETAIL_URL.replace(/^https?:\/\//, '')}
            </div>
            <div className="text-[11px] text-neutral-600">Single pieces • No MOQ</div>
          </a>

          <a
            href={WHOLESALE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="p-4 rounded-xl border border-neutral-200 hover:border-neutral-900 transition-colors space-y-1"
          >
            <div className="text-xs font-black uppercase tracking-wider">Wholesale Portal</div>
            <div className="text-[11px] font-mono text-neutral-500 truncate">
              {WHOLESALE_URL.replace(/^https?:\/\//, '')}
            </div>
            <div className="text-[11px] text-neutral-600">B2B lots • GST proforma invoices</div>
          </a>
        </div>
      </div>
    </ModalShell>
  );
}
