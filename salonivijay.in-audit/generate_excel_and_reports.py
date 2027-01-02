import json
import math
import os
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule, ColorScaleRule
from openpyxl.chart import BarChart, Reference

ROOT = Path(".")
AUDIT_DIR = ROOT / "salonivijay.in-audit"
XLSX_PATH = ROOT / "salonivijay.in-seo-audit.xlsx"

crawl = json.loads((AUDIT_DIR / "crawl_data.json").read_text(encoding="utf-8"))
cwv = json.loads((AUDIT_DIR / "cwv_visual.json").read_text(encoding="utf-8"))

# --- Palette (refined editorial dark-charcoal + warm copper accents) ---
NAVY = "2A2723"        # Dark warm charcoal header
SUBHDR = "3D3630"      # Muted umber sub-header
ACCENT = "E6B99D"      # Brand copper accent
ACCENT_SOFT = "F7EDE6" # Soft warm tint
ZEBRA = "FAF8F6"       # Subtle alternating row
WHITE = "FFFFFF"
BORDER_CLR = "D8CFC7"
TEXT_DARK = "24201C"
TEXT_MUTED = "665B52"

PRI_COLORS = {
    "Critical": ("FEE2E2", "991B1B"),
    "High":     ("FFEDD5", "9A3412"),
    "Medium":   ("FEF9C3", "854D0E"),
    "Low":      ("E0F2FE", "075985"),
    "Info":     ("F3F4F6", "374151"),
}
STATUS_COLORS = {
    "Good": ("DCFCE7", "166534"),
    "Needs Improvement": ("FEF9C3", "854D0E"),
    "Poor": ("FEE2E2", "991B1B"),
    "Pass": ("DCFCE7", "166534"),
    "Warn": ("FEF9C3", "854D0E"),
    "Fail": ("FEE2E2", "991B1B"),
    "Critical": ("FEE2E2", "991B1B"),
    "Optimize": ("FFEDD5", "9A3412"),
    "OK": ("DCFCE7", "166534"),
}

thin_side = Side(border_style="thin", color=BORDER_CLR)
med_side = Side(border_style="medium", color=NAVY)
BORDER = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)
HDR_BORDER = Border(left=thin_side, right=thin_side, top=med_side, bottom=med_side)

def font(size=10, bold=False, italic=False, color=TEXT_DARK):
    return Font(name="Calibri", size=size, bold=bold, italic=italic, color=color)

def fill(hex_color):
    return PatternFill(start_color=hex_color, end_color=hex_color, fill_type="solid")

def align(h="left", v="top", wrap=True):
    return Alignment(horizontal=h, vertical=v, wrap_text=wrap)

def style_banner(ws, row, col_end, title, subtitle=None):
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=col_end)
    c = ws.cell(row=row, column=1, value=title)
    c.font = font(16, bold=True, color=WHITE)
    c.fill = fill(NAVY)
    c.alignment = align("left", "center", False)
    ws.row_dimensions[row].height = 34
    for col in range(1, col_end + 1):
        ws.cell(row=row, column=col).fill = fill(NAVY)
    if subtitle:
        ws.merge_cells(start_row=row+1, start_column=1, end_row=row+1, end_column=col_end)
        sc = ws.cell(row=row+1, column=1, value=subtitle)
        sc.font = font(10, italic=True, color=ACCENT)
        sc.fill = fill(SUBHDR)
        sc.alignment = align("left", "center", True)
        ws.row_dimensions[row+1].height = 20
        for col in range(1, col_end + 1):
            ws.cell(row=row+1, column=col).fill = fill(SUBHDR)
        return row + 2
    return row + 1

def style_table_header(ws, row, headers, widths):
    for i, (h, w) in enumerate(zip(headers, widths), 1):
        c = ws.cell(row=row, column=i, value=h)
        c.font = font(10, bold=True, color=WHITE)
        c.fill = fill(SUBHDR)
        c.alignment = align("center", "center", True)
        c.border = HDR_BORDER
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.row_dimensions[row].height = 30

def estimate_row_height(row_values, widths, min_h=20, line_h=14.2, max_h=180):
    max_lines = 1
    for val, w in zip(row_values, widths):
        if val is None:
            continue
        s = str(val)
        if s.startswith("="):
            continue
        eff_chars = max(8, int(w * 1.08))
        lines = 0
        for part in s.split("\n"):
            lines += max(1, math.ceil(len(part) / eff_chars))
        if lines > max_lines:
            max_lines = lines
    return min(max_h, max(min_h, max_lines * line_h + 8))

def finish_sheet(ws, freeze_cell=None, auto_filter_ref=None, hide_grid=True):
    if freeze_cell:
        ws.freeze_panes = freeze_cell
    if auto_filter_ref:
        ws.auto_filter.ref = auto_filter_ref
    ws.views.sheetView[0].showGridLines = not hide_grid
    ws.page_setup.orientation = ws.ORIENTATION_LANDSCAPE
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0

