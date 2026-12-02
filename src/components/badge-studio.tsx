import {
  type ChangeEvent,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import grokMarkUrl from "../../assets/grok-mark.png";
import grokUrl from "../../assets/grok-icons.png";
import qrUrl from "../../assets/registration-qr.png";
import spacexsiUrl from "../../assets/spacexsi.jpg";
import { BrandLockup } from "@/components/brand-lockup";
import { VaporCountdown } from "@/components/ui/countdown-vapor-digits";
import { extractGrokBlobs } from "@/grokBlobs";
import { drawLockup, type LockupImages } from "@/lib/lockup-canvas";
import { processSpacexsiMark } from "@/lib/spacexsi-image";

const EVENT_TITLE = "Grok Bot × Kratos Pay Meetup";
const DEFAULT_NAME = "Grok bot meetup";
const EVENT_URL = "https://luma.com/spacexai-b7hw";
const COUNTDOWN_TARGET = "2026-12-19T00:00:00+01:00";
const CANVAS_WIDTH = 1080;
const CANVAS_HEIGHT = 1350;
const PHOTO = { x: 250, y: 278, width: 580, height: 580, radius: 40 };
const NAME_TOP_OFFSET = 16;
const NAME_TO_CARD_GAP = 52;
const CARD = { x: 64, width: 952, radius: 28 };
const FOOTER_TEXT_Y = 1284;
const BADGE_LOCKUP_FONT = 51;
const BADGE_LOCKUP_MAX_WIDTH = 880;
const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

const MARGIN_BLOBS = [
  { x: -28, y: -20, size: 150, alpha: 0.22 },
  { x: 978, y: -14, size: 138, alpha: 0.2 },
  { x: -40, y: 490, size: 124, alpha: 0.18 },
  { x: 1004, y: 520, size: 118, alpha: 0.18 },
  { x: -18, y: 1168, size: 108, alpha: 0.16 },
  { x: 996, y: 1184, size: 104, alpha: 0.16 },
];

/** Full-color Grok miniatures in unused margin space (away from title, banner, photo, name, card). */
const VISIBLE_MARGIN_BLOBS = [
  { x: 20, y: 156, size: 54, blobIndex: 0 },
  { x: 1006, y: 148, size: 52, blobIndex: 1 },
  { x: 14, y: 968, size: 48, blobIndex: 2 },
  { x: 1002, y: 668, size: 56, blobIndex: 3 },
  { x: 28, y: 738, size: 46, blobIndex: 4 },
];

type Offset = { x: number; y: number };

type LoadedAssets = {
  lockup: LockupImages;
  blobs: HTMLCanvasElement[];
  qr: HTMLImageElement;
};

type PhotoState = { image: HTMLImageElement; url: string };

type DragState = {
  pointerX: number;
  pointerY: number;
  originX: number;
  originY: number;
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Impossible de charger ${src}`));
    image.src = src;
  });
}

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function font(weight: number, size: number) {
  return `${weight} ${size}px ${FONT}`;
}

function fitFont(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
  weight: number,
) {
  for (let size = startSize; size >= minSize; size -= 1) {
    context.font = font(weight, size);
    if (context.measureText(text).width <= maxWidth) return size;
  }
  context.font = font(weight, minSize);
  return minSize;
}

function drawBeThereBanner(
  context: CanvasRenderingContext2D,
  text: string,
  y: number,
  maxWidth: number,
) {
  context.save();
  context.fillStyle = "#5B35F5";
  let size = 62;
  context.textBaseline = "middle";
  context.textAlign = "left";
  const tracking = 10;
  for (; size >= 44; size -= 2) {
    context.font = font(800, size);
    const widths = [...text].map((character) => context.measureText(character).width);
    const total = widths.reduce((sum, width) => sum + width, 0) + tracking * (text.length - 1);
    if (total <= maxWidth) {
      context.translate((CANVAS_WIDTH - total) / 2, y);
      [...text].forEach((character, index) => {
        context.fillText(character, 0, 0);
        context.translate(widths[index]! + tracking, 0);
      });
      context.restore();
      return;
    }
  }
  context.font = font(800, 44);
  const widths = [...text].map((character) => context.measureText(character).width);
  const total = widths.reduce((sum, width) => sum + width, 0) + tracking * (text.length - 1);
  const scale = Math.min(1, maxWidth / total);
  context.translate((CANVAS_WIDTH - total * scale) / 2, y);
  context.scale(scale, scale);
  [...text].forEach((character, index) => {
    context.fillText(character, 0, 0);
    context.translate(widths[index]! + tracking, 0);
  });
  context.restore();
}

function coverScale(image: HTMLImageElement, zoom: number) {
  return Math.max(PHOTO.width / image.naturalWidth, PHOTO.height / image.naturalHeight) * zoom;
}

function clampOffset(image: HTMLImageElement, zoom: number, offset: Offset) {
  const scale = coverScale(image, zoom);
  const maxX = Math.max(0, (image.naturalWidth * scale - PHOTO.width) / 2);
  const maxY = Math.max(0, (image.naturalHeight * scale - PHOTO.height) / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, offset.x)),
    y: Math.max(-maxY, Math.min(maxY, offset.y)),
  };
}

function paintBlob(
  context: CanvasRenderingContext2D,
  blob: HTMLCanvasElement,
  x: number,
  y: number,
  size: number,
  alpha: number,
) {
  const scale = size / Math.max(blob.width, blob.height);
  context.save();
  context.globalAlpha = alpha;
  context.drawImage(blob, x, y, blob.width * scale, blob.height * scale);
  context.restore();
}

function arrangeBlobs(blobs: HTMLCanvasElement[]) {
  const side: HTMLCanvasElement[] = [];
  const margin: HTMLCanvasElement[] = [];
  for (const blob of blobs) {
    const ratio = blob.width / Math.max(1, blob.height);
    if (side.length < 3 && ratio > 0.7 && ratio < 1.45) side.push(blob);
    else margin.push(blob);
  }
  const marginBlobs = margin.length > 0 ? margin : blobs;
  return { side, margin: marginBlobs };
}

function drawPlaceholder(context: CanvasRenderingContext2D) {
  const cx = PHOTO.x + PHOTO.width / 2;
  const cy = PHOTO.y + PHOTO.height / 2;
  context.fillStyle = "#ebe4d8";
  context.fillRect(PHOTO.x, PHOTO.y, PHOTO.width, PHOTO.height);
  context.strokeStyle = "#171512";
  context.lineWidth = 5;
  context.lineCap = "round";
  context.beginPath();
  context.arc(cx, cy - 46, 34, 0, Math.PI * 2);
  context.stroke();
  context.beginPath();
  context.arc(cx, cy + 18, 78, Math.PI * 1.15, Math.PI * 1.85);
  context.stroke();
  context.fillStyle = "#4d4d4d";
  context.font = font(600, 24);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("Votre photo", cx, cy + 78);
}

function pointInPhoto(point: Offset) {
  return (
    point.x >= PHOTO.x &&
    point.x <= PHOTO.x + PHOTO.width &&
    point.y >= PHOTO.y &&
    point.y <= PHOTO.y + PHOTO.height
  );
}

function drawBadge(
  context: CanvasRenderingContext2D,
  assets: LoadedAssets,
  name: string,
  photo: PhotoState | null,
  zoom: number,
  offset: Offset,
) {
  const { side, margin } = arrangeBlobs(assets.blobs);
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  context.fillStyle = "#F7F4EF";
  context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  margin.forEach((blob, index) => {
    const place = MARGIN_BLOBS[index];
    if (!place) return;
    paintBlob(context, blob, place.x, place.y, place.size, place.alpha);
  });

  const accentPool = margin.length > 0 ? margin : assets.blobs;
  VISIBLE_MARGIN_BLOBS.forEach((place) => {
    const blob = accentPool[place.blobIndex % accentPool.length];
    if (!blob) return;
    paintBlob(context, blob, place.x, place.y, place.size, 1);
  });

  drawLockup(
    context,
    assets.lockup,
    CANVAS_WIDTH / 2,
    88,
    BADGE_LOCKUP_FONT,
    BADGE_LOCKUP_MAX_WIDTH,
  );
  context.fillStyle = "#141210";
  context.textAlign = "center";
  context.textBaseline = "middle";
  const meetupSize = fitFont(context, "Meetup", BADGE_LOCKUP_MAX_WIDTH, 78, 54, 800);
  context.font = font(800, meetupSize);
  context.fillText("Meetup", CANVAS_WIDTH / 2, 172);

  drawBeThereBanner(context, "I'LL BE THERE", 252, 720);

  context.save();
  roundedRect(context, PHOTO.x, PHOTO.y, PHOTO.width, PHOTO.height, PHOTO.radius);
  context.clip();
  if (photo) {
    const scale = coverScale(photo.image, zoom);
    const width = photo.image.naturalWidth * scale;
    const height = photo.image.naturalHeight * scale;
    context.drawImage(
      photo.image,
      PHOTO.x + (PHOTO.width - width) / 2 + offset.x,
      PHOTO.y + (PHOTO.height - height) / 2 + offset.y,
      width,
      height,
    );
  } else {
    drawPlaceholder(context);
  }
  context.restore();
  roundedRect(context, PHOTO.x, PHOTO.y, PHOTO.width, PHOTO.height, PHOTO.radius);
  context.strokeStyle = "#ffffff";
  context.lineWidth = 8;
  context.stroke();

  const sidePlaces = [
    { x: PHOTO.x - 92, y: PHOTO.y + 28, size: 74 },
    { x: PHOTO.x + PHOTO.width + 18, y: PHOTO.y + 12, size: 68 },
    { x: PHOTO.x + PHOTO.width + 28, y: PHOTO.y + PHOTO.height - 132, size: 60 },
  ];
  side.forEach((blob, index) => {
    const place = sidePlaces[index];
    if (!place) return;
    paintBlob(context, blob, place.x, place.y, place.size, 1);
  });

  const displayName = name.trim() || DEFAULT_NAME;
  const nameTop = PHOTO.y + PHOTO.height + NAME_TOP_OFFSET;
  context.fillStyle = "#000000";
  context.textAlign = "center";
  context.textBaseline = "top";
  const nameFontSize = fitFont(context, displayName, 900, 58, 28, 800);
  context.font = font(800, nameFontSize);
  context.fillText(displayName, CANVAS_WIDTH / 2, nameTop);
  const nameMetrics = context.measureText(displayName);
  const nameAscent = nameMetrics.actualBoundingBoxAscent > 0
    ? nameMetrics.actualBoundingBoxAscent
    : nameFontSize * 0.88;
  const nameDescent = nameMetrics.actualBoundingBoxDescent > 0
    ? nameMetrics.actualBoundingBoxDescent
    : nameFontSize * 0.24;
  const cardY = Math.round(
    nameTop + nameAscent + nameDescent + NAME_TO_CARD_GAP + nameFontSize * 0.1,
  );
  const cardHeight = Math.max(232, FOOTER_TEXT_Y - 36 - cardY);

  roundedRect(context, CARD.x, cardY, CARD.width, cardHeight, CARD.radius);
  context.fillStyle = "#fffdf9";
  context.fill();
  context.strokeStyle = "#ddd6ca";
  context.lineWidth = 2;
  context.stroke();

  const textLeft = 108;
  const qrSize = 140;
  const qrX = CARD.x + CARD.width - 32 - qrSize;
  const qrY = cardY + 22;
  const textMax = qrX - textLeft - 24;

  context.textAlign = "left";
  context.textBaseline = "top";
  context.fillStyle = "#4d4d4d";
  context.font = font(700, 22);
  context.fillText("DATE", textLeft, cardY + 22);
  context.fillStyle = "#171512";
  fitFont(context, "Saturday, December 19, 2026", textMax, 44, 24, 800);
  context.fillText("Saturday, December 19, 2026", textLeft, cardY + 48);
  context.fillStyle = "#4d4d4d";
  context.font = font(700, 22);
  context.fillText("VENUE", textLeft, cardY + 100);
  context.fillStyle = "#171512";
  fitFont(context, "Polytech Douala Amphitheater", textMax, 42, 22, 800);
  context.fillText("Polytech Douala Amphitheater", textLeft, cardY + 126);

  const pill = "Free · Registration required";
  context.font = font(700, 25);
  const pillWidth = context.measureText(pill).width + 32;
  roundedRect(context, textLeft, cardY + 192, pillWidth, 44, 22);
  context.fillStyle = "#f3efff";
  context.fill();
  context.fillStyle = "#6740ed";
  context.textBaseline = "middle";
  context.fillText(pill, textLeft + 16, cardY + 214);

  context.drawImage(assets.qr, qrX, qrY, qrSize, qrSize);
  context.fillStyle = "#171512";
  context.textAlign = "center";
  context.textBaseline = "top";
  context.font = font(700, 24);
  context.fillText("Scan to register", qrX + qrSize / 2, qrY + qrSize + 10);
  context.fillStyle = "#4d4d4d";
  context.font = font(500, 20);
  context.fillText("luma.com/spacexai-b7hw", qrX + qrSize / 2, qrY + qrSize + 38);

  context.fillStyle = "#141210";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = font(700, 24);
  context.fillText(EVENT_TITLE, CANVAS_WIDTH / 2, FOOTER_TEXT_Y);
}

export function BadgeStudio() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const assetsRef = useRef<LoadedAssets | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const photoRef = useRef<PhotoState | null>(null);
  const [name, setName] = useState(DEFAULT_NAME);
  const [photo, setPhoto] = useState<PhotoState | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [assetsReady, setAssetsReady] = useState(false);
  const [assetError, setAssetError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [dropActive, setDropActive] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadImage(grokMarkUrl),
      loadImage(spacexsiUrl),
      loadImage(grokUrl),
      loadImage(qrUrl),
    ])
      .then(([grokMark, spacexsiRaw, grok, qr]) => {
        if (cancelled) return;
        const spacexsi = processSpacexsiMark(spacexsiRaw, "light-background");
        const lockup: LockupImages = { grokMark, spacexsi };
        assetsRef.current = { lockup, blobs: extractGrokBlobs(grok), qr };
        setAssetsReady(true);
      })
      .catch(() => {
        if (!cancelled) setAssetError("Les éléments graphiques n'ont pas pu être chargés.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    photoRef.current = photo;
  }, [photo]);

  useEffect(
    () => () => {
      if (photoRef.current) URL.revokeObjectURL(photoRef.current.url);
    },
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const assets = assetsRef.current;
    if (!canvas || !assets) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    drawBadge(context, assets, name, photo, zoom, offset);
  }, [assetsReady, name, offset, photo, zoom]);

  function loadPhoto(file: File) {
    if (!file.type.startsWith("image/")) {
      setPhotoError("Choisissez une image PNG, JPEG ou WebP.");
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      if (photo) URL.revokeObjectURL(photo.url);
      setPhoto({ image, url });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setPhotoError("");
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      setPhotoError("Impossible de lire cette image.");
    };
    image.src = url;
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) loadPhoto(file);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDropActive(false);
    const file = event.dataTransfer.files[0];
    if (file) loadPhoto(file);
  }

  function canvasPoint(event: ReactPointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
    };
  }

  function onPointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!photo) return;
    const point = canvasPoint(event);
    if (!pointInPhoto(point)) return;
    dragRef.current = {
      pointerX: point.x,
      pointerY: point.y,
      originX: offset.x,
      originY: offset.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    if (!drag || !photo) return;
    const point = canvasPoint(event);
    setOffset(
      clampOffset(photo.image, zoom, {
        x: drag.originX + point.x - drag.pointerX,
        y: drag.originY + point.y - drag.pointerY,
      }),
    );
  }

  function endDrag(event: ReactPointerEvent<HTMLCanvasElement>) {
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function resetPhoto() {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }

  function removePhoto() {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
    resetPhoto();
    setPhotoError("");
  }

  function downloadBadge() {
    const canvas = canvasRef.current;
    const assets = assetsRef.current;
    if (!canvas || !assets) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    drawBadge(context, assets, name, photo, zoom, offset);
    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = "grok-bot-kratos-pay-badge.png";
    link.click();
  }

  const zoomLabel = `${zoom.toLocaleString("fr-FR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}×`;

  return (
    <main className="mx-auto w-full max-w-[1180px] px-4 py-8 text-foreground sm:px-6 lg:px-8">
      <header className="mb-8">
        <BrandLockup size="lg" className="max-w-4xl" />
        <p className="mt-3 max-w-4xl text-4xl font-extrabold tracking-tight sm:text-[3.15rem]">Meetup</p>
        <p className="mt-4 max-w-xl text-base text-ns-muted">
          Composez votre badge pour le meetup. Sans compte.
        </p>
        <div className="mt-8 max-w-5xl">
          <VaporCountdown targetDate={COUNTDOWN_TARGET} />
        </div>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,430px)]">
        <section className="grid gap-4">
          <article className="rounded-2xl border border-white/10 bg-[#1c1916] p-5">
            <h2 className="text-lg font-bold">1 · Nom</h2>
            <div className="mt-2 flex items-baseline justify-between gap-4">
              <p className="text-sm text-ns-muted">Il apparaît sous la photo, 30 caractères maximum.</p>
              <span className="text-sm tabular-nums">{name.length}/30</span>
            </div>
            <input
              value={name}
              maxLength={30}
              onChange={(event) => setName(event.target.value.slice(0, 30))}
              placeholder="Amina Nguemo"
              aria-label="Nom du participant"
              className="mt-3 w-full rounded-xl border border-white/10 bg-[#12100e] px-4 py-3 text-foreground"
            />
          </article>

          <article className="rounded-2xl border border-white/10 bg-[#1c1916] p-5">
            <h2 className="text-lg font-bold">2 · Photo</h2>
            <p className="mt-2 text-sm text-ns-muted">
              Ajoutez un portrait, puis glissez-le dans l'aperçu pour le recadrer.
            </p>
            <div
              onDragEnter={(event) => {
                event.preventDefault();
                setDropActive(true);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                setDropActive(true);
              }}
              onDragLeave={() => setDropActive(false)}
              onDrop={onDrop}
              className={`mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-dashed p-4 ${
                dropActive ? "border-violet bg-violet/10" : "border-white/15 bg-[#12100e]"
              }`}
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-xl border border-white/10 bg-[#2a2622] px-4 py-2.5 font-semibold"
              >
                Choisir une photo
              </button>
              <span className="text-sm text-ns-muted">ou déposez-la ici</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={onFileChange}
                className="sr-only"
              />
            </div>
            {photoError ? <p className="mt-3 text-sm text-[#8e2b2b]">{photoError}</p> : null}
            {photo ? (
              <div className="mt-4 grid gap-3">
                <label className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                  Zoom
                  <input
                    type="range"
                    min="1"
                    max="3"
                    step="0.01"
                    value={zoom}
                    onChange={(event) => {
                      const nextZoom = Number(event.target.value);
                      setZoom(nextZoom);
                      setOffset((current) => clampOffset(photo.image, nextZoom, current));
                    }}
                  />
                  <span className="tabular-nums">{zoomLabel}</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={resetPhoto}
                    disabled={zoom === 1 && offset.x === 0 && offset.y === 0}
                    className="rounded-xl border border-white/10 px-4 py-2"
                  >
                    Réinitialiser
                  </button>
                  <button type="button" onClick={removePhoto} className="rounded-xl border border-white/10 px-4 py-2">
                    Retirer
                  </button>
                </div>
              </div>
            ) : null}
          </article>

          <article className="rounded-2xl border border-white/10 bg-[#1c1916] p-5">
            <h2 className="text-lg font-bold">3 · Télécharger</h2>
            <p className="mt-2 text-sm text-ns-muted">
              Le PNG fait 1080 × 1350 pixels et reprend exactement l'aperçu.
            </p>
            <button
              type="button"
              onClick={downloadBadge}
              disabled={!assetsReady}
              className="mt-4 w-full rounded-xl bg-violet px-4 py-3.5 font-bold text-white hover:bg-[#5632d4]"
            >
              Télécharger le PNG
            </button>
            {assetError ? <p className="mt-3 text-sm text-[#8e2b2b]">{assetError}</p> : null}
            <a href={EVENT_URL} className="mt-3 inline-block text-sm font-semibold text-violet">
              Ouvrir la page d'inscription
            </a>
          </article>
        </section>

        <aside className="lg:sticky lg:top-5">
          <div className="mb-2 flex justify-between text-xs font-bold tracking-[0.08em]">
            <span>Aperçu</span>
            <span>1080 × 1350</span>
          </div>
          <div className="overflow-hidden rounded-2xl border border-[#ddd6ca] bg-paper shadow-[0_18px_46px_rgb(23_21_18_/_8%)]">
            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              aria-label="Aperçu du badge"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              className={`block h-auto w-full touch-none ${photo ? "cursor-grab active:cursor-grabbing" : ""}`}
            />
          </div>
        </aside>
      </div>

      <footer className="mt-12 border-t border-white/10 pt-6 pb-4 text-center">
        <BrandLockup size="md" className="justify-center" />
        <p className="mt-3 text-sm text-ns-muted">
          © 2026 · by <span className="font-semibold text-foreground">edzoa atangana</span>
        </p>
      </footer>
    </main>
  );
}
