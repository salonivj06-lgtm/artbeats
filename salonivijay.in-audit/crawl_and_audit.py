import json
import re
import time
import urllib.parse
import xml.etree.ElementTree as ET
from collections import defaultdict
import requests
from bs4 import BeautifulSoup

BASE = "https://salonivijay.in"
OUT_DIR = "salonivijay.in-audit"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; SEO-Audit/2.2; +https://salonivijay.in)"}

session = requests.Session()
session.headers.update(HEADERS)

def fetch(url, allow_redirects=True):
    t0 = time.perf_counter()
    try:
        r = session.get(url, timeout=20, allow_redirects=allow_redirects)
        ms = round((time.perf_counter() - t0) * 1000)
        return r, ms, None
    except Exception as e:
        return None, round((time.perf_counter() - t0) * 1000), str(e)

# 1. Check redirects & edge cases
edge_tests = [
    "http://salonivijay.in/",
    "https://www.salonivijay.in/",
    "http://www.salonivijay.in/",
    "https://salonivijay.in/about",
    "https://salonivijay.in/commissions",
    "https://salonivijay.in/nonexistent-seo-test-404/",
    "https://salonivijay.in/prints/",
    "https://salonivijay.in/gallery/",
    "https://salonivijay.in/shop/",
    "https://salonivijay.in/studio/",
    "https://salonivijay.in/favicon.ico",
    "https://salonivijay.in/site.webmanifest",
    "https://salonivijay.in/robots.txt",
    "https://salonivijay.in/sitemap.xml",
    "https://salonivijay.in/llms.txt",
]

edge_results = []
for u in edge_tests:
    r, ms, err = fetch(u, allow_redirects=True)
    if err:
        edge_results.append({"url": u, "error": err, "ms": ms})
    else:
        hops = [{"url": h.url, "status": h.status_code, "location": h.headers.get("Location")} for h in r.history]
        edge_results.append({
            "url": u,
            "final_url": r.url,
            "status": r.status_code,
            "hops": hops,
            "ms": ms,
            "content_type": r.headers.get("Content-Type", ""),
            "bytes": len(r.content),
            "cache_control": r.headers.get("Cache-Control", ""),
            "x_robots_tag": r.headers.get("X-Robots-Tag", ""),
        })

# 2. Parse sitemap.xml
sm_tree = ET.parse(f"{OUT_DIR}/sitemap.xml")
sm_root = sm_tree.getroot()
ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9", "img": "http://www.google.com/schemas/sitemap-image/1.1"}
sitemap_urls = []
for u_el in sm_root.findall("sm:url", ns):
    loc = u_el.find("sm:loc", ns).text.strip()
    lastmod_el = u_el.find("sm:lastmod", ns)
    imgs = [i.text.strip() for i in u_el.findall("img:image/img:loc", ns) if i.text]
    sitemap_urls.append({"loc": loc, "lastmod": lastmod_el.text.strip() if lastmod_el is not None else None, "images": imgs})

# 3. BFS crawl starting from homepage + sitemap URLs
to_crawl = list(dict.fromkeys([s["loc"] for s in sitemap_urls]))
crawled = {}
internal_links_graph = defaultdict(set)
incoming_links = defaultdict(list)
external_links = defaultdict(set)
image_urls_seen = set()

