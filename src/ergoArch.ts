import { curveDepth, headOffset, screenSize, type Monitor } from './monitors';
import type { Point } from './setup';

export const ergoArchSpec = {
  name: 'ErgoArch Monitor Light Bar',
  length: 463,
  heightTravel: 100,
  diameter: 23,
  baseWidth: 98,
  baseHeight: 78,
  minHeight: 179,
  maxHeight: 435,
  reach: 316.4,
  product: 'https://secretlab.co/products/ergoarch-monitor-light-bar',
  manual: 'https://assets.secretlab.co/assets/secretlab-ergoarch-monitor-light-bar-add-on-assembly-guide-en.pdf',
} as const;

export function ergoArchScreenIndex(screens: Monitor[], rigs: { pivot: Point }[]) {
  return rigs.reduce((best, rig, index) => {
    if (screens[index].laptop) return best;
    return best < 0 || rig.pivot[1] > rigs[best].pivot[1] ? index : best;
  }, -1);
}

// The base follows the VESA head. The default hinge pose is estimated from
// the assembly drawing and uses the screen envelope to place the task light.
export function ergoArchGeometry(screen: Monitor, heightOffset = 0) {
  const { width, height } = screenSize(screen);
  const base: Point = [0, 9, headOffset - 10];
  const lower: Point = [0, 43, headOffset - 32];
  const top = height / 2 - screen.offsetY;
  const rise = Math.max(ergoArchSpec.minHeight, Math.min(ergoArchSpec.maxHeight, top + 45 - base[1]));
  const farEdge = Math.min(width / 2, ergoArchSpec.length / 2 + Math.abs(screen.offsetX));
  const screenFront = headOffset + screen.depth + curveDepth(farEdge, screen.radius) - curveDepth(screen.offsetX, screen.radius);
  const knee: Point = [0, base[1] + rise + 10, headOffset - 35];
  const light: Point = [0, base[1] + rise, Math.min(base[2] + ergoArchSpec.reach, screenFront + 48)];
  const lowerLength = Math.hypot(knee[1] - lower[1], knee[2] - lower[2]);
  const upperLength = Math.hypot(light[1] - knee[1], light[2] - knee[2]);
  const depth = light[2] - lower[2];
  const reach = lowerLength + upperLength - 12;
  const maxY = lower[1] + Math.sqrt(Math.max(0, reach ** 2 - depth ** 2));
  const minY = Math.min(light[1], top + ergoArchSpec.diameter / 2 + 14);
  const targetY = Math.min(Math.max(light[1], maxY), Math.max(minY, light[1] + heightOffset));
  if (targetY === light[1]) return { base, lower, knee, light };
  const dy = targetY - lower[1];
  const span = Math.hypot(dy, depth);
  const along = (lowerLength ** 2 - upperLength ** 2 + span ** 2) / (2 * span);
  const perpendicular = Math.sqrt(Math.max(0, lowerLength ** 2 - along ** 2));
  knee[1] = lower[1] + (along * dy + perpendicular * depth) / span;
  knee[2] = lower[2] + (along * depth - perpendicular * dy) / span;
  light[1] = targetY;
  return { base, lower, knee, light };
}
