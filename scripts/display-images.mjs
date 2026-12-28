import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { displaySource } from "../src/site-content.mjs";

export async function buildDisplayImages(works, root, dist) {
  await mkdir(new URL("art/display/", dist), { recursive: true });
  for (const [index, item] of works.entries()) {
    let source = sharp(fileURLToPath(new URL("public" + item.image, root))).autoOrient();
    if (item.imageDimensions) {
      const [width, height] = item.imageDimensions;
      const corrected = await source.resize(width, height, { fit: "fill" }).png().toBuffer();
      item.image = displaySource(item);
      await sharp(corrected).webp({ quality: 93 }).toFile(fileURLToPath(new URL(item.image.slice(1), dist)));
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
    const [small, large, backdrop] = await Promise.all([
      render(640, 81), render(1280, 86), index === 0 ? render(96, 70, true) : null,
    ]);
    item.displayImage = { small, large, backdrop };
  }
}
