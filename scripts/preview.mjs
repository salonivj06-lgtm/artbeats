import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { Readable } from "node:stream";
import { extname } from "node:path";
import { onRequestPost } from "../functions/api/inquiries.js";
import { onRequest as studio } from "../functions/api/studio/inquiries.js";
import { faqEntries, publishedFaq } from "../src/faq.mjs";

const port = Number(process.env.ART_PREVIEW_PORT || 8788);
const origin = "http://127.0.0.1:" + port;
const dist = new URL("../dist/", import.meta.url);
const database = new DatabaseSync(":memory:");
database.exec(await readFile(new URL("../migrations/0001_inbox.sql", import.meta.url), "utf8"));
const env = {
  STUDIO_ADMIN_TOKEN: randomBytes(24).toString("hex"),
  STUDIO_DB: {
    prepare(sql) {
      const statement = database.prepare(sql);
      return {
        bind(...args) {
          return {
            run: () => ({ meta: statement.run(...args) }),
            first: () => statement.get(...args),
            all: () => ({ results: statement.all(...args) }),
          };
        },
      };
    },
  },
};
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
};
const headerText = await readFile(new URL("_headers", dist), "utf8");
const [firstRule] = headerText.trim().split(/\r?\n(?=\/)/);
const publicHeaders = Object.fromEntries(firstRule.split(/\r?\n/).slice(1).map((line) => {
  const separator = line.indexOf(":");
  return [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
}));

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    const pathname = url.pathname;
    if (pathname.startsWith("/api/")) {
      const hasBody = req.method !== "GET" && req.method !== "HEAD";
      const request = new Request(url, {
        method: req.method, headers: req.headers, body: hasBody ? Readable.toWeb(req) : undefined, duplex: "half",
      });
      const handler = pathname === "/api/studio/inquiries" ? studio : pathname === "/api/inquiries" && req.method === "POST" ? onRequestPost : null;
      const result = handler ? await handler({ request, env }) : new Response(null, { status: 404 });
      res.writeHead(result.status, Object.fromEntries(result.headers));
      res.end(await result.text());
      return;
    }
    if (!["GET", "HEAD"].includes(req.method)) {
      res.writeHead(405).end();
      return;
    }
    const relativePath = pathname.replace(/^\/+/, "");
    const file = new URL(relativePath + (extname(relativePath) ? "" : (relativePath.endsWith("/") || !relativePath ? "" : "/") + "index.html"), dist);
    const allowed = file.href.startsWith(dist.href) && !relativePath.startsWith("_");
    let content = allowed ? await readFile(file).catch(() => null) : null;
    if (content && pathname === "/") {
      const entries = faqEntries(await publishedFaq(env.STUDIO_DB));
      content = content.toString().replace("<div data-published-faq></div>", () => `<div data-published-faq>${entries}</div>`);
    }
    res.writeHead(content ? 200 : 404, {
      ...publicHeaders,
      "content-type": content ? contentTypes[extname(file.pathname)] || "application/octet-stream" : contentTypes[".html"],
      "cache-control": "no-store",
      ...(pathname.startsWith("/studio") ? { "x-robots-tag": "noindex, nofollow" } : {}),
    });
    res.end(req.method === "HEAD" ? undefined : (content || await readFile(new URL("404.html", dist))));
  } catch {
    if (!res.headersSent) res.writeHead(400);
    res.end("This request could not be handled.");
  }
}).listen(port, "127.0.0.1", () => {
  console.log("Preview: " + origin);
  console.log("Local-only inbox key: " + env.STUDIO_ADMIN_TOKEN);
  console.log("Use test details. Preview inquiries are cleared when this process stops.");
});
