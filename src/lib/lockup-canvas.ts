import { drawKratos } from "@/marks";

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

function spacexsiDimensions(source: CanvasImageSource) {
  if (source instanceof HTMLImageElement) {
    return {
      width: source.naturalWidth,
      height: Math.max(1, source.naturalHeight),
    };
  }
  if (source instanceof HTMLCanvasElement) {
    return { width: source.width, height: Math.max(1, source.height) };
  }
  return { width: 1, height: 1 };
}

export type LockupImages = {
  grokMark: HTMLImageElement;
  spacexsi: CanvasImageSource;
};

function font(weight: number, size: number) {
  return `${weight} ${size}px ${FONT}`;
}

export function measureLockupWidth(
  context: CanvasRenderingContext2D,
  assets: LockupImages,
  fontSize: number,
): number {
  const grokMarkSize = Math.round(fontSize * 1.05);
  const crossHeight = Math.round(fontSize * 0.95);
  const kratosSize = Math.round(fontSize * 0.82);
  const { width: sxW, height: sxH } = spacexsiDimensions(assets.spacexsi);
  const crossWidth = (sxW / sxH) * crossHeight;
  const gap = Math.round(fontSize * 0.38);

  context.font = font(650, fontSize);
  const grokW = context.measureText("Grok Bot").width;
  const payW = context.measureText("Kratos Pay").width;

  return grokMarkSize + gap + grokW + gap + crossWidth + gap + kratosSize + gap + payW;
}

function drawLockupLine(
  context: CanvasRenderingContext2D,
  assets: LockupImages,
  centerX: number,
  centerY: number,
  fontSize: number,
) {
  const grokMarkSize = Math.round(fontSize * 1.05);
  const crossHeight = Math.round(fontSize * 0.95);
  const kratosSize = Math.round(fontSize * 0.82);
  const { width: sxW, height: sxH } = spacexsiDimensions(assets.spacexsi);
  const crossWidth = (sxW / sxH) * crossHeight;
  const gap = Math.round(fontSize * 0.38);
  const total = measureLockupWidth(context, assets, fontSize);

  let x = centerX - total / 2;
  context.textBaseline = "middle";
  context.textAlign = "left";
  context.fillStyle = "#141210";

  context.drawImage(
    assets.grokMark,
    x,
    centerY - grokMarkSize / 2,
    grokMarkSize,
    grokMarkSize,
  );
  x += grokMarkSize + gap;

  context.font = font(650, fontSize);
  context.fillText("Grok Bot", x, centerY);
  x += context.measureText("Grok Bot").width + gap;

  context.drawImage(
    assets.spacexsi,
    x,
    centerY - crossHeight / 2,
    crossWidth,
    crossHeight,
  );
  x += crossWidth + gap;

  drawKratos(context, x, centerY - kratosSize / 2, kratosSize);
  x += kratosSize + gap;

  context.font = font(650, fontSize);
  context.fillText("Kratos Pay", x, centerY);
}

/** Vertical span (px) occupied by a single lockup row. */
export function lockupRowHeight(fontSize: number): number {
  return Math.round(fontSize * 1.12);
}

export function drawLockup(
  context: CanvasRenderingContext2D,
  assets: LockupImages,
  centerX: number,
  centerY: number,
  fontSize: number,
  maxWidth = Infinity,
) {
  const rowHeight = lockupRowHeight(fontSize);
  const gap = Math.round(fontSize * 0.38);
  const grokMarkSize = Math.round(fontSize * 1.05);
  const crossHeight = Math.round(fontSize * 0.95);
  const kratosSize = Math.round(fontSize * 0.82);
  const { width: sxW, height: sxH } = spacexsiDimensions(assets.spacexsi);
  const crossWidth = (sxW / sxH) * crossHeight;

  context.font = font(650, fontSize);
  const grokW = context.measureText("Grok Bot").width;
  const payW = context.measureText("Kratos Pay").width;
  const brandRow =
    grokMarkSize + gap + grokW + gap + crossWidth + gap + kratosSize + gap + payW;

  if (brandRow <= maxWidth) {
    drawLockupLine(context, assets, centerX, centerY, fontSize);
    return;
  }

  const rowGap = Math.round(fontSize * 0.28);
  const topY = centerY - (rowHeight + rowGap) / 2;
  const bottomY = centerY + (rowHeight + rowGap) / 2;

  const firstRowWidth = grokMarkSize + gap + grokW + gap + crossWidth;
  let x = centerX - firstRowWidth / 2;
  context.textBaseline = "middle";
  context.textAlign = "left";
  context.fillStyle = "#141210";

  context.drawImage(
    assets.grokMark,
    x,
    topY - grokMarkSize / 2,
    grokMarkSize,
    grokMarkSize,
  );
  x += grokMarkSize + gap;
  context.font = font(650, fontSize);
  context.fillText("Grok Bot", x, topY);
  x += grokW + gap;
  context.drawImage(
    assets.spacexsi,
    x,
    topY - crossHeight / 2,
    crossWidth,
    crossHeight,
  );

  const secondRowWidth = kratosSize + gap + payW;
  x = centerX - secondRowWidth / 2;
  drawKratos(context, x, bottomY - kratosSize / 2, kratosSize);
  x += kratosSize + gap;
  context.font = font(650, fontSize);
  context.fillText("Kratos Pay", x, bottomY);
}