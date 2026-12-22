import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { 
  Product, 
  CartItem, 
  Order, 
  PaymentSubmission, 
  PaymentMethodConfig, 
  Category, 
  Author, 
  Publisher,
  Banner,
  StoreSettings,
  Review,
  Subscriber,
  Reel,
  AdminStaffMember,
  HomeConfig,
  Coupon,
  LiveChatSession,
  CustomerChatSegment,
  SiteSettings
} from '../types';
import {
  DEFAULT_SITE_SETTINGS,
  resolveSiteSettings,
  normalizeLiveChatSession,
} from '../utils/adminOrderAndPaymentHelpers';
import {
  DEFAULT_HOME_CONFIG,
  resolveHomeConfig,
  buildSettingsMirrorFromHomeConfig,
  buildHomeConfigMirrorFromSettings,
} from '../utils/homeConfigHelpers';
import {
  normalizeHeaderBrandColorMode,
  sanitizeHexColorArray,
} from '../utils/headerBrandColorHelpers';
import {
  DEFAULT_COUPONS,
  DEFAULT_CANCEL_EXCHANGE_POLICY,
  DEFAULT_FOOTER_QUICK_LINKS,
  resolveActiveCoupons,
  calculateCheckoutPricing,
  normalizeCouponPhoneLast10,
  DEFAULT_SUB_AREA_LOCATIONS,
  normalizeSubAreaList,
} from '../utils/storeEnhancementsHelpers';
import { calculateCheckoutOnlinePaymentSummary } from '../utils/onlinePaymentPolicyHelpers';
import {
  buildSyncedAuthorsAndPublishers,
  countBooksForAuthor,
  countBooksForPublisher,
  resolveAuthoritativePublishersList,
  reconcileIncomingPublishers,
  PublishersPrimaryState,
  PublishersBackupDocState,
} from '../utils/publisherAndDeliveryHelpers';
import {
  initFacebookBrowserPixel,
  trackFacebookConversionEvent,
  buildProductCustomData,
  buildOrderPurchaseCustomData,
  saveCustomerMatchProfile,
} from '../utils/facebookCapiHelpers';
import {
  buildDirectCartItem,
  computeRemainingCartAfterOrder,
  mergeCheckoutItems,
  removeCheckoutItem,
} from '../utils/directCheckoutHelpers';
import { 
  db, 
  buildIndexedQuery,
  getDocCacheFirst,
  getQueryDocsCacheFirst
} from '../firebase';
import { 
  collection, 
  doc, 
  getDoc,
  setDoc, 
  deleteDoc, 
  onSnapshot,
  query,
  runTransaction,
  where,
  writeBatch
} from 'firebase/firestore';
import { useAuth } from './AuthContext';
import { cleanForFirestore, sanitizeImageUrl, isValidImageUrl } from '../utils/imageCompressor';
import {
  readCachedSlice,
  writeCachedSlice,
  hasCachedSlice,
  shouldApplyRealtimeSnapshot,
  resolveFirestoreFetchStrategy,
  resolveFirestoreQueryLimit,
  clearAllCachedSlices,
  clearLegacyV2CachedSlices,
  areCriticalStoreSlicesReady,
  resolveColdHydrationTimeoutMs,
  COLD_NEUTRAL_SETTINGS,
  CriticalHydrationState
} from '../utils/instantStoreCache';
import {
  decodeFirestoreRestCollection,
  decodeFirestoreRestDocument,
  getEarlyPrefetchPromise
} from '../utils/firestoreRestPrefetch';
import {
  applyReviewReaction,
  ReactionType,
  normalizeReviewsList,
  reconcileIncomingReviews,
} from '../utils/reviewHelpers';
import {
  dedupeById,
  reconcileIncomingReels,
  estimateFirestoreJsonBytes,
  FIRESTORE_SAFE_REEL_MAX_BYTES,
} from '../utils/videoReelHelpers';
import { getInitialTheme, persistThemeChoice, applyThemeToDom, toggleTheme as toggleThemeHelper } from '../utils/themeHelpers';
import { mergeLiveChatMessages } from '../utils/chatSoundAndValidation';
import { extractSeriesFromSearch, buildBooksPathWithSeries, normalizeSeriesName } from '../utils/bookSeriesHelpers';
import {
  isLegacyDefaultWeightNote,
  shouldSyncProductWithGlobalDeliveryRates,
} from '../utils/publisherAndDeliveryHelpers';

if (typeof window !== 'undefined') {
  clearLegacyV2CachedSlices();
}

const DEFAULT_SETTINGS_TEMPLATE: StoreSettings = {
  storeName: 'MR. BOOKS',
  tagline: 'Bookstore & Stationery',
  phone: '016092384584',
  email: 'support@mrbooksbd.com',
  address: 'Nilkhet Book Market, Dhaka - 1205, Bangladesh',
  insideDhakaCharge: 60,
  subAreaCharge: 90,
  subAreaLocations: [...DEFAULT_SUB_AREA_LOCATIONS],
  outsideDhakaCharge: 120,
  freeShippingThreshold: 2000,
  logoUrl: '',
  footerLogoUrl: '',
  faviconUrl: '',
  facebookUrl: 'https://facebook.com/mrbooksbd',
  instagramUrl: 'https://instagram.com/mrbooksbd',
  youtubeUrl: 'https://youtube.com',
  bkashNumber: '01712345678',
  nagadNumber: '01812345678',
  showHeaderIcon: true,
  headerNameColor1: '#171717',
  headerNameColor2: '#D71920',
  headerBrandColorMode: 'two_tone',
  headerWordColors: [],
  headerLetterColors: [],
  adminLogoUrl: '',
  showAdminIcon: true,
  adminIconBgColor: '#D71920',
  adminBrandName: 'MR. BOOKS BD',
  adminPanelSubtitle: 'Store Admin Console',
  adminNameColor1: '#FFFFFF',
  adminNameColor2: '#D71920',
  adminUseTwoToneName: false,
  showHeaderTagline: true,
  showHeaderContact: true,
  enableThemeToggle: true,
  allowDarkMode: true,
  enableSkeletonLoading: true,
  skeletonAnimationStyle: 'shimmer',
  skeletonMaxDurationMs: 1200,
  firestoreFetchStrategy: 'cache-first',
  firestoreQueryLimit: 250,
  enableIndexedQuerySnapshots: true,
  productImageFitMode: 'cover',
  productImageAspectRatio: 'auto',
  showAnnouncementBar: true,
  announcementItems: [],
  facebookPixelId: '',
  facebookCapiToken: '',
  gaMeasurementId: '',
  tiktokPixelId: '',
  showFooterIcon: true,
  footerBrandName: 'MR. BOOKS',
  footerNameColor1: '#FFFFFF',
  footerNameColor2: '#D71920',
  footerBgColor: '#121212',
  footerCardBgColor: '#1c1c1e',
  footerDescription: "Bangladesh's premier online bookstore and stationery shop.",
  footerPaymentTitle: 'Payment Options',
  footerPaymentBannerUrl: '',
  footerQuickLinksTitle: 'QUICK LINKS',
  footerQuickLinks: DEFAULT_FOOTER_QUICK_LINKS,
  footerCategoriesTitle: 'CATEGORIES',
  footerCategoriesLimit: 7,
  footerSeeMoreCategoriesLabel: 'See More Category',
  footerCategoryLinks: [],
  footerSocialTitle: 'Social Media',
  copyrightText: `© ${new Date().getFullYear()} MR. BOOKS. All rights reserved.`,
  footerBottomTagline: 'Designed for book lovers in Bangladesh.',
  footerPaymentMethods: [
    { id: 'p1', name: 'bKash Online', icon: 'bkash', isActive: true },
    { id: 'p2', name: 'Nagad Gateway', icon: 'nagad', isActive: true },
    { id: 'p3', name: 'Visa / MasterCard', icon: 'visa', isActive: true },
    { id: 'p4', name: 'Cash on Delivery', icon: 'cod', isActive: true }
  ],
  socialLinks: [],
  showFooterSubscription: true,
  subscriptionTitle: 'Join MR. BOOKS Readers Club',
  subscriptionSubtitle: 'Subscribe to get discount coupons & new releases alert.',
  subscriptionDiscountBadge: '10% OFF',
  showFooterTracking: true,
  trackingTitle: 'Real-Time Order Tracking',
  trackingSubtitle: 'Enter your Order ID or phone number to track your book package.',
  showFooterCoupons: true,
  couponsTitle: 'Coupons & Offers',
  couponsBadge: '',
  showFooterPolicy: true,
  policyTitle: 'Cancel & Exchange',
  policySubtitle: '7-day easy replacement policy',
  policyBadge: '7-Day Easy',
  cancelExchangePolicyText: DEFAULT_CANCEL_EXCHANGE_POLICY,
  enableLiveChat: true,
  enableLiveChatSound: true,
  liveChatAutoHideSeconds: 4,
  liveChatRequireContactInfo: false,
  liveChatShowEmailField: false,
  liveChatTitle: 'MR. BOOKS Support',
  liveChatWelcomeMessage: 'আসসালামু আলাইকুম! বই, অর্ডার বা ডেলিভারি নিয়ে যেকোনো প্রশ্ন এখানে লিখুন।',
  whatsappNumber: '+880 1712-345678',
  callNumber: '+880 1712-345678',
  telegramUrl: '',
  messengerUrl: '',
  metaTitle: 'MR. BOOKS - Online Bookstore & Stationery in Bangladesh',
  metaDescription: 'Buy bestselling books, novels, Islamic books, university textbooks, and premium stationery online in Bangladesh.',
  ogImageUrl: '',
  keywords: 'bookstore bangladesh, online book shop dhaka, stationery, novel, islamic books, mr books',
  sundarbanDeliveryCharge: 120,
  enableSundarbanCourier: true,
  showSundarbanOnCheckout: true,
  hubDeliveryLabel: 'Standard Hub Delivery / Point Delivery',
  hubDeliverySubtitle: 'Courier hub or point pickup · Advance payment',
  codPaymentIconUrl: '',
  onlinePaymentIconUrl: '',
  sundarbanForcesPrepayment: true,
  extraWeightChargePerKg: 20,
  deliveryNote: 'Standard Hub Delivery / Point Delivery orders require advance online payment.',
  enableCheckoutFraudWarning: true,
  cancellationFraudThreshold: 30,
  enableUseOldAddress: true,
  oldAddressButtonLabel: 'Use Saved Address',
  showCheckoutCoupons: true,
  showCheckoutProgress: true,
  directOrderIsolatesCart: true,
  allowCheckoutItemRemoval: true,
  merchantId: 'KUSXCIG',
  defaultLabelSize: '3x3',
  defaultInvoiceSize: 'A4',
  invoiceShowProductImage: true,
  invoiceShowPricingBreakdown: true,
  labelShowItemDetails: true,
  invoiceFooterNote: '',
  labelLogisticsText: 'steadfast.com.bd',
  ordersDefaultDensity: 'comfortable',
  ordersShowFraudCheckButton: true,
  ordersShowItemThumbnails: true,
  couponsInitialized: true,
  dismissedDefaultCouponIds: [],
  enableCouponPopup: true,
  couponPopupDelaySeconds: 1.5,
  couponPopupFrequency: 'once_per_session',
  enableBanglaQr: true,
  banglaQrImageUrl: '',
  banglaQrAccountName: 'MR. BOOKS BD',
  banglaQrNumber: '01712345678',
  banglaQrInstructions: 'বিকাশ, নগদ, রকেট, উপায় বা যেকোনো ব্যাংক অ্যাপের বাংলা কিউআর (Bangla QR) স্ক্যানার দিয়ে স্ক্যান করে পেমেন্ট করুন এবং ট্রানজেকশন আইডি নিচে দিন।',
  specialOffer: {
    enabled: false,
    title: 'Special Offer',
    endTime: 0,
    autoRemoveExpired: true,
    showItemCountdown: false,
    items: []
  }
};

function sanitizeStoreSettings<T extends Partial<StoreSettings>>(st: T): T {
  const copy: Partial<StoreSettings> = { ...st };
  if ('logoUrl' in copy) copy.logoUrl = sanitizeImageUrl(copy.logoUrl);
  if ('adminLogoUrl' in copy) copy.adminLogoUrl = sanitizeImageUrl(copy.adminLogoUrl);
  if ('footerLogoUrl' in copy) copy.footerLogoUrl = sanitizeImageUrl(copy.footerLogoUrl);
  if ('faviconUrl' in copy) copy.faviconUrl = sanitizeImageUrl(copy.faviconUrl);
  if ('footerPaymentBannerUrl' in copy) copy.footerPaymentBannerUrl = sanitizeImageUrl(copy.footerPaymentBannerUrl);
  if ('subAreaLocations' in copy && Array.isArray(copy.subAreaLocations)) {
    copy.subAreaLocations = normalizeSubAreaList(copy.subAreaLocations);
  }
  if ('headerBrandColorMode' in copy) {
    copy.headerBrandColorMode = normalizeHeaderBrandColorMode(copy.headerBrandColorMode);
  }
  if ('headerWordColors' in copy) {
    copy.headerWordColors = sanitizeHexColorArray(copy.headerWordColors, 40);
  }
  if ('headerLetterColors' in copy) {
    copy.headerLetterColors = sanitizeHexColorArray(copy.headerLetterColors, 120);
  }
  if (copy.adminProfile && copy.adminProfile.avatarUrl) {
    copy.adminProfile = {
      ...copy.adminProfile,
      avatarUrl: sanitizeImageUrl(copy.adminProfile.avatarUrl),
    };
  }
  return copy as T;
}

function sanitizePaymentMethod(pm: PaymentMethodConfig): PaymentMethodConfig {
  return {
    ...pm,
    logoUrl: sanitizeImageUrl(pm.logoUrl),
    qrCodeUrl: sanitizeImageUrl(pm.qrCodeUrl),
    englishQrCodeUrl: sanitizeImageUrl(pm.englishQrCodeUrl || pm.qrCodeUrl),
    bengaliQrCodeUrl: sanitizeImageUrl(pm.bengaliQrCodeUrl),
    ...(pm.sendMoneyOption
      ? {
          sendMoneyOption: {
            ...pm.sendMoneyOption,
            qrCodeUrl: sanitizeImageUrl(pm.sendMoneyOption.qrCodeUrl),
            englishQrCodeUrl: sanitizeImageUrl(pm.sendMoneyOption.englishQrCodeUrl || pm.sendMoneyOption.qrCodeUrl),
            bengaliQrCodeUrl: sanitizeImageUrl(pm.sendMoneyOption.bengaliQrCodeUrl),
          },
        }
      : {}),
    ...(pm.paymentOption
      ? {
          paymentOption: {
            ...pm.paymentOption,
            qrCodeUrl: sanitizeImageUrl(pm.paymentOption.qrCodeUrl),
            englishQrCodeUrl: sanitizeImageUrl(pm.paymentOption.englishQrCodeUrl || pm.paymentOption.qrCodeUrl),
            bengaliQrCodeUrl: sanitizeImageUrl(pm.paymentOption.bengaliQrCodeUrl),
          },
        }
      : {}),
  };
}

interface StoreContextType {
  products: Product[];
  categories: Category[];
  authors: Author[];
  publishers: Publisher[];
  banners: Banner[];
  paymentMethods: PaymentMethodConfig[];
  orders: Order[];
  paymentSubmissions: PaymentSubmission[];
  cart: CartItem[];
  wishlist: string[];
  settings: StoreSettings;
  homeConfig: HomeConfig;
  siteSettings: SiteSettings;
  activePage: string;
  selectedProductId: string | null;
  selectedCategoryFilter: string;
  selectedSeriesFilter: string;
  searchQuery: string;
  darkMode: boolean;
  isLoading: boolean;
  isStoreHydrated: boolean;
  triggerSkeletonPreview: (durationMs?: number) => void;
  cacheTelemetry: {
    lastSource: 'cache' | 'server' | 'local-storage';
    cacheHits: number;
    networkFetches: number;
    lastSyncAt: number;
  };
  refreshStoreCacheFirst: (forceNetwork?: boolean) => Promise<void>;
  clearLocalStoreCache: () => void;
  
  setActivePage: (page: string, productId?: string, options?: { exitAdmin?: boolean }) => void;
  setSelectedCategoryFilter: (cat: string) => void;
  setSelectedSeriesFilter: (series: string) => void;
  setSearchQuery: (query: string) => void;
  setDarkMode: (dark: boolean) => void;
  toggleDarkMode: () => void;
  
  addToCart: (product: Product, variantId: string, quantity: number) => void;
  removeFromCart: (variantId: string, productId?: string) => void;
  updateCartQuantity: (variantId: string, quantity: number, productId?: string) => void;
  clearCart: () => void;

  directCheckoutItems: CartItem[] | null;
  startDirectCheckout: (product: Product, variantId: string, quantity: number) => void;
  clearDirectCheckout: () => void;
  removeDirectCheckoutItem: (variantId: string, productId: string) => void;
  includeCartInDirectCheckout: () => void;
  
  toggleWishlist: (productId: string) => void;
  
  createOrder: (orderData: Omit<Order, 'id' | 'createdAt' | 'updatedAt' | 'paymentStatus' | 'orderStatus'>) => Promise<string>;
  submitPaymentProof: (sub: Omit<PaymentSubmission, 'id' | 'status' | 'submittedAt'>) => Promise<void>;
  
