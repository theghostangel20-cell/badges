const NEAR_BLACK = { r: 20, g: 18, b: 16 } as const;
const LIGHT_BACKGROUND_CUTOFF = 198;

export type SpacexsiMarkMode = "light-background" | "dark-background";

/**
 * Black X on a light JPEG: removes the pale backdrop, keeps only the mark.
 */
export function processSpacexsiMark(
  image: HTMLImageElement,
  mode: SpacexsiMarkMode,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) return canvas;

  context.drawImage(image, 0, 0);
  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  const { width, height } = imageData;
  const pixels = imageData.data;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const r = pixels[index]!;
      const g = pixels[index + 1]!;
      const b = pixels[index + 2]!;
      const luminance = Math.max(r, g, b);

      if (luminance >= LIGHT_BACKGROUND_CUTOFF) {
        pixels[index + 3] = 0;
        continue;
      }

      const markStrength = (LIGHT_BACKGROUND_CUTOFF - luminance) / LIGHT_BACKGROUND_CUTOFF;
      pixels[index + 3] = Math.min(255, Math.round(markStrength * 255));

      if (mode === "light-background") {
        pixels[index] = NEAR_BLACK.r;
        pixels[index + 1] = NEAR_BLACK.g;
        pixels[index + 2] = NEAR_BLACK.b;
      } else {
        pixels[index] = 255;
        pixels[index + 1] = 255;
        pixels[index + 2] = 255;
      }
    }
  }

  context.putImageData(imageData, 0, 0);
  return canvas;
}

export function spacexsiMarkDataUrl(image: HTMLImageElement, mode: SpacexsiMarkMode): string {
  return processSpacexsiMark(image, mode).toDataURL("image/png");
}