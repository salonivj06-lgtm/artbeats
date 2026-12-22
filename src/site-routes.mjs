import { artworkPage, blog, blogPost, cart, commission, contact, home, prints, privacy, studio, wallPreview, workshops } from "./pages.mjs";

const common = {
  "/": ({ settings, works, posts }) => home(settings, works, posts),
  "/prints/": ({ works }) => prints(works),
  "/view-on-your-wall/": ({ works }) => wallPreview(works),
  "/commissions/": ({ works, settings }) => commission(works, settings),
  "/workshops/": ({ events, settings }) => workshops(events, settings),
  "/contact/": ({ works, settings }) => contact(works, settings),
  "/blog/": ({ posts, works }) => blog(posts, works),
  "/cart/": () => cart(),
  "/privacy/": ({ settings }) => privacy(settings),
  "/studio/": () => studio(),
};

export function publicPage(route, content) {
  if (Object.hasOwn(common, route)) return common[route](content);
  const id = route.split("/")[2];
  if (route.startsWith("/artwork/")) {
    const item = content.works.find((work) => work.id === id);
    if (item) return artworkPage(content.settings, item, content.works);
  }
  if (route.startsWith("/blog/")) {
    const post = content.posts.find((entry) => entry.id === id);
    if (post) return blogPost(post, content.works);
  }
  return null;
}

export function publicPages(content) {
  return [
    ...Object.keys(common),
    ...content.works.map((item) => "/artwork/" + item.id + "/"),
    ...content.posts.map((post) => "/blog/" + post.id + "/"),
  ].map((route) => [route, publicPage(route, content)]);
}

export function sitemap(pages, settings) {
  const urls = pages.filter(([, page]) => !page.noIndex).map(([route, page]) =>
    "  <url><loc>" + new URL(route, settings.domain) + "</loc>" +
    (page.lastmod ? "<lastmod>" + page.lastmod + "</lastmod>" : "") + "</url>"
  ).join("\n");
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "\n</urlset>\n";
}
