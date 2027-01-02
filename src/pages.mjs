import { faqEntries } from "./faq.mjs";
import { artworkDiscount, listPrice } from "./pricing.mjs";
import { sharePreviewPath, sharePreviewSize } from "./share-preview.mjs";
import { cartThumbnail } from "./site-content.mjs";

const esc = (value = "") => String(value).replace(/[&<>"']/g, (char) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

const studioGreeting = "Hello Saloni,\nI’m interested in your artwork and would like to learn more about your collection.\nCould you please share which pieces are currently available?";
const replyHours = "Saloni usually replies between 5 and 6 p.m. IST.";

const whatsapp = (settings, message = studioGreeting) => settings.whatsapp
  ? "https://wa.me/" + settings.whatsapp + "?text=" + encodeURIComponent(message)
  : "/contact/";
const chatLink = (url, label, className = "button primary") =>
  '<a class="' + className + '" href="' + esc(url) + '"' +
  (url.startsWith("https://wa.me/") ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" + esc(label) + "</a>";
const floatingChat = (settings) => `<a class="whatsapp-float" href="${esc(whatsapp(settings))}" target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp" title="Chat on WhatsApp">
  <svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path d="M20.9 11.8a9 9 0 0 1-13.2 8l-4.6 1.3 1.2-4.5a9 9 0 1 1 16.6-4.8Z"/>
    <path fill="currentColor" stroke="none" d="M8.3 7.1c.4-.4 1-.4 1.3.2l.9 1.8c.2.4-.1.7-.6 1.2-.2.2-.2.4 0 .7a8.2 8.2 0 0 0 3.3 2.9c.3.2.5.1.7-.1l.8-1c.2-.2.5-.2.8-.1l1.8.9c.4.2.5.4.4.8-.2 1.3-1.2 2-2.4 1.9-2.1-.2-4.2-1.5-5.7-3.1C8.4 12 7.4 10.5 7.4 9.1c0-.9.4-1.6.9-2Z"/>
  </svg>
</a>`;
const instagramLink = (handle) =>
  `<a href="https://www.instagram.com/${encodeURIComponent(handle)}/">@${esc(handle)}</a>`;
const phoneLink = (number) => {
  const display = number.replace(/^(91)(\d{5})(\d{5})$/, "$1 $2 $3");
  return `<a href="tel:+${esc(number)}">+${esc(display)}</a>`;
};
const studioAddress = ({ streetAddress, addressLocality, addressRegion, postalCode }) =>
  [streetAddress, addressLocality, [addressRegion, postalCode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
const mapsUrl = (address) =>
  "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([studioAddress(address), address.addressCountry === "IN" ? "India" : address.addressCountry].filter(Boolean).join(", "));
const artworkUrl = (item) => "/artwork/" + item.id + "/";
const printUrl = (item) => "/prints/#" + item.id;
const wallPath = "/view-on-your-wall/";
const interiorsPath = "/paintings-for-interior-designers/";
const artistPath = "/about/";
const artistPhoto = "/assets/saloni-vijay-portrait.jpg";
const artistPhotoAlt = "Saloni Vijay smiling in a burgundy dress.";
const artistPortrait = (lazy = false) => `<picture><source type="image/webp" srcset="/assets/saloni-vijay-portrait-400.webp 400w, /assets/saloni-vijay-portrait-800.webp 800w" sizes="(max-width: 800px) 84vw, 360px"><img class="artist-portrait" src="${artistPhoto}" alt="${artistPhotoAlt}" width="1080" height="1440" decoding="async"${lazy ? ' loading="lazy"' : ""}></picture>`;
const wallUrl = (item, variantIndex) => wallPath + "?artwork=" + item.id +
  (variantIndex === undefined ? "" : "&print=" + (variantIndex + 1));
const wallTitle = "How It Looks on Your Wall";
const sampleWall = "/assets/gallery-wall.webp";
function artworkImage(item, { alt = item.alt, sizes, priority = false, hidden = false } = {}) {
  const { xs, small, large } = item.displayImage || {};
  const candidates = [];
  if (xs?.width) candidates.push(`${xs.src} ${xs.width}w`);
  if (small?.width && small.width !== xs?.width) candidates.push(`${small.src} ${small.width}w`);
  if (large?.width && large.width > (small?.width || 0)) candidates.push(`${large.src} ${large.width}w`);
  const variants = sizes && candidates.length > 1
    ? ` srcset="${candidates.join(", ")}" sizes="${sizes}"` : "";
  return `<img src="${esc(small?.src || item.image)}"${variants} alt="${esc(alt)}" width="${small?.width || 600}" height="${small?.height || 650}" data-artwork-image="${esc(item.id)}" ${priority ? 'fetchpriority="high"' : 'loading="lazy" decoding="async" fetchpriority="low"'}${hidden ? ' aria-hidden="true"' : ""}>`;
}
const postUrl = (post) => "/blog/" + post.id + "/";
const contactUrl = (key, value) => "/contact/?" + key + "=" + encodeURIComponent(value);
const dateLabel = (date) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(date));
const money = (amount, currency = "INR") => new Intl.NumberFormat("en-IN", {
  style: "currency", currency, maximumFractionDigits: 2,
}).format(amount);
const salePrice = (amount, currency) => amount == null ? "Price on request" :
  `<del class="list-price">${esc(money(listPrice(amount), currency))}</del> <strong>${esc(money(amount, currency))}</strong> <small class="sale-rate">${artworkDiscount}% off</small>`;
const availability = { preview: "Preview artwork", available: "Available", reserved: "Reserved", sold: "Sold" };
const sampleNotice = "The artwork shown in this preview is illustrative. Saloni’s original paintings will be added here.";
const navigation = [["/commissions/", "Commissions"], ["/workshops/", "Workshops"], [artistPath, "About"], ["/blog/", "Blog"], ["/contact/", "Contact"]];
const cartButton = (item, size = "", className = "primary") =>
  `<button type="button" class="button ${className}" data-add-artwork="${esc(item.id)}" data-print-size="${esc(size)}" aria-label="Add ${esc(item.title + (size ? " · " + size : ""))} to cart">Add to cart</button>`;

function collectionLinks(current) {
  const originals = current === "/" || current.startsWith("/artwork/");
  return `<a href="/#gallery"${originals ? ' aria-current="location"' : ""}>Original Paintings</a>
    <a href="/prints/"${current === "/prints/" ? ' aria-current="page"' : ""}>Prints</a>
    <a href="${wallPath}"${current === wallPath ? ' aria-current="page"' : ""}>${wallTitle}</a>`;
}

function navLinks(current) {
  const parent = current.startsWith("/blog/") ? "/blog/" : current;
  return navigation.map(([href, name]) =>
    '<a href="' + href + '"' + (href === parent ? ' aria-current="' + (href === current ? "page" : "location") + '"' : "") + ">" + name + "</a>").join("");
}

function buildStructuredData(settings, page, route, canonical, ogImage) {
  if (page.noIndex) return "";
  const homeUrl = new URL("/", settings.domain).href;
  const logoUrl = new URL("/assets/logo.png", settings.domain).href;
  const websiteId = homeUrl + "#website";
  const orgId = homeUrl + "#organization";
  const personId = homeUrl + "#person";
  const logoId = homeUrl + "#logo";
  const sameAs = settings.instagram ? [`https://www.instagram.com/${encodeURIComponent(settings.instagram)}/`] : [];
  const contactPoint = {
    "@type": "ContactPoint",
    contactType: "sales",
    availableLanguage: ["English", "Hindi"],
    ...(settings.whatsapp ? { telephone: `+${settings.whatsapp}` } : {}),
    ...(settings.email ? { email: settings.email } : {}),
  };

  const graph = [
    {
      "@type": ["Organization", "ArtGallery"],
      "@id": orgId,
      name: settings.name,
      alternateName: ["Art Beats by Saloni", "Arbits"],
      url: homeUrl,
      logo: {
        "@type": "ImageObject",
        "@id": logoId,
        url: logoUrl,
        contentUrl: logoUrl,
        width: 608,
        height: 608,
        caption: `${settings.name} logo`,
      },
      image: { "@id": logoId },
      founder: { "@id": personId },
      priceRange: "₹₹",
      areaServed: [
        { "@type": "City", name: settings.address?.addressLocality || "Jaipur" },
        { "@type": "Country", name: "India" },
        "Worldwide",
      ],
      ...(settings.whatsapp ? { telephone: `+${settings.whatsapp}` } : {}),
      ...(sameAs.length ? { sameAs } : {}),
      ...(settings.whatsapp || settings.email ? { contactPoint } : {}),
      ...(settings.address ? { address: { "@type": "PostalAddress", ...settings.address }, hasMap: mapsUrl(settings.address) } : {}),
    },
    {
      "@type": "Person",
      "@id": personId,
      name: settings.artist,
      jobTitle: "Artist",
      image: new URL(artistPhoto, settings.domain).href,
      knowsAbout: ["Acrylic Painting", "Textured Canvas Art", "Portrait Commissions", "Botanical Art", "Devotional Paintings"],
      url: new URL(artistPath, settings.domain).href,
      worksFor: { "@id": orgId },
    },
    {
      "@type": "WebSite",
      "@id": websiteId,
      url: homeUrl,
      name: settings.name,
      alternateName: ["Art Beats by Saloni", "Arbits"],
      description: "The painting studio of Saloni Vijay, offering original art, custom paintings and artwork inquiries for interior design projects in India and internationally.",
      publisher: { "@id": orgId },
      inLanguage: "en",
    },
  ];

  if (route !== "/") {
    const items = [{ "@type": "ListItem", position: 1, name: "Home", item: homeUrl }];
    if (route.startsWith("/blog/") && route !== "/blog/") {
      items.push({ "@type": "ListItem", position: 2, name: "Blog", item: new URL("/blog/", settings.domain).href });
    } else if (route.startsWith("/artwork/")) {
      items.push({ "@type": "ListItem", position: 2, name: "Gallery", item: homeUrl + "#gallery" });
    }
    items.push({ "@type": "ListItem", position: items.length + 1, name: page.title || settings.name, item: canonical.href });
    graph.push({ "@type": "BreadcrumbList", itemListElement: items });
  }

  if (page.schema) {
    const extras = Array.isArray(page.schema) ? page.schema : [page.schema];
    for (const extra of extras) {
      graph.push(extra({ settings, canonical, ogImage, orgId, personId, websiteId }));
    }
  }

  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
  return `<script type="application/ld+json">${json}</script>`;
}

function resolvePageTitle(settings, page) {
  if (page.type === "home") return settings.name + " | Original Paintings Jaipur";
  const full = page.title + " | " + settings.name;
  if (full.length <= 60) return full;
  const shortBrand = settings.name.replace(/ by .+$/i, "");
  const compact = page.title + " | " + shortBrand;
  return compact.length <= 60 ? compact : page.title;
}

function clampMeta(text = "", max = 155) {
  const clean = String(text).replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return (space > 100 ? cut.slice(0, space) : cut).replace(/[,:;—–-]+$/, "") + "…";
}

export function layout(settings, page, route) {
  const title = resolvePageTitle(settings, page);
  const metaDesc = clampMeta(page.metaDescription || page.description);
  const canonical = new URL(route, settings.domain);
  const ogImage = new URL(page.shareImage || page.image || (settings.previewArt ? "/art/studio-hero.webp" : "/assets/logo.png"), settings.domain);
  const ogImageDims = page.type === "artwork"
    ? { width: sharePreviewSize, height: sharePreviewSize, type: "image/jpeg" }
    : page.ogImageDims || (ogImage.pathname === "/assets/logo.png" ? { width: 608, height: 608, type: "image/png" } : ogImage.pathname === artistPhoto ? { width: 1080, height: 1440, type: "image/jpeg" } : null);
  const ogType = page.ogType || "website";
  const wordmark = `<span>${esc(settings.name.replace(/ by .+$/i, ""))} <i>by ${esc(settings.artist)}</i></span>`;
  const assetVersion = settings.assetVersion ? `?v=${encodeURIComponent(settings.assetVersion)}` : "";
  const structuredData = buildStructuredData(settings, page, route, canonical, ogImage);
  const accountLink = (placement) => `<a class="button outline ${placement}" href="/account/?next=${encodeURIComponent(route)}"${route === "/account/" ? ' aria-current="page"' : ""} data-account-link><span data-account-label>Log in / Sign up</span></a>`;
  const preloadHero = page.preloadHero
    ? `<link rel="preload" as="image" href="${esc(page.preloadHero.href)}"${page.preloadHero.srcset ? ` imagesrcset="${esc(page.preloadHero.srcset)}" imagesizes="${esc(page.preloadHero.sizes)}"` : ""} fetchpriority="high">`
    : "";
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  ${page.type !== "studio" && page.type !== "account" && route !== "/404.html" ? `<script defer src="/assets/analytics.js${assetVersion}"></script>` : ""}
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <meta name="theme-color" content="#171817">
  <title>${esc(title)}</title>
  <meta name="author" content="${esc(settings.artist)}">
  <meta name="description" content="${esc(metaDesc)}">
  ${page.noIndex ? '<meta name="robots" content="noindex, nofollow">' : '<meta name="robots" content="index, follow, max-image-preview:large">\n  <link rel="canonical" href="' + esc(canonical) + '">'}
  <meta property="og:site_name" content="${esc(settings.name)}">
  <meta property="og:locale" content="en_IN">
  <meta property="og:title" content="${esc(page.type === "artwork" ? page.title : title)}">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:type" content="${esc(ogType)}">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:image" content="${esc(ogImage)}">
  ${ogImageDims ? `<meta property="og:image:secure_url" content="${esc(ogImage)}">
  <meta property="og:image:width" content="${ogImageDims.width}">
  <meta property="og:image:height" content="${ogImageDims.height}">${ogImageDims.type ? `\n  <meta property="og:image:type" content="${ogImageDims.type}">` : ""}` : ""}
  <meta property="og:image:alt" content="${esc(page.shareImageAlt || page.imageAlt || title)}">
  ${page.publishedTime ? '<meta property="article:published_time" content="' + esc(page.publishedTime) + '">' : ""}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(metaDesc)}">
  <meta name="twitter:image" content="${esc(ogImage)}">
  <link rel="preload" href="/assets/fonts/instrument-serif-v5.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/fonts/instrument-serif-italic-v5.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/fonts/dm-sans-v17.woff2" as="font" type="font/woff2" crossorigin>
  ${preloadHero}
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/assets/logo-48.png" type="image/png" sizes="48x48">
  <link rel="icon" href="/assets/logo-96.png" type="image/png" sizes="96x96">
  <link rel="icon" href="/assets/logo-144.png" type="image/png" sizes="144x144">
  <link rel="icon" href="/assets/logo-192.png" type="image/png" sizes="192x192">
  <link rel="apple-touch-icon" href="/assets/logo-180.png" sizes="180x180">
  <link rel="manifest" href="/site.webmanifest">
  <link rel="stylesheet" href="/assets/style.css${assetVersion}">
  ${structuredData}
  <script type="module" src="/assets/main.js${assetVersion}"></script>
  ${page.type !== "studio" ? `<script type="module" src="/assets/cart.js${assetVersion}"></script>` : ""}
  ${page.type === "wall" ? `<script type="module" src="/assets/wall-preview.js${assetVersion}"></script>` : ""}
  ${page.type === "artwork" ? `<script type="module" src="/assets/share.js${assetVersion}"></script>` : ""}
</head>
<body${page.type ? ' data-page="' + page.type + '"' : ""}>
  <a href="#main" class="skip-link">Skip to content</a>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="/" aria-label="${esc(settings.name)} home"><img src="/assets/brand-mark.webp" width="84" height="84" alt="">${wordmark}</a>
      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="main-nav">Menu</button>
      <nav class="nav" id="main-nav" aria-label="Main navigation">
        <details class="gallery-menu"><summary>Gallery</summary><div class="gallery-submenu">${collectionLinks(route)}</div></details>
        ${navLinks(route)}
        ${page.type !== "studio" ? accountLink("mobile-account") : ""}
      </nav>
      ${page.type !== "studio" ? `<div class="header-cta">
        <a href="/cart/" class="button outline"${route === "/cart/" ? ' aria-current="page"' : ""}>Cart <span data-cart-count hidden></span></a>
        ${accountLink("desktop-account")}
      </div>` : ""}
    </div>
  </header>
  <main id="main" tabindex="-1">${page.body}</main>
  <footer class="site-footer">
    <div class="wrap footer-inner">
      <div>
        <a class="brand footer-brand" href="/"><img src="/assets/brand-mark.webp" width="64" height="64" alt="" loading="lazy" decoding="async">${wordmark}</a>
        <p>The painting studio of <a href="${artistPath}">${esc(settings.artist)}</a>.</p>
        <div class="footer-contacts">
          ${settings.email ? `<a href="mailto:${esc(settings.email)}">${esc(settings.email)}</a>` : ""}
          ${settings.whatsapp ? phoneLink(settings.whatsapp) : ""}
          ${settings.instagram ? instagramLink(settings.instagram) : ""}
          ${settings.address ? `<a class="footer-location" href="/contact/#studio-location">${esc(studioAddress(settings.address))}</a>` : ""}
        </div>
      </div>
      <nav class="footer-nav" aria-label="Footer navigation"><a href="/#gallery">Gallery</a><a href="${interiorsPath}"${route === interiorsPath ? ' aria-current="page"' : ""}>For Interior Designers</a>${navLinks(route)}</nav>
      <div class="footer-bottom"><span>© ${new Date().getUTCFullYear()} ${esc(settings.name)}</span><a href="/#faq">FAQ</a><a href="/privacy/">Privacy</a></div>
    </div>
  </footer>
  ${page.type !== "studio" && settings.whatsapp ? floatingChat(settings) : ""}
</body>
</html>`;
}

function artCard(item) {
  const cardSizes = "(max-width: 640px) 46vw, (max-width: 1024px) 32vw, 380px";
  return `<article class="art-card" data-art-card data-reveal data-category="${esc(item.category)}">
    <a href="${artworkUrl(item)}" class="art-link">
      <div class="art-image"><div class="art-mount tilt" data-tilt>${artworkImage(item, { sizes: cardSizes })}</div><span class="availability">${availability[item.status]}</span></div>
      <div class="art-card-copy"><div><h3>${esc(item.title)}</h3><p>${esc(item.category)} · ${esc(item.medium)}</p></div><span class="art-price">${item.status === "available" ? salePrice(item.price, item.currency) : "View artwork"}<span aria-hidden="true"> ↗</span></span></div>
    </a>
    ${item.status === "available" ? `<div class="art-cart-action">${cartButton(item, "", "outline")}</div>` : ""}
  </article>`;
}

function catalogFilters(items, label) {
  const categories = [...new Set(items.map((item) => item.category))].sort();
  if (categories.length < 2) return "";
  return `<div class="filters" role="group" aria-label="${label}">
    <button type="button" data-filter="" aria-pressed="true">All</button>
    ${categories.map((category) => `<button type="button" data-filter="${esc(category)}" aria-pressed="false">${esc(category)}</button>`).join("")}
  </div>`;
}

export function home(settings, works, posts = []) {
  const originals = works.filter((item) => item.status !== "preview");
  const featured = (originals.length ? originals : works).slice(0, 5);
  const firstFeatured = featured[0];
  const heroOg = firstFeatured?.displayImage?.large || null;
  const backdrop = firstFeatured?.displayImage?.large?.src || originals[0]?.image || (settings.previewArt && featured.length ? "/art/studio-hero.webp" : "");
  const backdropInfo = firstFeatured?.displayImage?.backdrop;
  const backdropDisplay = backdropInfo?.src || backdrop;
  const firstLandscape = firstFeatured?.displayImage?.small && firstFeatured.displayImage.small.width > firstFeatured.displayImage.small.height;
  const firstSizes = firstLandscape ? "(max-width: 800px) min(86vw, 29rem), min(38vw, 34rem)" : "(max-width: 800px) min(74vw, 21rem), 350px";
  const preloadHero = firstFeatured?.displayImage?.small ? {
    href: firstFeatured.displayImage.small.src,
    srcset: [firstFeatured.displayImage.xs, firstFeatured.displayImage.small, firstFeatured.displayImage.large]
      .filter(Boolean).map((v) => `${v.src} ${v.width}w`).join(", "),
    sizes: firstSizes,
  } : null;
  return {
    type: "home",
    description: "Shop original textured acrylic paintings & custom commissions by Saloni Vijay, Jaipur. Portraits, florals & devotional art. India & global shipping.",
    image: backdrop,
    ...(heroOg ? { ogImageDims: { width: heroOg.width, height: heroOg.height, type: "image/webp" } } : {}),
    preloadHero,
    body: `<section class="hero" aria-labelledby="home-title">
      <div class="hero-background" aria-hidden="true">${backdropDisplay ? `<img class="hero-backdrop" src="${esc(backdropDisplay)}" alt=""${backdropInfo ? ` width="${backdropInfo.width}" height="${backdropInfo.height}"` : ""} decoding="async" fetchpriority="low">` : ""}</div>
      <div class="wrap hero-copy">
        <p class="eyebrow"><span></span> The studio of ${esc(settings.artist)}</p>
        <h1 id="home-title">${esc(settings.heroTitle || "Art that feels like")} <em>${esc(settings.heroAccent ?? "home.")}</em></h1>
      </div>
      ${featured.length ? `<div class="hero-carousel"${featured.length > 1 ? ' data-carousel role="region" aria-roledescription="carousel" aria-label="Featured paintings"' : ""}>
        <div class="hero-stage" data-carousel-stage>
          ${featured.map((item, index) => {
            const position = index === 0 ? "active" : index === 1 ? "next" : index === featured.length - 1 ? "previous" : index === 2 ? "far-next" : "far-previous";
            const size = item.displayImage?.small;
            const landscape = size && size.width > size.height;
            const sizes = landscape ? "(max-width: 800px) min(86vw, 29rem), min(38vw, 34rem)" : "(max-width: 800px) min(74vw, 21rem), 350px";
            return `<figure class="hero-slide" data-position="${position}"${landscape ? ' data-orientation="landscape"' : ""}>
              <div class="hero-art"><div class="hero-mount tilt" data-tilt>${artworkImage(item, { sizes, priority: index === 0, hidden: index !== 0 })}</div></div>
              <figcaption${index ? " inert" : ""}><div><p>${item.status === "preview" ? "Illustrative artwork · " : ""}${esc(item.category)}</p><h2>${esc(item.title)}</h2></div><a href="${artworkUrl(item)}">Artwork details <span aria-hidden="true">↗</span></a></figcaption>
              ${featured.length > 1 ? `<button type="button" class="hero-select" data-carousel-select="${index}" tabindex="-1" aria-label="Show ${esc(item.title)}"></button>` : ""}
            </figure>`;
          }).join("")}
        </div>
        ${featured.length > 1 ? `<div class="hero-controls">
          <button type="button" data-carousel-step="-1" aria-label="Previous painting">‹</button>
          <span data-carousel-counter>1 / ${featured.length}</span>
          <button type="button" data-carousel-step="1" aria-label="Next painting">›</button>
          <button type="button" class="hero-playback" data-carousel-playback aria-label="Pause slideshow">Pause</button>
        </div><p class="sr-only" data-carousel-status aria-live="polite"></p>` : ""}
      </div>` : '<div class="hero-studio-mark"><img src="/assets/brand-mark.webp" width="280" height="280" alt=""></div>'}
      <a class="hero-gallery-link" href="#gallery">Explore the gallery <span aria-hidden="true">↓</span></a>
    </section>
    <section class="gallery-section" id="gallery" tabindex="-1" aria-labelledby="gallery-title" data-catalog><div class="wrap">
      <div class="section-head">
        <h2 id="gallery-title">Gallery</h2>
        <nav class="gallery-collections" aria-label="Gallery collections">${collectionLinks("/")}</nav>
      </div>
      ${catalogFilters(works, "Filter paintings")}
      ${works.length && works.every((item) => item.status === "preview") ? '<p class="preview-note">' + sampleNotice + "</p>" : ""}
      ${works.length ? '<div class="gallery-grid">' + works.map(artCard).join("") + '</div><p class="sr-only" data-catalog-status aria-live="polite"></p>' : '<p>Original paintings are coming to the gallery. <a href="/contact/">Contact the studio</a> for availability.</p>'}
    </div></section>
    <section class="wrap artist-feature" aria-labelledby="artist-feature-title">
      <div class="artist-feature-copy">
        <p class="eyebrow"><span></span> About the artist</p>
        <h2 id="artist-feature-title">Meet <em>${esc(settings.artist)}.</em></h2>
        <p>I’m the artist behind Art Beats. Painting, teaching, and studying Applied Arts each give me a different way to explore what an image can say.</p>
        <a class="button outline" href="${artistPath}">Read my story</a>
      </div>
      ${artistPortrait(true)}
    </section>
    ${(originals[0] || works[0]) ? wallFeature(originals[0] || works[0]) : ""}
    <section class="wrap home-secondary">
      <div class="feature-panel" data-reveal><p class="eyebrow"><span></span> Custom commissions</p><h2>Something<br><em>just for you.</em></h2><p>Have a place, colour palette or story in mind? Share your ideas for a one-of-a-kind painting.</p><div class="actions"><a class="button cream-button" href="/commissions/">Start a commission</a><a class="wall-inline-link" href="${interiorsPath}">Paintings for interior designers</a></div></div>
      <div class="feature-panel workshop-panel" data-reveal><p class="eyebrow"><span></span> Classes &amp; workshops</p><h2>Make space<br><em>to paint.</em></h2><p>Find upcoming art classes and workshops, or ask about future sessions.</p><a class="button outline" href="/workshops/">Explore workshops</a></div>
    </section>
    ${posts.length ? `<section class="journal-section" aria-labelledby="journal-title"><div class="wrap">
      <div class="section-head"><div><p class="eyebrow"><span></span> Blog</p><h2 id="journal-title">From the <em>studio.</em></h2></div><a class="button outline" href="/blog/">Read the blog</a></div>
      <div class="post-grid">${posts.slice(0, 2).map((post) => postCard(post, works)).join("")}</div>
    </div></section>` : ""}
    ${faqSection(settings)}`,
  };
}

const heading = (label, title, text) => `<div class="page-intro"><p class="eyebrow"><span></span> ${label}</p><h1>${title}</h1><p>${text}</p></div>`;

export function about(settings) {
  const title = "About the Artist";
  const name = esc(settings.artist);
  const description = `Meet ${settings.artist}, the painter behind Art Beats, and read about her painting practice, teaching and studies in Applied Arts.`;
  return {
    title,
    description,
    image: artistPhoto,
    imageAlt: artistPhotoAlt,
    schema: ({ canonical, personId, websiteId }) => ({
      "@type": "AboutPage",
      "@id": canonical.href + "#webpage",
      name: title,
      description,
      url: canonical.href,
      isPartOf: { "@id": websiteId },
      mainEntity: { "@id": personId },
    }),
    body: `<article class="wrap page-shell artist-page">
      <header class="artist-intro">
        <div>
          <p class="eyebrow"><span></span> About the artist</p>
          <h1>${name}</h1>
          <p class="artist-lead">I’m the artist behind Art Beats. Five years into painting, I’m still drawn to the moment when an idea begins to take shape on canvas.</p>
          <p>A shift in colour or a brushstroke that leaves a little texture can change the feeling of a whole piece. I’m ambitious about where I want to take my work, and paying attention to those small decisions is part of how I grow as a painter.</p>
        </div>
        ${artistPortrait()}
      </header>
      <div class="post-body">
        <section><h2>Learning and teaching</h2>
          <p>I’m currently pursuing a Bachelor of Visual Arts in Applied Arts. My studies give me another way to think about colour, composition and how an image communicates. I bring those questions back to the canvas.</p>
          <p>I’ve taught nearly 50 students. One of my favourite things about teaching is seeing how differently people approach the same subject. Give two people the same reference and each will notice something the other might have missed.</p>
        </section>
        <section><h2>About Art Beats</h2>
          <p>Art Beats is my studio for original paintings, commissions and workshops. It gives me a place to share the work I make and help other people feel at home making art themselves.</p>
          <p>I take commissions for portraits, botanical and floral paintings, landscapes, and abstract work. If you have a room, a reference photo, or a colour palette in mind, share it with me so we can discuss the size, materials, timing and price.</p>
          <p>Browse the <a href="/#gallery">gallery</a>, <a href="/commissions/">request a custom painting</a>, or see what to send me if you’re <a href="${interiorsPath}">sourcing paintings for an interior design project</a>.</p>
        </section>
        <section><h2>Find the studio</h2>
          <p>If you searched for Arbits, this is the official website for Art Beats by Saloni Vijay.${settings.instagram ? " You can find the studio on Instagram at " + instagramLink(settings.instagram) + "." : ""}</p>
          <p>For availability, commissions or upcoming workshops, <a href="/contact/">contact the studio</a>. Ask before planning a visit.</p>
        </section>
      </div>
    </article>`,
  };
}

export function interiors(settings) {
  const title = "Paintings for Interior Designers";
  const description = "Source original paintings and commission custom artwork from Saloni Vijay for interior design projects across India and internationally.";
  const message = [
    "Hello Saloni, I’m sourcing paintings for an interior design project.",
    "",
    "Project city, country and postal code:",
    "Wall dimensions and preferred artwork size:",
    "Colour palette and reference links:",
    "Number of pieces, budget and currency:",
    "Target installation date:",
  ].join("\n");
  return {
    title,
    description,
    schema: ({ canonical, orgId }) => ({
      "@type": "Service",
      "@id": canonical.href + "#service",
      name: title,
      description,
      url: canonical.href,
      provider: { "@id": orgId },
      serviceType: "Original paintings and custom art commissions",
      audience: { "@type": "BusinessAudience", audienceType: "Interior designers" },
    }),
    body: `<article class="wrap page-shell blog-post">
      ${heading("Art Beats by Saloni Vijay", "Paintings for <em>interior designers</em>", "Source original paintings or commission custom artwork for homes and interior design projects across India and internationally.")}
      <div class="actions">${chatLink(settings.whatsapp ? whatsapp(settings, message) : "/commissions/", settings.whatsapp ? "Discuss your project on WhatsApp" : "Discuss your project")}<a class="button outline" href="/#gallery">Browse the gallery</a></div>
      <div class="post-body">
        <section><h2>Choose an original or commission a piece</h2>
          <p>Ask about available originals if you’re working to an installation date. If a wall needs a particular size, orientation or palette, share a brief for a custom painting. You can also ask about several pieces for adjoining rooms and discuss how their colours and scale might work together.</p>
          <p>For a wide wall above a sofa, measure the furniture and the usable wall area. For a narrow entry or a wall between windows, check the space around the piece and allow for the frame. Use the <a href="${wallPath}">wall preview</a> to try the composition on a room photo.</p>
        </section>
        <section><h2>What to send with your brief</h2>
          <ul class="process-list">
            <li>A straight-on wall photo or elevation, with the wall and furniture dimensions.</li>
            <li>Your room palette, materials or mood board, plus the preferred size and orientation.</li>
            <li>The number of pieces, approximate budget and currency, and target installation date.</li>
            <li>The delivery city, country and postal code, if applicable.</li>
          </ul>
        </section>
        <section><h2>India and international inquiries</h2>
          <p>Share the project location and installation date before ordering. Saloni will confirm artwork availability, commission timing and whether delivery is possible to your destination. If delivery is available, she’ll confirm the shipping cost and total before payment.</p>
          <p>Prefer an email reply? Use the <a href="/commissions/">commission inquiry form</a> to send your brief and reference links.</p>
        </section>
      </div>
    </article>`,
  };
}

function printCard(item) {
  const orders = item.prints.map((variant, index) => {
    return `<li><span>${esc(variant.size)} <span class="print-price">${salePrice(variant.price, item.currency)}</span></span>
      <div class="print-option-actions">${cartButton(item, variant.size, "outline")}
      <a class="wall-inline-link" href="${esc(wallUrl(item, index))}" aria-label="View ${esc(item.title)} print in ${esc(variant.size)} on your wall">View on your wall</a></div></li>`;
  }).join("");
  return `<article class="art-card print-card" id="${item.id}" data-art-card data-reveal data-category="${esc(item.category)}">
    <a class="print-image art-image" href="${artworkUrl(item)}" aria-label="View original painting ${esc(item.title)}"><div class="art-mount tilt" data-tilt>${artworkImage(item)}</div></a>
    <div class="art-card-copy"><div><h3>${esc(item.title)}</h3><p>${esc(item.category)}</p></div></div>
    <ul class="print-options" aria-label="Print sizes and prices for ${esc(item.title)}">${orders}</ul>
  </article>`;
}

export function prints(works) {
  const editions = works.filter((item) => item.prints?.length);
  return {
    title: "Prints",
    description: editions.length ? "Shop prints of original paintings by Saloni Vijay. See available sizes and prices for each artwork." : "Art prints from Saloni Vijay will appear here as they become available.",
    noIndex: !editions.length,
    image: editions[0]?.image,
    body: `<section class="wrap page-shell" data-catalog>
      ${heading("Gallery", "Art <em>prints</em>", editions.length ? "Choose a print size and add it to your cart." : "Prints of selected original paintings will be listed here as they become available.")}
      <nav class="gallery-collections" aria-label="Gallery collections">${collectionLinks("/prints/")}</nav>
      ${editions.length ? `${catalogFilters(editions, "Filter prints")}
        <div class="gallery-grid print-grid">${editions.map(printCard).join("")}</div>
        <p class="sr-only" data-catalog-status aria-live="polite"></p>` : ""}
    </section>`,
  };
}

function wallRoom(item, lazy = false) {
  const small = item.displayImage?.small;
  return `<div class="wall-scene" aria-hidden="true">
    <img class="wall-room" src="${sampleWall}" alt="" width="900" height="600"${lazy ? ' loading="lazy" decoding="async"' : ""}>
    <img class="wall-hanging" src="${esc(small?.src || item.image)}" data-artwork-image="${esc(item.id)}" alt="" width="${small?.width || 600}" height="${small?.height || 650}"${lazy ? ' loading="lazy" decoding="async"' : ""}>
  </div>`;
}

function wallFeature(item) {
  return `<section class="wall-feature" id="wall-preview" aria-labelledby="wall-feature-title"><div class="wrap wall-feature-inner">
    <div class="wall-feature-copy">
      <h2 id="wall-feature-title">How It Looks<br> on <em>Your Wall</em></h2>
      <p>See how an original or print fits your space. Use your camera or a photo of your wall, then move and resize the artwork.</p>
      <a class="button cream-button" href="${wallPath}">Try the wall preview <span aria-hidden="true">↗</span></a>
    </div>
    ${wallRoom(item, true)}
  </div></section>`;
}

export function wallPreview(works) {
  const first = works.find((item) => item.status !== "preview") || works[0];
  return {
    title: wallTitle,
    type: first ? "wall" : undefined,
    description: "Preview Saloni Vijay’s original paintings on your own wall using your phone camera or a room photo. Resize, move, and find the right canvas size.",
    image: sampleWall,
    body: `<section class="wrap page-shell wall-page" aria-labelledby="wall-title">
      <div class="page-intro wall-intro"><h1 id="wall-title">How It Looks on <em>Your Wall</em></h1>
      ${first ? "<p>Try an artwork on the sample wall, or see it on your own wall.</p>" : '<p>Artworks will be available to preview as they’re added to the <a href="/#gallery">gallery</a>.</p>'}</div>
      ${first ? `<div class="wall-editor" data-wall-preview>
        <div class="wall-visual">
          <div class="wall-stage">
            ${wallRoom(first)}
            <canvas data-wall-canvas tabindex="0" role="img" aria-label="Wall preview" aria-describedby="wall-position-help" hidden></canvas>
            <video data-wall-video muted autoplay playsinline hidden></video>
          </div>
          <p class="wall-caption" data-wall-source>Sample wall</p>
          <p id="wall-position-help" class="wall-caption" hidden>Tap or drag to place the artwork. Use the arrow keys on the preview to move it with a keyboard.</p>
        </div>
        <div class="wall-controls" data-wall-controls hidden>
          <fieldset class="wall-control-group">
            <legend>Your wall</legend>
            <div class="wall-source-actions">
              <button type="button" class="button cream-button" data-wall-camera>Use camera</button>
              <button type="button" class="button outline" data-wall-photo>Choose a photo</button>
              <button type="button" class="button cream-button" data-wall-capture hidden>Take photo</button>
              <button type="button" class="button outline" data-wall-stop hidden>Turn camera off</button>
              <button type="button" class="wall-inline-link" data-wall-native hidden>Open phone camera</button>
              <button type="button" class="wall-inline-link" data-wall-sample hidden>Use sample wall</button>
            </div>
            <input type="file" accept="image/*" data-wall-file hidden>
            <input type="file" accept="image/*" capture="environment" data-wall-camera-file hidden>
            <p class="wall-note">Camera and photos stay on your device.</p>
            <p class="wall-status" role="status" data-wall-status></p>
          </fieldset>
          <div class="wall-control-group">
            <label for="wall-artwork">Artwork</label>
            <select id="wall-artwork">${works.map((item) => `<option value="${item.id}" data-image="${esc(item.image)}"${item.photoInset ? ` data-photo-inset="${esc(JSON.stringify(item.photoInset))}"` : ""} data-editions="${esc(JSON.stringify([item.size || "", ...(item.prints ?? []).map(({ size }) => size)]))}" data-preview="${item.status === "preview"}"${item === first ? " selected" : ""}>${esc(item.title)}</option>`).join("")}</select>
            <div class="wall-field"><label for="wall-edition">Edition</label><select id="wall-edition"></select></div>
          </div>
          <div class="wall-control-group">
            <label for="wall-scale">Preview size <output for="wall-scale" data-wall-scale>100%</output></label>
            <input id="wall-scale" type="range" min="25" max="300" step="1" value="100">
            <p class="wall-note">On-screen size is approximate.</p>
            <button type="button" class="wall-inline-link" data-wall-reset>Reset placement</button>
          </div>
          <a class="wall-inline-link" data-wall-listing href="${artworkUrl(first)}">Artwork details <span aria-hidden="true">↗</span></a>
        </div>
        <noscript><p>Enable JavaScript to preview artwork on your wall.</p></noscript>
      </div>` : ""}
    </section>`,
  };
}
const nameEmail = `<div class="form-row"><label>Your name <input name="name" autocomplete="name" required maxlength="100"></label><label>Email address <input type="email" name="email" autocomplete="email" required maxlength="254"></label></div>`;
const formEnd = (label, privacyNote = "Your details are used to reply to this inquiry.", buttonClass = "button primary") => `<div class="trap" aria-hidden="true"><label>Leave this field empty <input name="website" tabindex="-1" autocomplete="off"></label></div>
  <noscript><p class="form-note">Enable JavaScript to submit this form, or contact Saloni on WhatsApp.</p></noscript>
  <p class="form-note">${privacyNote} <a href="/privacy/">Privacy details</a></p>
  <button type="submit" class="${buttonClass}">${label}</button>
  <p class="form-status" data-status role="status"></p>`;

function faqSection(settings) {
  return `<section class="faq-section wrap" id="faq" aria-labelledby="faq-title" itemscope itemtype="https://schema.org/FAQPage">
    <div class="section-head"><h2 id="faq-title">Frequently asked <em>questions</em></h2><a href="#ask-a-question">Ask a question ↓</a></div>
    <div class="faq-layout">
      <div class="faq-entries" data-reveal>${faqEntries()}<div data-published-faq></div></div>
      <div id="ask-a-question" class="form-card">
        <h3>Ask Saloni</h3>
        ${settings.whatsapp ? `
          <div>${chatLink(whatsapp(settings, "Hello Saloni, I have a question about Art Beats.\n\nMy question: "), "Ask on WhatsApp")}</div>
          <p class="form-note">${replyHours}</p>` : ""}
        <form class="inquiry-form" data-inquiry="faq" method="post" action="/api/inquiries" aria-label="Ask a question by email">
          ${nameEmail}
          <label>Your question <textarea name="message" rows="4" maxlength="500" required></textarea></label>
          <label class="faq-permission"><input type="checkbox" name="publishFaq" value="yes"> Saloni may publish my question and her answer in the website FAQ.</label>
          ${formEnd("Send question for an email reply", "Leave the box unchecked to ask privately. Keep personal details out of questions you allow us to publish.", "button outline")}
        </form>
      </div>
    </div>
  </section>`;
}

export function artworkPage(settings, item, works = []) {
  const canBuy = item.status === "available";
  const preview = item.status === "preview";
  const shareUrl = new URL(artworkUrl(item), settings.domain).href;
  const shareMessageUrl = "https://wa.me/?text=" + encodeURIComponent(item.title + "\n" + shareUrl);
  const telegramShareUrl = "https://t.me/share/url?" + new URLSearchParams({ url: shareUrl, text: item.title });
  const emailShareUrl = `mailto:?subject=${encodeURIComponent(item.title)}&body=${encodeURIComponent(shareUrl)}`;
  const artist = item.artist || settings.artist;
  const sharePreview = item.sharePreview || sharePreviewPath(item);
  const detailImageSizes = "(max-width: 800px) 84vw, min(42vw, 550px)";
  const index = works.findIndex((work) => work.id === item.id);
  const next = index === -1 || works.length < 2 ? null : works[(index + 1) % works.length];
  const availabilityUrl = item.status === "available"
    ? "https://schema.org/InStock"
    : item.status === "reserved"
      ? "https://schema.org/LimitedAvailability"
      : "https://schema.org/SoldOut";
  const sitemapImg = item.displayImage?.large?.src || item.image;
  return {
    title: item.title,
    description: item.description,
    metaDescription: item.metaDescription,
    image: item.image,
    shareImage: sharePreview,
    shareImageAlt: `${item.title}. Painting by ${artist}. ${item.alt}`,
    imageAlt: item.alt,
    noIndex: preview,
    sitemapImage: sitemapImg,
    type: "artwork",
    schema: preview ? undefined : ({ canonical, orgId, personId }) => ({
      "@type": ["VisualArtwork", "Product"],
      name: item.title,
      description: item.description,
      url: canonical.href,
      sku: item.id,
      brand: { "@id": orgId },
      image: new URL(sitemapImg, settings.domain).href,
      artMedium: item.medium,
      material: item.medium,
      genre: item.category,
      creator: item.artist && item.artist !== settings.artist ? { "@type": "Person", name: item.artist } : { "@id": personId },
      ...(item.price != null ? {
        offers: {
          "@type": "Offer",
          price: item.price,
          priceCurrency: item.currency || "INR",
          itemCondition: "https://schema.org/NewCondition",
          availability: availabilityUrl,
          url: canonical.href,
          seller: { "@id": orgId },
        },
      } : {}),
    }),
    body: `<div class="wrap detail-page">
      <a class="back-link" href="/#gallery">Back to the gallery</a>
      <div class="detail-grid">
        <div class="art-viewer" data-art-share>
          <div class="art-viewer-tools">
            <button type="button" class="button share-icon share-frame-button" data-share-artwork aria-label="Share painting" title="Share painting" aria-haspopup="dialog" hidden><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m-4 4 4-4 4 4M7 11H5a1 1 0 0 0-1 1v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a1 1 0 0 0-1-1h-2"/></svg></button>
          </div>
          <div class="detail-image tilt" data-tilt>${artworkImage(item, { sizes: detailImageSizes, priority: true })}</div>
          <button type="button" class="button outline view-button" data-zoom>View artwork up close</button>
          <a class="button cream-button view-button" href="${wallUrl(item)}">View on your wall</a>
          <dialog class="share-dialog" aria-label="Share this painting">
            <form class="share-dialog-close" method="dialog"><button type="submit" class="button outline share-icon" aria-label="Close sharing" autofocus>×</button></form>
            <a class="share-card" href="${esc(shareUrl)}" data-share-card>
              ${artworkImage(item, { sizes: detailImageSizes })}
              <div class="share-card-details">
                <h2 data-share-title>${esc(item.title)}</h2>
                <span data-share-url>${esc(shareUrl)}</span>
              </div>
            </a>
            <button type="button" class="button primary" data-share-page>Share link</button>
            <div class="actions" role="group" aria-label="Share options" data-share-options hidden>
              <a class="button outline" href="${esc(telegramShareUrl)}" target="_blank" rel="noopener noreferrer">Telegram</a>
              <a class="button outline" href="${esc(shareMessageUrl)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
              <a class="button outline" href="${esc(emailShareUrl)}">Email</a>
              <button type="button" class="button outline" data-copy-share-link>Copy link</button>
            </div>
            <p class="form-status" role="status" data-share-status></p>
          </dialog>
        </div>
        <section class="detail-copy">
          <p class="eyebrow"><span></span> ${availability[item.status]}</p>
          <h1>${esc(item.title)}</h1><p>${esc(item.description)}</p>
          <dl class="art-facts"><div><dt>Artist</dt><dd>${esc(item.artist || settings.artist)}</dd></div><div><dt>Medium</dt><dd>${esc(item.medium)}</dd></div><div><dt>Style</dt><dd>${esc(item.category)}</dd></div>${item.size ? "<div><dt>Size</dt><dd>" + esc(item.size) + "</dd></div>" : ""}</dl>
          ${canBuy ? `<p class="price-large">${salePrice(item.price, item.currency)}</p><div class="actions">${cartButton(item)}<a class="button outline" href="${contactUrl("artwork", item.title)}">Inquire on the website</a></div>` : preview ? '<p class="form-note">' + sampleNotice + '</p><a class="button primary" href="/commissions/">Ask about a similar piece</a>' : '<a class="button primary" href="/commissions/">Commission a similar piece</a>'}
          ${!preview && item.prints?.length ? `<p><a href="${printUrl(item)}">View print sizes and prices</a></p>` : ""}
        </section>
      </div>
      ${next ? `<nav class="artwork-next" aria-label="Keep exploring"><div><p class="eyebrow"><span></span> Next artwork</p><h2>${esc(next.title)}</h2></div><a class="button outline" href="${artworkUrl(next)}">View next artwork</a></nav>` : ""}
      <dialog class="art-dialog" aria-label="${esc(item.title)} close-up"><form method="dialog"><button class="button cream-button" autofocus>Close</button></form><img data-zoom-image="${esc(item.image)}" alt="${esc(item.alt)}" width="${item.displayImage?.large?.width || 1200}" height="${item.displayImage?.large?.height || 1200}"></dialog>
    </div>`,
  };
}

export function commission(works, settings) {
  const portrait = works.find((item) => item.category === "Portrait");
  const examples = portrait ? [portrait, ...works.filter((item) => item !== portrait).slice(0, 2)] : works.slice(0, 3);
  return {
    title: "Custom Painting Commissions",
    description: "Request a custom painting from Saloni Vijay. The studio welcomes commission inquiries from across India and internationally.",
    body: `<div class="wrap page-shell">
      ${heading("Custom paintings", "A piece <em>of your own.</em>", "Tell me what you’d like painted, where it will live, and what you want it to feel like.")}
      <p class="commission-offer"><strong>${artworkDiscount}% off custom paintings.</strong> Saloni will include the discount in your quote.</p>
      <div class="form-layout">
        <aside class="side-panel">
          ${settings.whatsapp ? `<h2>Ask about a commission</h2>
          <p>${replyHours}</p>
          <div data-commission-chat>${chatLink(whatsapp(settings, `Hello Saloni, I’d like to commission a painting with the ${artworkDiscount}% studio offer.\n\nMy idea:\nPreferred size:\nApproximate budget and currency:\nTarget date:\nDelivery city, country and postal code:\nReference photos or links:`), "Discuss a commission on WhatsApp")}</div>` : ""}
          ${settings.whatsapp ? "<h3>Find a starting point</h3>" : "<h2>Find a starting point</h2>"}
          <p>Use a gallery piece as a reference, or bring your own idea.</p>
          ${examples.length ? '<div class="reference-grid">' + examples.map((item) => '<button class="reference" type="button" data-reference="' + esc(item.title) + '" aria-pressed="false"><img src="' + esc(cartThumbnail(item)) + '" alt="" width="160" height="160" loading="lazy" decoding="async"><span>' + esc(item.title) + '</span></button>').join("") + "</div>" : ""}
          ${examples.some((item) => item.status === "preview") ? '<p class="form-note">Preview references are illustrative studies.</p>' : ""}
          <h3>How it works</h3>
          <ol class="process-list"><li>Share your idea and any reference links.</li><li>Discuss size, materials, timing and price with Saloni.</li><li>Arrange payment and delivery on WhatsApp.</li></ol>
          <p>Send your brief from anywhere in India or abroad. Include your city and country so Saloni can confirm delivery options.</p>
          <p>Sourcing artwork for a room or a client? See <a href="${interiorsPath}">paintings for interior designers</a>.</p>
        </aside>
        <form class="form-card" data-inquiry="commission" method="post" action="/api/inquiries">
          <h2>Request a commission by email</h2>${nameEmail}
          <label>Type of painting <select name="commissionType" required><option value="">Choose a style</option><option>Botanical / floral</option><option>Landscape / seascape</option><option>Abstract</option><option>Portrait</option><option>Something else</option></select></label>
          <label>Tell me about your idea <textarea name="message" rows="5" maxlength="2500" required placeholder="Subject, colours, occasion, and delivery city and country"></textarea></label>
          <div class="form-row"><label>Preferred size <input name="size" maxlength="100" placeholder="Optional"></label><label>Approximate budget <input name="budget" maxlength="100" placeholder="Optional, include currency"></label></div>
          <label>Target date <input type="date" name="date"></label>
          <label>Gallery reference <input name="galleryReference" maxlength="180" placeholder="Optional"></label>
          <label>Reference links <textarea name="references" rows="2" maxlength="800" placeholder="Optional. Paste links to images Saloni can view."></textarea></label>
          ${formEnd("Send commission request")}
        </form>
      </div>
    </div>`,
  };
}

export function workshops(events, settings) {
  const workshopLink = (title, label) => settings.whatsapp
    ? chatLink(whatsapp(settings, `Hello Saloni, I’m interested in ${title}.\n\nCould you share the dates, fees and how to join?`), label + " on WhatsApp")
    : chatLink(contactUrl("workshop", title), label);
  return {
    title: "Workshops",
    description: "Join acrylic painting classes and workshops by Saloni Vijay in Jaipur or online. Beginner-friendly sessions backed by 50+ students taught. Ask for dates.",
    body: `<div class="wrap page-shell">
      ${heading("Classes &amp; workshops", "Make space<br><em>to paint.</em>", "Explore upcoming workshops and painting sessions with Saloni.")}
      ${events.length ? '<div class="event-grid">' + events.map((event) => `<article class="form-card event"><p class="eyebrow"><span></span> ${esc(event.date)}</p><h2>${esc(event.title)}</h2><p class="event-place">${esc(event.location)}</p><p>${esc(event.description)}</p>${workshopLink(event.title, "Ask about this workshop")}</article>`).join("") + "</div>" : `<section class="empty-panel"><span class="empty-icon" aria-hidden="true">✦</span><h2>New dates coming soon</h2><p>Ask about future painting sessions or tell Saloni what you’d like to learn.</p>${workshopLink("upcoming workshops", "Ask about workshops")}</section>`}
      ${settings.whatsapp ? `<p class="form-note">${replyHours} <a href="${contactUrl("workshop", "Upcoming workshops")}">Ask for an email reply</a>.</p>` : ""}
    </div>`,
  };
}

export function contact(works, settings) {
  return {
    title: "Contact",
    description: "Contact Art Beats by Saloni Vijay in Shyam Nagar, Jaipur for original paintings, custom commissions, or workshops via WhatsApp, phone, or email inquiry.",
    schema: ({ canonical, orgId }) => ({
      "@type": "ContactPage",
      name: "Contact Art Beats by Saloni Vijay",
      url: canonical.href,
      mainEntity: { "@id": orgId },
    }),
    body: `<div class="wrap page-shell">
      ${heading("Contact the studio", "Let’s <em>talk art.</em>", "Ask about a painting, a custom piece, or an upcoming workshop.")}
      <div class="form-layout">
        <aside class="side-panel"><h2>Chat with Saloni</h2><p>For availability, delivery and payment arrangements, start a WhatsApp conversation with the studio.</p>
        ${settings.whatsapp ? `<p>${replyHours}</p><div data-contact-chat>${chatLink(whatsapp(settings, "Hello Saloni, I’m contacting you from the Art Beats website.\n\nMy question: "), "Chat on WhatsApp")}</div>` : ""}
        ${settings.whatsapp ? `<div class="contact-method"><h3>Phone</h3>${phoneLink(settings.whatsapp)}</div>` : ""}
        ${settings.email ? `<div class="contact-method"><h3>Email the studio</h3><a href="mailto:${esc(settings.email)}">${esc(settings.email)}</a></div>` : ""}
        ${settings.instagram ? `<div class="contact-method"><h3>Instagram</h3>${instagramLink(settings.instagram)}</div>` : ""}
        ${settings.address ? `<div class="contact-method" id="studio-location">
          <h3>Studio location</h3>
          <address>${esc(studioAddress(settings.address))}</address>
          <a href="${esc(mapsUrl(settings.address))}">View on Google Maps</a>
        </div>` : ""}
        <p>For a custom painting, the <a href="/commissions/">commission form</a> has space for your ideas and references.</p></aside>
        <form class="form-card" data-inquiry="general" method="post" action="/api/inquiries">
          <h2>Ask for an email reply</h2>${nameEmail}
          <label>Topic <select name="kind"><option value="general">General inquiry</option><option value="purchase">Buying a painting</option><option value="workshop">Classes and workshops</option></select></label>
          <label>Subject <input name="subject" maxlength="180" list="artwork-options" placeholder="Optional"></label>
          <datalist id="artwork-options">${works.filter((item) => item.status !== "preview").map((item) => "<option value=\"" + esc(item.title) + "\"></option>").join("")}</datalist>
          <label>Message <textarea name="message" rows="6" maxlength="2500" required></textarea></label>
          ${formEnd("Send inquiry")}
        </form>
      </div>
    </div>`,
  };
}

function postCard(post, works, headingTag = "h3") {
  const cover = post.image ? post : works.find((item) => item.id === post.coverArtwork);
  return `<article class="post-card" data-reveal><a href="${postUrl(post)}" class="post-link">
    ${cover ? `<div class="post-image">${artworkImage(cover, { alt: "", sizes: "(max-width: 760px) 92vw, 560px" })}</div>` : ""}
    <div class="post-copy"><p class="post-meta">${esc(post.category)} <span>·</span> <time datetime="${esc(post.date)}">${dateLabel(post.date)}</time></p>
    <${headingTag}>${esc(post.title)}</${headingTag}><p>${esc(post.summary)}</p><span class="post-action">Read article</span></div>
  </a></article>`;
}

export function blog(posts, works) {
  return {
    title: "Blog",
    description: "Practical guides from Saloni Vijay on choosing canvas sizes, matching art to room lighting, and commissioning custom portraits for your home or gifts.",
    body: `<div class="wrap page-shell">
      ${heading("The studio blog", "Notes on <em>art &amp; making.</em>", "Ideas for living with paintings, choosing a piece, and planning a commission.")}
      ${posts.length ? '<div class="post-grid blog-grid">' + posts.map((post) => postCard(post, works, "h2")).join("") + '</div>' : '<p>Studio notes are coming soon.</p>'}
    </div>`,
  };
}

export function blogPost(post, works) {
  const cover = post.image ? post : works.find((item) => item.id === post.coverArtwork);
  const coverDisplay = cover?.displayImage?.large || null;
  return {
    title: post.title,
    description: post.summary,
    metaDescription: post.metaDescription,
    image: coverDisplay?.src || cover?.image,
    ...(coverDisplay ? { ogImageDims: { width: coverDisplay.width, height: coverDisplay.height, type: "image/webp" } } : {}),
    imageAlt: cover?.alt || post.title,
    ogType: "article",
    publishedTime: post.date,
    lastmod: post.date,
    schema: ({ canonical, ogImage, orgId, personId }) => ({
      "@type": "BlogPosting",
      headline: post.title,
      description: post.summary,
      datePublished: post.date,
      dateModified: post.date,
      image: ogImage.href,
      url: canonical.href,
      mainEntityOfPage: canonical.href,
      author: { "@id": personId },
      publisher: { "@id": orgId },
    }),
    body: `<article class="wrap page-shell blog-post">
      <a class="back-link" href="/blog/">Back to the blog</a>
      <header class="post-heading" data-reveal><p class="eyebrow"><span></span> ${esc(post.category)}</p><h1>${esc(post.title)}</h1><p>${esc(post.summary)}</p><time datetime="${esc(post.date)}">${dateLabel(post.date)}</time></header>
      ${cover ? `<figure class="post-figure">${artworkImage(cover, { sizes: "(max-width: 820px) 90vw, 780px", priority: true })}${post.image ? "" : `<figcaption>${esc(cover.title)}${cover.status === "preview" ? " · Illustrative artwork" : ""}</figcaption>`}</figure>` : ""}
      <div class="post-body">${post.sections.map((section) => `<section>${section.title ? "<h2>" + esc(section.title) + "</h2>" : ""}${section.paragraphs.map((paragraph) => "<p>" + esc(paragraph) + "</p>").join("")}</section>`).join("")}
      ${post.ctaUrl && post.ctaLabel ? '<a class="button primary" href="' + esc(post.ctaUrl) + '">' + esc(post.ctaLabel) + '</a>' : ""}</div>
    </article>`,
  };
}

export function studio() {
  return {
    title: "Studio inbox",
    description: "Private inbox for inquiries sent to Art Beats by Saloni Vijay.",
    noIndex: true,
    type: "studio",
    body: `<div class="wrap page-shell">
      ${heading("Studio access", "Your <em>inbox.</em>", "Read visitor messages and publish answers to FAQ questions.")}
      <form class="form-card studio-login" data-studio-login method="post">
        <label>Studio access key <input type="password" name="token" minlength="32" maxlength="200" autocomplete="current-password" required></label>
        <button type="submit" class="button primary">Open inbox</button><p class="form-status" role="status"></p>
      </form>
      <section class="studio-inbox" hidden data-inbox>
        <div class="actions"><button class="button outline" type="button" data-refresh>Refresh messages</button><button class="button outline" type="button" data-signout>Sign out</button></div>
        <p class="form-status" role="status"></p><div class="message-list" data-messages></div><button class="button outline" type="button" data-more hidden>Load older messages</button>
      </section>
    </div>`,
  };
}

export function account() {
  return {
    title: "Your account",
    description: "Log in or create an Art Beats account to save your cart.",
    noIndex: true,
    type: "account",
    body: `<section class="wrap page-shell" data-account-page>
      ${heading("Art Beats", "Your <em>account.</em>", "Save your cart and pick up where you left off on any device.")}
      <div class="account-panel">
        <form method="post" data-account-form hidden>
          <p>Log in or sign up with a one-time code sent to your email.</p>
          <label>Email address <input name="email" type="email" autocomplete="email" required maxlength="254" autocapitalize="none" spellcheck="false"></label>
          <div class="actions"><button class="button primary" type="submit">Email me a code</button></div>
        </form>
        <form method="post" data-code-form hidden>
          <p>Enter the six-digit code sent to <strong data-code-recipient></strong>. It expires in 10 minutes.</p>
          <label>Sign-in code <input name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
          <div class="actions"><button class="button primary" type="submit">Verify code</button><button class="button outline" type="button" data-resend-code>Resend code</button></div>
          <div><button class="button outline" type="button" data-change-email>Use a different email</button></div>
        </form>
        <div data-account-active hidden>
          <p>Signed in as <strong data-account-email></strong>.</p>
          <form method="post" data-profile-form>
            <label>First or preferred name <input name="name" type="text" autocomplete="given-name" maxlength="100" required aria-describedby="profile-hint"></label>
            <p class="form-note" id="profile-hint">This is the name we’ll use to greet you on the site.</p>
            <div class="actions"><button type="submit" class="button outline">Save name</button></div>
          </form>
          <div class="actions"><a href="/cart/" class="button primary">View saved cart</a><button type="button" class="button outline" data-account-logout>Log out</button></div>
        </div>
        <p class="form-status" role="status" data-account-status></p>
        <noscript><p>Enable JavaScript to log in or create an account.</p></noscript>
      </div>
    </section>`,
  };
}

export function cart() {
  return {
    title: "Your cart",
    description: "Review your artworks and prints before arranging your order on WhatsApp.",
    noIndex: true,
    body: `<section class="wrap page-shell">
      ${heading("Shop", "Your <em>cart.</em>", "Review your artworks, then arrange delivery and payment with the studio on WhatsApp.")}
      <p class="form-note cart-account"><a href="/account/?next=%2Fcart%2F" data-account-link>Log in / Sign up</a> <span data-cart-account-copy>to save your cart across devices.</span></p>
      <div data-cart-items></div>
      <form class="cart-coupon" data-coupon-form hidden>
        <label for="cart-coupon">Coupon code</label>
        <div class="cart-coupon-actions">
          <input id="cart-coupon" name="coupon" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="coupon-status" required>
          <button type="submit" class="button outline">Apply</button>
          <button type="button" class="button outline" data-remove-coupon hidden>Remove coupon</button>
        </div>
        <p id="coupon-status" class="form-status" role="status"></p>
      </form>
      <div class="cart-summary" data-cart-summary hidden></div>
      <p class="form-status" role="status" data-cart-status></p>
      <div class="actions"><button type="button" class="button primary" data-checkout hidden>Checkout on WhatsApp</button>
      <a class="button outline" href="/#gallery">Continue browsing</a></div>
      <p class="form-note">If you’d like to discuss the painting further, please text your question on WhatsApp. ${replyHours} Please wait for Saloni to confirm availability and the total before paying.</p>
      <noscript><p>Enable JavaScript to use the cart, or <a href="/contact/">contact the studio</a> to order.</p></noscript>
    </section>`,
  };
}

export function privacy(settings) {
  return {
    title: "Privacy",
    description: "Read how Art Beats by Saloni Vijay handles website analytics, inquiries, FAQ questions, wall preview camera photos, and WhatsApp chats.",
    body: `<div class="wrap page-shell prose">
      ${heading(esc(settings.name), "Privacy", "How the studio handles what you share through this website.")}
      <h2>Website analytics</h2><p>The studio uses Google Analytics on its public pages to count visits and understand which pages people use. Google Analytics uses cookies to distinguish visits. The analytics tag measures page activity. Website inquiry form contents and wall preview photos stay outside Analytics. <a href="https://policies.google.com/technologies/partner-sites">How Google uses data from sites that use its services</a>.</p>
      <h2>Website inquiries</h2><p>When you submit a form, the studio receives your name, email address, message and any commission details or reference links you provide. This information is stored by Cloudflare for Saloni to review and reply to your request. A scrambled identifier helps limit spam.</p>
      <h2>FAQ questions</h2><p>When you give permission on the FAQ form, Saloni may publish an edited version of your question and her answer. Your name and email stay private.</p>
      <h2>Wall preview</h2><p>The wall preview uses your camera only when you choose to turn it on. The camera feed and wall photos are processed in your browser and stay on your device.</p>
      <h2>Accounts and carts</h2><p>Cloudflare stores your email address, preferred name and saved cart. Resend uses your email address to deliver your sign-in code. A session cookie keeps you signed in for up to 30 days. Your browser stores guest cart items on this device.</p>
      <h2>WhatsApp checkout</h2><p>At checkout, the site opens a draft in WhatsApp with your order details. Enter your delivery information in WhatsApp and send it to Saloni to arrange shipping and payment.</p>
      <h2>Contact</h2><p>Use the <a href="/contact/">contact page</a> to ask about or request deletion of your account or a website inquiry.</p>
    </div>`,
  };
}

export function notFound() {
  return {
    title: "Page unavailable", description: "Return to the Art Beats by Saloni Vijay gallery.", noIndex: true,
    body: `<div class="wrap page-shell">${heading("Art Beats by Saloni Vijay", "Page unavailable", "The page you requested may have moved.")}<a class="button primary" href="/">Back to the studio</a></div>`,
  };
}
