document.documentElement.classList.add("js");

const header = document.querySelector(".site-header");
function syncHeaderShape() {
  header.classList.toggle("is-scrolled", window.scrollY > 0);
}
syncHeaderShape();
window.addEventListener("scroll", syncHeaderShape, { passive: true });
window.addEventListener("pageshow", syncHeaderShape);

const menu = document.querySelector(".menu-toggle");
const nav = document.querySelector("#main-nav");
const galleryMenu = nav.querySelector(".gallery-menu");
const gallerySummary = galleryMenu.querySelector("summary");

function closeNavigation() {
  galleryMenu.open = false;
  nav.classList.remove("is-open");
  menu.setAttribute("aria-expanded", "false");
}

menu?.addEventListener("click", () => {
  if (menu.getAttribute("aria-expanded") === "true") {
    closeNavigation();
  } else {
    nav.classList.add("is-open");
    menu.setAttribute("aria-expanded", "true");
  }
});
nav?.addEventListener("click", (event) => {
  if (event.target.closest("a")) closeNavigation();
});
document.addEventListener("click", (event) => {
  if (galleryMenu.open && !galleryMenu.contains(event.target)) galleryMenu.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (galleryMenu.open) {
    galleryMenu.open = false;
    gallerySummary.focus();
  } else if (menu.getAttribute("aria-expanded") === "true") {
    closeNavigation();
    menu.focus();
  }
});

for (const img of document.querySelectorAll(".hero-art img")) {
  const slide = img.closest(".hero-slide");
  const setOrientation = () => {
    if (img.naturalWidth > img.naturalHeight) slide.dataset.orientation = "landscape";
  };
  if (img.complete) setOrientation();
  else img.addEventListener("load", setOrientation, { once: true });
}

const carousel = document.querySelector("[data-carousel]");
if (carousel) {
  const slides = [...carousel.querySelectorAll(".hero-slide")];
  const stage = carousel.querySelector("[data-carousel-stage]");
  const counter = carousel.querySelector("[data-carousel-counter]");
  const status = carousel.querySelector("[data-carousel-status]");
  const playback = carousel.querySelector("[data-carousel-playback]");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0;
  let touchStart;
  let timer;
  let playing = !reducedMotion.matches;
  let inView = false;
  let mouseOverStage = false;

  function showPainting(index, announce = true) {
    const wrap = (number) => (number + slides.length) % slides.length;
    const next = wrap(index);
    const previousSlide = slides[current];
    if (previousSlide.contains(document.activeElement)) {
      carousel.querySelector('[data-carousel-step="1"]').focus({ preventScroll: true });
    }
    current = next;
    slides.forEach((slide, i) => {
      const active = i === current;
      if (active) slide.dataset.position = "active";
      else if (i === wrap(current + 1)) slide.dataset.position = "next";
      else if (i === wrap(current - 1)) slide.dataset.position = "previous";
      else slide.dataset.position = i === wrap(current + 2) ? "far-next" : "far-previous";
      slide.querySelector("figcaption").inert = !active;
      slide.querySelector("img").setAttribute("aria-hidden", String(!active));
    });
    counter.textContent = `${current + 1} / ${slides.length}`;
    if (announce) status.textContent = `${slides[current].querySelector("h2").textContent}, painting ${current + 1} of ${slides.length}.`;
    scheduleNextPainting();
  }

  function scheduleNextPainting() {
    clearTimeout(timer);
    if (playing && inView && !mouseOverStage && !document.hidden) {
      timer = setTimeout(() => showPainting(current + 1, false), 3200);
    }
  }

  function setPlayback(enabled) {
    playing = enabled;
    playback.textContent = playing ? "Pause" : "Play";
    playback.setAttribute("aria-label", playing ? "Pause slideshow" : "Play slideshow");
    scheduleNextPainting();
  }

  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    scheduleNextPainting();
  }, { threshold: .25 }).observe(stage);
  document.addEventListener("visibilitychange", scheduleNextPainting);
  reducedMotion.addEventListener("change", (event) => setPlayback(!event.matches));
  setPlayback(playing);

  playback.addEventListener("click", () => setPlayback(!playing));
  carousel.addEventListener("focusin", (event) => {
    if (event.target !== playback && event.target.matches(":focus-visible")) setPlayback(false);
  });
  stage.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    mouseOverStage = true;
    scheduleNextPainting();
  });
  stage.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse") return;
    mouseOverStage = false;
    scheduleNextPainting();
  });
  carousel.addEventListener("click", (event) => {
    const button = event.target.closest("[data-carousel-step], [data-carousel-select]");
    if (button) showPainting(button.hasAttribute("data-carousel-step") ? current + Number(button.dataset.carouselStep) : Number(button.dataset.carouselSelect));
  });
  carousel.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      showPainting(current + (event.key === "ArrowLeft" ? -1 : 1));
    }
  });
  stage.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") touchStart = { x: event.clientX, y: event.clientY };
  });
  stage.addEventListener("pointercancel", () => { touchStart = undefined; });
  stage.addEventListener("pointerup", (event) => {
    if (!touchStart || event.pointerType !== "touch") return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = undefined;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) showPainting(current + (dx < 0 ? 1 : -1));
  });
}

