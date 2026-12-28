import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { sharePreviewPath, sharePreviewSize } from "../src/share-preview.mjs";

const width = 1200;
const height = 900;
const escape = (text) => String(text).replace(/[&<>]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char]);

export async function buildShareCards(works, settings, dist) {
  await mkdir(new URL("share/previews/cached/", dist), { recursive: true });
  for (const item of works) {
    const source = sharp(fileURLToPath(new URL(item.image.slice(1), dist))).autoOrient();
    const preview = await source.clone().resize(sharePreviewSize, sharePreviewSize, { fit: "contain", background: "#f1e8db" })
      .jpeg({ quality: 76, progressive: false }).toBuffer();
    const version = createHash("sha256").update(preview).digest("hex").slice(0, 12);
    item.sharePreview = `/share/previews/cached/${item.id}-${version}.jpg`;
    await Promise.all([
      writeFile(new URL(item.sharePreview.slice(1), dist), preview),
      writeFile(new URL(sharePreviewPath(item).slice(1), dist), preview),
    ]);
    const artwork = await source
      .resize(1108, 604, { fit: "inside" }).jpeg({ quality: 93 }).toBuffer({ resolveWithObject: true });
    const title = escape(item.title);
    const artist = escape(item.artist || settings.artist);
    const link = escape(new URL(`/artwork/${item.id}/`, settings.domain).href.replace(/^https:\/\//, ""));
    const titleSize = Math.min(54, Math.floor(1740 / Array.from(item.title).length));
    const linkSize = Math.min(25, Math.floor(1700 / link.length));
    const background = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 1200 900">
      <rect width="1200" height="900" fill="#f7efe4"/>
      <rect x="18" y="18" width="1164" height="864" fill="none" stroke="#b89168" stroke-width="2"/>
      <rect x="38" y="38" width="1124" height="622" fill="#eae0d2"/>
      <path d="M550 685h100" stroke="#ad7950" stroke-width="2"/>
      <text x="600" y="742" fill="#251d18" text-anchor="middle" font-family="Georgia, serif" font-size="${titleSize}">${title}</text>
      <text x="600" y="782" fill="#513c2f" text-anchor="middle" font-family="sans-serif" font-size="26">Painting by ${artist}</text>
      <text x="600" y="852" fill="#61412e" text-anchor="middle" font-family="sans-serif" font-size="${linkSize}">${link}</text>
    </svg>`);
    await sharp(background).composite([{
      input: artwork.data,
      left: Math.round((width - artwork.info.width) / 2),
      top: Math.round(349 - artwork.info.height / 2),
    }]).jpeg({ quality: 90, mozjpeg: true }).toFile(fileURLToPath(new URL(`share/${item.id}.jpg`, dist)));
  }
}
