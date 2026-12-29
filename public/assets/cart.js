const storageKey = "art-beats-cart";
const accountChangeKey = "art-beats-account-change";
const counts = document.querySelectorAll("[data-cart-count]");
const list = document.querySelector("[data-cart-items]");
const summary = document.querySelector("[data-cart-summary]");
const status = document.querySelector("[data-cart-status]");
const checkout = document.querySelector("[data-checkout]");
const couponForm = document.querySelector("[data-coupon-form]");
const couponInput = couponForm?.elements.coupon;
const applyCoupon = couponForm?.querySelector("[type=submit]");
const removeCoupon = couponForm?.querySelector("[data-remove-coupon]");
const couponStatus = document.querySelector("#coupon-status");
let couponCode = "";
let quote;
let pending;
let email = null;
let greetingName = null;
let accountReady = false;
let syncing;
let writing = 0;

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

function saveGuestCart(nextItems) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(nextItems));
    return true;
  } catch {
    return false;
  }
}

async function accountRequest(data) {
  const response = await fetch("/api/account", data ? {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data),
  } : { cache: "no-store" });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error || "Your account couldn’t connect. Please try again.");
  return result;
}

const accountPage = document.querySelector("[data-account-page]");
const form = accountPage?.querySelector("[data-account-form]");
const codeForm = accountPage?.querySelector("[data-code-form]");
const profileForm = accountPage?.querySelector("[data-profile-form]");
const accountStatus = accountPage?.querySelector("[data-account-status]");
let challenge = null;

function applyAccount(data) {
  const profileChanged = email !== data.email || greetingName !== (data.greetingName || null);
  email = data.email;
  greetingName = data.greetingName || null;
  const accountEnabled = data.enabled !== false;
  items = email ? data.items : readCart();
  const accountLabel = greetingName ? `Hi ${greetingName}` : email ? "Add name" : "Log in / Sign up";
  for (const link of document.querySelectorAll("[data-account-link]")) {
    const label = link.querySelector("[data-account-label]") || link;
    label.textContent = accountLabel;
  }
  const cartCopy = document.querySelector("[data-cart-account-copy]");
  if (cartCopy) cartCopy.textContent = email ? "· Saved across your devices" : "to save your cart across devices.";
  if (form) {
    if (email) challenge = null;
    form.hidden = Boolean(email || challenge) || !accountEnabled;
    codeForm.hidden = !challenge || !accountEnabled;
    accountPage.querySelector("[data-account-active]").hidden = !email;
    accountPage.querySelector("[data-account-email]").textContent = email || "";
    if (profileChanged) profileForm.elements.name.value = greetingName || "";
    if (!accountEnabled) accountStatus.textContent = "Accounts are temporarily unavailable.";
  }
  updateCounts();
}

