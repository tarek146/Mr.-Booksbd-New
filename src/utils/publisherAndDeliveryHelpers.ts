import { Author, Product, Publisher } from '../types';

export const DEFAULT_PUBLISHERS_LIST: Publisher[] = [
  {
    id: 'pub-guardian',
    name: 'Guardian Publications',
    banglaName: 'গার্ডিয়ান পাবলিকেশন্স',
    description: 'সমকালীন ইসলামিক, আদর্শিক ও গবেষণাধর্মী বইয়ের অন্যতম শীর্ষ প্রকাশনী।',
    logoUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=300&auto=format&fit=crop&q=80',
    booksCount: 0,
    establishedYear: '2014',
    isFeatured: true,
  },
  {
    id: 'pub-anyaprokash',
    name: 'Anyaprokash',
    banglaName: 'অন্যপ্রকাশ',
    description: 'হুমায়ূন আহমেদসহ বাংলাদেশের প্রথিতযশা কথাসাহিত্যিকদের কালজয়ী বইয়ের প্রকাশনা সংস্থা।',
    logoUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=300&auto=format&fit=crop&q=80',
    booksCount: 0,
    establishedYear: '1997',
    isFeatured: true,
  },
  {
    id: 'pub-prothoma',
    name: 'Prothoma Prokashon',
    banglaName: 'প্রথমা প্রকাশন',
    description: 'মুক্তিযুদ্ধ, ইতিহাস, সাহিত্য, রাজনীতি ও গবেষণাধর্মী সৃজনশীল বইয়ের বিশ্বস্ত প্রকাশনী।',
    logoUrl: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=300&auto=format&fit=crop&q=80',
    booksCount: 0,
    establishedYear: '2009',
    isFeatured: true,
  },
  {
    id: 'pub-tamralipi',
    name: 'Tamralipi',
    banglaName: 'তাম্রলিপি',
    description: 'তরুণ ও জনপ্রিয় লেখকদের উপন্যাস, সায়েন্স ফিকশন ও কিশোর সাহিত্যের জনপ্রিয় প্রকাশনী।',
    logoUrl: 'https://images.unsplash.com/photo-1495640388908-05fa85288e61?w=300&auto=format&fit=crop&q=80',
    booksCount: 0,
    establishedYear: '2005',
    isFeatured: true,
  },
  {
    id: 'pub-somoy',
    name: 'Somoy Prokashan',
    banglaName: 'সময় প্রকাশন',
    description: 'বাংলা সাহিত্যের আধুনিক ও ধ্রুপদী গ্রন্থের অন্যতম ঐতিহ্যবাহী প্রকাশনা প্রতিষ্ঠান।',
    logoUrl: 'https://images.unsplash.com/photo-1516979187457-637abb4f9353?w=300&auto=format&fit=crop&q=80',
    booksCount: 0,
    establishedYear: '1988',
    isFeatured: true,
  },
  {
    id: 'pub-ananya',
    name: 'Ananya',
    banglaName: 'অনন্যা',
    description: 'বাংলাদেশের সৃজনশীল সাহিত্য, উপন্যাস ও রচনাবলীর সুপরিচিত প্রকাশনা সংস্থা।',
    logoUrl: 'https://images.unsplash.com/photo-1506880018603-83d5b814b5a6?w=300&auto=format&fit=crop&q=80',
    booksCount: 0,
    establishedYear: '1987',
    isFeatured: true,
  },
];

export interface EnrichedPublisher extends Publisher {
  liveBooksCount: number;
  displayBooksCount: number;
}

/**
 * Automatically counts the exact number of books in the catalog belonging to a publisher
 * (matching either English name or Bangla name, case-insensitively).
 */
export function countBooksForPublisher(
  pub: { name: string; banglaName?: string },
  products: Product[],
  excludeProductId?: string
): number {
  const enKey = (pub.name || '').trim().toLowerCase();
  const bnKey = (pub.banglaName || '').trim().toLowerCase();
  if (!enKey && !bnKey) return 0;

  let count = 0;
  for (const prod of products) {
    if (prod.type !== 'book') continue;
    if (excludeProductId && prod.id === excludeProductId) continue;
    const prodPub = (prod.publisher || '').trim().toLowerCase();
    if (!prodPub) continue;
    if ((enKey && prodPub === enKey) || (bnKey && prodPub === bnKey)) {
      count += 1;
    }
  }
  return count;
}

