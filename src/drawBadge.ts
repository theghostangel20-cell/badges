import {
  EMPTY_PHOTO,
  EVENT_DATE,
  EVENT_PILL,
  EVENT_SUBTITLE,
  EVENT_TITLE,
  EVENT_URL_LABEL,
  EVENT_VENUE,
  PLACEHOLDER_NAME,
  SCAN_LABEL,
  WATERMARK,
} from "./event";
import { drawKratos } from "./marks";

export const BADGE_W = 1080;
export const BADGE_H = 1350;

const PHOTO = { cx: 540, cy: 524, r: 168 };
const WATERMARK_Y = 274;
const NAME_TOP = 720;
const CARD = { x: 68, y: 948, w: 944, h: 260, r: 28 };
const FOOTER_Y = 1288;

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

export type BadgeModel = {
  name: string;
  photo: HTMLImageElement | null;
  zoom: number;
  offsetX: number;
  offsetY: number;
  qr: HTMLImageElement | null;
};

function font(weight: number, size: number) {
  return `${weight} ${size}px ${FONT}`;
}

function circle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function coverScale(photo: HTMLImageElement, zoom: number) {
  const diameter = PHOTO.r * 2;
  return Math.max(diameter / photo.naturalWidth, diameter / photo.naturalHeight) * zoom;
}

export function clampOffset(
  photo: HTMLImageElement,
  zoom: number,
  offsetX: number,
  offsetY: number,
) {
  if (!photo.naturalWidth || !photo.naturalHeight) return { x: 0, y: 0 };
  const scale = coverScale(photo, zoom);
  const maxX = Math.max(0, (photo.naturalWidth * scale - PHOTO.r * 2) / 2);
  const maxY = Math.max(0, (photo.naturalHeight * scale - PHOTO.r * 2) / 2);
  return {
    x: Math.min(maxX, Math.max(-maxX, offsetX)),
    y: Math.min(maxY, Math.max(-maxY, offsetY)),
  };
}

export function hitPhoto(x: number, y: number) {
  const dx = x - PHOTO.cx;
  const dy = y - PHOTO.cy;
  return dx * dx + dy * dy <= PHOTO.r * PHOTO.r;
}

function paintTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
) {
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  let cursor = x;
  for (const ch of text) {
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + tracking;
  }
}

function pickSplit(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  breaks: number[],
): [string, string] | null {
  let best: [string, string] | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const index of breaks) {
    const left = text.slice(0, index).trim();
    const right = text.slice(index).trim();
    if (!left || !right) continue;
    const leftWidth = ctx.measureText(left).width;
    const rightWidth = ctx.measureText(right).width;
    if (leftWidth <= maxWidth && rightWidth <= maxWidth) {
      const score = Math.abs(leftWidth - rightWidth);
      if (score < bestScore) {
        bestScore = score;
        best = [left, right];
      }
    }
  }
  return best;
}

function splitLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return [text];
  const spaces: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === " ") spaces.push(i);
  }
  const spaced = pickSplit(ctx, text, maxWidth, spaces);
  if (spaced) return spaced;
  const anywhere: number[] = [];
  for (let i = 1; i < text.length; i += 1) anywhere.push(i);
  return pickSplit(ctx, text, maxWidth, anywhere);
}

function drawName(ctx: CanvasRenderingContext2D, name: string) {
  const text = name.trim() || PLACEHOLDER_NAME;
  const maxWidth = 900;
  const maxBottom = CARD.y - 24;
  ctx.fillStyle = "#141210";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  for (let size = 78; size >= 32; size -= 1) {
    ctx.font = font(700, size);
    const lines = splitLines(ctx, text, maxWidth);
    if (!lines) continue;
    const lineHeight = Math.round(size * 1.12);
    if (NAME_TOP + lines.length * lineHeight <= maxBottom) {
      lines.forEach((line, index) => {
        ctx.fillText(line, BADGE_W / 2, NAME_TOP + index * lineHeight);
      });
      return;
    }
  }

  ctx.font = font(700, 32);
  ctx.fillText(text, BADGE_W / 2, NAME_TOP);
}

