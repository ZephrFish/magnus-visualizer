import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';

export const wallpaperName = 'MAGNUS waves';
let wallpaper: DataTexture | undefined;

// Bake the two waves once. The display UVs start at the bottom, so row zero
// represents the lower edge in both Three.js and the exported glTF.
export function monitorWallpaper(): DataTexture {
  if (wallpaper) return wallpaper;
  const width = 1024;
  const height = 512;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const color = new Color();
  for (let x = 0; x < width; x++) {
    const angle = ((x + 0.5) / width) * 2 * Math.PI;
    const first = 0.18 * Math.sin(angle);
    const second = -0.13 * Math.sin(angle) - 0.04 * Math.cos(angle);
    for (let row = 0; row < height; row++) {
      const y = (row + 0.5) / height - 0.5;
      const a = Math.abs(y - first);
      const b = Math.abs(y - second);
      const glow = Math.exp(-13 * a) + 0.65 * Math.exp(-15 * b);
      const line = Math.exp(-160 * a) + 0.6 * Math.exp(-120 * b);
      color.setRGB(
        0.004 + 0.045 * glow + 0.44 * line,
        0.011 + 0.23 * glow + 0.65 * line,
        0.024 + 0.55 * glow + 0.82 * line,
      ).convertLinearToSRGB();
      const offset = (row * width + x) * 4;
      pixels[offset] = color.r * 255;
      pixels[offset + 1] = color.g * 255;
      pixels[offset + 2] = color.b * 255;
      pixels[offset + 3] = 255;
    }
  }
  wallpaper = new DataTexture(new Uint8Array(pixels.buffer), width, height);
  wallpaper.name = wallpaperName;
  wallpaper.colorSpace = SRGBColorSpace;
  wallpaper.magFilter = LinearFilter;
  wallpaper.minFilter = LinearMipmapLinearFilter;
  wallpaper.generateMipmaps = true;
  wallpaper.needsUpdate = true;
  return wallpaper;
}
