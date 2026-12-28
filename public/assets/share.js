const section = document.querySelector("[data-art-share]");
const open = section.querySelector("[data-share-artwork]");
const dialog = section.querySelector(".share-dialog");
const card = dialog.querySelector("[data-share-card]");
const share = dialog.querySelector("[data-share-page]");
const status = dialog.querySelector("[data-share-status]");
const payload = { title: card.querySelector("[data-share-title]").textContent, url: card.href };

open.hidden = false;
open.addEventListener("click", () => {
  status.textContent = "";
  dialog.showModal();
});

async function copyLink() {
  try {
    await navigator.clipboard.writeText(payload.url);
  } catch {
    card.focus();
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(card.querySelector("[data-share-url]"));
    selection.removeAllRanges();
    selection.addRange(range);
    try {
      if (document.execCommand("copy")) {
        selection.removeAllRanges();
        share.focus();
        status.textContent = "Painting link copied.";
        return;
      }
    } catch {}
    status.textContent = "The painting link is selected. Use your device’s Copy command.";
    return;
  }
  status.textContent = "Painting link copied.";
}

share.addEventListener("click", async () => {
  status.textContent = "";
  if (navigator.share && (navigator.canShare?.(payload) ?? true)) {
    try {
      await navigator.share(payload);
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  await copyLink();
});