function drawHeader(ctx: CanvasRenderingContext2D) {
  const logo = 58;
  const grokR = 24;
  const y = 44;
  const mid = y + logo / 2;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = "#141210";

  ctx.font = font(600, 28);
  const grokW = ctx.measureText("Grok Bot").width;
  const payW = ctx.measureText("Kratos Pay").width;
  ctx.font = font(500, 34);
  const crossW = ctx.measureText("×").width;
  const total = grokR * 2 + 12 + grokW + 18 + crossW + 18 + logo + 12 + payW;
  let x = (BADGE_W - total) / 2;

  ctx.beginPath();
  ctx.fillStyle = "#141210";
  ctx.arc(x + grokR, mid, grokR, 0, Math.PI * 2);
  ctx.fill();
  x += grokR * 2 + 12;

  ctx.font = font(600, 28);
  ctx.fillText("Grok Bot", x, mid);
  x += grokW + 18;

  ctx.font = font(500, 34);
  ctx.fillText("×", x, mid);
  x += crossW + 18;

  drawKratos(ctx, x, y, logo);
  x += logo + 12;

  ctx.font = font(600, 28);
  ctx.fillStyle = "#141210";
  ctx.fillText("Kratos Pay", x, mid);

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = font(700, 34);
  ctx.fillText(EVENT_TITLE, BADGE_W / 2, 122);
  ctx.font = font(400, 18);
  ctx.fillText(EVENT_SUBTITLE, BADGE_W / 2, 166);
}

function drawWatermark(ctx: CanvasRenderingContext2D) {
  const text = WATERMARK;
  ctx.fillStyle = "rgba(91, 53, 245, 0.4)";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (let size = 72; size >= 40; size -= 2) {
    ctx.font = font(600, size);
    const widths = [...text].map((ch) => ctx.measureText(ch).width);
    const tracking = Math.round(size * 0.28);
    const total =
      widths.reduce((sum, width) => sum + width, 0) + tracking * (text.length - 1);
    if (total > 860) continue;
    let x = (BADGE_W - total) / 2;
    for (let i = 0; i < text.length; i += 1) {
      ctx.fillText(text[i], x, WATERMARK_Y);
      x += widths[i] + tracking;
    }
    return;
  }
}

function drawEmptyPhoto(ctx: CanvasRenderingContext2D) {
  const { cx, cy } = PHOTO;
  ctx.fillStyle = "#E7DDD0";
  ctx.fillRect(cx - PHOTO.r, cy - PHOTO.r, PHOTO.r * 2, PHOTO.r * 2);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = "#141210";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, -46, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 18, 40, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.fillStyle = "#141210";
  ctx.font = font(600, 26);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(EMPTY_PHOTO, 0, 78);
  ctx.restore();
}