while to_crawl:
    url = to_crawl.pop(0)
    if url in crawled:
        continue
    r, ms, err = fetch(url)
    if err:
        crawled[url] = {"url": url, "error": err, "ms": ms}
        continue
    ct = r.headers.get("Content-Type", "")
    entry = {
        "url": url,
        "final_url": r.url,
        "status": r.status_code,
        "redirect_hops": len(r.history),
        "ttfb_ms": ms,
        "html_bytes": len(r.content),
        "content_type": ct,
        "cache_control": r.headers.get("Cache-Control", ""),
        "x_robots_tag": r.headers.get("X-Robots-Tag", ""),
        "content_encoding": r.headers.get("Content-Encoding", ""),
        "hsts": r.headers.get("Strict-Transport-Security", ""),
        "csp": r.headers.get("Content-Security-Policy", ""),
        "x_content_type_options": r.headers.get("X-Content-Type-Options", ""),
        "x_frame_options": r.headers.get("X-Frame-Options", ""),
        "referrer_policy": r.headers.get("Referrer-Policy", ""),
        "permissions_policy": r.headers.get("Permissions-Policy", ""),
    }
    if "text/html" in ct:
        soup = BeautifulSoup(r.text, "html.parser")
        entry["lang"] = soup.html.get("lang") if soup.html else None
        title_el = soup.find("title")
        entry["title"] = title_el.get_text(strip=True) if title_el else ""
        entry["title_len"] = len(entry["title"])
        meta_desc = soup.find("meta", attrs={"name": re.compile(r"^description$", re.I)})
        entry["meta_desc"] = meta_desc.get("content", "").strip() if meta_desc else ""
        entry["meta_desc_len"] = len(entry["meta_desc"])
        meta_robots = soup.find("meta", attrs={"name": re.compile(r"^robots$", re.I)})
        entry["meta_robots"] = meta_robots.get("content", "").strip() if meta_robots else ""
        meta_author = soup.find("meta", attrs={"name": re.compile(r"^author$", re.I)})
        entry["meta_author"] = meta_author.get("content", "").strip() if meta_author else ""
        viewport = soup.find("meta", attrs={"name": re.compile(r"^viewport$", re.I)})
        entry["viewport"] = viewport.get("content", "").strip() if viewport else ""
        canonical = soup.find("link", attrs={"rel": lambda v: v and "canonical" in v})
        entry["canonical"] = canonical.get("href", "").strip() if canonical else ""
        entry["hreflang"] = [{"lang": l.get("hreflang"), "href": l.get("href")} for l in soup.find_all("link", attrs={"rel": "alternate", "hreflang": True})]
        # OG & Twitter
        og = {}
        for m in soup.find_all("meta", attrs={"property": re.compile(r"^og:", re.I)}):
            og[m.get("property")] = m.get("content", "")
        entry["og"] = og
        tw = {}
        for m in soup.find_all("meta", attrs={"name": re.compile(r"^twitter:", re.I)}):
            tw[m.get("name")] = m.get("content", "")
        entry["twitter"] = tw
        # JSON-LD schema
        schemas = []
        for s in soup.find_all("script", attrs={"type": "application/ld+json"}):
            raw = s.string or s.get_text()
            try:
                parsed = json.loads(raw)
                schemas.append(parsed)
            except Exception as ex:
                schemas.append({"_parse_error": str(ex), "_raw": raw[:300]})
        entry["schemas"] = schemas
        # Headings
        h1s = [h.get_text(" ", strip=True) for h in soup.find_all("h1")]
        h2s = [h.get_text(" ", strip=True) for h in soup.find_all("h2")]
        h3s = [h.get_text(" ", strip=True) for h in soup.find_all("h3")]
        h4s = [h.get_text(" ", strip=True) for h in soup.find_all("h4")]
        heading_seq = [(h.name, h.get_text(" ", strip=True)[:80]) for h in soup.find_all(["h1","h2","h3","h4","h5","h6"])]
        entry["h1"] = h1s
        entry["h2"] = h2s
        entry["h3"] = h3s
        entry["h4"] = h4s
        entry["heading_seq"] = heading_seq
        # Visible body text word count (strip script/style/noscript/nav/footer for main check too)
        body_clone = BeautifulSoup(str(soup.body), "html.parser") if soup.body else None
        if body_clone:
            for tag in body_clone.find_all(["script", "style", "noscript", "svg"]):
                tag.decompose()
            full_text = body_clone.get_text(" ", strip=True)
            entry["word_count_total"] = len(re.findall(r"\b\w+\b", full_text))
            main_el = body_clone.find("main")
            if main_el:
                main_text = main_el.get_text(" ", strip=True)
                entry["word_count_main"] = len(re.findall(r"\b\w+\b", main_text))
                entry["main_text_sample"] = main_text[:400]
            else:
                entry["word_count_main"] = entry["word_count_total"]
                entry["main_text_sample"] = full_text[:400]
            # Check paragraph readability / sentences
            paras = [p.get_text(" ", strip=True) for p in (main_el or body_clone).find_all("p") if p.get_text(" ", strip=True)]
            entry["paragraph_count"] = len(paras)
            # Breadcrumbs
            entry["has_breadcrumb_nav"] = bool(soup.find(attrs={"aria-label": re.compile(r"breadcrumb", re.I)}))
            # Question headings (GEO signal)
            entry["question_headings"] = [h for h in h2s + h3s if "?" in h]
            # Dates visible / <time>
            entry["time_tags"] = [{"datetime": t.get("datetime"), "text": t.get_text(strip=True)} for t in soup.find_all("time")]
        # Images
        imgs = []
        for im in soup.find_all("img"):
            src = im.get("src", "")
            abs_src = urllib.parse.urljoin(url, src) if src else ""
            if abs_src and abs_src.startswith(BASE):
                image_urls_seen.add(abs_src)
            imgs.append({
                "src": src,
                "abs_src": abs_src,
                "alt": im.get("alt"),
                "alt_len": len(im.get("alt")) if im.get("alt") is not None else -1,
                "width": im.get("width"),
                "height": im.get("height"),
                "loading": im.get("loading"),
                "decoding": im.get("decoding"),
                "fetchpriority": im.get("fetchpriority"),
                "srcset": bool(im.get("srcset")),
                "sizes": im.get("sizes"),
            })
        entry["images"] = imgs
        entry["img_count"] = len(imgs)
        entry["img_missing_alt"] = sum(1 for i in imgs if i["alt"] is None or i["alt"].strip() == "")
        entry["img_missing_dims"] = sum(1 for i in imgs if not (i["width"] and i["height"]))
        # Links
        int_links = []
        for a in soup.find_all("a", href=True):
            href = a.get("href").strip()
            if href.startswith(("#", "mailto:", "tel:", "javascript:")):
                if href.startswith(("mailto:", "tel:")):
                    external_links[url].add(href)
                continue
            abs_h = urllib.parse.urljoin(url, href)
            parsed = urllib.parse.urlparse(abs_h)
            clean_h = urllib.parse.urlunparse((parsed.scheme, parsed.netloc, parsed.path, "", "", ""))
            if parsed.netloc == "salonivijay.in":
                anchor = a.get_text(" ", strip=True)
                int_links.append({"href": clean_h, "anchor": anchor[:80], "rel": a.get("rel")})
                internal_links_graph[url].add(clean_h)
                incoming_links[clean_h].append({"from": url, "anchor": anchor[:80]})
                if clean_h not in crawled and clean_h not in to_crawl and not any(clean_h.endswith(ext) for ext in (".jpg",".jpeg",".png",".webp",".svg",".pdf",".ico",".xml",".json",".js",".css",".woff2")):
                    to_crawl.append(clean_h)
            else:
                external_links[url].add(abs_h)
        entry["internal_links_out"] = len(set(l["href"] for l in int_links))
        entry["external_links_out"] = sorted(list(external_links[url]))
        # Scripts & CSS & preload
        entry["scripts"] = [{"src": s.get("src"), "defer": s.has_attr("defer"), "async": s.has_attr("async"), "type": s.get("type")} for s in soup.find_all("script") if s.get("src")]
        entry["stylesheets"] = [l.get("href") for l in soup.find_all("link", attrs={"rel": lambda v: v and "stylesheet" in v})]
        entry["preloads"] = [{"as": l.get("as"), "href": l.get("href"), "type": l.get("type"), "fetchpriority": l.get("fetchpriority")} for l in soup.find_all("link", attrs={"rel": lambda v: v and "preload" in v})]
        entry["icons"] = [{"rel": l.get("rel"), "href": l.get("href"), "sizes": l.get("sizes")} for l in soup.find_all("link", attrs={"rel": lambda v: v and any("icon" in x for x in (v if isinstance(v, list) else [v]))})]
        entry["manifest"] = [l.get("href") for l in soup.find_all("link", attrs={"rel": "manifest"})]
    crawled[url] = entry
    time.sleep(0.15)

