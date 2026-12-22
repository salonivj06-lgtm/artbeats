const storageKey = "art-beats-cart";
const counts = document.querySelectorAll("[data-cart-count]");
const list = document.querySelector("[data-cart-items]");
const summary = document.querySelector("[data-cart-summary]");
const status = document.querySelector("[data-cart-status]");
const checkout = document.querySelector("[data-checkout]");
let quote;
let pending;

function readCart() {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || "[]").filter((item) =>
      typeof item?.id === "string" && /^[a-z0-9-]{1,90}$/.test(item.id) &&
      typeof item.size === "string" && item.size.length <= 60 && Number.isInteger(item.quantity) &&
      item.quantity > 0 && item.quantity <= (item.size ? 20 : 1)).slice(0, 8);
  } catch {
    return [];
  }
}

let items = readCart();

function updateCounts() {
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  for (const badge of counts) {
    badge.textContent = "(" + count + ")";
    badge.hidden = count === 0;
  }
}

function saveCart() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(items));
    updateCounts();
    return true;
  } catch {
    return false;
  }
}

function node(tag, text = "", className = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function money(price, currency) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(price);
}

async function getQuote(signal) {
  const response = await fetch("/api/cart", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items }), signal,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "The cart couldn’t connect. Please try again.");
  return data;
}

function render(data) {
  quote = data;
  list.replaceChildren();
  summary.replaceChildren();
  if (!data.items.length) list.append(node("p", "Your cart is empty."));
  for (const [index, item] of data.items.entries()) {
    const row = node("article", "", "cart-line");
    if (item.image) {
      const image = node("img");
      image.src = item.image;
      image.alt = "";
      row.append(image);
    }
    const copy = node("div");
    const title = node("a", item.title);
    title.href = item.url;
    const details = [item.size ? "Print" : "Original", item.artist, item.dimensions].filter(Boolean).join(" · ");
    copy.append(title, node("p", details, "form-note"), node("p", !item.available ? "Unavailable" :
      item.price == null ? "Price on request" : money(item.price, item.currency) + (item.size ? " each" : "")));
    if (item.size && item.available) {
      const label = node("label", "Quantity ", "cart-quantity");
      const quantity = node("input");
      quantity.type = "number";
      quantity.min = "1";
      quantity.max = "20";
      quantity.value = item.quantity;
      label.append(quantity);
      copy.append(label);
      quantity.addEventListener("change", () => {
        if (!quantity.checkValidity() || !quantity.value) {
          quantity.value = item.quantity;
          return;
        }
        items[index].quantity = Number(quantity.value);
        saveCart();
        refresh();
      });
    }
    const remove = node("button", "Remove", "button outline");
    remove.type = "button";
    remove.setAttribute("aria-label", "Remove " + item.title + (item.size ? " " + item.size : ""));
    remove.addEventListener("click", () => {
      items.splice(index, 1);
      saveCart();
      refresh();
    });
    row.append(copy, remove);
    list.append(row);
  }
  for (const [currency, cents] of Object.entries(data.totals)) summary.append(node("p", "Subtotal · " + money(cents / 100, currency)));
  if (data.items.some((item) => item.available && item.price == null)) summary.append(node("p", "The studio will confirm prices for items marked Price on request."));
  summary.hidden = !summary.childElementCount;
  checkout.hidden = !data.url;
  checkout.disabled = false;
  status.textContent = data.items.some((item) => !item.available)
    ? "Remove unavailable items to continue." : data.checkoutNote || (data.url ? "Fill in your delivery details in the WhatsApp draft, then tap Send." : "");
}

async function refresh() {
  pending?.abort();
  const controller = new AbortController();
  pending = controller;
  checkout.disabled = true;
  list.inert = true;
  status.textContent = items.length ? "Checking availability…" : "";
  try {
    const data = items.length ? await getQuote(controller.signal) : { items: [], totals: {} };
    if (!controller.signal.aborted) render(data);
  } catch (error) {
    if (!controller.signal.aborted) {
      status.textContent = error.message;
      const retry = node("button", "Retry", "button outline");
      retry.addEventListener("click", refresh);
      list.replaceChildren(retry);
      summary.hidden = checkout.hidden = true;
    }
  } finally {
    if (pending === controller) list.inert = false;
  }
}

updateCounts();
window.addEventListener("storage", (event) => {
  if (event.key !== storageKey && event.key !== null) return;
  items = readCart();
  updateCounts();
  if (list) refresh();
});

for (const button of document.querySelectorAll("[data-add-artwork]")) {
  button.addEventListener("click", () => {
    const { addArtwork: id, printSize: size } = button.dataset;
    let notice = button.parentElement.querySelector("[data-cart-notice]");
    if (!notice) {
      notice = node("span", "", "cart-notice");
      notice.dataset.cartNotice = "";
      notice.setAttribute("role", "status");
      button.after(notice);
    }
    items = readCart();
    const existing = items.some((item) => item.id === id && item.size === size);
    if (!existing && items.length >= 8) {
      notice.textContent = "Your cart is full. ";
    } else {
      if (!existing) items.push({ id, size, quantity: 1 });
      if (!saveCart()) {
        notice.textContent = "Allow browser storage to add artwork to your cart.";
        return;
      }
      notice.textContent = existing ? "Already in cart. " : "Added. ";
    }
    const link = node("a", "View cart");
    link.href = "/cart/";
    notice.append(link);
  });
}

if (list) {
  refresh();
  checkout.addEventListener("click", async () => {
    if (!quote?.url || checkout.disabled) return;
    checkout.disabled = true;
    list.inert = true;
    const previous = quote;
    const controller = new AbortController();
    pending = controller;
    try {
      const latest = await getQuote(controller.signal);
      if (controller.signal.aborted) return;
      if (latest.url && latest.url === previous.url) {
        window.location.assign(latest.url);
      } else {
        render(latest);
        if (latest.url) status.textContent = "Your cart has changed. Review the updated details and check out again.";
      }
    } catch (error) {
      if (!controller.signal.aborted) status.textContent = error.message;
    } finally {
      if (pending === controller) checkout.disabled = list.inert = false;
    }
  });
}
