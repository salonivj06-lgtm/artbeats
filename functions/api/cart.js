import catalog from "../../content/artworks.json";
import studio from "../../content/studio.json";
import { quoteCart } from "../../src/cart.mjs";

export function onRequestPost({ request }) {
  return quoteCart(request, studio, catalog);
}
