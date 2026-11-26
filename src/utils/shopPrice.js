export function formatPrice(product, language, text) {
  return product.grossCents == null
    ? text.priceOnRequest
    : new Intl.NumberFormat(language, { style: "currency", currency: product.currency }).format(product.grossCents / 100);
}
