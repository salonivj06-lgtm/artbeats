import { cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { notFound, layout } from "../src/pages.mjs";
import { publicPages, sitemap } from "../src/site-routes.mjs";
import { visibleCatalog, slug } from "../src/site-content.mjs";
import { buildShareCards } from "./share-cards.mjs";
import { buildDisplayImages } from "./display-images.mjs";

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
const indexNowKey = process.env.INDEXNOW_KEY?.trim() || "";
if (indexNowKey && !/^[a-zA-Z0-9-]{8,128}$/.test(indexNowKey)) {
  throw new Error("INDEXNOW_KEY must contain 8 to 128 letters, digits or hyphens.");
}
const stylesheet = await readFile(path("public/assets/style.css"), "utf8");
const photoFraming = [];
if (settings.email && !/^[^\s@"<>]+@[^\s@"<>]+\.[^\s@"<>]+$/.test(settings.email)) {
  throw new Error("Use a valid email address in STUDIO_CONTACT_EMAIL.");
}


const ids = new Set();
for (const item of catalog) {
  if (!slug.test(item.id) || ids.has(item.id)) throw new Error("Artwork IDs must be unique lowercase slugs.");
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
  for (const image of (item.shareImage === undefined ? [item.image] : [item.image, item.shareImage])) {
    if (typeof image !== "string" || !/^\/art\/[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(image) || image.includes("..")) {
      throw new Error("Use a local image under public/art for " + item.id);
    }
  }
  if (item.imageDimensions !== undefined && (!Array.isArray(item.imageDimensions) || item.imageDimensions.length !== 2 ||
      item.imageDimensions.some((dimension) => !Number.isInteger(dimension) || dimension < 1 || dimension > 4096))) {
    throw new Error("Use two positive pixel dimensions up to 4096 for " + item.id);
  }
  if (item.photoInset !== undefined) {
    const inset = item.photoInset;
    if (!Array.isArray(inset) || inset.length !== 4 ||
        inset.some(value => !Number.isFinite(value) || value < 0) ||
        inset[0] + inset[2] >= 100 || inset[1] + inset[3] >= 100) {
      throw new Error("Use four valid photo inset percentages for " + item.id);
    }
    photoFraming.push(`img:is([src="${item.image}"], [data-artwork-image="${item.id}"]) { object-view-box: inset(${inset.map(value => value + "%").join(" ")}); }`);
  }
}
const publicStylesheet = stylesheet + "\n" + photoFraming.join("\n") + "\n";
settings.assetVersion = createHash("sha256")
  .update(publicStylesheet)
  .update(await readFile(path("public/assets/main.js")))
  .update(await readFile(path("public/assets/analytics.js")))
  .update(await readFile(path("public/assets/wall-preview.js")))
  .update(await readFile(path("public/assets/cart.js")))
  .update(await readFile(path("public/assets/share.js")))
  .digest("hex").slice(0, 12);
if (settings.whatsapp && !/^[1-9]\d{6,14}$/.test(settings.whatsapp)) throw new Error("Use a WhatsApp number with its country code and digits only.");
const postIds = new Set();
for (const post of posts) {
  if (!slug.test(post.id) || postIds.has(post.id)) throw new Error("Blog IDs must be unique lowercase slugs.");
  postIds.add(post.id);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(post.date) || !Number.isFinite(Date.parse(post.date))) {
    throw new Error("Use YYYY-MM-DD for the blog date in " + post.id);
  }
  if (!/^\/(?!\/)[a-z0-9/#-]*$/.test(post.ctaUrl || "/")) throw new Error("Use an internal page for the blog link in " + post.id);
}

const display = visibleCatalog(settings, catalog);
for (const item of display.works) {
  await stat(path("public" + item.image));
  if (item.shareImage) await stat(path("public" + item.shareImage));
}
for (const post of posts) {
  if (!post.image && post.coverArtwork && !display.works.some((item) => item.id === post.coverArtwork)) {
    throw new Error(`Blog post "${post.id}" references coverArtwork "${post.coverArtwork}" which is not visible in the live catalog.`);
  }
}
const dist = path("dist/");
await rm(dist, { recursive: true, force: true });
await cp(path("public/"), dist, { recursive: true });
await writeFile(new URL("assets/style.css", dist), publicStylesheet);
await buildDisplayImages(display.works, root, dist);
await buildShareCards(display.works, display.settings, dist);

function gitLastMod(filePath) {
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cs", "--", filePath], {
      cwd: fileURLToPath(root),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : "";
  } catch {
    return "";
  }
}

const coreLastMod = gitLastMod("src/pages.mjs") || gitLastMod("content/studio.json");
const artworksLastMod = gitLastMod("content/artworks.json") || coreLastMod;
const workshopsLastMod = gitLastMod("content/workshops.json") || coreLastMod;
const blogLastMod = gitLastMod("content/blog.json") || coreLastMod;

function resolveLastMod(route, page) {
  if (page.lastmod) return page.lastmod;
  if (route.startsWith("/artwork/")) return artworksLastMod;
  if (route === "/workshops/") return workshopsLastMod;
  if (route === "/blog/") return blogLastMod;
  return coreLastMod;
}

function buildLlmsTxt(settings, works, posts) {
  const originals = works.filter((item) => item.status !== "preview");
  const addr = settings.address
    ? [settings.address.streetAddress, settings.address.addressLocality, `${settings.address.addressRegion} ${settings.address.postalCode}`, settings.address.addressCountry === "IN" ? "India" : settings.address.addressCountry].filter(Boolean).join(", ")
    : "";
  const lines = [
    `# ${settings.name}`,
    "",
    `> Painting studio of ${settings.artist} in Jaipur, Rajasthan, India. Original textured acrylic paintings on canvas, custom commissions, and painting workshops. Inquiries welcomed from across India and internationally.`,
    "",
    "## Studio Facts",
    `- Artist: ${settings.artist} (BVA in Applied Arts student, 5 years painting, ~50 students taught)`,
    `- Website: ${new URL("/", settings.domain).href}`,
    ...(addr ? [`- Address: ${addr} (ask before planning a visit)`] : []),
    ...(settings.whatsapp ? [`- Phone / WhatsApp: +${settings.whatsapp}`] : []),
    ...(settings.email ? [`- Email: ${settings.email}`] : []),
    ...(settings.instagram ? [`- Instagram: https://www.instagram.com/${settings.instagram}/`] : []),
    "- Reply hours: Usually 5–6 p.m. IST",
    "- Ordering: Add available artworks to cart and confirm availability, shipping, and total with Saloni on WhatsApp before payment.",
    "- Custom commissions: 10% studio offer included in quoted price.",
    "",
    "## Key Pages",
    `- [Home & Gallery](${new URL("/", settings.domain).href}): Featured and available original paintings`,
    `- [About](${new URL("/about/", settings.domain).href}): Artist background, studies, and teaching`,
    `- [Commissions](${new URL("/commissions/", settings.domain).href}): Request a custom painting`,
    `- [Paintings for Interior Designers](${new URL("/paintings-for-interior-designers/", settings.domain).href}): Trade & project artwork sourcing`,
    `- [How It Looks on Your Wall](${new URL("/view-on-your-wall/", settings.domain).href}): Browser camera & room photo wall preview`,
    `- [Workshops](${new URL("/workshops/", settings.domain).href}): Upcoming painting classes and sessions`,
    `- [Blog](${new URL("/blog/", settings.domain).href}): Guides on choosing paintings and commissioning portraits`,
    `- [Contact](${new URL("/contact/", settings.domain).href}): WhatsApp, phone, email, and Jaipur studio location`,
  ].filter((line) => line !== null);

  if (originals.length) {
    lines.push("", "## Original Paintings");
    for (const item of originals) {
      const priceLabel = item.price != null ? `INR ${item.price}` : "Price on request";
      const statusLabel = item.status === "available" ? "Available" : item.status === "reserved" ? "Reserved" : "Sold";
      lines.push(`- [${item.title}](${new URL(`/artwork/${item.id}/`, settings.domain).href}): ${item.category}, ${item.medium}${item.size ? `, ${item.size}` : ""} — ${statusLabel}${item.status === "available" ? ` (${priceLabel})` : ""}. ${item.description}`);
    }
  }

  if (posts.length) {
    lines.push("", "## Blog Guides");
    for (const post of posts) {
      lines.push(`- [${post.title}](${new URL(`/blog/${post.id}/`, settings.domain).href}): ${post.summary}`);
    }
  }

  return lines.join("\n") + "\n";
}

const pages = [
  ...publicPages({ ...display, posts, events }),
  ["/404.html", notFound()],
];
for (const [route, page] of pages) {
  if (!page.noIndex && !page.lastmod) page.lastmod = resolveLastMod(route, page) || undefined;
  const target = new URL(route.slice(1) + (route.endsWith(".html") ? "" : "index.html"), dist);
  await mkdir(new URL(".", target), { recursive: true });
  await writeFile(target, layout(display.settings, page, route));
}

await writeFile(new URL("sitemap.xml", dist), sitemap(pages, settings));
await writeFile(new URL("llms.txt", dist), buildLlmsTxt(display.settings, display.works, posts));
await writeFile(new URL("robots.txt", dist), "User-agent: *\nDisallow: /studio/\nDisallow: /api/\nDisallow: /cdn-cgi/\nSitemap: " + new URL("sitemap.xml", settings.domain) + "\n");
if (indexNowKey) await writeFile(new URL(indexNowKey + ".txt", dist), indexNowKey);
console.log("Built " + pages.length + " pages in " + fileURLToPath(dist));