# --- Master Actions Data (30 precise, repo-grounded items) ---
ACTIONS = [
    ("SEO-01", "Critical", "Performance (CWV)", "/ (Homepage)",
     "Severe CLS = 0.517 (desktop) and 0.329 (mobile) — threshold is ≤ 0.10. PerformanceObserver confirms shifts come from FIGURE.hero-slide animating layout properties (left, width) during carousel auto-advance.",
     "style.css transitions `left .4s, width .4s, transform .4s` on .hero-slide; auto-advances every 4.8s.",
     "Refactor .hero-slide positioning to a fixed responsive card width and animate ONLY GPU-composited `transform: translateX(...) scale(...)` and `opacity`. Remove `left` and `width` from CSS `transition`. Set explicit `aspect-ratio` on .hero-stage and .hero-art.",
     "public/assets/style.css (lines ~183–220); public/assets/main.js (showPainting)",
     "Medium", "High", "Developer", "Phase 1: Week 1",
     "Re-run Lighthouse/Playwright on / desktop & mobile for 10s; CLS must drop below 0.05 across 2+ slide transitions.",
     "CrUX / GSC CLS metric (Good ≤ 0.10)", "Not Started"),

    ("SEO-02", "Critical", "UX / Mobile", "/ (Homepage, 390px mobile)",
     "Visual bug confirmed in home_mobile.png: landscape slide ('In Good Stripes') overflows off the left edge and clips right into the next slide ('A Turban of Many Colours'), truncating both artwork titles.",
     "Desktop offset math (`--slide-step`, landscape width override) overflows a 390px viewport and shows adjacent slides too close.",
     "On `@media (max-width: 640px)`, set active .hero-slide width to `min(82vw, 320px)` centered at `left: 50%; transform: translateX(-50%)` and shift prev/next slides fully off-stage (`translateX(±120%)`) or hide them visually (`opacity: 0; pointer-events: none`). Apply `max-width: 100%` to landscape orientation override on mobile.",
     "public/assets/style.css (lines ~175–230, mobile media query)",
     "Low", "High", "Developer", "Phase 1: Week 1",
     "Inspect 390×844 & 360×800 screenshots across all 5 slides; zero horizontal clipping or overlapping titles.",
     "Mobile engagement rate & gallery CTR in GA4", "Not Started"),

    ("SEO-03", "Critical", "Images", "/blog/choosing-a-painting-for-your-space/ & /blog/references-for-a-portrait-commission/",
     "BOTH published blog posts have NO cover image rendered in body AND fall back to 608×608 logo.png (400 KB) for og:image / twitter:image. Root cause: coverArtwork references 'wild-bloom' and 'quiet-in-rose', which have status='preview' and get stripped by visibleCatalog().",
     "content/blog.json: coverArtwork='wild-bloom' and 'quiet-in-rose' (both status='preview').",
     "Change `coverArtwork` in content/blog.json to live published originals: e.g., `'where-the-land-folds'` (or `'in-good-stripes'`) for 'choosing-a-painting-for-your-space', and `'beneath-a-gilded-veil'` (or `'a-turban-of-many-colours'`) for 'references-for-a-portrait-commission'. Add a build assertion in scripts/build.mjs failing if a blog post's coverArtwork is missing from `display.works`.",
     "content/blog.json (lines 6, 33); scripts/build.mjs (validation loop ~line 70)",
     "Low", "High", "Content / Developer", "Phase 1: Week 1",
     "Rebuild & inspect both blog URLs: `<figure class='post-figure'>` renders a real painting WebP and `og:image` points to that painting (not logo.png).",
     "Blog CTR from social shares & Google Discover eligibility", "Not Started"),

    ("SEO-04", "High", "Technical SEO", "All public pages",
     "CSP console error on EVERY page tested (6/6 Playwright runs): Cloudflare auto-injects `static.cloudflareinsights.com/beacon.min.js`, which is blocked by `script-src 'self' https://www.googletagmanager.com`.",
     "CSP in public/_headers omits cloudflareinsights.com while Cloudflare Web Analytics auto-injection is enabled in Dashboard.",
     "Choose ONE: (A - Recommended) Disable Cloudflare Web Analytics auto-injection in Cloudflare Dashboard → Analytics & Logs → Web Analytics (since GA4 G-06XFF83792 is already active), avoiding extra JS overhead; OR (B) add `https://static.cloudflareinsights.com` to `script-src` and `https://cloudflareinsights.com` to `connect-src` in public/_headers.",
     "public/_headers (line 6) OR Cloudflare Dashboard → Web Analytics",
     "Low", "Medium", "Cloudflare Admin", "Phase 1: Week 1",
     "Open DevTools console on /, /about/, /artwork/*/: zero CSP violation errors.",
     "Zero JS/CSP errors in field telemetry", "Not Started"),

    ("SEO-05", "High", "Technical SEO", "All pages (HTTP headers)",
     "Missing `Strict-Transport-Security` (HSTS) response header on all pages (confirmed on /, /about/, /artwork/*/, /view-on-your-wall/).",
     "HSTS header absent in live response headers and public/_headers.",
     "Add `Strict-Transport-Security: max-age=31536000; includeSubDomains` under `/*` in public/_headers (or enable HSTS in Cloudflare Dashboard → SSL/TLS → Edge Certificates). Only add `; preload` once you confirm all subdomains use HTTPS.",
     "public/_headers (under `/*` block)",
     "Low", "Medium", "Developer / Cloudflare Admin", "Phase 1: Week 1",
     "`curl -I https://salonivijay.in/` returns `strict-transport-security: max-age=31536000; includeSubDomains`.",
     "SecurityHeaders.com grade A / zero HTTP downgrades", "Not Started"),

    ("SEO-06", "High", "Performance (CWV)", "/ (Homepage desktop & mobile)",
     "Homepage LCP = 4,668 ms desktop (Poor, H1 font-blocked) and 3,112 ms mobile (Needs Improvement). Load time 8.76s desktop / 6.73s mobile. Total page transfer ~1.40–1.48 MB.",
     "Self-hosted WOFF2 fonts declared in style.css are discovered late (after CSS parse), no `<link rel='preload'>` for primary display font or hero artwork.",
     "In `src/pages.mjs` `<head>`, add `<link rel='preload' href='/assets/fonts/instrument-serif-v5.woff2' as='font' type='font/woff2' crossorigin>` and `<link rel='preload' href='/assets/fonts/dm-sans-v17.woff2' as='font' type='font/woff2' crossorigin>`. On homepage, also preload the first hero artwork 640w WebP (`imagesrcset`/`imagesizes`). Consider adding italic serif preload only if above the fold (it is — 'home.').",
     "src/pages.mjs (layout `<head>` lines ~170–215)",
     "Low", "High", "Developer", "Phase 1: Week 1",
     "Desktop & mobile LCP drops below 2,500 ms in Lighthouse/Playwright.",
     "CrUX / GSC LCP (Good ≤ 2.5s)", "Not Started"),

    ("SEO-07", "High", "Images", "All 9 raw artwork JPEGs & hanuman-in-prayer WebP",
     "Unoptimized source images served as sitemap `<image:loc>` and homepage `og:image`: leaves-in-gold (1,221.8 KB), across-the-desk (1,033.4 KB), garlands-of-gold (1,003.5 KB), beneath-a-gilded-veil (973.0 KB), a-turban-of-many-colours (773.8 KB), hanuman-in-prayer-1150x1380.webp (680.6 KB), into-the-blue (402.5 KB), in-good-stripes (309.6 KB).",
     "public/art/*-artwork.jpg range 138–1,222 KB; sitemap & OG reference full raw originals instead of compressed 1280w WebP/JPEG.",
     "1) Re-encode public/art/*-artwork.jpg to max 1600px wide progressive JPEG at quality 80–82 (target 150–300 KB each) — keeping quality crisp for zoom modal. 2) Lower hanuman-in-prayer WebP quality from 93 to 82 in display-images.mjs. 3) Point `sitemapImage` in artworkPage() to `item.displayImage?.large?.src` (or compressed 1200w JPEG) for consistent fast indexing. 4) Point homepage `og:image` to compressed share preview / 1200×630 card instead of 973 KB JPEG.",
     "public/art/*-artwork.jpg; scripts/display-images.mjs (line 16); src/pages.mjs (artworkPage ~line 583, home ~line 289)",
     "Medium", "High", "Developer", "Phase 1: Week 1",
     "Every file in `sitemap.xml` `<image:loc>` and `og:image` is ≤ 300 KB (down from 1.22 MB).",
     "Image crawl latency & Google Images impressions", "Not Started"),

    ("SEO-08", "High", "On-Page SEO", "All 9 artwork pages (/artwork/*/)",
     "ALL 9 artwork pages have meta descriptions of 161–200 chars (truncated in Google SERPs; target 120–155 chars). See 'Page-by-Page Audit' sheet for exact ready-to-paste copy for all 9 pages.",
     "artworkPage() uses raw `item.description` verbatim as `<meta name='description'>` (161–200 chars).",
     "Add a dedicated `metaDescription` field (120–155 chars, natural keyword + price/medium + CTA) to artworkPage() — fallback to smart word-boundary truncation ≤155 chars. See 'Page-by-Page Audit' tab for exact rewrites per painting (e.g. include 'acrylic painting by Saloni Vijay', size, availability/price, 'Shop at Art Beats.').",
     "src/pages.mjs (artworkPage line ~577); content/artworks.json",
     "Low", "High", "Content / Developer", "Phase 1: Week 1",
     "Re-crawl all 9 artwork URLs: every meta description is 120–155 chars and unique.",
     "Organic CTR on artwork URLs in GSC", "Not Started"),

    ("SEO-09", "High", "On-Page SEO", "2 Blog Posts (/blog/*/)",
     "Both blog post titles exceed 60 chars ('Choosing a painting for your space | Art Beats by Saloni Vijay' = 62 chars; 'What to share for a portrait commission | Art Beats by Saloni Vijay' = 67 chars) and meta descriptions are too short (85 & 79 chars vs 120–155).",
     "layout() appends ` | Art Beats by Saloni Vijay` (28 chars) to every page title unconditionally.",
     "In layout(), use shorter brand suffix ` | Saloni Vijay` or ` | Art Beats` when `page.title.length + 28 > 60` (e.g. 'Choosing a Painting for Your Space | Art Beats' = 46 chars; 'Portrait Commission Photo Guide | Art Beats' = 43 chars). Expand blog `summary` or add `metaDescription` (135–155 chars). Exact copy provided in 'Page-by-Page Audit'.",
     "src/pages.mjs (layout line ~162, blogPost line ~785); content/blog.json",
     "Low", "Medium", "Developer / Content", "Phase 1: Week 1",
     "Both blog post titles ≤ 60 chars and meta descriptions 120–155 chars.",
     "Blog SERP impressions & CTR in GSC", "Not Started"),

    ("SEO-10", "High", "Schema / Structured Data", "Global (@graph) — Local SEO entity",
     "Missing `ArtGallery` / `LocalBusiness` schema despite full physical NAP address (`39, Nandani Heights, Shyam Nagar, Jaipur, Rajasthan 302019, IN`), phone `+918290944789`, and Google Maps link in footer & /contact/.",
     "buildStructuredData() outputs generic `@type: 'Organization'` only.",
     "Upgrade the organization node (or add alongside) to `@type: ['Organization', 'ArtGallery']` (valid Schema.org subtype of LocalBusiness). Add: `telephone`, `priceRange: '₹₹'`, `address` (PostalAddress), `geo` (lat/lng of Shyam Nagar, Jaipur), `areaServed: ['Jaipur', 'India', 'Worldwide']`, `openingHoursSpecification` (confirm visit-by-appointment / reply hours 17:00–18:00 IST), and `hasMap` (Google Maps URL). Verify in Google Rich Results Test.",
     "src/pages.mjs (buildStructuredData lines ~88–112); content/studio.json",
     "Low", "High", "Developer", "Phase 1: Week 1",
     "Schema.org Validator passes with 0 errors and detects ArtGallery + PostalAddress + areaServed.",
     "Local pack / Jaipur artist query impressions in GSC", "Not Started"),

    ("SEO-11", "High", "Schema / Structured Data", "All 9 artwork pages (/artwork/*/)",
     "Artwork pages output only `VisualArtwork` with basic `Offer` (missing on sold items). Google Merchant/Shopping rich results require `Product` properties (`brand`, `sku`, `itemCondition`, `availability` including `SoldOut`, `shippingDetails`, `hasMerchantReturnPolicy`, `priceValidUntil`).",
     "VisualArtwork only; sold pieces omit Offer; no Product type or merchant shipping/return policy.",
     "Emit dual-typed `['VisualArtwork', 'Product']` (or linked `Product` node) in artworkPage() schema. Include: `sku: item.id`, `brand: { '@id': orgId }`, `material: item.medium`, `Offers` for ALL pieces (`InStock` for available, `SoldOut` for sold, `LimitedAvailability` for reserved), `itemCondition: 'https://schema.org/NewCondition'`, plus `shippingDetails` (`OfferShippingDetails` for IN) and `hasMerchantReturnPolicy` (`MerchantReturnPolicy` with required `returnPolicyCountry: 'IN'`). Note: verify actual return/no-return policy before publishing.",
     "src/pages.mjs (artworkPage schema lines ~586–605)",
     "Medium", "High", "Developer", "Phase 2: Weeks 2-3",
     "Google Rich Results Test detects valid Product snippet with 0 critical errors on available & sold paintings.",
     "Product snippet / free Shopping listing impressions", "Not Started"),

    ("SEO-12", "High", "Content Quality", "All 9 artwork pages (/artwork/*/)",
     "Thin product content: 90–109 words of main text per artwork page (recommended minimum for Product pages is 400+ words, 80%+ unique). Low semantic depth prevents ranking for descriptive art queries (e.g., 'textured gold monochrome portrait canvas India').",
     "Only 1 short 2-sentence description + 4 fact rows (Artist, Medium, Style, Size).",
     "Expand each artwork page to 350–500 unique words by adding structured collector sections: (1) Inspiration & Story (100w), (2) Texture, Finish & Framing Details (80w), (3) Where It Fits / Room Styling Ideas (80w — link to /view-on-your-wall/ and /paintings-for-interior-designers/), (4) Shipping, Care & Authenticity (60w), plus (5) Related Artworks in the same/adjacent style (3 internal links instead of 1 'Next artwork').",
     "content/artworks.json (add story/placement/details fields); src/pages.mjs (artworkPage body)",
     "High", "High", "Content / Saloni", "Phase 2: Weeks 2-3",
     "All 9 artwork pages reach ≥ 350 unique main-content words and include 3+ contextual internal links.",
     "Non-brand long-tail impressions & rankings per painting", "Not Started"),

    ("SEO-13", "High", "Content Quality", "2 Blog Posts + Content Hub (/blog/*/)",
     "Severe thin content on blog: 190 words ('choosing-a-painting-for-your-space') and 178 words ('references-for-a-portrait-commission') vs 1,500-word benchmark for evergreen informational blog posts. Only 1 CTA link per post; no inline paintings or author bio.",
     "Each post has 2 tiny H2 sections (4 short paragraphs total) and no images/tables/checklists.",
     "Expand both posts to 1,200–1,600 words with actionable guides, size/furniture proportion tables (e.g., sofa width → canvas cm/in), lighting checklists, real painting examples embedded inline, FAQ mini-section, author byline card linking to /about/, and 5–8 contextual internal links (artworks, /commissions/, /view-on-your-wall/, /paintings-for-interior-designers/). Publish 2 new high-intent guides/month (see 'Content & Keyword Plan' tab).",
     "content/blog.json; src/pages.mjs (blogPost)",
     "High", "High", "Content / Saloni", "Phase 2: Weeks 2-3",
     "Both posts reach ≥ 1,200 words, contain ≥ 1 painting image, 5+ internal links, and author bio.",
     "Informational organic traffic & AI citation pickups", "Not Started"),

    ("SEO-14", "High", "On-Page SEO", "/ (Homepage H1 & above-the-fold copy)",
     "Homepage H1 'Art that feels like home.' is emotionally strong but contains zero descriptive keywords (no 'original paintings', 'acrylic', 'custom commissions', 'Jaipur', or 'Saloni Vijay').",
     "Eyebrow: 'THE STUDIO OF SALONI VIJAY' / H1: 'Art that feels like home.'",
     "Keep the editorial aesthetic while adding keyword clarity directly in a concise subtitle/tagline right below H1 (or tighten H1 + subtitle pair): e.g., keep H1 'Art that feels like home.' and add a visible `<p class='hero-lead'>Original textured acrylic paintings & custom commissions by Saloni Vijay, handcrafted in Jaipur for homes across India & worldwide.</p>`. Alternatively test H1 'Original paintings that feel like home.'",
     "src/pages.mjs (home hero-copy lines ~294–297); public/assets/style.css",
     "Low", "Medium", "Content / Developer", "Phase 1: Week 1",
     "Above-the-fold hero text explicitly states 'original paintings', 'custom commissions', 'Saloni Vijay', and 'Jaipur' without cluttering the design.",
     "Homepage rankings for 'original paintings Jaipur' / 'custom paintings India'", "Not Started"),

    ("SEO-15", "High", "Technical SEO", "Cloudflare Email Obfuscation (/cdn-cgi/l/email-protection)",
     "Cloudflare Email Address Obfuscation rewrites `mailto:` links on 23 pages into `/cdn-cgi/l/email-protection`, which returns 404 on direct crawl, injects extra Cloudflare JS, and hides the email address from AI/non-JS crawlers (even though robots.txt disallows /cdn-cgi/).",
     "Active Cloudflare Scrape Shield → Email Address Obfuscation.",
     "Evaluate disabling Email Address Obfuscation in Cloudflare Dashboard → Scrape Shield (Wait: only if comfortable with spam; alternatively keep it on for spam protection and ensure visible contact forms & WhatsApp stay prominent, while noting it hides email from AI crawlers). If disabled, `mailto:salonivj06@gmail.com` renders cleanly in HTML and JSON-LD `email` stays consistent.",
     "Cloudflare Dashboard → Scrape Shield → Email Address Obfuscation",
     "Low", "Low", "Cloudflare Admin", "Phase 2: Weeks 2-3",
     "Re-crawl site: 0 links to `/cdn-cgi/l/email-protection`; zero 404 internal links in crawler tools.",
     "Clean crawl graph (0 broken internal links)", "Not Started"),

    ("SEO-16", "High", "Images", "Open Graph / Social Preview Images (8 indexable pages)",
     "8 indexable pages (/commissions/, /paintings-for-interior-designers/, /blog/, both blog posts, /workshops/, /contact/, /privacy/) use 608×608 `/assets/logo.png` (399.6 KB PNG!) as `og:image` with `twitter:card='summary_large_image'`. Homepage uses 973 KB JPEG without width/height.",
     "layout() falls back to logo.png; artwork pages use 600×600 square previews.",
     "1) Create a crisp 1200×630 landscape default brand OG image (`/assets/og-default.jpg`, ≤ 150 KB) showing 3 signature paintings + 'Art Beats by Saloni Vijay · Original Art & Commissions'. 2) Set unique OG images for /commissions/, /paintings-for-interior-designers/, /workshops/, and blog posts. 3) Compress /assets/logo.png (399.6 KB → < 60 KB via pngquant/WebP/Resize) and add explicit `og:image:width` and `og:image:height` on all pages. 4) Optional: upgrade artwork share cards to 1200×630 or 1200×1200.",
     "public/assets/logo.png; src/pages.mjs (layout ~line 164, 179–186); src/share-preview.mjs",
     "Medium", "Medium", "Developer / Design", "Phase 2: Weeks 2-3",
     "All 20 indexable pages have ≤ 200 KB `og:image` with proper dimensions (no 400 KB logo.png fallback).",
     "Social share preview quality & WhatsApp/IG/Pinterest CTR", "Not Started"),

    ("SEO-17", "High", "Content Quality", "/workshops/ & /prints/ (navigation dead ends)",
     "/prints/ is linked globally in the Header Gallery dropdown across ALL 22 pages, yet it is empty (25 words, `noindex, nofollow`). /workshops/ is indexed in sitemap with only 52 words ('New dates coming soon').",
     "content/workshops.json is `[]`; no artwork has a `prints` array yet.",
     "For /prints/: Either (A) populate `prints` arrays for 3–5 popular originals in content/artworks.json and remove `noindex`, OR (B) temporarily turn /prints/ into a 'Prints Waitlist / Request a Print' landing page (150–250 words + email notify CTA) OR remove from top nav until live. For /workshops/: add 350–500 words describing workshop formats (1-on-1, group, corporate, Jaipur studio & online), skill levels, materials included, past student count (~50 taught), and inquiry CTA.",
     "content/workshops.json; content/artworks.json; src/pages.mjs (prints line ~451, workshops line ~647)",
     "Medium", "High", "Content / Saloni", "Phase 2: Weeks 2-3",
     "/prints/ either lists priced prints (indexable) or is removed from top nav; /workshops/ has ≥ 350 useful words.",
     "Reduced bounce rate & workshop inquiry conversions", "Not Started"),

    ("SEO-18", "Medium", "Content Quality", "/commissions/, /paintings-for-interior-designers/, /about/",
     "Key conversion/authority pages fall below quality-gate word counts: /commissions/ = 198w (target 800w), /paintings-for-interior-designers/ = 248w (target 800w), /about/ = 299w (target 400w).",
     "Concise copy lacks pricing ranges, timelines, shipping/packaging details, FAQs, testimonials, and past commission case studies.",
     "Expand: (1) /commissions/: add starting price table by canvas size (e.g., 12×12\" ₹3,999+, 2×3 ft ₹10,999+), typical timeline (2–4 weeks), progress-photo approval workflow, international shipping notes, and 2–3 past commission before/after examples. (2) /paintings-for-interior-designers/: add trade process, multi-room curation, framing/palette matching, sample MOQs/lead times. (3) /about/: add BVA Applied Arts details, artistic influences, studio photos, milestones, and collector testimonials.",
     "src/pages.mjs (commission ~609, interiors ~397, about ~351)",
     "Medium", "High", "Content / Saloni", "Phase 2: Weeks 2-3",
     "/commissions/ ≥ 650w, /paintings-for-interior-designers/ ≥ 600w, /about/ ≥ 450w with real proof points.",
     "Commission form submissions & WhatsApp clicks from organic", "Not Started"),

    ("SEO-19", "Medium", "Images", "saloni-vijay-portrait.jpg & /commissions/ thumbnails & zoom/wall dims",
     "Oversized downloads on rendered elements: saloni-vijay-portrait.jpg is 1080×1440 (283.6 KB JPEG) rendered at 288×383 on homepage; /commissions/ loads 3×640px WebPs (~238 KB total) for 89×89 px reference buttons; artwork zoom `<img>`, `wall-hanging`, and hero backdrop lack `width`/`height` attributes.",
     "No responsive srcset for portrait or commission reference buttons; raw JPEG served for portrait.",
     "1) Generate WebP variants (400w, 800w) for saloni-vijay-portrait.jpg and serve via `srcset`/`sizes` (saves ~220 KB on homepage!). 2) Use existing 160w `/art/thumbnails/{id}.webp` on /commissions/ reference buttons (saves ~200 KB on mobile!). 3) Add explicit `width`/`height` on `data-zoom-image` (populate from artwork dims), `wall-hanging`, and hero backdrop `<img>` in src/pages.mjs.",
     "src/pages.mjs (artistPortrait ~40, commission ~622, wallRoom ~470, artworkPage ~607); public/assets/",
     "Low", "Medium", "Developer", "Phase 2: Weeks 2-3",
     "Homepage transfer drops by ~220 KB; /commissions/ mobile transfer drops from 365 KB to ~160 KB; 0 `<img>` without width/height.",
     "Mobile LCP & total page weight (< 700 KB)", "Not Started"),

    ("SEO-20", "Medium", "Technical SEO", "sitemap.xml",
     "18 of 20 URLs in sitemap.xml lack `<lastmod>` dates (only 2 blog posts have them). Also `hanuman-in-prayer` points to `hanuman-in-prayer-1150x1380.webp` while the other 8 artworks point to `*-artwork.jpg` (inconsistent + 681 KB).",
     "sitemap() in src/site-routes.mjs emits `<lastmod>` only when `page.lastmod` is manually set (blog posts only).",
     "Add optional `updatedAt` / `dateModified` metadata in content/artworks.json and core pages, emitting ISO `YYYY-MM-DD` `<lastmod>` on every sitemap `<url>` (never fake today's date on unchanged pages — tie to real file/content edit date or git commit date at build time). Normalize all 9 artwork `<image:loc>` URLs to optimized WebP/JPEG variants.",
     "src/site-routes.mjs (sitemap lines ~41–53); scripts/build.mjs",
     "Low", "Medium", "Developer", "Phase 2: Weeks 2-3",
     "All 20 sitemap URLs carry accurate `<lastmod>` dates and normalized ≤300 KB image URLs.",
     "GSC Sitemap crawl frequency & image indexing count", "Not Started"),

    ("SEO-21", "Medium", "Technical SEO", "Caching Headers (public/_headers) & Homepage Cache",
     "All 13 non-hashed image assets (`*-artwork.jpg`, `saloni-vijay-portrait.jpg`, `logo.png`, `brand-mark.webp`, `gallery-wall.webp`) return `Cache-Control: public, max-age=14400, must-revalidate` (only 4 hours!). Homepage returns `no-store` due to functions/index.js fetching D1 FAQ on every GET.",
     "public/_headers only sets immutable caching for `/art/display/*`, `/assets/fonts/*`, `/share/previews/cached/*`.",
     "1) Add `/assets/*` and `/art/*.jpg` (or hash asset URLs with `?v=`) with `Cache-Control: public, max-age=2592000` (30 days) — or 1 year immutable for versioned files. 2) In `functions/index.js`, consider edge-caching homepage HTML for 5–15 min via Cloudflare Cache API (`caches.default`) and purging/invalidating only when Saloni publishes an FAQ answer — drops homepage TTFB from 170–514ms to < 50ms globally.",
     "public/_headers; functions/index.js (lines 14–19)",
     "Medium", "Medium", "Developer", "Phase 2: Weeks 2-3",
     "Static images return `max-age=2592000`+; repeat homepage requests hit CF cache (`cf-cache-status: HIT`).",
     "TTFB (< 150 ms) & repeat-visit load speed", "Not Started"),

    ("SEO-22", "Medium", "On-Page SEO", "/blog/ (Heading hierarchy)",
     "Heading hierarchy skip on `/blog/`: jumps directly from `<h1>` ('Notes on art & making.') to `<h3>` inside `postCard()` (no `<h2>`). Minor accessibility & semantic structure issue.",
     "postCard() hardcodes `<h3>` for both homepage (under `<h2>From the studio</h2>`) and `/blog/` (under `<h1>`).",
     "Pass a heading level parameter `postCard(post, works, level = 'h3')` and render `<h2>` on `/blog/` (while keeping `<h3>` on homepage).",
     "src/pages.mjs (postCard ~line 707, blog ~line 718)",
     "Low", "Low", "Developer", "Phase 2: Weeks 2-3",
     "Zero heading-level skips across all 24 URLs.",
     "Accessibility / semantic HTML audit score", "Not Started"),

    ("SEO-23", "Medium", "On-Page SEO", "Internal Linking & /gallery/ + Category Hubs",
     "Artwork pages only have 2–3 incoming links (homepage + 1 'Next artwork' link). BreadcrumbList Position 2 links to fragment URL `/#gallery` instead of a real crawlable page. `/gallery/` returns 404. No category landing pages exist for Portrait, Devotional, Botanical, Abstract, Figurative, Seascape.",
     "All gallery filtering is JS-only on homepage `/#gallery`.",
     "1) Add a 'Related paintings' grid (3 cards) on every artwork page. 2) Cross-link the 2 blog posts from /commissions/, /paintings-for-interior-designers/, and relevant artwork pages. 3) Once catalog grows to 15+ originals, create crawlable `/gallery/` and category hub pages (`/gallery/portraits/`, `/gallery/devotional/`, `/gallery/textured-abstract/`), and update BreadcrumbList Position 2 from `/#gallery` to `/gallery/`. (Right now with 9 pieces, start with `/gallery/` + related links to avoid thin categories.)",
     "src/pages.mjs (artworkPage ~590–608, buildStructuredData ~138–143)",
     "Medium", "Medium", "Developer", "Phase 3: Month 2",
     "Every artwork page has ≥ 4 incoming internal links; BreadcrumbList points to real 200 URL (not `#fragment`).",
     "GSC indexed artwork pages & internal PageRank flow", "Not Started"),

    ("SEO-24", "Medium", "AI Search / GEO", "/llms.txt & /llms-full.txt",
     "Both `/llms.txt` and `/llms-full.txt` return 404. While optional, a clean `llms.txt` helps AI assistants (ChatGPT, Claude, Perplexity) accurately summarize Saloni Vijay, Art Beats pricing, commission process, Jaipur location, and artwork links.",
     "No llms.txt generated in scripts/build.mjs.",
     "Generate `dist/llms.txt` automatically inside `scripts/build.mjs` from `content/studio.json`, `artworks.json`, and `blog.json` (~40 lines: studio summary, Jaipur location, India + international shipping, services, pricing range, top artworks with URLs, contact details, FAQ summary). Keep facts identical to live HTML.",
     "scripts/build.mjs (add llms.txt emitter next to sitemap/robots)",
     "Low", "Medium", "Developer", "Phase 2: Weeks 2-3",
     "`https://salonivijay.in/llms.txt` returns 200 `text/plain` with current catalog & studio details.",
     "Brand accuracy & citations in ChatGPT / Perplexity / AI Overviews", "Not Started"),

    ("SEO-25", "Medium", "Local SEO", "Google Business Profile & External Citations / Backlinks",
     "Web search (`\"Art Beats by Saloni\"`, `\"Saloni Vijay\" artist Jaipur`) shows only salonivijay.in, Instagram (@art._beats._), and 1 YouTube hit — ZERO Google Business Profile results, Pinterest boards, artist directories, or local Jaipur editorial mentions.",
     "Schema `sameAs` only lists Instagram URL; no GBP link or external authority profiles.",
     "1) Claim & optimize **Google Business Profile** for 'Art Beats by Saloni Vijay' (Category: Art Studio / Artist, exact NAP: `39, Nandani Heights, Shyam Nagar, Jaipur, Rajasthan 302019`, phone `+91 82909 44789`, website `https://salonivijay.in`, high-res painting photos, weekly Posts, request reviews from past buyers/50+ students!). 2) Build **Pinterest Business** account linking each pin to its `/artwork/{id}/` URL (repo already has `scripts/pinterest-pins.mjs`!). 3) Claim YouTube channel / Behance / Artfinder / Saatchi Art / local Jaipur art listings and add verified URLs to `sameAs`.",
     "content/studio.json (`sameAs` array); src/pages.mjs (`buildStructuredData` line ~78)",
     "Medium", "High", "Marketing / Saloni", "Phase 3: Month 2",
     "GBP verified with ≥ 5 real reviews; `sameAs` lists 3+ authoritative verified profiles.",
     "Google Maps pack impressions, branded searches & referral traffic", "Not Started"),

    ("SEO-26", "Medium", "On-Page SEO", "Short Meta Descriptions (/workshops/, /contact/, /view-on-your-wall/, /blog/)",
     "4 indexable core pages have short meta descriptions (< 120 chars): /workshops/ (76 chars), /view-on-your-wall/ (98 chars), /contact/ (105 chars), /blog/ (110 chars). Missed CTR & keyword opportunities.",
     "Short single-sentence descriptions in src/pages.mjs.",
     "Rewrite all 4 to 130–155 chars with primary keyword + value prop + CTA. Exact copy included in 'Page-by-Page Audit' sheet.",
     "src/pages.mjs (workshops ~649, wallPreview ~490, contact ~665, blog ~715)",
     "Low", "Medium", "Content / Developer", "Phase 1: Week 1",
     "All 20 indexable pages have unique meta descriptions between 120 and 155 characters.",
     "CTR across core pages in GSC", "Not Started"),

    ("SEO-27", "Medium", "Technical SEO", "Google Search Console, Bing Webmaster & IndexNow",
     "No Google Search Console / GA4 / Bing Webmaster credentials configured locally; `INDEXNOW_KEY` build hook exists in scripts/build.mjs but key file presence on live site should be verified.",
     "scripts/build.mjs lines 20–23 & 110 already support `INDEXNOW_KEY`!",
     "1) Verify `https://salonivijay.in` Domain Property in **Google Search Console**, submit `https://salonivijay.in/sitemap.xml`, and inspect all 20 URLs (note: top search results currently omit individual artwork & blog URLs — manually request indexing!). 2) Verify in **Bing Webmaster Tools** (imports from GSC; powers ChatGPT/Copilot search!). 3) Set `INDEXNOW_KEY` env var in Cloudflare Pages and submit URLs on deploy.",
     "Cloudflare Pages Env Vars (`INDEXNOW_KEY`); GSC; Bing Webmaster Tools",
     "Low", "High", "Marketing / Cloudflare Admin", "Phase 1: Week 1",
     "GSC shows 20/20 sitemap URLs discovered; Bing Webmaster active; IndexNow key `.txt` returns 200.",
     "Indexed URL count in GSC (target 20/20 within 2–4 weeks)", "Not Started"),

    ("SEO-28", "Low", "Schema / Structured Data", "Homepage FAQPage Microdata & May 2026 Policy",
     "Homepage FAQ uses inline HTML Microdata (`itemscope itemtype='https://schema.org/FAQPage'`). Note: Google retired FAQ rich results for ALL sites on May 7, 2026 — NO SERP dropdown anymore, but keep FAQPage markup because AI Overviews/LLMs still use it for entity verification & citation.",
     "Microdata in src/pages.mjs (faqSection) and src/faq.mjs (faqEntries).",
     "DO NOT delete FAQPage markup (valuable AI/LLM citation signal). Optionally mirror the static + published FAQ items as JSON-LD inside `@graph` on `/` for cleaner tooling parity and unified validation alongside Organization/ArtGallery/WebSite.",
     "src/pages.mjs (faqSection ~line 548); src/faq.mjs",
     "Low", "Low", "Developer", "Phase 4: Ongoing",
     "Schema.org Validator reads FAQPage cleanly (0 warnings) alongside @graph.",
     "AI Overview / LLM citation visibility for commission FAQs", "Not Started"),

    ("SEO-29", "Low", "Schema / Structured Data", "Organization `alternateName: 'Arbits'` & Metadata Hygiene",
     "`buildStructuredData()` includes `alternateName: ['Art Beats by Saloni', 'Arbits']` and `/about/` notes 'If you searched for Arbits...'. Also `Organization` lacks `description` and `email` (verify `STUDIO_CONTACT_EMAIL` is set in CF Pages so `contactPoint.email` populates cleanly).",
     "Verified live footer displays `salonivj06@gmail.com` (obfuscated by CF), while JSON-LD check shows clean Organization graph.",
     "Confirm whether 'Arbits' is an intentional historical/phonetic brand alias (if helpful for voice search/typos, keep; if unrelated, remove to avoid entity confusion). Add `description` & `knowsAbout: ['Acrylic Painting', 'Textured Canvas Art', 'Portrait Commissions', 'Botanical Art', 'Devotional Paintings']` to `Person` schema for E-E-A-T.",
     "src/pages.mjs (buildStructuredData lines ~95–122)",
     "Low", "Low", "Developer / Saloni", "Phase 3: Month 2",
     "Schema `Person` includes `knowsAbout`, `image` (Saloni's portrait), and verified `sameAs`.",
     "Knowledge Panel / entity disambiguation in Google", "Not Started"),

    ("SEO-30", "Low", "Performance (CWV)", "Image formats (AVIF) & Artwork `artCard` srcset",
     "Homepage gallery cards (`artCard()`) render 640w WebP with no `srcset` or `sizes`, causing mobile browsers to download full 640×960 images (e.g., garlands-of-gold 207 KB) for ~144px wide slots (especially noticeable on commissions & home gallery grid). `artwork_mobile` LCP = 3,572 ms / CLS = 0.145.",
     "artCard() calls `artworkImage(item)` without `sizes` parameter.",
     "1) Add a `320w` WebP variant in `scripts/display-images.mjs` and pass `sizes='(max-width: 640px) 44vw, (max-width: 1024px) 30vw, 380px'` inside `artCard()` — cuts mobile gallery weight by ~50%. 2) Add optional AVIF output in `<picture>` for hero/artwork detail (saves another 25–35%). 3) Check `artwork_mobile` CLS (0.145) after fixing `motion-reveal` or adding explicit `aspect-ratio` on `.detail-image`.",
     "scripts/display-images.mjs; src/pages.mjs (artCard ~line 262, artworkImage ~line 45)",
     "Medium", "Medium", "Developer", "Phase 3: Month 2",
     "Home mobile page weight drops below 650 KB; artwork_mobile CLS ≤ 0.05 & LCP ≤ 2.5s.",
     "Mobile PageSpeed Insights score (target 90+)", "Not Started"),
]

