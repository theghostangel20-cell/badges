"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

const FLOATS = 6;
const MAX_GRAINS = 2500;
const SAMPLE_STRIDE = 3;
const SPRING_K = 90;
const ZETA = 0.55;
const DRAG = 0.92;
const DT_MAX = 0.032;
const FIELD_SCALE = 0.008;
const CURL_EPS = 0.75;
const PAD_X = 40;
const PAD_TOP = 110;
const PAD_BOTTOM = 20;
const DIGIT_COUNT = 8;

type VaporCountdownProps = {
  targetDate: string;
};

type Point = {
  x: number;
  y: number;
};

type Grain = Point & {
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  alpha: number;
  radius: number;
  digitIndex: number;
  state: "bound" | "incoming" | "outgoing";
  bornAt: number;
  seed: number;
};

type Layout = {
  width: number;
  height: number;
  canvasWidth: number;
  canvasHeight: number;
  dpr: number;
};

function hash2(x: number, y: number) {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return value - Math.floor(value);
}

function vnoise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  const top = a + (b - a) * ux;
  const bottom = c + (d - c) * ux;
  return top + (bottom - top) * uy;
}

function noise2(x: number, y: number) {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let normalizer = 0;
  for (let octave = 0; octave < FLOATS; octave += 1) {
    value += vnoise(x * frequency, y * frequency) * amplitude;
    normalizer += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return value / normalizer;
}

function curlAt(x: number, y: number, time: number) {
  const sx = x * FIELD_SCALE;
  const sy = y * FIELD_SCALE - time * 0.08;
  const x0 = noise2(sx - CURL_EPS, sy);
  const x1 = noise2(sx + CURL_EPS, sy);
  const y0 = noise2(sx, sy - CURL_EPS);
  const y1 = noise2(sx, sy + CURL_EPS);
  return {
    x: (y1 - y0) / (2 * CURL_EPS),
    y: -(x1 - x0) / (2 * CURL_EPS),
  };
}

function remainingDigits(targetDate: string) {
  const remaining = Math.max(0, new Date(targetDate).getTime() - Date.now());
  const days = Math.min(99, Math.floor(remaining / 86_400_000));
  const hours = Math.floor((remaining % 86_400_000) / 3_600_000);
  const minutes = Math.floor((remaining % 3_600_000) / 60_000);
  const seconds = Math.floor((remaining % 60_000) / 1_000);
  return [days, hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join("");
}

function cellMetrics(width: number) {
  const groupGap = Math.max(12, Math.min(34, width * 0.035));
  const digitGap = Math.max(2, Math.min(7, width * 0.008));
  const cellWidth = (width - groupGap * 3 - digitGap * 4) / DIGIT_COUNT;
  return { groupGap, digitGap, cellWidth };
}

function cellLeft(index: number, width: number) {
  const { groupGap, digitGap, cellWidth } = cellMetrics(width);
  const group = Math.floor(index / 2);
  const withinGroup = index % 2;
  return (
    group * (cellWidth * 2 + digitGap + groupGap) +
    withinGroup * (cellWidth + digitGap)
  );
}

function rasterDigit(
  digit: string,
  index: number,
  layout: Layout,
  offscreen: HTMLCanvasElement,
) {
  const { cellWidth } = cellMetrics(layout.width);
  const rasterWidth = Math.max(1, Math.ceil(cellWidth));
  const rasterHeight = Math.max(1, Math.ceil(layout.height));
  offscreen.width = rasterWidth;
  offscreen.height = rasterHeight;
  const context = offscreen.getContext("2d", { willReadFrequently: true });
  if (!context) return [];

  context.clearRect(0, 0, rasterWidth, rasterHeight);
  const fontSize = Math.min(rasterHeight * 0.92, rasterWidth * 1.48);
  context.fillStyle = "#000";
  context.font = `700 ${fontSize}px "Cascadia Mono", "SFMono-Regular", Consolas, monospace`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(digit, rasterWidth / 2, rasterHeight * 0.51);

  const pixels = context.getImageData(0, 0, rasterWidth, rasterHeight).data;
  const points: Point[] = [];
  const originX = PAD_X + cellLeft(index, layout.width);
  const originY = PAD_TOP;

  for (let y = 0; y < rasterHeight; y += SAMPLE_STRIDE) {
    for (let x = 0; x < rasterWidth; x += SAMPLE_STRIDE) {
      const alpha = pixels[(y * rasterWidth + x) * 4 + 3];
      if (alpha > 92) points.push({ x: originX + x, y: originY + y });
    }
  }
  return points;
}

function selectPoints(points: Point[], limit: number) {
  if (points.length <= limit) return points;
  const selected: Point[] = [];
  const step = points.length / limit;
  for (let index = 0; index < limit; index += 1) {
    selected.push(points[Math.floor(index * step)]);
  }
  return selected;
}

export function VaporCountdown({ targetDate }: VaporCountdownProps) {
  const [digits, setDigits] = useState(() => remainingDigits(targetDate));
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const grainsRef = useRef<Grain[]>([]);
  const layoutRef = useRef<Layout | null>(null);
  const currentDigitsRef = useRef(digits);
  const renderedDigitsRef = useRef("");
  const reducedMotionRef = useRef(false);
  const animationRef = useRef<number | null>(null);
  const lastFrameRef = useRef(0);

  useEffect(() => {
    const update = () => setDigits(remainingDigits(targetDate));
    update();
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [targetDate]);

  const updateSceneRef = useRef<(nextDigits: string, force?: boolean) => void>(
    () => undefined,
  );

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const offscreen = document.createElement("canvas");

    const updateScene = (nextDigits: string, force = false) => {
      const layout = layoutRef.current;
      if (!layout || nextDigits.length !== DIGIT_COUNT || reducedMotionRef.current) {
        return;
      }

      const now = performance.now();
      const previous = renderedDigitsRef.current;
      const targetSets = Array.from({ length: DIGIT_COUNT }, (_, index) =>
        rasterDigit(nextDigits[index], index, layout, offscreen),
      );

      if (force || previous.length !== DIGIT_COUNT) {
        const nextGrains: Grain[] = [];
        const perDigitLimit = Math.floor(MAX_GRAINS / (DIGIT_COUNT * 2));
        targetSets.forEach((targetSet, digitIndex) => {
          selectPoints(targetSet, perDigitLimit).forEach((point, pointIndex) => {
            const seed = hash2(digitIndex * 97 + pointIndex, point.x + point.y);
            nextGrains.push({
              x: point.x + (seed - 0.5) * 44,
              y: point.y + 26 + hash2(pointIndex, digitIndex) * 46,
              tx: point.x,
              ty: point.y,
              vx: 0,
              vy: -8 * seed,
              alpha: 0.2 + seed * 0.35,
              radius: 0.85 + seed * 0.9,
              digitIndex,
              state: "incoming",
              bornAt: now,
              seed,
            });
          });
        });
        grainsRef.current = nextGrains;
        renderedDigitsRef.current = nextDigits;
        return;
      }

      const grains = grainsRef.current;
      for (let digitIndex = 0; digitIndex < DIGIT_COUNT; digitIndex += 1) {
        if (previous[digitIndex] === nextDigits[digitIndex]) continue;
        grains.forEach((grain) => {
          if (grain.digitIndex === digitIndex && grain.state !== "outgoing") {
            grain.state = "outgoing";
            grain.bornAt = now;
            grain.vx += (grain.seed - 0.5) * 22;
            grain.vy -= 20 + grain.seed * 24;
          }
        });

        const perDigitLimit = Math.floor(MAX_GRAINS / (DIGIT_COUNT * 2));
        selectPoints(targetSets[digitIndex], perDigitLimit).forEach(
          (point, pointIndex) => {
            const seed = hash2(digitIndex * 131 + pointIndex, point.x - point.y);
            grains.push({
              x: point.x + (seed - 0.5) * 58,
              y: point.y + 30 + hash2(pointIndex + 17, digitIndex) * 58,
              tx: point.x,
              ty: point.y,
              vx: (seed - 0.5) * 12,
              vy: -5,
              alpha: 0.06,
              radius: 0.85 + seed * 0.9,
              digitIndex,
              state: "incoming",
              bornAt: now,
              seed,
            });
          },
        );
      }

      if (grains.length > MAX_GRAINS) {
        const outgoing = grains.filter((grain) => grain.state === "outgoing");
        const bound = grains.filter((grain) => grain.state !== "outgoing");
        grainsRef.current = [
          ...outgoing.slice(Math.max(0, outgoing.length - (MAX_GRAINS - bound.length))),
          ...bound,
        ].slice(-MAX_GRAINS);
      }
      renderedDigitsRef.current = nextDigits;
    };

    updateSceneRef.current = updateScene;

    const resize = () => {
      const rect = stage.getBoundingClientRect();
      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);
      const canvasWidth = width + PAD_X * 2;
      const canvasHeight = height + PAD_TOP + PAD_BOTTOM;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(canvasWidth * dpr);
      canvas.height = Math.round(canvasHeight * dpr);
      canvas.style.width = `${canvasWidth}px`;
      canvas.style.height = `${canvasHeight}px`;
      layoutRef.current = { width, height, canvasWidth, canvasHeight, dpr };
      updateScene(currentDigitsRef.current, true);
    };

    const drawFrame = (timestamp: number) => {
      const layout = layoutRef.current;
      const context = canvas.getContext("2d");
      if (!layout || !context || reducedMotionRef.current) {
        animationRef.current = null;
        return;
      }

      const elapsed = lastFrameRef.current
        ? (timestamp - lastFrameRef.current) / 1_000
        : 1 / 60;
      const dt = Math.min(DT_MAX, Math.max(1 / 240, elapsed));
      lastFrameRef.current = timestamp;
      const damping = 2 * ZETA * Math.sqrt(SPRING_K);
      const drag = Math.pow(DRAG, dt * 60);
      const time = timestamp / 1_000;

      context.setTransform(layout.dpr, 0, 0, layout.dpr, 0, 0);
      context.clearRect(0, 0, layout.canvasWidth, layout.canvasHeight);
      context.fillStyle = "#f4f1ea";

      const surviving: Grain[] = [];
      grainsRef.current.forEach((grain) => {
        if (grain.state === "outgoing") {
          const curl = curlAt(grain.x, grain.y, time);
          grain.vx += curl.x * 165 * dt;
          grain.vy += (-36 + curl.y * 150) * dt;
          grain.alpha -= dt * 0.58;
        } else {
          const ax = SPRING_K * (grain.tx - grain.x) - damping * grain.vx;
          const ay = SPRING_K * (grain.ty - grain.y) - damping * grain.vy;
          grain.vx += ax * dt;
          grain.vy += ay * dt;
          grain.vx *= drag;
          grain.vy *= drag;
          grain.alpha += (1 - grain.alpha) * Math.min(1, dt * 5.5);
          if (
            grain.state === "incoming" &&
            Math.abs(grain.tx - grain.x) + Math.abs(grain.ty - grain.y) < 1.5
          ) {
            grain.state = "bound";
          }
        }

        grain.x += grain.vx * dt;
        grain.y += grain.vy * dt;
        if (grain.alpha <= 0.01 || grain.y < -20) return;
        surviving.push(grain);
        context.globalAlpha = Math.max(0, Math.min(1, grain.alpha));
        context.beginPath();
        context.arc(grain.x, grain.y, grain.radius, 0, Math.PI * 2);
        context.fill();
      });

      context.globalAlpha = 1;
      grainsRef.current = surviving;
      animationRef.current = requestAnimationFrame(drawFrame);
    };

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const applyMotionPreference = () => {
      reducedMotionRef.current = motionQuery.matches;
      if (motionQuery.matches) {
        if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
        const context = canvas.getContext("2d");
        context?.clearRect(0, 0, canvas.width, canvas.height);
      } else {
        resize();
        lastFrameRef.current = 0;
        if (animationRef.current === null) {
          animationRef.current = requestAnimationFrame(drawFrame);
        }
      }
    };

    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    motionQuery.addEventListener("change", applyMotionPreference);
    applyMotionPreference();

    return () => {
      observer.disconnect();
      motionQuery.removeEventListener("change", applyMotionPreference);
      if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    currentDigitsRef.current = digits;
    updateSceneRef.current(digits);
  }, [digits]);

  const groups = Array.from({ length: 4 }, (_, index) =>
    digits.slice(index * 2, index * 2 + 2),
  );
  const labels = ["Jours", "Heures", "Minutes", "Secondes"];

  return (
    <div className="vapor-countdown">
      <div ref={stageRef} className="vapor-countdown__stage">
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="vapor-countdown__canvas"
          style={{ left: -PAD_X, top: -PAD_TOP }}
        />
        <time
          dateTime={targetDate}
          aria-label={`${groups[0]} jours, ${groups[1]} heures, ${groups[2]} minutes et ${groups[3]} secondes`}
          className="vapor-countdown__digits"
        >
          {groups.map((group, index) => (
            <span key={`${labels[index]}-${index}`} className="vapor-countdown__digit">
              {group}
            </span>
          ))}
        </time>
      </div>
      <div aria-hidden="true" className="vapor-countdown__labels">
        {labels.map((label) => (
          <span key={label} className="vapor-countdown__digit">
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