# 4. Check image & OG image sizes / headers
extra_imgs = set()
for s in sitemap_urls:
    extra_imgs.update(s["images"])
for u, d in crawled.items():
    if "og" in d and d["og"].get("og:image"):
        extra_imgs.add(d["og"]["og:image"])
all_img_urls = sorted(image_urls_seen | extra_imgs)

image_info = {}
for iu in all_img_urls:
    try:
        r = session.head(iu, timeout=15, allow_redirects=True)
        if r.status_code != 200 or "Content-Length" not in r.headers:
            r = session.get(iu, timeout=15, stream=True)
            cl = r.headers.get("Content-Length")
            if not cl:
                body = r.raw.read(2_500_000)
                cl = str(len(body))
        else:
            cl = r.headers.get("Content-Length")
        image_info[iu] = {
            "status": r.status_code,
            "content_type": r.headers.get("Content-Type", ""),
            "bytes": int(cl) if cl and cl.isdigit() else None,
            "cache_control": r.headers.get("Cache-Control", ""),
        }
    except Exception as e:
        image_info[iu] = {"error": str(e)}

# 5. Summary checks
sm_set = set(s["loc"] for s in sitemap_urls)
for u, d in crawled.items():
    d["in_sitemap"] = u in sm_set
    inc = [x for x in incoming_links.get(u, []) if x["from"] != u]
    d["incoming_links_count"] = len(inc)
    d["incoming_from_pages"] = len(set(x["from"] for x in inc))

