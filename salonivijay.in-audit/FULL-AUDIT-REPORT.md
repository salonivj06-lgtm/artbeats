# SEO Audit Report — salonivijay.in (Art Beats by Saloni Vijay)

- **Audit Date:** 2 January 2027
- **Overall SEO Health Score:** **58.4 / 100** (Needs Improvement — strong visual/technical base, high-impact fixes identified)
- **Business Type:** Hybrid Art Studio / E-commerce / Local Service (Jaipur, Rajasthan, India + global inquiries)
- **Scope:** 24 live URLs crawled, 32 images measured, 15 edge/redirect tests, 6 Playwright CWV/visual captures (desktop & mobile), plus source repo mapping.

## Category Scores

| Category | Weight | Score | Key Driver |
|----------|--------|-------|------------|
| Technical SEO | 22% | 68/100 | Clean HTTPS, 1-hop redirects, sitemap, robots, TTFB 120–340ms. Gaps: no HSTS, CSP blocks CF beacon, CF email 404, missing lastmod, homepage no-store. |
| Content Quality | 23% | 50/100 | Authentic artist voice & clear FAQ, but thin artwork (90–109w), blog (178–190w), workshops (52w), commissions (198w), interiors (248w) & empty /prints/. |
| On-Page SEO | 20% | 66/100 | Unique titles/metas, single H1, clean slugs. Gaps: all 9 artwork metas 161–200 chars, blog titles >60, short metas, keyword-light H1, /blog/ H1→H3 skip. |
| Schema / Structured Data | 10% | 64/100 | Valid JSON-LD @graph (Org/Person/WebSite/VisualArtwork). Gaps: no ArtGallery/LocalBusiness NAP, no Product/merchant fields, limited sameAs. |
| Performance (CWV) | 10% | 42/100 | Severe homepage CLS = 0.517 (desktop) / 0.329 (mobile) from hero left/width transitions; desktop LCP 4.67s; fonts not preloaded; subpages fast. |
| AI Search / GEO | 10% | 58/100 | SSR HTML, AI bots allowed, FAQ present. Gaps: no llms.txt, thin answer depth, minimal external citations/GBP/reviews, CF hides email. |
| Images | 5% | 46/100 | Smart 640/1280 WebP build pipeline. Gaps: broken blog cover images (preview bug), 400 KB logo.png OG on 8 pages, 8 raw JPG/WebP 309 KB–1.22 MB. |

## Critical & High-Priority Fixes

### SEO-01 [Critical] — / (Homepage)
- **Category:** Performance (CWV) | **Effort:** Medium | **Impact:** High | **Source:** `public/assets/style.css (lines ~183–220); public/assets/main.js (showPainting)`
- **Evidence:** Severe CLS = 0.517 (desktop) and 0.329 (mobile) — threshold is ≤ 0.10. PerformanceObserver confirms shifts come from FIGURE.hero-slide animating layout properties (left, width) during carousel auto-advance.
- **Exact Change:** Refactor .hero-slide positioning to a fixed responsive card width and animate ONLY GPU-composited `transform: translateX(...) scale(...)` and `opacity`. Remove `left` and `width` from CSS `transition`. Set explicit `aspect-ratio` on .hero-stage and .hero-art.
- **Verify:** Re-run Lighthouse/Playwright on / desktop & mobile for 10s; CLS must drop below 0.05 across 2+ slide transitions.

### SEO-02 [Critical] — / (Homepage, 390px mobile)
- **Category:** UX / Mobile | **Effort:** Low | **Impact:** High | **Source:** `public/assets/style.css (lines ~175–230, mobile media query)`
- **Evidence:** Visual bug confirmed in home_mobile.png: landscape slide ('In Good Stripes') overflows off the left edge and clips right into the next slide ('A Turban of Many Colours'), truncating both artwork titles.
- **Exact Change:** On `@media (max-width: 640px)`, set active .hero-slide width to `min(82vw, 320px)` centered at `left: 50%; transform: translateX(-50%)` and shift prev/next slides fully off-stage (`translateX(±120%)`) or hide them visually (`opacity: 0; pointer-events: none`). Apply `max-width: 100%` to landscape orientation override on mobile.
- **Verify:** Inspect 390×844 & 360×800 screenshots across all 5 slides; zero horizontal clipping or overlapping titles.

