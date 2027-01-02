import { authorized, body, configured, json, requestIdPattern, sameOrigin } from "../../../src/inbox.js";
import { purgeHomepageCache } from "../../../src/faq.mjs";

const pageSize = 25;
const fields = "id, kind, name, email, subject, message, details, created_at, read_at";

export async function onRequest({ request, env, waitUntil }) {
  if (!configured(env)) return json({ error: "Connect the Cloudflare D1 binding and configure the studio access key." }, 503);
  if (!sameOrigin(request) || !await authorized(request, env.STUDIO_ADMIN_TOKEN)) {
    return json({ error: "Enter a valid studio access key." }, 401);
  }
  if (request.method !== "GET" && request.method !== "PATCH") {
    return json({ error: "This action is unavailable." }, 405);
  }

  try {
    if (request.method === "PATCH") {
      const input = await body(request);
      if (!input || !requestIdPattern.test(input.id)) return json({ error: "Invalid message reference." }, 400);
      if (input.faqAction === "publish" || input.faqAction === "unpublish") {
        const publishing = input.faqAction === "publish";
        const question = typeof input.question === "string" ? input.question.trim() : "";
        const answer = typeof input.answer === "string" ? input.answer.trim() : "";
        if (publishing && (!question || question.length > 500 || !answer || answer.length > 2000)) {
          return json({ error: "Enter a public question and answer within the form limits." }, 400);
        }
        const query = publishing
          ? env.STUDIO_DB.prepare(`UPDATE inquiries SET details = json_set(details, '$.publicQuestion', ?, '$.publicAnswer', ?)
              WHERE id = ? AND json_extract(details, '$.faq') = 1
              AND json_type(details, '$.publishFaq') IS NOT 'false'`).bind(question, answer, input.id)
          : env.STUDIO_DB.prepare(`UPDATE inquiries SET details = json_remove(details, '$.publicQuestion', '$.publicAnswer')
              WHERE id = ? AND json_extract(details, '$.faq') = 1`).bind(input.id);
        const result = await query.run();
        if (!result.meta.changes) return json({ error: "This FAQ question is unavailable for that action." }, 404);
        await purgeHomepageCache(request, waitUntil);
        return json({ ok: true });
      }
      const result = await env.STUDIO_DB.prepare(`
        UPDATE inquiries SET read_at = coalesce(read_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
        WHERE id = ?
      `).bind(input.id).run();
      return result.meta.changes ? json({ ok: true }) : json({ error: "Message no longer exists." }, 404);
    }

    const before = new URL(request.url).searchParams.get("before");
    if (before && !requestIdPattern.test(before)) return json({ error: "Invalid inbox page." }, 400);
    const query = before
      ? env.STUDIO_DB.prepare(`SELECT ${fields} FROM inquiries
          WHERE (created_at, id) < (SELECT created_at, id FROM inquiries WHERE id = ?)
          ORDER BY created_at DESC, id DESC LIMIT ?`).bind(before, pageSize + 1)
      : env.STUDIO_DB.prepare(`SELECT ${fields} FROM inquiries ORDER BY created_at DESC, id DESC LIMIT ?`).bind(pageSize + 1);
    const { results } = await query.all();
    const inquiries = results.slice(0, pageSize).map((row) => ({ ...row, details: JSON.parse(row.details) }));
    return json({ inquiries, next: results.length > pageSize ? inquiries.at(-1).id : null });
  } catch {
    return json({ error: "The inbox could not connect to its database. Check the D1 binding and schema." }, 503);
  }
}
