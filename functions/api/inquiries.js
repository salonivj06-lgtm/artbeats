import { body, configured, json, requestIdPattern, sameOrigin, senderHash } from "../../src/inbox.js";
import { alertStudio, phoneInquiriesConfigured } from "../../src/phone-inquiries.js";

const kinds = new Set(["general", "purchase", "commission", "workshop"]);
const commissionTypes = new Set(["Botanical / floral", "Landscape / seascape", "Abstract", "Portrait", "Something else"]);
const limits = { commissionType: 80, size: 100, budget: 100, date: 10, galleryReference: 180, references: 800 };
const emailPattern = /^[^@\s\u0000-\u001f\u007f]+@[^@\s\u0000-\u001f\u007f.]+(?:\.[^@\s\u0000-\u001f\u007f.]+)+$/;
const clean = (value) => typeof value === "string" ? value.trim() : "";

export async function onRequestPost({ request, env, waitUntil }) {
  if (!sameOrigin(request)) return json({ error: "This form only accepts requests from the studio website." }, 403);
  const input = await body(request);
  if (!input) return json({ error: "Couldn’t read the form. Please check the fields and try again." }, 400);
  if (input.website) return json({ ok: true }, 202);
  if (!configured(env)) {
    return json({ error: "The website inbox is being set up. Please contact Saloni on WhatsApp for now." }, 503);
  }

  const { requestId } = input;
  const faq = input.kind === "faq";
  const kind = faq ? "general" : input.kind;
  const name = clean(input.name);
  const email = clean(input.email);
  const subject = faq ? "Website FAQ question" : clean(input.subject) || (kind === "commission" ? "Custom painting request" : "");
  const message = clean(input.message);
  if (!requestIdPattern.test(requestId) || !kinds.has(kind) || !name || name.length > 100 ||
      email.length > 254 || !emailPattern.test(email) || subject.length > 180 || !message || message.length > (faq ? 500 : 2500)) {
    return json({ error: "Enter your name, a valid email address, and a message within the form limits." }, 400);
  }

  const details = faq ? { faq: true, publishFaq: input.publishFaq === "yes" } : {};
  const phoneAlerts = Boolean(waitUntil && phoneInquiriesConfigured(env));
  if (phoneAlerts) details.phoneAlertQueued = true;
  if (kind === "commission") {
    if (!commissionTypes.has(input.commissionType)) return json({ error: "Choose a type of painting." }, 400);
    for (const [key, max] of Object.entries(limits)) {
      const value = clean(input[key]);
      if (value.length > max || (key === "date" && value && !/^\d{4}-\d{2}-\d{2}$/.test(value))) {
        return json({ error: "Check the commission details and try again." }, 400);
      }
      if (value) details[key] = value;
    }
  }

  try {
    const sender = await senderHash(request, env.STUDIO_ADMIN_TOKEN);
    const result = await env.STUDIO_DB.prepare(`
      INSERT OR IGNORE INTO inquiries (id, kind, name, email, subject, message, details, sender_hash)
      SELECT ?, ?, ?, ?, ?, ?, ?, ?
      WHERE (
        SELECT count(*) FROM inquiries
        WHERE sender_hash = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-15 minutes')
      ) < 8
    `).bind(requestId, kind, name, email, subject, message, JSON.stringify(details), sender, sender).run();
    if (!result.meta.changes) {
      const prior = await env.STUDIO_DB.prepare("SELECT id FROM inquiries WHERE id = ? AND sender_hash = ?").bind(requestId, sender).first();
      if (!prior) return json({ error: "Too many recent messages. Please wait a few minutes or use WhatsApp." }, 429);
    }
    if (phoneAlerts) {
      waitUntil(alertStudio(env, requestId).catch((error) => {
        console.error("Website inquiry alert failed", error.message);
      }));
    }
    return json({ ok: true }, 202);
  } catch {
    return json({ error: "The website inbox is temporarily unavailable. Please try again or use WhatsApp." }, 503);
  }
}
