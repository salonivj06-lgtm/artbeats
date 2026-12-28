const editor = document.querySelector("[data-wall-preview]");
const find = (selector) => editor.querySelector(selector);
const canvas = find("[data-wall-canvas]");
const context = canvas.getContext("2d");
const video = find("[data-wall-video]");
const fallback = find(".wall-scene");
const sampleRoom = find(".wall-room");
const artwork = find("#wall-artwork");
const edition = find("#wall-edition");
const scale = find("#wall-scale");
const scaleLabel = find("[data-wall-scale]");
const sourceLabel = find("[data-wall-source]");
const status = find("[data-wall-status]");
const listing = find("[data-wall-listing]");
const cameraButton = find("[data-wall-camera]");
const captureButton = find("[data-wall-capture]");
const stopButton = find("[data-wall-stop]");
const sampleButton = find("[data-wall-sample]");
const nativeButton = find("[data-wall-native]");
const photoInput = find("[data-wall-file]");
const cameraInput = find("[data-wall-camera-file]");

const maxEdge = 1440;
let background = sampleRoom;
let painting;
let paintingSource;
let stream;
let frame;
let cameraOpen = false;
let sourceRequest = 0;
let paintingRequest = 0;
let sizes = [];
let position = { x: .5, y: .4 };
let paintingBounds;
let drag;