export interface EnrichedAuthor extends Author {
  liveBooksCount: number;
  displayBooksCount: number;
}

/**
 * Automatically counts the exact number of books in the catalog belonging to an author
 * (case-insensitively, excluding stationery items and optionally excluding a product being edited).
 */
export function countBooksForAuthor(
  author: { name: string },
  products: Product[],
  excludeProductId?: string
): number {
  const key = (author.name || '').trim().toLowerCase();
  if (!key) return 0;

  let count = 0;
  for (const prod of products) {
    if (prod.type !== 'book') continue;
    if (excludeProductId && prod.id === excludeProductId) continue;
    const prodAuthor = (prod.author || '').trim().toLowerCase();
    if (!prodAuthor) continue;
    if (prodAuthor === key) {
      count += 1;
    }
  }
  return count;
}

/**
 * Sorts authors descending by their live catalog book count (highest book count first),
 * preserving original order when counts are tied. Does not mutate the source array.
 */
export function sortAuthorsByBookCount<T extends Author>(
  authors: T[],
  products: Product[]
): T[] {
  if (!Array.isArray(authors) || authors.length <= 1) {
    return Array.isArray(authors) ? [...authors] : [];
  }

  return authors
    .map((author, index) => ({
      author,
      index,
      liveCount: countBooksForAuthor(author, products),
    }))
    .sort((a, b) => {
      if (b.liveCount !== a.liveCount) {
        return b.liveCount - a.liveCount;
      }
      return a.index - b.index;
    })
    .map(entry => entry.author);
}

/**
 * Merges configured authors from Firestore with any custom writer names present on books
 * in the catalog, computing exact real-time book counts automatically.
 */
export function buildEnrichedAuthorsList(
  storedAuthors: Author[],
  products: Product[]
): EnrichedAuthor[] {
  const bookCountByNormalizedName = new Map<string, { rawName: string; count: number; sampleImage?: string }>();

  for (const prod of products) {
    if (prod.type !== 'book') continue;
    const rawAuthor = (prod.author || '').trim();
    if (!rawAuthor) continue;
    const key = rawAuthor.toLowerCase();
    const existing = bookCountByNormalizedName.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      bookCountByNormalizedName.set(key, {
        rawName: rawAuthor,
        count: 1,
        sampleImage: prod.images?.[0],
      });
    }
  }

  const seenKeys = new Set<string>();
  const result: EnrichedAuthor[] = [];

  for (const author of storedAuthors) {
    const key = (author.name || '').trim().toLowerCase();
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);

    const liveCount = countBooksForAuthor(author, products);
    result.push({
      ...author,
      booksCount: liveCount,
      liveBooksCount: liveCount,
      displayBooksCount: liveCount,
    });
  }

  let derivedIdx = 0;
  for (const [key, info] of bookCountByNormalizedName.entries()) {
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      derivedIdx += 1;
      const slug = key.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || encodeURIComponent(key);
      result.push({
        id: `derived-author-${slug}-${derivedIdx}`,
        name: info.rawName,
        bio: `${info.rawName} — catalog author profile.`,
        photoUrl: '',
        booksCount: info.count,
        liveBooksCount: info.count,
        displayBooksCount: info.count,
      });
    }
  }

  return result;
}

/**
 * Strictly enriches Admin-managed publishers from Firebase with real-time book counts.
 * Never falls back to DEFAULT_PUBLISHERS_LIST or resurrects deleted publishers from catalog products.
 */
export function buildEnrichedPublishersList(
  storedPublishers: Publisher[],
  products: Product[]
): EnrichedPublisher[] {
  const seenIds = new Set<string>();
  const result: EnrichedPublisher[] = [];

  for (const pub of storedPublishers) {
    if (!pub || !pub.id || seenIds.has(pub.id)) continue;
    const cleanName = (pub.name || '').trim();
    if (!cleanName) continue;
    seenIds.add(pub.id);

    const liveCount = countBooksForPublisher(pub, products);

    result.push({
      ...pub,
      booksCount: liveCount,
      liveBooksCount: liveCount,
      displayBooksCount: liveCount,
    });
  }

  return result;
}

/**
 * Returns ONLY explicitly managed authors from Firestore/Admin directory with live book counts.
 * Never falls back to default authors or synthesizes deleted/ghost writers from catalog products.
 */
