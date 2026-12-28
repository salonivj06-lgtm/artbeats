import { body, json, sameOrigin, senderHash } from "./inbox.js";
import { cartLimit, sameCartItem, validCart, validCartItem } from "./cart.mjs";

const encoder = new TextEncoder();
const sessionSeconds = 30 * 24 * 60 * 60;
const codeSeconds = 10 * 60;
const resendSeconds = 60;
const hex = (bytes) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
const randomHex = (length) => hex(crypto.getRandomValues(new Uint8Array(length)));
const digest = async (value) => hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));

async function keyedHash(value, secret) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}

function oneTimeCode() {
  const sample = new Uint32Array(1);
  do { crypto.getRandomValues(sample); } while (sample[0] >= 4_294_000_000);
  return String(sample[0] % 1_000_000).padStart(6, "0");
}

function cookie(request, token, age) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  const name = secure ? "__Host-art_beats_customer" : "art_beats_customer";
  return `${name}=${token}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${secure}`;
}

function withCookie(request, data, token = "", age = 0) {
  const response = json(data);
  response.headers.set("set-cookie", cookie(request, token, age));
  return response;
}

async function session(request, db, now) {
  const pattern = new URL(request.url).protocol === "https:"
    ? /(?:^|;\s*)__Host-art_beats_customer=([0-9a-f]{64})(?:;|$)/
    : /(?:^|;\s*)art_beats_customer=([0-9a-f]{64})(?:;|$)/;
  const token = (request.headers.get("cookie") || "").match(pattern)?.[1];
  if (!token) return {};
  const tokenHash = await digest(token);
  const customer = await db.prepare(`SELECT c.id, c.email, c.greeting_name, c.cart, c.cart_version
    FROM shopper_sessions s JOIN shopper_accounts c ON c.id = s.customer_id
    WHERE s.token_hash = ? AND s.expires_at > ?`).bind(tokenHash, now).first();
  return { tokenHash, customer };
}

function accountDetails(customer) {
  return { email: customer.email, greetingName: customer.greeting_name, items: JSON.parse(customer.cart) };
}

