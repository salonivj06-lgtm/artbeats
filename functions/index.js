import { faqEntries, publishedFaq } from "../src/faq.mjs";

export async function onRequestGet({ env, next }) {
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
  headers.set("cache-control", "no-store");
  headers.delete("etag");
  headers.delete("last-modified");
  const homepage = new Response(response.body, { status: response.status, headers });
  if (!entries.length) return homepage;

  return new HTMLRewriter().on("[data-published-faq]", {
    element(element) {
      element.setInnerContent(faqEntries(entries), { html: true });
    },
  }).transform(homepage);
}
