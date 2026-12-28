import catalog from "../../content/artworks.json";
import studio from "../../content/studio.json";
import { quoteCart } from "../../src/cart.mjs";
import { readAccount } from "../../src/account.mjs";

export function onRequestPost({ request, env }) {
  return quoteCart(request, studio, catalog, env.CART_COUPONS, () => readAccount(request, env));
}
