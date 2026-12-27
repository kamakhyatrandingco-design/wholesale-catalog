'use client';

export default function CatalogControlBar({
  searchQuery,
  setSearchQuery,
  isVoiceListening,
  voiceError,
  onStartVoiceSearch,
  categories = [],
  activeCategory,
  setActiveCategory,
  viewMode = 'grid',
  setViewMode,
  sortBy,
  setSortBy,
  quickChips = [],
  totalResults = 0,
  onResetFilters,
  isRetail = false,
}) {
  const hasActiveFilters =
    activeCategory !== 'All Collections' || Boolean(searchQuery) || sortBy !== 'default';

  return (
    <div id="catalog-section" className="space-y-6 pt-8 pb-4">
      <div className="max-w-3xl mx-auto px-4">
        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-2 sm:p-2.5 flex items-center gap-2 focus-within:ring-2 focus-within:ring-neutral-900/10 focus-within:border-neutral-900">
          <span className="pl-3 pr-1 text-neutral-800 font-bold text-xs flex items-center gap-1.5 flex-shrink-0">
            <svg className="w-4 h-4 text-neutral-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <span className="hidden sm:inline">Search</span>
          </span>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Try: 'Silk saree', 'Ethnic under 2000', 'Free Size'..."
            aria-label="Search catalog"
            className="w-full px-2 py-1.5 text-xs sm:text-sm text-neutral-800 focus:outline-none placeholder-neutral-400 bg-transparent"
          />

          <button
            type="button"
            onClick={onStartVoiceSearch}
            className={`p-2 rounded-lg transition-all flex items-center justify-center flex-shrink-0 cursor-pointer ${
              isVoiceListening
                ? 'bg-rose-600 text-white ring-2 ring-rose-200'
                : 'text-neutral-400 hover:text-black hover:bg-neutral-100'
            }`}
            title={isVoiceListening ? 'Listening...' : 'Voice search'}
            aria-label={isVoiceListening ? 'Stop voice search' : 'Start voice search'}
          >
            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
              <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1-9c0-.55.45-1 1-1s1 .45 1 1v6c0 .55-.45 1-1 1s-1-.45-1-1V5zm6 6c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
            </svg>
          </button>

          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs text-neutral-500 hover:text-black font-bold px-2 py-1 flex-shrink-0 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {isVoiceListening && (
          <p className="mt-2 text-center text-xs font-bold text-rose-700 bg-rose-50 py-1.5 px-4 rounded-md border border-rose-200">
            Listening... speak a style, fabric, or budget.
          </p>
        )}

        {voiceError && (
          <p className="mt-2 text-center text-xs font-medium text-amber-800 bg-amber-50 py-1.5 px-4 rounded-md border border-amber-200">
            {voiceError}
          </p>
        )}

        {quickChips.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3 justify-center">
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setSearchQuery(chip)}
                className="px-3 py-1 bg-white hover:bg-neutral-100 text-neutral-700 rounded-md border border-neutral-200 transition-colors font-medium text-[11px] cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="border-b border-neutral-200/80 bg-white/50 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-6 sm:space-x-8 overflow-x-auto pb-3 pt-2 scrollbar-hide text-xs font-bold uppercase tracking-widest text-neutral-400">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setActiveCategory(category)}
                className={`whitespace-nowrap transition-all flex-shrink-0 cursor-pointer pb-2 border-b-2 ${
                  activeCategory === category
                    ? 'text-neutral-950 border-neutral-950 font-black'
                    : 'border-transparent hover:text-neutral-900'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-white rounded-2xl border border-neutral-200 shadow-2xs">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className={`w-2.5 h-2.5 rounded-full ${isRetail ? 'bg-emerald-500' : 'bg-neutral-950'}`} />
            <div>
              <div className="text-xs sm:text-sm font-bold text-neutral-900">
                {isRetail ? 'Retail Collection' : 'Wholesale Catalog'}
                <span className="text-neutral-500 font-normal ml-2">
                  ({totalResults} {totalResults === 1 ? 'result' : 'results'})
                </span>
              </div>
              <p className="text-[11px] text-neutral-500 hidden md:block">
                {isRetail
                  ? 'Single-piece orders • Tracked pan-India delivery.'
                  : 'Per-piece wholesale rates • MOQ applies per SKU.'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
            <div className="bg-neutral-100 p-1 rounded-xl flex items-center border border-neutral-200">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white text-neutral-950 shadow-xs'
                    : 'text-neutral-500 hover:text-black'
                }`}
              >
                Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode('linesheet')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'linesheet'
                    ? 'bg-neutral-950 text-white shadow-xs'
                    : 'text-neutral-500 hover:text-black'
                }`}
              >
                {isRetail ? 'List' : 'Line-Sheet'}
              </button>
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort products"
              className="text-xs font-bold bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-1.5 text-neutral-800 focus:outline-none focus:ring-1 focus:ring-neutral-900 cursor-pointer"
            >
              <option value="default">{isRetail ? 'Featured' : 'Featured Lots'}</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              {!isRetail && <option value="moq-low">Lowest MOQ First</option>}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="text-xs font-bold text-rose-600 hover:text-rose-800 underline flex-shrink-0 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