# --- Page-by-page precise recommendations ---
PAGE_RECS = {
    "/": (
        500,
        "Art Beats by Saloni Vijay | Original Paintings Jaipur",
        "Shop original textured acrylic paintings & custom commissions by Saloni Vijay, Jaipur. Portraits, florals & devotional art. India & global shipping.",
        "H1 lacks keywords (add hero subtitle); CLS 0.517/0.329; LCP 4.67s desktop; mobile carousel clips; 973 KB og:image."
    ),
    "/about/": (
        400,
        "About Saloni Vijay | Artist in Jaipur | Art Beats",
        "Meet Saloni Vijay, the Jaipur artist behind Art Beats. 5 years of acrylic canvas art, BVA Applied Arts studies, 50+ students taught & commissions.",
        "Only 299 words (expand to 450+ with testimonials, exhibitions, studio photos); optimize 284 KB portrait JPEG."
    ),
    "/paintings-for-interior-designers/": (
        800,
        "Paintings for Interior Designers | Art Beats Jaipur",
        "Source original canvas paintings & custom commissions for interior design projects in India & globally. Share wall specs for trade quotes & delivery.",
        "248 words vs 800w target; uses 400 KB logo.png as og:image; add case studies, lead times & trade FAQ."
    ),
    "/view-on-your-wall/": (
        400,
        "View Paintings on Your Wall | Art Beats Preview",
        "Preview Saloni Vijay’s original paintings on your own wall using your phone camera or a room photo. Resize, move, and find the right canvas size.",
        "Meta desc only 98 chars; 112 words (add brief 3-step 'How to measure your wall' text below widget for SEO)."
    ),
    "/commissions/": (
        800,
        "Custom Painting Commissions | Saloni Vijay Jaipur",
        "Order a custom portrait, floral, abstract, or devotional painting from Saloni Vijay. 10% studio offer on commissions with India & international delivery.",
        "198 words vs 800w target; add size/price guide, timeline, testimonials; switch 3×640px thumbs to 160px; fix logo.png OG."
    ),
    "/workshops/": (
        500,
        "Art Classes & Painting Workshops | Jaipur & Online",
        "Join acrylic painting classes and workshops by Saloni Vijay in Jaipur or online. Beginner-friendly sessions backed by 50+ students taught. Ask for dates.",
        "Very thin (52 words) & meta desc 76 chars; empty state — add formats, syllabus, pricing guide, and waitlist."
    ),
    "/contact/": (
        300,
        "Contact Art Beats by Saloni Vijay | Jaipur Studio",
        "Contact Art Beats by Saloni Vijay in Shyam Nagar, Jaipur for original paintings, custom commissions, or workshops via WhatsApp, phone, or email inquiry.",
        "Meta desc 105 chars; uses logo.png OG; CF email obfuscation hides email from crawlers; add ArtGallery schema."
    ),
    "/blog/": (
        300,
        "Art Blog & Collector Guides | Art Beats by Saloni",
        "Practical guides from Saloni Vijay on choosing canvas sizes, matching art to room lighting, and commissioning custom portraits for your home or gifts.",
        "Meta desc 110 chars; H1→H3 heading skip bug; only 75 words; uses logo.png OG; add 2+ new posts/month."
    ),
    "/privacy/": (
        300,
        "Privacy Policy | Art Beats by Saloni Vijay",
        "Read how Art Beats by Saloni Vijay handles Google Analytics, inquiry forms, FAQ submissions, wall preview camera photos, accounts, and WhatsApp orders.",
        "Good clear policy (269w). Only swap default logo.png OG image."
    ),
    "/artwork/beneath-a-gilded-veil/": (
        400,
        "Beneath a Gilded Veil – Textured Portrait | Saloni",
        "Original 12×12 in textured acrylic monochrome portrait with metallic gold veil by Saloni Vijay. ₹3,999 (10% off). Order or preview on your wall.",
        "Meta 178 chars (truncated!); 105 words vs 400w; raw 973 KB JPG; needs Product schema + related artworks."
    ),
    "/artwork/in-good-stripes/": (
        400,
        "In Good Stripes – 2×4 ft Figurative Art | Saloni",
        "Original 2×4 ft textured acrylic figurative painting with black-and-white stripes & gold accents by Saloni Vijay. ₹9,999 (10% off). Inquire now.",
        "Meta 200 chars (truncated!); 106 words vs 400w; mobile hero carousel clips this landscape slide!; needs Product schema."
    ),
    "/artwork/a-turban-of-many-colours/": (
        400,
        "A Turban of Many Colours – Portrait | Saloni Vijay",
        "Original 12×12 in acrylic portrait pairing a monochrome face with a vibrant multicoloured turban by Saloni Vijay. ₹4,999 (10% off). Shop now.",
        "Meta 191 chars (truncated!); 109 words vs 400w; raw 774 KB JPG; needs Product schema + related artworks."
    ),
    "/artwork/leaves-in-gold/": (
        400,
        "Leaves in Gold – Textured Botanical Art | Saloni",
        "Original 12×12 in textured acrylic botanical painting with silver-grey leaves & gold outlines by Saloni Vijay. ₹2,999 (10% off). Inquire today.",
        "Meta 178 chars (truncated!); 102 words vs 400w; LARGEST raw image on site (1,222 KB JPG)!; needs Product schema."
    ),
    "/artwork/garlands-of-gold/": (
        400,
        "Garlands of Gold – 2×3 ft Devotional Art | Saloni",
        "Original 2×3 ft acrylic devotional painting with golden arch & floral garlands on deep navy by Saloni Vijay. ₹10,999 (10% off). View details.",
        "Meta 172 chars (truncated!); 97 words vs 400w; raw 1,004 KB JPG + 207 KB 640w WebP; needs Product schema."
    ),
    "/artwork/hanuman-in-prayer/": (
        400,
        "Hanuman in Prayer – Devotional Painting | Saloni",
        "Original 10×12 in acrylic devotional painting of Hanuman with pink blossoms & garland by Saloni Vijay. ₹2,999 (10% off). Buy or preview on wall.",
        "Meta 168 chars (truncated!); 99 words vs 400w; sitemap uses 681 KB WebP (inconsistent with other 8 JPGs); needs Product schema."
    ),
    "/artwork/where-the-land-folds/": (
        400,
        "Where the Land Folds – Abstract Art | Saloni Vijay",
        "Sold 2×4 ft textured acrylic abstract painting in ivory, taupe & charcoal by Saloni Vijay. Commission a custom canvas in this style with 10% off.",
        "Meta 183 chars (truncated!); 92 words vs 400w; SOLD — add Product Offer SoldOut + stronger commission CTA."
    ),
    "/artwork/into-the-blue/": (
        400,
        "Into the Blue – Textured Seascape | Saloni Vijay",
        "Sold 12×16 in textured acrylic seascape with swirling navy & pale blue waves by Saloni Vijay. Commission a similar ocean canvas at Art Beats.",
        "Meta 161 chars (truncated!); 90 words vs 400w; raw 403 KB JPG; SOLD — add SoldOut Offer + related works."
    ),
    "/artwork/across-the-desk/": (
        400,
        "Across the Desk – Custom CA Day Art | Saloni Vijay",
        "Sold 4×4 in custom acrylic CA Day gift painting showing two accountants at a desk by Saloni Vijay. Commission a personalised gift painting.",
        "Meta 192 chars (truncated!); 90 words vs 400w; raw 1,033 KB JPG!; SOLD — add SoldOut Offer + gift commission link."
    ),
    "/blog/choosing-a-painting-for-your-space/": (
        1500,
        "How to Choose a Painting for Your Space | Art Beats",
        "Learn how to pick the right canvas size, colour palette, and lighting for your room using Saloni Vijay’s painter’s tape wall-testing method.",
        "Title 62 chars & Meta 85 chars; BROKEN/MISSING cover image (uses preview 'wild-bloom' → falls back to logo.png!); only 190 words."
    ),
    "/blog/references-for-a-portrait-commission/": (
        1500,
        "Portrait Commission Photo Guide | Art Beats Jaipur",
        "Not sure what photos to send for a custom portrait? Learn how to choose clear lighting, expressions, sizes & mood details before commissioning Saloni.",
        "Title 67 chars & Meta 79 chars; BROKEN/MISSING cover image (uses preview 'quiet-in-rose' → falls back to logo.png!); only 178 words."
    ),
    "/prints/": (
        400,
        "Art Prints | Art Beats by Saloni Vijay",
        "Affordable art prints of Saloni Vijay’s original acrylic paintings. Join the waitlist or request a print size on WhatsApp while new editions launch.",
        "EMPTY noindex page (25 words) linked in main Gallery nav on ALL 22 pages! Either add prints or remove from nav."
    ),
    "/account/": (0, "(Keep noindex — utility page)", "(Keep current — utility page)", "Correctly noindex, nofollow. Exclude from sitemap. Good."),
    "/cart/": (0, "(Keep noindex — utility page)", "(Keep current — utility page)", "Correctly noindex, nofollow. Exclude from sitemap. Good."),
    "/cdn-cgi/l/email-protection": (0, "(Fix Cloudflare obfuscation)", "(N/A — Cloudflare virtual path)", "Returns 404 when crawled directly; linked on 23 pages because CF Email Obfuscation is ON. Blocked in robots.txt."),
}