### SEO-03 [Critical] — /blog/choosing-a-painting-for-your-space/ & /blog/references-for-a-portrait-commission/
- **Category:** Images | **Effort:** Low | **Impact:** High | **Source:** `content/blog.json (lines 6, 33); scripts/build.mjs (validation loop ~line 70)`
- **Evidence:** BOTH published blog posts have NO cover image rendered in body AND fall back to 608×608 logo.png (400 KB) for og:image / twitter:image. Root cause: coverArtwork references 'wild-bloom' and 'quiet-in-rose', which have status='preview' and get stripped by visibleCatalog().
- **Exact Change:** Change `coverArtwork` in content/blog.json to live published originals: e.g., `'where-the-land-folds'` (or `'in-good-stripes'`) for 'choosing-a-painting-for-your-space', and `'beneath-a-gilded-veil'` (or `'a-turban-of-many-colours'`) for 'references-for-a-portrait-commission'. Add a build assertion in scripts/build.mjs failing if a blog post's coverArtwork is missing from `display.works`.
- **Verify:** Rebuild & inspect both blog URLs: `<figure class='post-figure'>` renders a real painting WebP and `og:image` points to that painting (not logo.png).

### SEO-04 [High] — All public pages
- **Category:** Technical SEO | **Effort:** Low | **Impact:** Medium | **Source:** `public/_headers (line 6) OR Cloudflare Dashboard → Web Analytics`
- **Evidence:** CSP console error on EVERY page tested (6/6 Playwright runs): Cloudflare auto-injects `static.cloudflareinsights.com/beacon.min.js`, which is blocked by `script-src 'self' https://www.googletagmanager.com`.
- **Exact Change:** Choose ONE: (A - Recommended) Disable Cloudflare Web Analytics auto-injection in Cloudflare Dashboard → Analytics & Logs → Web Analytics (since GA4 G-06XFF83792 is already active), avoiding extra JS overhead; OR (B) add `https://static.cloudflareinsights.com` to `script-src` and `https://cloudflareinsights.com` to `connect-src` in public/_headers.
- **Verify:** Open DevTools console on /, /about/, /artwork/*/: zero CSP violation errors.

### SEO-05 [High] — All pages (HTTP headers)
- **Category:** Technical SEO | **Effort:** Low | **Impact:** Medium | **Source:** `public/_headers (under `/*` block)`
- **Evidence:** Missing `Strict-Transport-Security` (HSTS) response header on all pages (confirmed on /, /about/, /artwork/*/, /view-on-your-wall/).
- **Exact Change:** Add `Strict-Transport-Security: max-age=31536000; includeSubDomains` under `/*` in public/_headers (or enable HSTS in Cloudflare Dashboard → SSL/TLS → Edge Certificates). Only add `; preload` once you confirm all subdomains use HTTPS.
- **Verify:** `curl -I https://salonivijay.in/` returns `strict-transport-security: max-age=31536000; includeSubDomains`.

### SEO-06 [High] — / (Homepage desktop & mobile)
- **Category:** Performance (CWV) | **Effort:** Low | **Impact:** High | **Source:** `src/pages.mjs (layout `<head>` lines ~170–215)`
- **Evidence:** Homepage LCP = 4,668 ms desktop (Poor, H1 font-blocked) and 3,112 ms mobile (Needs Improvement). Load time 8.76s desktop / 6.73s mobile. Total page transfer ~1.40–1.48 MB.
- **Exact Change:** In `src/pages.mjs` `<head>`, add `<link rel='preload' href='/assets/fonts/instrument-serif-v5.woff2' as='font' type='font/woff2' crossorigin>` and `<link rel='preload' href='/assets/fonts/dm-sans-v17.woff2' as='font' type='font/woff2' crossorigin>`. On homepage, also preload the first hero artwork 640w WebP (`imagesrcset`/`imagesizes`). Consider adding italic serif preload only if above the fold (it is — 'home.').
- **Verify:** Desktop & mobile LCP drops below 2,500 ms in Lighthouse/Playwright.

