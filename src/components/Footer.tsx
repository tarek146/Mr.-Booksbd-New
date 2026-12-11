import React, { useState, useEffect } from 'react';
import { useStore } from '../context/StoreContext';
import { 
  BookOpen, 
  Phone, 
  Mail, 
  MapPin, 
  Truck, 
  Globe, 
  Package, 
  Sparkles, 
  Search, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight,
  Gift,
  TicketPercent,
  RefreshCw,
  Copy,
  Check,
  X,
  MessageCircle,
  ShieldCheck
} from 'lucide-react';
import { OrderTrackingModal } from './OrderTrackingModal';
import { Order } from '../types';
import { isValidImageUrl } from '../utils/imageCompressor';
import {
  DEFAULT_CANCEL_EXCHANGE_POLICY,
  getCouponScheduleState,
  resolveActiveCoupons,
  resolveFooterQuickLinks,
} from '../utils/storeEnhancementsHelpers';
import { resolveFooterCategoriesView } from '../utils/footerCategoryHelpers';

const FacebookIcon = () => (
  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
  </svg>
);

const InstagramIcon = () => (
  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
  </svg>
);

const YouTubeIcon = () => (
  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
  </svg>
);

const TikTokIcon = () => (
  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
  </svg>
);

const WhatsAppIcon = () => (
  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.124-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
  </svg>
);
export function Footer() {
  const {
    settings,
    categories,
    isStoreHydrated,
    setActivePage,
    setSelectedCategoryFilter,
    setSearchQuery,
    addSubscriber,
    trackOrder,
    darkMode,
    coupons,
    appliedCouponCode,
    setAppliedCouponCode,
    setIsLiveChatOpen,
  } = useStore();

  const isDark = darkMode;

  // Adaptive Footer Colors:
  // In Dark Mode: switches to deep obsidian (#070A0F) with dark cards (#0E1420), white text & red accents
  // In Day Mode: clean elegant Day mode (#F8FAFC) with white cards (#FFFFFF) and crisp typography
  const footerBg = isDark
    ? (settings.footerDarkBgColor || '#070A0F')
    : (settings.footerBgColor && settings.footerBgColor !== '#121212' && settings.footerBgColor !== '#000000' ? settings.footerBgColor : '#F8FAFC');

  const footerCardBg = isDark
    ? (settings.footerDarkCardBgColor || '#0E1420')
    : (settings.footerCardBgColor && settings.footerCardBgColor !== '#1c1c1e' ? settings.footerCardBgColor : '#FFFFFF');

  const footerCardBorder = isDark ? 'border-[#1E293B]' : 'border-neutral-200/90 shadow-2xs';
  const footerDivider = isDark ? 'border-[#1E293B]' : 'border-neutral-200/80';
  const footerText = isDark ? 'text-zinc-300' : 'text-neutral-600';
  const footerMutedText = isDark ? 'text-zinc-400' : 'text-neutral-500';
  const footerHeading = isDark ? 'text-white' : 'text-neutral-900';
  const footerLinkHover = isDark ? 'hover:text-white' : 'hover:text-[#D71920]';

  // Subscription state
  const [subInput, setSubInput] = useState('');
  const [subLoading, setSubLoading] = useState(false);
  const [subMessage, setSubMessage] = useState<{ text: string; success: boolean } | null>(null);

  // Tracking state
  const [trackInput, setTrackInput] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [activeTrackingOrder, setActiveTrackingOrder] = useState<Order | null>(null);

  // 4-option single-row active modal ('vip' | 'track' | 'coupons' | 'policy' | null)
  const [activeStripModal, setActiveStripModal] = useState<'vip' | 'track' | 'coupons' | 'policy' | null>(null);
  const [copiedCouponCode, setCopiedCouponCode] = useState<string | null>(null);

  // Image error fallback states
  const [footerLogoError, setFooterLogoError] = useState(false);
  const [paymentBannerError, setPaymentBannerError] = useState(false);

  useEffect(() => {
    setFooterLogoError(false);
  }, [settings.footerLogoUrl]);

  useEffect(() => {
    setPaymentBannerError(false);
  }, [settings.footerPaymentBannerUrl]);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subInput.trim()) return;
    setSubLoading(true);
    setSubMessage(null);
    try {
      const res = await addSubscriber(subInput);
      setSubMessage({ text: res.message, success: res.success });
      if (res.success) {
        setSubInput('');
      }
    } catch {
      setSubMessage({ text: 'Something went wrong. Please try again.', success: false });
    } finally {
      setSubLoading(false);
    }
  };

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackInput.trim()) return;
    setTrackLoading(true);
    setTrackError(null);
    try {
      const order = await trackOrder(trackInput);
      if (order) {
        setActiveTrackingOrder(order);
        setTrackError(null);
      } else {
        setTrackError(`কোনো অর্ডার পাওয়া যায়নি। সঠিক Order ID (যেমন #ORD-...) অথবা অর্ডার দেওয়ার সময় ব্যবহৃত মোবাইল নম্বর দিয়ে চেষ্টা করুন।`);
      }
    } catch {
      setTrackError('অর্ডার লোড হতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন অথবা আমাদের হেল্পলাইনে কল করুন।');
    } finally {
      setTrackLoading(false);
    }
  };

  const showSubscription = settings.showFooterSubscription !== false;
  const showTracking = settings.showFooterTracking !== false;
  const showCoupons = settings.showFooterCoupons !== false;
  const showPolicy = settings.showFooterPolicy !== false;

  const activeCouponsList = resolveActiveCoupons(coupons, { allowFallbackDefaults: false }).filter(
    c => getCouponScheduleState(c).isLive
  );
  const resolvedQuickLinks = resolveFooterQuickLinks(settings.footerQuickLinks);
  const footerCategoriesView = resolveFooterCategoriesView({
    categories,
    footerCategoryLinks: settings.footerCategoryLinks,
    limit: settings.footerCategoriesLimit,
    seeMoreLabel: settings.footerSeeMoreCategoriesLabel,
  });

  const visibleOptionCount =
    (showSubscription ? 1 : 0) +
    (showTracking ? 1 : 0) +
    (showCoupons ? 1 : 0) +
    (showPolicy ? 1 : 0);

  const gridColsClass =
    visibleOptionCount === 4
      ? 'grid-cols-4'
      : visibleOptionCount === 3
      ? 'grid-cols-3'
      : visibleOptionCount === 2
      ? 'grid-cols-2'
      : 'grid-cols-1';

  const handleCopyCoupon = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCouponCode(code);
    setTimeout(() => setCopiedCouponCode(null), 2000);
  };

  return (
    <>
      {/* 4 Compact Quick Action Cards in 1 Single Horizontal Row Below Video Section */}
      {visibleOptionCount > 0 && (
        <section
          data-testid="footer-four-options-strip"
          className={`border-t border-b py-2.5 sm:py-3.5 transition-colors ${
            isDark ? 'bg-[#0B0F17] border-[#1E2838]' : 'bg-white border-gray-100'
          }`}
        >
          <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8">
            <div className={`grid ${gridColsClass} gap-1.5 sm:gap-3 items-stretch`}>
              {/* 1. VIP Readers Club */}
              {showSubscription && (
                <button
                  type="button"
                  data-testid="strip-option-vip"
                  onClick={() => setActiveStripModal('vip')}
                  className={`h-full border rounded-xl p-1.5 sm:p-3 transition-all flex flex-col sm:flex-row items-center sm:items-center justify-between gap-1 sm:gap-2.5 group cursor-pointer active:scale-[0.98] text-center sm:text-left min-w-0 ${
                    isDark
                      ? 'bg-[#121722] border-[#222D3E] hover:border-[#D71920]/60'
                      : 'bg-white border-gray-200/90 hover:border-[#D71920]/50 shadow-2xs hover:shadow-xs'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5 min-w-0 w-full sm:w-auto">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-red-50 dark:bg-red-950/40 text-[#D71920] border border-red-100 dark:border-red-900/40 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Gift size={14} />
                    </div>
                    <div className="min-w-0 w-full sm:w-auto">
                      <h3
                        data-testid="strip-vip-title"
                        className={`font-black text-[9.5px] sm:text-xs tracking-tight leading-tight line-clamp-2 sm:line-clamp-1 sm:whitespace-nowrap sm:truncate break-words ${isDark ? 'text-white' : 'text-gray-900'}`}
                      >
                        {(settings.subscriptionTitle || 'VIP Readers Club').replace(/Join MR\. BOOKS Readers Club/i, 'VIP Club').replace(/BOOKSReaders/g, 'BOOKS Readers')}
                      </h3>
                      <p className={`hidden sm:block text-[10px] truncate mt-0.5 ${isDark ? 'text-zinc-400' : 'text-gray-500'}`}>
                        {settings.subscriptionSubtitle || 'Exclusive book alerts & gifts'}
                      </p>
                    </div>
                  </div>
                  <span
                    data-testid="strip-vip-badge"
                    className="inline-flex items-center justify-center gap-0.5 text-[8px] sm:text-[10px] leading-tight font-extrabold text-[#D71920] bg-red-50 dark:bg-red-950/40 border border-red-100 dark:border-red-900/40 px-1.5 sm:px-2 py-0.5 rounded-full max-w-full sm:shrink-0 whitespace-normal sm:whitespace-nowrap text-center break-words"
                  >
                    {settings.subscriptionDiscountBadge || '10% OFF'}
                  </span>
                </button>
              )}

              {/* 2. Real-Time Order Tracking */}
              {showTracking && (
                <button
                  type="button"
                  data-testid="strip-option-track"
                  onClick={() => setActiveStripModal('track')}
                  className={`h-full border rounded-xl p-1.5 sm:p-3 transition-all flex flex-col sm:flex-row items-center sm:items-center justify-between gap-1 sm:gap-2.5 group cursor-pointer active:scale-[0.98] text-center sm:text-left min-w-0 ${
                    isDark
                      ? 'bg-[#121722] border-[#222D3E] hover:border-emerald-500/50'
                      : 'bg-white border-gray-200/90 hover:border-emerald-400 shadow-2xs hover:shadow-xs'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5 min-w-0 w-full sm:w-auto">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/40 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Truck size={14} />
                    </div>
                    <div className="min-w-0 w-full sm:w-auto">
                      <h3
                        data-testid="strip-track-title"
                        className={`font-black text-[9.5px] sm:text-xs tracking-tight leading-tight line-clamp-2 sm:line-clamp-1 sm:whitespace-nowrap sm:truncate break-words ${isDark ? 'text-white' : 'text-gray-900'}`}
                      >
                        {settings.trackingTitle || 'Track Order'}
                      </h3>
                      <p className={`hidden sm:block text-[10px] truncate mt-0.5 ${isDark ? 'text-zinc-400' : 'text-gray-500'}`}>
                        {settings.trackingSubtitle || 'Live parcel delivery status'}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center justify-center gap-1 text-[8px] sm:text-[10px] leading-tight font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/40 px-1.5 sm:px-2 py-0.5 rounded-full max-w-full sm:shrink-0 whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                    <span>Live</span>
                  </span>
                </button>
              )}

              {/* 3. Multi-Type Coupons Option */}
              {showCoupons && (
                <button
                  type="button"
                  data-testid="strip-option-coupons"
                  onClick={() => setActiveStripModal('coupons')}
                  className={`h-full border rounded-xl p-1.5 sm:p-3 transition-all flex flex-col sm:flex-row items-center sm:items-center justify-between gap-1 sm:gap-2.5 group cursor-pointer active:scale-[0.98] text-center sm:text-left min-w-0 ${
                    isDark
                      ? 'bg-[#121722] border-[#222D3E] hover:border-amber-500/50'
                      : 'bg-white border-gray-200/90 hover:border-amber-400 shadow-2xs hover:shadow-xs'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5 min-w-0 w-full sm:w-auto">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200/70 dark:border-amber-900/40 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <TicketPercent size={14} />
                    </div>
                    <div className="min-w-0 w-full sm:w-auto">
                      <h3
                        data-testid="strip-coupons-title"
                        className={`font-black text-[9.5px] sm:text-xs tracking-tight leading-tight line-clamp-2 sm:line-clamp-1 sm:whitespace-nowrap sm:truncate break-words ${isDark ? 'text-white' : 'text-gray-900'}`}
                      >
                        {settings.couponsTitle || 'Coupons'}
                      </h3>
                      <p className={`hidden sm:block text-[10px] truncate mt-0.5 ${isDark ? 'text-zinc-400' : 'text-gray-500'}`}>
                        {activeCouponsList.length} active discount offers
                      </p>
                    </div>
                  </div>
                  <span
                    data-testid="strip-coupons-badge"
                    className="inline-flex items-center justify-center gap-0.5 text-[8px] sm:text-[10px] leading-tight font-extrabold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 px-1.5 sm:px-2 py-0.5 rounded-full max-w-full sm:shrink-0 whitespace-normal sm:whitespace-nowrap text-center break-words"
                  >
                    {activeCouponsList.length === 0 ? '0 Offers' : (settings.couponsBadge || `${activeCouponsList.length} Offers`)}
                  </span>
                </button>
              )}

              {/* 4. Order Cancel & Exchange Policy */}
              {showPolicy && (
                <button
                  type="button"
                  data-testid="strip-option-policy"
                  onClick={() => setActiveStripModal('policy')}
                  className={`h-full border rounded-xl p-1.5 sm:p-3 transition-all flex flex-col sm:flex-row items-center sm:items-center justify-between gap-1 sm:gap-2.5 group cursor-pointer active:scale-[0.98] text-center sm:text-left min-w-0 ${
                    isDark
                      ? 'bg-[#121722] border-[#222D3E] hover:border-blue-500/50'
                      : 'bg-white border-gray-200/90 hover:border-blue-400 shadow-2xs hover:shadow-xs'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5 min-w-0 w-full sm:w-auto">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200/70 dark:border-blue-900/40 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <RefreshCw size={14} />
                    </div>
                    <div className="min-w-0 w-full sm:w-auto">
                      <h3
                        data-testid="strip-policy-title"
                        className={`font-black text-[9.5px] sm:text-xs tracking-tight leading-tight line-clamp-2 sm:line-clamp-1 sm:whitespace-nowrap sm:truncate break-words ${isDark ? 'text-white' : 'text-gray-900'}`}
                      >
                        {settings.policyTitle || 'Cancel & Exchange'}
                      </h3>
                      <p
                        data-testid="footer-policy-subtitle"
                        className={`hidden sm:block text-[10px] truncate mt-0.5 ${isDark ? 'text-zinc-400' : 'text-gray-500'}`}
                      >
                        {settings.policySubtitle !== undefined
                          ? settings.policySubtitle
                          : '7-day easy replacement policy'}
                      </p>
                    </div>
                  </div>
                  <span
                    data-testid="strip-policy-badge"
                    className="inline-flex items-center justify-center gap-0.5 text-[8px] sm:text-[10px] leading-tight font-bold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border border-blue-200/70 px-1.5 sm:px-2 py-0.5 rounded-full max-w-full sm:shrink-0 whitespace-normal sm:whitespace-nowrap text-center break-words"
                  >
                    {settings.policyBadge || 'Policy'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Main Footer Links */}
      <footer
        className={`pt-6 sm:pt-8 pb-7 sm:pb-9 border-t transition-colors ${footerText} ${isDark ? 'border-[#1E2838]' : 'border-neutral-200/80'}`}
        style={{ backgroundColor: footerBg }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4 sm:space-y-5">
          
          {!isStoreHydrated ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4" aria-hidden="true">
              <div className={`md:col-span-4 border rounded-2xl p-4 sm:p-4.5 h-44 animate-pulse ${footerCardBorder}`} style={{ backgroundColor: footerCardBg }} />
              <div className="md:col-span-5 grid grid-cols-2 gap-3">
                <div className={`border rounded-2xl p-4 h-44 animate-pulse ${footerCardBorder}`} style={{ backgroundColor: footerCardBg }} />
                <div className={`border rounded-2xl p-4 h-44 animate-pulse ${footerCardBorder}`} style={{ backgroundColor: footerCardBg }} />
              </div>
              <div className={`md:col-span-3 border rounded-2xl p-4 h-44 animate-pulse ${footerCardBorder}`} style={{ backgroundColor: footerCardBg }} />
            </div>
          ) : (
          /* Main Footer Links - Modern Boxed Cards */
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4">
            {/* Brand Box */}
            <div
              className={`md:col-span-4 border rounded-2xl p-4 sm:p-4.5 space-y-2.5 flex flex-col justify-between shadow-sm transition-colors ${footerCardBorder}`}
              style={{ backgroundColor: footerCardBg }}
            >
              <div>
                {(() => {
                  const hasFooterCustomLogo = isValidImageUrl(settings.footerLogoUrl) && !footerLogoError;
                  const footerLogo = hasFooterCustomLogo ? settings.footerLogoUrl!.trim() : '';
                  const rawFooterName = (settings.footerBrandName ?? settings.storeName ?? 'MR. BOOKS').trim();
                  const hasFooterName = rawFooterName.length > 0;
                  const showFooterBookIcon = !hasFooterCustomLogo && hasFooterName && settings.showFooterIcon !== false;
                  const footerColor1 = isDark
                    ? '#FFFFFF'
                    : (settings.footerNameColor1 && settings.footerNameColor1 !== '#FFFFFF' ? settings.footerNameColor1 : '#171717');
                  const footerColor2 = settings.footerNameColor2 || '#D71920';

                  if (!hasFooterCustomLogo && !hasFooterName) return null;

                  return (
                    <div className="flex items-center gap-2.5 mb-2">
                      {hasFooterCustomLogo && (
                        <img
                          src={footerLogo}
                          alt={rawFooterName || 'Footer Logo'}
                          onError={() => setFooterLogoError(true)}
                          className="h-8 sm:h-9 w-auto max-w-[140px] object-contain rounded-lg bg-white p-0.5 shadow-xs shrink-0"
                        />
                      )}
                      {showFooterBookIcon && (
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-xs shrink-0"
                          style={{ backgroundColor: footerColor2 }}
                        >
                          <BookOpen size={17} />
                        </div>
                      )}
                      {hasFooterName && (
                        <span className="text-lg sm:text-xl font-black tracking-tight">
                          {(() => {
                            const parts = rawFooterName.split(/\s+/);
                            if (parts.length <= 1) {
                              return <span style={{ color: footerColor1 }}>{rawFooterName}</span>;
                            }
                            const last = parts[parts.length - 1];
                            const first = parts.slice(0, -1).join(' ');
                            return (
                              <>
                                <span style={{ color: footerColor1 }}>{first}</span>{' '}
                                <span style={{ color: footerColor2 }}>{last}</span>
                              </>
                            );
                          })()}
                        </span>
                      )}
                    </div>
                  );
                })()}
                <p className={`text-xs leading-relaxed ${footerMutedText}`}>
                  {settings.footerDescription || "Bangladesh's premier online bookstore and stationery shop. Bringing knowledge, timeless literature, and premium supplies directly to your doorstep."}
                </p>
              </div>

              <div className={`space-y-1.5 text-xs pt-2 border-t ${footerDivider} ${footerMutedText}`}>
                {settings.address && (
                  <div className="flex items-center gap-2">
                    <MapPin size={14} className="text-[#D71920] shrink-0" />
                    <span className="truncate">{settings.address}</span>
                  </div>
                )}
                {settings.phone && (
                  <div className="flex items-center gap-2">
                    <Phone size={14} className="text-[#D71920] shrink-0" />
                    <a href={`tel:${settings.phone.replace(/\s+/g, '')}`} className={`${footerLinkHover} transition-colors`}>
                      {settings.phone}
                    </a>
                  </div>
                )}
                {settings.email && (
                  <div className="flex items-center gap-2">
                    <Mail size={14} className="text-[#D71920] shrink-0" />
                    <a href={`mailto:${settings.email}`} className={`truncate ${footerLinkHover} transition-colors`}>
                      {settings.email}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Links & Categories Box */}
            <div className="md:col-span-5 grid grid-cols-2 gap-3">
              <div
                className={`border rounded-2xl p-4 sm:p-4.5 space-y-2 shadow-sm flex flex-col justify-between transition-colors ${footerCardBorder}`}
                style={{ backgroundColor: footerCardBg }}
              >
                <div>
                  <h4 className={`font-bold text-xs uppercase tracking-wider border-b pb-2 ${footerHeading} ${footerDivider}`}>
                    {settings.footerQuickLinksTitle || 'QUICK LINKS'}
                  </h4>
                  <ul className={`space-y-1.5 text-xs mt-2.5 ${footerMutedText}`}>
                    {resolvedQuickLinks.map(link => (
                      <li key={link.id}>
                        <button
                          onClick={() => {
                            if (link.page.startsWith('http')) {
                              window.location.assign(link.page);
                            } else {
                              setSearchQuery('');
                              setSelectedCategoryFilter('all');
                              setActivePage(link.page);
                            }
                          }}
                          className={`${footerLinkHover} transition-colors cursor-pointer text-left w-full truncate`}
                        >
                          {link.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div
                className={`border rounded-2xl p-4 sm:p-4.5 space-y-2 shadow-sm flex flex-col justify-between transition-colors ${footerCardBorder}`}
                style={{ backgroundColor: footerCardBg }}
              >
                <div>
                  <h4 className={`font-bold text-xs uppercase tracking-wider border-b pb-2 ${footerHeading} ${footerDivider}`}>
                    {settings.footerCategoriesTitle || 'CATEGORIES'}
                  </h4>
                  {footerCategoriesView.visibleItems.length > 0 ? (
                    <ul
                      data-testid="footer-categories-list"
                      className={`space-y-1.5 text-xs mt-2.5 ${footerMutedText}`}
                    >
                      {footerCategoriesView.visibleItems.map(catLink => (
                        <li key={catLink.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              if (catLink.category && catLink.category !== 'all') {
                                setSelectedCategoryFilter(catLink.category);
                              } else {
                                setSelectedCategoryFilter('all');
                              }
                              setActivePage(catLink.page || 'books');
                            }}
                            className={`${footerLinkHover} transition-colors cursor-pointer text-left w-full truncate`}
                          >
                            {catLink.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={`text-xs mt-2.5 ${footerMutedText}`}>
                      No categories yet
                    </p>
                  )}
                </div>

                {footerCategoriesView.hasMore && (
                  <div className={`pt-2.5 mt-1 border-t ${footerDivider}`}>
                    <button
                      type="button"
                      data-testid="footer-see-more-categories"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategoryFilter('all');
                        setActivePage('categories');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D71920] hover:text-[#b5141a] transition-colors cursor-pointer group"
                    >
                      <span>{footerCategoriesView.seeMoreLabel}</span>
                      <ArrowRight
                        size={13}
                        className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                      />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Combined Payment Options (Single Banner Image) & Social Media Box */}
            <div
              className={`md:col-span-3 border rounded-2xl p-4 sm:p-4.5 space-y-3 shadow-sm flex flex-col justify-between transition-colors ${footerCardBorder}`}
              style={{ backgroundColor: footerCardBg }}
            >
              <div>
                <h4 className={`font-bold text-xs uppercase tracking-wider border-b pb-2 mb-2.5 ${footerHeading} ${footerDivider}`}>
                  {settings.footerPaymentTitle || 'Payment Options'}
                </h4>
                {isValidImageUrl(settings.footerPaymentBannerUrl) && !paymentBannerError ? (
                  <div className={`border rounded-xl p-2 flex items-center justify-center overflow-hidden shadow-2xs ${
                    isDark ? 'bg-black/35 border-[#1E293B]' : 'bg-neutral-50 border-neutral-200'
                  }`}>
                    <img
                      src={settings.footerPaymentBannerUrl}
                      alt={settings.footerPaymentTitle || 'Payment Options'}
                      onError={() => setPaymentBannerError(true)}
                      className="w-full max-h-14 object-contain rounded-lg"
                    />
                  </div>
                ) : (
                  <div
                    className={`border rounded-xl p-2 flex items-center justify-center overflow-hidden shadow-2xs ${
                      isDark ? 'bg-black/35 border-[#1E293B]' : 'bg-neutral-50 border-neutral-200'
                    }`}
                    title="All supported payment methods"
                  >
                    <svg viewBox="0 0 320 48" className="w-full h-10 object-contain" role="img" aria-label="Cash on Delivery, bKash, Nagad, Rocket, Upay, Visa">
                      {/* COD */}
                      <rect x="2" y="4" width="58" height="40" rx="8" fill="#16a34a" />
                      <text x="31" y="21" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="900" fontFamily="sans-serif">CASH ON</text>
                      <text x="31" y="33" textAnchor="middle" fill="#dcfce7" fontSize="8" fontWeight="800" fontFamily="sans-serif">DELIVERY</text>
                      {/* bKash */}
                      <rect x="66" y="4" width="58" height="40" rx="8" fill="#E2136E" />
                      <text x="95" y="28" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="900" fontFamily="sans-serif">bKash</text>
                      {/* Nagad */}
                      <rect x="130" y="4" width="58" height="40" rx="8" fill="#F37021" />
                      <text x="159" y="28" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="900" fontFamily="sans-serif">Nagad</text>
                      {/* Rocket */}
                      <rect x="194" y="4" width="58" height="40" rx="8" fill="#8C3494" />
                      <text x="223" y="28" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="900" fontFamily="sans-serif">Rocket</text>
                      {/* Upay / Cards */}
                      <rect x="258" y="4" width="60" height="40" rx="8" fill="#00529B" />
                      <text x="288" y="22" textAnchor="middle" fill="#FFD100" fontSize="10" fontWeight="900" fontFamily="sans-serif">UPAY</text>
                      <text x="288" y="34" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="700" fontFamily="sans-serif">&amp; CARDS</text>
                    </svg>
                  </div>
                )}
              </div>

              <div className={`pt-2 border-t ${footerDivider}`}>
                <h4 className={`font-bold text-xs uppercase tracking-wider mb-2 ${footerHeading}`}>
                  {settings.footerSocialTitle || 'Social Media'}
                </h4>
                <div className="flex items-center justify-between gap-1.5 flex-wrap">
                  {settings.socialLinks && settings.socialLinks.length > 0 ? (
                    settings.socialLinks.filter(s => s.isActive).map(social => {
                      const lower = social.name.toLowerCase();
                      const iconNode = lower.includes('face') ? <FacebookIcon /> :
                                       lower.includes('insta') ? <InstagramIcon /> :
                                       lower.includes('tube') ? <YouTubeIcon /> :
                                       lower.includes('tik') ? <TikTokIcon /> :
                                       lower.includes('whats') || lower.includes('app') ? <WhatsAppIcon /> :
                                       <Globe size={16} />;
                      return (
                        <a
                          key={social.id}
                          href={social.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={social.name}
                          className={`w-8.5 h-8.5 rounded-xl flex items-center justify-center transition-all cursor-pointer shadow-2xs border ${
                            isDark
                              ? 'bg-black/40 hover:bg-[#D71920] text-zinc-300 hover:text-white border-[#1E293B]'
                              : 'bg-neutral-100 hover:bg-[#D71920] text-neutral-600 hover:text-white border-neutral-200'
                          }`}
                        >
                          {iconNode}
                        </a>
                      );
                    })
                  ) : (
                    <a
                      href="https://facebook.com"
                      target="_blank"
                      rel="noreferrer"
                      title="Facebook"
                      className={`w-8.5 h-8.5 rounded-xl flex items-center justify-center transition-all ${
                        isDark
                          ? 'bg-black/40 hover:bg-[#D71920] text-zinc-300 hover:text-white border border-[#1E293B]'
                          : 'bg-neutral-100 hover:bg-[#D71920] text-neutral-600 hover:text-white border border-neutral-200'
                      }`}
                    >
                      <FacebookIcon />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
          )}

          {/* Bottom Boxed Copyright Footer */}
          <div
            className={`border rounded-2xl px-4 sm:px-5 py-3 flex flex-col sm:flex-row items-center justify-between text-xs gap-1.5 shadow-sm text-center sm:text-left transition-colors ${footerCardBorder} ${footerMutedText}`}
            style={{ backgroundColor: footerCardBg }}
          >
            <p className={footerMutedText}>{settings.copyrightText || `© ${new Date().getFullYear()} ${settings.storeName || 'MR. BOOKS'} Bangladesh. All rights reserved.`}</p>
            {isStoreHydrated && (
              <div className={`flex items-center gap-3 text-[11px] ${footerMutedText}`}>
                <span>{settings.footerBottomTagline ?? 'Designed for book lovers in Bangladesh.'}</span>
              </div>
            )}
          </div>

      </div>

      {/* 4-Option Interactive Modal Dialogs (VIP Club, Order Tracking, Coupons, Cancel & Exchange Policy) */}
      {activeStripModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setActiveStripModal(null)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className={`w-full max-w-md rounded-3xl border shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 ${
              isDark ? 'bg-[#121722] border-[#222D3E] text-white' : 'bg-white border-neutral-200 text-neutral-900'
            }`}
          >
            {/* VIP Club Modal */}
            {activeStripModal === 'vip' && (
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-red-50 text-[#D71920] border border-red-200 flex items-center justify-center">
                      <Gift size={18} />
                    </div>
                    <div>
                      <h3 className="font-black text-base">
                        {(settings.subscriptionTitle || 'Join MR. BOOKS Readers Club').replace(/BOOKSReaders/g, 'BOOKS Readers')}
                      </h3>
                      <p className="text-[11px] text-neutral-500">Get {settings.subscriptionDiscountBadge || '10% OFF'} & exclusive book drop updates</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveStripModal(null)}
                    aria-label="Close modal"
                    className="p-1.5 rounded-full hover:bg-neutral-100 text-neutral-500 cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleSubscribe} className="space-y-3">
                  <div className="flex items-center border border-neutral-300 rounded-xl p-1 bg-neutral-50 focus-within:bg-white focus-within:border-[#D71920]">
                    <div className="pl-2.5 pr-1.5 text-neutral-400">
                      <Mail size={15} />
                    </div>
                    <input
                      type="text"
                      value={subInput}
                      onChange={e => { setSubInput(e.target.value); setSubMessage(null); }}
                      placeholder="Email or Mobile (017...)"
                      disabled={subLoading}
                      className="w-full bg-transparent px-1.5 py-2 text-xs text-neutral-900 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={subLoading || !subInput.trim()}
                    className="w-full py-2.5 bg-[#D71920] hover:bg-[#b8141a] disabled:opacity-40 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {subLoading ? 'Subscribing...' : <><span>Subscribe Now</span><ArrowRight size={14} /></>}
                  </button>
                  {subMessage && (
                    <div className={`p-2.5 rounded-xl text-xs flex items-center gap-2 ${
                      subMessage.success ? 'bg-emerald-50 border border-emerald-200 text-emerald-800' : 'bg-red-50 border border-red-200 text-red-700'
                    }`}>
                      {subMessage.success ? <CheckCircle2 size={14} className="shrink-0" /> : <AlertCircle size={14} className="shrink-0" />}
                      <span>{subMessage.text}</span>
                    </div>
                  )}
                </form>
              </div>
            )}

            {/* Track Order Modal */}
            {activeStripModal === 'track' && (
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center">
                      <Truck size={18} />
                    </div>
                    <div>
                      <h3 className="font-black text-base">{settings.trackingTitle || 'Real-Time Order Tracking'}</h3>
                      <p className="text-[11px] text-neutral-500">Order ID (#ORD-...) অথবা মোবাইল নম্বর দিয়ে অর্ডার খুঁজুন</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveStripModal(null)}
                    aria-label="Close modal"
                    className="p-1.5 rounded-full hover:bg-neutral-100 text-neutral-500 cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleTrackSubmit} className="space-y-3">
                  <div className="flex items-center border border-neutral-300 rounded-xl p-1 bg-neutral-50 focus-within:bg-white focus-within:border-[#D71920]">
                    <div className="pl-2.5 pr-1.5 text-neutral-400">
                      <Package size={15} />
                    </div>
                    <input
                      type="text"
                      value={trackInput}
                      onChange={e => { setTrackInput(e.target.value); setTrackError(null); }}
                      placeholder="Order ID (#ORD-...) or Mobile (017...)"
                      disabled={trackLoading}
                      className="w-full bg-transparent px-1.5 py-2 text-xs text-neutral-900 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={trackLoading || !trackInput.trim()}
                    className="w-full py-2.5 bg-[#D71920] hover:bg-[#b8141a] disabled:opacity-40 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {trackLoading ? 'Searching Order...' : <><span>Track Order Status</span><Search size={14} /></>}
                  </button>
                  {trackError && (
                    <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs space-y-2">
                      <div className="flex items-start gap-2">
                        <AlertCircle size={14} className="shrink-0 mt-0.5" />
                        <span>{trackError}</span>
                      </div>
                    </div>
                  )}
                </form>

                <button
                  type="button"
                  onClick={() => {
                    setActiveStripModal(null);
                    setActivePage('track-order');
                  }}
                  className="w-full py-2 text-xs font-bold text-[#D71920] hover:underline cursor-pointer"
                >
                  Open Full Order Tracking Page →
                </button>
              </div>
            )}

            {/* Multi-Type Coupons Modal */}
            {activeStripModal === 'coupons' && (
              <div className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center">
                      <TicketPercent size={18} />
                    </div>
                    <div>
                      <h3 className="font-black text-base">Available Coupons & Offers</h3>
                      <p className="text-[11px] text-neutral-500">যেকোনো কুপন কপি বা সরাসরি অ্যাপ্লাই করুন</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveStripModal(null)}
                    aria-label="Close modal"
                    className="p-1.5 rounded-full hover:bg-neutral-100 text-neutral-500 cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="space-y-2.5">
                  {activeCouponsList.length === 0 ? (
                    <div className="py-8 text-center rounded-2xl border border-dashed border-neutral-200 bg-neutral-50/70">
                      <p className="text-xs font-semibold text-neutral-700">No active promo offers right now</p>
                      <p className="text-[11px] text-neutral-500 mt-1">নতুন অফার যুক্ত হলে এখানে দেখতে পাবেন।</p>
                    </div>
                  ) : (
                    activeCouponsList.map(coupon => {
                      const isApplied = appliedCouponCode.toUpperCase() === coupon.code.toUpperCase();
                      const schedule = getCouponScheduleState(coupon);
                      return (
                        <div
                          key={coupon.id}
                          data-testid={`coupon-offer-${coupon.code}`}
                          className="p-3.5 rounded-2xl border border-neutral-200 bg-white space-y-2 shadow-2xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-black text-xs px-2.5 py-1 rounded-lg bg-neutral-900 text-white tracking-wider">
                                {coupon.code}
                              </span>
                              <span className="text-[11px] font-bold text-[#D71920]">
                                {coupon.badgeText ||
                                  (coupon.discountType === 'percentage'
                                    ? `${coupon.discountValue}% OFF`
                                    : coupon.discountType === 'free_delivery'
                                    ? 'FREE DELIVERY'
                                    : `৳${coupon.discountValue} OFF`)}
                              </span>
                              {coupon.firstOrderOnly && (
                                <span className="text-[10px] font-semibold text-amber-700">
                                  · 1st Order Only
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyCoupon(coupon.code)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-neutral-200 bg-white hover:border-[#D71920] text-[11px] font-bold text-neutral-700 cursor-pointer shrink-0"
                            >
                              {copiedCouponCode === coupon.code ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                              <span>{copiedCouponCode === coupon.code ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>

                          <div>
                            <h4 className="font-bold text-xs text-neutral-900">{coupon.title}</h4>
                            <p className="text-[11px] text-neutral-600 mt-0.5 leading-snug">{coupon.description}</p>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-neutral-100">
                            <span className="text-[10px] font-semibold text-neutral-500 tabular-nums">
                              {coupon.minOrderAmount ? `Min order: ৳${coupon.minOrderAmount}` : 'No minimum order'}
                              {coupon.expiresAt ? ` · ${schedule.countdownLabel}` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setAppliedCouponCode(coupon.code);
                                setActiveStripModal(null);
                                setActivePage('checkout');
                              }}
                              className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                                isApplied
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-[#D71920] hover:bg-[#b8141a] text-white'
                              }`}
                            >
                              {isApplied ? '✓ Selected for Checkout' : 'Apply & Checkout →'}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Cancel & Exchange Policy Modal */}
            {activeStripModal === 'policy' && (
              <div className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center">
                      <RefreshCw size={18} />
                    </div>
                    <div>
                      <h3 className="font-black text-base">{settings.policyTitle || 'Order Cancel & Exchange Policy'}</h3>
                      <p className="text-[11px] text-neutral-500">সহজ অর্ডার বাতিল, এক্সচেঞ্জ এবং রিফান্ড নীতিমালা</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveStripModal(null)}
                    aria-label="Close modal"
                    className="p-1.5 rounded-full hover:bg-neutral-100 text-neutral-500 cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200/80 text-xs text-neutral-800 whitespace-pre-line leading-relaxed">
                  {settings.cancelExchangePolicyText || DEFAULT_CANCEL_EXCHANGE_POLICY}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStripModal(null);
                      setIsLiveChatOpen(true);
                    }}
                    className="flex-1 py-2.5 bg-[#D71920] hover:bg-[#b8141a] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle size={14} />
                    <span>Request Cancel / Exchange in Live Chat</span>
                  </button>
                </div>

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
                  <ShieldCheck size={13} className="text-emerald-600" />
                  <span>100% Buyer Protection Guarantee</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Real-Time Order Tracking Modal */}
      {activeTrackingOrder && (
        <OrderTrackingModal 
          order={activeTrackingOrder} 
          onClose={() => setActiveTrackingOrder(null)} 
        />
      )}
    </footer>
  </>
);
}
