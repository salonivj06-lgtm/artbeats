import { faqEntries } from "./faq.mjs";

const esc = (value = "") => String(value).replace(/[&<>"']/g, (char) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

const studioGreeting = "Hello Saloni,\nI’m interested in your artwork and would like to learn more about your collection.\nCould you please share which pieces are currently available?";

const whatsapp = (settings, message = studioGreeting) => settings.whatsapp
  ? "https://wa.me/" + settings.whatsapp + "?text=" + encodeURIComponent(message)
  : "/contact/";
const chatLink = (url, label, className = "button primary") =>
  '<a class="' + className + '" href="' + esc(url) + '"' +
  (url.startsWith("https://wa.me/") ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" + esc(label) + "</a>";
const instagramLink = (handle) =>
  `<a href="https://www.instagram.com/${encodeURIComponent(handle)}/">@${esc(handle)}</a>`;
const phoneLink = (number) => {
  const display = number.replace(/^(91)(\d{5})(\d{5})$/, "$1 $2 $3");
  return `<a href="tel:+${esc(number)}">+${esc(display)}</a>`;
};
const studioAddress = ({ streetAddress, addressLocality, addressRegion, postalCode }) =>
  `${streetAddress}, ${addressLocality}, ${addressRegion} ${postalCode}`;
const mapsUrl = (address) =>
  "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${studioAddress(address)}, India`);
const artworkUrl = (item) => "/artwork/" + item.id + "/";
const printUrl = (item) => "/prints/#" + item.id;
const wallPath = "/view-on-your-wall/";
const wallUrl = (item, variantIndex) => wallPath + "?artwork=" + item.id +
  (variantIndex === undefined ? "" : "&print=" + (variantIndex + 1));
const wallTitle = "How It Looks on Your Wall";
const sampleRoom = "/assets/wall-preview-room.webp";
const postUrl = (post) => "/blog/" + post.id + "/";
const contactUrl = (key, value) => "/contact/?" + key + "=" + encodeURIComponent(value);
const dateLabel = (date) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(date));
const price = (item) => item.price == null ? "Price on request" :
  new Intl.NumberFormat("en-IN", { style: "currency", currency: item.currency || "INR", maximumFractionDigits: 2 }).format(item.price);
const availability = { preview: "Preview artwork", available: "Available", reserved: "Reserved", sold: "Sold" };
const sampleNotice = "The artwork shown in this preview is illustrative. Saloni’s original paintings will be added here.";
const navigation = [["/commissions/", "Commissions"], ["/workshops/", "Workshops"], ["/blog/", "Blog"], ["/contact/", "Contact"]];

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
      "@type": "Organization",
      "@id": orgId,
      name: settings.name,
      alternateName: "Art Beats by Saloni",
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
      ...(sameAs.length ? { sameAs } : {}),
      ...(settings.whatsapp || settings.email ? { contactPoint } : {}),
      ...(settings.address ? { address: { "@type": "PostalAddress", ...settings.address } } : {}),
    },
    {
      "@type": "Person",
      "@id": personId,
      name: settings.artist,
      jobTitle: "Artist",
      url: homeUrl,
      worksFor: { "@id": orgId },
      ...(sameAs.length ? { sameAs } : {}),
    },
    {
      "@type": "WebSite",
      "@id": websiteId,
      url: homeUrl,
      name: settings.name,
      alternateName: ["Art Beats by Saloni", new URL(settings.domain).hostname],
      description: page.type === "home" ? page.description : "Original paintings, art prints, custom commissions, and workshops by Saloni Vijay.",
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

export function layout(settings, page, route) {
  const title = page.title ? page.title + " | " + settings.name : settings.name + " | Paintings & Commissions";
  const canonical = new URL(route, settings.domain);
  const ogImage = new URL(page.image || (settings.previewArt ? "/art/studio-hero.webp" : "/assets/logo.png"), settings.domain);
  const ogType = page.ogType || "website";
  const wordmark = `<span>Art Beats <i>by ${esc(settings.artist)}</i></span>`;
  const assetVersion = settings.assetVersion ? `?v=${encodeURIComponent(settings.assetVersion)}` : "";
  const structuredData = buildStructuredData(settings, page, route, canonical, ogImage);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <meta name="theme-color" content="#171817">
  <title>${esc(title)}</title>
  <meta name="author" content="${esc(settings.artist)}">
  <meta name="description" content="${esc(page.description)}">
  ${page.noIndex ? '<meta name="robots" content="noindex, nofollow">' : '<meta name="robots" content="index, follow, max-image-preview:large">\n  <link rel="canonical" href="' + esc(canonical) + '">'}
  <meta property="og:site_name" content="${esc(settings.name)}">
  <meta property="og:locale" content="en_IN">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(page.description)}">
  <meta property="og:type" content="${esc(ogType)}">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:image" content="${esc(ogImage)}">
  <meta property="og:image:alt" content="${esc(page.imageAlt || title)}">
  ${page.publishedTime ? '<meta property="article:published_time" content="' + esc(page.publishedTime) + '">' : ""}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(page.description)}">
  <meta name="twitter:image" content="${esc(ogImage)}">
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/assets/logo-48.png" type="image/png" sizes="48x48">
  <link rel="icon" href="/assets/logo-96.png" type="image/png" sizes="96x96">
  <link rel="icon" href="/assets/logo-144.png" type="image/png" sizes="144x144">
  <link rel="icon" href="/assets/logo-192.png" type="image/png" sizes="192x192">
  <link rel="apple-touch-icon" href="/assets/logo-180.png" sizes="180x180">
  <link rel="manifest" href="/site.webmanifest">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/style.css${assetVersion}">
  ${structuredData}
  <script type="module" src="/assets/main.js${assetVersion}"></script>
  ${page.type === "wall" ? `<script type="module" src="/assets/wall-preview.js${assetVersion}"></script>` : ""}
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
        ${page.type !== "studio" && settings.whatsapp ? chatLink(whatsapp(settings), "Chat on WhatsApp", "button outline mobile-chat") : ""}
      </nav>
      ${page.type === "studio" ? "" : chatLink(whatsapp(settings), settings.whatsapp ? "Chat on WhatsApp" : "Contact the studio", "button outline header-cta")}
    </div>
  </header>
  <main id="main" tabindex="-1">${page.body}</main>
  <footer class="site-footer">
    <div class="wrap footer-inner">
      <div>
        <a class="brand footer-brand" href="/"><img src="/assets/brand-mark.webp" width="64" height="64" alt="" loading="lazy" decoding="async">${wordmark}</a>
        <p>The painting studio of Saloni Vijay.</p>
        <div class="footer-contacts">
          ${settings.email ? `<a href="mailto:${esc(settings.email)}">${esc(settings.email)}</a>` : ""}
          ${settings.whatsapp ? phoneLink(settings.whatsapp) : ""}
          ${settings.instagram ? instagramLink(settings.instagram) : ""}
          ${settings.address ? '<a class="footer-location" href="/contact/#studio-location">Studio location</a>' : ""}
        </div>
      </div>
      <nav class="footer-nav" aria-label="Footer navigation"><a href="/#gallery">Gallery</a><a href="/about/"${route === "/about/" ? ' aria-current="page"' : ""}>About</a>${navLinks(route)}</nav>
      <div class="footer-bottom"><span>© ${new Date().getUTCFullYear()} ${esc(settings.name)}</span><a href="/#faq">FAQ</a><a href="/privacy/">Privacy</a><a href="/studio/">Studio inbox</a></div>
    </div>
  </footer>
</body>
</html>`;
}

function artCard(item) {
  return `<article class="art-card" data-art-card data-reveal data-category="${esc(item.category)}">
    <a href="${artworkUrl(item)}" class="art-link">
      <div class="art-image"><div class="art-mount tilt" data-tilt><img src="${esc(item.image)}" alt="${esc(item.alt)}" loading="lazy" width="600" height="650"></div><span class="availability">${availability[item.status]}</span></div>
      <div class="art-card-copy"><div><h3>${esc(item.title)}</h3><p>${esc(item.category)} · ${esc(item.medium)}</p></div><span class="art-price">${item.status === "available" ? esc(price(item)) : "View artwork"}<span aria-hidden="true"> ↗</span></span></div>
    </a>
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
  const backdrop = originals[0]?.image || (settings.previewArt && featured.length ? "/art/studio-hero.webp" : "");
  return {
    type: "home",
    description: "Explore original paintings and art prints by Saloni Vijay, request a custom commission, and find upcoming workshops.",
    image: backdrop,
    body: `<section class="hero" aria-labelledby="home-title">
      <div class="hero-background" aria-hidden="true">${backdrop ? `<img class="hero-backdrop" src="${esc(backdrop)}" alt="" decoding="async" fetchpriority="low">` : ""}</div>
      <div class="wrap hero-copy">
        <p class="eyebrow"><span></span> The studio of Saloni Vijay</p>
        <h1 id="home-title">Art that feels like <em>home.</em></h1>
      </div>
      ${featured.length ? `<div class="hero-carousel"${featured.length > 1 ? ' data-carousel role="region" aria-roledescription="carousel" aria-label="Featured paintings"' : ""}>
        <div class="hero-stage" data-carousel-stage>
          ${featured.map((item, index) => {
            const position = index === 0 ? "active" : index === 1 ? "next" : index === featured.length - 1 ? "previous" : index === 2 ? "far-next" : "far-previous";
            return `<figure class="hero-slide" data-position="${position}">
              <div class="hero-art"><div class="hero-mount tilt" data-tilt><img src="${esc(item.image)}" alt="${esc(item.alt)}" width="600" height="650" ${index === 0 ? 'fetchpriority="high"' : 'decoding="async"'}${index ? ' aria-hidden="true"' : ""}></div></div>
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
    ${(originals[0] || works[0]) ? wallFeature(originals[0] || works[0]) : ""}
    <section class="wrap home-secondary">
      <div class="feature-panel" data-reveal><p class="eyebrow"><span></span> Custom commissions</p><h2>Something<br><em>just for you.</em></h2><p>Have a place, colour palette or story in mind? Share your ideas for a one-of-a-kind painting.</p><a class="button cream-button" href="/commissions/">Start a commission</a></div>
      <div class="feature-panel workshop-panel" data-reveal><p class="eyebrow"><span></span> Classes &amp; workshops</p><h2>Make space<br><em>to paint.</em></h2><p>Find upcoming art classes and workshops, or ask about future sessions.</p><a class="button outline" href="/workshops/">Explore workshops</a></div>
    </section>
    ${posts.length ? `<section class="journal-section" aria-labelledby="journal-title"><div class="wrap">
      <div class="section-head"><div><p class="eyebrow"><span></span> Blog</p><h2 id="journal-title">From the <em>studio.</em></h2></div><a class="button outline" href="/blog/">Read the blog</a></div>
      <div class="post-grid">${posts.slice(0, 2).map((post) => postCard(post, works)).join("")}</div>
    </div></section>` : ""}
    <div class="wrap"><section class="post-body" aria-labelledby="home-collecting">
      <h2 id="home-collecting">Find a painting for your space</h2>
      <p>Art Beats by Saloni Vijay is a painting studio for people who want to live with art that feels personal. Browse the gallery to get a sense of Saloni’s approach to floral subjects, portraits, landscapes and abstract colour. Open any piece to see its details and whether it’s an illustrative study or an original available to inquire about.</p>
      <p>Looking for an original painting for your living room or a quieter piece for a bedroom? Start with the wall you see most often. Measure the space above the furniture and look at the wall in daylight and in the evening. You can also see how a piece sits in your room with the <a href="${wallPath}">wall preview</a> before asking the studio about it.</p>
    </section></div>
    ${faqSection(settings)}`,
  };
}

const heading = (label, title, text) => `<div class="page-intro" data-reveal><p class="eyebrow"><span></span> ${label}</p><h1>${title}</h1><p>${text}</p></div>`;

export function about() {
  return {
    title: "About Saloni Vijay",
    description: "Meet Saloni Vijay, the painter behind Art Beats. Explore the studio’s paintings, commissions, art prints and workshops.",
    body: `<div class="wrap page-shell">
      ${heading("Art Beats", "About <em>Saloni Vijay.</em>", "Saloni Vijay is the painter behind Art Beats, a studio for original paintings, custom commissions and time spent making art.")}
      <div class="post-body">
        <section>
          <h2>The paintings</h2>
          <p>Colour, light and brushwork are good places to begin when looking through the <a href="/#gallery">gallery</a>. It brings together different subjects, from floral and botanical studies to portraits, landscapes and abstract pieces. Some works use an easily recognisable subject, such as a face in profile or flowers on stems. In others, the colour and shapes are where your eye settles first.</p>
          <p>When you open a piece, look at what happens around the edges of the subject. A soft transition can lead your eye from a face into the background. A stronger stroke can pull a flower out from the rest of a composition. Those details are easier to notice when you spend a little time with one image. The artwork page also tells you the medium and whether the piece is a preview study. On a phone, open the artwork page to see a larger image than the gallery thumbnail.</p>
        </section>
        <section>
          <h2>Working on a commission</h2>
          <p>A commission starts with something you want to see in a painting. It might be a portrait from a favourite photograph, a landscape connected to a place you remember, or a piece for a room you’ve recently made your own. If you’re unsure how to describe it, begin with what you would like to see every time you walk past it. A photograph, a few colours or a description of the room can help put that into words.</p>
          <p>The <a href="/commissions/">custom painting form</a> has space for your subject, reference links, approximate budget and target date. You can use a painting from the gallery as a starting point by explaining which part you like, such as its palette or the way the subject is framed. Saloni can then discuss the choices for your piece and what will suit the space or occasion.</p>
        </section>
        <section>
          <h2>Living with a piece of art</h2>
          <p>You can start with a picture you love and look for a wall, or start with the wall and work out what would feel right there. Notice when the room gets the light you like best and where you usually sit or stand. That’s the view worth checking before you decide between a wide painting, a vertical picture or a smaller art print.</p>
          <p>The <a href="${wallPath}">wall preview</a> lets you try works in a sample room or against a photo of your space. It can help you choose a position before you check the actual size. The <a href="/prints/">prints page</a> shows sizes and prices when editions of selected original paintings are listed. If you have questions about a particular work, include its title when you <a href="/contact/">contact the studio</a>.</p>
        </section>
        <section>
          <h2>Making time to paint</h2>
          <p>The <a href="/workshops/">workshops page</a> is where you’ll find upcoming painting sessions with Saloni. If a class isn’t listed for the days you have in mind, you can send an inquiry about future dates and say what you’d like to practise. The <a href="/blog/">studio blog</a> also has practical notes for anyone choosing a painting or putting together the first references for a portrait.</p>
        </section>
      </div>
    </div>`,
  };
}

function printCard(item, settings) {
  const orders = item.prints.map((variant, index) => {
    const variantPrice = price({ price: variant.price, currency: item.currency });
    const selection = `${item.title} print · ${variant.size} · ${variantPrice}`;
    const message = `Hello Saloni,\nI’d like to order this edition — ${selection}.\nCould you please confirm availability and share the delivery and payment details?\n${new URL(printUrl(item), settings.domain)}`;
    const orderUrl = settings.whatsapp ? whatsapp(settings, message) : contactUrl("artwork", selection);
    return `<li><span>${esc(variant.size)} <strong>${esc(variantPrice)}</strong></span>
      <div class="print-option-actions">${chatLink(orderUrl, `Order ${variant.size}`, "button outline")}
      <a class="wall-inline-link" href="${esc(wallUrl(item, index))}" aria-label="View ${esc(item.title)} print in ${esc(variant.size)} on your wall">View on your wall</a></div></li>`;
  }).join("");
  return `<article class="art-card print-card" id="${item.id}" data-art-card data-reveal data-category="${esc(item.category)}">
    <a class="print-image art-image" href="${artworkUrl(item)}" aria-label="View original painting ${esc(item.title)}"><div class="art-mount tilt" data-tilt><img src="${esc(item.image)}" alt="${esc(item.alt)}" width="600" height="650" loading="lazy"></div></a>
    <div class="art-card-copy"><div><h3>${esc(item.title)}</h3><p>${esc(item.category)}</p></div></div>
    <ul class="print-options" aria-label="Print sizes and prices for ${esc(item.title)}">${orders}</ul>
  </article>`;
}

export function prints(settings, works) {
  const editions = works.filter((item) => item.prints?.length);
  return {
    title: "Prints",
    description: "Shop prints of original paintings by Saloni Vijay. See available sizes and prices for each artwork.",
    image: editions[0]?.image,
    body: `<section class="wrap page-shell" data-catalog>
      ${heading("Gallery", "Art <em>prints</em>", editions.length ? "Choose a size below each print." + (settings.whatsapp ? " Order through WhatsApp to arrange delivery and payment." : " Contact the studio to arrange delivery and payment.") : "Prints of selected original paintings will be listed here as they become available.")}
      <nav class="gallery-collections" aria-label="Gallery collections">${collectionLinks("/prints/")}</nav>
      ${editions.length ? `${catalogFilters(editions, "Filter prints")}
        <div class="gallery-grid print-grid">${editions.map((item) => printCard(item, settings)).join("")}</div>
        <p class="sr-only" data-catalog-status aria-live="polite"></p>` : ""}
      <div class="post-body">
        <section>
          <h2>Art prints from original paintings</h2>
          <p>An art print is a reproduction of an original painting. It carries the composition and colours of the source artwork into a format you can choose for a particular wall. If you’re browsing wall art prints in India, start with the picture you’d enjoy seeing every day. The subject and palette usually make a bigger difference to the room than the number of pieces you hang.</p>
          <p>When an edition is listed, its page shows the sizes and prices available for that artwork. The <a href="/#gallery">original paintings gallery</a> is a separate place to explore Saloni’s paintings and studies. If you’re drawn to a particular piece and there’s no print listing for it, you can ask the studio whether a print is planned.</p>
        </section>
        <section>
          <h2>Choose a print for your room</h2>
          <p>A floral or botanical art print can bring colour to a room with neutral walls. A landscape may work well above a wide piece of furniture, while a portrait format can sit comfortably on a narrower wall between a window and a doorway. If you like abstract wall art, look for one colour in the composition that feels at home alongside a rug, a cushion or the wood tones in the room.</p>
          <p>For wall art above a sofa, measure the width of the sofa and the open space between its back and the ceiling. Mark out the outside dimensions, including any frame, with painter’s tape and step back. In a bedroom or reading corner, you can try a smaller print and see whether it still feels easy to look at from where you sit.</p>
          <p>If you’re putting two wall prints together, choose a relationship between them. They might share a colour, use different shades of the same hue, or have a similar amount of quiet space around the subject. Lay them side by side on the floor first so you can move them around before deciding where to hang them.</p>
        </section>
        <section>
          <h2>Check size, framing and delivery</h2>
          <p>Use the <a href="${wallPath}">virtual wall preview</a> to compare how a listed print might look in your space. Check the dimensions on its listing before choosing a frame or making holes in the wall. If you have a frame already, measure the visible opening as well as its outer edges.</p>
          <p>Before ordering, confirm the print size, framing options and delivery arrangements with the studio. If you’re choosing a print as a gift, share the occasion and the date you need it. <a href="/contact/">Contact the studio</a> if you’d like help choosing between sizes or asking about a particular artwork.</p>
        </section>
      </div>
    </section>`,
  };
}

function wallRoom(item, lazy = false) {
  return `<div class="wall-scene" aria-hidden="true">
    <img class="wall-room" src="${sampleRoom}" alt="" width="1440" height="960"${lazy ? ' loading="lazy" decoding="async"' : ""}>
    <img class="wall-hanging" src="${esc(item.image)}" alt=""${lazy ? ' loading="lazy" decoding="async"' : ""}>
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
    description: "Preview Saloni’s original paintings and prints on your own wall using your camera or a room photo.",
    image: sampleRoom,
    body: `<section class="wrap page-shell wall-page" aria-labelledby="wall-title">
      <div class="page-intro wall-intro"><h1 id="wall-title">How It Looks on <em>Your Wall</em></h1>
      ${first ? "<p>Try an artwork in the sample room, or see it on your own wall.</p>" : '<p>Artworks will be available to preview as they’re added to the <a href="/#gallery">gallery</a>.</p>'}</div>
      ${first ? `<div class="wall-editor" data-wall-preview>
        <div class="wall-visual">
          <div class="wall-stage">
            ${wallRoom(first)}
            <canvas data-wall-canvas tabindex="0" role="img" aria-label="Wall preview" aria-describedby="wall-position-help" hidden></canvas>
            <video data-wall-video muted autoplay playsinline hidden></video>
          </div>
          <p class="wall-caption" data-wall-source>Sample room</p>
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
              <button type="button" class="wall-inline-link" data-wall-sample hidden>Use sample room</button>
            </div>
            <input type="file" accept="image/*" data-wall-file hidden>
            <input type="file" accept="image/*" capture="environment" data-wall-camera-file hidden>
            <p class="wall-note">Camera and photos stay on your device.</p>
            <p class="wall-status" role="status" data-wall-status></p>
          </fieldset>
          <div class="wall-control-group">
            <label for="wall-artwork">Artwork</label>
            <select id="wall-artwork">${works.map((item) => `<option value="${item.id}" data-image="${esc(item.image)}" data-editions="${esc(JSON.stringify([item.size || "", ...(item.prints ?? []).map(({ size }) => size)]))}" data-preview="${item.status === "preview"}"${item === first ? " selected" : ""}>${esc(item.title)}</option>`).join("")}</select>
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
      <div class="post-body">
        <section>
          <h2>Preview a painting on your wall</h2>
          <p>Use this virtual art preview to see how a painting might sit above a sofa, a console or a bed. Start with the sample room if you’re browsing. To try your own wall, choose a room photo or use the camera option. Pick an artwork from the list, then move it over the wall and adjust the preview size. If the artwork has print editions, choose an edition to compare it with the original.</p>
          <p>For a useful room photo, stand back far enough to include the wall and the furniture underneath it. Take the photo straight on if you can. A photo taken from the corner can make the wall look narrower on one side. Include the edges of nearby windows or doors if you’re trying to fit a painting between them.</p>
        </section>
        <section>
          <h2>Compare placement before you hang</h2>
          <p>Try the painting at the centre of the furniture first. Then move it slightly up or down to see where the gap feels comfortable. If you’re deciding between a larger painting and a smaller art print, compare both at the same spot before trying another wall. A photo taken at the time of day you use the room most often will also help you judge how the colours feel in your usual lighting.</p>
          <p>Treat the on-screen scale as a guide. Before making a decision, check the measurements on the artwork or <a href="/prints/">print listing</a>, allow for any frame, and mark the dimensions on your wall. Step back to your usual seat or doorway for one final look.</p>
        </section>
      </div>
    </section>`,
  };
}
const nameEmail = `<div class="form-row"><label>Your name <input name="name" autocomplete="name" required maxlength="100"></label><label>Email address <input type="email" name="email" autocomplete="email" required maxlength="254"></label></div>`;
const formEnd = (label, privacyNote = "Your details are used to reply to this inquiry.") => `<div class="trap" aria-hidden="true"><label>Leave this field empty <input name="website" tabindex="-1" autocomplete="off"></label></div>
  <noscript><p class="form-note">Enable JavaScript to submit this form, or contact Saloni on WhatsApp.</p></noscript>
  <p class="form-note">${privacyNote} <a href="/privacy/">Privacy details</a></p>
  <button type="submit" class="button primary">${label}</button>
  <p class="form-status" data-status role="status"></p>`;

function faqSection(settings) {
  return `<section class="faq-section wrap" id="faq" aria-labelledby="faq-title" itemscope itemtype="https://schema.org/FAQPage">
    <div class="section-head"><h2 id="faq-title">Frequently asked <em>questions</em></h2><a href="#ask-a-question">Ask a question ↓</a></div>
    <div class="faq-layout">
      <div class="faq-entries" data-reveal>${faqEntries()}<div data-published-faq></div></div>
      <form id="ask-a-question" class="form-card" data-inquiry="faq" method="post" action="/api/inquiries">
        <h3>Ask Saloni</h3>
        ${nameEmail}
        <label>Your question <textarea name="message" rows="4" maxlength="500" required></textarea></label>
        ${formEnd("Send question", "Saloni may publish an edited question and answer here. Your name and email stay private.")}
        ${settings.whatsapp ? `<div data-faq-fallback hidden>${chatLink(whatsapp(settings, "Hello Saloni,\nI was browsing your website and have a question about your work.\nCould you please help me with my inquiry?"), "Ask on WhatsApp", "button outline")}</div>` : ""}
      </form>
    </div>
  </section>`;
}

export function artworkPage(settings, item, works = []) {
  const canBuy = item.status === "available";
  const preview = item.status === "preview";
  const message = `Hello Saloni,\nI’m interested in purchasing the original painting “${item.title}”${item.price == null ? "" : " (" + price(item) + ")"}.\nCould you please confirm availability and share the shipping and payment details?\n${new URL(artworkUrl(item), settings.domain)}`;
  const index = works.findIndex((work) => work.id === item.id);
  const next = index === -1 || works.length < 2 ? null : works[(index + 1) % works.length];
  return {
    title: item.title,
    description: item.description,
    image: item.image,
    imageAlt: item.alt,
    noIndex: preview,
    type: "artwork",
    schema: preview ? undefined : ({ canonical, ogImage, personId }) => ({
      "@type": "VisualArtwork",
      name: item.title,
      description: item.description,
      url: canonical.href,
      image: ogImage.href,
      artMedium: item.medium,
      genre: item.category,
      creator: { "@id": personId },
      ...(canBuy && item.price != null ? {
        offers: {
          "@type": "Offer",
          price: item.price,
          priceCurrency: item.currency || "INR",
          availability: "https://schema.org/InStock",
          url: canonical.href,
        },
      } : {}),
    }),
    body: `<div class="wrap detail-page">
      <a class="back-link" href="/#gallery">Back to the gallery</a>
      <div class="detail-grid">
        <div class="art-viewer" data-reveal>
          <div class="detail-image tilt" data-tilt><img src="${esc(item.image)}" alt="${esc(item.alt)}" width="720" height="800"></div>
          <button type="button" class="button outline view-button" data-zoom>View artwork up close</button>
          <a class="button cream-button view-button" href="${wallUrl(item)}">View on your wall</a>
        </div>
        <section class="detail-copy" data-reveal>
          <p class="eyebrow"><span></span> ${availability[item.status]}</p>
          <h1>${esc(item.title)}</h1><p>${esc(item.description)}</p>
          <dl class="art-facts"><div><dt>Medium</dt><dd>${esc(item.medium)}</dd></div><div><dt>Style</dt><dd>${esc(item.category)}</dd></div>${item.size ? "<div><dt>Size</dt><dd>" + esc(item.size) + "</dd></div>" : ""}</dl>
          ${canBuy ? '<p class="price-large">' + esc(price(item)) + '</p><div class="actions">' + chatLink(whatsapp(settings, message), settings.whatsapp ? "Checkout on WhatsApp" : "Ask about buying") + '<a class="button outline" href="' + contactUrl("artwork", item.title) + '">Inquire on the website</a></div><p class="form-note">Confirm availability, delivery and payment with Saloni in WhatsApp.</p>' : preview ? '<p class="form-note">' + sampleNotice + '</p><a class="button primary" href="/commissions/">Ask about a similar piece</a>' : '<a class="button primary" href="/commissions/">Commission a similar piece</a>'}
          ${!preview && item.prints?.length ? `<p><a href="${printUrl(item)}">View print sizes and prices</a></p>` : ""}
        </section>
      </div>
      ${next ? `<nav class="artwork-next" aria-label="Keep exploring"><div><p class="eyebrow"><span></span> Next artwork</p><h2>${esc(next.title)}</h2></div><a class="button outline" href="${artworkUrl(next)}">View next artwork</a></nav>` : ""}
      <dialog class="art-dialog" aria-label="${esc(item.title)} close-up"><form method="dialog"><button class="button cream-button" autofocus>Close</button></form><img src="${esc(item.image)}" alt="${esc(item.alt)}"></dialog>
    </div>`,
  };
}

export function commission(works) {
  const portrait = works.find((item) => item.category === "Portrait");
  const examples = portrait ? [portrait, ...works.filter((item) => item !== portrait).slice(0, 2)] : works.slice(0, 3);
  return {
    title: "Commissions",
    description: "Request a custom painting from Saloni Vijay. Share your idea, size, budget and references.",
    body: `<div class="wrap page-shell">
      ${heading("Custom paintings", "A piece <em>of your own.</em>", "Tell me what you’d like painted, where it will live, and what you want it to feel like.")}
      <div class="form-layout">
        <aside class="side-panel">
          <h2>Find a starting point</h2>
          <p>Use a gallery piece as a reference, or bring your own idea.</p>
          ${examples.length ? '<div class="reference-grid">' + examples.map((item) => '<button class="reference" type="button" data-reference="' + esc(item.title) + '" aria-pressed="false"><img src="' + esc(item.image) + '" alt="" width="120" height="112" loading="lazy"><span>' + esc(item.title) + '</span></button>').join("") + "</div>" : ""}
          ${examples.some((item) => item.status === "preview") ? '<p class="form-note">Preview references are illustrative studies.</p>' : ""}
          <h3>How it works</h3>
          <ol class="process-list"><li>Share your idea and any reference links.</li><li>Discuss size, materials, timing and price with Saloni.</li><li>Arrange payment and delivery on WhatsApp.</li></ol>
        </aside>
        <form class="form-card" data-inquiry="commission" method="post" action="/api/inquiries">
          <h2>Commission request</h2>${nameEmail}
          <label>Type of painting <select name="commissionType" required><option value="">Choose a style</option><option>Botanical / floral</option><option>Landscape / seascape</option><option>Abstract</option><option>Portrait</option><option>Something else</option></select></label>
          <label>Tell me about your idea <textarea name="message" rows="5" maxlength="2500" required placeholder="Subject, colours, occasion or anything you have in mind"></textarea></label>
          <div class="form-row"><label>Preferred size <input name="size" maxlength="100" placeholder="Optional"></label><label>Approximate budget <input name="budget" maxlength="100" placeholder="Optional, in INR"></label></div>
          <label>Target date <input type="date" name="date"></label>
          <label>Gallery reference <input name="galleryReference" maxlength="180" placeholder="Optional"></label>
          <label>Reference links <textarea name="references" rows="2" maxlength="800" placeholder="Optional. Paste links to images Saloni can view."></textarea></label>
          ${formEnd("Send commission request")}
        </form>
      </div>
      <div class="post-body">
        <section>
          <h2>Commission a custom painting</h2>
          <p>A custom painting can begin with a person, a place you remember, or a colour you want to bring into a room. If you’re commissioning a painting from a photo, think about what drew you to the image. It could be someone’s expression, the way the light falls, or a small detail that reminds you of the occasion. Mention that detail in your request so Saloni knows where to start.</p>
          <p>You can also bring an idea for a botanical painting, a landscape or seascape, or an abstract piece. A garden photo might suggest a palette and a few shapes. A photograph from a trip could help describe how the water or sky looked that day. If you’re choosing art for a particular room, a photo of the wall and a few colours you like are useful starting points.</p>
        </section>
        <section>
          <h2>Request a portrait from a photo</h2>
          <p>Start with one clear photo when requesting a custom portrait painting. For a couple or family portrait, choose an image where the faces are easy to see and the people look relaxed. If you’re working from separate photos, describe who should appear and what you’d like the composition to feel like. Share the reference links in the form so Saloni can look at the photos with your notes in mind.</p>
          <p>A personalised portrait can make a thoughtful anniversary, wedding or birthday gift. If the painting is a surprise, include the date you need it and any practical details you already know, such as the space the recipient has for it. If you have a photograph you love but are unsure whether it has enough detail, share it along with a second angle and ask what could work. The <a href="/blog/references-for-a-portrait-commission/">guide to portrait reference photos</a> has more examples.</p>
        </section>
        <section>
          <h2>Decide on size, budget and timing</h2>
          <p>You can send an inquiry while you’re still deciding on dimensions. If the work is going above furniture, measure the usable width and height of the wall and note anything nearby, such as a lamp, shelf or switch. Mention whether you’re picturing a vertical, horizontal or square piece. A few measurements make it easier to discuss what will fit and how much space to leave around the painting.</p>
          <p>The quote depends on the proposed size, materials and details of the piece. A portrait with several people may call for a different size and level of detail than a simple study of one person. Share an approximate budget if you have one, and say which parts of the idea you’d most like to keep. Saloni can discuss the scope, price and expected timing with you before payment is arranged.</p>
          <p>Include your target date if the painting is for a celebration or a move. Mention whether that’s the event date or the day you need to have the artwork in hand. If the date is flexible, say so. It gives you more room to explore the size or composition before you settle on the details.</p>
        </section>
        <section>
          <h2>What to put in your request</h2>
          <p>A short message is enough to start. Include the subject, the mood, any reference links, and the size or budget you’re considering. If you saw an example in the <a href="/#gallery">gallery</a>, use its name and say what you liked about it. Once the studio has read your inquiry, you can discuss the details and arrange payment and delivery on WhatsApp.</p>
        </section>
      </div>
    </div>`,
  };
}

export function workshops(events) {
  return {
    title: "Workshops",
    description: "Find upcoming painting classes and workshops from Art Beats by Saloni Vijay.",
    body: `<div class="wrap page-shell">
      ${heading("Classes &amp; workshops", "Make space<br><em>to paint.</em>", "Explore upcoming workshops and painting sessions with Saloni.")}
      ${events.length ? '<div class="event-grid">' + events.map((event) => `<article class="form-card event"><p class="eyebrow"><span></span> ${esc(event.date)}</p><h2>${esc(event.title)}</h2><p class="event-place">${esc(event.location)}</p><p>${esc(event.description)}</p><a class="button primary" href="${contactUrl("workshop", event.title)}">Ask about this workshop</a></article>`).join("") + "</div>" : `<section class="empty-panel"><span class="empty-icon" aria-hidden="true">✦</span><h2>New dates coming soon</h2><p>Ask about future painting sessions or tell Saloni what you’d like to learn.</p><a class="button primary" href="/contact/?workshop=Upcoming%20workshops">Ask about workshops</a></section>`}
      <div class="post-body">
        <section>
          <h2>Find a painting workshop that suits you</h2>
          <p>A painting workshop is a way to set aside time to make something and try a technique with guidance. If you’re looking for a beginner painting class, think about what you’d like to get more comfortable with. You might want to learn how to mix a limited palette, sketch a simple composition, or see what happens when you build colour in layers.</p>
          <p>If you’ve painted before, mention the materials you’ve used and what you want to practise next. For example, you might feel comfortable copying shapes but want to work on shadows, or have a good eye for colour and want to try looser brushwork. That makes it easier to ask whether a particular session suits your experience.</p>
        </section>
        <section>
          <h2>Ideas for your first session</h2>
          <p>If you like floral painting, try observing how one flower changes colour from the part facing the light to the part in shadow. For a landscape, look for a few big shapes first, such as the sky, a line of trees and the ground in front. For an abstract painting exercise, try mixing a few shades of one colour and noticing how they look next to a warm or cool accent.</p>
          <p>Bring up the kind of art you’d like to try when you ask about future classes. You can share whether you’re looking for an introduction to painting or a chance to spend longer on one subject. A photo or an example from the <a href="/#gallery">gallery</a> can help explain the colours or approach you’re interested in.</p>
        </section>
        <section>
          <h2>Ask about dates and materials</h2>
          <p>Check the workshop listing for the date, location and topic when a session is announced. Before booking, ask how long it lasts, what materials to bring and what level it’s intended for. If you’re enquiring for more than one person, mention how many would like to join and whether everyone has similar painting experience.</p>
          <p>You can use the <a href="/contact/?workshop=Upcoming%20workshops">workshop inquiry form</a> even when no dates are listed. Include the days that tend to work for you and the kind of painting you’d like to learn. If you’re deciding whether to bring materials you already own, include what you have so you can check what will be useful for the session.</p>
        </section>
      </div>
    </div>`,
  };
}

export function contact(works, settings) {
  return {
    title: "Contact",
    description: "Ask Art Beats by Saloni Vijay about paintings, commissions, and workshops by website inquiry or WhatsApp.",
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
        ${settings.whatsapp ? chatLink(whatsapp(settings), "Chat on WhatsApp", "button outline") : ""}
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
          <h2>Send an inquiry</h2>${nameEmail}
          <label>Topic <select name="kind"><option value="general">General inquiry</option><option value="purchase">Buying a painting</option><option value="workshop">Classes and workshops</option></select></label>
          <label>Subject <input name="subject" maxlength="180" list="artwork-options" placeholder="Optional"></label>
          <datalist id="artwork-options">${works.filter((item) => item.status !== "preview").map((item) => "<option value=\"" + esc(item.title) + "\"></option>").join("")}</datalist>
          <label>Message <textarea name="message" rows="6" maxlength="2500" required></textarea></label>
          ${formEnd("Send inquiry")}
        </form>
      </div>
      <div class="post-body"><section>
        <h2>What to include in your message</h2>
        <p>If you’re asking about buying an original painting or an art print, include the artwork title and the size you’re considering. For questions about delivery, share the city or PIN code where the piece would be sent. If you’re asking about painting classes, share what you’d like to learn and the dates that work for you.</p>
      </section></div>
    </div>`,
  };
}

function postCard(post, works) {
  const cover = works.find((item) => item.id === post.coverArtwork);
  return `<article class="post-card" data-reveal><a href="${postUrl(post)}" class="post-link">
    ${cover ? `<div class="post-image"><img src="${esc(cover.image)}" alt="" width="560" height="416" loading="lazy"></div>` : ""}
    <div class="post-copy"><p class="post-meta">${esc(post.category)} <span>·</span> <time datetime="${esc(post.date)}">${dateLabel(post.date)}</time></p>
    <h3>${esc(post.title)}</h3><p>${esc(post.summary)}</p><span class="post-action">Read article</span></div>
  </a></article>`;
}

export function blog(posts, works) {
  return {
    title: "Blog",
    description: "Notes from Art Beats by Saloni Vijay on choosing paintings, commissioning portraits, and making space for art.",
    body: `<div class="wrap page-shell">
      ${heading("The studio blog", "Notes on <em>art &amp; making.</em>", "Ideas for living with paintings, choosing a piece, and planning a commission.")}
      ${posts.length ? '<div class="post-grid blog-grid">' + posts.map((post) => postCard(post, works)).join("") + '</div>' : '<p>Studio notes are coming soon.</p>'}
      <div class="post-body"><section>
        <h2>Buying art and planning a portrait</h2>
        <p>If you’re wondering how to choose a painting for a living room wall, start with the guide to size, colour and lighting. If you’re planning to commission a painting from a photo, read the portrait guide for practical suggestions on choosing a reference and describing the finished piece you have in mind.</p>
      </section></div>
    </div>`,
  };
}

export function blogPost(post, works) {
  const cover = works.find((item) => item.id === post.coverArtwork);
  return {
    title: post.title,
    description: post.summary,
    image: cover?.image,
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
      ${cover ? `<figure class="post-figure"><img src="${esc(cover.image)}" alt="${esc(cover.alt)}" width="880" height="500"><figcaption>${esc(cover.title)}${cover.status === "preview" ? " · Illustrative artwork" : ""}</figcaption></figure>` : ""}
      <div class="post-body">${post.sections.map((section) => `<section><h2>${esc(section.title)}</h2>${section.paragraphs.map((paragraph) => "<p>" + esc(paragraph) + "</p>").join("")}</section>`).join("")}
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

export function privacy() {
  return {
    title: "Privacy",
    description: "Read how Art Beats by Saloni Vijay handles website inquiries, FAQ questions, wall preview camera photos, and WhatsApp chats.",
    body: `<div class="wrap page-shell prose">
      ${heading("Art Beats by Saloni Vijay", "Privacy", "How the studio handles what you share through this website.")}
      <h2>Website inquiries</h2><p>When you submit a form, the studio receives your name, email address, message and any commission details or reference links you provide. This information is stored by Cloudflare for Saloni to review and reply to your request. A scrambled identifier helps limit spam.</p>
      <h2>FAQ questions</h2><p>Saloni may publish an edited version of a question submitted through the FAQ with a public answer. The name and email fields stay in the private Studio inbox.</p>
      <h2>Wall preview</h2><p>The wall preview uses your camera only when you choose to turn it on. The camera feed and wall photos are processed in your browser and stay on your device.</p>
      <h2>WhatsApp</h2><p>WhatsApp links open a chat with the studio. Messages you send there are handled in WhatsApp. Arrange payment details directly with Saloni in that chat.</p>
      <h2>Contact</h2><p>Use the <a href="/contact/">contact page</a> to ask about or request deletion of a website inquiry.</p>
    </div>`,
  };
}

export function notFound() {
  return {
    title: "Page unavailable", description: "Return to the Art Beats by Saloni Vijay gallery.", noIndex: true,
    body: `<div class="wrap page-shell">${heading("Art Beats by Saloni Vijay", "Page unavailable", "The page you requested may have moved.")}<a class="button primary" href="/">Back to the studio</a></div>`,
  };
}