function preferredName(value) {
  if (typeof value !== "string" || value.length > 100) return null;
  const name = value.trim().normalize("NFC").split(/\s+/, 1)[0];
  return /^\p{L}[\p{L}\p{M}.'’ʼ\p{Pd}\u200C\u200D]{0,39}$/u.test(name) ? name : null;
}

async function attempt(db, scope, now, limit, seconds = 900) {
  const row = await db.prepare(`INSERT INTO customer_auth_attempts (scope, reset_at, attempts) VALUES (?, ?, 1)
    ON CONFLICT(scope) DO UPDATE SET
      attempts = CASE WHEN reset_at <= ? THEN 1 ELSE attempts + 1 END,
      reset_at = CASE WHEN reset_at <= ? THEN excluded.reset_at ELSE reset_at END
    WHERE reset_at <= ? OR attempts < ?
    RETURNING attempts`).bind(scope, now + seconds, now, now, now, limit).first();
  return Boolean(row);
}

function cartItem({ id, size, quantity }) {
  return { id, size, quantity };
}

async function updateCart(db, customer, change) {
  for (let retry = 0; retry < 5 && customer; retry++) {
    const { items, ...result } = change(JSON.parse(customer.cart));
    if (JSON.stringify(items) === customer.cart) return { items, ...result };
    const saved = await db.prepare(`UPDATE shopper_accounts SET cart = ?, cart_version = cart_version + 1
      WHERE id = ? AND cart_version = ? RETURNING id`).bind(JSON.stringify(items), customer.id, customer.cart_version).first();
    if (saved) return { items, ...result };
    customer = await db.prepare("SELECT id, cart, cart_version FROM shopper_accounts WHERE id = ?").bind(customer.id).first();
  }
  throw new Error("Could not update account cart after concurrent changes.");
}

function mergeCart(items, guestItems) {
  const remaining = [];
  for (const guest of guestItems) {
    const existing = items.find((item) => sameCartItem(item, guest));
    if (existing) existing.quantity = Math.max(existing.quantity, guest.quantity);
    else if (items.length < cartLimit) items.push(cartItem(guest));
    else remaining.push(cartItem(guest));
  }
  return { items, remaining };
}

function editCart(items, action, target) {
  const index = items.findIndex((item) => sameCartItem(item, target));
  if (action === "remove" && index !== -1) items.splice(index, 1);
  if (action === "quantity" && index !== -1) items[index].quantity = target.quantity;
  if (action === "add") {
    if (index !== -1) return { items, message: "Already in cart." };
    if (items.length >= cartLimit) return { items, message: "Your cart is full." };
    items.push(cartItem(target));
  }
  return { items };
}

async function deliverCode(env, email, code, id) {
  if (env.previewSendCode) {
    await env.previewSendCode(email, code);
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: "Bearer " + env.RESEND_API_KEY,
      "content-type": "application/json",
      "idempotency-key": "art-beats-login-" + id,
    },
    body: JSON.stringify({
      from: env.CUSTOMER_OTP_FROM,
      to: [email],
      subject: "Your Art Beats sign-in code",
      text: `Your Art Beats by Saloni Vijay sign-in code is ${code}.\n\nIt expires in 10 minutes and can be used once. If you didn’t request this code, you can ignore this email.`,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("Email provider returned " + response.status);
  }
  await response.body?.cancel();
}

async function requestCode(request, env, data, now) {
  const db = env.STUDIO_DB;
  const secret = env.CUSTOMER_OTP_SECRET;
  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(email)) {
    return json({ error: "Enter a valid email address." }, 400);
  }
  const sender = await senderHash(request, secret);
  if (!await attempt(db, "send-ip:" + sender, now, 18)) {
    return json({ error: "Too many code requests. Try again in 15 minutes." }, 429);
  }
  const recipient = await keyedHash("recipient:" + email, secret);
  if (!await attempt(db, "resend:" + recipient, now, 1, resendSeconds)) {
    return json({ error: "Wait a minute before requesting another code." }, 429);
  }
  if (!await attempt(db, "send-email:" + recipient, now, 5)) {
    return json({ error: "Too many code requests. Try again in 15 minutes." }, 429);
  }
  if (Math.random() < 0.1) {
    await db.prepare("DELETE FROM customer_auth_attempts WHERE scope IN (SELECT scope FROM customer_auth_attempts WHERE reset_at <= ? LIMIT 100)").bind(now).run();
    await db.prepare("DELETE FROM shopper_sessions WHERE token_hash IN (SELECT token_hash FROM shopper_sessions WHERE expires_at <= ? LIMIT 100)").bind(now).run();
    await db.prepare("DELETE FROM customer_email_codes WHERE id IN (SELECT id FROM customer_email_codes WHERE expires_at <= ? LIMIT 100)").bind(now).run();
  }

  const id = randomHex(32);
  const code = oneTimeCode();
  const mac = await keyedHash("code:" + id + ":" + code, secret);
  await db.prepare("INSERT INTO customer_email_codes (id, email, code_mac, expires_at) VALUES (?, ?, ?, ?)")
    .bind(id, email, mac, now + codeSeconds).run();
  try {
    await deliverCode(env, email, code, id);
  } catch (error) {
    console.error("Customer code delivery failed", error);
    await db.prepare("DELETE FROM customer_email_codes WHERE id = ?").bind(id).run();
    return json({ error: "The code couldn’t be sent. Try again in a minute." }, 503);
  }
  return json({ challenge: id, resendSeconds });
}

async function verifyCode(request, env, data, now, existingToken) {
  if (typeof data.challenge !== "string" || !/^[a-f0-9]{64}$/.test(data.challenge) ||
      typeof data.code !== "string" || !/^\d{6}$/.test(data.code)) {
    return json({ error: "Enter the six-digit code from your email." }, 400);
  }
  if (!validCart(data.items)) return json({ error: "Check the items in your guest cart." }, 400);

  const db = env.STUDIO_DB;
  const sender = await senderHash(request, env.CUSTOMER_OTP_SECRET);
  if (!await attempt(db, "verify-ip:" + sender, now, 40)) {
    return json({ error: "Too many attempts. Try again in 15 minutes." }, 429);
  }
  const mac = await keyedHash("code:" + data.challenge + ":" + data.code, env.CUSTOMER_OTP_SECRET);
  const challenge = await db.prepare(`UPDATE customer_email_codes
    SET tries = tries + 1, consumed = CASE WHEN code_mac = ? THEN 1 ELSE 0 END
    WHERE id = ? AND expires_at > ? AND tries < 5 AND consumed = 0
    RETURNING email, tries, consumed`).bind(mac, data.challenge, now).first();
  if (!challenge || (!challenge.consumed && challenge.tries >= 5)) {
    return json({ error: "This code is no longer valid. Request a new code." }, 401);
  }
  if (!challenge.consumed) return json({ error: "That code doesn’t match. Check the email and try again." }, 401);

  const { email } = challenge;
  const recipient = await keyedHash("recipient:" + email, env.CUSTOMER_OTP_SECRET);
  await db.prepare("DELETE FROM customer_auth_attempts WHERE scope = ?").bind("resend:" + recipient).run();
  await db.prepare("INSERT INTO shopper_accounts (id, email) VALUES (?, ?) ON CONFLICT(email) DO NOTHING")
    .bind(crypto.randomUUID(), email).run();
  const customer = await db.prepare("SELECT id, greeting_name, cart, cart_version FROM shopper_accounts WHERE email = ?").bind(email).first();
  const cart = await updateCart(db, customer, (items) => mergeCart(items, data.items));
  const token = randomHex(32);
  await db.prepare("INSERT INTO shopper_sessions (token_hash, customer_id, expires_at) VALUES (?, ?, ?)")
    .bind(await digest(token), customer.id, now + sessionSeconds).run();
  if (existingToken) await db.prepare("DELETE FROM shopper_sessions WHERE token_hash = ?").bind(existingToken).run();
  return withCookie(request, { email, greetingName: customer.greeting_name, ...cart }, token, sessionSeconds);
}

function accountsEnabled(env) {
  const deliveryReady = typeof env.previewSendCode === "function" || Boolean(env.RESEND_API_KEY && env.CUSTOMER_OTP_FROM);
  return env.STUDIO_DB && (env.CUSTOMER_OTP_SECRET?.length ?? 0) >= 32 && deliveryReady;
}

export async function readAccount(request, env) {
  if (!accountsEnabled(env)) return { email: null, enabled: false };
  const { customer } = await session(request, env.STUDIO_DB, Math.floor(Date.now() / 1000));
  return customer ? accountDetails(customer) : { email: null };
}

export async function onRequest({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Open your account on the studio website." }, 403);
  const db = env.STUDIO_DB;
  const now = Math.floor(Date.now() / 1000);
  try {
    if (request.method === "GET") return json(await readAccount(request, env));
    if (!accountsEnabled(env)) return json({ error: "Accounts are temporarily unavailable." }, 503);
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
    const { customer, tokenHash } = await session(request, db, now);
    const data = await body(request);
    const action = data?.action;
    if (action === "send-code") return await requestCode(request, env, data, now);
    if (action === "verify-code") return await verifyCode(request, env, data, now, tokenHash);
    if (action === "logout") {
      if (tokenHash) await db.prepare("DELETE FROM shopper_sessions WHERE token_hash = ?").bind(tokenHash).run();
      return withCookie(request, { email: null });
    }
    if (!customer || customer.email !== data?.email) return json({ error: "Your account changed. Log in again to continue." }, 401);
    if (action === "save-name") {
      const name = preferredName(data.name);
      if (!name) return json({ error: "Enter a first or preferred name of up to 40 characters." }, 400);
      const updated = await db.prepare("UPDATE shopper_accounts SET greeting_name = ? WHERE id = ? RETURNING email, greeting_name, cart")
        .bind(name, customer.id).first();
      return json(accountDetails(updated));
    }
    if (!["add", "remove", "quantity"].includes(action) || !validCartItem(data.item)) return json({ error: "Check the items in your cart." }, 400);
    const cart = await updateCart(db, customer, (items) => editCart(items, action, data.item));
    return json({ email: customer.email, greetingName: customer.greeting_name, ...cart });
  } catch (error) {
    console.error("Customer account request failed", error);
    return json({ error: "Your account couldn’t connect. Please try again." }, 503);
  }
}