export function buildManageableAuthorOptions(
  storedAuthors: Author[],
  products: Product[]
): EnrichedAuthor[] {
  const seenKeys = new Set<string>();
  const result: EnrichedAuthor[] = [];

  for (const author of storedAuthors) {
    const cleanName = (author.name || '').trim();
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const liveCount = countBooksForAuthor(author, products);
    result.push({
      ...author,
      name: cleanName,
      booksCount: liveCount,
      liveBooksCount: liveCount,
      displayBooksCount: liveCount,
    });
  }

  return result;
}

/**
 * Returns ONLY explicitly managed publishers from Firestore/Admin directory with live book counts.
 * Never falls back to DEFAULT_PUBLISHERS_LIST or synthesizes deleted/ghost publishers from catalog products.
 */
export function buildManageablePublisherOptions(
  storedPublishers: Publisher[],
  products: Product[]
): EnrichedPublisher[] {
  const seenKeys = new Set<string>();
  const result: EnrichedPublisher[] = [];

  for (const pub of storedPublishers) {
    const cleanName = (pub.name || '').trim();
    const cleanBangla = (pub.banglaName || '').trim();
    const primaryKey = (cleanName || cleanBangla).toLowerCase();
    if (!primaryKey || seenKeys.has(primaryKey)) continue;
    seenKeys.add(primaryKey);
    if (cleanBangla) {
      seenKeys.add(cleanBangla.toLowerCase());
    }

    const liveCount = countBooksForPublisher(pub, products);
    result.push({
      ...pub,
      name: cleanName || cleanBangla,
      booksCount: liveCount,
      liveBooksCount: liveCount,
      displayBooksCount: liveCount,
    });
  }

  return result;
}

export interface PublishersPrimaryState {
  received: boolean;
  fromServer: boolean;
  items: Publisher[];
}

export interface PublishersBackupDocState {
  received: boolean;
  fromServer: boolean;
  exists: boolean;
  initialized: boolean;
  items: Publisher[];
}

