import type { Product } from '../types';

export type ProductSlugLike = Pick<Product, 'id' | 'slug' | 'alternateSlugs'>;

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Normalizes a product title or manual handle into a clean ASCII URL slug
 * matching the store's existing `store/product/<slug>` convention.
 */
export function sanitizeProductSlug(raw: string): string {
  const decoded = safeDecodeURIComponent(String(raw ?? '')).trim();
  if (!decoded) return '';
  return decoded
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-+|-+$)/g, '');
}

/**
 * Parses one or more comma/newline-separated alternate slug or title entries.
 */
export function parseAlternateSlugInputs(raw: string): { valid: string[]; rejected: string[] } {
  const parts = String(raw ?? '')
    .split(/[\n,]+/)
    .map(part => part.trim())
    .filter(Boolean);

  const valid: string[] = [];
  const rejected: string[] = [];

  for (const part of parts) {
    const cleaned = sanitizeProductSlug(part);
    if (cleaned) {
      valid.push(cleaned);
    } else {
      rejected.push(part);
    }
  }

  return { valid, rejected };
}

/**
 * Cleans, deduplicates, and strips entries matching the product's main slug.
 */
export function normalizeAlternateSlugs(
  list: readonly string[] | undefined | null,
  mainSlug: string
): string[] {
  if (!Array.isArray(list) || list.length === 0) return [];
  const normalizedMain = sanitizeProductSlug(mainSlug);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of list) {
    const cleaned = sanitizeProductSlug(item);
    if (!cleaned || cleaned === normalizedMain || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
  }

  return result;
}

/**
 * Resolves a product by document ID, main slug, or optional alternate slug.
 * Primary ID and main slug matches always take precedence over alternate slugs.
 */
export function findProductByIdentifier<T extends ProductSlugLike>(
  products: readonly T[],
  identifier: string | null | undefined
): T | undefined {
  const raw = String(identifier ?? '').trim();
  if (!raw) return undefined;
  const decoded = safeDecodeURIComponent(raw).trim();
  const normalized = sanitizeProductSlug(decoded);

  const primaryMatch = products.find(
    p =>
      p.id === raw ||
      p.id === decoded ||
      p.slug === raw ||
      p.slug === decoded ||
      (normalized !== '' && sanitizeProductSlug(p.slug) === normalized)
  );
  if (primaryMatch) return primaryMatch;

  if (!normalized) return undefined;

  return products.find(p => {
    const alts = normalizeAlternateSlugs(p.alternateSlugs, p.slug);
    return alts.includes(normalized);
  });
}

/**
 * Returns true when the incoming route identifier resolved via an alternate slug
 * rather than the product's primary ID or main slug.
 */
export function isMatchedViaAlternateSlug(
  product: ProductSlugLike | undefined | null,
  identifier: string | null | undefined
): boolean {
  if (!product || !identifier) return false;
  const raw = String(identifier).trim();
  const decoded = safeDecodeURIComponent(raw).trim();
  const normalized = sanitizeProductSlug(decoded);
  if (!normalized) return false;

  if (
    product.id === raw ||
    product.id === decoded ||
    product.slug === raw ||
    product.slug === decoded ||
    sanitizeProductSlug(product.slug) === normalized
  ) {
    return false;
  }

  return normalizeAlternateSlugs(product.alternateSlugs, product.slug).includes(normalized);
}

/**
 * Checks whether another product already uses the given slug as its main slug
 * or alternate slug.
 */
export function findSlugConflictProduct<T extends ProductSlugLike>(
  products: readonly T[],
  candidateSlug: string,
  excludeProductId?: string | null
): { product: T; matchType: 'main' | 'alternate' } | undefined {
  const normalized = sanitizeProductSlug(candidateSlug);
  if (!normalized) return undefined;

  for (const p of products) {
    if (excludeProductId && p.id === excludeProductId) continue;
    if (sanitizeProductSlug(p.slug) === normalized) {
      return { product: p, matchType: 'main' };
    }
    const alts = normalizeAlternateSlugs(p.alternateSlugs, p.slug);
    if (alts.includes(normalized)) {
      return { product: p, matchType: 'alternate' };
    }
  }

  return undefined;
}
