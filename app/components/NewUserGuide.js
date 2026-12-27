'use client';

import { useState } from 'react';
import ModalShell from './ui/ModalShell';
import { formatDisplayPhone, getPublicWhatsAppNumber } from '@/app/lib/commerce.mjs';

export default function NewUserGuide({ isOpen, onClose, isRetail = false }) {
  const [activeStep, setActiveStep] = useState(0);
  const phone = formatDisplayPhone(getPublicWhatsAppNumber());

  const steps = isRetail
    ? [
        {
          step: 1,
          title: 'Browse Curated Designs',
          description: 'Filter by category, fabric, or natural language search (e.g., "Silk saree").',
        },
        {
          step: 2,
          title: 'Select Color & Size',
          description: 'Check available colors, sizes, and HSN/GST details on any product page.',
        },
        {
          step: 3,
          title: 'Add to Bag & Confirm',
          description: `Submit your order summary to get a shareable receipt link and confirm directly on WhatsApp (${phone}).`,
        },
        {
          step: 4,
          title: 'Tracked Dispatch',
          description: 'Ready stock dispatches in 24–48 hrs with delivery in 4–7 working days.',
        },
      ]
    : [
        {
          step: 1,
          title: 'Explore Lots & Line-Sheet',
          description: 'Switch between Grid and Line-Sheet view to compare rates, fabrics, and MOQs.',
        },
        {
          step: 2,
          title: 'Assemble Your Bulk PO',
          description: 'Quantities enforce per-SKU MOQs. Reach 50+ pcs for free freight and 100+ pcs for an extra 3% rebate.',
        },
        {
          step: 3,
          title: 'GST Proforma Calculation',
          description: 'India Sep 2025 slabs applied post-discount per piece: 5% unstitched sarees/fabrics; readymade 5% ≤ ₹2,500, 18% > ₹2,500.',
        },
        {
          step: 4,
          title: 'Dispatch & LR Slip',
          description: `Confirm payment with our trade desk (${phone}). Lorry Receipt (LR/Bilty) is shared via WhatsApp upon dispatch.`,
        },
      ];

  const current = steps[activeStep] || steps[0];

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={isRetail ? 'Shopping Guide' : 'B2B Buyer Guide'}
    >
      <div className="relative bg-white rounded-2xl max-w-xl w-full p-6 sm:p-8 shadow-2xl z-10 border border-neutral-200 animate-fade-in">
        <div className="flex items-center justify-between pb-4 border-b border-neutral-100 mb-5">
          <h2 className="text-lg font-black uppercase tracking-tight">
            {isRetail ? 'Shopping Guide' : 'Wholesale Buyer Guide'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-neutral-100 hover:bg-neutral-200 cursor-pointer"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 mb-5">
          {steps.map((s, idx) => (
            <button
              key={s.step}
              type="button"
              onClick={() => setActiveStep(idx)}
              className={`p-2 rounded-lg text-left border text-[11px] font-bold cursor-pointer ${
                activeStep === idx
                  ? 'bg-neutral-950 text-white border-neutral-950'
                  : 'bg-neutral-50 text-neutral-600 border-neutral-200'
              }`}
            >
              Step {s.step}
            </button>
          ))}
        </div>

        <div className="bg-neutral-50 p-5 rounded-xl border border-neutral-200 mb-6 space-y-2">
          <h3 className="text-base font-black text-neutral-950">
            {current.step}. {current.title}
          </h3>
          <p className="text-xs text-neutral-600 leading-relaxed">{current.description}</p>
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActiveStep((p) => Math.max(0, p - 1))}
            disabled={activeStep === 0}
            className="text-xs font-bold text-neutral-600 hover:text-black disabled:opacity-30 cursor-pointer"
          >
            ← Previous
          </button>
          {activeStep < steps.length - 1 ? (
            <button
              type="button"
              onClick={() => setActiveStep((p) => p + 1)}
              className="px-4 py-2 bg-neutral-950 text-white text-xs font-bold rounded-lg cursor-pointer"
            >
              Next →
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-neutral-950 text-white text-xs font-bold rounded-lg cursor-pointer"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
