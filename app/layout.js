import { Geist, Geist_Mono, Playfair_Display } from 'next/font/google';
import './globals.css';
import {
  formatDisplayPhone,
  getBrandMeta,
  getBuildStoreMode,
  getPublicWhatsAppNumber,
} from './lib/commerce.mjs';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const playfairDisplay = Playfair_Display({
  variable: '--font-serif',
  subsets: ['latin'],
});

export function generateMetadata() {
  const mode = getBuildStoreMode();
  const brand = getBrandMeta(mode);
  const ogImage =
    'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&q=80&w=1200';

  return {
    metadataBase: new URL(brand.siteUrl),
    title: {
      default: brand.title,
      template: `%s | ${brand.fullName}`,
    },
    description: brand.description,
    icons: {
      icon: '/icon.svg',
      apple: '/icon.svg',
    },
    authors: [{ name: brand.legalName }],
    creator: brand.legalName,
    publisher: brand.legalName,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    alternates: {
      canonical: brand.siteUrl,
    },
    openGraph: {
      title: brand.title,
      description: brand.description,
      url: brand.siteUrl,
      siteName: brand.fullName,
      images: [{ url: ogImage, width: 1200, height: 630, alt: brand.fullName }],
      locale: 'en_IN',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: brand.title,
      description: brand.description,
      images: [ogImage],
    },
    ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || mode === 'retail'
      ? {
          verification: {
            google:
              process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ||
              'CuCHH5CkANeImGaxE_wYeGO_j9SZpOti2ZPOHd379YA',
          },
        }
      : {}),
  };
}

export default function RootLayout({ children }) {
  const mode = getBuildStoreMode();
  const brand = getBrandMeta(mode);
  const phone = formatDisplayPhone(getPublicWhatsAppNumber());

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${brand.siteUrl}/#organization`,
        name: brand.fullName,
        legalName: brand.legalName,
        url: brand.siteUrl,
        logo: `${brand.siteUrl}/icon.svg`,
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: phone.replace(/\s+/g, ''),
          contactType: 'sales',
          areaServed: 'IN',
          availableLanguage: ['en', 'hi'],
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${brand.siteUrl}/#website`,
        url: brand.siteUrl,
        name: brand.fullName,
        description: brand.description,
        publisher: { '@id': `${brand.siteUrl}/#organization` },
      },
    ],
  };

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${playfairDisplay.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#FBFBFB] text-neutral-900 selection:bg-neutral-900 selection:text-white">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
        {children}
      </body>
    </html>
  );
}
