import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FOOTER_CATEGORIES_LIMIT,
  DEFAULT_FOOTER_SEE_MORE_LABEL,
  clampFooterCategoriesLimit,
  resolveFooterCategoriesView,
  buildEnrichedCategoriesList,
} from './footerCategoryHelpers';
import { Category, Product } from '../types';

const makeCategory = (index: number, overrides: Partial<Category> = {}): Category => ({
  id: `cat-${index}`,
  name: `Category ${index}`,
  slug: `category-${index}`,
  type: index % 4 === 0 ? 'stationery' : 'book',
  displayOrder: index,
  ...overrides,
});

const makeProduct = (id: string, overrides: Partial<Product> = {}): Product => ({
  id,
  title: `Product ${id}`,
  slug: `product-${id}`,
  category: 'Category 1',
  price: 250,
  stock: 10,
  sku: `SKU-${id}`,
  images: ['https://example.com/img.jpg'],
  variants: [{ id: 'v1', name: 'Standard', price: 250, stock: 10, sku: `SKU-${id}` }],
  type: 'book',
  isActive: true,
  rating: 4.8,
  reviewCount: 2,
  createdAt: 1000,
  description: 'Test product',
  ...overrides,
});

test('clampFooterCategoriesLimit defaults to 7 and clamps bounds cleanly', () => {
  assert.equal(clampFooterCategoriesLimit(undefined), DEFAULT_FOOTER_CATEGORIES_LIMIT);
  assert.equal(clampFooterCategoriesLimit(0), DEFAULT_FOOTER_CATEGORIES_LIMIT);
  assert.equal(clampFooterCategoriesLimit(-5), DEFAULT_FOOTER_CATEGORIES_LIMIT);
  assert.equal(clampFooterCategoriesLimit(8), 8);
  assert.equal(clampFooterCategoriesLimit(7.9), 7);
  assert.equal(clampFooterCategoriesLimit(50), 20);
});

test('resolveFooterCategoriesView slices to 7 by default, sorts by displayOrder, and enables See More Category when more exist', () => {
  const categories = [
    makeCategory(10, { name: 'Tenth', displayOrder: 10 }),
    makeCategory(2, { name: 'Second', displayOrder: 2 }),
    makeCategory(1, { name: 'First', displayOrder: 1 }),
    makeCategory(3, { name: 'Third', displayOrder: 3 }),
    makeCategory(4, { name: 'Fourth Stationery', type: 'stationery', displayOrder: 4 }),
    makeCategory(5, { name: 'Fifth', displayOrder: 5 }),
    makeCategory(6, { name: 'Sixth', displayOrder: 6 }),
    makeCategory(7, { name: 'Seventh', displayOrder: 7 }),
    makeCategory(8, { name: 'Eighth', displayOrder: 8 }),
    makeCategory(9, { name: 'Ninth', displayOrder: 9 }),
  ];

  const view = resolveFooterCategoriesView({ categories });

  assert.equal(view.appliedLimit, 7);
  assert.equal(view.totalCount, 10);
  assert.equal(view.visibleItems.length, 7);
  assert.equal(view.hasMore, true);
  assert.equal(view.remainingCount, 3);
  assert.equal(view.seeMoreLabel, DEFAULT_FOOTER_SEE_MORE_LABEL);
  assert.equal(view.visibleItems[0].label, 'First');
  assert.equal(view.visibleItems[1].label, 'Second');
  assert.equal(view.visibleItems[3].page, 'stationery');
  assert.equal(view.visibleItems[6].label, 'Seventh');
});

test('resolveFooterCategoriesView supports custom limit of 8 and custom label', () => {
  const categories = Array.from({ length: 10 }, (_, idx) => makeCategory(idx + 1));
  const view = resolveFooterCategoriesView({
    categories,
    limit: 8,
    seeMoreLabel: 'Explore All Categories',
  });

  assert.equal(view.visibleItems.length, 8);
  assert.equal(view.hasMore, true);
  assert.equal(view.remainingCount, 2);
  assert.equal(view.seeMoreLabel, 'Explore All Categories');
});

test('resolveFooterCategoriesView hides See More when total categories <= limit and returns empty when none exist', () => {
  const fiveCategories = Array.from({ length: 5 }, (_, idx) => makeCategory(idx + 1));
  const view5 = resolveFooterCategoriesView({ categories: fiveCategories });
  assert.equal(view5.visibleItems.length, 5);
  assert.equal(view5.hasMore, false);
  assert.equal(view5.remainingCount, 0);

  const emptyView = resolveFooterCategoriesView({ categories: [], footerCategoryLinks: [] });
  assert.equal(emptyView.visibleItems.length, 0);
  assert.equal(emptyView.hasMore, false);
  assert.equal(emptyView.totalCount, 0);
});

test('buildEnrichedCategoriesList computes live active product counts per category and type', () => {
  const categories = [
    makeCategory(2, { name: 'Islamic Books', type: 'book', displayOrder: 2 }),
    makeCategory(1, { name: 'Fiction', type: 'book', displayOrder: 1 }),
    makeCategory(3, { name: 'Notebooks', type: 'stationery', displayOrder: 3 }),
  ];

  const products = [
    makeProduct('p1', { category: 'Fiction', type: 'book', isActive: true }),
    makeProduct('p2', { category: 'Fiction', categories: ['Fiction', 'Islamic Books'], type: 'book', isActive: true }),
    makeProduct('p3', { category: 'Fiction', type: 'book', isActive: false }),
    makeProduct('p4', { category: 'Notebooks', type: 'stationery', isActive: true }),
  ];

  const enriched = buildEnrichedCategoriesList(categories, products);
  assert.deepEqual(
    enriched.map(c => ({ name: c.name, count: c.productCount, page: c.targetPage })),
    [
      { name: 'Fiction', count: 2, page: 'books' },
      { name: 'Islamic Books', count: 1, page: 'books' },
      { name: 'Notebooks', count: 1, page: 'stationery' },
    ]
  );
});
