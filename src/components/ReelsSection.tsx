import React, { useState, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { Play, ChevronLeft, ChevronRight, Heart, Eye, ShoppingCart, Film } from 'lucide-react';
import { Reel } from '../types';
import {
  extractYouTubeVideoId,
  getReelPlatformLabel,
  getYouTubeThumbnailUrl,
  isDirectVideoUrl,
  appendVideoFrameFragment,
} from '../utils/videoReelHelpers';
import { resolveLowestVariantPricing } from '../utils/productPriceHelpers';
import { ReelPlayerModal } from './ReelPlayerModal';

export function ReelsSection() {
  const { reels, products, startDirectCheckout } = useStore();
  const activeReels = reels.filter(r => r.isActive !== false);

  const [activeModalReel, setActiveModalReel] = useState<Reel | null>(null);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  if (activeReels.length === 0) return null;

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = scrollRef.current.clientWidth * 0.75;
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth',
      });
    }
  };

  const modalLinkedProduct = activeModalReel?.productId
    ? products.find(p => p.id === activeModalReel.productId) || null
    : null;

  return (
    <section
      data-testid="home-reels-section"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6"
    >
      {/* Section Header */}
      <div className="flex items-center justify-between mb-3.5 pb-2 border-b border-neutral-200/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#D71920]/10 text-[#D71920] flex items-center justify-center shrink-0">
            <Film size={15} />
          </div>
          <h2 className="text-sm sm:text-base font-bold text-[#171717] tracking-tight truncate">
            Book Reels &amp; Video Reviews
          </h2>
        </div>
        <span className="text-[11px] font-medium text-neutral-500 whitespace-nowrap shrink-0">
          {activeReels.length} {activeReels.length === 1 ? 'Video' : 'Videos'}
        </span>
      </div>

      {/* Single Line Horizontal Reels Slider */}
      <div className="relative group/reels">
        <button
          type="button"
          onClick={() => scroll('left')}
          className="absolute -left-2 sm:-left-3.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white border border-neutral-200 shadow-md flex items-center justify-center text-neutral-800 hover:bg-[#D71920] hover:text-white hover:border-[#D71920] transition-colors z-20 opacity-95 sm:opacity-0 sm:group-hover/reels:opacity-100 cursor-pointer"
          aria-label="Scroll Reels Left"
        >
          <ChevronLeft size={16} />
        </button>

        <button
          type="button"
          onClick={() => scroll('right')}
          className="absolute -right-2 sm:-right-3.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white border border-neutral-200 shadow-md flex items-center justify-center text-neutral-800 hover:bg-[#D71920] hover:text-white hover:border-[#D71920] transition-colors z-20 opacity-95 sm:opacity-0 sm:group-hover/reels:opacity-100 cursor-pointer"
          aria-label="Scroll Reels Right"
        >
          <ChevronRight size={16} />
        </button>

        <div
          ref={scrollRef}
          className="flex items-stretch gap-3 overflow-x-auto scrollbar-none scroll-smooth snap-x snap-mandatory py-1 px-0.5"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {activeReels.map(reel => {
            const linkedProduct = reel.productId ? products.find(p => p.id === reel.productId) : null;
            const linkedPricing = linkedProduct ? resolveLowestVariantPricing(linkedProduct) : null;
            const ytId = extractYouTubeVideoId(reel.videoUrl);
            const rawThumb = reel.thumbnailUrl || (ytId ? getYouTubeThumbnailUrl(ytId) : '');
            const hasValidThumb = Boolean(rawThumb && !failedThumbs[reel.id]);
            const isDirect = isDirectVideoUrl(reel.videoUrl);
            const platformLabel = getReelPlatformLabel(reel.canonicalVideoUrl || reel.videoUrl);

            return (
              <div
                key={reel.id}
                data-testid={`home-reel-card-${reel.id}`}
                role="button"
                tabIndex={0}
                aria-label={`Play reel: ${reel.title}`}
                onClick={() => setActiveModalReel(reel)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveModalReel(reel);
                  }
                }}
                className="w-[152px] sm:w-[170px] md:w-[184px] aspect-[9/16] max-h-[300px] shrink-0 snap-start relative rounded-2xl overflow-hidden cursor-pointer group/card shadow-xs hover:shadow-lg transition-all duration-200 border border-neutral-200/80 bg-[#141418] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D71920]"
              >
                {/* Thumbnail Background / Video Preview / Clean Editorial Fallback (no overlapping icon/text behind Play button) */}
                {hasValidThumb ? (
                  <img
                    src={rawThumb}
                    alt={reel.title}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedThumbs(prev => ({ ...prev, [reel.id]: true }))}
                    className="w-full h-full object-cover opacity-92 group-hover/card:scale-105 group-hover/card:opacity-100 transition-transform duration-300"
                  />
                ) : isDirect ? (
                  <video
                    src={appendVideoFrameFragment(reel.videoUrl)}
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-cover opacity-90 group-hover/card:scale-105 transition-transform duration-300"
                    onMouseEnter={e => {
                      try { void e.currentTarget.play(); } catch {}
                    }}
                    onMouseLeave={e => {
                      try {
                        e.currentTarget.pause();
                        e.currentTarget.currentTime = 0;
                      } catch {}
                    }}
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#23232A] via-[#17171C] to-[#0E0E11]" />
                )}

                {/* Measured Contrast Scrim */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/22 to-black/45 pointer-events-none" />

                {/* Top Meta Row: Platform or Views/Likes (clean unboxed text over scrim) */}
                <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 text-[10px] font-medium text-white/90 z-10 pointer-events-none">
                  <span className="truncate tracking-wide">
                    {platformLabel}
                  </span>
                  <span className="flex items-center gap-2 shrink-0 tabular-nums text-white/85">
                    <span className="inline-flex items-center gap-0.5">
                      <Eye size={10} /> {reel.viewsCount || 1200}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-rose-300">
                      <Heart size={9} fill="currentColor" /> {reel.likesCount || 340}
                    </span>
                  </span>
                </div>

                {/* Centered Play Button (nothing sits behind it on fallback cards) */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-11 h-11 rounded-full bg-white/20 backdrop-blur-sm border border-white/40 text-white flex items-center justify-center shadow-lg group-hover/card:scale-110 group-hover/card:bg-[#D71920] group-hover/card:border-[#D71920] transition-all duration-200">
                    <Play size={17} fill="currentColor" className="ml-0.5" />
                  </div>
                </div>

                {/* Bottom Content: Title & Optional Buy Button */}
                <div className="absolute bottom-2.5 left-2.5 right-2.5 space-y-2 z-10">
                  <h3 className="text-white font-semibold text-xs line-clamp-2 leading-snug drop-shadow-xs">
                    {reel.title}
                  </h3>

                  {linkedProduct && linkedPricing && (
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        startDirectCheckout(
                          linkedProduct,
                          linkedPricing.lowestVariant?.id || linkedProduct.variants[0]?.id || 'v1',
                          1
                        );
                      }}
                      className="w-full py-1.5 px-2.5 bg-[#D71920] hover:bg-[#B9151B] text-white rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 shadow-sm transition-colors cursor-pointer"
                    >
                      <ShoppingCart size={11} />
                      <span className="tabular-nums">Buy ৳{linkedPricing.price}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Shared Video Reel Play Modal */}
      <ReelPlayerModal
        reel={activeModalReel}
        linkedProduct={modalLinkedProduct}
        onClose={() => setActiveModalReel(null)}
        onOrderProduct={(product, variantId) => startDirectCheckout(product, variantId, 1)}
      />
    </section>
  );
}
