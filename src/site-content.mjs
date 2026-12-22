export const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function visibleCatalog(settings, artworks) {
  const previewArt = settings.previewArt && !artworks.some((item) => item.status !== "preview");
  return {
    settings: { ...settings, previewArt },
    works: artworks.filter((item) => previewArt || item.status !== "preview"),
  };
}
