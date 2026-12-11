export const requestIdPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex" },
  });
}

export function configured(env) {
  return env.STUDIO_DB && typeof env.STUDIO_ADMIN_TOKEN === "string" && env.STUDIO_ADMIN_TOKEN.length >= 32;
}

export function sameOrigin(request) {
  const source = request.headers.get("origin");
  return !source || source === new URL(request.url).origin;
}

export async function body(request) {
  const limit = 12_000;
  if (!request.headers.get("content-type")?.startsWith("application/json") || !request.body) return null;
  if (Number(request.headers.get("content-length")) > limit) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let text = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    const data = JSON.parse(text + decoder.decode());
    return data && typeof data === "object" && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

const utf8 = new TextEncoder();

export async function authorized(request, secret) {
  const header = request.headers.get("authorization") || "";
  if (!header.startsWith("Bearer ") || header.length > 207) return false;
  const [actual, expected] = await Promise.all([header.slice(7), secret].map(async (value) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", utf8.encode(value))),
  ));
  if (crypto.subtle.timingSafeEqual) return crypto.subtle.timingSafeEqual(actual, expected);
  let difference = 0;
  for (let index = 0; index < actual.length; index++) difference |= actual[index] ^ expected[index];
  return difference === 0;
}

export async function senderHash(request, secret) {
  const key = await crypto.subtle.importKey("raw", utf8.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const address = request.headers.get("cf-connecting-ip") || "local-preview";
  const bytes = await crypto.subtle.sign("HMAC", key, utf8.encode(address));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
