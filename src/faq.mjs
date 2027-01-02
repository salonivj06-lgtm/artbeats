const studioQuestions = [
  ["How do I buy an original painting?", "Open an available work under Gallery → Original Paintings. Use the WhatsApp checkout link on its artwork page to confirm availability, delivery, and payment with Saloni."],
  ["Can I order a print of an original painting?", "The Prints section lists paintings offered as prints, with sizes and prices below each image. Choose a size to send the studio your order on WhatsApp. A print can still be available after the original has sold."],
  ["Can I commission a painting from a photograph?", "Yes. Use the Commissions form to share your idea and reference links. For a portrait, start with clear, well-lit photos so Saloni can see the features and expressions you want captured."],
  ["What does a custom painting cost, and how long does it take?", "The quote and timeline depend on the size, subject, detail, and current studio schedule. Share your preferred dimensions and any deadline in the Commissions form so Saloni can confirm a quote and timing before work starts."],
  ["Can I request a particular size or colour palette?", "Yes. Include your wall dimensions or preferred canvas size and any colours you have in mind. You can also share photos of the room or examples of work you like."],
  ["Can I inquire from outside India?", "Yes. The studio welcomes inquiries from across India and abroad. Share your city, country and postal code so Saloni can confirm whether delivery is available and what it would cost before you pay."],
  ["How can I join an art workshop?", "Check the Workshops page for upcoming painting sessions. You can inquire through that page about future dates, what to bring, and whether a session suits your experience level."],
];

const escapeText = (value) => value.replace(/[&<>]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char]);

export function faqEntries(entries = studioQuestions) {
  return entries.map(([question, answer]) => `<details class="faq-entry" itemprop="mainEntity" itemscope itemtype="https://schema.org/Question">
    <summary itemprop="name">${escapeText(question)}</summary>
    <div itemprop="acceptedAnswer" itemscope itemtype="https://schema.org/Answer"><p itemprop="text">${escapeText(answer)}</p></div>
  </details>`).join("");
}

export async function publishedFaq(database) {
  if (!database) return [];
  const { results } = await database.prepare(`
    SELECT json_extract(details, '$.publicQuestion') AS question, json_extract(details, '$.publicAnswer') AS answer
    FROM inquiries
    WHERE json_extract(details, '$.faq') = 1 AND json_type(details, '$.publicAnswer') = 'text'
    ORDER BY created_at DESC, id DESC
  `).bind().all();
  return results.map(({ question, answer }) => [question, answer]);
}

export const HOMEPAGE_CACHE_CONTROL = "public, max-age=60, s-maxage=300, stale-while-revalidate=600";

export function homepageCacheKey(request) {
  return new Request(new URL("/", request.url).href, { method: "GET" });
}

export function getEdgeCache() {
  return typeof caches !== "undefined" && caches.default ? caches.default : null;
}

export async function purgeHomepageCache(request, waitUntil) {
  const cache = getEdgeCache();
  if (!cache) return false;
  const deletion = cache.delete(homepageCacheKey(request)).catch((error) => {
    console.error("Could not purge homepage cache", error);
    return false;
  });
  if (typeof waitUntil === "function") {
    waitUntil(deletion);
    return true;
  }
  return deletion;
}