### SEO-07 [High] — All 9 raw artwork JPEGs & hanuman-in-prayer WebP
- **Category:** Images | **Effort:** Medium | **Impact:** High | **Source:** `public/art/*-artwork.jpg; scripts/display-images.mjs (line 16); src/pages.mjs (artworkPage ~line 583, home ~line 289)`
- **Evidence:** Unoptimized source images served as sitemap `<image:loc>` and homepage `og:image`: leaves-in-gold (1,221.8 KB), across-the-desk (1,033.4 KB), garlands-of-gold (1,003.5 KB), beneath-a-gilded-veil (973.0 KB), a-turban-of-many-colours (773.8 KB), hanuman-in-prayer-1150x1380.webp (680.6 KB), into-the-blue (402.5 KB), in-good-stripes (309.6 KB).
- **Exact Change:** 1) Re-encode public/art/*-artwork.jpg to max 1600px wide progressive JPEG at quality 80–82 (target 150–300 KB each) — keeping quality crisp for zoom modal. 2) Lower hanuman-in-prayer WebP quality from 93 to 82 in display-images.mjs. 3) Point `sitemapImage` in artworkPage() to `item.displayImage?.large?.src` (or compressed 1200w JPEG) for consistent fast indexing. 4) Point homepage `og:image` to compressed share preview / 1200×630 card instead of 973 KB JPEG.
- **Verify:** Every file in `sitemap.xml` `<image:loc>` and `og:image` is ≤ 300 KB (down from 1.22 MB).

### SEO-08 [High] — All 9 artwork pages (/artwork/*/)
- **Category:** On-Page SEO | **Effort:** Low | **Impact:** High | **Source:** `src/pages.mjs (artworkPage line ~577); content/artworks.json`
- **Evidence:** ALL 9 artwork pages have meta descriptions of 161–200 chars (truncated in Google SERPs; target 120–155 chars). See 'Page-by-Page Audit' sheet for exact ready-to-paste copy for all 9 pages.
- **Exact Change:** Add a dedicated `metaDescription` field (120–155 chars, natural keyword + price/medium + CTA) to artworkPage() — fallback to smart word-boundary truncation ≤155 chars. See 'Page-by-Page Audit' tab for exact rewrites per painting (e.g. include 'acrylic painting by Saloni Vijay', size, availability/price, 'Shop at Art Beats.').
- **Verify:** Re-crawl all 9 artwork URLs: every meta description is 120–155 chars and unique.

### SEO-09 [High] — 2 Blog Posts (/blog/*/)
- **Category:** On-Page SEO | **Effort:** Low | **Impact:** Medium | **Source:** `src/pages.mjs (layout line ~162, blogPost line ~785); content/blog.json`
- **Evidence:** Both blog post titles exceed 60 chars ('Choosing a painting for your space | Art Beats by Saloni Vijay' = 62 chars; 'What to share for a portrait commission | Art Beats by Saloni Vijay' = 67 chars) and meta descriptions are too short (85 & 79 chars vs 120–155).
- **Exact Change:** In layout(), use shorter brand suffix ` | Saloni Vijay` or ` | Art Beats` when `page.title.length + 28 > 60` (e.g. 'Choosing a Painting for Your Space | Art Beats' = 46 chars; 'Portrait Commission Photo Guide | Art Beats' = 43 chars). Expand blog `summary` or add `metaDescription` (135–155 chars). Exact copy provided in 'Page-by-Page Audit'.
- **Verify:** Both blog post titles ≤ 60 chars and meta descriptions 120–155 chars.

### SEO-10 [High] — Global (@graph) — Local SEO entity
- **Category:** Schema / Structured Data | **Effort:** Low | **Impact:** High | **Source:** `src/pages.mjs (buildStructuredData lines ~88–112); content/studio.json`
- **Evidence:** Missing `ArtGallery` / `LocalBusiness` schema despite full physical NAP address (`39, Nandani Heights, Shyam Nagar, Jaipur, Rajasthan 302019, IN`), phone `+918290944789`, and Google Maps link in footer & /contact/.
- **Exact Change:** Upgrade the organization node (or add alongside) to `@type: ['Organization', 'ArtGallery']` (valid Schema.org subtype of LocalBusiness). Add: `telephone`, `priceRange: '₹₹'`, `address` (PostalAddress), `geo` (lat/lng of Shyam Nagar, Jaipur), `areaServed: ['Jaipur', 'India', 'Worldwide']`, `openingHoursSpecification` (confirm visit-by-appointment / reply hours 17:00–18:00 IST), and `hasMap` (Google Maps URL). Verify in Google Rich Results Test.
- **Verify:** Schema.org Validator passes with 0 errors and detects ArtGallery + PostalAddress + areaServed.

