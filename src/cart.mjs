import { body, json, sameOrigin } from "./inbox.js";
import { slug, visibleCatalog } from "./site-content.mjs";

export const cartLimit = 8;
export const cartItemLimit = (size) => size ? 20 : 1;
export const sameCartItem = (a, b) => a.id === b.id && a.size === b.size;

export function validCartItem(item) {
  return typeof item?.id === "string" && slug.test(item.id) && item.id.length <= 90 &&
    typeof item.size === "string" && item.size.length <= 60 && Number.isInteger(item.quantity) &&
    item.quantity >= 1 && item.quantity <= cartItemLimit(item.size);
}

export function validCart(items) {
  return Array.isArray(items) && items.length <= cartLimit && items.every((item, index) =>
    validCartItem(item) && items.findIndex((other) => other && sameCartItem(item, other)) === index);
}

export async function quoteCart(request, studio, catalog) {
  if (!sameOrigin(request)) return json({ error: "Open your cart on the studio website." }, 403);
  const input = await body(request);
  if (!validCart(input?.items)) {
    return json({ error: "Check the items in your cart." }, 400);
  }
  try {
    const { settings, works } = visibleCatalog(studio, catalog);
    const items = input.items.map(({ id, size, quantity }) => {
      const artwork = works.find((item) => item.id === id);
      const edition = size ? artwork?.prints?.find((variant) => variant.size.trim() === size) : artwork;
      const available = Boolean(edition && (size || artwork.status === "available"));
      const url = size ? "/prints/#" + id : "/artwork/" + id + "/";
      return {
        id, size, quantity, url, available,
        title: artwork?.title || id.replaceAll("-", " "),
        image: artwork?.image || "",
        dimensions: size || artwork?.size || "",
        artist: artwork?.artist || settings.artist,
        price: available ? edition.price : null,
        currency: artwork?.currency || "INR",
      };
    });
    const totals = {};
    for (const item of items) {
      if (item.available && item.price != null) totals[item.currency] = (totals[item.currency] || 0) + Math.round(item.price * 100) * item.quantity;
    }
    let url = "";
    let checkoutNote = "";
    if (items.length && items.every((item) => item.available)) {
      if (settings.whatsapp) {
        const summary = items.map((item) => [
          `${item.quantity} × ${item.title} (${item.size ? "print" : "original"})`,
          [item.artist, item.dimensions, item.price == null ? "Price on request" : `${item.currency} ${item.price.toFixed(2)} each`].filter(Boolean).join(" · "),
          new URL(item.url, settings.domain).href,
        ].join("\n"));
        const total = Object.entries(totals).map(([currency, cents]) => `${currency} ${(cents / 100).toFixed(2)}`).join(" + ");
        const message = [
          `Hello ${settings.artist}, I’d like to order these artworks from ${settings.name}.`,
          ...summary,
          total ? "Priced items subtotal: " + total : "",
          [
            "My delivery details",
            "Recipient name:",
            "Flat or house number, street and locality:",
            "City, state and PIN or postal code:",
            "Country:",
            "Delivery phone (if different from this WhatsApp number):",
          ].join("\n"),
          "Please confirm availability, shipping cost and the total before I pay.",
          "My question about the artwork (optional):",
        ].filter(Boolean).join("\n\n");
        const link = "https://wa.me/" + settings.whatsapp + "?text=" + encodeURIComponent(message);
        if (link.length <= 7500) url = link;
        else checkoutNote = "This order is too long for one WhatsApp message. Please check out with fewer items.";
      } else {
        checkoutNote = "WhatsApp checkout is unavailable. Please contact the studio.";
      }
    }
    return json({ items, totals, url, checkoutNote });
  } catch {
    return json({ error: "The cart couldn’t check availability. Please try again." }, 503);
  }
}
