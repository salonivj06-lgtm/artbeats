const section = document.querySelector("[data-art-share]");
const open = section.querySelector("[data-share-artwork]");
const dialog = section.querySelector(".share-dialog");

open.hidden = false;
open.addEventListener("click", () => dialog.showModal());
