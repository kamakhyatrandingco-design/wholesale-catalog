import { loadCatalogProducts } from './lib/catalog';
import { CATEGORIES, getSiteUrl, slugifyCategory } from './lib/commerce.mjs';

export const dynamic = 'force-dynamic';

export default async function sitemap() {
  const siteUrl = getSiteUrl();
  const now = new Date();
  const products = await loadCatalogProducts();

  const staticPages = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${siteUrl}/privacy`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${siteUrl}/terms`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
  ];

  const categoryCounts = new Map();
  for (const p of products) {
    categoryCounts.set(p.category, (categoryCounts.get(p.category) || 0) + 1);
  }

  const collectionPages = CATEGORIES.filter(
    (c) => c !== 'All Collections' && (categoryCounts.get(c) || 0) > 0
  ).map((c) => ({
    url: `${siteUrl}/collections/${slugifyCategory(c)}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const productPages = products.map((p) => ({
    url: `${siteUrl}/products/${p.slug}`,
    lastModified: p.updated_at ? new Date(p.updated_at) : now,
    changeFrequency: 'weekly',
    priority: 0.9,
  }));

  return [...staticPages, ...collectionPages, ...productPages];
}
