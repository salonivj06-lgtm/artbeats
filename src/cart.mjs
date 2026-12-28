import { body, json, sameOrigin } from "./inbox.js";
import { cartThumbnail, displaySource, slug, visibleCatalog } from "./site-content.mjs";
import { artworkDiscount, listPrice } from "./pricing.mjs";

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

function findCoupon(input, configuredCoupons) {
  if (typeof input !== "string" || input.length > 40) return null;
  const code = input.trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(code)) return null;
  try {
    const coupons = JSON.parse(configuredCoupons || "{}");
    const percent = coupons && Object.hasOwn(coupons, code) && coupons[code];
    if (Number.isInteger(percent) && percent >= 1 && percent <= 100) return { code, percent };
  } catch (error) {
    console.error("Could not read CART_COUPONS", error.name);
  }
  return null;
}

const formatTotals = (amounts) => Object.entries(amounts)
  .map(([currency, cents]) => `${currency} ${(cents / 100).toFixed(2)}`).join(" + ");

export async function quoteCart(request, studio, catalog, configuredCoupons, loadAccount) {
  if (!sameOrigin(request)) return json({ error: "Open your cart on the studio website." }, 403);
  const input = await body(request);
  try {
    const account = input?.includeAccount === true && loadAccount ? await loadAccount() : undefined;
    const cart = account?.email ? account.items : input?.items;
    if (!validCart(cart)) return json({ error: "Check the items in your cart." }, 400);
    const { settings, works } = visibleCatalog(studio, catalog);
    const items = cart.map(({ id, size, quantity }) => {
      const artwork = works.find((item) => item.id === id);
      const edition = size ? artwork?.prints?.find((variant) => variant.size.trim() === size) : artwork;
      const available = Boolean(edition && (size || artwork.status === "available"));
      const price = available ? edition.price ?? null : null;
      const url = size ? "/prints/#" + id : "/artwork/" + id + "/";
      return {
        id, size, quantity, url, available,
        title: artwork?.title || id.replaceAll("-", " "),
        image: artwork ? displaySource(artwork) : "",
        thumbnail: artwork ? cartThumbnail(artwork) : "",
        dimensions: size || artwork?.size || "",
        artist: artwork?.artist || settings.artist,
        price,
        listPrice: price == null ? null : listPrice(price),
        currency: artwork?.currency || "INR",
      };
    });
    const subtotals = {};
    for (const item of items) {
      if (item.price != null) subtotals[item.currency] = (subtotals[item.currency] || 0) + Math.round(item.price * 100) * item.quantity;
    }
    let coupon = null;
    let couponError = "";
    if (input.couponCode) {
      coupon = findCoupon(input.couponCode, configuredCoupons);
      if (!coupon) couponError = "This coupon code is not active.";
      else if (!Object.keys(subtotals).length) {
        coupon = null;
        couponError = "Add an artwork with a listed price to use a coupon.";
      }
    }
    const discounts = {};
    const totals = { ...subtotals };
    if (coupon) {
      for (const [currency, cents] of Object.entries(subtotals)) {
        discounts[currency] = Math.round(cents * coupon.percent / 100);
        totals[currency] -= discounts[currency];
      }
    }
    let url = "";
    let checkoutNote = "";
    if (items.length && items.every((item) => item.available)) {
      if (settings.whatsapp) {
        const summary = items.map((item) => [
          `${item.quantity} × ${item.title} (${item.size ? "print" : "original"})`,
          [item.artist, item.dimensions, item.price == null ? "Price on request" : `${item.currency} ${item.price.toFixed(2)} each after ${artworkDiscount}% off`].filter(Boolean).join(" · "),
          new URL(item.url, settings.domain).href,
        ].join("\n"));
        const total = formatTotals(totals);
        const message = [
          `Hello ${settings.artist}, I’d like to order these artworks from ${settings.name}.`,
          ...summary,
          total ? "Priced items subtotal: " + formatTotals(subtotals) : "",
          coupon ? `Coupon ${coupon.code} (${coupon.percent}% off): ${formatTotals(discounts)}\nPriced items total after coupon: ${total}` : "",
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
    return json({ items, artworkDiscount, subtotals, discounts, totals, coupon, couponError, url, checkoutNote, account });
  } catch {
    return json({ error: "The cart couldn’t check availability. Please try again." }, 503);
  }
}
