import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const dist = join(process.cwd(), "dist");
const types = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".webp":"image/webp", ".jpg":"image/jpeg", ".png":"image/png", ".woff2":"font/woff2", ".ico":"image/x-icon", ".webmanifest":"application/manifest+json" };
const srv = http.createServer(async (req, res) => {
  const p = new URL(req.url, "http://127.0.0.1").pathname;
  const f = join(dist, p.endsWith("/") ? p + "index.html" : p);
  try {
    const data = await readFile(f);
    res.writeHead(200, { "content-type": types[extname(f)] || "application/octet-stream" });
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
srv.listen(8799, "127.0.0.1");
console.log("Serving on 8799");
setTimeout(() => process.exit(0), 60000);