  addProduct: (product: Omit<Product, 'id' | 'createdAt'>) => Promise<void>;
  updateProduct: (id: string, product: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  
  addPaymentMethod: (method: PaymentMethodConfig) => Promise<void>;
  updatePaymentMethod: (id: string, data: Partial<PaymentMethodConfig>) => Promise<void>;
  deletePaymentMethod: (id: string) => Promise<void>;
  
  addBanner: (banner: Banner) => Promise<void>;
  updateBanner: (id: string, data: Partial<Banner>) => Promise<void>;
  deleteBanner: (id: string) => Promise<void>;

  addAuthor: (author: Author) => Promise<void>;
  updateAuthor: (id: string, data: Partial<Author>) => Promise<void>;
  deleteAuthor: (id: string) => Promise<void>;

  addPublisher: (publisher: Publisher) => Promise<void>;
  updatePublisher: (id: string, data: Partial<Publisher>) => Promise<void>;
  deletePublisher: (id: string) => Promise<void>;

  addCategory: (cat: Category) => Promise<void>;
  updateCategory: (id: string, data: Partial<Category>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;

  updateOrderStatus: (orderId: string, orderStatus: Order['orderStatus']) => Promise<void>;
  updateOrderPaymentStatus: (orderId: string, paymentStatus: Order['paymentStatus']) => Promise<void>;
  updateOrderTracking: (orderId: string, data: Partial<Order>) => Promise<void>;
  createAdminOrder: (payload: {
    customerName: string;
    phone: string;
    optionalPhone?: string;
    email?: string;
    district: string;
    city: string;
    address: string;
    notes?: string;
    productId: string;
    quantity: number;
    deliveryCharge: number;
    paymentMethodId: string;
    paymentMethodName: string;
  }) => Promise<string>;
  softDeleteOrder: (orderId: string) => Promise<void>;
  restoreOrder: (orderId: string) => Promise<void>;
  deleteOrder: (orderId: string) => Promise<void>;
  reviewPaymentSubmission: (subId: string, status: 'approved' | 'rejected', reason?: string) => Promise<void>;
  createManualPaymentRecord: (payload: {
    orderId: string;
    customerName: string;
    customerPhone: string;
    providerName: string;
    transactionReference: string;
    senderIdentifier: string;
    claimedAmount: number;
    status: 'pending_verification' | 'approved';
  }) => Promise<void>;
  updateSettings: (newSettings: Partial<StoreSettings>) => Promise<void>;
  updateHomeConfig: (newConfig: Partial<HomeConfig>) => Promise<void>;
  updateSiteSettings: (newSiteSettings: Partial<SiteSettings>) => Promise<void>;
  reviews: Review[];
  visitorId: string;
  addProductReview: (review: Omit<Review, 'id' | 'createdAt'>) => Promise<void>;
  reactToReview: (review: Review, reaction: ReactionType) => Promise<void>;
  updateProductReview: (id: string, data: Partial<Review>) => Promise<void>;
  deleteProductReview: (id: string) => Promise<void>;

  subscribers: Subscriber[];
  addSubscriber: (emailOrPhone: string) => Promise<{ success: boolean; message: string; isNew: boolean }>;
  deleteSubscriber: (id: string) => Promise<void>;
  trackOrder: (orderIdOrPhone: string) => Promise<Order | null>;

  reels: Reel[];
  addReel: (reel: Omit<Reel, 'id' | 'createdAt'>) => Promise<void>;
  updateReel: (id: string, data: Partial<Reel>) => Promise<void>;
  deleteReel: (id: string) => Promise<void>;

  staffMembers: AdminStaffMember[];
  addStaffMember: (staffData: Omit<AdminStaffMember, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateStaffMember: (id: string, data: Partial<AdminStaffMember>) => Promise<void>;
  deleteStaffMember: (id: string) => Promise<void>;

  coupons: Coupon[];
  appliedCouponCode: string;
  setAppliedCouponCode: (code: string) => void;
  addCoupon: (coupon: Omit<Coupon, 'id' | 'createdAt'>) => Promise<void>;
  updateCoupon: (id: string, data: Partial<Coupon>) => Promise<void>;
  deleteCoupon: (id: string) => Promise<void>;
  fetchCustomerCouponProfile: (
    phone?: string,
    userId?: string
  ) => Promise<{ orderCount: number; usedCoupons: string[] } | null>;
  getLocalCustomerCouponHistory: () => { phones: string[]; usedCoupons: string[] };

  customerChatSession: LiveChatSession | null;
  liveChatSessions: LiveChatSession[];
  liveChatsHydrated: boolean;
  isLiveChatOpen: boolean;
  setIsLiveChatOpen: (open: boolean) => void;
  sendCustomerChatMessage: (payload: { customerName: string; customerPhone?: string; customerEmail?: string; topic?: string; text: string }) => Promise<void>;
  markLiveChatReadByCustomer: () => Promise<void>;
  startNewCustomerChat: () => void;
  replyLiveChatAsAdmin: (chatId: string, text: string) => Promise<void>;
  updateLiveChatStatus: (chatId: string, status: 'open' | 'resolved') => Promise<void>;
  updateLiveChatMeta: (chatId: string, data: { customerSegment?: CustomerChatSegment; adminNote?: string }) => Promise<void>;
  markLiveChatReadByAdmin: (chatId: string) => Promise<void>;
  deleteLiveChatSession: (chatId: string) => Promise<void>;

  isSearchSpotlightOpen: boolean;
  setIsSearchSpotlightOpen: (open: boolean) => void;
}

function getPageFromLocation(): { page: string; productId: string | null; series: string } {
  if (typeof window === 'undefined') return { page: 'home', productId: null, series: '' };

  const pathname = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const hash = window.location.hash.toLowerCase().replace(/^#\/?/, '').replace(/\/+$/, '');
  const search = window.location.search.toLowerCase();
  const series = extractSeriesFromSearch(window.location.search);

  // Admin routes: /admin, /admin/..., #admin, #/admin, ?page=admin
  if (
    pathname === '/admin' || 
    pathname.startsWith('/admin/') || 
    hash === 'admin' || 
    hash.startsWith('admin/') ||
    search.includes('page=admin')
  ) {
    return { page: 'admin', productId: null, series: '' };
  }

  // Books / Shop routes
  if (pathname === '/books' || pathname === '/shop' || hash === 'books' || hash === 'shop') {
    return { page: 'books', productId: null, series };
  }

  // Stationery routes
  if (pathname === '/stationery' || hash === 'stationery') {
    return { page: 'stationery', productId: null, series: '' };
  }

  // Cart route
  if (pathname === '/cart' || hash === 'cart') {
    return { page: 'cart', productId: null, series: '' };
  }

  // Checkout route
  if (pathname === '/checkout' || hash === 'checkout') {
    return { page: 'checkout', productId: null, series: '' };
  }

  // Order Success route
  if (pathname === '/order-success' || hash === 'order-success') {
    return { page: 'order-success', productId: null, series: '' };
  }

  // My Orders / Tracking route
  if (pathname === '/my-orders' || pathname === '/orders' || hash === 'my-orders' || hash === 'orders') {
    return { page: 'my-orders', productId: null, series: '' };
  }

  // Track Order route
  if (pathname === '/track' || pathname === '/track-order' || hash === 'track' || hash === 'track-order') {
    return { page: 'track-order', productId: null, series: '' };
  }

  // Authors route
  if (pathname === '/authors' || hash === 'authors') {
    return { page: 'authors', productId: null, series: '' };
  }

  // Publishers route
  if (pathname === '/publishers' || hash === 'publishers') {
    return { page: 'publishers', productId: null, series: '' };
  }

  // Categories route
  if (pathname === '/categories' || hash === 'categories') {
    return { page: 'categories', productId: null, series: '' };
  }

  // Product Detail route: /product/:id or /book/:id
  if (pathname.startsWith('/product/') || pathname.startsWith('/book/')) {
    const parts = window.location.pathname.split('/');
    const id = parts[2] ? decodeURIComponent(parts[2]) : null;
    return { page: 'product-detail', productId: id, series: '' };
  }
  if (hash.startsWith('product/') || hash.startsWith('book/')) {
    const parts = hash.split('/');
    const id = parts[1] ? decodeURIComponent(parts[1]) : null;
    return { page: 'product-detail', productId: id, series: '' };
  }

  return { page: 'home', productId: null, series: '' };
}

const PRODUCTS_INITIALIZED_KEY = 'mrb_products_initialized';
const CATEGORIES_INITIALIZED_KEY = 'mrb_categories_initialized';
const AUTHORS_INITIALIZED_KEY = 'mrb_authors_initialized';
const PUBLISHERS_INITIALIZED_KEY = 'mrb_publishers_initialized';

function isSliceInitialized(key: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function markSliceInitialized(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // ignore storage errors
  }
}

function isProductsCacheInitialized(): boolean {
  return isSliceInitialized(PRODUCTS_INITIALIZED_KEY);
}

function markProductsCacheInitialized(): void {
  markSliceInitialized(PRODUCTS_INITIALIZED_KEY);
}

function isDevAdminBypassActive(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem('mrb_dev_admin_bypass') === '1';
  } catch {
    return false;
  }
}

function dedupeProductsById(list: Product[]): Product[] {
  const seen = new Set<string>();
  const result: Product[] = [];
  for (const item of list) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
  }
  return result;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { currentUser, isAdmin } = useAuth();
  
  const [products, setProducts] = useState<Product[]>(() =>
    dedupeProductsById(readCachedSlice<Product[]>('products', []))
  );
  const [categories, setCategories] = useState<Category[]>(() =>
    dedupeById(readCachedSlice<Category[]>('categories', []))
  );
  const [authors, setAuthors] = useState<Author[]>(() =>
    dedupeById(readCachedSlice<Author[]>('authors', []))
  );
  const [publishers, setPublishers] = useState<Publisher[]>(() =>
    dedupeById(readCachedSlice<Publisher[]>('publishers', []))
  );
  const productsRef = useRef<Product[]>(products);
  const categoriesRef = useRef<Category[]>(categories);
  const authorsRef = useRef<Author[]>(authors);
  const publishersRef = useRef<Publisher[]>(publishers);
  const lastAuthorMutationAtRef = useRef<number>(0);
  const lastPublisherMutationAtRef = useRef<number>(0);
  const primaryPublishersSnapshotRef = useRef<PublishersPrimaryState>({
    received: false,
    fromServer: false,
    items: [],
  });
  const backupPublishersDocRef = useRef<PublishersBackupDocState>({
    received: false,
    fromServer: false,
    exists: false,
    initialized: false,
    items: [],
  });
  const deletedPublisherIdsRef = useRef<Set<string>>(new Set());
  const pendingPublisherUpsertsRef = useRef<Map<string, Publisher>>(new Map());

  useEffect(() => {
    productsRef.current = products;
  }, [products]);
  useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);
  useEffect(() => {
    authorsRef.current = authors;
  }, [authors]);
  useEffect(() => {
    publishersRef.current = publishers;
  }, [publishers]);
  const [banners, setBanners] = useState<Banner[]>(() =>
    readCachedSlice<Banner[]>('banners', [])
  );
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodConfig[]>(() =>
    readCachedSlice<PaymentMethodConfig[]>('paymentMethods', [])
  );
  const [orders, setOrders] = useState<Order[]>([]);
  const [paymentSubmissions, setPaymentSubmissions] = useState<PaymentSubmission[]>([]);
  const [reviews, setReviews] = useState<Review[]>(() =>
    normalizeReviewsList(readCachedSlice<Review[]>('reviews', []))
  );
  const deletedReviewIdsRef = useRef<Set<string>>(new Set());
  const pendingReviewUpsertsRef = useRef<Map<string, Review>>(new Map());
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [reels, setReels] = useState<Reel[]>(() =>
    dedupeById(readCachedSlice<Reel[]>('reels', []))
  );
  const deletedReelIdsRef = useRef<Set<string>>(new Set());
  const pendingReelUpsertsRef = useRef<Map<string, Reel>>(new Map());
  const lastReelMutationAtRef = useRef<number>(0);
  const [staffMembers, setStaffMembers] = useState<AdminStaffMember[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>(() => {
    const cached = readCachedSlice<Coupon[] | null>('coupons', null);
    if (cached !== null) {
      return resolveActiveCoupons(cached, { allowFallbackDefaults: false });
    }
    return [];
  });
  const [appliedCouponCode, setAppliedCouponCode] = useState<string>('');
  const [customerChatSession, setCustomerChatSession] = useState<LiveChatSession | null>(null);
  const [liveChatSessions, setLiveChatSessions] = useState<LiveChatSession[]>([]);
  const [liveChatsHydrated, setLiveChatsHydrated] = useState<boolean>(false);
  const [isLiveChatOpen, setIsLiveChatOpen] = useState<boolean>(false);
  const [isSearchSpotlightOpen, setIsSearchSpotlightOpen] = useState<boolean>(false);

  const [guestVisitorId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem('mrb_visitor_id');
        if (saved) return saved;
        const generated = 'vis-' + Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36);
        window.localStorage.setItem('mrb_visitor_id', generated);
        return generated;
      } catch {
        return 'vis-anon';
      }
    }
    return 'vis-anon';
  });

  const visitorId = currentUser?.uid || guestVisitorId;

  const [activeLiveChatId, setActiveLiveChatId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem('mrb_active_live_chat_id');
        if (saved && saved.trim()) return saved;
        const defaultChatId = `chat-${guestVisitorId}`;
        window.localStorage.setItem('mrb_active_live_chat_id', defaultChatId);
        return defaultChatId;
      } catch {
        return `chat-${guestVisitorId}`;
      }
    }
    return `chat-${guestVisitorId}`;
  });

  const addProductReview = async (reviewData: Omit<Review, 'id' | 'createdAt'>) => {
    const id = 'rev-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
    const newRev: Review = {
      likesCount: 0,
      lovesCount: 0,
      dislikesCount: 0,
      userReactions: {},
      ...reviewData,
      id,
      createdAt: Date.now(),
    };
    deletedReviewIdsRef.current.delete(id);
    pendingReviewUpsertsRef.current.set(id, newRev);

    // Optimistic state + local cache update so newly added review appears immediately everywhere
    setReviews(prev => {
      const next = normalizeReviewsList([newRev, ...prev.filter(r => r.id !== id)], deletedReviewIdsRef.current);
      writeCachedSlice('reviews', next);
      return next;
    });

    const writeTask = (async () => {
      try {
        const cleaned = cleanForFirestore(newRev);
        await setDoc(doc(db, 'reviews', id), cleaned);
        await logAdminAction('review_created', id, `Added review by ${newRev.userName}`);
      } catch (err: any) {
        console.error('Error adding review to Firebase:', err);
      } finally {
        pendingReviewUpsertsRef.current.delete(id);
      }
    })();

    await Promise.race([
      writeTask,
      new Promise<void>(resolve => setTimeout(resolve, 350)),
    ]);
  };

  const reviewReactionQueueRef = useRef<Record<string, Promise<void>>>({});
  const pendingReviewReactionsRef = useRef<Record<string, number>>({});

  const reactToReview = async (review: Review, reaction: ReactionType) => {
    const optimistic = applyReviewReaction(review, visitorId, reaction);
    const optimisticReview: Review = {
      ...review,
      likesCount: optimistic.likesCount,
      lovesCount: optimistic.lovesCount,
      dislikesCount: optimistic.dislikesCount,
      userReactions: optimistic.userReactions,
    };

    pendingReviewReactionsRef.current[review.id] =
      (pendingReviewReactionsRef.current[review.id] || 0) + 1;

    // Optimistic state & local cache update for instant real-time responsiveness
    setReviews(prev => {
      const exists = prev.some(r => r.id === review.id);
      const next = exists
        ? prev.map(r => (r.id === review.id ? optimisticReview : r))
        : [optimisticReview, ...prev];
      writeCachedSlice('reviews', next);
      return next;
    });

    const revRef = doc(db, 'reviews', review.id);
    const prevTask = reviewReactionQueueRef.current[review.id] || Promise.resolve();

    const nextTask = prevTask
      .catch(() => {})
      .then(async () => {
        try {
          const committedReview = await runTransaction(db, async (transaction) => {
            const snap = await transaction.get(revRef);
            if (snap.exists()) {
              const latestReview: Review = {
                ...review,
                ...(snap.data() as Partial<Review>),
                id: snap.id,
              };
              const txResult = applyReviewReaction(latestReview, visitorId, reaction);
              const patch = cleanForFirestore({
                likesCount: txResult.likesCount,
                lovesCount: txResult.lovesCount,
                dislikesCount: txResult.dislikesCount,
                userReactions: txResult.userReactions,
              });
              transaction.update(revRef, patch);
              return {
                ...latestReview,
                likesCount: txResult.likesCount,
                lovesCount: txResult.lovesCount,
                dislikesCount: txResult.dislikesCount,
                userReactions: txResult.userReactions,
              };
            }

            const initialDoc = cleanForFirestore(optimisticReview);
            transaction.set(revRef, initialDoc);
            return optimisticReview;
          });

          let remainingPending = 0;
          pendingReviewReactionsRef.current[review.id] = Math.max(
            0,
            (pendingReviewReactionsRef.current[review.id] || 1) - 1
          );
          remainingPending = pendingReviewReactionsRef.current[review.id];

          if (remainingPending === 0) {
            setReviews(prev => {
              const exists = prev.some(r => r.id === review.id);
              const next = exists
                ? prev.map(r => (r.id === review.id ? committedReview : r))
                : [committedReview, ...prev];
              writeCachedSlice('reviews', next);
              return next;
            });
          }
        } catch (err: any) {
          pendingReviewReactionsRef.current[review.id] = Math.max(
            0,
            (pendingReviewReactionsRef.current[review.id] || 1) - 1
          );
          // Fallback to queued merge write if offline or transaction unavailable
          try {
            const cleaned = cleanForFirestore(optimisticReview);
            await setDoc(revRef, cleaned, { merge: true });
          } catch (fallbackErr) {
            console.warn('Error syncing review reaction to Firestore:', err, fallbackErr);
          }
        }
      });

    reviewReactionQueueRef.current[review.id] = nextTask;
    await nextTask;
  };

  const updateProductReview = async (id: string, data: Partial<Review>) => {
    if (!id) return;
    deletedReviewIdsRef.current.delete(id);

    setReviews(prev => {
      const existing = prev.find(r => r.id === id);
      const updatedItem = existing ? { ...existing, ...data, id } : null;
      if (updatedItem) {
        pendingReviewUpsertsRef.current.set(id, updatedItem);
      }
      const next = normalizeReviewsList(
        prev.map(r => (r.id === id ? { ...r, ...data } : r)),
        deletedReviewIdsRef.current
      );
      writeCachedSlice('reviews', next);
      return next;
    });

    const writeTask = (async () => {
      try {
        const cleaned = cleanForFirestore(data);
        await setDoc(doc(db, 'reviews', id), cleaned, { merge: true });
        await logAdminAction('review_updated', id, `Updated review ${id}`);
      } catch (err) {
        console.error('Error updating review:', err);
      } finally {
        pendingReviewUpsertsRef.current.delete(id);
      }
    })();

    await Promise.race([
      writeTask,
      new Promise<void>(resolve => setTimeout(resolve, 350)),
    ]);
  };

  const deleteProductReview = async (id: string) => {
    if (!id) return;
    // Immediately tombstone & remove from state + local cache so deleted review disappears instantly and never flashes back
    deletedReviewIdsRef.current.add(id);
    pendingReviewUpsertsRef.current.delete(id);
    delete pendingReviewReactionsRef.current[id];

    setReviews(prev => {
      const next = normalizeReviewsList(
        prev.filter(r => r.id !== id),
        deletedReviewIdsRef.current
      );
      writeCachedSlice('reviews', next);
      return next;
    });

    const deleteTask = (async () => {
      try {
        await deleteDoc(doc(db, 'reviews', id));
        await logAdminAction('review_deleted', id, `Deleted review ${id}`);
      } catch (err) {
        console.error('Error deleting review:', err);
      }
    })();

    await Promise.race([
      deleteTask,
      new Promise<void>(resolve => setTimeout(resolve, 350)),
    ]);
  };
  
  const [cart, setCart] = useState<CartItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('mr_books_cart');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item: any) =>
          item &&
          typeof item.productId === 'string' &&
          typeof item.variantId === 'string' &&
          typeof item.title === 'string' &&
          Number(item.quantity) > 0
      );
    } catch {
      return [];
    }
  });
  const [wishlist, setWishlist] = useState<string[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('mr_books_cart', JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  const [directCheckoutItems, setDirectCheckoutItems] = useState<CartItem[] | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.sessionStorage.getItem('mr_books_direct_checkout');
      if (!raw || raw === 'null') return null;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return null;
      return parsed.filter(
        (item: any) =>
          item &&
          typeof item.productId === 'string' &&
          typeof item.variantId === 'string' &&
          typeof item.title === 'string' &&
          Number(item.quantity) > 0
      );
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (directCheckoutItems === null) {
        window.sessionStorage.removeItem('mr_books_direct_checkout');
      } else {
        window.sessionStorage.setItem(
          'mr_books_direct_checkout',
          JSON.stringify(directCheckoutItems)
        );
      }
    } catch {
      // ignore storage errors
    }
  }, [directCheckoutItems]);
  
  const initialRoute = getPageFromLocation();
  const [activePage, setActivePageState] = useState<string>(initialRoute.page);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(initialRoute.productId);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [selectedSeriesFilter, setSelectedSeriesFilterState] = useState<string>(initialRoute.series);
  const selectedSeriesFilterRef = React.useRef<string>(initialRoute.series);
  const setSelectedSeriesFilter = (series: string) => {
    const normalized = normalizeSeriesName(series);
    selectedSeriesFilterRef.current = normalized;
    setSelectedSeriesFilterState(normalized);
    if (typeof window !== 'undefined' && activePageRef.current === 'books') {
      const nextPath = buildBooksPathWithSeries(normalized);
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== nextPath) {
        try {
          window.history.replaceState({ page: 'books', series: normalized }, '', nextPath);
        } catch {
          // ignore
        }
      }
    }
  };
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  const [darkMode, setDarkModeState] = useState<boolean>(() => {
    return getInitialTheme() === 'dark';
  });

  const setDarkMode = (dark: boolean) => {
    setDarkModeState(dark);
    persistThemeChoice(dark ? 'dark' : 'light');
    applyThemeToDom(dark);
  };

  const toggleDarkMode = () => {
    setDarkModeState(prev => {
      const next = toggleThemeHelper(prev);
      persistThemeChoice(next ? 'dark' : 'light');
      applyThemeToDom(next);
      return next;
    });
  };

  useEffect(() => {
    applyThemeToDom(darkMode);
  }, [darkMode]);

  const hasWarmStoreCache = hasCachedSlice('products') && hasCachedSlice('settings');

  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('skeleton=1')) {
      return true;
    }
    return !hasWarmStoreCache;
  });

  const [isStoreHydrated, setIsStoreHydrated] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('skeleton=1')) {
      return false;
    }
    return hasWarmStoreCache;
  });

  const triggerSkeletonPreview = (durationMs = 1500) => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
    }, durationMs);
  };
  
  const [settings, setSettings] = useState<StoreSettings>(() =>
    sanitizeStoreSettings(
      readCachedSlice<StoreSettings>('settings', COLD_NEUTRAL_SETTINGS)
    )
  );

  const [homeConfig, setHomeConfig] = useState<HomeConfig>(() =>
    resolveHomeConfig(
      readCachedSlice<HomeConfig>('homeConfig', DEFAULT_HOME_CONFIG),
      readCachedSlice<Partial<StoreSettings>>('settings', {})
    )
  );

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() =>
    resolveSiteSettings(
      readCachedSlice<SiteSettings>('siteSettings', DEFAULT_SITE_SETTINGS),
      readCachedSlice<HomeConfig>('homeConfig', DEFAULT_HOME_CONFIG)
    )
  );

  // Real-time SEO, OpenGraph, and Favicon head synchronization
  useEffect(() => {
    if (settings.metaTitle) {
      document.title = settings.metaTitle;
    } else if (settings.storeName) {
      document.title = `${settings.storeName} - ${settings.tagline || 'Online Bookstore & Stationery'}`;
    }

    const updateMetaTag = (propertyOrName: string, content: string, isProperty = true) => {
      if (!content) return;
      const attr = isProperty ? 'property' : 'name';
      let tag = document.querySelector(`meta[${attr}="${propertyOrName}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attr, propertyOrName);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };

    if (settings.metaDescription) {
      updateMetaTag('description', settings.metaDescription, false);
      updateMetaTag('og:description', settings.metaDescription, true);
    }
    if (settings.metaTitle) {
      updateMetaTag('og:title', settings.metaTitle, true);
    }
    if (settings.ogImageUrl) {
      updateMetaTag('og:image', settings.ogImageUrl, true);
    }
    if (settings.keywords) {
      updateMetaTag('keywords', settings.keywords, false);
    }
    if (settings.facebookDomainVerification) {
      updateMetaTag('facebook-domain-verification', settings.facebookDomainVerification, false);
    }

    // Initialize Facebook Browser Pixel & CAPI customer match context
    initFacebookBrowserPixel(settings, {
      externalId: currentUser?.uid || visitorId,
      email: currentUser?.email || undefined,
      fullName: currentUser?.displayName || undefined,
    });

    // Real-time Favicon update
    const defaultBookFavicon =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 36'%3E%3Crect width='36' height='36' rx='8' fill='%23D71920'/%3E%3Cpath d='M10 11c3.5 0 6.5 1.2 8 3 1.5-1.8 4.5-3 8-3v15c-3.5 0-6.5 1.2-8 3-1.5-1.8-4.5-3-8-3V11z' fill='none' stroke='%23ffffff' stroke-width='2.4' stroke-linejoin='round'/%3E%3Cpath d='M18 14v15' stroke='%23ffffff' stroke-width='2.2'/%3E%3C/svg%3E";
    const favHref = isValidImageUrl(settings.faviconUrl)
      ? settings.faviconUrl!.trim()
      : defaultBookFavicon;
    const rels = ['icon', 'shortcut icon', 'apple-touch-icon'];
    rels.forEach(rel => {
      let link = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.rel = rel;
        document.head.appendChild(link);
      }
      link.href = favHref;
    });
  }, [settings, currentUser, visitorId]);

  // Track PageView on route navigation across the storefront
  useEffect(() => {
    if (activePage === 'admin') return;
    void trackFacebookConversionEvent({
      eventName: 'PageView',
      settings,
      customData: {
        content_name: `Page: ${activePage}`,
        currency: 'BDT',
      },
      customerProfile: {
        externalId: currentUser?.uid || visitorId,
        email: currentUser?.email || undefined,
        fullName: currentUser?.displayName || undefined,
      },
      uniqueKey: `${activePage}_${selectedProductId || 'index'}`,
    });
  }, [activePage, selectedProductId]);

  const allowAdminExitRef = React.useRef<boolean>(false);
  const activePageRef = React.useRef<string>(activePage);
  useEffect(() => {
    activePageRef.current = activePage;
  }, [activePage]);

  const setActivePage = (page: string, productId?: string, options?: { exitAdmin?: boolean }) => {
    if (options?.exitAdmin) {
      allowAdminExitRef.current = true;
    } else if (page === 'admin') {
      allowAdminExitRef.current = false;
    }

    setActivePageState(page);
    if (productId) setSelectedProductId(productId);

    if (typeof window !== 'undefined') {
      const currentParams = new URLSearchParams(window.location.search);
      const devSuffix = currentParams.get('dev') === '1' ? '?dev=1' : '';
      let targetPath = '/';
      if (page === 'admin') targetPath = `/admin${devSuffix}`;
      else if (page === 'books' || page === 'shop') targetPath = buildBooksPathWithSeries(selectedSeriesFilterRef.current);
      else if (page === 'stationery') targetPath = '/stationery';
      else if (page === 'cart') targetPath = '/cart';
      else if (page === 'checkout') targetPath = '/checkout';
      else if (page === 'order-success') targetPath = '/order-success';
      else if (page === 'my-orders') targetPath = '/my-orders';
      else if (page === 'authors') targetPath = '/authors';
      else if (page === 'publishers') targetPath = '/publishers';
      else if (page === 'categories') targetPath = '/categories';
      else if (page === 'product-detail' && productId) targetPath = `/product/${encodeURIComponent(productId)}`;

      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== targetPath) {
        try {
          window.history.pushState({ page, productId }, '', targetPath);
        } catch {
          window.location.hash = targetPath.replace(/^\//, '');
        }
      }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const handlePopState = () => {
      const loc = getPageFromLocation();
      if (activePageRef.current === 'admin' && loc.page !== 'admin' && !allowAdminExitRef.current) {
        const currentParams = new URLSearchParams(window.location.search);
        const devSuffix = currentParams.get('dev') === '1' ? '?dev=1' : '';
        try {
          window.history.pushState({ page: 'admin', tab: 'overview' }, '', `/admin${devSuffix}`);
        } catch {
          // ignore
        }
        setActivePageState('admin');
        return;
      }
      allowAdminExitRef.current = false;
      setActivePageState(loc.page);
      selectedSeriesFilterRef.current = loc.series;
      setSelectedSeriesFilterState(loc.series);
      if (loc.productId) setSelectedProductId(loc.productId);
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, []);



  const hasLiveSettingsRef = useRef<boolean>(hasWarmStoreCache);
  const criticalHydrationRef = useRef<CriticalHydrationState>({
    settings: hasWarmStoreCache,
    homeConfig: hasWarmStoreCache,
    siteSettings: hasWarmStoreCache,
    banners: hasWarmStoreCache,
    categories: hasWarmStoreCache,
    products: hasWarmStoreCache,
    coupons: hasWarmStoreCache,
    authors: hasWarmStoreCache,
    publishers: hasWarmStoreCache,
    productDetailDoc: false,
  });

  const markSliceHydrated = (slice: keyof CriticalHydrationState) => {
    if (!criticalHydrationRef.current[slice]) {
      criticalHydrationRef.current[slice] = true;
    }
    const forceSkel =
      typeof window !== 'undefined' && window.location.search.includes('skeleton=1');
    if (areCriticalStoreSlicesReady(criticalHydrationRef.current, activePageRef.current)) {
      setIsStoreHydrated(true);
      if (!forceSkel) {
        setIsLoading(false);
      }
    }
  };

  // Re-evaluate hydration gate if user switches pages during initial load
  useEffect(() => {
    if (isStoreHydrated) return;
    if (areCriticalStoreSlicesReady(criticalHydrationRef.current, activePage)) {
      const forceSkel =
        typeof window !== 'undefined' && window.location.search.includes('skeleton=1');
      setIsStoreHydrated(true);
      if (!forceSkel) {
        setIsLoading(false);
      }
    }
  }, [activePage, isStoreHydrated]);

  // Safety ceiling so Skeleton Screens never hang on offline or high-latency connections
  useEffect(() => {
    if (!isLoading) return;
    if (typeof window !== 'undefined' && window.location.search.includes('skeleton=1')) {
      return;
    }
    const maxMs = resolveColdHydrationTimeoutMs(settings.skeletonMaxDurationMs);
    const timer = setTimeout(() => {
      setIsLoading(false);
      setIsStoreHydrated(true);
    }, maxMs);
    return () => clearTimeout(timer);
  }, [isLoading, settings.skeletonMaxDurationMs]);

  const [cacheTelemetry, setCacheTelemetry] = useState<{
    lastSource: 'cache' | 'server' | 'local-storage';
    cacheHits: number;
    networkFetches: number;
    lastSyncAt: number;
  }>(() => ({
    lastSource: hasCachedSlice('products') ? 'local-storage' : 'cache',
    cacheHits: hasCachedSlice('products') ? 1 : 0,
    networkFetches: 0,
    lastSyncAt: Date.now(),
  }));

  const refreshStoreCacheFirst = async (forceNetwork = false) => {
    const strategy = forceNetwork
      ? 'network-first'
      : resolveFirestoreFetchStrategy(settings.firestoreFetchStrategy);
    const enableIndexing = settings.enableIndexedQuerySnapshots !== false;
    const queryLimit = resolveFirestoreQueryLimit(settings.firestoreQueryLimit);

    let hits = 0;
    let netCount = 0;
    let latestSource: 'cache' | 'server' = 'cache';

    try {
      const [
        settingsRes,
        homeConfigRes,
        siteSettingsRes,
        productsRes,
        categoriesRes,
        authorsRes,
        publishersRes,
        bannersRes,
        paymentsRes,
        reviewsRes,
        reelsRes
      ] = await Promise.all([
        getDocCacheFirst<StoreSettings>(doc(db, 'settings', 'general'), strategy),
        getDocCacheFirst<HomeConfig>(doc(db, 'settings', 'homeConfig'), strategy),
        getDocCacheFirst<SiteSettings>(doc(db, 'settings', 'siteSettings'), strategy),
        getQueryDocsCacheFirst<Product>(
          buildIndexedQuery(collection(db, 'products'), enableIndexing, queryLimit),
          strategy
        ),
        getQueryDocsCacheFirst<Category>(
          buildIndexedQuery(collection(db, 'categories'), enableIndexing, queryLimit),
          strategy
        ),
        getQueryDocsCacheFirst<Author>(
          buildIndexedQuery(collection(db, 'authors'), enableIndexing, queryLimit),
          strategy
        ),
        getQueryDocsCacheFirst<Publisher>(
          buildIndexedQuery(collection(db, 'publishers'), enableIndexing, queryLimit),
          strategy
        ),
        getQueryDocsCacheFirst<Banner>(
          buildIndexedQuery(collection(db, 'banners'), enableIndexing, queryLimit),
          strategy
        ),
        getQueryDocsCacheFirst<PaymentMethodConfig>(
          buildIndexedQuery(collection(db, 'payment_methods'), enableIndexing, queryLimit),
          strategy
        ),
        getQueryDocsCacheFirst<Review>(
          buildIndexedQuery(collection(db, 'reviews'), enableIndexing, queryLimit),
          strategy
        ),
        getQueryDocsCacheFirst<Reel>(
          buildIndexedQuery(collection(db, 'reels'), enableIndexing, queryLimit),
          strategy
        )
      ]);

      const recordSource = (src: 'cache' | 'server') => {
        if (src === 'cache') hits += 1;
        else {
          netCount += 1;
          latestSource = 'server';
        }
      };

      if (settingsRes.data) {
        recordSource(settingsRes.source);
        const st = sanitizeStoreSettings(settingsRes.data);
        setSettings(prev => {
          const base = hasLiveSettingsRef.current ? prev : DEFAULT_SETTINGS_TEMPLATE;
          const merged = { ...base, ...st };
          hasLiveSettingsRef.current = true;
          writeCachedSlice('settings', merged);
          return merged;
        });
        markSliceHydrated('settings');
      } else if (settingsRes.source === 'server') {
        setSettings(prev => {
          const merged = hasLiveSettingsRef.current ? prev : DEFAULT_SETTINGS_TEMPLATE;
          hasLiveSettingsRef.current = true;
          return merged;
        });
        markSliceHydrated('settings');
      }

      if (homeConfigRes.data) {
        recordSource(homeConfigRes.source);
        setHomeConfig(prev => {
          const merged = resolveHomeConfig({ ...prev, ...homeConfigRes.data }, settingsRes.data);
          writeCachedSlice('homeConfig', merged);
          return merged;
        });
        markSliceHydrated('homeConfig');
      } else if (settingsRes.data || homeConfigRes.source === 'server') {
        setHomeConfig(prev => {
          const merged = resolveHomeConfig(prev, settingsRes.data);
          writeCachedSlice('homeConfig', merged);
          return merged;
        });
        markSliceHydrated('homeConfig');
      }

      if (siteSettingsRes.data) {
        recordSource(siteSettingsRes.source);
        const resolvedSite = resolveSiteSettings(siteSettingsRes.data, homeConfigRes.data);
        setSiteSettings(resolvedSite);
        writeCachedSlice('siteSettings', resolvedSite);
        markSliceHydrated('siteSettings');
      } else if (siteSettingsRes.source === 'server') {
        const resolvedSite = resolveSiteSettings(undefined, homeConfigRes.data);
        setSiteSettings(resolvedSite);
        writeCachedSlice('siteSettings', resolvedSite);
        markSliceHydrated('siteSettings');
      }

      if (productsRes.items.length > 0 || productsRes.source === 'server') {
        recordSource(productsRes.source);
        const dedupedProducts = dedupeProductsById(productsRes.items);
        setProducts(dedupedProducts);
        writeCachedSlice('products', dedupedProducts);
        if (productsRes.source === 'server') {
          markProductsCacheInitialized();
        }
        markSliceHydrated('products');
      }

      if (categoriesRes.items.length > 0 || categoriesRes.source === 'server') {
        recordSource(categoriesRes.source);
        const dedupedCats = dedupeById(categoriesRes.items);
        categoriesRef.current = dedupedCats;
        setCategories(dedupedCats);
        writeCachedSlice('categories', dedupedCats);
        if (categoriesRes.source === 'server') {
          markSliceInitialized(CATEGORIES_INITIALIZED_KEY);
        }
        markSliceHydrated('categories');
      }

      if (authorsRes.items.length > 0 || authorsRes.source === 'server') {
        recordSource(authorsRes.source);
        const dedupedAuthors = dedupeById(authorsRes.items);
        authorsRef.current = dedupedAuthors;
        setAuthors(dedupedAuthors);
        writeCachedSlice('authors', dedupedAuthors);
        if (authorsRes.source === 'server') {
          markSliceInitialized(AUTHORS_INITIALIZED_KEY);
        }
        markSliceHydrated('authors');
      }

      const pubDirRes = await getDocCacheFirst<{ items?: Publisher[]; initialized?: boolean }>(
        doc(db, 'settings', 'publishers_directory'),
        strategy
      );
      primaryPublishersSnapshotRef.current = {
        received: publishersRes.items.length > 0 || publishersRes.source === 'server',
        fromServer: publishersRes.source === 'server',
        items: publishersRes.items,
      };
      backupPublishersDocRef.current = {
        received: pubDirRes.data !== null || pubDirRes.source === 'server',
        fromServer: pubDirRes.source === 'server',
        exists: Boolean(pubDirRes.data),
        initialized: Boolean(pubDirRes.data?.initialized),
        items: Array.isArray(pubDirRes.data?.items) ? pubDirRes.data.items : [],
      };
      const reconciledPubs = resolveAuthoritativePublishersList(
        primaryPublishersSnapshotRef.current,
        backupPublishersDocRef.current
      );
      if (reconciledPubs) {
        recordSource(
          publishersRes.source === 'server' || pubDirRes.source === 'server' ? 'server' : 'cache'
        );
        const safeItems = reconcileIncomingPublishers({
          incoming: reconciledPubs.items,
          deletedIds: deletedPublisherIdsRef.current,
          pendingUpserts: pendingPublisherUpsertsRef.current,
        });
        publishersRef.current = safeItems;
        setPublishers(safeItems);
        writeCachedSlice('publishers', safeItems);
        if (reconciledPubs.markInitialized) {
          markSliceInitialized(PUBLISHERS_INITIALIZED_KEY);
        }
        markSliceHydrated('publishers');
      }

      if (bannersRes.items.length > 0 || bannersRes.source === 'server') {
        recordSource(bannersRes.source);
        setBanners(bannersRes.items);
        if (bannersRes.items.length > 0) {
          writeCachedSlice('banners', bannersRes.items);
        }
        markSliceHydrated('banners');
      }

      if (paymentsRes.items.length > 0 || paymentsRes.source === 'server') {
        recordSource(paymentsRes.source);
        const sanitizedMethods = paymentsRes.items.map(m => sanitizePaymentMethod(m));
        setPaymentMethods(sanitizedMethods);
        writeCachedSlice('paymentMethods', sanitizedMethods);
      }

      if (reviewsRes.items.length > 0 || reviewsRes.source === 'server') {
        recordSource(reviewsRes.source);
        if (reviewsRes.source === 'server') {
          const incomingIds = new Set(reviewsRes.items.map(r => r.id));
          for (const deletedId of Array.from(deletedReviewIdsRef.current)) {
            if (!incomingIds.has(deletedId)) {
              deletedReviewIdsRef.current.delete(deletedId);
            }
          }
        }
        setReviews(prev => {
          const pendingIds = Object.keys(pendingReviewReactionsRef.current).filter(
            id => (pendingReviewReactionsRef.current[id] || 0) > 0
          );
          const merged = reconcileIncomingReviews({
            incoming: reviewsRes.items,
            current: prev,
            pendingReactionIds: pendingIds,
            deletedIds: deletedReviewIdsRef.current,
            pendingUpserts: pendingReviewUpsertsRef.current,
          });
          writeCachedSlice('reviews', merged);
          return merged;
        });
      }

      if (reelsRes.items.length > 0 || reelsRes.source === 'server') {
        const skipStaleCache =
          reelsRes.source === 'cache' && Date.now() - lastReelMutationAtRef.current < 3000;
        if (!skipStaleCache) {
          recordSource(reelsRes.source);
          if (reelsRes.source === 'server') {
            const incomingIds = new Set(reelsRes.items.map(r => r.id));
            for (const deletedId of Array.from(deletedReelIdsRef.current)) {
              if (!incomingIds.has(deletedId)) {
                deletedReelIdsRef.current.delete(deletedId);
              }
            }
            for (const pendingId of Array.from(pendingReelUpsertsRef.current.keys())) {
              if (incomingIds.has(pendingId)) {
                pendingReelUpsertsRef.current.delete(pendingId);
              }
            }
          }
          const mergedReels = reconcileIncomingReels({
            incoming: reelsRes.items,
            deletedIds: deletedReelIdsRef.current,
            pendingUpserts: pendingReelUpsertsRef.current,
          });
          setReels(mergedReels);
          writeCachedSlice('reels', mergedReels);
        }
      }

      setCacheTelemetry(prev => ({
        lastSource: latestSource,
        cacheHits: prev.cacheHits + hits,
        networkFetches: prev.networkFetches + netCount,
        lastSyncAt: Date.now()
      }));
    } catch (err) {
      console.warn('Cache-first hydration pass notice:', err);
    } finally {
      if (typeof window === 'undefined' || !window.location.search.includes('skeleton=1')) {
        setIsLoading(false);
        setIsStoreHydrated(true);
      }
    }
  };

  const clearLocalStoreCache = () => {
    clearAllCachedSlices();
    setCacheTelemetry(prev => ({
      ...prev,
      lastSource: 'server',
      lastSyncAt: Date.now()
    }));
    void refreshStoreCacheFirst(true);
  };

  // 1. Zero-Waterfall REST Prefetch (<head> t=0ms) + IndexedDB Cache-First + Real-Time Firestore Listeners
  useEffect(() => {
    let cancelled = false;
    const serverConfirmed: Record<string, boolean> = {};
    const forceSkeleton = typeof window !== 'undefined' && window.location.search.includes('skeleton=1');
    const strategy = resolveFirestoreFetchStrategy(settings.firestoreFetchStrategy);
    const enableIndexing = settings.enableIndexedQuerySnapshots !== false;
    const queryLimit = resolveFirestoreQueryLimit(settings.firestoreQueryLimit);

    const applyIncomingSettings = (rawSt: StoreSettings, isServer: boolean) => {
      const st = sanitizeStoreSettings(rawSt);
      setSettings(prev => {
        const base = hasLiveSettingsRef.current ? prev : DEFAULT_SETTINGS_TEMPLATE;
        const merged = { ...base, ...st };
        hasLiveSettingsRef.current = true;
        writeCachedSlice('settings', merged);
        return merged;
      });
      if (isServer) {
        serverConfirmed.settings = true;
      }
      markSliceHydrated('settings');
    };

    const applyResolvedPublishersFromListeners = () => {
      const reconciled = resolveAuthoritativePublishersList(
        primaryPublishersSnapshotRef.current,
        backupPublishersDocRef.current
      );
      if (!reconciled) return;

      const primaryConfirmed = primaryPublishersSnapshotRef.current.fromServer;
      const backupConfirmed = backupPublishersDocRef.current.fromServer;
      if (primaryConfirmed && backupConfirmed) {
        const incomingIds = new Set(reconciled.items.map(p => p.id));
        for (const deletedId of Array.from(deletedPublisherIdsRef.current)) {
          if (!incomingIds.has(deletedId)) {
            deletedPublisherIdsRef.current.delete(deletedId);
          }
        }
        for (const pendingId of Array.from(pendingPublisherUpsertsRef.current.keys())) {
          if (incomingIds.has(pendingId)) {
            pendingPublisherUpsertsRef.current.delete(pendingId);
          }
        }
      }

      const safeItems = reconcileIncomingPublishers({
        incoming: reconciled.items,
        deletedIds: deletedPublisherIdsRef.current,
        pendingUpserts: pendingPublisherUpsertsRef.current,
      });
      publishersRef.current = safeItems;
      setPublishers(safeItems);
      writeCachedSlice('publishers', safeItems);
      if (reconciled.markInitialized) {
        markSliceInitialized(PUBLISHERS_INITIALIZED_KEY);
      }
      markSliceHydrated('publishers');
    };

    // Consume <head> t=0ms parallel REST prefetch promises immediately
    const hasEarlyPrefetch = Boolean(getEarlyPrefetchPromise('products'));
    if (strategy !== 'realtime-snapshot' && hasEarlyPrefetch) {
      const pSettings = getEarlyPrefetchPromise('settings');
      if (pSettings) {
        pSettings
          .then(raw => {
            if (cancelled) return;
            const docs = decodeFirestoreRestCollection<Record<string, any>>(raw);
            if (!docs) return;

            const generalDoc = docs.find(d => d.id === 'general') as (StoreSettings & { id: string }) | undefined;
            if (!serverConfirmed.settings) {
              if (generalDoc) {
                applyIncomingSettings(generalDoc, true);
              } else {
                serverConfirmed.settings = true;
                setSettings(prev => {
                  const next = hasLiveSettingsRef.current ? prev : DEFAULT_SETTINGS_TEMPLATE;
                  hasLiveSettingsRef.current = true;
                  return next;
                });
                markSliceHydrated('settings');
              }
            }

            const homeCfgDoc = docs.find(d => d.id === 'homeConfig') as (Partial<HomeConfig> & { id: string }) | undefined;
            if (!serverConfirmed.homeConfig) {
              serverConfirmed.homeConfig = true;
              if (homeCfgDoc) {
                setHomeConfig(prev => {
                  const merged = resolveHomeConfig({ ...prev, ...homeCfgDoc }, generalDoc);
                  writeCachedSlice('homeConfig', merged);
                  return merged;
                });
              } else {
                setHomeConfig(prev => {
                  const merged = resolveHomeConfig(prev, generalDoc);
                  writeCachedSlice('homeConfig', merged);
                  return merged;
                });
              }
              markSliceHydrated('homeConfig');
            }

            const siteSettingsDoc = docs.find(d => d.id === 'siteSettings') as (Partial<SiteSettings> & { id: string }) | undefined;
            if (!serverConfirmed.siteSettings) {
              serverConfirmed.siteSettings = true;
              const resolved = resolveSiteSettings(siteSettingsDoc, homeCfgDoc);
              setSiteSettings(resolved);
              writeCachedSlice('siteSettings', resolved);
              markSliceHydrated('siteSettings');
            }

            const pubDirDoc = docs.find(d => d.id === 'publishers_directory') as
              | { id: string; items?: Publisher[]; initialized?: boolean }
              | undefined;
            if (!serverConfirmed.publishers && Date.now() - lastPublisherMutationAtRef.current >= 2500) {
              backupPublishersDocRef.current = {
                received: true,
                fromServer: true,
                exists: Boolean(pubDirDoc),
                initialized: Boolean(pubDirDoc?.initialized),
                items: Array.isArray(pubDirDoc?.items) ? pubDirDoc.items : [],
              };
              applyResolvedPublishersFromListeners();
            }
          })
          .catch(() => {});
      }

      const pBanners = getEarlyPrefetchPromise('banners');
      if (pBanners) {
        pBanners
          .then(raw => {
            if (cancelled || serverConfirmed.banners) return;
            const decoded = decodeFirestoreRestCollection<Banner>(raw);
            if (decoded === null) return;
            serverConfirmed.banners = true;
            setBanners(decoded);
            if (decoded.length > 0) {
              writeCachedSlice('banners', decoded);
            }
            markSliceHydrated('banners');
          })
          .catch(() => {});
      }

      const pCategories = getEarlyPrefetchPromise('categories');
      if (pCategories) {
        pCategories
          .then(raw => {
            if (cancelled || serverConfirmed.categories) return;
            const decoded = decodeFirestoreRestCollection<Category>(raw);
            if (decoded === null) return;
            serverConfirmed.categories = true;
            const deduped = dedupeById(decoded);
            categoriesRef.current = deduped;
            setCategories(deduped);
            writeCachedSlice('categories', deduped);
            markSliceInitialized(CATEGORIES_INITIALIZED_KEY);
            markSliceHydrated('categories');
          })
          .catch(() => {});
      }

      const pProducts = getEarlyPrefetchPromise('products');
      if (pProducts) {
        pProducts
          .then(raw => {
            if (cancelled || serverConfirmed.products) return;
            const decoded = decodeFirestoreRestCollection<Product>(raw);
            if (decoded === null) return;
            serverConfirmed.products = true;
            const deduped = dedupeProductsById(decoded);
            setProducts(deduped);
            writeCachedSlice('products', deduped);
            markProductsCacheInitialized();
            markSliceHydrated('products');
            setCacheTelemetry(prev => ({
              lastSource: 'server',
              cacheHits: prev.cacheHits,
              networkFetches: prev.networkFetches + 1,
              lastSyncAt: Date.now()
            }));
          })
          .catch(() => {});
      }

      const pProductDetail = getEarlyPrefetchPromise('productDetail');
      if (pProductDetail) {
        pProductDetail
          .then(raw => {
            if (cancelled) return;
            const decoded = decodeFirestoreRestDocument<Product>(raw);
            if (decoded) {
              setProducts(prev =>
                prev.some(item => item.id === decoded.id) ? prev : dedupeProductsById([decoded, ...prev])
              );
              markSliceHydrated('productDetailDoc');
            }
          })
          .catch(() => {});
      }

      const pAuthors = getEarlyPrefetchPromise('authors');
      if (pAuthors) {
        pAuthors
          .then(raw => {
            if (cancelled || serverConfirmed.authors) return;
            const decoded = decodeFirestoreRestCollection<Author>(raw);
            if (decoded === null) return;
            serverConfirmed.authors = true;
            const deduped = dedupeById(decoded);
            authorsRef.current = deduped;
            setAuthors(deduped);
            writeCachedSlice('authors', deduped);
            markSliceInitialized(AUTHORS_INITIALIZED_KEY);
            markSliceHydrated('authors');
          })
          .catch(() => {});
      }

      const pPublishers = getEarlyPrefetchPromise('publishers');
      if (pPublishers) {
        pPublishers
          .then(raw => {
            if (cancelled || serverConfirmed.publishers) return;
            const decoded = decodeFirestoreRestCollection<Publisher>(raw);
            if (decoded === null) return;
            serverConfirmed.publishers = true;
            const deduped = dedupeById(decoded);
            primaryPublishersSnapshotRef.current = {
              received: true,
              fromServer: true,
              items: deduped,
            };
            applyResolvedPublishersFromListeners();
          })
          .catch(() => {});
      }

      const pCoupons = getEarlyPrefetchPromise('coupons');
      if (pCoupons) {
        pCoupons
          .then(raw => {
            if (cancelled || serverConfirmed.coupons) return;
            const decoded = decodeFirestoreRestCollection<Coupon>(raw);
            if (decoded === null) return;
            serverConfirmed.coupons = true;
            if (decoded.length > 0) {
              decoded.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
              const loaded = resolveActiveCoupons(decoded, { allowFallbackDefaults: false });
              setCoupons(loaded);
              writeCachedSlice('coupons', loaded);
            } else {
              setCoupons([]);
              writeCachedSlice('coupons', []);
            }
            markSliceHydrated('coupons');
          })
          .catch(() => {});
      }

      const pReviews = getEarlyPrefetchPromise('reviews');
      if (pReviews) {
        pReviews
          .then(raw => {
            if (cancelled || serverConfirmed.reviews) return;
            const decoded = decodeFirestoreRestCollection<Review>(raw);
            if (decoded === null) return;
            serverConfirmed.reviews = true;
            setReviews(decoded);
            writeCachedSlice('reviews', decoded);
          })
          .catch(() => {});
      }

      const pReels = getEarlyPrefetchPromise('reels');
      if (pReels) {
        pReels
          .then(raw => {
            if (cancelled || serverConfirmed.reels) return;
            if (Date.now() - lastReelMutationAtRef.current < 3000) return;
            const decoded = decodeFirestoreRestCollection<Reel>(raw);
            if (decoded === null) return;
            // Never let an empty REST prefetch wipe out locally cached reels before onSnapshot confirms from server
            if (decoded.length === 0) return;
            serverConfirmed.reels = true;
            const incomingIds = new Set(decoded.map(r => r.id));
            for (const pendingId of Array.from(pendingReelUpsertsRef.current.keys())) {
              if (incomingIds.has(pendingId)) {
                pendingReelUpsertsRef.current.delete(pendingId);
              }
            }
            const merged = reconcileIncomingReels({
              incoming: decoded,
              deletedIds: deletedReelIdsRef.current,
              pendingUpserts: pendingReelUpsertsRef.current,
            });
            setReels(merged);
            writeCachedSlice('reels', merged);
          })
          .catch(() => {});
      }
    } else if (strategy !== 'realtime-snapshot') {
      void refreshStoreCacheFirst(strategy === 'network-first');
    }

    const productsQuery = buildIndexedQuery(collection(db, 'products'), enableIndexing, queryLimit);
    const categoriesQuery = buildIndexedQuery(collection(db, 'categories'), enableIndexing, queryLimit);
    const authorsQuery = buildIndexedQuery(collection(db, 'authors'), enableIndexing, queryLimit);
    const publishersQuery = buildIndexedQuery(collection(db, 'publishers'), enableIndexing, queryLimit);
    const bannersQuery = buildIndexedQuery(collection(db, 'banners'), enableIndexing, queryLimit);
    const reviewsQuery = buildIndexedQuery(collection(db, 'reviews'), enableIndexing, queryLimit);
    const reelsQuery = buildIndexedQuery(collection(db, 'reels'), enableIndexing, queryLimit);

    const unsubProducts = onSnapshot(
      productsQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const fromCache = snapshot.metadata.fromCache;
        if (!shouldApplyRealtimeSnapshot(snapshot.empty, fromCache, Boolean(serverConfirmed.products))) {
          return;
        }
        if (!fromCache) {
          serverConfirmed.products = true;
        }
        const nextProducts = dedupeProductsById(
          snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Product))
        );
        if (nextProducts.length > 0 || !fromCache) {
          setProducts(nextProducts);
          writeCachedSlice('products', nextProducts);
          if (!fromCache) {
            markProductsCacheInitialized();
          }
          setCacheTelemetry(prev => ({
            lastSource: fromCache ? 'cache' : 'server',
            cacheHits: fromCache ? prev.cacheHits + 1 : prev.cacheHits,
            networkFetches: !fromCache ? prev.networkFetches + 1 : prev.networkFetches,
            lastSyncAt: Date.now()
          }));
          markSliceHydrated('products');
        }
      },
      (err) => {
        console.warn('Products realtime listener notice:', err.message);
        if (!forceSkeleton) {
          setIsLoading(false);
        }
      }
    );

    const unsubCategories = onSnapshot(
      categoriesQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const fromCache = snapshot.metadata.fromCache;
        if (!shouldApplyRealtimeSnapshot(snapshot.empty, fromCache, Boolean(serverConfirmed.categories))) {
          return;
        }
        if (!fromCache) {
          serverConfirmed.categories = true;
        }
        const nextCategories = dedupeById(snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Category)));
        if (nextCategories.length > 0 || !fromCache) {
          categoriesRef.current = nextCategories;
          setCategories(nextCategories);
          writeCachedSlice('categories', nextCategories);
          if (!fromCache) {
            markSliceInitialized(CATEGORIES_INITIALIZED_KEY);
          }
          markSliceHydrated('categories');
        }
      },
      (err) => {
        console.warn('Categories realtime listener notice:', err.message);
      }
    );

    const unsubAuthors = onSnapshot(
      authorsQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const fromCache = snapshot.metadata.fromCache;
        if (!shouldApplyRealtimeSnapshot(snapshot.empty, fromCache, Boolean(serverConfirmed.authors))) {
          return;
        }
        if (fromCache && Date.now() - lastAuthorMutationAtRef.current < 2500) {
          return;
        }
        if (!fromCache) {
          serverConfirmed.authors = true;
        }
        const nextAuthors = dedupeById(snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Author)));
        if (nextAuthors.length > 0 || !fromCache) {
          authorsRef.current = nextAuthors;
          setAuthors(nextAuthors);
          writeCachedSlice('authors', nextAuthors);
          if (!fromCache) {
            markSliceInitialized(AUTHORS_INITIALIZED_KEY);
          }
          markSliceHydrated('authors');
        }
      },
      (err) => {
        console.warn('Authors realtime listener notice:', err.message);
      }
    );

    const unsubPublishers = onSnapshot(
      publishersQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const fromCache = snapshot.metadata.fromCache;
        if (fromCache && Date.now() - lastPublisherMutationAtRef.current < 2500) {
          return;
        }
        if (fromCache && snapshot.empty && serverConfirmed.publishers) {
          return;
        }
        if (fromCache && serverConfirmed.publishers) {
          return;
        }
        if (!fromCache) {
          serverConfirmed.publishers = true;
        }
        const nextPublishers = dedupeById(snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Publisher)));
        primaryPublishersSnapshotRef.current = {
          received: true,
          fromServer: !fromCache,
          items: nextPublishers,
        };
        applyResolvedPublishersFromListeners();
      },
      (err) => {
        console.warn('Publishers realtime listener notice:', err.message);
      }
    );

    const unsubPublishersSettingsBackup = onSnapshot(
      doc(db, 'settings', 'publishers_directory'),
      { includeMetadataChanges: true },
      (snap) => {
        const fromCache = snap.metadata.fromCache;
        if (fromCache && Date.now() - lastPublisherMutationAtRef.current < 2500) {
          return;
        }
        if (fromCache && serverConfirmed.publishers) {
          return;
        }
        const data = snap.exists() ? snap.data() : undefined;
        backupPublishersDocRef.current = {
          received: true,
          fromServer: !fromCache,
          exists: snap.exists(),
          initialized: Boolean(data?.initialized),
          items: Array.isArray(data?.items) ? (data.items as Publisher[]) : [],
        };
        applyResolvedPublishersFromListeners();
      },
      (err) => {
        console.warn('Publishers settings directory listener notice:', err.message);
      }
    );

    const unsubBanners = onSnapshot(
      bannersQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const fromCache = snapshot.metadata.fromCache;
        if (!shouldApplyRealtimeSnapshot(snapshot.empty, fromCache, Boolean(serverConfirmed.banners))) {
          return;
        }
        if (!fromCache) {
          serverConfirmed.banners = true;
        }
        const nextBanners = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Banner));
        if (nextBanners.length > 0 || !fromCache) {
          setBanners(nextBanners);
          if (nextBanners.length > 0) {
            writeCachedSlice('banners', nextBanners);
          }
          markSliceHydrated('banners');
        }
      },
      (err) => {
        console.warn('Banners realtime listener notice:', err.message);
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'general'),
      { includeMetadataChanges: true },
      (snap) => {
        const fromCache = snap.metadata.fromCache;
        if (!shouldApplyRealtimeSnapshot(!snap.exists(), fromCache, Boolean(serverConfirmed.settings))) {
          return;
        }
        if (!fromCache) {
          serverConfirmed.settings = true;
        }
        if (snap.exists()) {
          const rawSt = snap.data() as StoreSettings;
          applyIncomingSettings(rawSt, !fromCache);
          const st = sanitizeStoreSettings(rawSt);
          if (
            !fromCache &&
            (rawSt.logoUrl !== st.logoUrl ||
              rawSt.footerLogoUrl !== st.footerLogoUrl ||
              rawSt.faviconUrl !== st.faviconUrl ||
              rawSt.footerPaymentBannerUrl !== st.footerPaymentBannerUrl)
          ) {
            setDoc(
              doc(db, 'settings', 'general'),
              cleanForFirestore({
                logoUrl: st.logoUrl || '',
                footerLogoUrl: st.footerLogoUrl || '',
                faviconUrl: st.faviconUrl || '',
                footerPaymentBannerUrl: st.footerPaymentBannerUrl || '',
              }),
              { merge: true }
            ).catch(() => {});
          }
        } else if (!fromCache) {
          setSettings(prev => {
            const next = hasLiveSettingsRef.current ? prev : DEFAULT_SETTINGS_TEMPLATE;
            hasLiveSettingsRef.current = true;
            return next;
          });
          markSliceHydrated('settings');
        }
      },
      (err) => {
        console.warn('Settings realtime listener notice:', err.message);
      }
    );

    const unsubHomeConfig = onSnapshot(
      doc(db, 'settings', 'homeConfig'),
      { includeMetadataChanges: true },
      (snap) => {
        const fromCache = snap.metadata.fromCache;
        if (!shouldApplyRealtimeSnapshot(!snap.exists(), fromCache, Boolean(serverConfirmed.homeConfig))) {
          return;
        }
        if (!fromCache) {
          serverConfirmed.homeConfig = true;
        }
        if (snap.exists()) {
          const rawCfg = snap.data() as Partial<HomeConfig>;
          setHomeConfig(prev => {
            const merged = resolveHomeConfig({ ...prev, ...rawCfg });
            writeCachedSlice('homeConfig', merged);
            return merged;
          });
          const settingsMirror = buildSettingsMirrorFromHomeConfig(rawCfg);
          if (Object.keys(settingsMirror).length > 0) {
            setSettings(prev => {
              const nextSettings = { ...prev, ...settingsMirror };
              writeCachedSlice('settings', nextSettings);
              return nextSettings;
            });
          }
          markSliceHydrated('homeConfig');
        } else if (!fromCache) {
          markSliceHydrated('homeConfig');
        }
      },
      (err) => {
        console.warn('homeConfig realtime listener notice:', err.message);
      }
    );

    const unsubSiteSettings = onSnapshot(
      doc(db, 'settings', 'siteSettings'),
      { includeMetadataChanges: true },
      (snap) => {
        const fromCache = snap.metadata.fromCache;
        if (!shouldApplyRealtimeSnapshot(!snap.exists(), fromCache, Boolean(serverConfirmed.siteSettings))) {
          return;
        }
        if (!fromCache) {
          serverConfirmed.siteSettings = true;
        }
        if (snap.exists()) {
          const rawSite = snap.data() as Partial<SiteSettings>;
          const resolved = resolveSiteSettings(rawSite);
          setSiteSettings(resolved);
          writeCachedSlice('siteSettings', resolved);
          markSliceHydrated('siteSettings');
        } else if (!fromCache) {
          markSliceHydrated('siteSettings');
        }
      },
      (err) => {
        console.warn('siteSettings realtime listener notice:', err.message);
      }
    );

    const unsubReviews = onSnapshot(
      reviewsQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const fromCache = snapshot.metadata.fromCache;
        if (!shouldApplyRealtimeSnapshot(snapshot.empty, fromCache, Boolean(serverConfirmed.reviews))) {
          return;
        }
        if (!fromCache) {
          serverConfirmed.reviews = true;
        }
        const incomingReviews = snapshot.empty
          ? []
          : snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Review));

        if (!fromCache) {
          const incomingIds = new Set(incomingReviews.map(r => r.id));
          for (const deletedId of Array.from(deletedReviewIdsRef.current)) {
            if (!incomingIds.has(deletedId)) {
              deletedReviewIdsRef.current.delete(deletedId);
            }
          }
        }

        if (!snapshot.empty || !fromCache) {
          setReviews(prev => {
            const pendingIds = Object.keys(pendingReviewReactionsRef.current).filter(
              id => (pendingReviewReactionsRef.current[id] || 0) > 0
            );
            const merged = reconcileIncomingReviews({
              incoming: incomingReviews,
              current: prev,
              pendingReactionIds: pendingIds,
              deletedIds: deletedReviewIdsRef.current,
              pendingUpserts: pendingReviewUpsertsRef.current,
            });
            writeCachedSlice('reviews', merged);
            return merged;
          });
        }
      },
      (err) => {
        console.warn('Reviews realtime listener notice:', err.message);
      }
    );

    const unsubReels = onSnapshot(
      reelsQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const fromCache = snapshot.metadata.fromCache;
        if (fromCache && Date.now() - lastReelMutationAtRef.current < 3000) {
          return;
        }
        if (!shouldApplyRealtimeSnapshot(snapshot.empty, fromCache, Boolean(serverConfirmed.reels))) {
          return;
        }
        if (!fromCache) {
          serverConfirmed.reels = true;
        }
        const incomingReels = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Reel));
        if (!fromCache) {
          const incomingIds = new Set(incomingReels.map(r => r.id));
          for (const deletedId of Array.from(deletedReelIdsRef.current)) {
            if (!incomingIds.has(deletedId)) {
              deletedReelIdsRef.current.delete(deletedId);
            }
          }
          for (const pendingId of Array.from(pendingReelUpsertsRef.current.keys())) {
            if (incomingIds.has(pendingId)) {
              pendingReelUpsertsRef.current.delete(pendingId);
            }
          }
        }
        if (!snapshot.empty || !fromCache) {
          const nextReels = reconcileIncomingReels({
            incoming: incomingReels,
            deletedIds: deletedReelIdsRef.current,
            pendingUpserts: pendingReelUpsertsRef.current,
          });
          setReels(nextReels);
          writeCachedSlice('reels', nextReels);
        }
      },
      (err) => {
        console.warn('Reels realtime listener notice:', err.message);
      }
    );

    const unsubCoupons = onSnapshot(
      buildIndexedQuery(collection(db, 'coupons'), enableIndexing, queryLimit),
      { includeMetadataChanges: true },
      (snapshot) => {
        const fromCache = snapshot.metadata.fromCache;
        if (!shouldApplyRealtimeSnapshot(snapshot.empty, fromCache, Boolean(serverConfirmed.coupons))) {
          return;
        }
        if (!fromCache) {
          serverConfirmed.coupons = true;
        }
        if (!snapshot.empty) {
          const rawDocs = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Coupon));
          rawDocs.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          const loaded = resolveActiveCoupons(rawDocs, { allowFallbackDefaults: false });
          setCoupons(loaded);
          writeCachedSlice('coupons', loaded);
          markSliceHydrated('coupons');
        } else if (!fromCache) {
          setCoupons([]);
          writeCachedSlice('coupons', []);
          markSliceHydrated('coupons');
        }
      },
      (err) => {
        console.warn('Coupons realtime listener notice:', err.message);
      }
    );

    return () => {
      cancelled = true;
      unsubProducts();
      unsubCategories();
      unsubAuthors();
      unsubPublishers();
      unsubPublishersSettingsBackup();
      unsubBanners();
      unsubSettings();
      unsubHomeConfig();
      unsubSiteSettings();
      unsubReviews();
      unsubReels();
      unsubCoupons();
    };
  }, [settings.firestoreFetchStrategy, settings.enableIndexedQuerySnapshots, settings.firestoreQueryLimit]);

  // 1b. Deferred / On-Demand Payment Methods Listener (saves ~845KB on initial Homepage cold load)
  useEffect(() => {
    const needsPaymentsNow = activePage === 'checkout' || activePage === 'admin';
    if (!needsPaymentsNow && !isStoreHydrated) return;

    let cancelled = false;
    let delayTimer: ReturnType<typeof setTimeout> | null = null;
    let unsubPayments: (() => void) | null = null;
    let serverConfirmedPayments = false;

    const startPaymentsSync = () => {
      if (cancelled) return;
      const enableIndexing = settings.enableIndexedQuerySnapshots !== false;
      const queryLimit = resolveFirestoreQueryLimit(settings.firestoreQueryLimit);
      const paymentsQuery = buildIndexedQuery(collection(db, 'payment_methods'), enableIndexing, queryLimit);

      const earlyPayments = getEarlyPrefetchPromise('payment_methods');
      if (earlyPayments) {
        earlyPayments
          .then(raw => {
            if (cancelled || serverConfirmedPayments) return;
            const decoded = decodeFirestoreRestCollection<PaymentMethodConfig>(raw);
            if (decoded !== null) {
              serverConfirmedPayments = true;
              const sanitized = decoded.map(m => sanitizePaymentMethod(m));
              setPaymentMethods(sanitized);
              writeCachedSlice('paymentMethods', sanitized);
            }
          })
          .catch(() => {});
      }

      unsubPayments = onSnapshot(
        paymentsQuery,
        { includeMetadataChanges: true },
        (snapshot) => {
          const fromCache = snapshot.metadata.fromCache;
          if (!shouldApplyRealtimeSnapshot(snapshot.empty, fromCache, serverConfirmedPayments)) {
            return;
          }
          if (!fromCache) {
            serverConfirmedPayments = true;
          }
          const loadedPaymentMethods = snapshot.docs.map(d =>
            sanitizePaymentMethod({ ...d.data(), id: d.id } as PaymentMethodConfig)
          );
          if (loadedPaymentMethods.length > 0 || !fromCache) {
            setPaymentMethods(loadedPaymentMethods);
            writeCachedSlice('paymentMethods', loadedPaymentMethods);
          }
        },
        (err) => {
          console.warn('Payments realtime listener notice:', err.message);
        }
      );
    };

    if (needsPaymentsNow) {
      startPaymentsSync();
    } else {
      delayTimer = setTimeout(startPaymentsSync, 2500);
    }

    return () => {
      cancelled = true;
      if (delayTimer) clearTimeout(delayTimer);
      if (unsubPayments) unsubPayments();
    };
  }, [activePage, isStoreHydrated, settings.enableIndexedQuerySnapshots, settings.firestoreQueryLimit]);

  // 2. Auth-aware protected listeners: Orders & Payment Submissions
  // Prevents anonymous/customer permission-denied errors and protects customer privacy
  useEffect(() => {
    let unsubOrders: (() => void) | null = null;
    let unsubSubs: (() => void) | null = null;
    let unsubSubscribers: (() => void) | null = null;
    let unsubStaff: (() => void) | null = null;

    if (isAdmin) {
      // Administrator: Real-time sync for all orders, payment verification queues, subscribers, and staff members
      unsubOrders = onSnapshot(
        collection(db, 'orders'),
        (snapshot) => {
          setOrders(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Order)));
        },
        (err) => {
          console.warn('Admin orders listener notice:', err.message);
        }
      );

      unsubSubs = onSnapshot(
        collection(db, 'payment_submissions'),
        (snapshot) => {
          setPaymentSubmissions(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as PaymentSubmission)));
        },
        (err) => {
          console.warn('Admin submissions listener notice:', err.message);
        }
      );

      unsubSubscribers = onSnapshot(
        collection(db, 'subscribers'),
        (snapshot) => {
          setSubscribers(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Subscriber)));
        },
        (err) => {
          console.warn('Admin subscribers listener notice:', err.message);
        }
      );

      unsubStaff = onSnapshot(
        collection(db, 'admin_staff'),
        (snapshot) => {
          setStaffMembers(snapshot.docs.map(d => ({ ...d.data(), id: d.id } as AdminStaffMember)));
        },
        (err) => {
          console.warn('Admin staff listener notice:', err.message);
        }
      );
    } else if (currentUser) {
      // Authenticated Customer: Listen strictly to user's OWN orders
      const userOrdersQuery = query(collection(db, 'orders'), where('userId', '==', currentUser.uid));
      unsubOrders = onSnapshot(
        userOrdersQuery,
        (snapshot) => {
          setOrders(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Order)));
        },
        (err) => {
          console.warn('User orders listener notice:', err.message);
        }
      );
      setPaymentSubmissions([]);
      setStaffMembers([]);
    } else {
      // Guest / Anonymous: Do not attach listeners to orders or submissions
      setOrders([]);
      setPaymentSubmissions([]);
      setStaffMembers([]);
    }

    let unsubLiveChats: (() => void) | null = null;
    let adminChatChannel: BroadcastChannel | null = null;
    if (isAdmin) {
      unsubLiveChats = onSnapshot(
        collection(db, 'live_chats'),
        (snapshot) => {
          const list = snapshot.docs
            .map(d => normalizeLiveChatSession(d.data(), d.id))
            .sort((a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0));
          setLiveChatSessions(list);
          setLiveChatsHydrated(true);
        },
        (err) => {
          console.warn('Admin live chats listener notice:', err.message);
          setLiveChatsHydrated(true);
        }
      );

      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        try {
          adminChatChannel = new BroadcastChannel('mrbooks_live_chat');
          adminChatChannel.onmessage = (event) => {
            const payload = event.data as { type?: string; session?: LiveChatSession } | null;
            if (payload?.type === 'session_updated' && payload.session) {
              const incoming = normalizeLiveChatSession(payload.session, payload.session.id);
              setLiveChatSessions(prev => {
                const exists = prev.some(s => s.id === incoming.id);
                const nextList = exists
                  ? prev.map(s =>
                      s.id === incoming.id
                        ? {
                            ...s,
                            ...incoming,
                            messages: mergeLiveChatMessages(s.messages || [], incoming.messages || []),
                          }
                        : s
                    )
                  : [incoming, ...prev];
                return nextList.sort((a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0));
              });
            }
          };
        } catch {
          // ignore BroadcastChannel failures
        }
      }
    } else {
      setLiveChatSessions([]);
      setLiveChatsHydrated(false);
    }

    return () => {
      if (unsubOrders) unsubOrders();
      if (unsubSubs) unsubSubs();
      if (unsubSubscribers) unsubSubscribers();
      if (unsubStaff) unsubStaff();
      if (unsubLiveChats) unsubLiveChats();
      if (adminChatChannel) adminChatChannel.close();
    };
  }, [currentUser, isAdmin, visitorId]);

  // 3. Dedicated Customer Live Chat Listener (always active regardless of Admin/Auth state so customer always receives replies in real time)
  useEffect(() => {
    if (!activeLiveChatId) return;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('mrb_active_live_chat_id', activeLiveChatId);
      } catch {
        // ignore storage quota
      }
    }

    const unsubCustomerChat = onSnapshot(
      doc(db, 'live_chats', activeLiveChatId),
      (snap) => {
        if (snap.exists()) {
          const incoming = normalizeLiveChatSession(snap.data(), snap.id);
          setCustomerChatSession(prev => {
            if (!prev || prev.id !== incoming.id) return incoming;
            return {
              ...prev,
              ...incoming,
              messages: mergeLiveChatMessages(prev.messages || [], incoming.messages || []),
            };
          });
        }
      },
      (err) => {
        console.warn('Customer live chat listener notice:', err.message);
      }
    );

    // Also sync across same-browser tabs via BroadcastChannel for instant sub-10ms cross-tab updates
    let channel: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel('mrbooks_live_chat');
        channel.onmessage = (event) => {
          const payload = event.data as { type?: string; session?: LiveChatSession } | null;
          if (payload?.type === 'session_updated' && payload.session && payload.session.id === activeLiveChatId) {
            const incoming = normalizeLiveChatSession(payload.session, payload.session.id);
            setCustomerChatSession(prev => {
              if (!prev || prev.id !== incoming.id) return incoming;
              return {
                ...prev,
                ...incoming,
                messages: mergeLiveChatMessages(prev.messages || [], incoming.messages || []),
              };
            });
          }
        };
      } catch {
        // ignore
      }
    }

    return () => {
      unsubCustomerChat();
      if (channel) channel.close();
    };
  }, [activeLiveChatId]);


  const addToCart = (product: Product, variantId: string, quantity: number) => {
    const variant = product.variants.find(v => v.id === variantId) || product.variants[0];
    const cartKey = `${product.id}-${variant.id}`;
    
    setCart(prev => {
      const existing = prev.find(item => `${item.productId}-${item.variantId}` === cartKey);
      if (existing) {
        return prev.map(item => 
          `${item.productId}-${item.variantId}` === cartKey
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      } else {
        return [...prev, {
          productId: product.id,
          variantId: variant.id,
          title: product.title,
          variantName: variant.name,
          price: variant.price,
          image: product.images[0] || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400',
          quantity,
          stock: variant.stock,
          type: product.type
        }];
      }
    });

    // Fire Dual-Channel Facebook AddToCart (Browser Pixel + CAPI with deduplicated event_id)
    void trackFacebookConversionEvent({
      eventName: 'AddToCart',
      settings,
      customData: buildProductCustomData(product, quantity, variant?.id),
      customerProfile: {
        externalId: currentUser?.uid || visitorId,
        email: currentUser?.email || undefined,
        fullName: currentUser?.displayName || undefined,
      },
      uniqueKey: `${product.id}_${variant?.id || 'v1'}_${quantity}`,
    });
  };

  const removeFromCart = (variantId: string, productId?: string) => {
    setCart(prev =>
      prev.filter(item => {
        if (productId) {
          return !(item.productId === productId && item.variantId === variantId);
        }
        return `${item.productId}-${item.variantId}` !== variantId && item.variantId !== variantId;
      })
    );
  };

  const updateCartQuantity = (variantId: string, quantity: number, productId?: string) => {
    if (quantity <= 0) {
      removeFromCart(variantId, productId);
      return;
    }
    setCart(prev =>
      prev.map(item => {
        const isMatch = productId
          ? item.productId === productId && item.variantId === variantId
          : `${item.productId}-${item.variantId}` === variantId || item.variantId === variantId;
        return isMatch ? { ...item, quantity } : item;
      })
    );
  };

  const clearCart = () => setCart([]);

  const startDirectCheckout = (product: Product, variantId: string, quantity: number) => {
    if (settings.directOrderIsolatesCart === false) {
      addToCart(product, variantId, quantity);
      setDirectCheckoutItems(null);
      setActivePage('checkout');
      return;
    }

    const directItem = buildDirectCartItem(product, variantId, quantity);
    setDirectCheckoutItems([directItem]);

    void trackFacebookConversionEvent({
      eventName: 'AddToCart',
      settings,
      customData: buildProductCustomData(product, directItem.quantity, directItem.variantId),
      customerProfile: {
        externalId: currentUser?.uid || visitorId,
        email: currentUser?.email || undefined,
        fullName: currentUser?.displayName || undefined,
      },
      uniqueKey: `direct_${product.id}_${directItem.variantId}_${directItem.quantity}`,
    });

    setActivePage('checkout');
  };

  const clearDirectCheckout = () => setDirectCheckoutItems(null);

  const removeDirectCheckoutItem = (variantId: string, productId: string) => {
    setDirectCheckoutItems(prev => {
      if (prev === null) return null;
      return removeCheckoutItem(prev, productId, variantId);
    });
  };

  const includeCartInDirectCheckout = () => {
    setDirectCheckoutItems(prev => {
      const base = prev ?? [];
      return mergeCheckoutItems(base, cart);
    });
  };

  const toggleWishlist = (productId: string) => {
    const isAdding = !wishlist.includes(productId);
    setWishlist(prev => 
      prev.includes(productId) ? prev.filter(id => id !== productId) : [...prev, productId]
    );
    if (isAdding) {
      const prod = products.find(p => p.id === productId);
      if (prod) {
        void trackFacebookConversionEvent({
          eventName: 'AddToWishlist',
          settings,
          customData: buildProductCustomData(prod, 1),
          customerProfile: {
            externalId: currentUser?.uid || visitorId,
            email: currentUser?.email || undefined,
            fullName: currentUser?.displayName || undefined,
          },
          uniqueKey: prod.id,
        });
      }
    }
  };

  // Admin action auditing helper
  const logAdminAction = async (action: string, target: string, details: string) => {
    if (!currentUser) return;
    try {
      const logId = 'log-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
      await setDoc(doc(db, 'audit_logs', logId), {
        id: logId,
        adminUid: currentUser.uid,
        adminEmail: currentUser.email || 'unknown',
        action,
        target,
        details,
        timestamp: Date.now()
      });
    } catch (err) {
      console.warn('Audit logging warning:', err);
    }
  };

  // Secure, Server/Catalog-Verified Order Creation with Atomic Stock Deduction
  const createOrder = async (orderData: Omit<Order, 'id' | 'createdAt' | 'updatedAt' | 'paymentStatus' | 'orderStatus'>): Promise<string> => {
    if (!orderData.items || orderData.items.length === 0) {
      throw new Error('Your cart is empty.');
    }

    if (!orderData.customerName || !orderData.phone || !orderData.address) {
      throw new Error('Please fill in required delivery information (Name, Phone, Address).');
    }

    // 1. Verify items & calculate TRUSTED subtotal from verified catalog prices
    const verifiedItems: CartItem[] = [];
    const stockUpdates: { productId: string; newStock: number; updatedVariants: any[] }[] = [];

    for (const item of orderData.items) {
      const liveProduct = products.find(p => p.id === item.productId);
      if (!liveProduct) {
        throw new Error(`Product not found or inactive: ${item.title}`);
      }

      const liveVariant = liveProduct.variants.find(v => v.id === item.variantId);
      // Trusted price retrieved from database catalog - ignoring any client-manipulated price
      const trustedPrice = liveVariant ? liveVariant.price : liveProduct.price;
      const currentStock = liveVariant ? liveVariant.stock : liveProduct.stock;
      const reqQty = Math.max(1, Math.floor(Number(item.quantity) || 1));

      // Inventory check: Prevent overselling
      if (currentStock < reqQty) {
        throw new Error(`Insufficient inventory for "${liveProduct.title} (${liveVariant?.name || 'Standard'})". Available: ${currentStock}, Requested: ${reqQty}`);
      }

      verifiedItems.push({
        ...item,
        price: trustedPrice,
        title: liveProduct.title,
        variantName: liveVariant?.name || item.variantName || 'Standard',
        quantity: reqQty,
        stock: currentStock,
        type: liveProduct.type
      });

      // Prepare safe stock deduction
      const newProductStock = Math.max(0, liveProduct.stock - reqQty);
      const updatedVariants = liveProduct.variants.map(v => {
        if (v.id === item.variantId) {
          return { ...v, stock: Math.max(0, v.stock - reqQty) };
        }
        return v;
      });

      stockUpdates.push({
        productId: liveProduct.id,
        newStock: newProductStock,
        updatedVariants
      });
    }

    // 2. Calculate verified subtotal, delivery fee, & coupon discount using unified checkout pricing helper
    const lowerNotes = (orderData.notes || '').toLowerCase();
    const deliveryMode =
      lowerNotes.includes('sundarban') ||
      lowerNotes.includes('hub delivery') ||
      lowerNotes.includes('point delivery')
        ? 'sundarban'
        : 'standard';
    const remoteCouponProfile = orderData.couponCode
      ? await fetchCustomerCouponProfile(orderData.phone, currentUser?.uid)
      : null;
    const localHistory = getLocalCustomerCouponHistory();
    const pricing = calculateCheckoutPricing({
      cart: verifiedItems,
      products,
      district: orderData.district,
      city: orderData.city,
      deliveryType: deliveryMode,
      settings,
      couponCode: orderData.couponCode,
      coupons,
      customerContext: {
        phone: orderData.phone,
        userId: currentUser?.uid,
        email: orderData.email || currentUser?.email || '',
        orders,
        remoteProfile: remoteCouponProfile,
        localOrderHistoryPhones: localHistory.phones,
        localUsedCoupons: localHistory.usedCoupons,
      },
    });
    const verifiedSubtotal = pricing.subtotal;
    const verifiedDeliveryFee = pricing.deliveryCharge;
    const verifiedDiscount = pricing.discount;
    const verifiedTotal = pricing.total;

    const onlineSummary = calculateCheckoutOnlinePaymentSummary({
      checkoutItems: verifiedItems,
      products,
      subtotal: verifiedSubtotal,
      deliveryCharge: verifiedDeliveryFee,
      discount: verifiedDiscount,
      total: verifiedTotal,
      deliveryType: deliveryMode,
      sundarbanForcesPrepayment: settings.sundarbanForcesPrepayment,
    });

    if (onlineSummary.isOnlineRequired && orderData.paymentMethodId === 'cod') {
      throw new Error(
        onlineSummary.isPartialAdvance
          ? `Online advance payment (${onlineSummary.requiredPercent}%) is required for items in your order.`
          : 'Online payment is required for items in your order.'
      );
    }

    const isCodOrder = orderData.paymentMethodId === 'cod';
    const resolvedAdvancePaidAmount = isCodOrder
      ? 0
      : onlineSummary.isOnlineRequired
      ? onlineSummary.payNowAmount
      : verifiedTotal;
    const resolvedDueOnDelivery = isCodOrder
      ? verifiedTotal
      : onlineSummary.isPartialAdvance
      ? onlineSummary.dueOnDelivery
      : 0;
    const resolvedCourierCodAmount = onlineSummary.isPartialAdvance
      ? onlineSummary.dueOnDelivery
      : isCodOrder
      ? verifiedTotal
      : 0;

    // 6. Generate order ID and format secure record
    const orderId = 'MRB-' + Date.now().toString().slice(-6) + Math.floor(100 + Math.random() * 900);
    const resolvedUserId = currentUser?.uid || orderData.userId || ('guest-' + Date.now());

    const newOrder: Order = {
      id: orderId,
      userId: resolvedUserId,
      customerName: orderData.customerName.trim().slice(0, 100),
      phone: orderData.phone.trim().slice(0, 25),
      ...(orderData.optionalPhone && orderData.optionalPhone.trim()
        ? { optionalPhone: orderData.optionalPhone.trim().slice(0, 25) }
        : {}),
      email: (orderData.email || currentUser?.email || '').trim().slice(0, 100),
      district: orderData.district.trim().slice(0, 50),
      city: (orderData.city || '').trim().slice(0, 50),
      address: orderData.address.trim().slice(0, 250),
      notes: (orderData.notes || '').trim().slice(0, 300),
      items: verifiedItems,
      subtotal: verifiedSubtotal,
      deliveryCharge: verifiedDeliveryFee,
      discount: verifiedDiscount,
      ...(pricing.appliedCoupon?.valid ? { couponCode: pricing.appliedCoupon.code } : {}),
      total: verifiedTotal,
      ...(onlineSummary.isOnlineRequired
        ? {
            onlinePaymentRequired: true,
            onlinePaymentPercent: onlineSummary.requiredPercent,
          }
        : {}),
      ...(resolvedAdvancePaidAmount > 0 ? { advancePaidAmount: resolvedAdvancePaidAmount } : {}),
      ...(resolvedDueOnDelivery > 0 ? { dueOnDeliveryAmount: resolvedDueOnDelivery } : {}),
      courierCodAmount: resolvedCourierCodAmount,
      paymentMethodId: orderData.paymentMethodId,
      paymentMethodName: orderData.paymentMethodName,
      paymentStatus: 'unpaid',
      orderStatus: isCodOrder ? 'confirmed' : 'awaiting_payment',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    // 7. Save order first so customer orders always succeed, then deduct inventory
    await setDoc(doc(db, 'orders', orderId), cleanForFirestore(newOrder));

    try {
      const batch = writeBatch(db);
      for (const update of stockUpdates) {
        batch.set(
          doc(db, 'products', update.productId),
          {
            stock: update.newStock,
            variants: update.updatedVariants,
          },
          { merge: true }
        );
      }
      await batch.commit();
    } catch (stockErr) {
      console.warn('Inventory stock update deferred:', stockErr);
    }

    // Persist customer match profile & fire Dual-Channel Facebook Purchase event (EMQ 9.9/10)
    const purchaseCustomerProfile = {
      fullName: newOrder.customerName,
      phone: newOrder.phone,
      email: newOrder.email || undefined,
      city: newOrder.city || newOrder.district || 'Dhaka',
      state: newOrder.district || 'Dhaka',
      zipCode: newOrder.district.toLowerCase() === 'dhaka' ? '1200' : '1000',
      country: 'bd',
      externalId: resolvedUserId,
    };
    saveCustomerMatchProfile(purchaseCustomerProfile);
    void trackFacebookConversionEvent({
      eventName: 'Purchase',
      settings,
      customData: buildOrderPurchaseCustomData({
        id: orderId,
        items: verifiedItems,
        totalAmount: verifiedTotal,
        deliveryFee: verifiedDeliveryFee,
        paymentMethodName: newOrder.paymentMethodName,
      }),
      customerProfile: purchaseCustomerProfile,
      uniqueKey: orderId,
    });

    setOrders(prev => [newOrder, ...prev]);

    // Record customer coupon history locally & in Firebase customer_coupon_profiles (best-effort)
    const redeemedCode = pricing.appliedCoupon?.valid ? pricing.appliedCoupon.code : undefined;
    const redeemedCouponObj = pricing.appliedCoupon?.valid ? pricing.appliedCoupon.coupon : undefined;
    try {
      if (typeof window !== 'undefined') {
        const prevHist = getLocalCustomerCouponHistory();
        const normP = normalizeCouponPhoneLast10(newOrder.phone);
        const nextPhones = normP ? Array.from(new Set([normP, ...prevHist.phones])).slice(0, 50) : prevHist.phones;
        const nextUsed = redeemedCode
          ? Array.from(new Set([redeemedCode, ...prevHist.usedCoupons])).slice(0, 100)
          : prevHist.usedCoupons;
        window.localStorage.setItem(
          'mrb_customer_order_history',
          JSON.stringify({ phones: nextPhones, usedCoupons: nextUsed })
        );
      }
    } catch {
      // ignore storage errors
    }
    const normLast10 = normalizeCouponPhoneLast10(newOrder.phone);
    if (normLast10) {
      const profileKey = `p_${normLast10}`;
      getDoc(doc(db, 'customer_coupon_profiles', profileKey))
        .then(snap => {
          const existing = snap.exists() ? (snap.data() as { orderCount?: number; usedCoupons?: string[] }) : {};
          const nextCount = (Number(existing.orderCount) || 0) + 1;
          const prevCodes = Array.isArray(existing.usedCoupons) ? existing.usedCoupons : [];
          const nextCodes = redeemedCode
            ? Array.from(new Set([...prevCodes, redeemedCode])).slice(0, 100)
            : prevCodes;
          return setDoc(
            doc(db, 'customer_coupon_profiles', profileKey),
            { orderCount: nextCount, usedCoupons: nextCodes, updatedAt: Date.now() },
            { merge: true }
          );
        })
        .catch(() => {});
    }
    if (redeemedCouponObj && redeemedCouponObj.id) {
      const nextUsageCount = (redeemedCouponObj.usageCount || 0) + 1;
      setCoupons(prev => {
        const next = prev.map(c => (c.id === redeemedCouponObj.id ? { ...c, usageCount: nextUsageCount } : c));
        writeCachedSlice('coupons', next);
        return next;
      });
      setDoc(
        doc(db, 'coupons', redeemedCouponObj.id),
        { usageCount: nextUsageCount, updatedAt: Date.now() },
        { merge: true }
      ).catch(() => {});
    }

    const isDirectOrderMode =
      directCheckoutItems !== null && settings.directOrderIsolatesCart !== false;
    if (isDirectOrderMode) {
      setCart(prev => computeRemainingCartAfterOrder(prev, verifiedItems, true));
      setDirectCheckoutItems(null);
    } else {
      clearCart();
      setDirectCheckoutItems(null);
    }
    return orderId;
  };

  const submitPaymentProof = async (subData: Omit<PaymentSubmission, 'id' | 'status' | 'submittedAt'>) => {
    if (!subData.transactionReference || subData.transactionReference.trim().length < 3) {
      throw new Error('Please enter a valid Transaction ID.');
    }

    const subId = 'SUB-' + Math.floor(100000 + Math.random() * 900000);
    const newSub: PaymentSubmission = {
      ...subData,
      id: subId,
      transactionReference: subData.transactionReference.trim().slice(0, 50),
      senderIdentifier: (subData.senderIdentifier || '').trim().slice(0, 30),
      status: 'pending_verification',
      submittedAt: Date.now()
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'payment_submissions', subId), newSub);
    batch.set(doc(db, 'orders', subData.orderId), {
      paymentStatus: 'pending_verification',
      orderStatus: 'awaiting_payment_verification',
      paymentSubmissionId: subId,
      updatedAt: Date.now()
    }, { merge: true });

    await batch.commit();

    setPaymentSubmissions(prev => [newSub, ...prev]);
    setOrders(prev => prev.map(o => o.id === subData.orderId ? {
      ...o,
      paymentStatus: 'pending_verification',
      orderStatus: 'awaiting_payment_verification',
      paymentSubmissionId: subId,
      updatedAt: Date.now()
    } : o));
  };

  const syncPublishersToSettingsDoc = async (nextList: Publisher[]) => {
    await setDoc(
      doc(db, 'settings', 'publishers_directory'),
      cleanForFirestore({ items: nextList, initialized: true, updatedAt: Date.now() })
    );
  };

  const syncAuthorAndPublisherCounts = async (
    nextProducts: Product[],
    targetAuthorName?: string,
    targetPublisherName?: string
  ) => {
    const syncRes = buildSyncedAuthorsAndPublishers({
      nextProducts,
      currentAuthors: authorsRef.current,
      currentPublishers: publishersRef.current,
      targetAuthorName,
      targetPublisherName,
    });

    if (syncRes.updatedAuthors.length > 0 || syncRes.createdAuthors.length > 0) {
      lastAuthorMutationAtRef.current = Date.now();
      authorsRef.current = syncRes.nextAuthors;
      setAuthors(syncRes.nextAuthors);
      writeCachedSlice('authors', syncRes.nextAuthors);
      markSliceInitialized(AUTHORS_INITIALIZED_KEY);
      for (const a of [...syncRes.updatedAuthors, ...syncRes.createdAuthors]) {
        try {
          await setDoc(doc(db, 'authors', a.id), cleanForFirestore(a), { merge: true });
        } catch (err) {
          console.warn('Author count sync notice:', err);
        }
      }
    }

    if (syncRes.publishersChanged) {
      lastPublisherMutationAtRef.current = Date.now();
      publishersRef.current = syncRes.nextPublishers;
      setPublishers(syncRes.nextPublishers);
      writeCachedSlice('publishers', syncRes.nextPublishers);
      markSliceInitialized(PUBLISHERS_INITIALIZED_KEY);
      primaryPublishersSnapshotRef.current = {
        received: true,
        fromServer: true,
        items: syncRes.nextPublishers,
      };
      backupPublishersDocRef.current = {
        received: true,
        fromServer: true,
        exists: true,
        initialized: true,
        items: syncRes.nextPublishers,
      };
      for (const p of [...syncRes.updatedPublishers, ...syncRes.createdPublishers]) {
        try {
          await setDoc(doc(db, 'publishers', p.id), cleanForFirestore(p), { merge: true });
        } catch (err) {
          console.warn('Primary publishers count sync notice:', err);
        }
      }
      try {
        await syncPublishersToSettingsDoc(syncRes.nextPublishers);
      } catch (err) {
        console.warn('Publishers settings doc sync notice:', err);
      }
    }
  };

  const addProduct = async (productData: Omit<Product, 'id' | 'createdAt'>) => {
    const id = 'prod-' + Date.now() + '-' + Math.random().toString(36).substring(2, 8);
    const newProd: Product = {
      ...productData,
      id,
      createdAt: Date.now()
    };
    try {
      const cleaned = cleanForFirestore(newProd);
      await setDoc(doc(db, 'products', id), cleaned);
      try {
        await logAdminAction('product_created', id, `Added product: ${newProd.title} (Price: ৳${newProd.price})`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err) {
      console.error('Firestore add product error:', err);
      throw err;
    }
    const nextProducts = dedupeProductsById([newProd, ...productsRef.current.filter(p => p.id !== id)]);
    productsRef.current = nextProducts;
    setProducts(nextProducts);
    writeCachedSlice('products', nextProducts);
    markProductsCacheInitialized();
    if (newProd.type === 'book') {
      await syncAuthorAndPublisherCounts(nextProducts, newProd.author, newProd.publisher);
    }
  };

  const updateProduct = async (id: string, data: Partial<Product>) => {
    const prevProduct = productsRef.current.find(p => p.id === id);
    try {
      const cleaned = cleanForFirestore(data);
      await setDoc(doc(db, 'products', id), cleaned, { merge: true });
      try {
        await logAdminAction('product_updated', id, `Updated product fields: ${Object.keys(data).join(', ')}`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err) {
      console.error('Firestore update product error:', err);
      throw err;
    }
    const nextProducts = productsRef.current.map(p => p.id === id ? { ...p, ...data } : p);
    productsRef.current = nextProducts;
    setProducts(nextProducts);
    writeCachedSlice('products', nextProducts);
    markProductsCacheInitialized();
    const updatedItem = nextProducts.find(p => p.id === id);
    if (updatedItem?.type === 'book' || prevProduct?.type === 'book') {
      await syncAuthorAndPublisherCounts(
        nextProducts,
        updatedItem?.type === 'book' ? updatedItem.author : undefined,
        updatedItem?.type === 'book' ? updatedItem.publisher : undefined
      );
    }
  };

  const deleteProduct = async (id: string) => {
    const prevProducts = productsRef.current;
    const prevProduct = prevProducts.find(p => p.id === id);
    const nextProducts = prevProducts.filter(p => p.id !== id);
    productsRef.current = nextProducts;
    setProducts(nextProducts);
    writeCachedSlice('products', nextProducts);
    markProductsCacheInitialized();

    try {
      await deleteDoc(doc(db, 'products', id));
      try {
        await logAdminAction('product_deleted', id, `Deleted product id: ${id}`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err: any) {
      const isDevBypass =
        typeof window !== 'undefined' && window.localStorage.getItem('mrb_dev_admin_bypass') === '1';
      if (isDevBypass && String(err?.message || '').toLowerCase().includes('permission')) {
        if (prevProduct?.type === 'book') {
          await syncAuthorAndPublisherCounts(nextProducts).catch(() => {});
        }
        return;
      }
      productsRef.current = prevProducts;
      setProducts(prevProducts);
      writeCachedSlice('products', prevProducts);
      console.error('Firestore delete product error:', err);
      throw err;
    }
    if (prevProduct?.type === 'book') {
      await syncAuthorAndPublisherCounts(nextProducts);
    }
  };

  const addPaymentMethod = async (method: PaymentMethodConfig) => {
    const sanitized = sanitizePaymentMethod(method);
    try {
      const cleaned = cleanForFirestore(sanitized);
      await setDoc(doc(db, 'payment_methods', sanitized.id), cleaned);
      await logAdminAction('payment_method_created', sanitized.id, `Added payment method: ${sanitized.name}`);
    } catch (err) {
      console.error('Firestore add payment method error:', err);
      throw err;
    }
    setPaymentMethods(prev => [...prev.filter(m => m.id !== sanitized.id), sanitized]);
  };

  const updatePaymentMethod = async (id: string, data: Partial<PaymentMethodConfig>) => {
    const sanitizedData: Partial<PaymentMethodConfig> = {
      ...data,
      ...('logoUrl' in data ? { logoUrl: sanitizeImageUrl(data.logoUrl) } : {}),
      ...('qrCodeUrl' in data ? { qrCodeUrl: sanitizeImageUrl(data.qrCodeUrl) } : {}),
      ...('englishQrCodeUrl' in data ? { englishQrCodeUrl: sanitizeImageUrl(data.englishQrCodeUrl) } : {}),
      ...('bengaliQrCodeUrl' in data ? { bengaliQrCodeUrl: sanitizeImageUrl(data.bengaliQrCodeUrl) } : {}),
      ...(data.sendMoneyOption
        ? {
            sendMoneyOption: {
              ...data.sendMoneyOption,
              qrCodeUrl: sanitizeImageUrl(data.sendMoneyOption.qrCodeUrl),
              englishQrCodeUrl: sanitizeImageUrl(data.sendMoneyOption.englishQrCodeUrl || data.sendMoneyOption.qrCodeUrl),
              bengaliQrCodeUrl: sanitizeImageUrl(data.sendMoneyOption.bengaliQrCodeUrl),
            },
          }
        : {}),
      ...(data.paymentOption
        ? {
            paymentOption: {
              ...data.paymentOption,
              qrCodeUrl: sanitizeImageUrl(data.paymentOption.qrCodeUrl),
              englishQrCodeUrl: sanitizeImageUrl(data.paymentOption.englishQrCodeUrl || data.paymentOption.qrCodeUrl),
              bengaliQrCodeUrl: sanitizeImageUrl(data.paymentOption.bengaliQrCodeUrl),
            },
          }
        : {}),
    };
    try {
      const cleaned = cleanForFirestore(sanitizedData);
      await setDoc(doc(db, 'payment_methods', id), cleaned, { merge: true });
      await logAdminAction('payment_method_updated', id, `Updated payment method: ${id}`);
    } catch (err) {
      console.error('Firestore update payment method error:', err);
      throw err;
    }
    setPaymentMethods(prev => prev.map(m => m.id === id ? { ...m, ...sanitizedData } : m));
  };

  const deletePaymentMethod = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'payment_methods', id));
      await logAdminAction('payment_method_deleted', id, `Deleted payment method: ${id}`);
    } catch (err) {
      console.error('Firestore delete payment method error:', err);
      throw err;
    }
    setPaymentMethods(prev => prev.filter(m => m.id !== id));
  };

  const addBanner = async (banner: Banner) => {
    try {
      const cleaned = cleanForFirestore(banner);
      await setDoc(doc(db, 'banners', banner.id), cleaned);
      await logAdminAction('banner_created', banner.id, `Added banner: ${banner.title || 'Untitled'}`);
    } catch (err) {
      console.error('Firestore add banner error:', err);
      throw err;
    }
    setBanners(prev => [...prev.filter(b => b.id !== banner.id), banner]);
  };

  const updateBanner = async (id: string, data: Partial<Banner>) => {
    try {
      const cleaned = cleanForFirestore(data);
      await setDoc(doc(db, 'banners', id), cleaned, { merge: true });
      await logAdminAction('banner_updated', id, `Updated banner: ${id}`);
    } catch (err) {
      console.error('Firestore update banner error:', err);
      throw err;
    }
    setBanners(prev => prev.map(b => b.id === id ? { ...b, ...data } : b));
  };

  const deleteBanner = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'banners', id));
      await logAdminAction('banner_deleted', id, `Deleted banner: ${id}`);
    } catch (err) {
      console.error('Firestore delete banner error:', err);
      throw err;
    }
    setBanners(prev => prev.filter(b => b.id !== id));
  };

  const addAuthor = async (author: Author) => {
    const autoCount = countBooksForAuthor(author, productsRef.current);
    const syncedAuthor: Author = { ...author, booksCount: autoCount };
    const prevAuthors = authorsRef.current;
    const nextAuthors = dedupeById([...prevAuthors.filter(a => a.id !== syncedAuthor.id), syncedAuthor]);

    lastAuthorMutationAtRef.current = Date.now();
    authorsRef.current = nextAuthors;
    setAuthors(nextAuthors);
    writeCachedSlice('authors', nextAuthors);
    markSliceInitialized(AUTHORS_INITIALIZED_KEY);

    try {
      const cleaned = cleanForFirestore(syncedAuthor);
      await setDoc(doc(db, 'authors', syncedAuthor.id), cleaned);
      try {
        await logAdminAction('author_created', syncedAuthor.id, `Added author: ${syncedAuthor.name}`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err: any) {
      if (isDevAdminBypassActive() && String(err?.message || '').toLowerCase().includes('permission')) {
        return;
      }
      authorsRef.current = prevAuthors;
      setAuthors(prevAuthors);
      writeCachedSlice('authors', prevAuthors);
      console.error('Firestore add author error:', err);
      throw err;
    }
  };

  const updateAuthor = async (id: string, data: Partial<Author>) => {
    const prevAuthors = authorsRef.current;
    const existing = prevAuthors.find(a => a.id === id);
    const resolvedName = (data.name ?? existing?.name ?? '').trim();
    const autoCount = countBooksForAuthor({ name: resolvedName }, productsRef.current);
    const syncedData: Partial<Author> = { ...data, booksCount: autoCount };
    const nextAuthors = prevAuthors.map(a => (a.id === id ? { ...a, ...syncedData } : a));

    lastAuthorMutationAtRef.current = Date.now();
    authorsRef.current = nextAuthors;
    setAuthors(nextAuthors);
    writeCachedSlice('authors', nextAuthors);
    markSliceInitialized(AUTHORS_INITIALIZED_KEY);

    try {
      const cleaned = cleanForFirestore(syncedData);
      await setDoc(doc(db, 'authors', id), cleaned, { merge: true });
      try {
        await logAdminAction('author_updated', id, `Updated author: ${id}`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err: any) {
      if (isDevAdminBypassActive() && String(err?.message || '').toLowerCase().includes('permission')) {
        return;
      }
      authorsRef.current = prevAuthors;
      setAuthors(prevAuthors);
      writeCachedSlice('authors', prevAuthors);
      console.error('Firestore update author error:', err);
      throw err;
    }
  };

  const deleteAuthor = async (id: string) => {
    const prevAuthors = authorsRef.current;
    const nextAuthors = prevAuthors.filter(a => a.id !== id);

    lastAuthorMutationAtRef.current = Date.now();
    authorsRef.current = nextAuthors;
    setAuthors(nextAuthors);
    writeCachedSlice('authors', nextAuthors);
    markSliceInitialized(AUTHORS_INITIALIZED_KEY);

    try {
      await deleteDoc(doc(db, 'authors', id));
      try {
        await logAdminAction('author_deleted', id, `Deleted author: ${id}`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err: any) {
      if (isDevAdminBypassActive() && String(err?.message || '').toLowerCase().includes('permission')) {
        return;
      }
      authorsRef.current = prevAuthors;
      setAuthors(prevAuthors);
      writeCachedSlice('authors', prevAuthors);
      console.error('Firestore delete author error:', err);
      throw err;
    }
  };

  const persistOptimisticPublishers = (nextList: Publisher[]) => {
    const deduped = dedupeById(nextList);
    lastPublisherMutationAtRef.current = Date.now();
    publishersRef.current = deduped;
    setPublishers(deduped);
    writeCachedSlice('publishers', deduped);
    markSliceInitialized(PUBLISHERS_INITIALIZED_KEY);
    primaryPublishersSnapshotRef.current = {
      received: true,
      fromServer: true,
      items: deduped,
    };
    backupPublishersDocRef.current = {
      received: true,
      fromServer: true,
      exists: true,
      initialized: true,
      items: deduped,
    };
    return deduped;
  };

  const addPublisher = async (publisher: Publisher) => {
    const prevList = publishersRef.current;
    const autoCount = countBooksForPublisher(publisher, productsRef.current);
    const syncedPublisher: Publisher = { ...publisher, booksCount: autoCount };
    deletedPublisherIdsRef.current.delete(syncedPublisher.id);
    pendingPublisherUpsertsRef.current.set(syncedPublisher.id, syncedPublisher);
    const nextList = persistOptimisticPublishers([
      ...prevList.filter(p => p.id !== syncedPublisher.id),
      syncedPublisher,
    ]);

    const cleaned = cleanForFirestore(syncedPublisher);
    const [primaryRes, backupRes] = await Promise.allSettled([
      setDoc(doc(db, 'publishers', syncedPublisher.id), cleaned),
      syncPublishersToSettingsDoc(nextList),
    ]);

    const primaryOk = primaryRes.status === 'fulfilled';
    const backupOk = backupRes.status === 'fulfilled';
    if (!primaryOk) {
      console.warn('Primary publishers collection write notice, syncing via settings/publishers_directory:', primaryRes.reason);
    }
    if (!backupOk) {
      console.warn('Publishers settings doc sync notice:', backupRes.reason);
    }

    if (!primaryOk && !backupOk && !isDevAdminBypassActive()) {
      pendingPublisherUpsertsRef.current.delete(syncedPublisher.id);
      persistOptimisticPublishers(prevList);
      throw (primaryRes.status === 'rejected' ? primaryRes.reason : null) ||
        (backupRes.status === 'rejected' ? backupRes.reason : null) ||
        new Error('Failed to save publisher');
    }

    try {
      await logAdminAction('publisher_created', syncedPublisher.id, `Added publisher: ${syncedPublisher.name}`);
    } catch {
      // Non-blocking audit log
    }
  };

  const updatePublisher = async (id: string, data: Partial<Publisher>) => {
    const prevList = publishersRef.current;
    const existing = prevList.find(p => p.id === id);
    const targetName = data.name ?? existing?.name ?? '';
    const targetBangla = data.banglaName ?? existing?.banglaName ?? '';
    const autoCount = countBooksForPublisher({ name: targetName, banglaName: targetBangla }, productsRef.current);
    const syncedData: Partial<Publisher> = { ...data, booksCount: autoCount };
    const updatedList = prevList.map(p => (p.id === id ? { ...p, ...syncedData } : p));
    const updatedItem = updatedList.find(p => p.id === id);
    if (updatedItem) {
      deletedPublisherIdsRef.current.delete(id);
      pendingPublisherUpsertsRef.current.set(id, updatedItem);
    }
    const nextList = persistOptimisticPublishers(updatedList);

    const cleaned = cleanForFirestore(syncedData);
    const [primaryRes, backupRes] = await Promise.allSettled([
      setDoc(doc(db, 'publishers', id), cleaned, { merge: true }),
      syncPublishersToSettingsDoc(nextList),
    ]);

    const primaryOk = primaryRes.status === 'fulfilled';
    const backupOk = backupRes.status === 'fulfilled';
    if (!primaryOk) {
      console.warn('Primary publishers collection update notice, syncing via settings/publishers_directory:', primaryRes.reason);
    }
    if (!backupOk) {
      console.warn('Publishers settings doc sync notice:', backupRes.reason);
    }

    if (!primaryOk && !backupOk && !isDevAdminBypassActive()) {
      pendingPublisherUpsertsRef.current.delete(id);
      persistOptimisticPublishers(prevList);
      throw (primaryRes.status === 'rejected' ? primaryRes.reason : null) ||
        (backupRes.status === 'rejected' ? backupRes.reason : null) ||
        new Error('Failed to update publisher');
    }

    try {
      await logAdminAction('publisher_updated', id, `Updated publisher: ${id}`);
    } catch {
      // Non-blocking audit log
    }
  };

  const deletePublisher = async (id: string) => {
    const prevList = publishersRef.current;
    deletedPublisherIdsRef.current.add(id);
    pendingPublisherUpsertsRef.current.delete(id);
    const nextList = persistOptimisticPublishers(prevList.filter(p => p.id !== id));

    // Delete from primary `publishers` collection AND update `settings/publishers_directory` simultaneously in real time
    const [primaryRes, backupRes] = await Promise.allSettled([
      deleteDoc(doc(db, 'publishers', id)),
      syncPublishersToSettingsDoc(nextList),
    ]);

    const primaryOk = primaryRes.status === 'fulfilled';
    const backupOk = backupRes.status === 'fulfilled';
    if (!primaryOk) {
      console.warn('Primary publishers collection delete notice, syncing via settings/publishers_directory:', primaryRes.reason);
    }
    if (!backupOk) {
      console.warn('Publishers settings doc sync notice:', backupRes.reason);
    }

    if (!primaryOk && !backupOk && !isDevAdminBypassActive()) {
      deletedPublisherIdsRef.current.delete(id);
      persistOptimisticPublishers(prevList);
      throw (primaryRes.status === 'rejected' ? primaryRes.reason : null) ||
        (backupRes.status === 'rejected' ? backupRes.reason : null) ||
        new Error('Failed to delete publisher');
    }

    try {
      await logAdminAction('publisher_deleted', id, `Deleted publisher: ${id}`);
    } catch {
      // Non-blocking audit log
    }
  };

  const addCategory = async (cat: Category) => {
    const prevCats = categoriesRef.current;
    const nextCats = dedupeById([...prevCats.filter(c => c.id !== cat.id), cat]);
    categoriesRef.current = nextCats;
    setCategories(nextCats);
    writeCachedSlice('categories', nextCats);
    markSliceInitialized(CATEGORIES_INITIALIZED_KEY);
    try {
      const cleaned = cleanForFirestore(cat);
      await setDoc(doc(db, 'categories', cat.id), cleaned);
      try {
        await logAdminAction('category_created', cat.id, `Added category: ${cat.name}`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err: any) {
      if (isDevAdminBypassActive() && String(err?.message || '').toLowerCase().includes('permission')) {
        return;
      }
      categoriesRef.current = prevCats;
      setCategories(prevCats);
      writeCachedSlice('categories', prevCats);
      console.error('Firestore add category error:', err);
      throw err;
    }
  };

  const updateCategory = async (id: string, data: Partial<Category>) => {
    const prevCats = categoriesRef.current;
    const nextCats = prevCats.map(c => (c.id === id ? { ...c, ...data } : c));
    categoriesRef.current = nextCats;
    setCategories(nextCats);
    writeCachedSlice('categories', nextCats);
    markSliceInitialized(CATEGORIES_INITIALIZED_KEY);
    try {
      const cleaned = cleanForFirestore(data);
      await setDoc(doc(db, 'categories', id), cleaned, { merge: true });
      try {
        await logAdminAction('category_updated', id, `Updated category: ${id}`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err: any) {
      if (isDevAdminBypassActive() && String(err?.message || '').toLowerCase().includes('permission')) {
        return;
      }
      categoriesRef.current = prevCats;
      setCategories(prevCats);
      writeCachedSlice('categories', prevCats);
      console.error('Firestore update category error:', err);
      throw err;
    }
  };

  const deleteCategory = async (id: string) => {
    const prevCats = categoriesRef.current;
    const nextCats = prevCats.filter(c => c.id !== id);
    categoriesRef.current = nextCats;
    setCategories(nextCats);
    writeCachedSlice('categories', nextCats);
    markSliceInitialized(CATEGORIES_INITIALIZED_KEY);
    try {
      await deleteDoc(doc(db, 'categories', id));
      try {
        await logAdminAction('category_deleted', id, `Deleted category: ${id}`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err: any) {
      if (isDevAdminBypassActive() && String(err?.message || '').toLowerCase().includes('permission')) {
        return;
      }
      categoriesRef.current = prevCats;
      setCategories(prevCats);
      writeCachedSlice('categories', prevCats);
      console.error('Firestore delete category error:', err);
      throw err;
    }
  };

  const updateOrderStatus = async (orderId: string, orderStatus: Order['orderStatus']) => {
    try {
      const cleaned = cleanForFirestore({ orderStatus, updatedAt: Date.now() });
      await setDoc(doc(db, 'orders', orderId), cleaned, { merge: true });
      await logAdminAction('order_status_updated', orderId, `Changed status to: ${orderStatus}`);
    } catch (err) {
      console.error('Firestore update order status error:', err);
      throw err;
    }
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, orderStatus, updatedAt: Date.now() } : o));
  };

  const updateOrderPaymentStatus = async (orderId: string, paymentStatus: Order['paymentStatus']) => {
    try {
      const cleaned = cleanForFirestore({ paymentStatus, updatedAt: Date.now() });
      await setDoc(doc(db, 'orders', orderId), cleaned, { merge: true });
      await logAdminAction('order_payment_status_updated', orderId, `Changed payment status to: ${paymentStatus}`);
    } catch (err) {
      console.error('Firestore update order payment status error:', err);
      throw err;
    }
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, paymentStatus, updatedAt: Date.now() } : o));
  };

  const updateOrderTracking = async (
    orderId: string, 
    data: Partial<Order>
  ) => {
    try {
      const updatePayload = {
        ...data,
        updatedAt: Date.now()
      };
      await setDoc(doc(db, 'orders', orderId), cleanForFirestore(updatePayload), { merge: true });
      await logAdminAction(
        'order_tracking_updated',
        orderId,
        `Updated tracking for Order #${orderId}: ${data.courierName || 'Courier'} (${data.trackingCode || data.consignmentId || 'No Code'})`
      );
    } catch (err) {
      console.error('Firestore update tracking error:', err);
      throw err;
    }
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, ...data, updatedAt: Date.now() } : o));
  };

  const createAdminOrder = async (payload: {
    customerName: string;
    phone: string;
    optionalPhone?: string;
    email?: string;
    district: string;
    city: string;
    address: string;
    notes?: string;
    productId: string;
    quantity: number;
    deliveryCharge: number;
    paymentMethodId: string;
    paymentMethodName: string;
  }): Promise<string> => {
    const product = products.find(p => p.id === payload.productId) || products[0];
    if (!product) throw new Error('No product available to create order.');
    const qty = Math.max(1, Math.floor(Number(payload.quantity) || 1));
    const variant = product.variants?.[0];
    const unitPrice = variant?.price ?? product.price;
    const subtotal = unitPrice * qty;
    const deliveryCharge = Math.max(0, Number(payload.deliveryCharge) || 0);
    const total = subtotal + deliveryCharge;
    const orderId = 'MRB-' + Date.now().toString().slice(-6) + Math.floor(10 + Math.random() * 89);

    const newOrder: Order = {
      id: orderId,
      userId: currentUser?.uid || 'admin-manual',
      customerName: payload.customerName.trim(),
      phone: payload.phone.trim(),
      ...(payload.optionalPhone?.trim() ? { optionalPhone: payload.optionalPhone.trim() } : {}),
      email: payload.email?.trim() || '',
      district: payload.district.trim() || 'Dhaka',
      city: payload.city.trim() || 'Dhaka',
      address: payload.address.trim(),
      notes: payload.notes?.trim() || '',
      items: [
        {
          productId: product.id,
          variantId: variant?.id || 'v1',
          title: product.title,
          variantName: variant?.name || product.edition || 'Standard',
          price: unitPrice,
          image: product.images?.[0] || '',
          quantity: qty,
          stock: variant?.stock ?? product.stock,
          type: product.type,
        },
      ],
      subtotal,
      deliveryCharge,
      discount: 0,
      total,
      paymentMethodId: payload.paymentMethodId || 'cod',
      paymentMethodName: payload.paymentMethodName || 'Cash on Delivery',
      paymentStatus: 'unpaid',
      orderStatus: 'pending',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await setDoc(doc(db, 'orders', orderId), cleanForFirestore(newOrder));
    await logAdminAction('order_created_manual', orderId, `Manual order for ${newOrder.customerName} (৳${total})`);
    setOrders(prev => [newOrder, ...prev.filter(o => o.id !== orderId)]);
    return orderId;
  };

  const softDeleteOrder = async (orderId: string) => {
    const payload = { isTrashed: true, trashedAt: Date.now(), updatedAt: Date.now() };
    setOrders(prev => prev.map(o => (o.id === orderId ? { ...o, ...payload } : o)));
    try {
      await setDoc(doc(db, 'orders', orderId), cleanForFirestore(payload), { merge: true });
      try {
        await logAdminAction('order_trashed', orderId, `Moved order #${orderId} to Trash Bin`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err: any) {
      const isDevBypass =
        typeof window !== 'undefined' && window.localStorage.getItem('mrb_dev_admin_bypass') === '1';
      if (isDevBypass && String(err?.message || '').toLowerCase().includes('permission')) {
        return;
      }
      throw err;
    }
  };

  const restoreOrder = async (orderId: string) => {
    const payload = { isTrashed: false, updatedAt: Date.now() };
    setOrders(prev => prev.map(o => (o.id === orderId ? { ...o, isTrashed: false, updatedAt: payload.updatedAt } : o)));
    try {
      await setDoc(doc(db, 'orders', orderId), cleanForFirestore(payload), { merge: true });
      try {
        await logAdminAction('order_restored', orderId, `Restored order #${orderId} from Trash Bin`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err: any) {
      const isDevBypass =
        typeof window !== 'undefined' && window.localStorage.getItem('mrb_dev_admin_bypass') === '1';
      if (isDevBypass && String(err?.message || '').toLowerCase().includes('permission')) {
        return;
      }
      throw err;
    }
  };

  const createManualPaymentRecord = async (payload: {
    orderId: string;
    customerName: string;
    customerPhone: string;
    providerName: string;
    transactionReference: string;
    senderIdentifier: string;
    claimedAmount: number;
    status: 'pending_verification' | 'approved';
  }) => {
    const subId = 'SUB-' + Math.floor(100000 + Math.random() * 900000);
    const now = Date.now();
    const newSub: PaymentSubmission = {
      id: subId,
      orderId: payload.orderId,
      userId: currentUser?.uid || 'admin-manual',
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      providerId: payload.providerName.toLowerCase().replace(/\s+/g, '_'),
      providerName: payload.providerName,
      transactionReference: payload.transactionReference,
      senderIdentifier: payload.senderIdentifier,
      claimedAmount: payload.claimedAmount,
      status: payload.status,
      submittedAt: now,
      ...(payload.status === 'approved' ? { reviewedAt: now, reviewedBy: currentUser?.email || 'admin' } : {}),
    };
    await setDoc(doc(db, 'payment_submissions', subId), cleanForFirestore(newSub));
    setPaymentSubmissions(prev => [newSub, ...prev.filter(s => s.id !== subId)]);
    await logAdminAction('payment_recorded_manual', subId, `Recorded ${payload.providerName} ৳${payload.claimedAmount} (${payload.transactionReference})`);
  };

  const deleteOrder = async (orderId: string) => {
    setOrders(prev => prev.filter(o => o.id !== orderId));
    try {
      await deleteDoc(doc(db, 'orders', orderId));
      try {
        await logAdminAction('order_deleted', orderId, `Deleted order #${orderId}`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err: any) {
      const isDevBypass =
        typeof window !== 'undefined' && window.localStorage.getItem('mrb_dev_admin_bypass') === '1';
      if (isDevBypass && String(err?.message || '').toLowerCase().includes('permission')) {
        return;
      }
      console.error('Firestore delete order error:', err);
      throw err;
    }
  };

  const trackOrder = async (orderIdOrPhone: string): Promise<Order | null> => {
    const raw = orderIdOrPhone.trim().replace(/^#/, '');
    if (!raw) return null;

    // 1. Check local in-memory orders
    const rawCleanDigits = raw.replace(/[^0-9]/g, '');
    const foundLocal = orders.find(o => {
      const idMatch = o.id.toLowerCase() === raw.toLowerCase();
      const phoneDigits = o.phone.replace(/[^0-9]/g, '');
      const optPhoneDigits = (o.optionalPhone || '').replace(/[^0-9]/g, '');
      const phoneMatch = rawCleanDigits.length >= 6 && (phoneDigits.includes(rawCleanDigits) || (optPhoneDigits.length >= 6 && optPhoneDigits.includes(rawCleanDigits)));
      return idMatch || phoneMatch;
    });
    if (foundLocal) return foundLocal;

    // 2. Direct Firestore document fetch by ID (`getDocFromCache` first -> network `getDoc` fallback)
    const strategy = resolveFirestoreFetchStrategy(settings.firestoreFetchStrategy);
    try {
      const docRef = doc(db, 'orders', raw);
      const { data: orderData } = await getDocCacheFirst<Order>(docRef, strategy);
      if (orderData) {
        return orderData;
      }
    } catch (err) {
      console.warn('Direct order get notice:', err);
    }

    // 3. Fallback query by phone (`getDocsFromCache` first -> network `getDocs` fallback)
    try {
      if (rawCleanDigits.length >= 6) {
        const q = query(collection(db, 'orders'), where('phone', '==', raw));
        const { items: matchedOrders } = await getQueryDocsCacheFirst<Order>(q, strategy);
        if (matchedOrders.length > 0) {
          return matchedOrders[0];
        }
      }
    } catch (err) {
      console.warn('Phone order query notice:', err);
    }

    return null;
  };

  const addSubscriber = async (emailOrPhone: string): Promise<{ success: boolean; message: string; isNew: boolean }> => {
    const raw = emailOrPhone.trim();
    if (!raw) {
      return { success: false, message: 'Please enter a valid email or phone number.', isNew: false };
    }

    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw);
    const cleanPhone = raw.replace(/[^0-9+]/g, '');
    const isPhone = /^(\+?8801|01)[3-9]\d{8}$/.test(cleanPhone) || (cleanPhone.length >= 10 && cleanPhone.length <= 15);

    if (!isEmail && !isPhone) {
      return { success: false, message: 'Please enter a valid email (e.g. name@example.com) or 11-digit mobile number.', isNew: false };
    }

    const type = isEmail ? 'email' : 'phone';
    const normalized = isEmail ? raw.toLowerCase() : cleanPhone;

    const existing = subscribers.find(s => s.emailOrPhone.toLowerCase() === normalized.toLowerCase());
    if (existing) {
      return { success: true, message: 'You are already registered! Use coupon MRBOOKS10 for 10% off.', isNew: false };
    }

    const id = 'sub-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    const newSub: Subscriber = {
      id,
      emailOrPhone: normalized,
      type,
      subscribedAt: Date.now(),
      status: 'active',
      source: 'footer_subscription'
    };

    try {
      await setDoc(doc(db, 'subscribers', id), cleanForFirestore(newSub));
      setSubscribers(prev => [newSub, ...prev]);
      return { success: true, message: '🎉 Subscription successful! Welcome to MR. BOOKS Readers Club. Your 10% OFF code: MRBOOKS10', isNew: true };
    } catch (err: any) {
      console.warn('Subscribers Firestore write notice:', err);
      setSubscribers(prev => [newSub, ...prev]);
      return { success: true, message: '🎉 Subscription saved! Welcome to MR. BOOKS Readers Club. Your 10% OFF code: MRBOOKS10', isNew: true };
    }
  };

  const deleteSubscriber = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'subscribers', id));
      await logAdminAction('subscriber_deleted', id, `Removed subscriber ${id}`);
    } catch (err) {
      console.error('Error deleting subscriber:', err);
    }
    setSubscribers(prev => prev.filter(s => s.id !== id));
  };

  const reviewPaymentSubmission = async (subId: string, status: 'approved' | 'rejected', reason?: string) => {
    const sub = paymentSubmissions.find(s => s.id === subId);
    if (!sub) return;

    const reviewedAt = Date.now();
    const subUpdate: Partial<PaymentSubmission> = {
      status,
      reviewedAt,
      rejectionReason: reason || ''
    };

    try {
      await setDoc(doc(db, 'payment_submissions', subId), cleanForFirestore(subUpdate), { merge: true });

      const newOrderStatus: Order['orderStatus'] = status === 'approved' ? 'confirmed' : 'awaiting_payment';
      const newPaymentStatus: Order['paymentStatus'] = status === 'approved' ? 'approved' : 'rejected';

      await setDoc(doc(db, 'orders', sub.orderId), cleanForFirestore({
        paymentStatus: newPaymentStatus,
        orderStatus: newOrderStatus,
        updatedAt: reviewedAt
      }), { merge: true });

      await logAdminAction(
        'payment_submission_reviewed', 
        subId, 
        `Payment ${status} for Order #${sub.orderId} (Amount: ৳${sub.claimedAmount}${reason ? `, Reason: ${reason}` : ''})`
      );
    } catch (err) {
      console.error('Firestore review payment error:', err);
      throw err;
    }

    const newOrderStatus: Order['orderStatus'] = status === 'approved' ? 'confirmed' : 'awaiting_payment';
    const newPaymentStatus: Order['paymentStatus'] = status === 'approved' ? 'approved' : 'rejected';

    setPaymentSubmissions(prev => prev.map(s => s.id === subId ? { ...s, ...subUpdate } : s));
    setOrders(prev => prev.map(o => o.id === sub.orderId ? {
      ...o,
      paymentStatus: newPaymentStatus,
      orderStatus: newOrderStatus,
      updatedAt: reviewedAt
    } : o));
  };

  const updateSettings = async (newSettings: Partial<StoreSettings>) => {
    const sanitized = sanitizeStoreSettings(newSettings);
    const homeConfigMirror = buildHomeConfigMirrorFromSettings(sanitized);
    const siteSettingsPatch: Partial<SiteSettings> = {};
    if (homeConfigMirror && typeof homeConfigMirror.showReviews === 'boolean') {
      siteSettingsPatch.reviewDisplay = homeConfigMirror.showReviews;
    }
    if (homeConfigMirror && typeof homeConfigMirror.showAuthors === 'boolean') {
      siteSettingsPatch.authorInfo = homeConfigMirror.showAuthors;
    }

    const nextMergedSettings: StoreSettings = {
      ...settingsRef.current,
      ...sanitized,
    };

    const hasDeliveryRateUpdate =
      sanitized.insideDhakaCharge !== undefined ||
      sanitized.subAreaCharge !== undefined ||
      sanitized.outsideDhakaCharge !== undefined ||
      sanitized.sundarbanDeliveryCharge !== undefined ||
      sanitized.extraWeightChargePerKg !== undefined;

    const syncedInside = nextMergedSettings.insideDhakaCharge ?? 60;
    const syncedSubArea = nextMergedSettings.subAreaCharge ?? 90;
    const syncedOutside = nextMergedSettings.outsideDhakaCharge ?? 120;
    const syncedHub = nextMergedSettings.sundarbanDeliveryCharge ?? 120;

    // Optimistic state & local cache update for zero-latency UI response
    settingsRef.current = nextMergedSettings;
    setSettings(prev => {
      const next = { ...prev, ...sanitized };
      writeCachedSlice('settings', next);
      return next;
    });

    const productsToSync: Product[] = [];
    if (hasDeliveryRateUpdate && productsRef.current.length > 0) {
      const nextProducts = productsRef.current.map(p => {
        if (!shouldSyncProductWithGlobalDeliveryRates(p)) {
          return p;
        }
        const shouldClearLegacyWeight = isLegacyDefaultWeightNote(p.weightNote);
        const updated: Product = {
          ...p,
          deliveryChargeType: 'standard',
          insideDhakaFee: syncedInside,
          homeDeliveryFee: syncedInside,
          subAreaFee: syncedSubArea,
          outsideDhakaFee: syncedOutside,
          sundarbanDeliveryFee: syncedHub,
          ...(shouldClearLegacyWeight ? { weightNote: '' } : {}),
        };
        productsToSync.push(updated);
        return updated;
      });
      if (productsToSync.length > 0) {
        productsRef.current = nextProducts;
        setProducts(nextProducts);
        writeCachedSlice('products', nextProducts);
        markProductsCacheInitialized();
      }
    }

    if (homeConfigMirror) {
      setHomeConfig(prev => {
        const next = resolveHomeConfig({ ...prev, ...homeConfigMirror });
        writeCachedSlice('homeConfig', next);
        return next;
      });
    }
    if (Object.keys(siteSettingsPatch).length > 0) {
      setSiteSettings(prev => {
        const nextSite: SiteSettings = {
          ...prev,
          ...siteSettingsPatch,
          updatedAt: Date.now(),
        };
        writeCachedSlice('siteSettings', nextSite);
        return nextSite;
      });
    }

    try {
      const cleaned = cleanForFirestore(sanitized);
      await setDoc(doc(db, 'settings', 'general'), cleaned, { merge: true });
      if (hasDeliveryRateUpdate && productsToSync.length > 0) {
        const chunkSize = 400;
        for (let i = 0; i < productsToSync.length; i += chunkSize) {
          const chunk = productsToSync.slice(i, i + chunkSize);
          const batch = writeBatch(db);
          chunk.forEach(p => {
            batch.set(
              doc(db, 'products', p.id),
              cleanForFirestore({
                deliveryChargeType: 'standard',
                insideDhakaFee: syncedInside,
                homeDeliveryFee: syncedInside,
                subAreaFee: syncedSubArea,
                outsideDhakaFee: syncedOutside,
                sundarbanDeliveryFee: syncedHub,
                ...(isLegacyDefaultWeightNote(p.weightNote) ? { weightNote: '' } : {}),
              }),
              { merge: true }
            );
          });
          await batch.commit();
        }
      }
      if (homeConfigMirror) {
        await setDoc(
          doc(db, 'settings', 'homeConfig'),
          cleanForFirestore({ ...homeConfigMirror, updatedAt: Date.now() }),
          { merge: true }
        );
      }
      if (Object.keys(siteSettingsPatch).length > 0) {
        await setDoc(
          doc(db, 'settings', 'siteSettings'),
          cleanForFirestore({ ...siteSettingsPatch, updatedAt: Date.now() }),
          { merge: true }
        );
      }
      if (sanitized.adminSidebarConfig) {
        await setDoc(
          doc(db, 'settings', 'adminSidebarConfig'),
          cleanForFirestore({ ...sanitized.adminSidebarConfig, updatedAt: Date.now() }),
          { merge: true }
        );
      }
      await logAdminAction('settings_updated', 'general', `Updated settings fields: ${Object.keys(sanitized).join(', ')}`);
    } catch (err) {
      console.error('Firestore update settings error:', err);
      throw err;
    }
  };

  const updateSiteSettings = async (newSiteSettings: Partial<SiteSettings>) => {
    const nextSite: SiteSettings = {
      ...siteSettings,
      ...newSiteSettings,
      updatedAt: Date.now(),
    };
    setSiteSettings(nextSite);
    writeCachedSlice('siteSettings', nextSite);

    // Synchronize with homeConfig & general settings so all UI sections stay strictly in sync
    const homePatch: Partial<HomeConfig> = {};
    if (newSiteSettings.reviewDisplay !== undefined) {
      homePatch.showReviews = newSiteSettings.reviewDisplay;
      homePatch.reviewsSlotReplacement = newSiteSettings.reviewDisplay ? 'reviews' : 'off';
    }
    if (newSiteSettings.authorInfo !== undefined) {
      homePatch.showAuthors = newSiteSettings.authorInfo;
      homePatch.authorsSlotReplacement = newSiteSettings.authorInfo ? 'writers' : 'off';
    }
    const settingsMirror = buildSettingsMirrorFromHomeConfig(homePatch);

    if (Object.keys(homePatch).length > 0) {
      setHomeConfig(prev => {
        const merged = resolveHomeConfig({ ...prev, ...homePatch });
        writeCachedSlice('homeConfig', merged);
        return merged;
      });
    }
    if (Object.keys(settingsMirror).length > 0) {
      setSettings(prev => {
        const next = { ...prev, ...settingsMirror };
        writeCachedSlice('settings', next);
        return next;
      });
    }

    try {
      await setDoc(doc(db, 'settings', 'siteSettings'), cleanForFirestore(nextSite), { merge: true });
      if (Object.keys(homePatch).length > 0) {
        await setDoc(
          doc(db, 'settings', 'homeConfig'),
          cleanForFirestore({ ...homePatch, updatedAt: Date.now() }),
          { merge: true }
        );
      }
      if (Object.keys(settingsMirror).length > 0) {
        await setDoc(
          doc(db, 'settings', 'general'),
          cleanForFirestore(settingsMirror),
          { merge: true }
        );
      }
      await logAdminAction(
        'site_settings_updated',
        'siteSettings',
        `Updated siteSettings: reviewDisplay=${nextSite.reviewDisplay}, authorInfo=${nextSite.authorInfo}, deliveryTimingDisplay=${nextSite.deliveryTimingDisplay}`
      );
    } catch (err) {
      console.error('Firestore update siteSettings error:', err);
      throw err;
    }
  };

  const updateHomeConfig = async (newConfig: Partial<HomeConfig>) => {
    const payload: Partial<HomeConfig> = {
      ...newConfig,
      updatedAt: Date.now(),
    };
    const settingsMirror = buildSettingsMirrorFromHomeConfig(payload);

    // Optimistic local state + cache update for instant UI responsiveness
    setHomeConfig(prev => {
      const next = resolveHomeConfig({ ...prev, ...payload });
      writeCachedSlice('homeConfig', next);
      return next;
    });
    if (Object.keys(settingsMirror).length > 0) {
      setSettings(prev => {
        const next = { ...prev, ...settingsMirror };
        writeCachedSlice('settings', next);
        return next;
      });
    }
    if (newConfig.showReviews !== undefined || newConfig.showAuthors !== undefined) {
      setSiteSettings(prev => {
        const nextSite: SiteSettings = {
          ...prev,
          ...(newConfig.showReviews !== undefined ? { reviewDisplay: newConfig.showReviews } : {}),
          ...(newConfig.showAuthors !== undefined ? { authorInfo: newConfig.showAuthors } : {}),
          updatedAt: Date.now(),
        };
        writeCachedSlice('siteSettings', nextSite);
        return nextSite;
      });
    }

    try {
      await setDoc(doc(db, 'settings', 'homeConfig'), cleanForFirestore(payload), { merge: true });
      if (Object.keys(settingsMirror).length > 0) {
        await setDoc(doc(db, 'settings', 'general'), cleanForFirestore(settingsMirror), { merge: true });
      }
      if (newConfig.showReviews !== undefined || newConfig.showAuthors !== undefined) {
        await setDoc(
          doc(db, 'settings', 'siteSettings'),
          cleanForFirestore({
            ...(newConfig.showReviews !== undefined ? { reviewDisplay: newConfig.showReviews } : {}),
            ...(newConfig.showAuthors !== undefined ? { authorInfo: newConfig.showAuthors } : {}),
            updatedAt: Date.now(),
          }),
          { merge: true }
        );
      }
      await logAdminAction(
        'home_config_updated',
        'homeConfig',
        `Updated homeConfig fields: ${Object.keys(newConfig).join(', ')}`
      );
    } catch (err) {
      console.error('Firestore update homeConfig error:', err);
      throw err;
    }
  };

  const addReel = async (reelData: Omit<Reel, 'id' | 'createdAt'>) => {
    const id = 'reel-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    const newReel: Reel = {
      ...reelData,
      id,
      createdAt: Date.now()
    };
    const cleaned = cleanForFirestore(newReel);
    if (estimateFirestoreJsonBytes(cleaned) > FIRESTORE_SAFE_REEL_MAX_BYTES) {
      throw new Error(
        'ভিডিও সাইজ ফায়ারবেসের ১ মেগাবাইট লিমিটের চেয়ে বড়। অনুগ্রহ করে ছোট ভিডিও (<650 KB) আপলোড করুন অথবা YouTube / Facebook / Google Drive ভিডিও লিংক দিন।'
      );
    }

    lastReelMutationAtRef.current = Date.now();
    deletedReelIdsRef.current.delete(id);
    pendingReelUpsertsRef.current.set(id, newReel);
    setReels(prev => {
      const next = reconcileIncomingReels({
        incoming: [newReel, ...prev.filter(r => r.id !== id)],
        deletedIds: deletedReelIdsRef.current,
        pendingUpserts: pendingReelUpsertsRef.current,
      });
      writeCachedSlice('reels', next);
      return next;
    });

    try {
      await setDoc(doc(db, 'reels', id), cleaned);
      void logAdminAction('reel_created', id, `Added reel: ${newReel.title}`);
      // Safety cleanup in case snapshot listener misses an event after a long period
      window.setTimeout(() => {
        pendingReelUpsertsRef.current.delete(id);
      }, 30000);
    } catch (err) {
      pendingReelUpsertsRef.current.delete(id);
      setReels(prev => {
        const rollback = prev.filter(r => r.id !== id);
        writeCachedSlice('reels', rollback);
        return rollback;
      });
      console.error('Error adding reel:', err);
      throw err;
    }
  };

  const updateReel = async (id: string, data: Partial<Reel>) => {
    const existing = reels.find(r => r.id === id);
    const updatedReel: Reel = existing
      ? { ...existing, ...data }
      : ({
          id,
          title: '',
          videoUrl: '',
          thumbnailUrl: '',
          isActive: true,
          createdAt: Date.now(),
          ...data,
        } as Reel);

    const cleanedPatch = cleanForFirestore(data);
    if (estimateFirestoreJsonBytes(cleanForFirestore(updatedReel)) > FIRESTORE_SAFE_REEL_MAX_BYTES) {
      throw new Error(
        'আপডেট করা ভিডিও ফাইল সাইজ অনেক বড়। অনুগ্রহ করে ছোট ভিডিও আপলোড করুন অথবা ভিডিও লিংক ব্যবহার করুন।'
      );
    }

    lastReelMutationAtRef.current = Date.now();
    pendingReelUpsertsRef.current.set(id, updatedReel);
    setReels(prev => {
      const next = reconcileIncomingReels({
        incoming: prev.map(r => (r.id === id ? { ...r, ...data } : r)),
        deletedIds: deletedReelIdsRef.current,
        pendingUpserts: pendingReelUpsertsRef.current,
      });
      writeCachedSlice('reels', next);
      return next;
    });

    try {
      await setDoc(doc(db, 'reels', id), cleanedPatch, { merge: true });
      void logAdminAction('reel_updated', id, `Updated reel: ${id}`);
      window.setTimeout(() => {
        if (pendingReelUpsertsRef.current.get(id) === updatedReel) {
          pendingReelUpsertsRef.current.delete(id);
        }
      }, 30000);
    } catch (err) {
      pendingReelUpsertsRef.current.delete(id);
      if (existing) {
        setReels(prev => {
          const rollback = dedupeById(prev.map(r => (r.id === id ? existing : r)));
          writeCachedSlice('reels', rollback);
          return rollback;
        });
      }
      console.error('Error updating reel:', err);
      throw err;
    }
  };

  const deleteReel = async (id: string) => {
    const existing = reels.find(r => r.id === id);
    lastReelMutationAtRef.current = Date.now();
    deletedReelIdsRef.current.add(id);
    pendingReelUpsertsRef.current.delete(id);
    setReels(prev => {
      const next = prev.filter(r => r.id !== id);
      writeCachedSlice('reels', next);
      return next;
    });

    try {
      await deleteDoc(doc(db, 'reels', id));
      void logAdminAction('reel_deleted', id, `Deleted reel: ${id}`);
    } catch (err) {
      deletedReelIdsRef.current.delete(id);
      if (existing) {
        setReels(prev => {
          const rollback = dedupeById([existing, ...prev]);
          writeCachedSlice('reels', rollback);
          return rollback;
        });
      }
      console.error('Error deleting reel:', err);
      throw err;
    }
  };

  const addStaffMember = async (staffData: Omit<AdminStaffMember, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
    const id = 'staff-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    const newStaff: AdminStaffMember = {
      ...staffData,
      id,
      email: staffData.email.trim().toLowerCase(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      createdBy: currentUser?.email || 'admin'
    };
    try {
      await setDoc(doc(db, 'admin_staff', id), cleanForFirestore(newStaff));
      await logAdminAction('staff_created', id, `Added staff: ${newStaff.name} (${newStaff.role})`);
    } catch (err) {
      console.error('Error adding staff member:', err);
      throw err;
    }
    setStaffMembers(prev => [newStaff, ...prev.filter(s => s.id !== id)]);
    return id;
  };

  const updateStaffMember = async (id: string, data: Partial<AdminStaffMember>) => {
    const updatePayload: Partial<AdminStaffMember> = {
      ...data,
      updatedAt: Date.now()
    };
    if (data.email) {
      updatePayload.email = data.email.trim().toLowerCase();
    }
    try {
      await setDoc(doc(db, 'admin_staff', id), cleanForFirestore(updatePayload), { merge: true });
      await logAdminAction('staff_updated', id, `Updated staff: ${id}`);
    } catch (err) {
      console.error('Error updating staff member:', err);
      throw err;
    }
    setStaffMembers(prev => prev.map(s => s.id === id ? { ...s, ...updatePayload } : s));
  };

  const deleteStaffMember = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'admin_staff', id));
      await logAdminAction('staff_deleted', id, `Deleted staff: ${id}`);
    } catch (err) {
      console.error('Error deleting staff member:', err);
      throw err;
    }
    setStaffMembers(prev => prev.filter(s => s.id !== id));
  };

  const couponsRef = useRef<Coupon[]>(coupons);
  useEffect(() => {
    couponsRef.current = coupons;
  }, [coupons]);

  const settingsRef = useRef<StoreSettings>(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const getLocalCustomerCouponHistory = (): { phones: string[]; usedCoupons: string[] } => {
    if (typeof window === 'undefined') return { phones: [], usedCoupons: [] };
    try {
      const raw = window.localStorage.getItem('mrb_customer_order_history');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          phones: Array.isArray(parsed?.phones) ? parsed.phones : [],
          usedCoupons: Array.isArray(parsed?.usedCoupons) ? parsed.usedCoupons : [],
        };
      }
    } catch {
      // ignore
    }
    return { phones: [], usedCoupons: [] };
  };

  const fetchCustomerCouponProfile = async (
    phone?: string,
    userId?: string
  ): Promise<{ orderCount: number; usedCoupons: string[] } | null> => {
    const normLast10 = normalizeCouponPhoneLast10(phone);
    const cleanUid = (userId || '').trim();
    const keys: string[] = [];
    if (normLast10) keys.push(`p_${normLast10}`);
    if (cleanUid && !cleanUid.startsWith('guest-')) keys.push(`u_${cleanUid}`);
    if (keys.length === 0) return null;

    let maxOrderCount = 0;
    const usedSet = new Set<string>();
    let foundAny = false;

    for (const key of keys) {
      try {
        const snap = await getDoc(doc(db, 'customer_coupon_profiles', key));
        if (snap.exists()) {
          foundAny = true;
          const data = snap.data() as { orderCount?: number; usedCoupons?: string[] };
          maxOrderCount = Math.max(maxOrderCount, Number(data.orderCount) || 0);
          if (Array.isArray(data.usedCoupons)) {
            data.usedCoupons.forEach(c => usedSet.add(String(c).trim().toUpperCase()));
          }
        }
      } catch {
        // Gracefully ignore when offline or rules haven't been re-deployed
      }
    }

    return foundAny ? { orderCount: maxOrderCount, usedCoupons: Array.from(usedSet) } : null;
  };

  const markCouponsInitializedFlag = (dismissedIds?: string[]) => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('mrb_coupons_initialized', '1');
        if (dismissedIds) {
          window.localStorage.setItem('mrb_dismissed_default_coupons', JSON.stringify(dismissedIds));
        }
      } catch {
        // ignore
      }
    }
  };

  const addCoupon = async (couponData: Omit<Coupon, 'id' | 'createdAt'>) => {
    const id = 'cpn-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    const now = Date.now();
    const newCoupon: Coupon = {
      ...couponData,
      id,
      code: couponData.code.trim().toUpperCase(),
      usageCount: couponData.usageCount ?? 0,
      createdAt: now,
      updatedAt: now,
    };

    markCouponsInitializedFlag();
    const prevList = couponsRef.current;
    const nextList = resolveActiveCoupons([newCoupon, ...prevList.filter(c => c.id !== id)], {
      allowFallbackDefaults: false,
    });
    setCoupons(nextList);
    writeCachedSlice('coupons', nextList);

    try {
      // If defaults were visible locally and not yet seeded to Firestore, persist them alongside the new coupon
      if (!settingsRef.current?.couponsInitialized) {
        for (const existing of prevList) {
          if (DEFAULT_COUPONS.some(d => d.id === existing.id)) {
            await setDoc(doc(db, 'coupons', existing.id), cleanForFirestore(existing), {
              merge: true,
            }).catch(() => {});
          }
        }
      }
      await setDoc(doc(db, 'coupons', id), cleanForFirestore(newCoupon));
      setDoc(
        doc(db, 'settings', 'general'),
        { couponsInitialized: true, updatedAt: now },
        { merge: true }
      ).catch(() => {});
      setSettings(prev => {
        const merged = { ...prev, couponsInitialized: true };
        writeCachedSlice('settings', merged);
        return merged;
      });
      try {
        await logAdminAction('coupon_created', id, `Created coupon ${newCoupon.code}`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err: any) {
      const isDevBypass =
        typeof window !== 'undefined' && window.localStorage.getItem('mrb_dev_admin_bypass') === '1';
      if (isDevBypass && String(err?.message || '').toLowerCase().includes('permission')) {
        return;
      }
      setCoupons(prevList);
      writeCachedSlice('coupons', prevList);
      console.error('Error adding coupon:', err);
      throw err;
    }
  };

  const updateCoupon = async (id: string, data: Partial<Coupon>) => {
    const now = Date.now();
    const prevList = couponsRef.current;
    const existing = prevList.find(c => c.id === id);
    const mergedCoupon: Coupon = {
      ...(existing || ({ id, code: '', title: '', description: '', discountType: 'percentage', discountValue: 0, minOrderAmount: 0, isActive: true } as Coupon)),
      ...data,
      id,
      ...(data.code ? { code: data.code.trim().toUpperCase() } : {}),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    markCouponsInitializedFlag();
    const nextList = resolveActiveCoupons(
      prevList.map(c => (c.id === id ? mergedCoupon : c)),
      { allowFallbackDefaults: false }
    );
    setCoupons(nextList);
    writeCachedSlice('coupons', nextList);

    try {
      if (!settingsRef.current?.couponsInitialized) {
        for (const item of prevList) {
          if (item.id !== id && DEFAULT_COUPONS.some(d => d.id === item.id)) {
            await setDoc(doc(db, 'coupons', item.id), cleanForFirestore(item), {
              merge: true,
            }).catch(() => {});
          }
        }
      }
      await setDoc(doc(db, 'coupons', id), cleanForFirestore(mergedCoupon), { merge: true });
      setDoc(
        doc(db, 'settings', 'general'),
        { couponsInitialized: true, updatedAt: now },
        { merge: true }
      ).catch(() => {});
      setSettings(prev => {
        const merged = { ...prev, couponsInitialized: true };
        writeCachedSlice('settings', merged);
        return merged;
      });
      try {
        await logAdminAction('coupon_updated', id, `Updated coupon ${mergedCoupon.code || id}`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err: any) {
      const isDevBypass =
        typeof window !== 'undefined' && window.localStorage.getItem('mrb_dev_admin_bypass') === '1';
      if (isDevBypass && String(err?.message || '').toLowerCase().includes('permission')) {
        return;
      }
      setCoupons(prevList);
      writeCachedSlice('coupons', prevList);
      console.error('Error updating coupon:', err);
      throw err;
    }
  };

  const deleteCoupon = async (id: string) => {
    const prevList = couponsRef.current;
    const nextList = prevList.filter(c => c.id !== id);
    const prevDismissed = Array.isArray(settingsRef.current?.dismissedDefaultCouponIds)
      ? settingsRef.current.dismissedDefaultCouponIds
      : [];
    const nextDismissed = DEFAULT_COUPONS.some(d => d.id === id)
      ? Array.from(new Set([...prevDismissed, id]))
      : prevDismissed;

    markCouponsInitializedFlag(nextDismissed);
    setCoupons(nextList);
    writeCachedSlice('coupons', nextList);

    try {
      await deleteDoc(doc(db, 'coupons', id));

      // If deleting from unseeded defaults while keeping others, persist remaining coupons to Firestore so snapshot stays consistent
      if (!settingsRef.current?.couponsInitialized && nextList.length > 0) {
        for (const rem of nextList) {
          if (DEFAULT_COUPONS.some(d => d.id === rem.id)) {
            await setDoc(doc(db, 'coupons', rem.id), cleanForFirestore(rem), { merge: true }).catch(() => {});
          }
        }
      }

      await setDoc(
        doc(db, 'settings', 'general'),
        cleanForFirestore({
          couponsInitialized: true,
          dismissedDefaultCouponIds: nextDismissed,
          updatedAt: Date.now(),
        }),
        { merge: true }
      ).catch(() => {});

      setSettings(prev => {
        const merged = {
          ...prev,
          couponsInitialized: true,
          dismissedDefaultCouponIds: nextDismissed,
        };
        writeCachedSlice('settings', merged);
        return merged;
      });

      try {
        await logAdminAction('coupon_deleted', id, `Deleted coupon ${id}`);
      } catch {
        // Non-blocking audit log
      }
    } catch (err: any) {
      const isDevBypass =
        typeof window !== 'undefined' && window.localStorage.getItem('mrb_dev_admin_bypass') === '1';
      if (isDevBypass && String(err?.message || '').toLowerCase().includes('permission')) {
        setSettings(prev => {
          const merged = {
            ...prev,
            couponsInitialized: true,
            dismissedDefaultCouponIds: nextDismissed,
          };
          writeCachedSlice('settings', merged);
          return merged;
        });
        return;
      }
      setCoupons(prevList);
      writeCachedSlice('coupons', prevList);
      console.error('Error deleting coupon:', err);
      throw err;
    }
  };

  const broadcastChatUpdate = (session: LiveChatSession) => {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        const ch = new BroadcastChannel('mrbooks_live_chat');
        ch.postMessage({ type: 'session_updated', session });
        ch.close();
      } catch {
        // ignore
      }
    }
  };

  const sendCustomerChatMessage = async ({
    customerName,
    customerPhone,
    customerEmail,
    topic,
    text,
  }: {
    customerName: string;
    customerPhone?: string;
    customerEmail?: string;
    topic?: string;
    text: string;
  }) => {
    const cleanText = text.trim();
    if (!cleanText) return;
    const chatId = activeLiveChatId || `chat-${guestVisitorId}`;
    const chatVisitorId = chatId.replace(/^chat-/, '') || guestVisitorId;
    const now = Date.now();
    const newMsg = {
      id: 'msg-' + now + '-' + Math.random().toString(36).slice(2, 6),
      sender: 'customer' as const,
      senderName: customerName.trim() || 'Guest Reader',
      text: cleanText,
      createdAt: now,
    };

    // Fetch latest doc from Firestore first so concurrent Admin replies are never overwritten
    let remoteExisting: LiveChatSession | null = null;
    try {
      const snap = await getDoc(doc(db, 'live_chats', chatId));
      if (snap.exists()) {
        remoteExisting = { ...(snap.data() as LiveChatSession), id: snap.id };
      }
    } catch {
      // Fall back cleanly to in-memory state if offline
    }

    const existing = remoteExisting || customerChatSession;
    const baseMessages = mergeLiveChatMessages(
      customerChatSession?.messages || [],
      remoteExisting?.messages || []
    );

    const hasSystemWelcome = baseMessages.some(m => m.sender === 'system');
    const welcomeSeed = !hasSystemWelcome
      ? [
          {
            id: 'msg-welcome-' + now,
            sender: 'system' as const,
            senderName: 'MR. BOOKS Support',
            text:
              settings.liveChatWelcomeMessage ||
              'আসসালামু আলাইকুম! MR. BOOKS-এ স্বাগতম। বইয়ের অর্ডার, ডেলিভারি বা কুপন সম্পর্কে যেকোনো প্রশ্ন করতে পারেন।',
            createdAt: now - 10,
          },
        ]
      : [];

    const mergedMessages = mergeLiveChatMessages(baseMessages, [...welcomeSeed, newMsg]);
    const latestChronological = mergedMessages[mergedMessages.length - 1];

    const nextSession: LiveChatSession = {
      id: chatId,
      visitorId: existing?.visitorId || chatVisitorId,
      customerName: customerName.trim() || existing?.customerName || 'Guest Reader',
      customerPhone: (customerPhone || existing?.customerPhone || '').trim(),
      customerEmail: (customerEmail || existing?.customerEmail || '').trim(),
      topic: topic || existing?.topic || 'General Inquiry',
      ...(existing?.customerSegment ? { customerSegment: existing.customerSegment } : {}),
      ...(existing?.adminNote ? { adminNote: existing.adminNote } : {}),
      status: 'open',
      unreadByAdmin: (existing?.unreadByAdmin || 0) + 1,
      unreadByCustomer: 0,
      lastMessageText: latestChronological?.text || cleanText,
      lastMessageAt: Math.max(now, latestChronological?.createdAt || now),
      createdAt: existing?.createdAt || now,
      messages: mergedMessages,
    };

    setCustomerChatSession(nextSession);
    broadcastChatUpdate(nextSession);
    if (isAdmin) {
      setLiveChatSessions(prev => {
        const exists = prev.some(s => s.id === chatId);
        const nextList = exists
          ? prev.map(s => (s.id === chatId ? nextSession : s))
          : [nextSession, ...prev];
        return nextList.sort((a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0));
      });
    }

    try {
      await setDoc(doc(db, 'live_chats', chatId), cleanForFirestore(nextSession), { merge: true });
    } catch (err) {
      console.warn('Live chat sync notice:', err);
    }
  };

  const markLiveChatReadByCustomer = async () => {
    if (!customerChatSession || !customerChatSession.unreadByCustomer) return;
    const chatId = customerChatSession.id;
    const updated: LiveChatSession = {
      ...customerChatSession,
      unreadByCustomer: 0,
    };
    setCustomerChatSession(updated);
    try {
      await setDoc(
        doc(db, 'live_chats', chatId),
        { unreadByCustomer: 0, visitorId: customerChatSession.visitorId },
        { merge: true }
      );
    } catch {
      // ignore read status error
    }
  };

  const startNewCustomerChat = () => {
    const newId = `chat-${guestVisitorId}-${Date.now().toString(36)}`;
    setCustomerChatSession(null);
    setActiveLiveChatId(newId);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('mrb_active_live_chat_id', newId);
      } catch {
        // ignore
      }
    }
  };

  const replyLiveChatAsAdmin = async (chatId: string, text: string) => {
    const cleanText = text.trim();
    if (!cleanText) return;

    // Fetch latest remote doc so customer's concurrent messages are preserved safely
    let remoteTarget: LiveChatSession | null = null;
    try {
      const snap = await getDoc(doc(db, 'live_chats', chatId));
      if (snap.exists()) {
        remoteTarget = { ...(snap.data() as LiveChatSession), id: snap.id };
      }
    } catch {
      // fallback to local list
    }

    const target = remoteTarget || liveChatSessions.find(s => s.id === chatId);
    if (!target) return;

    const now = Date.now();
    const replyMsg = {
      id: 'msg-' + now + '-' + Math.random().toString(36).slice(2, 6),
      sender: 'admin' as const,
      senderName: settings.adminProfile?.name || 'MR. BOOKS Support',
      text: cleanText,
      createdAt: now,
    };

    const mergedMessages = mergeLiveChatMessages(
      liveChatSessions.find(s => s.id === chatId)?.messages || [],
      [...(remoteTarget?.messages || []), replyMsg]
    );

    const latestChronological = mergedMessages[mergedMessages.length - 1];

    const nextFullSession: LiveChatSession = {
      ...target,
      visitorId: target.visitorId || chatId.replace(/^chat-/, ''),
      status: 'open',
      unreadByAdmin: 0,
      unreadByCustomer: (target.unreadByCustomer || 0) + 1,
      lastMessageText: latestChronological?.text || cleanText,
      lastMessageAt: Math.max(now, latestChronological?.createdAt || now),
      messages: mergedMessages,
    };

    setLiveChatSessions(prev =>
      prev.map(s => (s.id === chatId ? nextFullSession : s))
    );
    if (chatId === activeLiveChatId) {
      setCustomerChatSession(nextFullSession);
    }
    broadcastChatUpdate(nextFullSession);

    await setDoc(doc(db, 'live_chats', chatId), cleanForFirestore(nextFullSession), { merge: true });
  };

  const updateLiveChatStatus = async (chatId: string, status: 'open' | 'resolved') => {
    const target = liveChatSessions.find(s => s.id === chatId);
    setLiveChatSessions(prev => prev.map(s => (s.id === chatId ? { ...s, status } : s)));
    await setDoc(
      doc(db, 'live_chats', chatId),
      cleanForFirestore({ status, ...(target?.visitorId ? { visitorId: target.visitorId } : {}) }),
      { merge: true }
    );
  };

  const updateLiveChatMeta = async (
    chatId: string,
    data: { customerSegment?: CustomerChatSegment; adminNote?: string }
  ) => {
    const target = liveChatSessions.find(s => s.id === chatId);
    const updatedFields: Partial<LiveChatSession> = {
      ...(data.customerSegment !== undefined ? { customerSegment: data.customerSegment } : {}),
      ...(data.adminNote !== undefined ? { adminNote: data.adminNote } : {}),
    };
    setLiveChatSessions(prev =>
      prev.map(s => (s.id === chatId ? { ...s, ...updatedFields } : s))
    );
    await setDoc(
      doc(db, 'live_chats', chatId),
      cleanForFirestore({
        ...updatedFields,
        ...(target?.visitorId ? { visitorId: target.visitorId } : {}),
      }),
      { merge: true }
    );
  };

  const markLiveChatReadByAdmin = async (chatId: string) => {
    const target = liveChatSessions.find(s => s.id === chatId);
    setLiveChatSessions(prev => prev.map(s => (s.id === chatId ? { ...s, unreadByAdmin: 0 } : s)));
    try {
      await setDoc(
        doc(db, 'live_chats', chatId),
        cleanForFirestore({ unreadByAdmin: 0, ...(target?.visitorId ? { visitorId: target.visitorId } : {}) }),
        { merge: true }
      );
    } catch {
      // ignore
    }
  };

  const deleteLiveChatSession = async (chatId: string) => {
    setLiveChatSessions(prev => prev.filter(s => s.id !== chatId));
    await deleteDoc(doc(db, 'live_chats', chatId));
  };

  return (
    <StoreContext.Provider value={{
      products,
      categories,
      authors,
      publishers,
      banners,
      paymentMethods,
      orders,
      paymentSubmissions,
      cart,
      wishlist,
      settings,
      homeConfig,
      siteSettings,
      activePage,
      selectedProductId,
      selectedCategoryFilter,
      selectedSeriesFilter,
      searchQuery,
      darkMode,
      isLoading,
      isStoreHydrated,
      triggerSkeletonPreview,
      cacheTelemetry,
      refreshStoreCacheFirst,
      clearLocalStoreCache,
      setActivePage,
      setSelectedCategoryFilter,
      setSelectedSeriesFilter,
      setSearchQuery,
      setDarkMode,
      toggleDarkMode,
      addToCart,
      removeFromCart,
      updateCartQuantity,
      clearCart,
      directCheckoutItems,
      startDirectCheckout,
      clearDirectCheckout,
      removeDirectCheckoutItem,
      includeCartInDirectCheckout,
      toggleWishlist,
      createOrder,
      submitPaymentProof,
      addProduct,
      updateProduct,
      deleteProduct,
      addPaymentMethod,
      updatePaymentMethod,
      deletePaymentMethod,
      addBanner,
      updateBanner,
      deleteBanner,
      addAuthor,
      updateAuthor,
      deleteAuthor,
      addPublisher,
      updatePublisher,
      deletePublisher,
      addCategory,
      updateCategory,
      deleteCategory,
      updateOrderStatus,
      updateOrderPaymentStatus,
      updateOrderTracking,
      createAdminOrder,
      softDeleteOrder,
      restoreOrder,
      deleteOrder,
      reviewPaymentSubmission,
      createManualPaymentRecord,
      updateSettings,
      updateHomeConfig,
      updateSiteSettings,
      reviews,
      visitorId,
      addProductReview,
      reactToReview,
      updateProductReview,
      deleteProductReview,
      subscribers,
      addSubscriber,
      deleteSubscriber,
      trackOrder,
      reels,
      addReel,
      updateReel,
      deleteReel,
      staffMembers,
      addStaffMember,
      updateStaffMember,
      deleteStaffMember,
      coupons,
      appliedCouponCode,
      setAppliedCouponCode,
      addCoupon,
      updateCoupon,
      deleteCoupon,
      fetchCustomerCouponProfile,
      getLocalCustomerCouponHistory,
      customerChatSession,
      liveChatSessions,
      liveChatsHydrated,
      isLiveChatOpen,
      setIsLiveChatOpen,
      sendCustomerChatMessage,
      markLiveChatReadByCustomer,
      startNewCustomerChat,
      replyLiveChatAsAdmin,
      updateLiveChatStatus,
      updateLiveChatMeta,
      markLiveChatReadByAdmin,
      deleteLiveChatSession,
      isSearchSpotlightOpen,
      setIsSearchSpotlightOpen
    }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used within a StoreProvider');
  return context;
}
