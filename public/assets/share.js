const section = document.querySelector("[data-art-share]");
const open = section.querySelector("[data-share-artwork]");
const dialog = section.querySelector(".share-dialog");
const share = dialog.querySelector("[data-share-page]");
const caption = dialog.querySelector("[data-share-caption]");
const status = dialog.querySelector("[data-share-status]");

open.hidden = false;
open.addEventListener("click", () => {
  caption.hidden = true;
  status.textContent = "";
  dialog.showModal();
});

async function copyCaption() {
  try {
    await navigator.clipboard.writeText(caption.value);
    return true;
  } catch {
    if (!dialog.open) return false;
    caption.hidden = false;
    caption.focus();
    caption.select();
    try {
      if (document.execCommand("copy")) {
        caption.hidden = true;
        share.focus();
        return true;
      }
    } catch {}
    return false;
  }
}

share.addEventListener("click", async () => {
  caption.hidden = true;
  status.textContent = "";
  const copied = await copyCaption();
  status.textContent = copied
    ? "Caption copied. Attach the downloaded painting in WhatsApp and paste the caption before sending."
    : "Copy the selected caption, then paste it under the downloaded painting in WhatsApp.";
});
