const TITLE = "Grok Bot Meetup Douala X Kratos Pay";
const COMMUNITY = "Part of the SpaceXSI community of Cameroon";
const EVENT_URL = "https://luma.com/spacexai-b7hw";
const TARGET = new Date("2026-12-19T00:00:00+01:00").getTime();
const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const W = 1080;
const H = 1350;
const PHOTO = { x: 220, y: 250, w: 640, h: 530, r: 40 };
const NAME_TOP = 808;
const CARD = { x: 60, y: 956, w: 960, h: 250, r: 28 };

const SOURCES = {
  kratos: "assets/kratos-pay.png",
  qr: "assets/registration-qr.png",
  black: "assets/sprites/black.png",
  blue: "assets/sprites/blue.png",
  cloud: "assets/sprites/cloud.png",
  pink: "assets/sprites/pink.png",
  purple: "assets/sprites/purple.png",
  teal: "assets/sprites/teal.png",
  orange: "assets/sprites/orange.png",
};

const canvas = document.getElementById("badge");
const ctx = canvas.getContext("2d", { alpha: false });
const nameInput = document.getElementById("badge-name");
const nameCount = document.getElementById("name-count");
const fileInput = document.getElementById("photo-input");
const drop = document.getElementById("photo-drop");
const tools = document.getElementById("photo-tools");
const zoomInput = document.getElementById("zoom");
const zoomValue = document.getElementById("zoom-value");
const resetBtn = document.getElementById("reset-photo");
const removeBtn = document.getElementById("remove-photo");
const downloadBtn = document.getElementById("download");
const errorEl = document.getElementById("photo-error");

const images = {};
let ready = false;
let photo = null;
let photoURL = "";
let zoom = 1;
let ox = 0;
let oy = 0;
let drag = null;

function face(weight, size) {
  return weight + " " + size + "px " + FONT;
}

