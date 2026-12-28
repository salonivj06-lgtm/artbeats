export const artworkDiscount = 10;

export function listPrice(salePrice) {
  const saleCents = Math.round(salePrice * 100);
  return Math.round(saleCents * 100 / (100 - artworkDiscount)) / 100;
}