### SEO-11 [High] — All 9 artwork pages (/artwork/*/)
- **Category:** Schema / Structured Data | **Effort:** Medium | **Impact:** High | **Source:** `src/pages.mjs (artworkPage schema lines ~586–605)`
- **Evidence:** Artwork pages output only `VisualArtwork` with basic `Offer` (missing on sold items). Google Merchant/Shopping rich results require `Product` properties (`brand`, `sku`, `itemCondition`, `availability` including `SoldOut`, `shippingDetails`, `hasMerchantReturnPolicy`, `priceValidUntil`).
- **Exact Change:** Emit dual-typed `['VisualArtwork', 'Product']` (or linked `Product` node) in artworkPage() schema. Include: `sku: item.id`, `brand: { '@id': orgId }`, `material: item.medium`, `Offers` for ALL pieces (`InStock` for available, `SoldOut` for sold, `LimitedAvailability` for reserved), `itemCondition: 'https://schema.org/NewCondition'`, plus `shippingDetails` (`OfferShippingDetails` for IN) and `hasMerchantReturnPolicy` (`MerchantReturnPolicy` with required `returnPolicyCountry: 'IN'`). Note: verify actual return/no-return policy before publishing.
- **Verify:** Google Rich Results Test detects valid Product snippet with 0 critical errors on available & sold paintings.

### SEO-12 [High] — All 9 artwork pages (/artwork/*/)
- **Category:** Content Quality | **Effort:** High | **Impact:** High | **Source:** `content/artworks.json (add story/placement/details fields); src/pages.mjs (artworkPage body)`
- **Evidence:** Thin product content: 90–109 words of main text per artwork page (recommended minimum for Product pages is 400+ words, 80%+ unique). Low semantic depth prevents ranking for descriptive art queries (e.g., 'textured gold monochrome portrait canvas India').
- **Exact Change:** Expand each artwork page to 350–500 unique words by adding structured collector sections: (1) Inspiration & Story (100w), (2) Texture, Finish & Framing Details (80w), (3) Where It Fits / Room Styling Ideas (80w — link to /view-on-your-wall/ and /paintings-for-interior-designers/), (4) Shipping, Care & Authenticity (60w), plus (5) Related Artworks in the same/adjacent style (3 internal links instead of 1 'Next artwork').
- **Verify:** All 9 artwork pages reach ≥ 350 unique main-content words and include 3+ contextual internal links.

### SEO-13 [High] — 2 Blog Posts + Content Hub (/blog/*/)
- **Category:** Content Quality | **Effort:** High | **Impact:** High | **Source:** `content/blog.json; src/pages.mjs (blogPost)`
- **Evidence:** Severe thin content on blog: 190 words ('choosing-a-painting-for-your-space') and 178 words ('references-for-a-portrait-commission') vs 1,500-word benchmark for evergreen informational blog posts. Only 1 CTA link per post; no inline paintings or author bio.
- **Exact Change:** Expand both posts to 1,200–1,600 words with actionable guides, size/furniture proportion tables (e.g., sofa width → canvas cm/in), lighting checklists, real painting examples embedded inline, FAQ mini-section, author byline card linking to /about/, and 5–8 contextual internal links (artworks, /commissions/, /view-on-your-wall/, /paintings-for-interior-designers/). Publish 2 new high-intent guides/month (see 'Content & Keyword Plan' tab).
- **Verify:** Both posts reach ≥ 1,200 words, contain ≥ 1 painting image, 5+ internal links, and author bio.