function syncAccount() {
  if (syncing) return syncing;
  syncing = (async () => {
    try {
      const firstCart = list && !accountReady;
      const guestSnapshot = firstCart ? JSON.stringify(items) : null;
      const data = firstCart ? await getQuote(undefined, true) : null;
      const result = data?.account ?? await accountRequest();
      if (writing) return;
      accountReady = true;
      applyAccount(result);
      if (data?.account && (email || guestSnapshot === JSON.stringify(items))) render(data);
      else if (list) refresh();
    } catch (error) {
      if (!accountReady) {
        if (accountStatus) accountStatus.textContent = error.message;
        if (list) {
          status.textContent = error.message;
          const retry = node("button", "Retry", "button outline");
          retry.addEventListener("click", syncAccount);
          list.replaceChildren(retry);
        }
      }
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

let edits = Promise.resolve();
function editCart(action, item) {
  const operation = edits.then(async () => {
    if (!accountReady || syncing) await syncAccount();
    if (!accountReady) throw new Error("Your cart couldn’t connect. Please try again.");
    writing++;
    try {
      if (email) {
        const updated = await accountRequest({ action, item, email });
        applyAccount(updated);
        return updated.message;
      }
      const guest = readCart();
      const index = guest.findIndex((entry) => entry.id === item.id && entry.size === item.size);
      if (action === "add") {
        if (index !== -1) return "Already in cart.";
        if (guest.length >= 8) return "Your cart is full.";
        guest.push(item);
      }
      if (action === "remove" && index !== -1) guest.splice(index, 1);
      if (action === "quantity" && index !== -1) guest[index].quantity = item.quantity;
      if (!saveGuestCart(guest)) throw new Error("Allow browser storage to update your cart.");
      items = guest;
      updateCounts();
    } finally {
      writing--;
    }
  });
  edits = operation.catch(() => {});
  return operation;
}

function signalAccountChange() {
  try { localStorage.setItem(accountChangeKey, String(Date.now())); } catch {}
}

if (form) {
  const requestedNext = new URLSearchParams(location.search).get("next");
  const next = /^\/(?:[a-z0-9-]+\/)*$/.test(requestedNext) && requestedNext !== "/account/" ? requestedNext : "/cart/";
  const recipient = codeForm.querySelector("[data-code-recipient]");
  const submit = form.querySelector("[type=submit]");
  const verify = codeForm.querySelector("[type=submit]");
  const resend = codeForm.querySelector("[data-resend-code]");
  const changeEmail = codeForm.querySelector("[data-change-email]");
  const logout = accountPage.querySelector("[data-account-logout]");
  const saveName = profileForm.querySelector("[type=submit]");
  const overflowNote = "Your saved cart is full. Extra items are still in the guest cart on this device.";
  let cooldown;
  let continueAfterName = false;
  let guestOverflow = false;

  async function sendCode() {
    const address = form.elements.email.value.trim().toLowerCase();
    submit.disabled = resend.disabled = changeEmail.disabled = verify.disabled = true;
    accountStatus.textContent = "Sending your code…";
    writing++;
    try {
      const result = await accountRequest({ action: "send-code", email: address });
      challenge = result.challenge;
      recipient.textContent = address;
      form.hidden = true;
      codeForm.hidden = false;
      codeForm.reset();
      codeForm.elements.code.focus();
      accountStatus.textContent = "Code sent. Check your spam folder if it doesn’t arrive.";
      clearTimeout(cooldown);
      cooldown = setTimeout(() => {
        cooldown = undefined;
        resend.disabled = false;
      }, result.resendSeconds * 1000);
    } catch (error) {
      accountStatus.textContent = error.message;
    } finally {
      writing--;
      submit.disabled = changeEmail.disabled = verify.disabled = false;
      resend.disabled = cooldown !== undefined;
    }
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    sendCode();
  });
  resend.addEventListener("click", sendCode);
  changeEmail.addEventListener("click", () => {
    challenge = null;
    clearTimeout(cooldown);
    cooldown = undefined;
    codeForm.reset();
    codeForm.hidden = true;
    form.hidden = false;
    form.elements.email.focus();
    accountStatus.textContent = "";
  });
  codeForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    verify.disabled = changeEmail.disabled = resend.disabled = true;
    accountStatus.textContent = "Verifying your code…";
    writing++;
    try {
      const guest = readCart();
      const code = codeForm.elements.code.value.trim();
      const result = await accountRequest({ action: "verify-code", challenge, code, items: guest });
      if (JSON.stringify(readCart()) === JSON.stringify(guest)) saveGuestCart(result.remaining);
      challenge = null;
      clearTimeout(cooldown);
      cooldown = undefined;
      form.reset();
      codeForm.reset();
      applyAccount(result);
      signalAccountChange();
      guestOverflow = Boolean(result.remaining.length);
      if (!result.greetingName) {
        continueAfterName = !guestOverflow;
        accountStatus.textContent = guestOverflow ? overflowNote : "";
        profileForm.elements.name.focus();
      } else if (guestOverflow) accountStatus.textContent = overflowNote;
      else location.assign(next);
    } catch (error) {
      accountStatus.textContent = error.message;
    } finally {
      writing--;
      verify.disabled = changeEmail.disabled = false;
      resend.disabled = cooldown !== undefined;
    }
  });
  profileForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    saveName.disabled = logout.disabled = true;
    accountStatus.textContent = "Saving your name…";
    writing++;
    try {
      const result = await accountRequest({ action: "save-name", name: profileForm.elements.name.value, email });
      applyAccount(result);
      profileForm.elements.name.value = result.greetingName;
      signalAccountChange();
      if (continueAfterName) location.assign(next);
      else accountStatus.textContent = guestOverflow ? "Name saved. " + overflowNote : "Name saved.";
    } catch (error) {
      accountStatus.textContent = error.message;
    } finally {
      writing--;
      saveName.disabled = logout.disabled = false;
    }
  });
  logout.addEventListener("click", async () => {
    logout.disabled = saveName.disabled = true;
    writing++;
    try {
      applyAccount(await accountRequest({ action: "logout" }));
      continueAfterName = guestOverflow = false;
      signalAccountChange();
      accountStatus.textContent = "You’re logged out.";
    } catch (error) {
      accountStatus.textContent = error.message;
    } finally {
      writing--;
      logout.disabled = saveName.disabled = false;
    }
  });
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

