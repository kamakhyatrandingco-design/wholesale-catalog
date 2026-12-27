import Link from 'next/link';
import {
  formatDisplayPhone,
  getBrandMeta,
  getBuildStoreMode,
  getPublicWhatsAppNumber,
} from '../lib/commerce.mjs';

export function generateMetadata() {
  const mode = getBuildStoreMode();
  const brand = getBrandMeta(mode);
  const url = `${brand.siteUrl}/terms`;
  return {
    title: mode === 'retail' ? 'Terms of Service & Returns' : 'Wholesale Terms & Conditions',
    description:
      mode === 'retail'
        ? `Consumer terms, shipping, and return/replacement guidelines for ${brand.fullName}.`
        : `Commercial B2B wholesale terms, MOQs, GST invoicing, and dispatch policies for ${brand.legalName}.`,
    alternates: { canonical: url },
    openGraph: { title: `Terms | ${brand.fullName}`, url },
  };
}

export default function TermsPage() {
  const mode = getBuildStoreMode();
  const isRetail = mode === 'retail';
  const brand = getBrandMeta(mode);
  const phone = formatDisplayPhone(getPublicWhatsAppNumber());
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || '';
  const address = process.env.NEXT_PUBLIC_BUSINESS_ADDRESS || 'India';

  return (
    <div className="min-h-screen bg-[#FDFCFB] text-stone-900 font-sans">
      <header className="border-b border-stone-200 bg-white/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="font-serif font-black text-xl tracking-wider text-black">
            {brand.shortName}{' '}
            <span className="font-sans text-xs font-light tracking-widest text-stone-500 uppercase">
              {brand.badge}
            </span>
          </Link>
          <Link
            href="/"
            className="text-xs font-semibold uppercase tracking-wider text-stone-700 hover:text-black px-3 py-1.5 rounded-md border border-stone-200 hover:border-black"
          >
            ← Back to Storefront
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8 text-sm leading-relaxed text-stone-700">
        <div className="border-b border-stone-200 pb-6">
          <p className="text-xs uppercase tracking-widest text-stone-500 font-semibold mb-2">
            {isRetail ? 'Consumer Policy' : 'Commercial B2B Policy'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-stone-900 mb-3">
            {isRetail ? 'Terms of Service, Shipping & Returns' : 'Wholesale Trade Terms & Conditions'}
          </h1>
          <p className="text-stone-600">
            Entity: {brand.legalName} ({brand.fullName}) • {brand.siteUrl}
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-bold text-stone-900">1. Ordering &amp; Minimum Quantities</h2>
          <p>
            {isRetail
              ? 'All items on KTC Fashion are available for single-piece retail purchase with no minimum order quantity. Orders are confirmed via WhatsApp before payment and dispatch.'
              : 'Wholesale pricing applies to lot orders meeting the per-SKU MOQ displayed on each listing. Final stock availability and pricing are confirmed on the formal proforma invoice.'}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-bold text-stone-900">2. Pricing &amp; GST (India)</h2>
          <p>
            Tax is calculated per piece on post-discount taxable value in accordance with India&apos;s Notification No. 9/2025-Central Tax (Rate) (effective September 22, 2025): 5% GST on unstitched sarees/fabrics; for readymade apparel, 5% up to ₹2,500 per piece and 18% above ₹2,500 per piece.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-bold text-stone-900">3. Dispatch &amp; Logistics</h2>
          <p>
            {isRetail
              ? 'Ready-stock retail orders are dispatched within 24–48 hours and typically delivered in 4–7 working days with tracking shared over WhatsApp.'
              : 'Ready-stock wholesale lots are dispatched within 24–48 hours of confirmed payment via commercial transport partners (e.g., V-Trans, TCI Freight, SafeXpress, Delhivery, BlueDart). Lorry Receipt (LR/Bilty) details are shared on WhatsApp.'}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-bold text-stone-900">4. Returns, Replacements &amp; Defects</h2>
          <p>
            {isRetail
              ? 'For defective, damaged, or wrong-item retail deliveries, report the issue within 48 hours of delivery with a continuous unboxing video to arrange a replacement or refund in line with applicable Indian consumer protection rules.'
              : 'For B2B wholesale lots, goods supplied in sound merchantable condition are generally non-returnable; manufacturing defects or transit shortages reported within 48 hours of delivery with an uncut unboxing video will be reviewed for replacement or credit note.'}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-bold text-stone-900">5. Contact</h2>
          <div className="bg-stone-50 border border-stone-200 p-5 rounded-xl text-xs space-y-1 text-stone-800">
            <p><strong>Entity:</strong> {brand.legalName} ({brand.fullName})</p>
            <p><strong>Address:</strong> {address}</p>
            <p><strong>WhatsApp / Phone:</strong> {phone}</p>
            {email && <p><strong>Email:</strong> {email}</p>}
            <p><strong>Portal:</strong> {brand.siteUrl}</p>
          </div>
        </section>
      </main>
    </div>
  );
}
