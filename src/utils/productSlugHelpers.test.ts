import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeProductSlug,
  parseAlternateSlugInputs,
  normalizeAlternateSlugs,
  findProductByIdentifier,
  isMatchedViaAlternateSlug,
  findSlugConflictProduct,
} from './productSlugHelpers.ts';

const sampleProducts = [
  {
    id: 'prod-1',
    slug: 'throne-of-power',
    alternateSlugs: ['Throne of Power Vol 1', 'power-book-bd', 'throne-of-power'],
  },
  {
    id: 'prod-2',
    slug: 'atomic-habits',
    alternateSlugs: ['atomic-habit-bangladesh'],
  },
];

test('sanitizeProductSlug normalizes spaces, punctuation, and URL encoding', () => {
  assert.equal(sanitizeProductSlug('  Throne of Power: Part 1! '), 'throne-of-power-part-1');
  assert.equal(sanitizeProductSlug('power%20book%20bd'), 'power-book-bd');
  assert.equal(sanitizeProductSlug('---hello--world---'), 'hello-world');
  assert.equal(sanitizeProductSlug('বাংলা বই'), '');
});

test('parseAlternateSlugInputs splits comma/newline entries and flags invalid ones', () => {
  const result = parseAlternateSlugInputs('Book Alias One, book-alias-two\nবাংলা, Book Alias Three!');
  assert.deepEqual(result.valid, ['book-alias-one', 'book-alias-two', 'book-alias-three']);
  assert.deepEqual(result.rejected, ['বাংলা']);
});

test('normalizeAlternateSlugs dedupes, sanitizes, and excludes main slug', () => {
  const normalized = normalizeAlternateSlugs(
    ['Throne of Power', 'Power Book BD', 'power-book-bd', '', 'Vol 2 Edition'],
    'throne-of-power'
  );
  assert.deepEqual(normalized, ['power-book-bd', 'vol-2-edition']);
});

test('findProductByIdentifier matches id, main slug, and alternate slugs with primary precedence', () => {
  assert.equal(findProductByIdentifier(sampleProducts, 'prod-1')?.id, 'prod-1');
  assert.equal(findProductByIdentifier(sampleProducts, 'throne-of-power')?.id, 'prod-1');
  assert.equal(findProductByIdentifier(sampleProducts, 'power-book-bd')?.id, 'prod-1');
  assert.equal(findProductByIdentifier(sampleProducts, 'throne-of-power-vol-1')?.id, 'prod-1');
  assert.equal(findProductByIdentifier(sampleProducts, 'atomic-habit-bangladesh')?.id, 'prod-2');
  assert.equal(findProductByIdentifier(sampleProducts, 'does-not-exist'), undefined);

  const overlapping = [
    { id: 'p-alt', slug: 'other-book', alternateSlugs: ['atomic-habits'] },
    { id: 'p-main', slug: 'atomic-habits', alternateSlugs: [] },
  ];
  assert.equal(findProductByIdentifier(overlapping, 'atomic-habits')?.id, 'p-main');
});

test('isMatchedViaAlternateSlug returns true only for alternate slug lookups', () => {
  const p = sampleProducts[0];
  assert.equal(isMatchedViaAlternateSlug(p, 'prod-1'), false);
  assert.equal(isMatchedViaAlternateSlug(p, 'throne-of-power'), false);
  assert.equal(isMatchedViaAlternateSlug(p, 'power-book-bd'), true);
  assert.equal(isMatchedViaAlternateSlug(p, 'throne-of-power-vol-1'), true);
  assert.equal(isMatchedViaAlternateSlug(p, 'unknown-slug'), false);
});

test('findSlugConflictProduct detects main and alternate slug collisions excluding current product', () => {
  assert.deepEqual(
    findSlugConflictProduct(sampleProducts, 'atomic-habits', 'prod-1'),
    { product: sampleProducts[1], matchType: 'main' }
  );
  assert.deepEqual(
    findSlugConflictProduct(sampleProducts, 'atomic-habit-bangladesh', 'prod-1'),
    { product: sampleProducts[1], matchType: 'alternate' }
  );
  assert.equal(findSlugConflictProduct(sampleProducts, 'power-book-bd', 'prod-1'), undefined);
  assert.equal(findSlugConflictProduct(sampleProducts, 'throne-of-power', 'prod-1'), undefined);
});
