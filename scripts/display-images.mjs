import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { cartThumbnail, displaySource } from "../src/site-content.mjs";

export async function buildDisplayImages(works, root, dist) {
  await mkdir(new URL("art/display/", dist), { recursive: true });
  await mkdir(new URL("art/thumbnails/", dist), { recursive: true });
  for (const [index, item] of works.entries()) {
    let source = sharp(fileURLToPath(new URL("public" + item.image, root))).autoOrient();
    if (item.imageDimensions) {
      const [width, height] = item.imageDimensions;
      const corrected = await source.resize(width, height, { fit: "fill" }).png().toBuffer();
      item.image = displaySource(item);
      await sharp(corrected).webp({ quality: 82 }).toFile(fileURLToPath(new URL(item.image.slice(1), dist)));
      source = sharp(corrected);
    }
    const render = async (width, quality, backdrop = false) => {
      const image = source.clone().resize(width, Math.round(width * 1.6), { fit: "inside", withoutEnlargement: true });
      if (backdrop) image.blur(3);
      const { data, info } = await image.webp({ quality }).toBuffer({ resolveWithObject: true });
      const hash = createHash("sha256").update(data).digest("hex").slice(0, 12);
      const src = `/art/display/${item.id}-${width}-${hash}.webp`;
      await writeFile(new URL(src.slice(1), dist), data);
      return { src, width: info.width, height: info.height };
    };
    const [xs, small, large, backdrop] = await Promise.all([
      render(320, 78), render(640, 81), render(1280, 86), index === 0 ? render(96, 70, true) : null,
      source.clone().resize(160, 160, { fit: "cover" }).webp({ quality: 82 })
        .toFile(fileURLToPath(new URL(cartThumbnail(item).slice(1), dist))),
    ]);
    item.displayImage = { xs, small, large, backdrop };
  }

  // Responsive WebP variants for the artist portrait (avoids serving 284 KB 1080×1440 JPEG in small slots)
  const portraitSrc = sharp(fileURLToPath(new URL("public/assets/saloni-vijay-portrait.jpg", root))).autoOrient();
  await Promise.all([
    portraitSrc.clone().resize(400, 640, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 })
      .toFile(fileURLToPath(new URL("assets/saloni-vijay-portrait-400.webp", dist))),
    portraitSrc.clone().resize(800, 1280, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 })
      .toFile(fileURLToPath(new URL("assets/saloni-vijay-portrait-800.webp", dist))),
  ]);
}