function roundRect(x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function paint(name, x, y, width, alpha) {
  const image = images[name];
  const height = width * (image.naturalHeight / image.naturalWidth);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(image, x, y, width, height);
  ctx.restore();
}

function coverScale(img, z) {
  return Math.max(PHOTO.w / img.naturalWidth, PHOTO.h / img.naturalHeight) * z;
}

function clampOffset(img, z, x, y) {
  if (!img || !img.naturalWidth) return { x: 0, y: 0 };
  const scale = coverScale(img, z);
  const maxX = Math.max(0, (img.naturalWidth * scale - PHOTO.w) / 2);
  const maxY = Math.max(0, (img.naturalHeight * scale - PHOTO.h) / 2);
  return {
    x: Math.min(maxX, Math.max(-maxX, x)),
    y: Math.min(maxY, Math.max(-maxY, y)),
  };
}

function hitPhoto(x, y) {
  return x >= PHOTO.x && x <= PHOTO.x + PHOTO.w && y >= PHOTO.y && y <= PHOTO.y + PHOTO.h;
}

function drawTracked(text, y, size, tracking, color) {
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (let s = size; s >= 24; s -= 1) {
    ctx.font = face(600, s);
    const gap = Math.round(tracking * (s / size));
    const widths = [];
    let total = 0;
    for (let i = 0; i < text.length; i += 1) {
      const w = ctx.measureText(text[i]).width;
      widths.push(w);
      total += w;
    }
    total += gap * (text.length - 1);
    if (total > 520) continue;
    let x = (W - total) / 2;
    for (let i = 0; i < text.length; i += 1) {
      ctx.fillText(text[i], x, y);
      x += widths[i] + gap;
    }
    return;
  }
}

function drawHeader() {
  const logoH = 68;
  const logoW = logoH * (images.kratos.naturalWidth / images.kratos.naturalHeight);
  let size = 40;
  let titleW = 0;
  for (; size >= 28; size -= 1) {
    ctx.font = face(700, size);
    titleW = ctx.measureText(TITLE).width;
    if (logoW + 16 + titleW <= 960) break;
  }
  const total = logoW + 16 + titleW;
  const x = (W - total) / 2;
  const mid = 88;
  ctx.drawImage(images.kratos, x, mid - logoH / 2, logoW, logoH);
  ctx.fillStyle = "#141210";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(TITLE, x + logoW + 16, mid + 1);
}

function drawPhoto() {
  ctx.save();
  roundRect(PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h, PHOTO.r);
  ctx.clip();
  if (photo && photo.naturalWidth) {
    const offset = clampOffset(photo, zoom, ox, oy);
    const scale = coverScale(photo, zoom);
    const dw = photo.naturalWidth * scale;
    const dh = photo.naturalHeight * scale;
    ctx.drawImage(
      photo,
      PHOTO.x + (PHOTO.w - dw) / 2 + offset.x,
      PHOTO.y + (PHOTO.h - dh) / 2 + offset.y,
      dw,
      dh
    );
  } else {
    ctx.fillStyle = "#e7ddd0";
    ctx.fillRect(PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h);
    ctx.strokeStyle = "#141210";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(W / 2, PHOTO.y + PHOTO.h / 2 - 42, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W / 2, PHOTO.y + PHOTO.h / 2 + 28, 42, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.fillStyle = "#141210";
    ctx.font = face(600, 24);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Votre photo", W / 2, PHOTO.y + PHOTO.h / 2 + 92);
  }
  ctx.restore();
  roundRect(PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h, PHOTO.r);
  ctx.strokeStyle = "#e3d9cc";
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawName(raw) {
  const text = raw.trim() || "Votre nom";
  const maxWidth = 920;
  ctx.fillStyle = "#141210";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  let size = 76;
  for (; size >= 30; size -= 1) {
    ctx.font = face(700, size);
    if (ctx.measureText(text).width <= maxWidth && NAME_TOP + size <= CARD.y - 28) break;
  }
  ctx.fillText(text, W / 2, NAME_TOP);
}

function fit(text, maxWidth, start, min, weight) {
  let size = start;
  for (; size >= min; size -= 1) {
    ctx.font = face(weight, size);
    if (ctx.measureText(text).width <= maxWidth) return size;
  }
  return min;
}

function drawCard() {
  roundRect(CARD.x, CARD.y, CARD.w, CARD.h, CARD.r);
  ctx.fillStyle = "#fffcf8";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#e4dcd2";
  ctx.stroke();

  const left = CARD.x + 36;
  const qrSize = 124;
  const qrX = CARD.x + CARD.w - 48 - qrSize;
  const qrY = CARD.y + 28;
  const textMax = qrX - left - 28;

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#6f675f";
  ctx.font = face(700, 13);
  ctx.fillText("DATE", left, CARD.y + 30);
  fit("Saturday, December 19, 2026", textMax, 30, 18, 700);
  ctx.fillStyle = "#141210";
  ctx.fillText("Saturday, December 19, 2026", left, CARD.y + 52);

  ctx.fillStyle = "#6f675f";
  ctx.font = face(700, 13);
  ctx.fillText("VENUE", left, CARD.y + 112);
  fit("Polytech Douala Amphitheater", textMax, 30, 18, 700);
  ctx.fillStyle = "#141210";
  ctx.fillText("Polytech Douala Amphitheater", left, CARD.y + 134);

  const pill = "Free · Registration required";
  ctx.font = face(600, 18);
  const pillW = Math.ceil(ctx.measureText(pill).width + 28);
  const pillY = CARD.y + 188;
  roundRect(left, pillY, pillW, 34, 17);
  ctx.fillStyle = "#f3f0ff";
  ctx.fill();
  ctx.fillStyle = "#5b35f5";
  ctx.textBaseline = "middle";
  ctx.fillText(pill, left + 14, pillY + 18);

  roundRect(qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 12);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.drawImage(images.qr, qrX, qrY, qrSize, qrSize);
  const qrCenter = qrX + qrSize / 2;
  ctx.fillStyle = "#141210";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = face(600, 15);
  ctx.fillText("Scan to register", qrCenter, qrY + qrSize + 12);
  ctx.fillStyle = "#6f675f";
  ctx.font = face(400, 13);
  ctx.fillText("luma.com/spacexai-b7hw", qrCenter, qrY + qrSize + 32);
}

function drawFooter() {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#141210";
  let size = 24;
  for (; size >= 16; size -= 1) {
    ctx.font = face(700, size);
    if (ctx.measureText(TITLE).width <= 920) break;
  }
  ctx.fillText(TITLE, W / 2, 1262);
  ctx.fillStyle = "#6f675f";
  ctx.font = face(500, 16);
  ctx.fillText(COMMUNITY, W / 2, 1304);
}

function draw() {
  if (!ready) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#f7f4ef";
  ctx.fillRect(0, 0, W, H);

  paint("black", -42, -40, 156, 0.16);
  paint("blue", 978, -36, 156, 0.15);
  paint("cloud", -58, 598, 188, 0.14);
  paint("pink", 968, 560, 168, 0.14);

  drawHeader();
  drawTracked("I'LL BE THERE", 186, 34, 9, "#7d68f2");
  drawPhoto();
  paint("purple", 92, 154, 96, 1);
  paint("teal", 74, 408, 116, 1);
  paint("orange", 908, 168, 100, 1);
  drawName(nameInput.value);
  drawCard();
  drawFooter();
  syncControls();
}

function syncControls() {
  resetBtn.disabled = !photo || (zoom === 1 && ox === 0 && oy === 0);
  zoomValue.textContent = zoom.toLocaleString("fr-FR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }) + "×";
  canvas.style.cursor = photo ? (drag ? "grabbing" : "grab") : "default";
}

function showError(message) {
  errorEl.hidden = false;
  errorEl.textContent = message;
}

function clearError() {
  errorEl.hidden = true;
  errorEl.textContent = "";
}

function loadFile(file) {
  if (!file || !file.type.startsWith("image/")) {
    showError("Choisissez une image PNG, JPEG ou WebP.");
    return;
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = function () {
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = url;
    photo = img;
    zoom = 1;
    ox = 0;
    oy = 0;
    zoomInput.value = "1";
    tools.hidden = false;
    clearError();
    draw();
  };
  img.onerror = function () {
    URL.revokeObjectURL(url);
    showError("Impossible de lire cette image.");
  };
  img.src = url;
}

function removePhoto() {
  if (photoURL) URL.revokeObjectURL(photoURL);
  photoURL = "";
  photo = null;
  zoom = 1;
  ox = 0;
  oy = 0;
  zoomInput.value = "1";
  tools.hidden = true;
  clearError();
  draw();
}

function pointOf(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / (rect.width || 1)) * canvas.width,
    y: ((event.clientY - rect.top) / (rect.height || 1)) * canvas.height,
  };
}

function tick() {
  const total = Math.max(0, Math.floor((TARGET - Date.now()) / 1000));
  document.getElementById("d").textContent = String(Math.floor(total / 86400)).padStart(2, "0");
  document.getElementById("h").textContent = String(Math.floor((total % 86400) / 3600)).padStart(2, "0");
  document.getElementById("m").textContent = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  document.getElementById("s").textContent = String(total % 60).padStart(2, "0");
}

nameInput.addEventListener("input", function () {
  if (nameInput.value.length > 30) nameInput.value = nameInput.value.slice(0, 30);
  nameCount.textContent = nameInput.value.length + "/30";
  draw();
});

document.getElementById("choose-photo").addEventListener("click", function () {
  fileInput.click();
});

fileInput.addEventListener("change", function () {
  const file = fileInput.files && fileInput.files[0];
  if (file) loadFile(file);
  fileInput.value = "";
});

["dragenter", "dragover"].forEach(function (type) {
  drop.addEventListener(type, function (event) {
    event.preventDefault();
    drop.classList.add("on");
  });
});
drop.addEventListener("dragleave", function () {
  drop.classList.remove("on");
});
drop.addEventListener("drop", function (event) {
  event.preventDefault();
  drop.classList.remove("on");
  const file = event.dataTransfer.files && event.dataTransfer.files[0];
  if (file) loadFile(file);
});

zoomInput.addEventListener("input", function () {
  zoom = Number(zoomInput.value);
  if (photo) {
    const next = clampOffset(photo, zoom, ox, oy);
    ox = next.x;
    oy = next.y;
  }
  draw();
});

resetBtn.addEventListener("click", function () {
  zoom = 1;
  ox = 0;
  oy = 0;
  zoomInput.value = "1";
  draw();
});
removeBtn.addEventListener("click", removePhoto);

canvas.addEventListener("pointerdown", function (event) {
  if (!photo) return;
  const p = pointOf(event);
  if (!hitPhoto(p.x, p.y)) return;
  drag = { x: p.x, y: p.y, ox: ox, oy: oy };
  canvas.setPointerCapture(event.pointerId);
  canvas.style.cursor = "grabbing";
});

canvas.addEventListener("pointermove", function (event) {
  if (!drag || !photo) return;
  const p = pointOf(event);
  const next = clampOffset(photo, zoom, drag.ox + p.x - drag.x, drag.oy + p.y - drag.y);
  ox = next.x;
  oy = next.y;
  draw();
});

function endDrag(event) {
  if (!drag) return;
  drag = null;
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  draw();
}
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);

downloadBtn.addEventListener("click", function () {
  if (!ready) return;
  draw();
  canvas.toBlob(function (blob) {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "grok-bot-meetup-douala-badge.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, "image/png");
});

function loadAsset(src) {
  return new Promise(function (resolve, reject) {
    const image = new Image();
    image.onload = function () { resolve(image); };
    image.onerror = function () { reject(new Error(src)); };
    image.src = src;
  });
}

Promise.all(Object.keys(SOURCES).map(function (key) {
  return loadAsset(SOURCES[key]).then(function (image) {
    images[key] = image;
  });
})).then(function () {
  ready = true;
  downloadBtn.disabled = false;
  draw();
}).catch(function () {
  showError("Les visuels locaux du badge n’ont pas pu être chargés.");
});

tick();
setInterval(tick, 1000);