wb = Workbook()

# ==============================================================================
# SHEET 1: Executive Summary
# ==============================================================================
ws = wb.active
ws.title = "Executive Summary"
style_banner(
    ws, 1, 8,
    "SEO Audit — Art Beats by Saloni Vijay (salonivijay.in)",
    "Audit Date: 2 Jan 2027  |  Type: Hybrid Art Studio / E-commerce / Local Service (Jaipur, IN)  |  Scope: 24 Live URLs + Source Repo + Playwright CWV + Visual"
)

# Row 4: KPI Strip
kpis = [
    ("Overall SEO Score", "=ROUND(D16,0)&\" / 100\"", "Weighted Score (7 Categories)"),
    ("URLs Audited", "=COUNTA('Page-by-Page Audit'!A5:A28)", "20 Sitemap + 4 Extra"),
    ("Total Actions", "=COUNTA('Prioritized Action Plan'!A5:A34)", "Precise Repo-Mapped Fixes"),
    ("Critical + High", "=COUNTIF('Prioritized Action Plan'!B5:B34,\"Critical\")+COUNTIF('Prioritized Action Plan'!B5:B34,\"High\")", "Fix in Weeks 1–3"),
]
ws.row_dimensions[3].height = 10
ws.row_dimensions[4].height = 18
ws.row_dimensions[5].height = 34
ws.row_dimensions[6].height = 16
for idx, (lbl, formula, sub) in enumerate(kpis):
    c1 = idx * 2 + 1
    ws.merge_cells(start_row=4, start_column=c1, end_row=4, end_column=c1+1)
    ws.merge_cells(start_row=5, start_column=c1, end_row=5, end_column=c1+1)
    ws.merge_cells(start_row=6, start_column=c1, end_row=6, end_column=c1+1)
    a = ws.cell(row=4, column=c1, value=lbl)
    a.font = font(9, bold=True, color=TEXT_MUTED)
    a.fill = fill(ACCENT_SOFT); a.alignment = align("center", "center", False)
    b = ws.cell(row=5, column=c1, value=formula)
    b.font = font(18, bold=True, color=NAVY)
    b.fill = fill(ACCENT_SOFT); b.alignment = align("center", "center", False)
    d = ws.cell(row=6, column=c1, value=sub)
    d.font = font(8, italic=True, color=TEXT_MUTED)
    d.fill = fill(ACCENT_SOFT); d.alignment = align("center", "center", False)
    for rr in (4,5,6):
        for cc in (c1, c1+1):
            ws.cell(row=rr, column=cc).border = BORDER
            ws.cell(row=rr, column=cc).fill = fill(ACCENT_SOFT)

