import React, { useMemo, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { buildEnrichedCategoriesList } from '../utils/footerCategoryHelpers';
import { shouldShowSkeletonScreen } from '../utils/instantStoreCache';
import { PublishersPageSkeleton } from '../components/SkeletonScreens';
import { isValidImageUrl } from '../utils/imageCompressor';
import { ArrowRight, BookOpen, Grid2x2, Layers, PenTool, Search } from 'lucide-react';

export function CategoriesPage() {
  const {
    categories,
    products,
    isLoading,
    isStoreHydrated,
    settings,
    darkMode,
    setActivePage,
    setSelectedCategoryFilter,
    setSearchQuery,
  } = useStore();

  const [filterText, setFilterText] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'book' | 'stationery'>('all');

  const enrichedCategories = useMemo(
    () => buildEnrichedCategoriesList(categories, products),
    [categories, products]
  );

  const bookCount = useMemo(
    () => enrichedCategories.filter(c => c.type === 'book').length,
    [enrichedCategories]
  );
  const stationeryCount = useMemo(
    () => enrichedCategories.filter(c => c.type === 'stationery').length,
    [enrichedCategories]
  );
  const hasMixedTypes = bookCount > 0 && stationeryCount > 0;

  const filteredCategories = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return enrichedCategories.filter(cat => {
      if (typeFilter !== 'all' && cat.type !== typeFilter) return false;
      if (!q) return true;
      return cat.name.toLowerCase().includes(q);
    });
  }, [enrichedCategories, filterText, typeFilter]);

  const handleCategoryClick = (categoryName: string, targetPage: 'books' | 'stationery') => {
    setSearchQuery('');
    setSelectedCategoryFilter(categoryName);
    setActivePage(targetPage);
  };

  if (!isStoreHydrated || shouldShowSkeletonScreen(isLoading, settings.enableSkeletonLoading)) {
    return <PublishersPageSkeleton />;
  }

  return (
    <div
      className={`min-h-screen transition-colors py-8 sm:py-10 ${
        darkMode ? 'bg-[#0B0F17] text-slate-100' : 'bg-white text-[#171717]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Page Header & Search */}
        <div
          className={`pb-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            darkMode ? 'border-[#1E2838]' : 'border-[#EEEEEE]'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 bg-[#D71920] text-white rounded-2xl flex items-center justify-center shadow-xs shrink-0">
              <Grid2x2 size={19} />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1
                  data-testid="all-categories-heading"
                  className={`text-xl sm:text-2xl font-black tracking-tight ${
                    darkMode ? 'text-white' : 'text-[#171717]'
                  }`}
                >
                  All Categories
                </h1>
                <span
                  data-testid="all-categories-count"
                  className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                    darkMode
                      ? 'bg-[#D71920]/15 text-[#FF6B70] border-[#D71920]/30'
                      : 'bg-[#FFF1F2] text-[#D71920] border-[#D71920]/20'
                  }`}
                >
                  {enrichedCategories.length}
                </span>
              </div>
              <p className={`text-xs mt-0.5 ${darkMode ? 'text-zinc-400' : 'text-[#5F6368]'}`}>
                Browse every collection across our bookstore and stationery catalog
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {hasMixedTypes && (
              <div
                role="tablist"
                aria-label="Filter categories by type"
                className={`inline-flex items-center p-1 rounded-xl border text-xs font-semibold ${
                  darkMode
                    ? 'bg-[#121722] border-[#1E2838]'
                    : 'bg-[#F7F7F8] border-[#E5E5E5]'
                }`}
              >
                {([
                  { id: 'all', label: `All (${enrichedCategories.length})` },
                  { id: 'book', label: `Books (${bookCount})` },
                  { id: 'stationery', label: `Stationery (${stationeryCount})` },
                ] as const).map(tab => {
                  const active = typeFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTypeFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? darkMode
                            ? 'bg-[#D71920] text-white shadow-xs'
                            : 'bg-white text-[#171717] shadow-xs'
                          : darkMode
                          ? 'text-zinc-400 hover:text-white'
                          : 'text-[#5F6368] hover:text-[#171717]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="relative w-full sm:w-64">
              <Search
                size={15}
                className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${
                  darkMode ? 'text-zinc-500' : 'text-neutral-400'
                }`}
              />
              <input
                type="text"
                data-testid="all-categories-search"
                value={filterText}
                onChange={e => setFilterText(e.target.value)}
                placeholder="Search categories..."
                aria-label="Search categories"
                className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl border text-xs font-semibold focus:outline-none focus:border-[#D71920] transition-colors ${
                  darkMode
                    ? 'bg-[#121722] border-[#222D3E] text-white placeholder:text-zinc-500'
                    : 'bg-[#F7F7F8] border-[#E5E5E5] text-[#171717] placeholder:text-neutral-400'
                }`}
              />
            </div>
          </div>
        </div>

        {/* Categories Grid */}
        {filteredCategories.length === 0 ? (
          <div
            data-testid="all-categories-empty-state"
            className={`p-12 text-center rounded-3xl border space-y-3 ${
              darkMode
                ? 'bg-[#121722] border-[#1E2838]'
                : 'bg-[#F7F7F8] border-[#E5E5E5]'
            }`}
          >
            <Layers
              size={34}
              className={`mx-auto ${darkMode ? 'text-zinc-500' : 'text-neutral-400'}`}
            />
            <h2
              className={`text-base font-bold ${
                darkMode ? 'text-white' : 'text-[#171717]'
              }`}
            >
              {enrichedCategories.length === 0 ? 'No Categories Added Yet' : 'No Categories Found'}
            </h2>
            <p className={`text-xs ${darkMode ? 'text-zinc-400' : 'text-[#5F6368]'}`}>
              {enrichedCategories.length === 0
                ? 'Categories added from the Admin Panel will appear here automatically.'
                : 'Try searching with a different category name or switching tabs.'}
            </p>
            {filterText && (
              <button
                type="button"
                onClick={() => {
                  setFilterText('');
                  setTypeFilter('all');
                }}
                className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D71920] text-white text-xs font-bold hover:bg-[#b8141a] transition-colors cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          <div
            data-testid="all-categories-grid"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5"
          >
            {filteredCategories.map(cat => {
              const hasImage = isValidImageUrl(cat.image);
              const isStationery = cat.type === 'stationery';
              const unitSingular = isStationery ? 'Item' : 'Book';
              const unitPlural = isStationery ? 'Items' : 'Books';

              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid="all-category-card"
                  onClick={() => handleCategoryClick(cat.name, cat.targetPage)}
                  className={`text-left rounded-2xl sm:rounded-3xl border p-3.5 sm:p-4.5 transition-all duration-200 group cursor-pointer flex flex-col justify-between active:scale-[0.99] ${
                    darkMode
                      ? 'bg-[#121722] border-[#1E2838] hover:border-[#D71920]/70 hover:bg-[#161D2B]'
                      : 'bg-white border-[#E7E7E7] hover:border-[#D71920]/60 shadow-2xs hover:shadow-lg'
                  }`}
                >
                  <div className="space-y-3">
                    <div
                      className={`w-full aspect-[4/3] rounded-xl sm:rounded-2xl overflow-hidden flex items-center justify-center border transition-colors ${
                        darkMode
                          ? 'bg-[#0B0F17] border-[#1E2838]'
                          : 'bg-[#FAFAFB] border-neutral-100'
                      }`}
                    >
                      {hasImage ? (
                        <img
                          src={cat.image}
                          alt={cat.name}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-1.5 text-[#D71920]/80">
                          {isStationery ? <PenTool size={26} /> : <BookOpen size={26} />}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider ${
                            isStationery
                              ? darkMode
                                ? 'text-amber-400/90'
                                : 'text-amber-700'
                              : darkMode
                              ? 'text-zinc-400'
                              : 'text-neutral-500'
                          }`}
                        >
                          {isStationery ? 'Stationery' : 'Books'}
                        </span>
                      </div>
                      <h2
                        className={`font-bold text-sm sm:text-[15px] leading-snug line-clamp-2 group-hover:text-[#D71920] transition-colors ${
                          darkMode ? 'text-white' : 'text-[#171717]'
                        }`}
                      >
                        {cat.name}
                      </h2>
                    </div>
                  </div>

                  <div
                    className={`mt-4 pt-3 border-t flex items-center justify-between text-[11px] sm:text-xs font-semibold ${
                      darkMode ? 'border-[#1E2838]' : 'border-[#F0F0F0]'
                    }`}
                  >
                    <span className={darkMode ? 'text-zinc-400' : 'text-[#5F6368]'}>
                      {cat.productCount} {cat.productCount === 1 ? unitSingular : unitPlural}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#D71920] group-hover:translate-x-0.5 transition-transform">
                      <span>Browse</span>
                      <ArrowRight size={13} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
