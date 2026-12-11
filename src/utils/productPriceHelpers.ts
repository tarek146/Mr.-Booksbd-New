import { Product, ProductVariant } from '../types';

export interface LowestVariantPricingResult {
  price: number;
  previousPrice?: number;
  discountPercent: number;
  lowestVariant: ProductVariant | null;
}

/**
 * Resolves the lowest available variant price for storefront cards & quick checkout.
 * Prefers in-stock variants with valid positive prices, falling back to all positive-price
 * variants and finally to the product's base `price`.
 */
export function resolveLowestVariantPricing(
  product: Partial<Product> | null | undefined
): LowestVariantPricingResult {
  if (!product) {
    return {
      price: 0,
      previousPrice: undefined,
      discountPercent: 0,
      lowestVariant: null,
    };
  }

  const basePrice =
    typeof product.price === 'number' && Number.isFinite(product.price) && product.price >= 0
      ? product.price
      : Number(product.price) || 0;

  const basePrevPrice =
    typeof product.previousPrice === 'number' &&
    Number.isFinite(product.previousPrice) &&
    product.previousPrice > basePrice
      ? product.previousPrice
      : undefined;

  const rawVariants = Array.isArray(product.variants) ? product.variants : [];
  const pricedVariants = rawVariants.filter(
    v => v && typeof v.price === 'number' && Number.isFinite(v.price) && v.price > 0
  );

  if (pricedVariants.length === 0) {
    const discountPercent =
      basePrevPrice && basePrevPrice > basePrice && basePrice > 0
        ? Math.round(((basePrevPrice - basePrice) / basePrevPrice) * 100)
        : 0;
    return {
      price: basePrice,
      previousPrice: basePrevPrice,
      discountPercent,
      lowestVariant: rawVariants[0] ?? null,
    };
  }

  const inStockVariants = pricedVariants.filter(
    v => v.stock === undefined || Number(v.stock) > 0
  );
  const candidates = inStockVariants.length > 0 ? inStockVariants : pricedVariants;

  let lowestVariant = candidates[0];
  for (let i = 1; i < candidates.length; i += 1) {
    if (candidates[i].price < lowestVariant.price) {
      lowestVariant = candidates[i];
    }
  }

  const price = lowestVariant.price;
  let previousPrice: number | undefined;
  if (
    typeof lowestVariant.previousPrice === 'number' &&
    Number.isFinite(lowestVariant.previousPrice) &&
    lowestVariant.previousPrice > price
  ) {
    previousPrice = lowestVariant.previousPrice;
  } else if (
    rawVariants.length <= 1 &&
    basePrevPrice !== undefined &&
    basePrevPrice > price
  ) {
    previousPrice = basePrevPrice;
  }

  const discountPercent =
    previousPrice && previousPrice > price && price > 0
      ? Math.round(((previousPrice - price) / previousPrice) * 100)
      : 0;

  return {
    price,
    previousPrice,
    discountPercent,
    lowestVariant,
  };
}