async function getQuote(signal, includeAccount = false) {
  const response = await fetch("/api/cart", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items, couponCode, includeAccount }), signal,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "The cart couldn’t connect. Please try again.");
  return data;
}

function setCouponPending(busy) {
  applyCoupon.disabled = removeCoupon.disabled = couponInput.readOnly = busy;
}

function render(data) {
  quote = data;
  list.replaceChildren();
  summary.replaceChildren();
  if (!data.items.length) list.append(node("p", "Your cart is empty."));
  for (const item of data.items) {
    const row = node("article", "", "cart-line");
    if (item.image) {
      const image = node("img");
      image.src = item.thumbnail || item.image;
      image.alt = "";
      image.width = image.height = 80;
      image.decoding = "async";
      image.loading = "lazy";
      row.append(image);
    }
    const copy = node("div");
    const title = node("a", item.title);
    title.href = item.url;
    const details = [item.size ? "Print" : "Original", item.artist, item.dimensions].filter(Boolean).join(" · ");
    const price = node("p", !item.available ? "Unavailable" : "Price on request");
    if (item.price != null) {
      const sale = money(item.price, item.currency) + (item.size ? " each" : "");
      price.replaceChildren(node("del", money(item.listPrice, item.currency), "list-price"), " ",
        node("strong", sale), " ", node("small", `${data.artworkDiscount}% off`, "sale-rate"));
    }
    copy.append(title, node("p", details, "form-note"), price);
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
        updateLine("quantity", { id: item.id, size: item.size, quantity: Number(quantity.value) }, () => {
          quantity.value = item.quantity;
        });
      });
    }
    const remove = node("button", "Remove", "button outline");
    remove.type = "button";
    remove.setAttribute("aria-label", "Remove " + item.title + (item.size ? " " + item.size : ""));
    remove.addEventListener("click", () => updateLine("remove", { id: item.id, size: item.size, quantity: item.quantity }));
    row.append(copy, remove);
    list.append(row);
  }
  const applied = data.coupon;
  couponCode = applied?.code || "";
  couponForm.hidden = !data.items.length;
  removeCoupon.hidden = !applied;
  if (applied) couponInput.value = applied.code;
  if (!data.items.length) couponForm.reset();
  couponStatus.textContent = data.couponError || (applied ? `${applied.code} applied.` : "");
  for (const [currency, cents] of Object.entries(data.subtotals)) {
    summary.append(node("p", "Subtotal after artwork discount · " + money(cents / 100, currency)));
    if (applied) {
      summary.append(node("p", `Coupon ${applied.code} (${applied.percent}% off) · −` + money(data.discounts[currency] / 100, currency)),
        node("p", "Total after coupon · " + money(data.totals[currency] / 100, currency), "cart-total"));
    }
  }
  if (data.items.some((item) => item.available && item.price == null)) summary.append(node("p", "The studio will confirm prices for items marked Price on request."));
  summary.hidden = !summary.childElementCount;
  checkout.hidden = !data.url;
  checkout.disabled = false;
  status.textContent = data.items.some((item) => !item.available)
    ? "Remove unavailable items to continue." : data.checkoutNote || (data.url ? "Fill in your delivery details in the WhatsApp draft, then tap Send." : "");
}

