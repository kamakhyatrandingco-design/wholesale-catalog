import Link from 'next/link';
import {
  formatDisplayPhone,
  getBrandMeta,
  getBuildStoreMode,
  getPublicWhatsAppNumber,
} from '../lib/commerce.mjs';

export function generateMetadata() {
  const brand = getBrandMeta(getBuildStoreMode());
  const url = `${brand.siteUrl}/privacy`;
  return {
    title: 'Privacy Policy',
    description: `Privacy Policy for ${brand.fullName} (${brand.legalName}). How buyer contact, order, and GST data are handled.`,
    alternates: { canonical: url },
    openGraph: { title: `Privacy Policy | ${brand.fullName}`, url },
  };
}

export default function PrivacyPolicyPage() {
  const mode = getBuildStoreMode();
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
          <p className="text-xs uppercase tracking-widest text-stone-500 font-semibold mb-2">Legal</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-stone-900 mb-3">
            Privacy Policy
          </h1>
          <p className="text-stone-600">
            Entity: {brand.legalName} ({brand.fullName}) • {brand.siteUrl}
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-bold text-stone-900">1. Data We Collect</h2>
          <p>
            When you register a buyer profile, request a restock, or submit an order/inquiry, we collect only the details you provide: name, phone/WhatsApp number, optional email, city/address, PIN code, business name, and optional GSTIN for tax invoicing.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-bold text-stone-900">2. How We Use It</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Preparing proforma and GST-compliant tax invoices.</li>
            <li>Coordinating dispatch, tracking/LR sharing, and order confirmations over WhatsApp.</li>
            <li>Responding to stock, sizing, and restock requests.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-bold text-stone-900">3. Security &amp; Access Controls</h2>
          <p>
            Customer and order records are stored behind deny-by-default database Row Level Security and accessed strictly through authenticated server routes. Administrative sessions use signed HttpOnly cookies. We never sell or rent customer contact lists.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-bold text-stone-900">4. Browser Storage &amp; Cookies</h2>
          <p>
            We use local storage solely for functional storefront preferences (your active bag/PO draft and saved contact details for convenience). Admin login sets a single HttpOnly session cookie. We do not embed third-party ad trackers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-xl font-bold text-stone-900">5. Data Deletion &amp; Grievance Contact</h2>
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
