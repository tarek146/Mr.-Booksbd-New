import React, { useState, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { ArrowRight, BookOpen, UserCheck, ChevronLeft, ChevronRight, X, Star, ShoppingBag, CheckCircle2 } from 'lucide-react';
import { Author } from '../types';
import { countBooksForAuthor, sortAuthorsByBookCount } from '../utils/publisherAndDeliveryHelpers';
import { resolveLowestVariantPricing } from '../utils/productPriceHelpers';
import {
  resolveProductImageFitMode,
  resolveProductImageAspectRatio,
  getProductImageLayoutClasses,
} from '../utils/productImageLayoutHelpers';

export function FeaturedAuthorsSection() {
  const { authors, products, settings, homeConfig, setActivePage, setSelectedCategoryFilter, setSearchQuery, startDirectCheckout } = useStore();
  const imageLayout = getProductImageLayoutClasses(
    resolveProductImageFitMode(settings, homeConfig),
    resolveProductImageAspectRatio(settings, homeConfig)
  );
  const [authorImgErrors, setAuthorImgErrors] = useState<Record<string, boolean>>({});
  const [selectedModalAuthor, setSelectedModalAuthor] = useState<Author | null>(null);
  const authorsScrollRef = useRef<HTMLDivElement>(null);

  const handleAuthorClick = (author: Author) => {
    setSelectedModalAuthor(author);
  };

  const handleExploreAuthorCatalog = (authorName: string) => {
    setSelectedModalAuthor(null);
    setSelectedCategoryFilter('all');
    setSearchQuery(authorName);
    setActivePage('books');
  };

  const scrollContainer = (direction: 'left' | 'right') => {
    if (authorsScrollRef.current) {
      const scrollAmount = authorsScrollRef.current.clientWidth * 0.75;
      authorsScrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  const displayAuthors = authors.length > 0 ? sortAuthorsByBookCount(authors, products) : [];

  // Get books for selected modal author
  const getAuthorBooks = (authorName: string) => {
    const exactOrPartial = products.filter(
      p => p.type === 'book' && p.author && (
        p.author.toLowerCase().includes(authorName.toLowerCase()) ||
        authorName.toLowerCase().includes(p.author.toLowerCase())
      )
    );
    if (exactOrPartial.length > 0) return exactOrPartial;
    return products.filter(p => p.type === 'book').slice(0, 4);
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
      {/* Clean Header matching site design */}
      <div className="flex items-center justify-between mb-3 sm:mb-4 pb-1 border-b border-[#F0F0F0]">
        <div>
          <h2 className="text-lg sm:text-2xl font-black text-[#171717] tracking-tight">
            Featured Authors
          </h2>
        </div>
        <button 
          onClick={() => setActivePage('authors')}
          className="text-xs font-bold text-[#D71920] hover:text-[#B9151B] flex items-center gap-1 group cursor-pointer shrink-0"
        >
          <span>All Writers ({authors.length})</span>
          <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      {/* Single Row Horizontal Slider with Arrow Navigation */}
      <div className="relative group/authors-slider">
        <button 
          onClick={() => scrollContainer('left')}
          className="absolute -left-2.5 sm:-left-3.5 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white border border-[#E5E5E5] shadow-lg flex items-center justify-center text-[#171717] hover:bg-[#D71920] hover:text-white hover:border-[#D71920] transition-all z-20 opacity-90 sm:opacity-0 sm:group-hover/authors-slider:opacity-100 cursor-pointer active:scale-90"
          aria-label="Scroll Authors Left"
        >
          <ChevronLeft size={18} />
        </button>

        <button 
          onClick={() => scrollContainer('right')}
          className="absolute -right-2.5 sm:-right-3.5 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white border border-[#E5E5E5] shadow-lg flex items-center justify-center text-[#171717] hover:bg-[#D71920] hover:text-white hover:border-[#D71920] transition-all z-20 opacity-90 sm:opacity-0 sm:group-hover/authors-slider:opacity-100 cursor-pointer active:scale-90"
          aria-label="Scroll Authors Right"
        >
          <ChevronRight size={18} />
        </button>

        <div 
          ref={authorsScrollRef}
          className="flex items-stretch gap-3 sm:gap-4 overflow-x-auto scrollbar-none scroll-smooth snap-x snap-mandatory py-1 px-0.5"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {displayAuthors.map((author) => {
            const hasPhoto = !!author.photoUrl && !authorImgErrors[author.id];
            return (
              <div 
                key={author.id}
                onClick={() => handleAuthorClick(author)}
                className="w-[calc(80%-8px)] sm:w-[calc(50%-8px)] lg:w-[calc(25%-12px)] shrink-0 snap-start bg-white border border-[#E5E5E5] hover:border-[#D71920]/40 rounded-2xl p-4 shadow-2xs hover:shadow-md transition-all duration-300 cursor-pointer group flex flex-col justify-between relative overflow-hidden"
              >
                {/* Top Accent Line on Hover */}
                <div className="absolute top-0 left-0 right-0 h-1 bg-[#D71920] opacity-0 group-hover:opacity-100 transition-opacity" />

                <div className="space-y-3">
                  {/* Author Profile Picture Avatar */}
                  <div className="flex items-center gap-3">
                    <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-full p-[2px] bg-gradient-to-tr from-[#D71920] via-rose-400 to-amber-300 shadow-xs shrink-0">
                      <div className="w-full h-full rounded-full overflow-hidden bg-white flex items-center justify-center">
                        {hasPhoto ? (
                          <img 
                            src={author.photoUrl} 
                            alt={author.name} 
                            className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-300"
                            onError={() => setAuthorImgErrors(prev => ({ ...prev, [author.id]: true }))}
                          />
                        ) : (
                          <div className="w-full h-full bg-[#D71920] text-white font-black flex items-center justify-center text-base">
                            {author.name ? author.name[0] : 'A'}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-sm text-[#171717] group-hover:text-[#D71920] transition-colors truncate">
                        {author.name}
                      </h3>
                      {(() => {
                        const liveCount = countBooksForAuthor(author, products);
                        return (
                          <div className="inline-flex items-center gap-1 text-[10px] font-bold text-[#5F6368] bg-[#F7F7F8] px-2 py-0.5 rounded-md border border-[#E5E5E5] mt-1 tabular-nums">
                            <BookOpen size={10} className="text-[#D71920]" />
                            <span>{liveCount} {liveCount === 1 ? 'Book' : 'Books'}</span>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Biography snippet */}
                  <p className="text-xs text-[#5F6368] line-clamp-2 leading-relaxed">
                    {author.bio || 'Beloved Bangladeshi author known for iconic storytelling.'}
                  </p>
                </div>

                {/* Bottom Action Footer */}
                <div className="pt-2.5 mt-3 border-t border-[#F0F0F0] flex items-center justify-between text-xs font-bold text-[#D71920] group-hover:text-[#B9151B]">
                  <span className="flex items-center gap-1 text-[11px]">
                    <UserCheck size={12} /> Explore Books
                  </span>
                  <div className="w-5 h-5 rounded-full bg-[#FFF1F2] group-hover:bg-[#D71920] text-[#D71920] group-hover:text-white flex items-center justify-center transition-all shadow-2xs">
                    <ArrowRight size={11} className="group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Author Profile & Books Modal */}
      {selectedModalAuthor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setSelectedModalAuthor(null)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-3xl border border-neutral-200 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header with Author Bio */}
            <div className="p-4 sm:p-6 bg-gradient-to-r from-[#FFF5F5] via-white to-[#FFF9F5] border-b border-neutral-200 relative">
              <button
                onClick={() => setSelectedModalAuthor(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-white border border-neutral-200 text-neutral-500 hover:text-[#D71920] hover:border-[#D71920] transition-colors cursor-pointer"
                aria-label="Close Author Profile"
              >
                <X size={16} />
              </button>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pr-8">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full p-[2.5px] bg-gradient-to-tr from-[#D71920] via-rose-400 to-amber-300 shadow-md shrink-0">
                  <div className="w-full h-full rounded-full overflow-hidden bg-white flex items-center justify-center">
                    {selectedModalAuthor.photoUrl && !authorImgErrors[selectedModalAuthor.id] ? (
                      <img
                        src={selectedModalAuthor.photoUrl}
                        alt={selectedModalAuthor.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-[#D71920] text-white font-black flex items-center justify-center text-xl">
                        {selectedModalAuthor.name ? selectedModalAuthor.name[0] : 'A'}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg sm:text-xl font-black text-neutral-900">
                      {selectedModalAuthor.name}
                    </h3>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                      <CheckCircle2 size={11} /> Verified Author
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-neutral-600 font-semibold">
                    {(() => {
                      const modalLiveCount = countBooksForAuthor(selectedModalAuthor, products);
                      return (
                        <span className="inline-flex items-center gap-1 text-[#D71920] tabular-nums">
                          <BookOpen size={13} /> {modalLiveCount} Published {modalLiveCount === 1 ? 'Book' : 'Books'}
                        </span>
                      );
                    })()}
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 text-amber-600">
                      <Star size={12} fill="currentColor" /> 4.9 Reader Rating
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 leading-relaxed pt-1">
                    {selectedModalAuthor.bio || 'সমকালীন বাংলা সাহিত্যের অন্যতম জনপ্রিয় ও পাঠকপ্রিয় লেখক।'}
                  </p>
                </div>
              </div>
            </div>

            {/* Author's Books List */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-3 flex-1">
              <div className="flex items-center justify-between">
                <h4 className="text-xs sm:text-sm font-black text-neutral-900 uppercase tracking-wider flex items-center gap-1.5">
                  <BookOpen size={14} className="text-[#D71920]" />
                  <span>{selectedModalAuthor.name}-এর বইসমূহ (Books by Author)</span>
                </h4>
                <button
                  onClick={() => handleExploreAuthorCatalog(selectedModalAuthor.name)}
                  className="text-xs font-bold text-[#D71920] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>View in Shop</span>
                  <ArrowRight size={12} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {getAuthorBooks(selectedModalAuthor.name).map(book => {
                  const bookPricing = resolveLowestVariantPricing(book);
                  return (
                  <div
                    key={book.id}
                    onClick={() => {
                      setSelectedModalAuthor(null);
                      setActivePage('product-detail', book.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="p-3 rounded-2xl border border-neutral-200 hover:border-[#D71920] bg-white hover:bg-[#FFF1F2]/20 transition-all flex items-center gap-3 cursor-pointer group shadow-2xs"
                  >
                    <div className={imageLayout.relatedBookThumbFrameClass}>
                      <img
                        src={book.images[0]}
                        alt={book.title}
                        className={imageLayout.relatedBookThumbImgClass}
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <h5 className="font-bold text-xs sm:text-sm text-neutral-900 group-hover:text-[#D71920] transition-colors truncate">
                        {book.title}
                      </h5>
                      <p className="text-[11px] text-neutral-500 truncate">
                        {book.author || selectedModalAuthor.name}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="font-black text-xs sm:text-sm text-[#D71920]">৳{bookPricing.price}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedModalAuthor(null);
                            startDirectCheckout(book, bookPricing.lowestVariant?.id || book.variants[0]?.id || 'v1', 1);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#D71920] hover:bg-[#B9151B] text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer shadow-2xs"
                        >
                          <ShoppingBag size={10} /> Buy
                        </button>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

