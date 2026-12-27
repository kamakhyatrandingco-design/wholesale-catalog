import Storefront from './Storefront';
import { loadCatalogProducts } from './lib/catalog';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const products = await loadCatalogProducts();
  return <Storefront products={products} />;
}
