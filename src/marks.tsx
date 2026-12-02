/** Kratos Pay mark. Paths already traced in _paths.txt; viewBox matches the 240×240 source. */
export const KRATOS_VIEW = 240;

const NAVY =
  "M 184.5 6.0 L 175.0 10.5 L 71.5 116.0 L 52.5 133.0 L 49.5 142.0 L 52.5 149.0 L 59.0 155.5 L 68.0 157.5 L 76.0 153.5 L 86.0 143.5 L 101.0 132.5 L 105.0 131.5 L 110.0 133.5 L 173.5 196.0 L 208.0 233.5 L 213.5 213.0 L 213.5 196.0 L 208.5 182.0 L 204.5 176.0 L 147.5 120.0 L 138.5 106.0 L 138.5 100.0 L 144.5 90.0 L 207.5 26.0 L 206.5 15.0 L 201.0 8.5 L 195.0 5.5 L 185.0 5.5 Z";

const GOLD =
  "M 97.5 8.0 L 84.0 10.5 L 70.0 18.5 L 52.5 37.0 L 39.5 55.0 L 28.5 80.0 L 25.5 95.0 L 25.5 110.0 L 32.0 117.5 L 41.0 115.5 L 130.5 25.0 L 134.5 19.0 L 137.5 12.0 L 137.0 8.5 L 98.0 7.5 Z";

const BLUE =
  "M 72.5 179.0 L 35.0 179.5 L 29.5 183.0 L 28.5 192.0 L 31.5 204.0 L 37.5 215.0 L 45.0 222.5 L 56.0 227.5 L 67.0 229.5 L 158.0 229.5 L 148.5 216.0 L 128.0 195.5 L 111.0 181.5 L 73.0 178.5 Z";

let navyPath: Path2D | null = null;
let goldPath: Path2D | null = null;
let bluePath: Path2D | null = null;

export function drawKratos(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
) {
  if (!navyPath || !goldPath || !bluePath) {
    navyPath = new Path2D(NAVY);
    goldPath = new Path2D(GOLD);
    bluePath = new Path2D(BLUE);
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / KRATOS_VIEW, size / KRATOS_VIEW);
  ctx.fillStyle = "#111B28";
  ctx.fill(navyPath);
  ctx.fillStyle = "#F3B622";
  ctx.fill(goldPath);
  ctx.fillStyle = "#476DB2";
  ctx.fill(bluePath);
  ctx.restore();
}

export function GrokMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="#141210" />
    </svg>
  );
}

export function KratosMark({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${KRATOS_VIEW} ${KRATOS_VIEW}`}
      aria-hidden="true"
    >
      <path fill="#111B28" d={NAVY} />
      <path fill="#F3B622" d={GOLD} />
      <path fill="#476DB2" d={BLUE} />
    </svg>
  );
}
