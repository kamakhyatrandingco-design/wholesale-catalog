'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import TopAnnouncement from './components/layout/TopAnnouncement';
import LuxuryNavbar from './components/layout/LuxuryNavbar';
import MobileBottomDock from './components/layout/MobileBottomDock';
import StorefrontFooter from './components/layout/StorefrontFooter';
import EditorialHero from './components/catalog/EditorialHero';
import CatalogControlBar from './components/catalog/CatalogControlBar';
import ProductCard from './components/catalog/ProductCard';
import WholesaleLineSheet from './components/catalog/WholesaleLineSheet';
import ProductQuickView from './components/catalog/ProductQuickView';
import BulkPoDrawer from './components/order/BulkPoDrawer';
import AiChatbot from './components/AiChatbot';
import UserAuthModal from './components/UserAuthModal';
import NewUserGuide from './components/NewUserGuide';
import AboutModal from './components/AboutModal';
import {
  CATEGORIES,
  buildWhatsAppUrl,
  formatINR,
  getPublicWhatsAppNumber,
  getUnitPrice,
  parseSearchQuery,
} from './lib/commerce.mjs';
import { useIsRetail } from './lib/platform';

const CART_STORAGE_KEY = 'ktc_quote_bag_v1';

export default function Storefront({ products = [], initialCategory = 'All Collections' }) {
  const isRetail = useIsRetail();
  const mode = isRetail ? 'retail' : 'wholesale';

  const [selectedColors, setSelectedColors] = useState({});
  const [selectedSizes, setSelectedSizes] = useState({});
  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [sortBy, setSortBy] = useState('default');

  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [quoteItems, setQuoteItems] = useState([]);
  const [bagHydrated, setBagHydrated] = useState(false);
  const [isQuoteDrawerOpen, setIsQuoteDrawerOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [restockProduct, setRestockProduct] = useState(null);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);

  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const recognitionRef = useRef(null);

  // Hydrate persisted bag safely after mount (zero SSR hydration mismatch)
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem(CART_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setQuoteItems(parsed);
        }
      } catch {}
      setBagHydrated(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!bagHydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(quoteItems));
    } catch {}
  }, [quoteItems, bagHydrated]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort?.();
    };
  }, []);

  const startVoiceSearch = () => {
    setVoiceError('');
    if (isVoiceListening) {
      recognitionRef.current?.stop?.();
      setIsVoiceListening(false);
      return;
    }

    const SpeechRecognition =
      typeof window !== 'undefined'
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;
    if (!SpeechRecognition) {
      setVoiceError('Voice search is supported in Chrome, Edge, and Safari.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;
      setIsVoiceListening(true);

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) setSearchQuery(transcript);
        setIsVoiceListening(false);
      };
      recognition.onerror = () => setIsVoiceListening(false);
      recognition.onend = () => setIsVoiceListening(false);
      recognition.start();
    } catch {
      setIsVoiceListening(false);
    }
  };

  // Build dynamic quick search chips guaranteed to match real products
  const quickChips = useMemo(() => {
    const chips = new Set();
    for (const p of products.slice(0, 6)) {
      if (p.category) chips.add(p.category);
      if (p.fabric) chips.add(p.fabric);
      if (p.sizes?.[0]) chips.add(p.sizes[0]);
    }
    return Array.from(chips).slice(0, 5);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const parsed = parseSearchQuery(searchQuery);

    const list = products.filter((product) => {
      const matchesCategory =
        activeCategory === 'All Collections' ||
        String(product.category || '').toLowerCase() === activeCategory.toLowerCase();
      const matchesParsedCategory =
        !parsed.category ||
        String(product.category || '').toLowerCase() === parsed.category.toLowerCase();
      const matchesPrice = getUnitPrice(product, mode) <= parsed.maxPrice;

      if (!matchesCategory || !matchesParsedCategory || !matchesPrice) return false;
      if (parsed.keywords.length === 0) return true;

      const colorNames = (product.color_variants || []).map((c) => c.color_name).join(' ');
      const haystack = `${product.title || ''} ${product.sku || ''} ${product.category || ''} ${product.fabric || ''} ${(product.sizes || []).join(' ')} ${colorNames}`.toLowerCase();
      return parsed.keywords.every((kw) => haystack.includes(kw));
    });

    if (sortBy === 'price-low') {
      list.sort((a, b) => getUnitPrice(a, mode) - getUnitPrice(b, mode));
    } else if (sortBy === 'price-high') {
      list.sort((a, b) => getUnitPrice(b, mode) - getUnitPrice(a, mode));
    } else if (sortBy === 'moq-low' && !isRetail) {
      list.sort((a, b) => (a.moq || 1) - (b.moq || 1));
    }

    return list;
  }, [products, searchQuery, activeCategory, mode, sortBy, isRetail]);

  // Strictly immutable cart updates (safe in React 19 Strict Mode)
  const addToQuote = (product, e) => {
    if (e?.stopPropagation) e.stopPropagation();
    const isWholesaleMode = !isRetail;
    const activeColorIndex = selectedColors[product.id] || 0;
    const colors = product.color_variants || [];
    const color = product.selectedColor || colors[activeColorIndex]?.color_name || 'Standard';
    const size = product.selectedSize || selectedSizes[product.id] || product.sizes?.[0] || 'Free Size';
    const unitPrice = getUnitPrice(product, mode);
    const qtyToAdd = isRetail
      ? Math.max(1, Number(product.customQty || 1))
      : Math.max(1, Number(product.customQty || product.moq || 1));

    setQuoteItems((prev) => {
      const idx = prev.findIndex(
        (item) =>
          item.id === product.id &&
          item.color === color &&
          item.size === size &&
          item.isWholesale === isWholesaleMode
      );
      if (idx > -1) {
        return prev.map((item, i) =>
          i === idx ? { ...item, quantity: item.quantity + qtyToAdd } : item
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          title: product.title,
          sku: product.sku,
          hsn_code: product.hsn_code || '6204',
          is_unstitched: Boolean(product.is_unstitched),
          wholesale_price: product.wholesale_price,
          retail_price: product.retail_price,
          image: product.image || colors[activeColorIndex]?.image || '',
          color,
          size,
          price: unitPrice,
          quantity: qtyToAdd,
          isWholesale: isWholesaleMode,
          moq: isRetail ? 1 : Math.max(1, Number(product.moq || 1)),
        },
      ];
    });

    setIsQuoteDrawerOpen(true);
  };

  const updateQuoteQuantity = (index, delta) => {
    setQuoteItems((prev) => {
      const item = prev[index];
      if (!item) return prev;
      const step = isRetail || !item.isWholesale ? 1 : Math.min(5, item.moq || 5);
      const nextQty = item.quantity + delta * step;
      if (nextQty <= 0) {
        return prev.filter((_, i) => i !== index);
      }
      const floorQty = isRetail || !item.isWholesale ? 1 : Math.max(1, item.moq || 1);
      if (delta < 0 && nextQty < floorQty) {
        return prev.filter((_, i) => i !== index);
      }
      return prev.map((it, i) => (i === index ? { ...it, quantity: nextQty } : it));
    });
  };

  const removeQuoteItem = (index) => {
    setQuoteItems((prev) => prev.filter((_, i) => i !== index));
  };

  const totalQuoteAmount = quoteItems.reduce(
    (acc, item) => acc + item.quantity * item.price,
    0
  );

  const resetAllFilters = () => {
    setActiveCategory('All Collections');
    setSearchQuery('');
    setSortBy('default');
  };

  const scrollToCatalog = () => {
    document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FBFBFB] font-sans text-neutral-900 relative selection:bg-neutral-900 selection:text-white">
      <TopAnnouncement
        onOpenGuide={() => setIsGuideOpen(true)}
        onOpenAuth={() => {
          setRestockProduct(null);
          setIsAuthModalOpen(true);
        }}
        isRetail={isRetail}
      />

      <LuxuryNavbar
        quoteItemCount={quoteItems.length}
        quoteTotalAmount={totalQuoteAmount}
        onOpenCart={() => setIsQuoteDrawerOpen(true)}
        onOpenAuth={() => {
          setRestockProduct(null);
          setIsAuthModalOpen(true);
        }}
        onOpenAbout={() => setIsAboutModalOpen(true)}
        onResetFilters={resetAllFilters}
        isRetail={isRetail}
      />

      <EditorialHero
        products={products}
        onExploreCatalog={scrollToCatalog}
        onSelectCategory={(cat) => {
          setActiveCategory(cat);
          scrollToCatalog();
        }}
        isRetail={isRetail}
      />

      <CatalogControlBar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        isVoiceListening={isVoiceListening}
        voiceError={voiceError}
        onStartVoiceSearch={startVoiceSearch}
        categories={CATEGORIES}
        activeCategory={activeCategory}
        setActiveCategory={setActiveCategory}
        viewMode={viewMode}
        setViewMode={setViewMode}
        sortBy={sortBy}
        setSortBy={setSortBy}
        quickChips={quickChips}
        totalResults={filteredProducts.length}
        onResetFilters={resetAllFilters}
        isRetail={isRetail}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {filteredProducts.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-3xl border border-neutral-200/90 p-8 shadow-xs space-y-3">
            <h3 className="font-serif-display text-2xl font-bold text-neutral-950">
              No garments matched your filter
            </h3>
            <p className="text-neutral-500 text-xs max-w-md mx-auto">
              Clear your search or select another category to view all available designs.
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-6 py-3 bg-neutral-950 text-white text-xs font-bold rounded-xl hover:bg-neutral-800 cursor-pointer"
            >
              Show All Designs
            </button>
          </div>
        ) : viewMode === 'linesheet' ? (
          <WholesaleLineSheet
            products={filteredProducts}
            onAddToQuote={addToQuote}
            onQuickView={(p) => setQuickViewProduct(p)}
            isRetail={isRetail}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                selectedColorIndex={selectedColors[product.id] || 0}
                onSelectColor={(id, idx) => setSelectedColors((prev) => ({ ...prev, [id]: idx }))}
                selectedSize={selectedSizes[product.id]}
                onSelectSize={(id, size) => setSelectedSizes((prev) => ({ ...prev, [id]: size }))}
                onQuickView={(p) => setQuickViewProduct(p)}
                onAddToQuote={addToQuote}
                onRestockRequest={(p) => {
                  setRestockProduct(p);
                  setIsAuthModalOpen(true);
                }}
                isRetail={isRetail}
              />
            ))}
          </div>
        )}
      </main>

      <StorefrontFooter
        onOpenGuide={() => setIsGuideOpen(true)}
        onOpenAuth={() => {
          setRestockProduct(null);
          setIsAuthModalOpen(true);
        }}
        onOpenAbout={() => setIsAboutModalOpen(true)}
        isRetail={isRetail}
      />

      <MobileBottomDock
        quoteItemCount={quoteItems.length}
        onOpenCart={() => setIsQuoteDrawerOpen(true)}
        onOpenAuth={() => {
          setRestockProduct(null);
          setIsAuthModalOpen(true);
        }}
        onScrollToCatalog={scrollToCatalog}
        isRetail={isRetail}
      />

      <div className="hidden md:flex fixed bottom-6 right-6 z-30 flex-col items-end gap-3">
        {quoteItems.length > 0 && (
          <button
            type="button"
            onClick={() => setIsQuoteDrawerOpen(true)}
            className="bg-neutral-950 hover:bg-neutral-800 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs font-bold border border-neutral-700 cursor-pointer"
          >
            <span>{isRetail ? `Bag (${quoteItems.length})` : `Review PO (${quoteItems.length})`}</span>
            <span className="bg-emerald-500 text-black px-2 py-0.5 rounded-md text-[10px] font-black">
              {formatINR(totalQuoteAmount)}
            </span>
          </button>
        )}

        <a
          href={buildWhatsAppUrl(
            getPublicWhatsAppNumber(),
            isRetail
              ? 'Namaste KTC Fashion! I want to inquire about your collection.'
              : 'Namaste Kamakhya Trading Co! I want to inquire about wholesale rates.'
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-[#25D366] hover:bg-[#1EBE5A] text-white px-4 py-3 rounded-2xl shadow-xl font-bold text-xs"
          aria-label="Contact on WhatsApp"
        >
          WhatsApp
        </a>
      </div>

      <BulkPoDrawer
        isOpen={isQuoteDrawerOpen}
        onClose={() => setIsQuoteDrawerOpen(false)}
        items={quoteItems}
        onUpdateQuantity={updateQuoteQuantity}
        onRemoveItem={removeQuoteItem}
        onClearItems={() => setQuoteItems([])}
        isRetail={isRetail}
      />

      <ProductQuickView
        key={quickViewProduct?.id || 'closed'}
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToQuote={addToQuote}
        isRetail={isRetail}
      />

      <UserAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        products={products}
        initialRestockProduct={restockProduct}
        isRetail={isRetail}
      />

      <NewUserGuide
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        isRetail={isRetail}
      />

      <AboutModal
        isOpen={isAboutModalOpen}
        onClose={() => setIsAboutModalOpen(false)}
      />

      <AiChatbot isRetail={isRetail} />
    </div>
  );
}