function dedupePublishers(list: Publisher[]): Publisher[] {
  const seen = new Set<string>();
  const out: Publisher[] = [];
  for (const item of list) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

/**
 * Reconciles primary `publishers` collection snapshot with `settings/publishers_directory` doc.
 * Once `settings/publishers_directory` has `initialized: true`, its `items` list (including `[]` when
 * the last publisher is deleted) is authoritative so deleted publishers never resurrect from stale docs.
 */
export function resolveAuthoritativePublishersList(
  primary: PublishersPrimaryState,
  backup: PublishersBackupDocState
): { items: Publisher[]; markInitialized: boolean } | null {
  if (backup.received && backup.exists && backup.initialized) {
    return {
      items: dedupePublishers(backup.items),
      markInitialized: true,
    };
  }

  if (primary.received) {
    if (primary.items.length > 0) {
      return {
        items: dedupePublishers(primary.items),
        markInitialized: primary.fromServer,
      };
    }
    if (backup.received && backup.exists && backup.items.length > 0) {
      return {
        items: dedupePublishers(backup.items),
        markInitialized: primary.fromServer || backup.fromServer,
      };
    }
    if (primary.fromServer) {
      return {
        items: [],
        markInitialized: true,
      };
    }
  }

  if (backup.received && backup.exists && (backup.items.length > 0 || backup.fromServer)) {
    return {
      items: dedupePublishers(backup.items),
      markInitialized: backup.fromServer,
    };
  }

  return null;
}

/**
 * Reconciles incoming Firestore publisher snapshots against in-flight Admin deletions and additions
 * so a deleted publisher never bounces back from a stale cache/listener snapshot and newly added
 * publishers stay immediately visible in real time.
 */
export function reconcileIncomingPublishers(params: {
  incoming: Publisher[];
  deletedIds?: ReadonlySet<string> | null;
  pendingUpserts?: ReadonlyMap<string, Publisher> | null;
}): Publisher[] {
  const { incoming, deletedIds, pendingUpserts } = params;
  const filtered = dedupePublishers(incoming).filter(p => !deletedIds?.has(p.id));
  if (!pendingUpserts || pendingUpserts.size === 0) {
    return filtered;
  }

  const byId = new Map<string, Publisher>();
  for (const pub of filtered) {
    byId.set(pub.id, pub);
  }
  for (const [id, pending] of pendingUpserts.entries()) {
    if (!deletedIds?.has(id)) {
      byId.set(id, pending);
    }
  }
  return Array.from(byId.values());
}



export interface ResolvedBookBylineParts {
  authorName: string | null;
  publisherName: string | null;
  publisherDisplayName: string | null;
  hasAny: boolean;
}

/**
 * Resolves optional book byline fields strictly from explicitly saved product data.
 * Never fabricates a fallback Writer or Publisher when omitted by the admin.
 */
export function resolveBookBylineParts(
  product: Partial<Product> | null | undefined,
  showAuthorInfo: boolean,
  resolvedPublisher: EnrichedPublisher | null
): ResolvedBookBylineParts {
  const rawAuthor = (product?.author || '').trim();
  const authorName = showAuthorInfo && rawAuthor ? rawAuthor : null;

  const rawPubName = resolvedPublisher?.name?.trim() || '';
  const rawPubBangla = resolvedPublisher?.banglaName?.trim() || '';
  const publisherName = rawPubName || null;
  const publisherDisplayName = publisherName
    ? rawPubBangla && rawPubBangla !== publisherName
      ? `${publisherName} (${rawPubBangla})`
      : publisherName
    : null;

  return {
    authorName,
    publisherName,
    publisherDisplayName,
    hasAny: Boolean(authorName || publisherDisplayName),
  };
}

/**
 * Resolves the enriched Publisher profile for a single product on the Product Detail page.
 * Returns `null` when `product.publisher` is empty or omitted — never auto-selects or infers
 * a default publisher.
 */
export function resolveProductPublisherInfo(
  product: Partial<Product> | null | undefined,
  storedPublishers: Publisher[],
  allProducts: Product[]
): EnrichedPublisher | null {
  const rawPubName = (product?.publisher || '').trim();
  if (!rawPubName) {
    return null;
  }

  const enrichedList = buildEnrichedPublishersList(storedPublishers, allProducts);
  const key = rawPubName.toLowerCase();
  const matched = enrichedList.find(
    p =>
      p.name.trim().toLowerCase() === key ||
      (p.banglaName || '').trim().toLowerCase() === key ||
      p.name.trim().toLowerCase().includes(key) ||
      key.includes(p.name.trim().toLowerCase())
  );
  if (matched) {
    return matched;
  }

  const liveCount = countBooksForPublisher({ name: rawPubName }, allProducts);
  return {
    id: `pub-custom-${key.replace(/[^a-z0-9]+/g, '-')}`,
    name: rawPubName,
    banglaName: rawPubName,
    description: `${rawPubName} থেকে প্রকাশিত ১০০% অরিজিনাল মুদ্রিত বইসমূহ।`,
    logoUrl: product?.images?.[0] || '',
    booksCount: liveCount || 1,
    liveBooksCount: liveCount || 1,
    displayBooksCount: liveCount || 1,
    isFeatured: true,
  };
}

export interface ResolvedProductDeliveryTiming {
  title: string;
  estimateBadge: string;
  insideDhaka: string;
  outsideDhaka: string;
  note: string;
  timerHours: number;
}

export const DEFAULT_DELIVERY_TIMING_TITLE = 'Delivery Deadline';
export const LEGACY_DEFAULT_WEIGHT_NOTE =
  'Weight-based extra charge: ৳20 added per extra kg/item when weight increases.';

const LEGACY_BENGALI_DELIVERY_DEFAULTS: Record<string, string> = {
  'ডেলিভারি টাইমিং (Delivery Timing)': 'Delivery Deadline',
  'ডেলিভারি টাইমিং': 'Delivery Deadline',
  'Delivery Timing': 'Delivery Deadline',
  '২-৩ কার্যদিবস (2-3 Days)': '2-3 Business Days',
  '২-৩ কার্যদিবস': '2-3 Business Days',
  '১-২ কার্যদিবস (1-2 Days)': '1-2 Business Days',
  '১-২ কার্যদিবস': '1-2 Business Days',
  '২৪ ঘণ্টায় এক্সপ্রেস ডেলিভারি': '24h Express Delivery',
  '৩-৫ কার্যদিবস (Pre-Order)': '3-5 Days (Pre-Order)',
  '৩-৫ কার্যদিবস': '3-5 Business Days',
  '২৪-৪৮ ঘণ্টা (১-২ দিন)': '24-48 Hours (1-2 Days)',
  '২৪-৪৮ ঘণ্টা': '24-48 Hours',
  '১২-২৪ ঘণ্টা': '12-24 Hours',
  '২৪ ঘণ্টা (১ দিন)': '24 Hours (1 Day)',
  '১-২ দিন': '1-2 Days',
  '২-৩ দিন': '2-3 Days',
  '২-৩ কার্যদিবস (সারাদেশে)': '2-3 Business Days (Nationwide)',
  'আজকে অর্ডার করলে দ্রুততম সময়ে বাবল-র‍্যাপ প্যাকেজিংসহ কুরিয়ারে পাঠানো হবে।':
    'Order today for fast dispatch with protective bubble-wrap packaging.',
};

function normalizeDeliveryCopy(value: string | undefined, fallback: string): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return fallback;
  if (LEGACY_BENGALI_DELIVERY_DEFAULTS[trimmed]) {
    return LEGACY_BENGALI_DELIVERY_DEFAULTS[trimmed];
  }
  return trimmed;
}

