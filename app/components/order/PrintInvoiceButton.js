'use client';

export default function PrintInvoiceButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print px-4 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-bold cursor-pointer"
    >
      Print / Save PDF
    </button>
  );
}