ws.row_dimensions[7].height = 12

# Score Breakdown Table (rows 8-16)
style_table_header(
    ws, 8,
    ["Category", "Weight", "Score (0–100)", "Weighted Pts", "Status", "Key Evidence / Drivers", "Primary Action IDs", "Target (60 Days)"],
    [24, 10, 14, 13, 18, 52, 20, 15]
)

categories = [
    ("Technical SEO", 0.22, 68, "Clean HTTPS, 1-hop redirects, sitemap, robots, TTFB 120–340ms. Gaps: no HSTS, CSP blocks CF beacon, CF email 404, missing lastmod, homepage no-store.", "SEO-04, 05, 15, 20, 21, 27", 90),
    ("Content Quality", 0.23, 50, "Authentic artist voice & clear FAQ, but thin artwork (90–109w), blog (178–190w), workshops (52w), commissions (198w), interiors (248w) & empty /prints/.", "SEO-12, 13, 17, 18", 82),
    ("On-Page SEO", 0.20, 66, "Unique titles/metas, single H1, clean slugs. Gaps: all 9 artwork metas 161–200 chars, blog titles >60, short metas, keyword-light H1, /blog/ H1→H3 skip.", "SEO-08, 09, 14, 22, 23, 26", 90),
    ("Schema / Structured Data", 0.10, 64, "Valid JSON-LD @graph (Org/Person/WebSite/VisualArtwork). Gaps: no ArtGallery/LocalBusiness NAP, no Product/merchant fields, limited sameAs.", "SEO-10, 11, 28, 29", 90),
    ("Performance (CWV)", 0.10, 42, "Severe homepage CLS = 0.517 (desktop) / 0.329 (mobile) from hero left/width transitions; desktop LCP 4.67s; fonts not preloaded; subpages fast.", "SEO-01, 06, 30", 88),
    ("AI Search / GEO", 0.10, 58, "SSR HTML, AI bots allowed, FAQ present. Gaps: no llms.txt, thin answer depth, minimal external citations/GBP/reviews, CF hides email.", "SEO-24, 25, 27, 28", 80),
    ("Images", 0.05, 46, "Smart 640/1280 WebP build pipeline. Gaps: broken blog cover images (preview bug), 400 KB logo.png OG on 8 pages, 8 raw JPG/WebP 309 KB–1.22 MB.", "SEO-03, 07, 16, 19, 30", 88),
]

for i, (cat, wt, sc, ev, ids, tgt) in enumerate(categories, start=9):
    bg = WHITE if i % 2 == 1 else ZEBRA
    ws.cell(row=i, column=1, value=cat).font = font(10, bold=True)
    ws.cell(row=i, column=2, value=wt).number_format = "0%"
    ws.cell(row=i, column=3, value=sc).number_format = "0"
    ws.cell(row=i, column=4, value=f"=B{i}*C{i}").number_format = "0.0"
    ws.cell(row=i, column=5, value=f'=IF(C{i}>=80,"Good",IF(C{i}>=60,"Needs Improvement","Poor"))')
    ws.cell(row=i, column=6, value=ev)
    ws.cell(row=i, column=7, value=ids)
    ws.cell(row=i, column=8, value=tgt).number_format = "0"
    for col in range(1, 9):
        cell = ws.cell(row=i, column=col)
        cell.fill = fill(bg)
        cell.border = BORDER
        if col in (2, 3, 4, 5, 8):
            cell.alignment = align("center", "center", True)
        else:
            cell.alignment = align("left", "center", True)
        if col not in (1,):
            cell.font = font(9.5)
    ws.row_dimensions[i].height = 36

# Total row (row 16)
ws.cell(row=16, column=1, value="OVERALL WEIGHTED SCORE").font = font(10.5, bold=True, color=WHITE)
ws.cell(row=16, column=2, value="=SUM(B9:B15)").number_format = "0%"
ws.cell(row=16, column=3, value="=ROUND(D16,1)").number_format = "0.0"
ws.cell(row=16, column=4, value="=SUM(D9:D15)").number_format = "0.0"
ws.cell(row=16, column=5, value='=IF(D16>=80,"Good",IF(D16>=55,"Needs Improvement","Poor"))')
ws.cell(row=16, column=6, value="Strong visual design & solid static architecture; fixing CLS, mobile hero, blog covers, meta tags, schema & thin copy unlocks major ranking gains.")
ws.cell(row=16, column=7, value="30 Actions")
ws.cell(row=16, column=8, value="=SUMPRODUCT(B9:B15,H9:H15)").number_format = "0.0"
for col in range(1, 9):
    cell = ws.cell(row=16, column=col)
    cell.fill = fill(NAVY)
    cell.font = font(10, bold=True, color=WHITE)
    cell.border = HDR_BORDER
    cell.alignment = align("center" if col in (2,3,4,5,7,8) else "left", "center", True)
ws.row_dimensions[16].height = 34

# Status conditional formatting on E9:E15
for lbl, (bgc, fgc) in [("Good", STATUS_COLORS["Good"]), ("Needs Improvement", STATUS_COLORS["Needs Improvement"]), ("Poor", STATUS_COLORS["Poor"])]:
    ws.conditional_formatting.add("E9:E15", CellIsRule(operator="equal", formula=[f'"{lbl}"'], fill=fill(bgc), font=font(9.5, bold=True, color=fgc)))

# Priority Breakdown Summary (rows 18-24)
ws.row_dimensions[17].height = 14
style_table_header(ws, 18, ["Priority", "Action Count", "% of Total", "Done Count", "SLA / Window", "Definition", "Top Highlight", "Status"], [24, 10, 14, 13, 18, 52, 20, 15])
pri_rows = [
    ("Critical", "Immediate (Days 1–3)", "Broken UX, severe CLS, or broken content/OG assets", "SEO-01, 02, 03"),
    ("High", "Week 1–2", "High ranking, CWV, CTR, schema or CSP impact", "SEO-04 to 17"),
    ("Medium", "Weeks 2–4", "Optimization, content depth, local authority & GEO", "SEO-18 to 27"),
    ("Low", "Backlog / Ongoing", "Polish, Microdata parity, AVIF, entity hygiene", "SEO-28 to 30"),
]
for idx, (p, win, dfn, hl) in enumerate(pri_rows, start=19):
    bgc, fgc = PRI_COLORS[p]
    ws.cell(row=idx, column=1, value=p).fill = fill(bgc)
    ws.cell(row=idx, column=1).font = font(10, bold=True, color=fgc)
    ws.cell(row=idx, column=2, value=f"=COUNTIF('Prioritized Action Plan'!B5:B34,A{idx})").number_format = "0"
    ws.cell(row=idx, column=3, value=f"=IFERROR(B{idx}/SUM($B$19:$B$22),0)").number_format = "0%"
    ws.cell(row=idx, column=4, value=f'=COUNTIFS(\'Prioritized Action Plan\'!B5:B34,A{idx},\'Prioritized Action Plan\'!O5:O34,"Done")').number_format = "0"
    ws.cell(row=idx, column=5, value=win)
    ws.cell(row=idx, column=6, value=dfn)
    ws.cell(row=idx, column=7, value=hl)
    ws.cell(row=idx, column=8, value=f'=IF(D{idx}=B{idx},"Complete",TEXT(IFERROR(D{idx}/B{idx},0),"0%")&" Done")')
    for col in range(1, 9):
        c = ws.cell(row=idx, column=col)
        c.border = BORDER
        if col != 1:
            c.fill = fill(WHITE if idx % 2 == 1 else ZEBRA)
            c.font = font(9.5)
        c.alignment = align("center" if col in (1,2,3,4,5,7,8) else "left", "center", True)
    ws.row_dimensions[idx].height = 24

# Top 5 Wins / What Already Works (rows 24-30)
ws.row_dimensions[23].height = 14
ws.merge_cells("A24:D24")
ws.merge_cells("E24:H24")
h1 = ws.cell(row=24, column=1, value="TOP 5 QUICK WINS (Do First — High Impact, Low Effort)")
h2 = ws.cell(row=24, column=5, value="WHAT ALREADY WORKS WELL (Keep These!)")
for c in (h1, h2):
    c.font = font(10, bold=True, color=WHITE); c.fill = fill(SUBHDR); c.alignment = align("left", "center", False)
for cc in range(1, 9):
    ws.cell(row=24, column=cc).fill = fill(SUBHDR); ws.cell(row=24, column=cc).border = HDR_BORDER
ws.row_dimensions[24].height = 24

quick_wins = [
    "1. Fix blog coverArtwork ('wild-bloom'/'quiet-in-rose' → live originals) [SEO-03] — 10 min",
    "2. Fix mobile hero landscape clipping + left/width CLS transition [SEO-01, SEO-02] — 1–2 hrs",
    "3. Preload self-hosted fonts + disable CF Web Analytics CSP conflict + add HSTS [SEO-04, 05, 06] — 30 min",
    "4. Trim all 9 artwork metas ≤155 chars, fix 2 blog titles ≤60 chars, expand 4 short metas [SEO-08, 09, 26] — 1 hr",
    "5. Verify GSC + Bing Webmaster + submit sitemap + add ArtGallery/LocalBusiness schema [SEO-10, 27] — 45 min",
]
works_well = [
    "• Gorgeous editorial design, cohesive brand typography & warm gallery aesthetic on desktop.",
    "• Clean static HTML (not SPA), fast TTFB (120–340 ms), Brotli compression & 1-hop HTTPS/www redirects.",
    "• Smart build pipeline generates hashed 640w/1280w WebP with immutable 1-year caching & INDEXNOW_KEY hook.",
    "• Unique titles/metas, single H1 per page, self-referencing canonicals & clean robots.txt (AI bots allowed).",
    "• Thoughtful JSON-LD @graph base + WhatsApp conversion flow + authentic Jaipur artist story (50+ students).",
]
for idx in range(5):
    r = 25 + idx
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=4)
    ws.merge_cells(start_row=r, start_column=5, end_row=r, end_column=8)
    c1 = ws.cell(row=r, column=1, value=quick_wins[idx])
    c2 = ws.cell(row=r, column=5, value=works_well[idx])
    c1.font = font(9.5); c2.font = font(9.5)
    c1.alignment = align("left", "center", True); c2.alignment = align("left", "center", True)
    bg = WHITE if r % 2 == 1 else ZEBRA
    for cc in range(1, 9):
        ws.cell(row=r, column=cc).fill = fill(bg)
        ws.cell(row=r, column=cc).border = BORDER
    ws.row_dimensions[r].height = 28

# Chart: Current Score vs Target Score
chart = BarChart()
chart.type = "col"
chart.grouping = "clustered"
chart.title = "SEO Category Scores: Current vs 60-Day Target"
chart.y_axis.title = "Score (0–100)"
chart.y_axis.scaling.min = 0
chart.y_axis.scaling.max = 100
chart.x_axis.delete = False
chart.y_axis.delete = False
data_cur = Reference(ws, min_col=3, min_row=8, max_row=15)
data_tgt = Reference(ws, min_col=8, min_row=8, max_row=15)
cats_ref = Reference(ws, min_col=1, min_row=9, max_row=15)
chart.add_data(data_cur, titles_from_data=True)
chart.add_data(data_tgt, titles_from_data=True)
chart.set_categories(cats_ref)
chart.series[0].graphicalProperties.solidFill = "C97A4B"
chart.series[1].graphicalProperties.solidFill = "2A2723"
chart.width = 24
chart.height = 10
ws.add_chart(chart, "A31")

finish_sheet(ws, hide_grid=True)

