import { authorized, body, configured, json, requestIdPattern, sameOrigin } from "../../../src/inbox.js";

const pageSize = 25;
const fields = "id, kind, name, email, subject, message, details, created_at, read_at";

export async function onRequest({ request, env }) {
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
