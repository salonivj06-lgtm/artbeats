import json
from playwright.sync_api import sync_playwright

OUT = "salonivijay.in-audit"
TARGETS = [
    ("home_desktop", "https://salonivijay.in/", {"width": 1440, "height": 900}, False),
    ("home_mobile", "https://salonivijay.in/", {"width": 390, "height": 844}, True),
    ("artwork_desktop", "https://salonivijay.in/artwork/beneath-a-gilded-veil/", {"width": 1440, "height": 900}, False),
    ("artwork_mobile", "https://salonivijay.in/artwork/beneath-a-gilded-veil/", {"width": 390, "height": 844}, True),
    ("commissions_mobile", "https://salonivijay.in/commissions/", {"width": 390, "height": 844}, True),
    ("blog_post_desktop", "https://salonivijay.in/blog/choosing-a-painting-for-your-space/", {"width": 1440, "height": 900}, False),
]

results = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    for name, url, vp, is_mobile in TARGETS:
        ctx = browser.new_context(
            viewport=vp,
            is_mobile=is_mobile,
            has_touch=is_mobile,
            device_scale_factor=2 if is_mobile else 1,
        )
        page = ctx.new_page()
        console_errors = []
        failed_requests = []
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("requestfailed", lambda req: failed_requests.append({"url": req.url, "failure": str(req.failure)}))

        page.add_init_script("""
          window.__cwv = { lcp: null, lcpEl: null, cls: 0, inpProxy: null, fcp: null };
          try {
            new PerformanceObserver((list) => {
              const entries = list.getEntries();
              const last = entries[entries.length - 1];
              if (last) {
                window.__cwv.lcp = Math.round(last.startTime);
                window.__cwv.lcpEl = last.element ? (last.element.tagName + (last.element.className ? '.' + String(last.element.className).trim().split(/\\s+/).join('.') : '') + (last.url ? ' [' + last.url.split('/').pop() + ']' : '')) : null;
              }
            }).observe({ type: 'largest-contentful-paint', buffered: true });
          } catch (e) {}
          try {
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                if (!entry.hadRecentInput) window.__cwv.cls += entry.value;
              }
            }).observe({ type: 'layout-shift', buffered: true });
          } catch (e) {}
          try {
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                if (entry.name === 'first-contentful-paint') window.__cwv.fcp = Math.round(entry.startTime);
              }
            }).observe({ type: 'paint', buffered: true });
          } catch (e) {}
        """)

        resp = page.goto(url, wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(1200)

        metrics = page.evaluate("""() => {
          const nav = performance.getEntriesByType('navigation')[0] || {};
          const res = performance.getEntriesByType('resource') || [];
          const byType = {};
          let totalTransfer = 0;
          let totalDecoded = 0;
          const biggest = [];
          for (const r of res) {
            const t = r.initiatorType || 'other';
            byType[t] = byType[t] || { count: 0, transfer: 0 };
            byType[t].count++;
            byType[t].transfer += r.transferSize || 0;
            totalTransfer += r.transferSize || 0;
            totalDecoded += r.decodedBodySize || 0;
            biggest.push({ name: r.name, type: t, transfer: r.transferSize || 0, decoded: r.decodedBodySize || 0, duration: Math.round(r.duration || 0) });
          }
          biggest.sort((a, b) => b.transfer - a.transfer);
          const overflowX = document.documentElement.scrollWidth > window.innerWidth + 1;
          const smallTargets = [];
          for (const el of document.querySelectorAll('a, button, input, select, summary')) {
            const rect = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            if (rect.width === 0 || rect.height === 0 || cs.visibility === 'hidden' || cs.display === 'none') continue;
            if (rect.height < 40 || rect.width < 40) {
              // ignore inline text links inside paragraphs
              if (el.tagName === 'A' && el.closest('p, li, dd, td')) continue;
              smallTargets.push({ tag: el.tagName, text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 40), w: Math.round(rect.width), h: Math.round(rect.height) });
            }
          }
          const h1 = document.querySelector('h1');
          const h1Style = h1 ? getComputedStyle(h1) : null;
          const bodyStyle = getComputedStyle(document.body);
          const renderedImgs = Array.from(document.querySelectorAll('img')).map(im => {
            const r = im.getBoundingClientRect();
            return {
              src: im.currentSrc || im.src,
              natW: im.naturalWidth,
              natH: im.naturalHeight,
              renW: Math.round(r.width),
              renH: Math.round(r.height),
              alt: im.alt ? im.alt.slice(0, 60) : '',
              loading: im.loading,
              complete: im.complete,
            };
          });
          return {
            cwv: window.__cwv,
            ttfb: Math.round(nav.responseStart - nav.requestStart) || 0,
            dcl: Math.round(nav.domContentLoadedEventEnd) || 0,
            load: Math.round(nav.loadEventEnd) || 0,
            htmlTransfer: nav.transferSize || 0,
            resourceCount: res.length,
            totalTransfer,
            totalDecoded,
            byType,
            topResources: biggest.slice(0, 8),
            overflowX,
            scrollW: document.documentElement.scrollWidth,
            innerW: window.innerWidth,
            smallTargets: smallTargets.slice(0, 15),
            h1Font: h1Style ? `${h1Style.fontFamily} ${h1Style.fontSize}` : null,
            bodyFont: `${bodyStyle.fontFamily} ${bodyStyle.fontSize}`,
            brokenImgs: renderedImgs.filter(i => !i.complete || i.natW === 0),
            oversizedImgs: renderedImgs.filter(i => i.renW > 0 && i.natW > i.renW * 2 && i.natW > 600),
            imgCount: renderedImgs.length,
          };
        }""")

        shot_path = f"{OUT}/screenshots/{name}.png"
        page.screenshot(path=shot_path, full_page=False)
        if name == "home_desktop":
            page.screenshot(path=f"{OUT}/screenshots/home_desktop_full.png", full_page=True)

        results.append({
            "name": name,
            "url": url,
            "status": resp.status if resp else None,
            "viewport": vp,
            "console_errors": console_errors,
            "failed_requests": failed_requests,
            "metrics": metrics,
            "screenshot": shot_path,
        })
        ctx.close()
    browser.close()

with open(f"{OUT}/cwv_visual.json", "w", encoding="utf-8") as f:
    json.dump(results, f, indent=2)

for r in results:
    m = r["metrics"]
    c = m["cwv"]
    print(f"=== {r['name']} ({r['status']}) ===")
    print(f"  TTFB={m['ttfb']}ms | FCP={c['fcp']}ms | LCP={c['lcp']}ms ({c['lcpEl']}) | CLS={round(c['cls'],4)} | DCL={m['dcl']}ms | Load={m['load']}ms")
    print(f"  Transfer={round((m['totalTransfer']+m['htmlTransfer'])/1024,1)} KB ({m['resourceCount']} reqs) | overflowX={m['overflowX']} ({m['scrollW']}/{m['innerW']}) | brokenImgs={len(m['brokenImgs'])} | oversizedImgs={len(m['oversizedImgs'])} | smallTargets={len(m['smallTargets'])} | consoleErr={len(r['console_errors'])} | failedReq={len(r['failed_requests'])}")
    if m["console_errors"] if "console_errors" in m else r["console_errors"]:
        print("  CONSOLE ERRORS:", r["console_errors"])
    if r["failed_requests"]:
        print("  FAILED REQS:", r["failed_requests"])
    if m["oversizedImgs"]:
        print("  OVERSIZED:", [(x["src"].split("/")[-1], f"{x['natW']}x{x['natH']} -> {x['renW']}x{x['renH']}") for x in m["oversizedImgs"][:5]])
    if m["smallTargets"]:
        print("  SMALL TARGETS:", m["smallTargets"][:8])
    print("  TOP RES:", [(x["name"].split("/")[-1].split("?")[0], f"{round(x['transfer']/1024,1)}KB", x["type"]) for x in m["topResources"][:5]])