function sizeInMillimetres(size) {
  const dimensions = size.match(/(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)\s*(mm|cm|ft|feet|in(?:ches)?|["″])/i);
  if (!dimensions) return 0;
  const multiplier = { mm: 1, cm: 10, ft: 304.8, feet: 304.8 }[dimensions[3].toLowerCase()] ?? 25.4;
  return Math.max(Number(dimensions[1]), Number(dimensions[2])) * multiplier;
}

function updateEdition() {
  const print = Number(edition.value);
  const id = encodeURIComponent(artwork.value);
  listing.href = print ? "/prints/#" + id : "/artwork/" + id + "/";
  listing.textContent = print ? "Print sizes and prices ↗" : "Artwork details ↗";
  canvas.setAttribute("aria-label", `${artwork.selectedOptions[0].textContent}, ${edition.selectedOptions[0].textContent}. ${sourceLabel.textContent}.`);
  render();
}

async function selectArtwork(print = 0) {
  const current = ++paintingRequest;
  const option = artwork.selectedOptions[0];
  const labels = JSON.parse(option.dataset.editions);
  sizes = labels.map(sizeInMillimetres);
  edition.replaceChildren(...labels.map((label, index) =>
    new Option(index ? `Print · ${label}` : option.dataset.preview === "true" ? "Illustrative artwork" : label ? `Original · ${label}` : "Original", index)));
  edition.value = String(Number.isInteger(print) && print >= 0 && print < labels.length ? print : 0);
  painting = undefined;
  updateEdition();
  const image = new Image();
  image.src = option.dataset.image;
  try {
    await image.decode();
    if (paintingRequest !== current) return;
    const [top, right, bottom, left] = JSON.parse(option.dataset.photoInset || "[0,0,0,0]");
    paintingSource = {
      x: image.naturalWidth * left / 100,
      y: image.naturalHeight * top / 100,
      width: image.naturalWidth * (100 - left - right) / 100,
      height: image.naturalHeight * (100 - top - bottom) / 100,
    };
    painting = image;
    render();
  } catch {
    if (paintingRequest === current) status.textContent = "This artwork couldn’t load. Try another artwork.";
  }
}

function dimensions(source) {
  return {
    width: source.videoWidth ?? source.naturalWidth ?? source.width,
    height: source.videoHeight ?? source.naturalHeight ?? source.height,
  };
}

function fit(source) {
  const { width, height } = dimensions(source);
  const ratio = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) };
}

function render() {
  const live = cameraOpen && video.readyState >= 2 && video.videoWidth > 0;
  const source = live ? video : background;
  if (!dimensions(source).width) return;
  const { width, height } = fit(source);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  context.fillStyle = "#dfd5c9";
  context.fillRect(0, 0, width, height);
  context.drawImage(source, 0, 0, width, height);
  paintingBounds = undefined;
  if (painting) {
    const size = sizes[Number(edition.value)];
    const largest = Math.max(...sizes);
    const editionScale = size && largest ? Math.max(.15, size / largest) : 1;
    const multiplier = Number(scale.value) / 100 * editionScale;
    const sourceWidth = paintingSource.width;
    const sourceHeight = paintingSource.height;
    const ratio = Math.min(width * .31 * multiplier / sourceWidth,
      height * .46 * multiplier / sourceHeight,
      width * .9 / sourceWidth, height * .9 / sourceHeight);
    const w = sourceWidth * ratio;
    const h = sourceHeight * ratio;
    const x = Math.min(width - w - width * .015, Math.max(width * .015, width * position.x - w / 2));
    const y = Math.min(height - h - height * .015, Math.max(height * .015, height * position.y - h / 2));
    paintingBounds = { x, y, w, h };
    context.save();
    context.shadowColor = "rgba(35, 24, 17, .55)";
    context.shadowBlur = Math.min(width, height) * .014;
    context.shadowOffsetY = Math.min(width, height) * .007;
    context.fillStyle = "#382a21";
    context.fillRect(x, y, w, h);
    context.restore();
    context.drawImage(painting, paintingSource.x, paintingSource.y, sourceWidth, sourceHeight, x, y, w, h);
  }
  if (live) captureButton.disabled = false;
  fallback.hidden = true;
  canvas.hidden = false;
}

function setSourceLabel(label) {
  sourceLabel.textContent = label;
  sampleButton.hidden = background === sampleRoom && !cameraOpen;
  updateEdition();
}

function resetPlacement() {
  position = { x: .5, y: .4 };
  scale.value = "100";
  scaleLabel.value = "100%";
  render();
}

function stopCamera() {
  sourceRequest++;
  cameraOpen = false;
  cancelAnimationFrame(frame);
  stream?.getTracks().forEach((track) => track.stop());
  stream = undefined;
  video.srcObject = null;
  video.hidden = true;
  cameraButton.hidden = false;
  captureButton.hidden = stopButton.hidden = true;
  setSourceLabel(background === sampleRoom ? "Sample wall" : "Your wall photo");
}

function liveFrame() {
  if (!cameraOpen) return;
  render();
  frame = requestAnimationFrame(liveFrame);
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    nativeButton.hidden = false;
    status.textContent = "Live camera is unavailable here. Open your device camera or choose a photo.";
    return;
  }
  const current = ++sourceRequest;
  cameraOpen = true;
  cameraButton.hidden = nativeButton.hidden = true;
  stopButton.hidden = false;
  stopButton.focus({ preventScroll: true });
  status.textContent = "Starting the camera…";
  try {
    const requested = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 960 } },
    });
    if (sourceRequest !== current) {
      requested.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = requested;
    stream.getVideoTracks()[0].addEventListener("ended", () => {
      if (stream !== requested) return;
      stopCamera();
      status.textContent = "The camera stopped. You can choose a photo or try the camera again.";
    });
    video.srcObject = stream;
    video.hidden = false;
    await video.play();
    if (sourceRequest !== current) return;
    captureButton.disabled = true;
    captureButton.hidden = false;
    setSourceLabel("Live camera");
    resetPlacement();
    status.textContent = "Point the camera at your wall. Tap the preview to position the artwork.";
    liveFrame();
  } catch {
    if (sourceRequest !== current) return;
    stopCamera();
    nativeButton.hidden = false;
    nativeButton.focus({ preventScroll: true });
    status.textContent = "Camera access failed. Try your device camera or choose a photo.";
  }
}

function copyWall(source) {
  const snapshot = document.createElement("canvas");
  const { width, height } = fit(source);
  snapshot.width = width;
  snapshot.height = height;
  snapshot.getContext("2d").drawImage(source, 0, 0, width, height);
  return snapshot;
}