const tiltEffects = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
for (const item of document.querySelectorAll("[data-tilt]")) {
  let bounds;
  let frame;
  item.addEventListener("pointerenter", (event) => {
    if (!tiltEffects.matches || event.pointerType === "touch") return;
    bounds = item.getBoundingClientRect();
    item.classList.add("is-moving");
  });
  item.addEventListener("pointermove", (event) => {
    if (!bounds || !tiltEffects.matches || event.pointerType === "touch") return;
    const x = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
    const y = Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height));
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      item.style.setProperty("--tilt-x", (-(y - .5) * 11).toFixed(2) + "deg");
      item.style.setProperty("--tilt-y", ((x - .5) * 11).toFixed(2) + "deg");
      item.style.setProperty("--light-x", (x * 100).toFixed(1) + "%");
      item.style.setProperty("--light-y", (y * 100).toFixed(1) + "%");
    });
  });
  function resetTilt() {
    cancelAnimationFrame(frame);
    bounds = null;
    item.classList.remove("is-moving");
    item.style.removeProperty("--tilt-x");
    item.style.removeProperty("--tilt-y");
  }
  item.addEventListener("pointerleave", resetTilt);
  item.addEventListener("pointercancel", resetTilt);
}

if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const reveal = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      if (!entry.target.matches(":focus-within")) entry.target.classList.add("is-revealed");
      observer.unobserve(entry.target);
    }
  }, { threshold: .12 });
  document.querySelectorAll("[data-reveal]").forEach((item) => reveal.observe(item));
}

for (const catalog of document.querySelectorAll("[data-catalog]")) {
  const filters = catalog.querySelectorAll("[data-filter]");
  const cards = [...catalog.querySelectorAll("[data-art-card]")];
  const status = catalog.querySelector("[data-catalog-status]");
  for (const button of filters) {
    button.addEventListener("click", () => {
      const category = button.dataset.filter;
      for (const filter of filters) filter.setAttribute("aria-pressed", String(filter === button));
      for (const card of cards) card.hidden = Boolean(category) && card.dataset.category !== category;
      const count = cards.filter((card) => !card.hidden).length;
      status.textContent = count + (count === 1 ? " result shown." : " results shown.");
    });
  }
}

const artDialog = document.querySelector(".art-dialog");
document.querySelector("[data-zoom]")?.addEventListener("click", () => artDialog.showModal());
artDialog?.addEventListener("click", (event) => {
  if (event.target === artDialog) artDialog.close();
});

const artShare = document.querySelector("[data-art-share]");
if (artShare) {
  const share = artShare.querySelector("[data-share-artwork]");
  const copy = artShare.querySelector("[data-copy-artwork]");
  const linkField = artShare.querySelector("[data-share-link]");
  const link = linkField.querySelector("input");
  const status = artShare.querySelector("[data-share-status]");
  const shareData = {
    title: artShare.dataset.shareTitle,
    text: artShare.dataset.shareText,
    url: link.value,
  };

  async function copyArtworkLink() {
    status.textContent = "";
    try {
      await navigator.clipboard.writeText(link.value);
      linkField.hidden = true;
      status.textContent = "Painting link copied.";
    } catch {
      linkField.hidden = false;
      link.focus();
      link.select();
      status.textContent = "Select and copy the painting link.";
    }
  }

  share.hidden = false;
  copy.hidden = false;
  copy.addEventListener("click", copyArtworkLink);
  share.addEventListener("click", async () => {
    status.textContent = "";
    if (typeof navigator.share === "function") {
      try {
        await navigator.share(shareData);
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    await copyArtworkLink();
  });
}

const referenceField = document.querySelector("[name=galleryReference]");
const referenceButtons = document.querySelectorAll("[data-reference]");
const commissionChat = document.querySelector("[data-commission-chat] a");
const commissionDraft = commissionChat && new URL(commissionChat.href).searchParams.get("text");
function syncReferenceButtons() {
  for (const button of referenceButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.reference === referenceField.value));
  }
  if (commissionChat) {
    const url = new URL(commissionChat.href);
    const reference = referenceField.value.trim();
    url.searchParams.set("text", reference ? commissionDraft + "\nGallery reference: " + reference : commissionDraft);
    commissionChat.href = url.href;
  }
}
referenceField?.addEventListener("input", syncReferenceButtons);
for (const button of referenceButtons) {
  button.addEventListener("click", () => {
    referenceField.value = referenceField.value === button.dataset.reference ? "" : button.dataset.reference;
    syncReferenceButtons();
  });
}

