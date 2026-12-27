import { getSiteUrl } from './lib/commerce.mjs';

export default function robots() {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/api/admin/', '/order/'],
      },
      {
        userAgent: 'Googlebot-Image',
        allow: ['/', '/images/'],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
