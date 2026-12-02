type Sprite = HTMLCanvasElement;

function blobKey(r: number, g: number, b: number, a: number) {
  if (a < 16) return null;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sat = max - min;
  if (max < 50) return "black";
  if (sat < 30 && max > 160) return "eye";
  if (sat < 32) return "gray";
  let hue: number;
  if (max === r) hue = ((g - b) / sat) % 6;
  else if (max === g) hue = (b - r) / sat + 2;
  else hue = (r - g) / sat + 4;
  hue *= 60;
  if (hue < 0) hue += 360;
  if (hue < 20 || hue >= 345) return "red";
  if (hue < 45) return "orange";
  if (hue < 70) return "yellow";
  if (hue < 160) return "green";
  if (hue < 200) return "cyan";
  if (hue < 255) return "blue";
  if (hue < 290) return "purple";
  return "pink";
}

function nearBody(body: Uint8Array, width: number, height: number, x: number, y: number) {
  for (let dy = -2; dy <= 2; dy += 1) {
    for (let dx = -2; dx <= 2; dx += 1) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (body[ny * width + nx]) return true;
    }
  }
  return false;
}

export function extractGrokBlobs(image: HTMLImageElement): Sprite[] {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
  const sourceContext = source.getContext("2d", { willReadFrequently: true });
  if (!sourceContext) return [];
  sourceContext.drawImage(image, 0, 0);
  const imageData = sourceContext.getImageData(0, 0, width, height);
  const pixels = imageData.data;
  const keys = new Array<string | null>(width * height);

  for (let index = 0; index < width * height; index += 1) {
    const offset = index * 4;
    keys[index] = blobKey(pixels[offset], pixels[offset + 1], pixels[offset + 2], pixels[offset + 3]);
  }

  const seen = new Uint8Array(width * height);
  const sprites: Sprite[] = [];
  const directions = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (let start = 0; start < width * height; start += 1) {
    const key = keys[start];
    if (!key || key === "eye" || seen[start]) continue;
    const queue = [start];
    seen[start] = 1;
    const members: number[] = [];
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      const point = queue[cursor];
      members.push(point);
      const x = point % width;
      const y = Math.floor(point / width);
      for (const [dx, dy] of directions) {
        const nextX = x + dx;
        const nextY = y + dy;
        if (nextX < 0 || nextY < 0 || nextX >= width || nextY >= height) continue;
        const next = nextY * width + nextX;
        if (seen[next] || keys[next] !== key) continue;
        seen[next] = 1;
        queue.push(next);
      }
    }
    if (members.length < 700) continue;

    const body = new Uint8Array(width * height);
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    for (const point of members) {
      body[point] = 1;
      const x = point % width;
      const y = Math.floor(point / width);
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }

    const pad = 3;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(width - 1, maxX + pad);
    maxY = Math.min(height - 1, maxY + pad);
    const spriteWidth = maxX - minX + 1;
    const spriteHeight = maxY - minY + 1;
    const sprite = document.createElement("canvas");
    sprite.width = spriteWidth;
    sprite.height = spriteHeight;
    const spriteContext = sprite.getContext("2d");
    if (!spriteContext) continue;
    const output = spriteContext.createImageData(spriteWidth, spriteHeight);

    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const point = y * width + x;
        const alpha = pixels[point * 4 + 3];
        if (!alpha) continue;
        const keep = body[point] === 1 || nearBody(body, width, height, x, y);
        if (!keep || (keys[point] && keys[point] !== key && keys[point] !== "eye")) continue;
        const target = ((y - minY) * spriteWidth + (x - minX)) * 4;
        const origin = point * 4;
        output.data[target] = pixels[origin];
        output.data[target + 1] = pixels[origin + 1];
        output.data[target + 2] = pixels[origin + 2];
        output.data[target + 3] = pixels[origin + 3];
      }
    }
    spriteContext.putImageData(output, 0, 0);
    sprites.push(sprite);
  }

  return sprites;
}