function showStatus(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("error", isError);
}

async function api(url, options) {
  const response = await fetch(url, options);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    const error = new Error(result?.error || "The site couldn’t connect. Please try again.");
    error.status = response.status;
    throw error;
  }
  return result;
}

function setInquiryTopic(form) {
  if (form.dataset.inquiry !== "general") return;
  const params = new URLSearchParams(location.search);
  const artwork = params.get("artwork");
  const workshop = params.get("workshop");
  if (artwork || workshop) {
    form.elements.kind.value = artwork ? "purchase" : "workshop";
    form.elements.subject.value = (artwork || workshop).slice(0, 180);
    const chat = document.querySelector("[data-contact-chat] a");
    if (chat) {
      const url = new URL(chat.href);
      const subject = form.elements.subject.value;
      url.searchParams.set("text", "Hello Saloni, I have a question about " + subject + (artwork ? " from your gallery." : ".") + "\n\nMy question: ");
      chat.href = url.href;
    }
  }
}

for (const form of document.querySelectorAll("[data-inquiry]")) {
  setInquiryTopic(form);
  const status = form.querySelector("[data-status]");
  const button = form.querySelector("[type=submit]");
  let previousPayload;
  let requestId;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    const input = Object.fromEntries(new FormData(form));
    input.kind = input.kind || form.dataset.inquiry;
    const payload = JSON.stringify(input);
    if (previousPayload !== payload) {
      previousPayload = payload;
      requestId = crypto.randomUUID();
    }
    button.disabled = true;
    showStatus(status, "Sending…");
    try {
      await api("/api/inquiries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...input, requestId }),
      });
      form.reset();
      setInquiryTopic(form);
      if (referenceField) syncReferenceButtons();
      previousPayload = null;
      showStatus(status, "Your message reached the studio. Saloni can reply to the email you shared.");
    } catch (error) {
      showStatus(status, error.message, true);
    } finally {
      button.disabled = false;
    }
  });
}

