import {
  HOMEPAGE_CACHE_CONTROL,
  faqEntries,
  getEdgeCache,
  homepageCacheKey,
  publishedFaq,
} from "../src/faq.mjs";

export async function onRequestGet({ request, env, next, waitUntil }) {
  const cache = getEdgeCache();
  const cacheKey = cache ? homepageCacheKey(request) : null;

  if (cache && cacheKey) {
    try {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const hitHeaders = new Headers(cached.headers);
        hitHeaders.set("x-edge-cache", "HIT");
        return new Response(cached.body, { status: cached.status, headers: hitHeaders });
      }
    } catch (error) {
      console.error("Could not read homepage cache", error);
    }
  }

  const response = await next();
  if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) return response;

  let entries;
  try {
    entries = await publishedFaq(env.STUDIO_DB);
  } catch (error) {
    console.error("Could not load published FAQ entries", error);
    return response;
  }

  const headers = new Headers(response.headers);
  headers.set("cache-control", HOMEPAGE_CACHE_CONTROL);
  headers.set("x-edge-cache", "MISS");
  headers.delete("etag");
  headers.delete("last-modified");
  headers.delete("set-cookie");

  const base = new Response(response.body, { status: response.status, headers });
  const rendered = entries.length
    ? new HTMLRewriter().on("[data-published-faq]", {
        element(element) {
          element.setInnerContent(faqEntries(entries), { html: true });
        },
      }).transform(base)
    : base;

  const html = await rendered.text();
  const homepage = new Response(html, { status: response.status, headers });

  if (cache && cacheKey) {
    const store = cache.put(cacheKey, homepage.clone()).catch((error) => {
      console.error("Could not store homepage cache", error);
    });
    if (typeof waitUntil === "function") waitUntil(store);
    else await store;
  }

  return homepage;
}
