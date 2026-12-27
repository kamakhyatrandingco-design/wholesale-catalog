import { notFound } from 'next/navigation';
import ProductDetailClient from '@/app/components/catalog/ProductDetailClient';
import { loadCatalogProducts, loadProductBySlug } from '@/app/lib/catalog';
import {
  getBrandMeta,
  getBuildStoreMode,
  getUnitPrice,
  slugifyCategory,
} from '@/app/lib/commerce.mjs';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = await loadProductBySlug(slug);
  if (!product) return { title: 'Product Not Found' };

  const mode = getBuildStoreMode();
  const brand = getBrandMeta(mode);
  const price = getUnitPrice(product, mode);
  const canonicalUrl = `${brand.siteUrl}/products/${product.slug}`;

  return {
    title: product.title,
    description: `${product.title} (${product.fabric}) — ₹${price}${mode === 'wholesale' ? '/pc wholesale' : ''}. ${product.description}`.slice(0, 160),
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${product.title} | ${brand.fullName}`,
      description: product.description || `${product.category} • ${product.fabric}`,
      url: canonicalUrl,
      images: product.image ? [{ url: product.image, alt: product.title }] : [],
    },
  };
}

export default async function ProductPage({ params }) {
  const { slug } = await params;
  const product = await loadProductBySlug(slug);
  if (!product) notFound();

  const allProducts = await loadCatalogProducts();
  const related = allProducts
    .filter((p) => p.slug !== product.slug)
    .sort((a, b) => Number(a.category !== product.category) - Number(b.category !== product.category))
    .slice(0, 4);

  const mode = getBuildStoreMode();
  const brand = getBrandMeta(mode);
  const price = getUnitPrice(product, mode);
  const available = Math.max(0, Number(product.stock || 0) - Number(product.reserved_stock || 0));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: product.title,
        sku: product.sku,
        image: [product.image, product.ai_model_image].filter(Boolean),
        description: product.description,
        category: product.category,
        brand: { '@type': 'Brand', name: brand.fullName },
        offers: {
          '@type': 'Offer',
          url: `${brand.siteUrl}/products/${product.slug}`,
          priceCurrency: 'INR',
          price: String(price),
          availability: available > 0 ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder',
          ...(mode === 'wholesale' ? { eligibleQuantity: { '@type': 'QuantitativeValue', minValue: product.moq } } : {}),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${brand.siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: product.category, item: `${brand.siteUrl}/collections/${slugifyCategory(product.category)}` },
          { '@type': 'ListItem', position: 3, name: product.title },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <ProductDetailClient product={product} relatedProducts={related} />
    </>
  );
}
