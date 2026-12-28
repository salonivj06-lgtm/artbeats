const section = document.querySelector("[data-art-share]");
const open = section.querySelector("[data-share-artwork]");
const dialog = section.querySelector(".share-dialog");
const card = dialog.querySelector("[data-share-card]");
const share = dialog.querySelector("[data-share-page]");
const options = dialog.querySelector("[data-share-options]");
const copy = dialog.querySelector("[data-copy-share-link]");
const status = dialog.querySelector("[data-share-status]");
const payload = { title: card.querySelector("[data-share-title]").textContent, url: card.href };

open.hidden = false;
open.addEventListener("click", () => {
  options.hidden = true;
  status.textContent = "";
  dialog.showModal();
});

share.addEventListener("click", async () => {
  status.textContent = "";
  let cancelled = false;
  try {
    if (navigator.share && (navigator.canShare?.(payload) ?? true)) {
      share.disabled = true;
      status.textContent = "Opening share options…";
      await navigator.share(payload);
      return;
    }
  } catch (error) {
    cancelled = error.name === "AbortError";
  } finally {
    share.disabled = false;
    status.textContent = "";
  }
  if (!dialog.open) return;
  options.hidden = false;
  if (!cancelled) options.querySelector("a").focus();
});

copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(payload.url);
    status.textContent = "Painting link copied.";
  } catch {
    if (!dialog.open) return;
    card.focus();
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(card.querySelector("[data-share-url]"));
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = "The painting link is selected. Use your device’s Copy command.";
  }
});