async function updateLine(action, item, reset) {
  list.inert = true;
  checkout.disabled = true;
  setCouponPending(true);
  status.textContent = "Saving your cart…";
  try {
    await editCart(action, item);
    await refresh();
  } catch (error) {
    reset?.();
    status.textContent = error.message;
    list.inert = false;
    checkout.disabled = false;
    setCouponPending(false);
  }
}

async function refresh() {
  pending?.abort();
  const controller = new AbortController();
  pending = controller;
  checkout.disabled = true;
  list.inert = true;
  setCouponPending(true);
  status.textContent = items.length ? "Checking availability…" : "";
  try {
    const data = items.length ? await getQuote(controller.signal) : { items: [], subtotals: {} };
    if (!controller.signal.aborted) render(data);
  } catch (error) {
    if (!controller.signal.aborted) {
      status.textContent = error.message;
      const retry = node("button", "Retry", "button outline");
      retry.addEventListener("click", refresh);
      list.replaceChildren(retry);
      summary.hidden = checkout.hidden = couponForm.hidden = true;
    }
  } finally {
    if (pending === controller) {
      list.inert = false;
      setCouponPending(false);
    }
  }
}

updateCounts();
if (list) status.textContent = "Loading your cart…";
syncAccount();
window.addEventListener("storage", (event) => {
  if (event.key === accountChangeKey || event.key === null) {
    if (!writing) syncAccount();
    return;
  }
  if (event.key !== storageKey || email || !accountReady) return;
  items = readCart();
  updateCounts();
  if (list) refresh();
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted && !writing) syncAccount();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !writing) syncAccount();
});

for (const button of document.querySelectorAll("[data-add-artwork]")) {
  button.addEventListener("click", async () => {
    const { addArtwork: id, printSize: size } = button.dataset;
    let notice = button.parentElement.querySelector("[data-cart-notice]");
    if (!notice) {
      notice = node("span", "", "cart-notice");
      notice.dataset.cartNotice = "";
      notice.setAttribute("role", "status");
      button.after(notice);
    }
    button.disabled = true;
    notice.textContent = "Saving…";
    try {
      const message = await editCart("add", { id, size, quantity: 1 });
      notice.textContent = (message || "Added.") + " ";
      const link = node("a", "View cart");
      link.href = "/cart/";
      notice.append(link);
      if (!message && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        button.classList.remove("cart-confirmed");
        requestAnimationFrame(() => {
          button.classList.add("cart-confirmed");
          button.addEventListener("animationend", () => button.classList.remove("cart-confirmed"), { once: true });
        });
      }
    } catch (error) {
      notice.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}

if (list) {
  couponForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (applyCoupon.disabled) return;
    couponCode = couponInput.value.trim();
    couponStatus.textContent = "Checking coupon…";
    refresh();
  });
  removeCoupon.addEventListener("click", () => {
    couponForm.reset();
    couponCode = "";
    refresh().then(() => couponInput.focus());
  });
  checkout.addEventListener("click", async () => {
    if (!quote?.url || checkout.disabled) return;
    checkout.disabled = true;
    list.inert = true;
    setCouponPending(true);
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
      if (pending === controller) {
        checkout.disabled = list.inert = false;
        setCouponPending(false);
      }
    }
  });
}