async function loadPhoto(event) {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  stopCamera();
  const current = sourceRequest;
  const url = URL.createObjectURL(file);
  const image = new Image();
  status.textContent = "Opening your photo…";
  try {
    image.src = url;
    await image.decode();
    if (sourceRequest !== current) return;
    background = copyWall(image);
    nativeButton.hidden = true;
    setSourceLabel("Your wall photo");
    resetPlacement();
    status.textContent = "Photo ready. Tap or drag to place the artwork.";
  } catch {
    if (sourceRequest === current) status.textContent = "This photo couldn’t open. Try a JPG or PNG.";
  } finally {
    URL.revokeObjectURL(url);
  }
}

function pointerPosition(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) / bounds.width,
    y: (event.clientY - bounds.top) / bounds.height,
  };
}

function place(x, y) {
  position = { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) };
  render();
}

if (context) {
  find("[data-wall-controls]").hidden = false;
  find("#wall-position-help").hidden = false;
  const params = new URLSearchParams(location.search);
  if ([...artwork.options].some(({ value }) => value === params.get("artwork"))) artwork.value = params.get("artwork");
  selectArtwork(Number(params.get("print")));
  sampleRoom.addEventListener("load", render);
  sampleRoom.addEventListener("error", () => {
    status.textContent = "The sample wall couldn’t load. You can still choose your own photo.";
  });
  artwork.addEventListener("change", () => selectArtwork());
  edition.addEventListener("change", updateEdition);
  scale.addEventListener("input", () => {
    scaleLabel.value = scale.value + "%";
    render();
  });
  find("[data-wall-reset]").addEventListener("click", resetPlacement);
  cameraButton.addEventListener("click", startCamera);
  stopButton.addEventListener("click", () => {
    stopCamera();
    cameraButton.focus({ preventScroll: true });
    status.textContent = "Camera off.";
  });
  captureButton.addEventListener("click", () => {
    if (!video.videoWidth || video.readyState < 2) return;
    background = copyWall(video);
    stopCamera();
    cameraButton.focus({ preventScroll: true });
    status.textContent = "Photo captured. You can keep adjusting the artwork.";
  });
  sampleButton.addEventListener("click", () => {
    background = sampleRoom;
    stopCamera();
    resetPlacement();
    cameraButton.focus({ preventScroll: true });
    status.textContent = "";
  });
  const photoButton = find("[data-wall-photo]");
  photoButton.addEventListener("click", () => photoInput.click());
  nativeButton.addEventListener("click", () => cameraInput.click());
  photoInput.addEventListener("change", loadPhoto);
  cameraInput.addEventListener("change", loadPhoto);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && cameraOpen) stopCamera();
  });
  window.addEventListener("pagehide", stopCamera);

  canvas.addEventListener("pointerdown", (event) => {
    if (!paintingBounds || drag || event.button !== 0) return;
    const { x, y } = pointerPosition(event);
    const { x: left, y: top, w, h } = paintingBounds;
    const inside = x * canvas.width >= left && x * canvas.width <= left + w &&
      y * canvas.height >= top && y * canvas.height <= top + h;
    const offsetX = inside ? x - (left + w / 2) / canvas.width : 0;
    const offsetY = inside ? y - (top + h / 2) / canvas.height : 0;
    drag = { id: event.pointerId, offsetX, offsetY };
    canvas.setPointerCapture(event.pointerId);
    place(x - offsetX, y - offsetY);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    const { x, y } = pointerPosition(event);
    place(x - drag.offsetX, y - drag.offsetY);
  });
  canvas.addEventListener("lostpointercapture", () => { drag = undefined; });
  canvas.addEventListener("keydown", (event) => {
    const nudge = { ArrowUp: [0, -.02], ArrowDown: [0, .02], ArrowLeft: [-.02, 0], ArrowRight: [.02, 0] }[event.key];
    if (!nudge || !paintingBounds) return;
    event.preventDefault();
    const { x, y, w, h } = paintingBounds;
    place((x + w / 2) / canvas.width + nudge[0], (y + h / 2) / canvas.height + nudge[1]);
  });
}