# ==============================================================================
# SHEET 2: Prioritized Action Plan (Master Tracker)
# ==============================================================================
ws2 = wb.create_sheet("Prioritized Action Plan")
style_banner(
    ws2, 1, 15,
    "Prioritized SEO Action Plan — Exact Changes Mapped to Source Code",
    "Filter by Priority, Category, Owner, or Phase. Update the 'Status' dropdown as you ship each change (auto-updates Executive Summary)."
)
ws2.row_dimensions[3].height = 8
headers2 = [
    "ID", "Priority", "Category", "Page / URL Scope", "Exact Issue (Evidence)",
    "Current State", "Exact Recommended Change", "Source File & Location",
    "Effort", "Impact", "Owner", "Phase", "How to Verify (Acceptance Test)",
    "Leading Indicator", "Status"
]
widths2 = [9, 10, 20, 26, 36, 28, 50, 28, 9, 9, 16, 15, 32, 24, 14]
style_table_header(ws2, 4, headers2, widths2)

for idx, act in enumerate(ACTIONS, start=5):
    bg = WHITE if idx % 2 == 1 else ZEBRA
    for col, val in enumerate(act, start=1):
        c = ws2.cell(row=idx, column=col, value=val)
        c.border = BORDER
        c.font = font(9.5, bold=(col in (1, 2)))
        if col == 2:
            pbg, pfg = PRI_COLORS[val]
            c.fill = fill(pbg)
            c.font = font(9.5, bold=True, color=pfg)
            c.alignment = align("center", "center", False)
        elif col in (1, 9, 10, 12, 15):
            c.fill = fill(bg)
            c.alignment = align("center", "center", True)
        else:
            c.fill = fill(bg)
            c.alignment = align("left", "top", True)
    ws2.row_dimensions[idx].height = estimate_row_height(act, widths2, min_h=34, max_h=150)

dv = DataValidation(type="list", formula1='"Not Started,In Progress,Done,Deferred"', allow_blank=False)
ws2.add_data_validation(dv)
dv.add("O5:O34")
ws2.conditional_formatting.add("O5:O34", CellIsRule(operator="equal", formula=['"Done"'], fill=fill("DCFCE7"), font=font(9.5, bold=True, color="166534")))
ws2.conditional_formatting.add("O5:O34", CellIsRule(operator="equal", formula=['"In Progress"'], fill=fill("DBEAFE"), font=font(9.5, bold=True, color="1E40AF")))
finish_sheet(ws2, freeze_cell="C5", auto_filter_ref="A4:O34", hide_grid=False)

# ==============================================================================
# SHEET 3: Page-by-Page Audit (All 24 Crawled URLs)
# ==============================================================================
ws3 = wb.create_sheet("Page-by-Page Audit")
style_banner(
    ws3, 1, 22,
    "Page-by-Page SEO Audit & Copy-Paste Title / Meta Rewrites (All 24 URLs)",
    "Green/Amber/Red flags automatically highlight Title length (>60 or <30), Meta length (>160 or <120), and thin main-content word count."
)
ws3.row_dimensions[3].height = 8
headers3 = [
    "URL Path", "HTTP", "Sitemap", "In-Links", "Main Words", "Target Words", "Word Gap",
    "Current Title", "Len", "Recommended Title (≤60 ch)", "New Len",
    "Current Meta Description", "Len", "Recommended Meta Description (120–155 ch)", "New Len",
    "H1 Count", "Heading Issue", "Schema Types", "OG Image", "Robots", "TTFB (ms)", "Key Notes & Required Fix"
]
widths3 = [34, 7, 8, 8, 10, 10, 9, 34, 6, 36, 8, 38, 6, 42, 8, 8, 16, 26, 28, 18, 9, 38]
style_table_header(ws3, 4, headers3, widths3)

page_list = list(crawl["pages"].items())
for i, (url, p) in enumerate(page_list, start=5):
    path = url.replace("https://salonivijay.in", "")
    rec_min, rec_title, rec_meta, notes = PAGE_RECS.get(path, (0, "", "", ""))
    st = []
    for s in p.get("schemas", []):
        if "@graph" in s:
            st.extend(n.get("@type") for n in s["@graph"])
        else:
            st.append(s.get("@type"))
    h_issue = "H1→H3 skip" if path == "/blog/" else ("OK" if len(p.get("h1", [])) == 1 else f"H1={len(p.get('h1',[]))}")
    og_img = p.get("og", {}).get("og:image", "").replace("https://salonivijay.in", "")
    row_vals = [
        path,
        p.get("status"),
        "Yes" if p.get("in_sitemap") else "No",
        p.get("incoming_from_pages", 0),
        p.get("word_count_main", 0),
        rec_min,
        f"=IF(F{i}>0,MAX(0,F{i}-E{i}),0)",
        p.get("title", ""),
        f"=LEN(H{i})",
        rec_title,
        f'=IF(LEFT(J{i},1)="(",0,LEN(J{i}))',
        p.get("meta_desc", ""),
        f"=LEN(L{i})",
        rec_meta,
        f'=IF(LEFT(N{i},1)="(",0,LEN(N{i}))',
        len(p.get("h1", [])),
        h_issue,
        ", ".join(str(x) for x in st) if st else "None",
        og_img or "None",
        p.get("meta_robots", ""),
        p.get("ttfb_ms", 0),
        notes,
    ]
    bg = WHITE if i % 2 == 1 else ZEBRA
    for col, val in enumerate(row_vals, start=1):
        c = ws3.cell(row=i, column=col, value=val)
        c.border = BORDER
        c.fill = fill(bg)
        c.font = font(9)
        if col in (2,3,4,5,6,7,9,11,13,15,16,17,21):
            c.alignment = align("center", "center", False)
        else:
            c.alignment = align("left", "top", True)
        if col == 1:
            c.font = font(9, bold=True)
    ws3.row_dimensions[i].height = estimate_row_height(row_vals, widths3, min_h=28, max_h=95)

# Conditional formatting for title length, meta length, word gap, HTTP
ws3.conditional_formatting.add("B5:B28", CellIsRule(operator="greaterThanOrEqual", formula=["400"], fill=fill("FEE2E2"), font=font(9, bold=True, color="991B1B")))
ws3.conditional_formatting.add("I5:I28", CellIsRule(operator="greaterThan", formula=["60"], fill=fill("FEE2E2"), font=font(9, bold=True, color="991B1B")))
ws3.conditional_formatting.add("M5:M28", CellIsRule(operator="greaterThan", formula=["160"], fill=fill("FEE2E2"), font=font(9, bold=True, color="991B1B")))
ws3.conditional_formatting.add("M5:M28", CellIsRule(operator="between", formula=["1", "119"], fill=fill("FEF9C3"), font=font(9, bold=True, color="854D0E")))
ws3.conditional_formatting.add("G5:G28", CellIsRule(operator="greaterThan", formula=["100"], fill=fill("FFEDD5"), font=font(9, bold=True, color="9A3412")))
ws3.conditional_formatting.add("Q5:Q28", CellIsRule(operator="notEqual", formula=['"OK"'], fill=fill("FEF9C3"), font=font(9, bold=True, color="854D0E")))
finish_sheet(ws3, freeze_cell="B5", auto_filter_ref="A4:V28", hide_grid=False)

# ==============================================================================
# SHEET 4: Technical & CWV Audit
# ==============================================================================
ws4 = wb.create_sheet("Technical & CWV Audit")
style_banner(
    ws4, 1, 10,
    "Core Web Vitals (Playwright Lab), Redirects & Security Headers",
    "Measured live on 2 Jan 2027. Note: Lab Playwright timings are indicative; confirm real-user field data in CrUX/GSC after connecting Search Console."
)
ws4.row_dimensions[3].height = 8

# CWV Table
headers4a = ["Page / Viewport", "TTFB (ms)", "FCP (ms)", "LCP (ms)", "LCP Status", "LCP Element", "CLS", "CLS Status", "Transfer (KB)", "Key Issues / Console Errors"]
widths4a = [24, 11, 11, 11, 16, 30, 9, 16, 13, 46]
style_table_header(ws4, 4, headers4a, widths4a)

for idx, r in enumerate(cwv, start=5):
    m = r["metrics"]
    c = m["cwv"]
    kb = round((m["totalTransfer"] + m["htmlTransfer"]) / 1024, 1)
    issues = []
    if r["console_errors"]:
        issues.append("CSP blocks CF beacon.min.js")
    if m["oversizedImgs"]:
        issues.append(f"{len(m['oversizedImgs'])} oversized img(s)")
    if r["name"] == "home_mobile":
        issues.append("Visual overlap on landscape slide!")
    if r["name"] == "home_desktop":
        issues.append("Hero carousel animates left/width!")
    if r["name"] == "blog_post_desktop":
        issues.append("Missing cover image (logo.png OG)")
    vals = [
        r["name"], m["ttfb"], c["fcp"], c["lcp"],
        f'=IF(D{idx}<=2500,"Good",IF(D{idx}<=4000,"Needs Improvement","Poor"))',
        c["lcpEl"] or "",
        round(c["cls"], 4),
        f'=IF(G{idx}<=0.1,"Good",IF(G{idx}<=0.25,"Needs Improvement","Poor"))',
        kb,
        "; ".join(issues) if issues else "Clean"
    ]
    bg = WHITE if idx % 2 == 1 else ZEBRA
    for col, val in enumerate(vals, start=1):
        cell = ws4.cell(row=idx, column=col, value=val)
        cell.border = BORDER; cell.fill = fill(bg); cell.font = font(9.5)
        cell.alignment = align("center" if col in (2,3,4,5,7,8,9) else "left", "center", True)
        if col == 1:
            cell.font = font(9.5, bold=True)
        if col == 7:
            cell.number_format = "0.0000"
    ws4.row_dimensions[idx].height = 30

for rng in ("E5:E10", "H5:H10"):
    for lbl, (bgc, fgc) in [("Good", STATUS_COLORS["Good"]), ("Needs Improvement", STATUS_COLORS["Needs Improvement"]), ("Poor", STATUS_COLORS["Poor"])]:
        ws4.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=[f'"{lbl}"'], fill=fill(bgc), font=font(9.5, bold=True, color=fgc)))

# Redirect & Edge Tests
ws4.row_dimensions[11].height = 14
ws4.merge_cells("A12:J12")
t2 = ws4.cell(row=12, column=1, value="REDIRECT, ENDPOINT & EDGE CHECKS (15 Tests)")
t2.font = font(10, bold=True, color=WHITE); t2.fill = fill(SUBHDR); t2.alignment = align("left", "center", False)
for cc in range(1, 11): ws4.cell(row=12, column=cc).fill = fill(SUBHDR); ws4.cell(row=12, column=cc).border = HDR_BORDER
ws4.row_dimensions[12].height = 24

for i, (h, span_start) in enumerate([("Tested URL", 1), ("Status", 3), ("Hops", 4), ("Final URL", 5), ("Cache-Control", 7), ("Assessment", 9)]):
    pass
sub_headers = ["Tested URL", "Final URL", "HTTP", "Hops", "Bytes", "Cache-Control", "Status", "Notes / Recommendation", "", ""]
for col, txt in enumerate(["Tested URL", "Status", "Hops", "Bytes", "Final URL", "Cache-Control", "Check", "Notes"], start=1):
    pass
edge_hdr_cols = [(1,2,"Tested URL"), (3,3,"HTTP"), (4,4,"Hops"), (5,6,"Final URL"), (7,8,"Cache-Control"), (9,9,"Result"), (10,10,"Notes")]
for s, e, txt in edge_hdr_cols:
    if e > s: ws4.merge_cells(start_row=13, start_column=s, end_row=13, end_column=e)
    c = ws4.cell(row=13, column=s, value=txt)
    c.font = font(9.5, bold=True, color=WHITE); c.fill = fill(NAVY); c.alignment = align("center", "center", True)
    for cc in range(s, e+1): ws4.cell(row=13, column=cc).fill = fill(NAVY); ws4.cell(row=13, column=cc).border = HDR_BORDER
ws4.row_dimensions[13].height = 22