const login = document.querySelector("[data-studio-login]");
if (login) {
  const inbox = document.querySelector("[data-inbox]");
  const loginStatus = login.querySelector("[role=status]");
  const inboxStatus = inbox.querySelector("[role=status]");
  const list = inbox.querySelector("[data-messages]");
  const more = inbox.querySelector("[data-more]");
  const refresh = inbox.querySelector("[data-refresh]");
  let token = "";
  let next = null;
  let activeLoad;
  const labels = {
    general: "General inquiry", purchase: "Painting purchase", commission: "Commission", workshop: "Workshop",
  };
  const detailLabels = {
    commissionType: "Style", size: "Size", budget: "Budget", date: "Target date", galleryReference: "Gallery reference", references: "Reference links",
  };
  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const headers = () => ({ authorization: "Bearer " + token, "content-type": "application/json" });

  function signOut(message = "") {
    activeLoad?.abort();
    activeLoad = null;
    token = "";
    next = null;
    inbox.hidden = true;
    list.replaceChildren();
    login.hidden = false;
    login.reset();
    showStatus(loginStatus, message, Boolean(message));
    login.elements.token.focus();
  }

  function faqEditor(row) {
    const form = element("form", "", "faq-editor");
    const question = document.createElement("textarea");
    question.name = "question";
    question.rows = 2;
    question.maxLength = 500;
    question.required = true;
    question.value = row.details.publicQuestion ?? row.message;
    const answer = document.createElement("textarea");
    answer.name = "answer";
    answer.rows = 4;
    answer.maxLength = 2000;
    answer.required = true;
    answer.value = row.details.publicAnswer ?? "";
    const questionLabel = element("label", "Public question");
    const answerLabel = element("label", "Public answer");
    questionLabel.append(question);
    answerLabel.append(answer);

    const actions = element("div", "", "actions");
    const publish = element("button", row.details.publicAnswer ? "Update FAQ answer" : "Publish FAQ answer", "button primary");
    publish.type = "submit";
    publish.value = "publish";
    const unpublish = element("button", "Unpublish", "button outline");
    unpublish.type = "submit";
    unpublish.value = "unpublish";
    unpublish.formNoValidate = true;
    unpublish.hidden = !row.details.publicAnswer;
    actions.append(publish, unpublish);
    const status = element("p", row.details.publicAnswer ? "Published in the homepage FAQ." : "", "form-status");
    status.setAttribute("role", "status");
    form.append(questionLabel, answerLabel, element("p", "Remove names, contact details, and any private information before publishing.", "form-note"), actions, status);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const faqAction = event.submitter?.value ?? "publish";
      publish.disabled = unpublish.disabled = true;
      try {
        await api("/api/studio/inquiries", {
          method: "PATCH", headers: headers(),
          body: JSON.stringify({ id: row.id, faqAction, question: question.value, answer: answer.value }),
        });
        const published = faqAction === "publish";
        publish.textContent = published ? "Update FAQ answer" : "Publish FAQ answer";
        unpublish.hidden = !published;
        showStatus(status, published ? "Published in the homepage FAQ." : "Removed from the homepage FAQ.");
      } catch (error) {
        if (error.status === 401) signOut("Enter your studio access key again.");
        else showStatus(status, error.message, true);
      } finally {
        publish.disabled = unpublish.disabled = false;
      }
    });
    return form;
  }

  function renderMessage(row) {
    const card = element("article", "", "message");
    card.classList.toggle("is-unread", !row.read_at);
    const time = new Date(row.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
    const isFaq = row.details?.faq === true;
    card.append(
      element("p", (isFaq ? "FAQ question" : labels[row.kind]) + " · " + time, "message-meta"),
      element("h2", row.subject || labels[row.kind]),
      element("p", row.name + " · " + row.email, "message-meta"),
      element("p", row.message, "message-body"),
    );
    const entries = Object.entries(row.details || {});
    if (!isFaq && entries.length) {
      const details = document.createElement("ul");
      for (const [key, value] of entries) details.append(element("li", (detailLabels[key] || key) + ": " + value));
      card.append(details);
    }
    const actions = element("div", "", "actions");
    const reply = element("a", "Reply by email", "button outline");
    reply.href = "mailto:" + encodeURIComponent(row.email).replace("%40", "@") + "?subject=" + encodeURIComponent("Re: " + (row.subject || labels[row.kind]));
    actions.append(reply);
    if (!row.read_at) {
      const mark = element("button", "Mark as read", "button outline");
      actions.append(mark);
      mark.addEventListener("click", async () => {
        mark.disabled = true;
        try {
          await api("/api/studio/inquiries", {
            method: "PATCH", headers: headers(), body: JSON.stringify({ id: row.id }),
          });
          card.classList.remove("is-unread");
          mark.remove();
          showStatus(inboxStatus, "Message marked as read.");
        } catch (error) {
          if (error.status === 401) signOut("Enter your studio access key again.");
          else showStatus(inboxStatus, error.message, true);
          mark.disabled = false;
        }
      });
    }
    card.append(actions);
    if (isFaq && row.details.publishFaq !== false) card.append(faqEditor(row));
    return card;
  }

  async function loadInbox(append = false) {
    activeLoad?.abort();
    const controller = new AbortController();
    activeLoad = controller;
    const params = append && next ? "?before=" + encodeURIComponent(next) : "";
    more.disabled = refresh.disabled = true;
    const status = login.hidden ? inboxStatus : loginStatus;
    showStatus(status, "Loading messages…");
    try {
      const result = await api("/api/studio/inquiries" + params, { headers: headers(), signal: controller.signal });
      if (activeLoad !== controller) return;
      if (!append) list.replaceChildren();
      list.append(...result.inquiries.map(renderMessage));
      next = result.next;
      more.hidden = !next;
      inbox.hidden = false;
      login.hidden = true;
      login.reset();
      showStatus(inboxStatus, list.childElementCount ? "" : "Your inbox is empty.");
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error.status === 401) signOut("The studio access key is incorrect.");
      else showStatus(status, error.message, true);
    } finally {
      if (activeLoad === controller) activeLoad = null;
      more.disabled = refresh.disabled = false;
    }
  }

  login.addEventListener("submit", async (event) => {
    event.preventDefault();
    token = login.elements.token.value.trim();
    const submit = login.querySelector("button");
    submit.disabled = true;
    await loadInbox();
    submit.disabled = false;
  });
  more.addEventListener("click", () => loadInbox(true));
  refresh.addEventListener("click", () => loadInbox());
  inbox.querySelector("[data-signout]").addEventListener("click", () => signOut());
}