/**
 * Resolves customizable per-book delivery deadline details with crisp English defaults
 * so every book displays Delivery Deadline (and legacy 'Delivery Timing' titles auto-upgrade).
 */
export function resolveProductDeliveryTiming(product: Partial<Product>): ResolvedProductDeliveryTiming {
  const estimateBadge = normalizeDeliveryCopy(product.deliveryEstimate, '2-3 Business Days');
  const title = normalizeDeliveryCopy(product.deliveryTimingTitle, DEFAULT_DELIVERY_TIMING_TITLE);
  const insideDhaka = normalizeDeliveryCopy(product.insideDhakaDelivery, '24-48 Hours (1-2 Days)');
  const outsideFallback = (product.deliveryEstimate || '').trim()
    ? estimateBadge
    : '2-3 Business Days (Nationwide)';
  const outsideDhaka = normalizeDeliveryCopy(product.outsideDhakaDelivery, outsideFallback);
  const note = normalizeDeliveryCopy(
    product.deliveryTimingNote,
    'Order today for fast dispatch with protective bubble-wrap packaging.'
  );
  const rawHours = Number(product.deliveryTimerHours);
  const timerHours = Number.isFinite(rawHours) && rawHours > 0 ? rawHours : 48;

  return {
    title,
    estimateBadge,
    insideDhaka,
    outsideDhaka,
    note,
    timerHours,
  };
}

export interface GlobalDeliveryFeeSettings {
  insideDhakaCharge?: number;
  subAreaCharge?: number;
  outsideDhakaCharge?: number;
  sundarbanDeliveryCharge?: number;
  extraWeightChargePerKg?: number;
}

export interface ResolvedProductDeliveryFees {
  insideDhakaFee: number;
  subAreaFee: number;
  outsideDhakaFee: number;
  sundarbanDeliveryFee: number;
  extraWeightChargePerKg: number;
  isFreeDelivery: boolean;
  isCustomRate: boolean;
}

export function isLegacyDefaultWeightNote(note?: string): boolean {
  const trimmed = (note || '').trim();
  return !trimmed || trimmed === LEGACY_DEFAULT_WEIGHT_NOTE;
}

/**
 * Returns true when a product inherits global delivery charges from StoreSettings.
 * Free-delivery products and explicit custom-rate products retain their per-product setting.
 */
export function shouldSyncProductWithGlobalDeliveryRates(product?: Partial<Product> | null): boolean {
  if (!product) return true;
  if (product.isFreeDelivery === true || product.deliveryChargeType === 'free') {
    return false;
  }
  if (product.deliveryChargeType === 'custom') {
    return false;
  }
  return true;
}

/**
 * Resolves the effective zone delivery charges for a product.
 * Standard/default products ALWAYS follow global StoreSettings so updating global rates
 * in Admin Settings -> Payment & Shipping immediately updates all products across the store.
 */