edge_notes = {
    "http://salonivijay.in/": ("Pass", "Clean 1-hop HTTPS redirect."),
    "https://www.salonivijay.in/": ("Pass", "Clean 1-hop www→apex redirect."),
    "http://www.salonivijay.in/": ("Pass", "Clean 1-hop to https://salonivijay.in/."),
    "https://salonivijay.in/about": ("Pass", "Clean trailing-slash redirect."),
    "https://salonivijay.in/commissions": ("Pass", "Clean trailing-slash redirect."),
    "https://salonivijay.in/nonexistent-seo-test-404/": ("Pass", "Returns real 404 (no soft-404)."),
    "https://salonivijay.in/prints/": ("Warn", "200 noindex empty page linked in global nav."),
    "https://salonivijay.in/gallery/": ("Warn", "404 — breadcrumbs use /#gallery fragment instead."),
    "https://salonivijay.in/shop/": ("Info", "404 — optional redirect to /#gallery if ever linked."),
    "https://salonivijay.in/studio/": ("Pass", "200 with X-Robots-Tag: noindex, nofollow & Disallow."),
    "https://salonivijay.in/favicon.ico": ("Pass", "Served 200 (8.6 KB)."),
    "https://salonivijay.in/site.webmanifest": ("Pass", "Served 200 (500 bytes)."),
    "https://salonivijay.in/robots.txt": ("Pass", "Clean, references sitemap.xml, AI bots allowed."),
    "https://salonivijay.in/sitemap.xml": ("Warn", "200 valid XML, missing <lastmod> on 18/20 URLs."),
    "https://salonivijay.in/llms.txt": ("Warn", "404 — generate for AI search / GEO (SEO-24)."),
}
for i, er in enumerate(crawl["edge_tests"], start=14):
    res_lbl, note = edge_notes.get(er["url"], ("Info", ""))
    bg = WHITE if i % 2 == 0 else ZEBRA
    ws4.merge_cells(start_row=i, start_column=1, end_row=i, end_column=2)
    ws4.merge_cells(start_row=i, start_column=5, end_row=i, end_column=6)
    ws4.merge_cells(start_row=i, start_column=7, end_row=i, end_column=8)
    ws4.cell(row=i, column=1, value=er["url"])
    ws4.cell(row=i, column=3, value=er.get("status"))
    ws4.cell(row=i, column=4, value=len(er.get("hops", [])))
    ws4.cell(row=i, column=5, value=er.get("final_url", ""))
    ws4.cell(row=i, column=7, value=er.get("cache_control", ""))
    ws4.cell(row=i, column=9, value=res_lbl)
    ws4.cell(row=i, column=10, value=note)
    for cc in range(1, 11):
        c = ws4.cell(row=i, column=cc)
        c.border = BORDER; c.fill = fill(bg); c.font = font(9)
        c.alignment = align("center" if cc in (3,4,9) else "left", "center", True)
    if res_lbl in STATUS_COLORS:
        sbg, sfg = STATUS_COLORS[res_lbl]
        ws4.cell(row=i, column=9).fill = fill(sbg)
        ws4.cell(row=i, column=9).font = font(9, bold=True, color=sfg)
    ws4.row_dimensions[i].height = 22

# Security Headers Table
ws4.row_dimensions[29].height = 14
ws4.merge_cells("A30:J30")
t3 = ws4.cell(row=30, column=1, value="SECURITY & CACHING HEADERS CHECKLIST")
t3.font = font(10, bold=True, color=WHITE); t3.fill = fill(SUBHDR); t3.alignment = align("left", "center", False)
for cc in range(1, 11): ws4.cell(row=30, column=cc).fill = fill(SUBHDR); ws4.cell(row=30, column=cc).border = HDR_BORDER
ws4.row_dimensions[30].height = 24

sec_rows = [
    ("Strict-Transport-Security (HSTS)", "MISSING", "Fail", "Add `max-age=31536000; includeSubDomains` to public/_headers (SEO-05)."),
    ("Content-Security-Policy (CSP)", "Present (blocks CF beacon!)", "Warn", "CF Web Analytics beacon blocked on every page — disable CF auto-inject or allow domain (SEO-04)."),
    ("X-Content-Type-Options", "nosniff", "Pass", "Correctly prevents MIME sniffing."),
    ("X-Frame-Options", "DENY", "Pass", "Clickjacking protected."),
    ("Referrer-Policy", "strict-origin-when-cross-origin", "Pass", "Good balance of privacy and analytics."),
    ("Permissions-Policy", "camera=() (self on /view-on-your-wall/)", "Pass", "Great least-privilege scoping for wall preview!"),
    ("Content-Encoding", "br (Brotli)", "Pass", "Enabled via Cloudflare."),
    ("Cache-Control (HTML /)", "no-store", "Warn", "Driven by functions/index.js D1 FAQ fetch — consider 5–15 min CF edge cache (SEO-21)."),
    ("Cache-Control (/art/display/*, fonts)", "public, max-age=31536000, immutable", "Pass", "Best practice for hashed static assets."),
    ("Cache-Control (/art/*.jpg, /assets/*)", "public, max-age=14400 (4 hrs)", "Warn", "Increase to 30 days (`max-age=2592000`) or version URLs (SEO-21)."),
]
for i, (hdr, val, st, rec) in enumerate(sec_rows, start=31):
    bg = WHITE if i % 2 == 1 else ZEBRA
    ws4.merge_cells(start_row=i, start_column=1, end_row=i, end_column=2)
    ws4.merge_cells(start_row=i, start_column=3, end_row=i, end_column=5)
    ws4.merge_cells(start_row=i, start_column=7, end_row=i, end_column=10)
    ws4.cell(row=i, column=1, value=hdr).font = font(9.5, bold=True)
    ws4.cell(row=i, column=3, value=val)
    ws4.cell(row=i, column=6, value=st)
    ws4.cell(row=i, column=7, value=rec)
    for cc in range(1, 11):
        c = ws4.cell(row=i, column=cc)
        c.border = BORDER; c.fill = fill(bg)
        if cc != 1: c.font = font(9)
        c.alignment = align("center" if cc == 6 else "left", "center", True)
    sbg, sfg = STATUS_COLORS[st]
    ws4.cell(row=i, column=6).fill = fill(sbg)
    ws4.cell(row=i, column=6).font = font(9, bold=True, color=sfg)
    ws4.row_dimensions[i].height = 24

finish_sheet(ws4, freeze_cell="A5", hide_grid=False)

# ==============================================================================
# SHEET 5: Image Audit (All 32 Images)
# ==============================================================================
ws5 = wb.create_sheet("Image Audit")
style_banner(
    ws5, 1, 8,
    "Image SEO & Optimization Audit (All 32 Crawled Images)",
    "Sorted largest-first. Raw artwork JPEGs & logo.png are 284 KB – 1,222 KB with only 4-hour caching. Target ≤ 250–300 KB for OG/sitemap & ≤ 100 KB for cards."
)
ws5.row_dimensions[3].height = 8
headers5 = ["Image Path", "HTTP", "Format", "Size (KB)", "Role / Category", "Cache-Control", "Flag", "Recommended Action"]
widths5 = [48, 8, 13, 11, 20, 34, 14, 48]
style_table_header(ws5, 4, headers5, widths5)

sorted_imgs = sorted(crawl["images"].items(), key=lambda kv: -(kv[1].get("bytes") or 0))
for i, (iu, info) in enumerate(sorted_imgs, start=5):
    path = iu.replace("https://salonivijay.in", "")
    kb = round((info.get("bytes") or 0) / 1024, 1)
    if "/display/" in path:
        role = "Display WebP (Hashed)"
    elif "/share/previews/" in path:
        role = "OG Share Card (600px)"
    elif path.endswith("-artwork.jpg") or "1150x1380" in path:
        role = "Raw Sitemap/Zoom Img"
    elif "logo.png" in path:
        role = "Logo / Fallback OG"
    elif "portrait" in path:
        role = "Artist Portrait"
    else:
        role = "UI / Room Asset"
    if kb >= 500:
        action = "Re-encode ≤1600px q80–82 (target 150–300 KB); update sitemap <image:loc> & cache 30d."
    elif "logo.png" in path:
        action = "Compress PNG (<60 KB) & stop using as 8-page OG fallback; build 1200×630 og-default.jpg."
    elif "portrait" in path:
        action = "Generate 400w/800w WebP srcset (~35–70 KB) instead of 284 KB 1080×1440 JPEG."
    elif kb >= 200:
        action = "Compress or lower quality slightly (q76–78); add 320w variant for mobile grid."
    elif "14400" in info.get("cache_control", ""):
        action = "Extend Cache-Control to 30 days (max-age=2592000)."
    else:
        action = "Good — hashed immutable WebP/JPEG."
    vals = [
        path, info.get("status"), info.get("content_type", ""), kb, role, info.get("cache_control", ""),
        f'=IF(D{i}>=500,"Critical",IF(D{i}>=200,"Optimize","OK"))', action
    ]
    bg = WHITE if i % 2 == 1 else ZEBRA
    for col, val in enumerate(vals, start=1):
        c = ws5.cell(row=i, column=col, value=val)
        c.border = BORDER; c.fill = fill(bg); c.font = font(9)
        c.alignment = align("center" if col in (2,3,4,5,7) else "left", "center", True)
        if col == 4: c.number_format = "#,##0.0"
    ws5.row_dimensions[i].height = 24

for lbl, (bgc, fgc) in [("Critical", STATUS_COLORS["Critical"]), ("Optimize", STATUS_COLORS["Optimize"]), ("OK", STATUS_COLORS["OK"])]:
    ws5.conditional_formatting.add(f"G5:G{4+len(sorted_imgs)}", CellIsRule(operator="equal", formula=[f'"{lbl}"'], fill=fill(bgc), font=font(9, bold=True, color=fgc)))
finish_sheet(ws5, freeze_cell="B5", auto_filter_ref=f"A4:H{4+len(sorted_imgs)}", hide_grid=False)

# ==============================================================================
# SHEET 6: Schema & GEO Checklist
# ==============================================================================
ws6 = wb.create_sheet("Schema & GEO Checklist")
style_banner(
    ws6, 1, 6,
    "Schema.org Structured Data & AI Search / GEO Readiness",
    "Google retired FAQ rich results for ALL sites on May 7, 2026 — keep FAQPage for AI/LLM citations. Proper schema lifts AI-answer citations ~2.5×."
)
ws6.row_dimensions[3].height = 8
headers6 = ["Element / Signal", "Scope", "Current Status", "Priority", "Recommended Implementation", "Why It Matters (SEO / GEO)"]
widths6 = [28, 22, 22, 11, 52, 38]
style_table_header(ws6, 4, headers6, widths6)

schema_geo_rows = [
    ("ArtGallery / LocalBusiness", "Global (@graph)", "Missing (generic Org only)", "High",
     "Dual-type `@type: ['Organization','ArtGallery']` with `address` (Shyam Nagar, Jaipur 302019), `telephone`, `geo`, `priceRange`, `areaServed: ['Jaipur','India','Worldwide']`, `hasMap`, `openingHoursSpecification`.",
     "Unlocks local pack / Jaipur studio relevance & knowledge graph clarity."),
    ("Product + Offer + Merchant", "/artwork/*/", "VisualArtwork only; sold omits Offer", "High",
     "Emit `@type: ['VisualArtwork','Product']` with `sku`, `brand`, `material`, `itemCondition: NewCondition`, `offers` (InStock/SoldOut), `shippingDetails`, `hasMerchantReturnPolicy` (`returnPolicyCountry: 'IN'`).",
     "Enables Google Shopping / Product rich snippets & AI shopping answers."),
    ("Organization sameAs & Profile", "Global (@graph)", "Instagram URL only", "Medium",
     "Add verified profiles to `sameAs`: Google Business Profile, Pinterest Business, YouTube channel, Behance / LinkedIn / press features once live. Add `knowsAbout` & `image` on `Person`.",
     "Entity corroboration boosts E-E-A-T & brand recognition across LLMs."),
    ("BreadcrumbList", "All subpages", "Uses /#gallery fragment", "Medium",
     "Keep BreadcrumbList on all subpages; update artwork Position 2 from `https://salonivijay.in/#gallery` to a real crawlable `/gallery/` page when created.",
     "Fragments aren't crawlable hierarchy nodes for Google breadcrumbs."),
    ("FAQPage (May 2026 policy)", "/ (Homepage)", "Microdata (no rich results)", "Info",
     "KEEP existing FAQPage markup (do NOT remove!) for AI/LLM verification & citation upside. Optionally mirror static + D1 FAQs as JSON-LD inside `@graph`.",
     "Google retired FAQ rich results May 7, 2026, but AI Mode/LLMs still read Q&As."),
    ("BlogPosting", "/blog/*/", "Present & valid (missing image)", "High",
     "Once `coverArtwork` points to live originals (SEO-03), BlogPosting `image` automatically becomes a real painting instead of logo.png. Add `wordCount` & `articleSection`.",
     "Required for Google Discover & rich article citations."),
    ("robots.txt AI Crawlers", "/robots.txt", "Allowed by default", "Pass",
     "GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended are NOT blocked. Keep allowed for maximum brand discovery; document intentionally if desired.",
     "Allows ChatGPT, Claude, Perplexity & AI Overviews to index and cite studio."),
    ("llms.txt / llms-full.txt", "/llms.txt", "404 Missing", "Medium",
     "Generate `dist/llms.txt` in scripts/build.mjs summarizing studio, artist bio, Jaipur NAP, pricing ranges, commission steps, India/global shipping, and live URLs.",
     "Gives AI agents a clean, authoritative, low-token studio fact sheet."),
    ("Brand Entity & External Citations", "Off-page", "Very low (IG + 1 YT hit)", "High",
     "Claim Google Business Profile, launch Pinterest pins (using existing `scripts/pinterest-pins.mjs`), pitch Jaipur interior design blogs/architects & art directories for editorial backlinks.",
     "External mentions are the #1 differentiator for AI search & competitive SERPs."),
    ("Citability / Answer Depth", "Sitewide copy", "Low (short pages/posts)", "High",
     "Add concise factual sentences (prices in INR, dimensions in cm & inches, timelines in weeks, shipping countries) directly under H2 question headings.",
     "LLMs extract clear, quantified, self-contained passage blocks."),
]
for i, row in enumerate(schema_geo_rows, start=5):
    bg = WHITE if i % 2 == 1 else ZEBRA
    for col, val in enumerate(row, start=1):
        c = ws6.cell(row=i, column=col, value=val)
        c.border = BORDER; c.fill = fill(bg); c.font = font(9.5, bold=(col==1))
        c.alignment = align("center" if col == 4 else "left", "top", True)
        if col == 4 and val in PRI_COLORS:
            pbg, pfg = PRI_COLORS[val]
            c.fill = fill(pbg); c.font = font(9.5, bold=True, color=pfg)
        elif col == 4 and val == "Pass":
            c.fill = fill("DCFCE7"); c.font = font(9.5, bold=True, color="166534")
    ws6.row_dimensions[i].height = estimate_row_height(row, widths6, min_h=30, max_h=120)
