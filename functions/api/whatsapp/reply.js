import { json } from "../../../src/inbox.js";
import { forwardStudioReply, phoneInquiriesConfigured } from "../../../src/phone-inquiries.js";

const utf8 = new TextEncoder();
const twiml = (message = "") => new Response(
  "<Response>" + (message ? "<Message>" + message + "</Message>" : "") + "</Response>",
  { headers: { "content-type": "text/xml; charset=utf-8", "cache-control": "no-store" } },
);

async function verify(request, env, form) {
  const signature = request.headers.get("x-twilio-signature") || "";
  if (!/^[A-Za-z0-9+/]{27}=$/.test(signature)) return false;
  const names = [...form.keys()].sort();
  if (new Set(names).size !== names.length) return false;
  const payload = request.url + names.map((name) => name + form.get(name)).join("");
  const key = await crypto.subtle.importKey("raw", utf8.encode(env.TWILIO_AUTH_TOKEN),
    { name: "HMAC", hash: "SHA-1" }, false, ["verify"]);
  return crypto.subtle.verify("HMAC", key, Uint8Array.from(atob(signature), (char) => char.charCodeAt(0)), utf8.encode(payload));
}

export async function onRequestPost({ request, env }) {
  if (!phoneInquiriesConfigured(env)) return json({ error: "Phone replies are unavailable." }, 503);
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) {
    return json({ error: "Invalid request format." }, 415);
  }
  if (Number(request.headers.get("content-length")) > 65_536) return json({ error: "Request too large." }, 413);
  const form = new URLSearchParams(await request.text());
  if (!await verify(request, env, form)) return json({ error: "Invalid webhook signature." }, 403);
  if (form.get("AccountSid") !== env.TWILIO_ACCOUNT_SID ||
      form.get("From") !== env.STUDIO_WHATSAPP_TO || form.get("To") !== env.TWILIO_WHATSAPP_FROM) return twiml();
  try {
    return await forwardStudioReply(env, form)
      ? twiml()
      : twiml("Use WhatsApp Reply on the original website alert and send your answer as text.");
  } catch (error) {
    console.error("Website inquiry reply failed", error.message);
    return json({ error: "Could not deliver the reply." }, 503);
  }
}
