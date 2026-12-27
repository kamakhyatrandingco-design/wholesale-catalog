import { notFound } from 'next/navigation';
import Storefront from '@/app/Storefront';
import { loadCatalogProducts } from '@/app/lib/catalog';
import {
  categoryFromSlug,
  getBrandMeta,
  getBuildStoreMode,
} from '@/app/lib/commerce.mjs';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const category = categoryFromSlug(slug);
  if (!category) return { title: 'Collection Not Found' };

  const mode = getBuildStoreMode();
  const brand = getBrandMeta(mode);
  const url = `${brand.siteUrl}/collections/${slug}`;
  return {
    title: `${category} Collection`,
    description: `Browse ${category} from ${brand.fullName}. ${brand.description}`,
    alternates: { canonical: url },
    openGraph: { title: `${category} | ${brand.fullName}`, url },
  };
}

export default async function CollectionPage({ params }) {
  const { slug } = await params;
  const category = categoryFromSlug(slug);
  if (!category) notFound();

  const products = await loadCatalogProducts();
  return <Storefront products={products} initialCategory={category} />;
}
