import { cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { artworkPage, home, commission, workshops, contact, studio, privacy, notFound, layout } from "../src/pages.mjs";

const root = new URL("../", import.meta.url);
const path = (name) => new URL(name, root);
const read = async (name) => JSON.parse(await readFile(path(name), "utf8"));
const [settings, catalog, events] = await Promise.all([
  read("content/studio.json"),
  read("content/artworks.json"),
  read("content/workshops.json"),
]);

const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ids = new Set();
for (const item of catalog) {
  if (!idPattern.test(item.id) || ids.has(item.id)) throw new Error("Artwork IDs must be unique lowercase slugs.");
  ids.add(item.id);
  if (!["available", "reserved", "sold", "preview"].includes(item.status)) throw new Error("Invalid availability for " + item.id);
  if (item.price != null && (!Number.isFinite(item.price) || item.price <= 0)) throw new Error("Invalid price for " + item.id);
  if (!/^\/art\/[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(item.image) || item.image.includes("..")) {
    throw new Error("Use a local image under public/art for " + item.id);
  }
  if (item.status !== "preview" || settings.previewArt) await stat(path("public" + item.image));
}
if (settings.whatsapp && !/^[1-9]\d{6,14}$/.test(settings.whatsapp)) throw new Error("Use a WhatsApp number with its country code and digits only.");

const works = catalog.filter((item) => settings.previewArt || item.status !== "preview");
const dist = path("dist/");
await rm(dist, { recursive: true, force: true });
await cp(path("public/"), dist, { recursive: true });

const pages = [
  ["", home(settings, works)],
  ["commissions/", commission(works)],
  ["workshops/", workshops(events)],
  ["contact/", contact(works, settings)],
  ["studio/", studio()],
  ["privacy/", privacy()],
  ["404.html", notFound()],
  ...works.map((item) => ["artwork/" + item.id + "/", artworkPage(settings, item)]),
];
for (const [route, page] of pages) {
  const target = new URL(route.endsWith(".html") ? route : route + "index.html", dist);
  await mkdir(new URL(".", target), { recursive: true });
  await writeFile(target, layout(settings, page, "/" + route));
}

const indexable = pages.filter(([, page]) => !page.noIndex);
const sitemap = indexable.map(([route]) => "  <url><loc>" + new URL(route, settings.domain) + "</loc></url>").join("\n");
await writeFile(new URL("sitemap.xml", dist), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + sitemap + "\n</urlset>\n");
await writeFile(new URL("robots.txt", dist), "User-agent: *\nDisallow: /studio/\nDisallow: /api/\nSitemap: " + new URL("sitemap.xml", settings.domain) + "\n");
console.log("Built " + pages.length + " pages in " + fileURLToPath(dist));