function drawPhoto(ctx: CanvasRenderingContext2D, model: BadgeModel) {
  const { cx, cy, r } = PHOTO;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  const photo = model.photo;
  if (photo && photo.naturalWidth > 0) {
    const offset = clampOffset(photo, model.zoom, model.offsetX, model.offsetY);
    const scale = coverScale(photo, model.zoom);
    const dw = photo.naturalWidth * scale;
    const dh = photo.naturalHeight * scale;
    ctx.drawImage(photo, cx - dw / 2 + offset.x, cy - dh / 2 + offset.y, dw, dh);
  } else {
    drawEmptyPhoto(ctx);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
  ctx.strokeStyle = "#F7F4EF";
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = "#E3D9CC";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  start: number,
  min: number,
  weight: number,
) {
  for (let size = start; size >= min; size -= 1) {
    ctx.font = font(weight, size);
    if (ctx.measureText(text).width <= maxWidth) return;
  }
}

function drawPill(ctx: CanvasRenderingContext2D, x: number, y: number, text: string) {
  ctx.font = font(600, 16);
  const width = ctx.measureText(text).width + 28;
  const height = 34;
  roundRect(ctx, x, y, width, height, 17);
  ctx.fillStyle = "#F3EFFE";
  ctx.fill();
  roundRect(ctx, x, y, width, height, 17);
  ctx.strokeStyle = "#5B35F5";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#5B35F5";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + 14, y + height / 2 + 1);
}

function drawCard(ctx: CanvasRenderingContext2D, qr: HTMLImageElement | null) {
  roundRect(ctx, CARD.x, CARD.y, CARD.w, CARD.h, CARD.r);
  ctx.fillStyle = "#FFFCF8";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#E4DCD2";
  ctx.stroke();

  const pad = 32;
  const qrSize = 128;
  const left = CARD.x + pad;
  const qrX = CARD.x + CARD.w - pad - qrSize;
  const qrY = CARD.y + 28;
  const textMax = qrX - left - 24;

  ctx.fillStyle = "#141210";
  ctx.font = font(700, 13);
  paintTracked(ctx, "DATE", left, CARD.y + 30, 1.6);
  fitFont(ctx, EVENT_DATE, textMax, 26, 16, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(EVENT_DATE, left, CARD.y + 52);

  ctx.font = font(700, 13);
  paintTracked(ctx, "VENUE", left, CARD.y + 100, 1.6);
  fitFont(ctx, EVENT_VENUE, textMax, 26, 16, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(EVENT_VENUE, left, CARD.y + 122);

  drawPill(ctx, left, CARD.y + 176, EVENT_PILL);

  roundRect(ctx, qrX - 6, qrY - 6, qrSize + 12, qrSize + 12, 10);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  if (qr) {
    ctx.drawImage(qr, qrX, qrY, qrSize, qrSize);
  } else {
    ctx.strokeStyle = "#E4DCD2";
    ctx.lineWidth = 1;
    ctx.strokeRect(qrX, qrY, qrSize, qrSize);
  }

  ctx.fillStyle = "#141210";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = font(600, 15);
  const captionX = qrX + qrSize / 2;
  ctx.fillText(SCAN_LABEL, captionX, qrY + qrSize + 12);
  let urlSize = 13;
  for (; urlSize >= 10; urlSize -= 1) {
    ctx.font = font(400, urlSize);
    if (ctx.measureText(EVENT_URL_LABEL).width <= qrSize + 20) break;
  }
  ctx.fillText(EVENT_URL_LABEL, captionX, qrY + qrSize + 32);
}

function drawMarginBlobs(ctx: CanvasRenderingContext2D) {
  circle(ctx, -30, -16, 132, "#7C5CFF", 0.12);
  circle(ctx, BADGE_W + 36, 8, 150, "#3E78D6", 0.12);
  circle(ctx, -24, 500, 78, "#2EAE6A", 0.12);
  circle(ctx, BADGE_W + 28, 470, 84, "#F08A24", 0.12);
  circle(ctx, 8, 1104, 36, "#F27BA8", 0.12);
  circle(ctx, BADGE_W - 8, 1096, 34, "#2BB8AE", 0.12);
}

function drawSideBlobs(ctx: CanvasRenderingContext2D) {
  const y = PHOTO.cy - PHOTO.r + 30;
  circle(ctx, PHOTO.cx - PHOTO.r - 42, y, 20, "#5B35F5", 1);
  circle(ctx, PHOTO.cx + PHOTO.r + 42, y, 16, "#F08A24", 1);
}

export function drawBadge(ctx: CanvasRenderingContext2D, model: BadgeModel) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#F7F4EF";
  ctx.fillRect(0, 0, BADGE_W, BADGE_H);
  drawMarginBlobs(ctx);
  drawHeader(ctx);
  drawWatermark(ctx);
  drawPhoto(ctx, model);
  drawSideBlobs(ctx);
  drawName(ctx, model.name);
  drawCard(ctx, model.qr);
  ctx.fillStyle = "#141210";
  ctx.font = font(600, 20);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(EVENT_TITLE, BADGE_W / 2, FOOTER_Y);
}
