import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveLowestVariantPricing } from './productPriceHelpers';
import { Product } from '../types';

const makeProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'p-1',
  type: 'book',
  title: 'Test Book',
  slug: 'test-book',
  description: 'Description',
  category: 'Fiction',
  images: ['https://example.com/cover.jpg'],
  price: 500,
  previousPrice: 600,
  stock: 50,
  sku: 'SKU-1',
  variants: [],
  rating: 4.9,
  reviewCount: 12,
  createdAt: 1700000000000,
  ...overrides,
});

test('resolveLowestVariantPricing selects lowest priced in-stock variant even when base price or first variant is higher', () => {
  const prod = makeProduct({
    price: 650,
    previousPrice: 750,
    variants: [
      { id: 'v1', name: 'Hardcover', price: 650, previousPrice: 750, stock: 30, sku: 'S-HC' },
      { id: 'v2', name: 'Paperback', price: 380, previousPrice: 450, stock: 25, sku: 'S-PB' },
      { id: 'v3', name: 'Newsprint', price: 270, previousPrice: 320, stock: 15, sku: 'S-NP' },
    ],
  });

  const resolved = resolveLowestVariantPricing(prod);
  assert.equal(resolved.price, 270);
  assert.equal(resolved.previousPrice, 320);
  assert.equal(resolved.discountPercent, 16);
  assert.equal(resolved.lowestVariant?.id, 'v3');
});

test('resolveLowestVariantPricing skips out-of-stock cheaper variants when in-stock variants exist', () => {
  const prod = makeProduct({
    price: 450,
    variants: [
      { id: 'v1', name: 'Newsprint', price: 200, previousPrice: 250, stock: 0, sku: 'S-NP' },
      { id: 'v2', name: 'Paperback', price: 320, previousPrice: 400, stock: 10, sku: 'S-PB' },
      { id: 'v3', name: 'Hardcover', price: 450, previousPrice: 520, stock: 5, sku: 'S-HC' },
    ],
  });

  const resolved = resolveLowestVariantPricing(prod);
  assert.equal(resolved.price, 320);
  assert.equal(resolved.lowestVariant?.id, 'v2');
});

test('resolveLowestVariantPricing falls back to all priced variants if all are out of stock', () => {
  const prod = makeProduct({
    price: 450,
    variants: [
      { id: 'v1', name: 'Paperback', price: 260, previousPrice: 300, stock: 0, sku: 'S-PB' },
      { id: 'v2', name: 'Hardcover', price: 450, previousPrice: 500, stock: 0, sku: 'S-HC' },
    ],
  });

  const resolved = resolveLowestVariantPricing(prod);
  assert.equal(resolved.price, 260);
  assert.equal(resolved.lowestVariant?.id, 'v1');
});

test('resolveLowestVariantPricing falls back cleanly to product base price when no variants exist', () => {
  const prod = makeProduct({
    price: 350,
    previousPrice: 420,
    variants: [],
  });

  const resolved = resolveLowestVariantPricing(prod);
  assert.equal(resolved.price, 350);
  assert.equal(resolved.previousPrice, 420);
  assert.equal(resolved.discountPercent, 17);
  assert.equal(resolved.lowestVariant, null);
});
