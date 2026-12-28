import { body, json, sameOrigin, senderHash } from "./inbox.js";
import { cartLimit, sameCartItem, validCart, validCartItem } from "./cart.mjs";

const encoder = new TextEncoder();
const sessionSeconds = 30 * 24 * 60 * 60;
const hex = (bytes) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
const randomHex = (length) => hex(crypto.getRandomValues(new Uint8Array(length)));
const digest = async (value) => hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));

async function passwordHash(password, salt, secret) {
  const pepper = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const salted = await crypto.subtle.sign("HMAC", pepper, encoder.encode("customer-password:" + password));
  const key = await crypto.subtle.importKey("raw", salted, "PBKDF2", false, ["deriveBits"]);
  const hash = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: 100_000 }, key, 256);
  return new Uint8Array(hash);
}

function matchesHash(candidate, stored) {
  const expected = Uint8Array.from(stored.match(/../g), (byte) => parseInt(byte, 16));
  if (crypto.subtle.timingSafeEqual) return crypto.subtle.timingSafeEqual(candidate, expected);
  let difference = 0;
  for (let index = 0; index < expected.length; index++) difference |= candidate[index] ^ expected[index];
  return difference === 0;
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
  const customer = await db.prepare(`SELECT c.id, c.username, c.cart, c.cart_version
    FROM customer_sessions s JOIN customers c ON c.id = s.customer_id
    WHERE s.token_hash = ? AND s.expires_at > ?`).bind(tokenHash, now).first();
  return { tokenHash, customer };
}

async function attempt(db, scope, now, limit) {
  const row = await db.prepare(`INSERT INTO customer_auth_attempts (scope, reset_at, attempts) VALUES (?, ?, 1)
    ON CONFLICT(scope) DO UPDATE SET
      attempts = CASE WHEN reset_at <= ? THEN 1 ELSE attempts + 1 END,
      reset_at = CASE WHEN reset_at <= ? THEN excluded.reset_at ELSE reset_at END
    WHERE reset_at <= ? OR attempts < ?
    RETURNING attempts`).bind(scope, now + 900, now, now, now, limit).first();
  return Boolean(row);
}

function cartItem({ id, size, quantity }) {
  return { id, size, quantity };
}

async function updateCart(db, customer, change) {
  for (let retry = 0; retry < 5 && customer; retry++) {
    const { items, ...result } = change(JSON.parse(customer.cart));
    if (JSON.stringify(items) === customer.cart) return { items, ...result };
    const saved = await db.prepare(`UPDATE customers SET cart = ?, cart_version = cart_version + 1
      WHERE id = ? AND cart_version = ? RETURNING id`).bind(JSON.stringify(items), customer.id, customer.cart_version).first();
    if (saved) return { items, ...result };
    customer = await db.prepare("SELECT id, cart, cart_version FROM customers WHERE id = ?").bind(customer.id).first();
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

async function authenticate(request, env, data, now, existingToken) {
  const db = env.STUDIO_DB;
  const signup = data.action === "signup";
  const username = typeof data.username === "string" ? data.username.trim().toLowerCase() : "";
  const password = data.password;
  if (!/^[a-z0-9][a-z0-9_-]{2,29}$/.test(username)) return json({ error: "Enter a username of 3–30 letters, numbers, underscores or hyphens." }, 400);
  if (typeof password !== "string" || password.length > 128 || password.length < (signup ? 15 : 1)) {
    return json({ error: signup ? "Choose a password of 15–128 characters." : "Check your username and password." }, 400);
  }
  if (!validCart(data.items)) return json({ error: "Check the items in your guest cart." }, 400);

  const sender = await senderHash(request, env.CUSTOMER_PASSWORD_SECRET);
  const addressAllowed = await attempt(db, "ip:" + sender, now, 24);
  if (!addressAllowed || !await attempt(db, (signup ? "signup:" : "login:") + await digest(username), now, 8)) {
    return json({ error: "Too many attempts. Try again in 15 minutes." }, 429);
  }
  if (Math.random() < 0.05) {
    await db.prepare("DELETE FROM customer_auth_attempts WHERE scope IN (SELECT scope FROM customer_auth_attempts WHERE reset_at <= ? LIMIT 100)").bind(now).run();
    await db.prepare("DELETE FROM customer_sessions WHERE token_hash IN (SELECT token_hash FROM customer_sessions WHERE expires_at <= ? LIMIT 100)").bind(now).run();
  }

  let customer;
  if (signup) {
    const salt = randomHex(16);
    const hash = await passwordHash(password, salt, env.CUSTOMER_PASSWORD_SECRET);
    customer = await db.prepare(`INSERT INTO customers (id, username, password_salt, password_hash) VALUES (?, ?, ?, ?)
      ON CONFLICT(username) DO NOTHING RETURNING id, username, cart, cart_version`).bind(crypto.randomUUID(), username, salt, hex(hash)).first();
    if (!customer) return json({ error: "That username is taken. Choose another or log in." }, 409);
  } else {
    customer = await db.prepare("SELECT id, username, password_salt, password_hash, cart, cart_version FROM customers WHERE username = ?").bind(username).first();
    const candidate = await passwordHash(password, customer?.password_salt || "0".repeat(32), env.CUSTOMER_PASSWORD_SECRET);
    const matches = matchesHash(candidate, customer?.password_hash || "0".repeat(64));
    if (!customer || !matches) return json({ error: "Check your username and password." }, 401);
  }

  const cart = await updateCart(db, customer, (items) => mergeCart(items, data.items));
  const token = randomHex(32);
  await db.prepare("INSERT INTO customer_sessions (token_hash, customer_id, expires_at) VALUES (?, ?, ?)")
    .bind(await digest(token), customer.id, now + sessionSeconds).run();
  if (existingToken) await db.prepare("DELETE FROM customer_sessions WHERE token_hash = ?").bind(existingToken).run();
  return withCookie(request, { username, ...cart }, token, sessionSeconds);
}

export async function onRequest({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "Open your account on the studio website." }, 403);
  if (!env.STUDIO_DB || (env.CUSTOMER_PASSWORD_SECRET?.length ?? 0) < 32) {
    return request.method === "GET" ? json({ username: null, enabled: false }) : json({ error: "Accounts are temporarily unavailable." }, 503);
  }
  const db = env.STUDIO_DB;
  const now = Math.floor(Date.now() / 1000);
  try {
    const { customer, tokenHash } = await session(request, db, now);
    if (request.method === "GET") {
      return customer ? json({ username: customer.username, items: JSON.parse(customer.cart) }) : json({ username: null });
    }
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
    const data = await body(request);
    const action = data?.action;
    if (action === "signup" || action === "login") return await authenticate(request, env, data, now, tokenHash);
    if (action === "logout") {
      if (tokenHash) await db.prepare("DELETE FROM customer_sessions WHERE token_hash = ?").bind(tokenHash).run();
      return withCookie(request, { username: null });
    }
    if (!["add", "remove", "quantity"].includes(action) || !validCartItem(data.item)) return json({ error: "Check the items in your cart." }, 400);
    if (!customer || customer.username !== data.username) return json({ error: "Your account changed. Reload the page before editing your cart." }, 401);
    const cart = await updateCart(db, customer, (items) => editCart(items, action, data.item));
    return json({ username: customer.username, ...cart });
  } catch (error) {
    console.error("Customer account request failed", error);
    return json({ error: "Your account couldn’t connect. Please try again." }, 503);
  }
}