# Save full JSON
out = {
    "edge_tests": edge_results,
    "sitemap_urls": sitemap_urls,
    "pages": crawled,
    "images": image_info,
    "incoming_summary": {u: len(set(x["from"] for x in incoming_links.get(u, []) if x["from"] != u)) for u in crawled},
}
with open(f"{OUT_DIR}/crawl_data.json", "w", encoding="utf-8") as f:
    json.dump(out, f, indent=2, ensure_ascii=False)

# Print quick summary
print(f"Crawled {len(crawled)} URLs, checked {len(image_info)} images, {len(edge_results)} edge tests.")
for e in edge_results:
    print(f"EDGE {e['url']} -> {e.get('status')} final={e.get('final_url')} hops={len(e.get('hops',[]))} bytes={e.get('bytes')} cc={e.get('cache_control')}")
print("\n=== PAGES ===")
for u, d in crawled.items():
    if "error" in d:
        print(f"ERR {u}: {d['error']}")
    else:
        print(f"{d['status']} | sm={d['in_sitemap']} | in={d['incoming_from_pages']} | words={d.get('word_count_main')}/{d.get('word_count_total')} | title({d.get('title_len')})={d.get('title','')[:45]} | desc({d.get('meta_desc_len')}) | h1={len(d.get('h1',[]))} | imgs={d.get('img_count')} (noalt={d.get('img_missing_alt')}, nodim={d.get('img_missing_dims')}) | sch={len(d.get('schemas',[]))} | ttfb={d['ttfb_ms']}ms | {u}")
print("\n=== IMAGES > 200KB or non-200 ===")
for iu, info in sorted(image_info.items(), key=lambda kv: -(kv[1].get("bytes") or 0)):
    b = info.get("bytes")
    if info.get("status") != 200 or (b and b > 200000):
        print(f"{info.get('status')} | {round(b/1024,1) if b else '?'} KB | {info.get('content_type')} | {iu}")