export function resolveProductDeliveryFees(
  product: Partial<Product> | null | undefined,
  settings: GlobalDeliveryFeeSettings
): ResolvedProductDeliveryFees {
  const globalInside = settings.insideDhakaCharge ?? 60;
  const globalSubArea = settings.subAreaCharge ?? 90;
  const globalOutside = settings.outsideDhakaCharge ?? 120;
  const globalHub = settings.sundarbanDeliveryCharge ?? 120;
  const globalExtraWeight = settings.extraWeightChargePerKg ?? 20;

  if (product?.isFreeDelivery === true || product?.deliveryChargeType === 'free') {
    return {
      insideDhakaFee: 0,
      subAreaFee: 0,
      outsideDhakaFee: 0,
      sundarbanDeliveryFee: 0,
      extraWeightChargePerKg: 0,
      isFreeDelivery: true,
      isCustomRate: false,
    };
  }

  if (product?.deliveryChargeType === 'custom') {
    const flatCustom =
      typeof product.customDeliveryFee === 'number' && product.customDeliveryFee > 0
        ? product.customDeliveryFee
        : undefined;
    return {
      insideDhakaFee: product.insideDhakaFee ?? product.homeDeliveryFee ?? flatCustom ?? globalInside,
      subAreaFee: product.subAreaFee ?? flatCustom ?? globalSubArea,
      outsideDhakaFee: product.outsideDhakaFee ?? flatCustom ?? globalOutside,
      sundarbanDeliveryFee: product.sundarbanDeliveryFee ?? flatCustom ?? globalHub,
      extraWeightChargePerKg: globalExtraWeight,
      isFreeDelivery: false,
      isCustomRate: true,
    };
  }

  return {
    insideDhakaFee: globalInside,
    subAreaFee: globalSubArea,
    outsideDhakaFee: globalOutside,
    sundarbanDeliveryFee: globalHub,
    extraWeightChargePerKg: globalExtraWeight,
    isFreeDelivery: false,
    isCustomRate: false,
  };
}

/**
 * Parses multi-line "Label: Value" text from Admin Panel into structured customBookDetails array.
 */
export function parseCustomBookDetails(input: string): { label: string; value: string }[] {
  if (!input || !input.trim()) return [];
  return input
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) return null;
      const label = line.slice(0, colonIdx).trim();
      const value = line.slice(colonIdx + 1).trim();
      if (!label || !value) return null;
      return { label, value };
    })
    .filter((item): item is { label: string; value: string } => item !== null);
}

export function serializeCustomBookDetails(details?: { label: string; value: string }[]): string {
  if (!details || !Array.isArray(details) || details.length === 0) return '';
  return details
    .filter(d => d && d.label && d.value)
    .map(d => `${d.label}: ${d.value}`)
    .join('\n');
}

export interface UploadBookCountPreview {
  name: string;
  currentCount: number;
  otherCount: number;
  projectedCount: number;
  isNewEntity: boolean;
}

/**
 * Computes real-time existing and post-upload book counts when selecting a Writer or Publisher
 * in the Admin Book Upload / Edit modal so counts update automatically (0 -> 1, 1 -> 2, 9 -> 10).
 */
export function resolveAuthorOrPublisherCountPreview(params: {
  kind: 'author' | 'publisher';
  name: string;
  products: Product[];
  authors?: Author[];
  publishers?: Publisher[];
  editingProductId?: string | null;
  productType?: 'book' | 'stationery';
}): UploadBookCountPreview {
  const trimmedName = (params.name || '').trim();
  if (!trimmedName) {
    return { name: '', currentCount: 0, otherCount: 0, projectedCount: 0, isNewEntity: false };
  }

  const key = trimmedName.toLowerCase();
  const isBook = (params.productType || 'book') === 'book';

  if (params.kind === 'author') {
    const matched = (params.authors || []).find(a => (a.name || '').trim().toLowerCase() === key);
    const target = matched ? { name: matched.name } : { name: trimmedName };
    const currentCount = countBooksForAuthor(target, params.products);
    const otherCount = params.editingProductId
      ? countBooksForAuthor(target, params.products, params.editingProductId)
      : currentCount;
    const projectedCount = isBook ? otherCount + 1 : otherCount;

    return {
      name: matched?.name || trimmedName,
      currentCount,
      otherCount,
      projectedCount,
      isNewEntity: !matched && currentCount === 0,
    };
  }

  const matchedPub = (params.publishers || []).find(
    p =>
      (p.name || '').trim().toLowerCase() === key ||
      (p.banglaName || '').trim().toLowerCase() === key
  );
  const pubTarget = matchedPub
    ? { name: matchedPub.name, banglaName: matchedPub.banglaName }
    : { name: trimmedName };
  const currentCount = countBooksForPublisher(pubTarget, params.products);
  const otherCount = params.editingProductId
    ? countBooksForPublisher(pubTarget, params.products, params.editingProductId)
    : currentCount;
  const projectedCount = isBook ? otherCount + 1 : otherCount;

  return {
    name: matchedPub?.name || trimmedName,
    currentCount,
    otherCount,
    projectedCount,
    isNewEntity: !matchedPub && currentCount === 0,
  };
}

