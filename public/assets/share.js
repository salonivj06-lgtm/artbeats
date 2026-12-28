const section = document.querySelector("[data-art-share]");
const open = section.querySelector("[data-share-artwork]");
const dialog = section.querySelector("dialog");
const image = dialog.querySelector("[data-share-card]");
const canvas = dialog.querySelector("[data-share-preview]");
const context = canvas.getContext("2d");
const caption = dialog.querySelector("[data-share-caption]");
const share = dialog.querySelector("[data-share-page]");
const whatsapp = dialog.querySelector("[data-share-whatsapp]");
const save = dialog.querySelector("[data-save-share]");
const link = dialog.querySelector("[data-share-link]");
const status = dialog.querySelector("[data-share-status]");
let sharePhoto;
let loadingPhoto;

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

function updateWhatsApp() {
  const text = [section.dataset.shareTitle, caption.value.trim(), link.value].filter(Boolean).join("\n");
  whatsapp.href = "https://wa.me/?text=" + encodeURIComponent(text);
}

function prepareSharePhoto() {
  if (!navigator.canShare || sharePhoto || loadingPhoto) return;
  loadingPhoto = fetch(section.dataset.linkPreview)
    .then((response) => {
      if (!response.ok || !response.headers.get("content-type")?.startsWith("image/jpeg")) return null;
      return response.blob();
    })
    .then((blob) => {
      if (blob) sharePhoto = new File([blob], `${section.dataset.cardFile}.jpg`, { type: "image/jpeg" });
    })
    .catch(() => {})
    .finally(() => { loadingPhoto = undefined; });
}

open.hidden = false;
const nativeShare = Boolean(navigator.share && (navigator.canShare?.({ url: link.value }) ?? true));
share.hidden = !nativeShare;
if (nativeShare) whatsapp.classList.replace("primary", "outline");
open.addEventListener("click", () => {
  status.textContent = "";
  dialog.showModal();
  updateWhatsApp();
  drawCaption();
  if (nativeShare) prepareSharePhoto();
});
image.addEventListener("load", drawCaption);
caption.addEventListener("input", () => {
  updateWhatsApp();
  drawCaption();
});
share.addEventListener("click", async () => {
  status.textContent = "";
  try {
    const title = section.dataset.shareTitle;
    const description = [section.dataset.shareText, caption.value.trim()].filter(Boolean).join("\n");
    const photoAndLink = sharePhoto && { title, files: [sharePhoto], text: `${description}\n${link.value}` };
    const payload = photoAndLink && navigator.canShare(photoAndLink)
      ? photoAndLink : { title, text: description, url: link.value };
    await navigator.share(payload);
  } catch (error) {
    if (error.name !== "AbortError") status.textContent = "Use Share on WhatsApp or Copy link to send the painting.";
  }
});

save.addEventListener("click", (event) => {
  status.textContent = "";
  if (!context || !caption.value.trim()) return;
  if (!image.naturalWidth) {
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

dialog.querySelector("[data-copy-artwork]").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  status.textContent = "";
  try {
    await navigator.clipboard.writeText(link.value);
    status.textContent = "Painting link copied.";
  } catch {
    link.focus();
    link.select();
    try {
      if (document.execCommand("copy")) {
        button.focus();
        status.textContent = "Painting link copied.";
        return;
      }
    } catch {}
    status.textContent = "The painting link is selected. Use your device’s Copy command.";
  }
});
