import { ergoArchGeometry, ergoArchSpec } from './ergoArch';
import { curveDepth, headOffset, type Monitor } from './monitors';
import type { Point } from './setup';

// Logitech setup guides, dimensions incl. clip (mm), mass (g), captive lead (mm).
// The open hinge changes the installed depth. C920s body dimensions are estimated
// from the front elevation on p. 3. Brio 500 publishes a separate body size.
export const webcams = {
  brio500: {
    name: 'Logitech Brio 500', width: 110, height: 51.5, depth: 45, mass: 121,
    bodyHeight: 31.5, bodyDepth: 31.5, clipWidth: 45.8, cable: 1500, usb: 'USB-C',
    source: 'https://www.logitech.com/assets/66219/4/brio-500.pdf#page=10',
  },
  c920s: {
    name: 'Logitech C920s', width: 94, height: 43.3, depth: 71, mass: 162,
    bodyHeight: 30, bodyDepth: 28, clipWidth: 46, cable: 1500, usb: 'USB-A',
    source: 'https://www.logitech.com/assets/65985/2/c920s-web-qsg.pdf',
  },
} as const;
export type WebcamId = keyof typeof webcams;
export function isWebcam(id: unknown): id is WebcamId {
  return typeof id === 'string' && Object.hasOwn(webcams, id);
}

// Secretlab ErgoArch assembly guide p. 5. The magnetic saddle carries
// the webcam's own clip. Ridge dimensions and clip contacts are estimates.
export const adapter = { limit: 165, width: 52, depth: 18, rise: 22 };
export function webcamFit(screen: Monitor, id: WebcamId, lightHeight: number) {
  const spec = webcams[id];
  const light = ergoArchGeometry(screen, lightHeight).light;
  const back = headOffset - curveDepth(screen.offsetX, screen.radius);
  const seat: Point = [0, light[1] + ergoArchSpec.diameter / 2 + adapter.rise, light[2] + adapter.depth / 2];
  const gap = adapter.depth;
  const centerY = spec.height - spec.bodyHeight / 2 - 6;
  const hinge = Math.max(gap + 6, spec.depth - spec.bodyDepth / 2 - 4);
  const outlet: Point = [0, centerY, -spec.bodyDepth / 2];
  return { seat, gap, centerY, hinge, outlet, back };
}