### SEO-14 [High] — / (Homepage H1 & above-the-fold copy)
- **Category:** On-Page SEO | **Effort:** Low | **Impact:** Medium | **Source:** `src/pages.mjs (home hero-copy lines ~294–297); public/assets/style.css`
- **Evidence:** Homepage H1 'Art that feels like home.' is emotionally strong but contains zero descriptive keywords (no 'original paintings', 'acrylic', 'custom commissions', 'Jaipur', or 'Saloni Vijay').
- **Exact Change:** Keep the editorial aesthetic while adding keyword clarity directly in a concise subtitle/tagline right below H1 (or tighten H1 + subtitle pair): e.g., keep H1 'Art that feels like home.' and add a visible `<p class='hero-lead'>Original textured acrylic paintings & custom commissions by Saloni Vijay, handcrafted in Jaipur for homes across India & worldwide.</p>`. Alternatively test H1 'Original paintings that feel like home.'
- **Verify:** Above-the-fold hero text explicitly states 'original paintings', 'custom commissions', 'Saloni Vijay', and 'Jaipur' without cluttering the design.

### SEO-15 [High] — Cloudflare Email Obfuscation (/cdn-cgi/l/email-protection)
- **Category:** Technical SEO | **Effort:** Low | **Impact:** Low | **Source:** `Cloudflare Dashboard → Scrape Shield → Email Address Obfuscation`
- **Evidence:** Cloudflare Email Address Obfuscation rewrites `mailto:` links on 23 pages into `/cdn-cgi/l/email-protection`, which returns 404 on direct crawl, injects extra Cloudflare JS, and hides the email address from AI/non-JS crawlers (even though robots.txt disallows /cdn-cgi/).
- **Exact Change:** Evaluate disabling Email Address Obfuscation in Cloudflare Dashboard → Scrape Shield (Wait: only if comfortable with spam; alternatively keep it on for spam protection and ensure visible contact forms & WhatsApp stay prominent, while noting it hides email from AI crawlers). If disabled, `mailto:salonivj06@gmail.com` renders cleanly in HTML and JSON-LD `email` stays consistent.
- **Verify:** Re-crawl site: 0 links to `/cdn-cgi/l/email-protection`; zero 404 internal links in crawler tools.

### SEO-16 [High] — Open Graph / Social Preview Images (8 indexable pages)
- **Category:** Images | **Effort:** Medium | **Impact:** Medium | **Source:** `public/assets/logo.png; src/pages.mjs (layout ~line 164, 179–186); src/share-preview.mjs`
- **Evidence:** 8 indexable pages (/commissions/, /paintings-for-interior-designers/, /blog/, both blog posts, /workshops/, /contact/, /privacy/) use 608×608 `/assets/logo.png` (399.6 KB PNG!) as `og:image` with `twitter:card='summary_large_image'`. Homepage uses 973 KB JPEG without width/height.
- **Exact Change:** 1) Create a crisp 1200×630 landscape default brand OG image (`/assets/og-default.jpg`, ≤ 150 KB) showing 3 signature paintings + 'Art Beats by Saloni Vijay · Original Art & Commissions'. 2) Set unique OG images for /commissions/, /paintings-for-interior-designers/, /workshops/, and blog posts. 3) Compress /assets/logo.png (399.6 KB → < 60 KB via pngquant/WebP/Resize) and add explicit `og:image:width` and `og:image:height` on all pages. 4) Optional: upgrade artwork share cards to 1200×630 or 1200×1200.
- **Verify:** All 20 indexable pages have ≤ 200 KB `og:image` with proper dimensions (no 400 KB logo.png fallback).

### SEO-17 [High] — /workshops/ & /prints/ (navigation dead ends)
- **Category:** Content Quality | **Effort:** Medium | **Impact:** High | **Source:** `content/workshops.json; content/artworks.json; src/pages.mjs (prints line ~451, workshops line ~647)`
- **Evidence:** /prints/ is linked globally in the Header Gallery dropdown across ALL 22 pages, yet it is empty (25 words, `noindex, nofollow`). /workshops/ is indexed in sitemap with only 52 words ('New dates coming soon').
- **Exact Change:** For /prints/: Either (A) populate `prints` arrays for 3–5 popular originals in content/artworks.json and remove `noindex`, OR (B) temporarily turn /prints/ into a 'Prints Waitlist / Request a Print' landing page (150–250 words + email notify CTA) OR remove from top nav until live. For /workshops/: add 350–500 words describing workshop formats (1-on-1, group, corporate, Jaipur studio & online), skill levels, materials included, past student count (~50 taught), and inquiry CTA.
- **Verify:** /prints/ either lists priced prints (indexable) or is removed from top nav; /workshops/ has ≥ 350 useful words.
