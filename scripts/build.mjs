import { cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { artworkPage, home, prints, wallPreview, commission, workshops, contact, blog, blogPost, studio, privacy, notFound, layout } from "../src/pages.mjs";

const root = new URL("../", import.meta.url);
const path = (name) => new URL(name, root);
const read = async (name) => JSON.parse(await readFile(path(name), "utf8"));
const [settings, catalog, events, posts] = await Promise.all([
  read("content/studio.json"),
  read("content/artworks.json"),
  read("content/workshops.json"),
  read("content/blog.json"),
]);
settings.email = process.env.STUDIO_CONTACT_EMAIL?.trim() || "";
if (process.env.CF_PAGES_BRANCH === "main" && (process.env.STUDIO_ADMIN_TOKEN?.length ?? 0) < 32) {
  console.warn(process.env.STUDIO_ADMIN_TOKEN
    ? "Studio inbox configuration: STUDIO_ADMIN_TOKEN needs at least 32 characters."
    : "Studio inbox configuration: STUDIO_ADMIN_TOKEN is missing from the production build environment.");
}
settings.assetVersion = createHash("sha256")
  .update(await readFile(path("public/assets/style.css")))
  .update(await readFile(path("public/assets/main.js")))
  .update(await readFile(path("public/assets/analytics.js")))
  .update(await readFile(path("public/assets/wall-preview.js")))
  .digest("hex").slice(0, 12);
if (settings.email && !/^[^\s@"<>]+@[^\s@"<>]+\.[^\s@"<>]+$/.test(settings.email)) {
  throw new Error("Use a valid email address in STUDIO_CONTACT_EMAIL.");
}

const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ids = new Set();
for (const item of catalog) {
  if (!idPattern.test(item.id) || ids.has(item.id)) throw new Error("Artwork IDs must be unique lowercase slugs.");
  ids.add(item.id);
  if (!["available", "reserved", "sold", "preview"].includes(item.status)) throw new Error("Invalid availability for " + item.id);
  if (item.price != null && (!Number.isFinite(item.price) || item.price <= 0)) throw new Error("Invalid price for " + item.id);
  if (item.prints !== undefined && !Array.isArray(item.prints)) throw new Error("Use an array of print sizes and prices for " + item.id);
  if (item.status === "preview" && item.prints?.length) throw new Error("Prints must use an original painting, not a preview: " + item.id);
  const printSizes = new Set();
  for (const variant of item.prints ?? []) {
    const size = typeof variant?.size === "string" ? variant.size.trim() : "";
    if (!size || printSizes.has(size.toLowerCase()) || !Number.isFinite(variant.price) || variant.price <= 0) {
      throw new Error("Each print option needs a unique size and a positive price for " + item.id);
    }
    variant.size = size;
    printSizes.add(size.toLowerCase());
  }
  if (!/^\/art\/[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(item.image) || item.image.includes("..")) {
    throw new Error("Use a local image under public/art for " + item.id);
  }
  if (item.status !== "preview" || settings.previewArt) await stat(path("public" + item.image));
}
if (settings.whatsapp && !/^[1-9]\d{6,14}$/.test(settings.whatsapp)) throw new Error("Use a WhatsApp number with its country code and digits only.");
const postIds = new Set();
for (const post of posts) {
  if (!idPattern.test(post.id) || postIds.has(post.id)) throw new Error("Blog IDs must be unique lowercase slugs.");
  postIds.add(post.id);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(post.date) || !Number.isFinite(Date.parse(post.date))) {
    throw new Error("Use YYYY-MM-DD for the blog date in " + post.id);
  }
  if (!/^\/(?!\/)[a-z0-9/#-]*$/.test(post.ctaUrl || "/")) throw new Error("Use an internal page for the blog link in " + post.id);
}

const works = catalog.filter((item) => settings.previewArt || item.status !== "preview");
const dist = path("dist/");
await rm(dist, { recursive: true, force: true });
await cp(path("public/"), dist, { recursive: true });

const pages = [
  ["", home(settings, works, posts)],
  ["prints/", prints(settings, works)],
  ["view-on-your-wall/", wallPreview(works)],
  ["commissions/", commission(works)],
  ["workshops/", workshops(events)],
  ["contact/", contact(works, settings)],
  ["blog/", blog(posts, works)],
  ["studio/", studio()],
  ["privacy/", privacy()],
  ["404.html", notFound()],
  ...works.map((item) => ["artwork/" + item.id + "/", artworkPage(settings, item, works)]),
  ...posts.map((post) => ["blog/" + post.id + "/", blogPost(post, works)]),
];
for (const [route, page] of pages) {
  const target = new URL(route.endsWith(".html") ? route : route + "index.html", dist);
  await mkdir(new URL(".", target), { recursive: true });
  await writeFile(target, layout(settings, page, "/" + route));
}

const indexable = pages.filter(([, page]) => !page.noIndex);
const sitemap = indexable.map(([route, page]) =>
  "  <url><loc>" + new URL(route, settings.domain) + "</loc>" +
  (page.lastmod ? "<lastmod>" + page.lastmod + "</lastmod>" : "") +
  "</url>"
).join("\n");
await writeFile(new URL("sitemap.xml", dist), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + sitemap + "\n</urlset>\n");
await writeFile(new URL("robots.txt", dist), "User-agent: *\nDisallow: /studio/\nDisallow: /api/\nSitemap: " + new URL("sitemap.xml", settings.domain) + "\n");
console.log("Built " + pages.length + " pages in " + fileURLToPath(dist));
