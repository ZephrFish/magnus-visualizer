import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

function canvasContext(width: number, height = width) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

function makeRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function tile(context: CanvasRenderingContext2D, repeatX: number, repeatY: number, color: boolean) {
  const texture = new CanvasTexture(context.canvas);
  if (color) texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 8;
  return texture;
}

function periodicNoise(random: () => number, columns: number, rows: number) {
  const values = Array.from({ length: columns * rows }, () => random() - 0.5);
  const sample = (x: number, y: number) => values[(y % rows) * columns + x % columns];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (u: number, v: number) => {
    const x = Math.floor(u * columns);
    const y = Math.floor(v * rows);
    const tx = smooth(u * columns - x);
    const ty = smooth(v * rows - y);
    const top = sample(x, y) * (1 - tx) + sample(x + 1, y) * tx;
    const bottom = sample(x, y + 1) * (1 - tx) + sample(x + 1, y + 1) * tx;
    return top * (1 - ty) + bottom * ty;
  };
}

export function magpadSurfaceTextures(material: 'leatherette' | 'microsuede' | 'nanogen', width: number, depth: number) {
  const size = 256;
  const color = canvasContext(size);
  const height = canvasContext(size);
  if (!color || !height) return undefined;

  const colorPixels = color.createImageData(size, size);
  const heightPixels = height.createImageData(size, size);
  const random = makeRandom(391);
  const grid = material === 'nanogen' ? 33 : 22;
  const cells = Array.from({ length: grid * grid }, () => ({
    x: 0.13 + random() * 0.74,
    y: 0.13 + random() * 0.74,
    lift: random() - 0.5,
  }));
  const nap = periodicNoise(random, 92, 38);
  const patches = periodicNoise(random, 13, 15);
  const undertone = periodicNoise(random, 4, 5);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      let shade: number;
      let relief: number;
      if (material !== 'microsuede') {
        const px = u * grid + 0.16 * Math.sin(2 * Math.PI * (u * 9 + v * 11));
        const py = v * grid + 0.15 * Math.cos(2 * Math.PI * (u * 8 - v * 13));
        const ix = Math.floor(px);
        const iy = Math.floor(py);
        let nearest = Infinity;
        let second = Infinity;
        let cellLift = 0;
        for (let cy = iy - 1; cy <= iy + 1; cy++) {
          for (let cx = ix - 1; cx <= ix + 1; cx++) {
            const cell = cells[((cy + grid) % grid) * grid + ((cx + grid) % grid)];
            const dx = px - cx - cell.x;
            const dy = py - cy - cell.y;
            const distance = dx * dx + dy * dy;
            if (distance < nearest) {
              second = nearest;
              nearest = distance;
              cellLift = cell.lift;
            } else if (distance < second) {
              second = distance;
            }
          }
        }
        const surface = 1 - Math.exp(-8 * (second - nearest));
        shade = material === 'nanogen' ? 228 + 17 * surface + 5 * cellLift + 5 * random() :
          201 + 43 * surface + 12 * cellLift + 5 * random();
        relief = 90 + 95 * surface + 16 * cellLift + 12 * random();
      } else {
        const directionalNoise = nap(u, v);
        const mottling = 11 * patches(u, v) + 12 * undertone(u, v);
        const fiber = random() - 0.5;
        shade = 231 + mottling + 25 * directionalNoise + 32 * fiber;
        relief = 127 + 12 * directionalNoise + 42 * fiber;
      }
      const offset = (y * size + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        colorPixels.data[offset + channel] = shade;
        heightPixels.data[offset + channel] = relief;
      }
      colorPixels.data[offset + 3] = heightPixels.data[offset + 3] = 255;
    }
  }
  color.putImageData(colorPixels, 0, 0);
  height.putImageData(heightPixels, 0, 0);
  const tileSize = material === 'microsuede' ? 128 : 42;
  return {
    color: tile(color, width / tileSize, depth / tileSize, true),
    height: tile(height, width / tileSize, depth / tileSize, false),
  };
}

export function magpadStitchTexture(color: string, span: number) {
  const context = canvasContext(64, 16);
  if (!context) return undefined;
  context.lineCap = 'round';
  context.strokeStyle = '#181a1c';
  context.lineWidth = 11;
  const stitch = () => {
    context.beginPath();
    context.moveTo(9, 8);
    context.lineTo(55, 8);
    context.stroke();
  };
  stitch();
  context.strokeStyle = color;
  context.lineWidth = 6;
  stitch();
  return tile(context, span / 3.6, 1, true);
}

function emblem(context: CanvasRenderingContext2D, x: number, y: number, size: number) {
  // Redrawn geometric emblem for the marking on the modeled product.
  const facets = [
    [[0, 0], [1, 0], [0.5, 0.38]],
    [[0, 0.08], [0.46, 0.44], [0.46, 1]],
    [[1, 0.08], [0.54, 0.44], [0.54, 1]],
  ];
  for (const [first, ...rest] of facets) {
    context.beginPath();
    context.moveTo(x + first[0] * size, y + first[1] * size);
    for (const [u, v] of rest) context.lineTo(x + u * size, y + v * size);
    context.closePath();
    context.fill();
  }
}

export function magpadMarkTexture(mark: 'secretlab' | 'magnus', color: string) {
  const context = canvasContext(mark === 'secretlab' ? 768 : 1024, 240);
  if (!context) return undefined;
  const { width } = context.canvas;
  context.fillStyle = color;
  context.textBaseline = 'alphabetic';
  const word = (letters: string, left: number, baseline: number, span: number) => {
    context.save();
    context.translate(left, baseline);
    context.scale(span / context.measureText(letters).width, 1);
    context.fillText(letters, 0, 0);
    context.restore();
  };
  if (mark === 'secretlab') {
    emblem(context, 12, 13, 208);
    context.font = '900 111px sans-serif';
    word('SECRET', 235, 102, 514);
    word('LAB', width - 299, 198, 280);
    context.clearRect(236, 64, 513, 7);
  } else {
    emblem(context, 19, 28, 182);
    context.font = '700 154px sans-serif';
    context.translate(233, 0);
    context.transform(1, 0, -0.20, 1, 25, 0);
    word('MAGNUS', 0, 175, 765);
  }
  const texture = new CanvasTexture(context.canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
