import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { Readable } from "node:stream";
import { extname } from "node:path";
import { onRequestPost } from "../functions/api/inquiries.js";
import { onRequest as studio } from "../functions/api/studio/inquiries.js";
import { quoteCart } from "../src/cart.mjs";
import { onRequest as account, readAccount } from "../src/account.mjs";
import catalog from "../content/artworks.json" with { type: "json" };
import settings from "../content/studio.json" with { type: "json" };
import { faqEntries, publishedFaq } from "../src/faq.mjs";

const port = Number(process.env.ART_PREVIEW_PORT || 8788);
const origin = "http://127.0.0.1:" + port;
const dist = new URL("../dist/", import.meta.url);
const database = new DatabaseSync(":memory:");
database.exec(await readFile(new URL("../migrations/0001_inbox.sql", import.meta.url), "utf8"));
database.exec(await readFile(new URL("../migrations/0004_customer_accounts.sql", import.meta.url), "utf8"));
database.exec(await readFile(new URL("../migrations/0005_customer_otp.sql", import.meta.url), "utf8"));
database.exec(await readFile(new URL("../migrations/0006_shopper_greeting.sql", import.meta.url), "utf8"));
const env = {
  STUDIO_ADMIN_TOKEN: randomBytes(24).toString("hex"),
  CUSTOMER_OTP_SECRET: randomBytes(32).toString("hex"),
  CART_COUPONS: process.env.CART_COUPONS,
  previewSendCode: (email, code) => console.log(`Local-only sign-in code for ${email}: ${code}`),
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
  ".woff2": "font/woff2",
  ".avif": "image/avif",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
};
const headerText = await readFile(new URL("_headers", dist), "utf8");
const headerRules = headerText.trim().split(/\r?\n(?=\/)/).map((block) => block.split(/\r?\n/));

function headersFor(pathname) {
  const headers = {};
  for (const [path, ...directives] of headerRules) {
    const matches = path.endsWith("*") ? pathname.startsWith(path.slice(0, -1)) : path === pathname;
    if (!matches) continue;
    for (const directive of directives.map((line) => line.trim()).filter(Boolean)) {
      if (directive.startsWith("! ")) {
        delete headers[directive.slice(2).toLowerCase()];
      } else {
        const separator = directive.indexOf(":");
        const name = directive.slice(0, separator).toLowerCase();
        const value = directive.slice(separator + 1).trim();
        headers[name] = headers[name] ? headers[name] + ", " + value : value;
      }
    }
  }
  return headers;
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    const pathname = url.pathname;
    if (pathname.startsWith("/api/")) {
      const hasBody = req.method !== "GET" && req.method !== "HEAD";
      const request = new Request(url, {
        method: req.method, headers: req.headers, body: hasBody ? Readable.toWeb(req) : undefined, duplex: "half",
      });
      const handlers = {
        "/api/studio/inquiries": studio,
        "/api/inquiries": req.method === "POST" ? onRequestPost : null,
        "/api/cart": req.method === "POST" ? () => quoteCart(request, settings, catalog, env.CART_COUPONS, () => readAccount(request, env)) : null,
        "/api/account": account,
      };
      const handler = handlers[pathname];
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
      ...headersFor(pathname.endsWith("/") || extname(pathname) ? pathname : pathname + "/"),
      "content-type": content ? contentTypes[extname(file.pathname)] || "application/octet-stream" : contentTypes[".html"],
      "cache-control": "no-store",
    });
    res.end(req.method === "HEAD" ? undefined : (content || await readFile(new URL("404.html", dist))));
  } catch {
    if (!res.headersSent) res.writeHead(400);
    res.end("This request could not be handled.");
  }
}).listen(port, "127.0.0.1", () => {
  console.log("Preview: " + origin);
  console.log("Local-only inbox key: " + env.STUDIO_ADMIN_TOKEN);
  console.log("Use test details. Preview inquiries and accounts are cleared when this process stops.");
});
