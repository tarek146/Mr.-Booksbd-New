import { Category, FooterCategoryLinkItem, Product } from '../types';
import { sortCategoriesBySerial } from './categoryHomeHelpers';
import { getActiveStoreProducts } from './homeCatalogHelpers';
import { productHasCategory } from './productCategoryHelpers';

export const DEFAULT_FOOTER_CATEGORIES_LIMIT = 7;
export const MIN_FOOTER_CATEGORIES_LIMIT = 1;
export const MAX_FOOTER_CATEGORIES_LIMIT = 20;
export const DEFAULT_FOOTER_SEE_MORE_LABEL = 'See More Category';

export interface FooterCategoryDisplayItem {
  id: string;
  label: string;
  category: string;
  page: 'books' | 'stationery' | string;
}

export interface FooterCategoriesViewModel {
  visibleItems: FooterCategoryDisplayItem[];
  totalCount: number;
  hasMore: boolean;
  remainingCount: number;
  appliedLimit: number;
  seeMoreLabel: string;
}

export interface EnrichedCategoryItem extends Category {
  productCount: number;
  targetPage: 'books' | 'stationery';
}

export function clampFooterCategoriesLimit(rawLimit?: number): number {
  if (typeof rawLimit !== 'number' || !Number.isFinite(rawLimit)) {
    return DEFAULT_FOOTER_CATEGORIES_LIMIT;
  }
  const rounded = Math.floor(rawLimit);
  if (rounded < MIN_FOOTER_CATEGORIES_LIMIT) {
    return DEFAULT_FOOTER_CATEGORIES_LIMIT;
  }
  return Math.min(rounded, MAX_FOOTER_CATEGORIES_LIMIT);
}

export function resolveFooterCategoriesView(params: {
  categories: Category[];
  footerCategoryLinks?: FooterCategoryLinkItem[];
  limit?: number;
  seeMoreLabel?: string;
}): FooterCategoriesViewModel {
  const appliedLimit = clampFooterCategoriesLimit(params.limit);
  const seeMoreLabel = (params.seeMoreLabel || '').trim() || DEFAULT_FOOTER_SEE_MORE_LABEL;

  const liveCategories = sortCategoriesBySerial(params.categories || []).filter(
    cat => Boolean(cat && typeof cat.name === 'string' && cat.name.trim().length > 0)
  );

  let allItems: FooterCategoryDisplayItem[];

  if (liveCategories.length > 0) {
    allItems = liveCategories.map(cat => ({
      id: cat.id,
      label: cat.name.trim(),
      category: cat.name.trim(),
      page: cat.type === 'stationery' ? 'stationery' : 'books',
    }));
  } else if (Array.isArray(params.footerCategoryLinks) && params.footerCategoryLinks.length > 0) {
    allItems = params.footerCategoryLinks
      .filter(link => link && link.isActive !== false && (link.label || '').trim().length > 0)
      .map(link => ({
        id: link.id,
        label: link.label.trim(),
        category: (link.category || link.label).trim(),
        page: link.page || 'books',
      }));
  } else {
    allItems = [];
  }

  const visibleItems = allItems.slice(0, appliedLimit);
  const totalCount = allItems.length;
  const remainingCount = Math.max(0, totalCount - visibleItems.length);

  return {
    visibleItems,
    totalCount,
    hasMore: remainingCount > 0,
    remainingCount,
    appliedLimit,
    seeMoreLabel,
  };
}

export function buildEnrichedCategoriesList(
  categories: Category[],
  products: Product[]
): EnrichedCategoryItem[] {
  const sorted = sortCategoriesBySerial(categories || []).filter(
    cat => Boolean(cat && typeof cat.name === 'string' && cat.name.trim().length > 0)
  );
  const activeProducts = getActiveStoreProducts(products || []);

  return sorted.map(cat => {
    const productCount = activeProducts.filter(
      p => p.type === cat.type && productHasCategory(p, cat.name)
    ).length;

    return {
      ...cat,
      productCount,
      targetPage: cat.type === 'stationery' ? 'stationery' : 'books',
    };
  });
}