export interface SyncedAuthorsAndPublishersResult {
  nextAuthors: Author[];
  updatedAuthors: Author[];
  createdAuthors: Author[];
  nextPublishers: Publisher[];
  updatedPublishers: Publisher[];
  createdPublishers: Publisher[];
  publishersChanged: boolean;
}

/**
 * Pure state-sync builder that recalculates exact book counts for all stored Authors & Publishers
 * against `nextProducts`, and auto-registers missing Writer/Publisher profiles when a book is uploaded.
 */
export function buildSyncedAuthorsAndPublishers(params: {
  nextProducts: Product[];
  currentAuthors: Author[];
  currentPublishers: Publisher[];
  targetAuthorName?: string;
  targetPublisherName?: string;
  now?: number;
}): SyncedAuthorsAndPublishersResult {
  const {
    nextProducts,
    currentAuthors,
    currentPublishers,
    targetAuthorName,
    targetPublisherName,
    now = Date.now(),
  } = params;

  const updatedAuthors: Author[] = [];
  const createdAuthors: Author[] = [];
  const nextAuthors: Author[] = currentAuthors.map(author => {
    const exactCount = countBooksForAuthor(author, nextProducts);
    if (author.booksCount !== exactCount) {
      const updated = { ...author, booksCount: exactCount };
      updatedAuthors.push(updated);
      return updated;
    }
    return author;
  });

  const cleanAuthorTarget = (targetAuthorName || '').trim();
  if (cleanAuthorTarget && cleanAuthorTarget.toLowerCase() !== 'stationery brand') {
    const targetKey = cleanAuthorTarget.toLowerCase();
    const exists = nextAuthors.some(a => (a.name || '').trim().toLowerCase() === targetKey);
    if (!exists) {
      const slug = targetKey.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || now.toString(36);
      const count = countBooksForAuthor({ name: cleanAuthorTarget }, nextProducts);
      if (count > 0) {
        const created: Author = {
          id: `author-${slug}-${now.toString(36)}`,
          name: cleanAuthorTarget,
          bio: `${cleanAuthorTarget} — Featured author at MR. BOOKS.`,
          photoUrl: '',
          booksCount: count,
        };
        createdAuthors.push(created);
        nextAuthors.push(created);
      }
    }
  }

  const updatedPublishers: Publisher[] = [];
  const createdPublishers: Publisher[] = [];
  const nextPublishers: Publisher[] = currentPublishers.map(pub => {
    const exactCount = countBooksForPublisher(pub, nextProducts);
    if (pub.booksCount !== exactCount) {
      const updated = { ...pub, booksCount: exactCount };
      updatedPublishers.push(updated);
      return updated;
    }
    return pub;
  });

  const cleanPubTarget = (targetPublisherName || '').trim();
  if (cleanPubTarget && cleanPubTarget.toLowerCase() !== 'mr. books publications') {
    const targetKey = cleanPubTarget.toLowerCase();
    const exists = nextPublishers.some(
      p =>
        (p.name || '').trim().toLowerCase() === targetKey ||
        (p.banglaName || '').trim().toLowerCase() === targetKey
    );
    if (!exists) {
      const slug = targetKey.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || now.toString(36);
      const count = countBooksForPublisher({ name: cleanPubTarget }, nextProducts);
      if (count > 0) {
        const defaultMatch = DEFAULT_PUBLISHERS_LIST.find(
          d =>
            d.name.trim().toLowerCase() === targetKey ||
            (d.banglaName || '').trim().toLowerCase() === targetKey
        );
        const created: Publisher = defaultMatch
          ? {
              ...defaultMatch,
              booksCount: count,
              isFeatured: true,
            }
          : {
              id: `pub-${slug}-${now.toString(36)}`,
              name: cleanPubTarget,
              banglaName: cleanPubTarget,
              description: '',
              logoUrl: '',
              booksCount: count,
              establishedYear: '',
              isFeatured: true,
            };
        createdPublishers.push(created);
        nextPublishers.push(created);
      }
    }
  }

  return {
    nextAuthors,
    updatedAuthors,
    createdAuthors,
    nextPublishers,
    updatedPublishers,
    createdPublishers,
    publishersChanged: updatedPublishers.length > 0 || createdPublishers.length > 0,
  };
}