finish_sheet(ws6, freeze_cell="A5", auto_filter_ref="A4:F14", hide_grid=False)

# ==============================================================================
# SHEET 7: Content & Keyword Plan
# ==============================================================================
ws7 = wb.create_sheet("Content & Keyword Plan")
style_banner(
    ws7, 1, 7,
    "Keyword Strategy & Content Expansion Roadmap (India + Jaipur + Global)",
    "Targeted commercial, local, and informational clusters built around Art Beats by Saloni Vijay's real offerings (portraits, textured acrylics, devotional, interior designers)."
)
ws7.row_dimensions[3].height = 8
headers7 = ["Target Cluster / Topic", "Primary Keyword Ideas", "Intent", "Target Page", "Recommended Word Count", "Must-Include Proof / Visuals", "Suggested Timing"]
widths7 = [24, 38, 16, 30, 14, 42, 16]
style_table_header(ws7, 4, headers7, widths7)

kw_rows = [
    ("Local Studio (Jaipur)", "original paintings Jaipur, custom portrait artist Jaipur, acrylic painting workshops Jaipur, art studio Shyam Nagar Jaipur", "Commercial / Local", "/, /about/, /workshops/, GBP", "500–800w", "Jaipur studio photo, NAP, map embed link, student count (50+), buyer reviews", "Week 2–4"),
    ("Custom Commissions", "custom acrylic portrait India, commissioned painting gift India, custom canvas painting price India, handmade portrait from photo", "Transactional", "/commissions/", "800–1,000w", "Size vs price table (₹), 2–4 week timeline, step-by-step progress photos, 10% offer", "Week 2–3"),
    ("Interior Designers (B2B)", "original art for interior designers India, large textured canvas paintings India, custom wall art for living room, bespoke hotel art Jaipur", "B2B Commercial", "/paintings-for-interior-designers/", "800–1,200w", "Trade brief checklist, multi-room styling photos, international shipping notes", "Week 3–4"),
    ("Devotional Paintings", "modern Hanuman painting on canvas, acrylic devotional painting India, custom Radha Krishna / deity canvas art, pooja room wall art", "Commercial", "/artwork/hanuman-in-prayer/, /artwork/garlands-of-gold/, new hub", "400–600w", "Detail close-ups of gold leaf/garland brushwork, framing & Vastu/placement notes", "Month 2"),
    ("Textured & Monochrome Art", "textured acrylic painting on canvas India, gold and black abstract wall art, monochrome portrait painting, palette knife textured art", "Commercial", "/artwork/beneath-a-gilded-veil/, /artwork/where-the-land-folds/", "400–600w", "Raking-light texture close-ups showing raised ridges, room mockups", "Month 2"),
    ("Blog Expansion #1 (Existing)", "how to choose painting size for living room wall, painting above sofa size guide India", "Informational", "/blog/choosing-a-painting-for-your-space/", "1,400–1,600w", "Sofa-width proportion chart (cm & inches), painter's tape photo, live cover artwork", "Week 2"),
    ("Blog Expansion #2 (Existing)", "how to commission a portrait painting from photo, best reference photos for custom portrait", "Informational", "/blog/references-for-a-portrait-commission/", "1,300–1,500w", "Good vs bad lighting photo tips, timeline table, live cover artwork", "Week 2"),
    ("New Blog #3", "custom acrylic painting prices in India (2027 guide)", "Commercial Info", "/blog/custom-painting-prices-india/", "1,400–1,800w", "Transparent pricing breakdown by size, detail & medium; links to /commissions/", "Month 2"),
    ("New Blog #4", "how to care for acrylic canvas paintings in Indian humidity", "Informational", "/blog/care-for-acrylic-paintings-india/", "1,100–1,300w", "Dusting, direct sunlight, framing & monsoon care checklist; collector trust", "Month 2"),
    ("New Blog #5", "thoughtful handmade gift ideas: CA Day, anniversary & wedding paintings", "Commercial Info", "/blog/custom-painting-gift-ideas-india/", "1,200–1,400w", "Feature 'Across the Desk' CA Day case study + turnaround dates before gifting", "Month 3"),
    ("New Blog #6", "vaastu-friendly devotional & landscape paintings for Indian homes", "Informational", "/blog/devotional-and-landscape-art-placement/", "1,200–1,500w", "Neutral practical placement tips linking Hanuman/Garlands/Seascape works", "Month 3"),
]
for i, row in enumerate(kw_rows, start=5):
    bg = WHITE if i % 2 == 1 else ZEBRA
    for col, val in enumerate(row, start=1):
        c = ws7.cell(row=i, column=col, value=val)
        c.border = BORDER; c.fill = fill(bg); c.font = font(9.5, bold=(col==1))
        c.alignment = align("center" if col in (3,5,7) else "left", "top", True)
    ws7.row_dimensions[i].height = estimate_row_height(row, widths7, min_h=30, max_h=95)
finish_sheet(ws7, freeze_cell="A5", auto_filter_ref="A4:G15", hide_grid=False)

# ==============================================================================
# SHEET 8: Implementation Roadmap
# ==============================================================================
ws8 = wb.create_sheet("Implementation Roadmap")
style_banner(
    ws8, 1, 6,
    "4-Phase SEO Implementation Roadmap (Dependency-Ordered)",
    "Sequence fixes so foundation bugs (CLS, mobile clipping, broken blog images, GSC verification) land before content expansion and backlink outreach."
)
ws8.row_dimensions[3].height = 8
headers8 = ["Phase", "Timeframe", "Included Action IDs", "Key Dependencies / Sequence", "Est. Total Effort", "Success Gate / KPI"]
widths8 = [24, 15, 24, 48, 16, 40]
style_table_header(ws8, 4, headers8, widths8)

roadmap_rows = [
    ("Phase 1: Critical & Quick Fixes", "Week 1 (Days 1–7)",
     "SEO-01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 14, 26, 27",
     "Start with GSC/Bing verification (baseline tracking) → fix CSS CLS + mobile carousel → fix blog coverArtwork → add font preloads, HSTS, CF CSP fix → trim metas/titles → deploy & re-submit sitemap.",
     "~6–10 hours",
     "CLS < 0.05; mobile hero clean; 0 CSP errors; HSTS active; 20/20 URLs submitted in GSC; all metas 120–155 ch."),
    ("Phase 2: High-Impact Expansion", "Weeks 2–3",
     "SEO-11, 12, 13, 15, 16, 17, 18, 19, 20, 21, 22, 24",
     "Requires Saloni's stories/details & return policy confirmation → ship Product+Merchant schema → expand 9 artworks, 2 blogs, commissions, interiors, workshops → fix /prints/ → optimize portrait/thumbs/OG cards → add llms.txt & caching.",
     "~16–24 hours (+ writing)",
     "Product rich results valid; all core pages & artworks meet word targets; 0 logo.png OG fallbacks; /llms.txt live; repeat TTFB < 100 ms."),
    ("Phase 3: Authority, Hubs & Local", "Month 2",
     "SEO-23, 25, 29, 30 + New Blogs #3–#4",
     "Depends on Phase 2 content & live catalog → claim GBP & gather first 5–10 reviews → run Pinterest pin pipeline → create /gallery/ hub & related links → add 320w/AVIF images → publish 2 new guides.",
     "~12–16 hours + outreach",
     "GBP verified w/ ≥5 reviews; 20/20 URLs indexed; mobile PageSpeed 90+; first non-brand clicks on commissions & paintings."),
    ("Phase 4: Monitoring & Iteration", "Ongoing (Monthly)",
     "SEO-28 + New Blogs #5–#6 + Drift Checks",
     "Check GSC queries/CTR monthly; refresh sitemap lastmod on real edits; run `/seo drift compare https://salonivijay.in` before/after major deploys; add new originals with 350w+ story + compressed images from day one.",
     "2–4 hrs / month",
     "Month-over-month growth in non-brand impressions, WhatsApp inquiries & organic commission leads."),
]
for i, row in enumerate(roadmap_rows, start=5):
    bg = WHITE if i % 2 == 1 else ZEBRA
    for col, val in enumerate(row, start=1):
        c = ws8.cell(row=i, column=col, value=val)
        c.border = BORDER; c.fill = fill(bg); c.font = font(9.5, bold=(col==1))
        c.alignment = align("center" if col in (2,5) else "left", "top", True)
    ws8.row_dimensions[i].height = estimate_row_height(row, widths8, min_h=44, max_h=120)

ws8.row_dimensions[10].height = 14
ws8.merge_cells("A11:F11")
note_cell = ws8.cell(row=11, column=1, value="Note: Every action in 'Prioritized Action Plan' includes a 'How to Verify' acceptance test so you can objectively falsify/confirm whether the fix succeeded without guessing.")
note_cell.font = font(9.5, italic=True, color=TEXT_MUTED)
note_cell.fill = fill(ACCENT_SOFT)
note_cell.alignment = align("left", "center", True)
for cc in range(1, 7): ws8.cell(row=11, column=cc).fill = fill(ACCENT_SOFT); ws8.cell(row=11, column=cc).border = BORDER
ws8.row_dimensions[11].height = 28
finish_sheet(ws8, freeze_cell="A5", hide_grid=False)

wb.save(XLSX_PATH)
print(f"Saved Excel workbook: {XLSX_PATH.resolve()} ({XLSX_PATH.stat().st_size:,} bytes)")

# --- Write audit-data.json, FULL-AUDIT-REPORT.md, ACTION-PLAN.md ---
audit_envelope = {
    "summary": {
        "health_score": 58,
        "business_type": "Hybrid Art Studio / E-commerce / Local Service (Jaipur, India)",
        "top_findings": [a[4] for a in ACTIONS[:5]],
        "quick_wins": quick_wins,
    },
    "categories": [
        {
            "name": cat,
            "score": sc,
            "what_works": [],
            "findings": [
                {
                    "title": a[0] + ": " + a[3],
                    "severity": a[1],
                    "description": a[4],
                    "recommendation": a[6],
                }
                for a in ACTIONS if a[2] == cat or (cat == "Performance (CWV)" and a[2] == "UX / Mobile")
            ],
        }
        for cat, wt, sc, ev, ids, tgt in categories
    ],
    "action_plan": {
        "phases": [
            {"name": r[0], "timeframe": r[1], "items": r[2].split(", ")}
            for r in roadmap_rows
        ]
    },
    "artifacts": {
        "excel": "salonivijay.in-seo-audit.xlsx",
        "findings_dir": "findings/",
        "screenshots_dir": "screenshots/",
    },
}
(AUDIT_DIR / "audit-data.json").write_text(json.dumps(audit_envelope, indent=2), encoding="utf-8")

md = [
    "# SEO Audit Report — salonivijay.in (Art Beats by Saloni Vijay)",
    "",
    "- **Audit Date:** 2 January 2027",
    "- **Overall SEO Health Score:** **58.4 / 100** (Needs Improvement — strong visual/technical base, high-impact fixes identified)",
    "- **Business Type:** Hybrid Art Studio / E-commerce / Local Service (Jaipur, Rajasthan, India + global inquiries)",
    "- **Scope:** 24 live URLs crawled, 32 images measured, 15 edge/redirect tests, 6 Playwright CWV/visual captures (desktop & mobile), plus source repo mapping.",
    "",
    "## Category Scores",
    "",
    "| Category | Weight | Score | Key Driver |",
    "|----------|--------|-------|------------|",
]
for cat, wt, sc, ev, ids, tgt in categories:
    md.append(f"| {cat} | {int(wt*100)}% | {sc}/100 | {ev} |")
md += [
    "",
    "## Critical & High-Priority Fixes",
    "",
]
for a in ACTIONS[:17]:
    md.append(f"### {a[0]} [{a[1]}] — {a[3]}")
    md.append(f"- **Category:** {a[2]} | **Effort:** {a[8]} | **Impact:** {a[9]} | **Source:** `{a[7]}`")
    md.append(f"- **Evidence:** {a[4]}")
    md.append(f"- **Exact Change:** {a[6]}")
    md.append(f"- **Verify:** {a[12]}")
    md.append("")
(AUDIT_DIR / "FULL-AUDIT-REPORT.md").write_text("\n".join(md), encoding="utf-8")

ap = ["# Prioritized Action Plan — salonivijay.in", "", "See `../salonivijay.in-seo-audit.xlsx` for the full filterable tracker, copy-paste title/meta rewrites, image table, and roadmap.", ""]
for a in ACTIONS:
    ap.append(f"- [ ] **{a[0]}** (`{a[1]}` | `{a[11]}` | `{a[2]}`): {a[6]} *(File: `{a[7]}`)*")
(AUDIT_DIR / "ACTION-PLAN.md").write_text("\n".join(ap), encoding="utf-8")
print("Saved audit-data.json, FULL-AUDIT-REPORT.md, ACTION-PLAN.md")
