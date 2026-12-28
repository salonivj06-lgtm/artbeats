const section = document.querySelector("[data-art-share]");
const open = section.querySelector("[data-share-artwork]");
const dialog = section.querySelector("dialog");
const image = dialog.querySelector("[data-share-card]");
const canvas = dialog.querySelector("[data-share-preview]");
const context = canvas.getContext("2d");
const caption = dialog.querySelector("[data-share-caption]");
const share = dialog.querySelector("[data-share-image]");
const save = dialog.querySelector("[data-save-share]");
const linkField = dialog.querySelector("[data-share-link]");
const link = linkField.querySelector("input");
const status = dialog.querySelector("[data-share-status]");

function drawCaption() {
  if (!context || !image.complete || !image.naturalWidth) return;
  const text = caption.value.trim();
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  context.fillStyle = "#513c2f";
  context.textAlign = "center";
  let fontSize = 29;
  context.font = `italic ${fontSize}px Georgia, serif`;
  while (context.measureText(text).width > 1060 && fontSize > 18) {
    fontSize--;
    context.font = `italic ${fontSize}px Georgia, serif`;
  }
  context.fillText(text, 600, 819, 1060);
  canvas.hidden = !text;
  image.hidden = Boolean(text);
}

function cardFile() {
  drawCaption();
  const encoded = canvas.toDataURL("image/jpeg", 0.93).split(",")[1];
  const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
  return new File([bytes], `${section.dataset.cardFile}-art-beats.jpg`, { type: "image/jpeg" });
}

function canShareImage() {
  const sample = new File(["image"], "painting.jpg", { type: "image/jpeg" });
  return Boolean(navigator.canShare?.({ files: [sample] }) && navigator.share);
}

open.hidden = false;
caption.disabled = !context;
open.addEventListener("click", () => {
  dialog.showModal();
  share.hidden = !context || !image.naturalWidth || !canShareImage();
  drawCaption();
});
image.addEventListener("load", () => {
  share.hidden = !context || !canShareImage();
  drawCaption();
});
caption.addEventListener("input", drawCaption);
share.addEventListener("click", async () => {
  status.textContent = "";
  try {
    const files = [cardFile()];
    const text = [section.dataset.shareText, caption.value.trim()].filter(Boolean).join("\n");
    const payload = { files, title: section.dataset.shareTitle, text, url: link.value };
    await navigator.share(navigator.canShare(payload) ? payload : { files });
  } catch (error) {
    if (error.name !== "AbortError") status.textContent = "Save the image and attach it in the app where you want to share.";
  }
});

save.addEventListener("click", (event) => {
  status.textContent = "";
  if (!caption.value.trim()) return;
  if (!context || !image.naturalWidth) {
    event.preventDefault();
    status.textContent = "The preview is still loading. Try saving again in a moment.";
    return;
  }
  const url = URL.createObjectURL(cardFile());
  const download = document.createElement("a");
  download.href = url;
  download.download = save.download;
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  event.preventDefault();
});

dialog.querySelector("[data-copy-artwork]").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(link.value);
    status.textContent = "Painting link copied.";
  } catch {
    linkField.hidden = false;
    link.focus();
    link.select();
    status.textContent = "Select and copy the painting link.";
  }
});
