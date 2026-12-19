import { getDesk } from './catalog';
import { tabletopDisplayBounds } from './contact';
import type { DeviceOffset } from './desktopDevices';
import { deskGeometry } from './geometry';
import { magpadPreview } from './magpad';
import { riserGeometry } from './riser';
import type { Setup } from './setup';

export type Rect = { left: number; right: number; back: number; front: number };
const margin = 8;
export function overlaps(a: Rect, b: Rect) {
  return (
    a.left < b.right + margin - 1e-6 &&
    a.right > b.left - margin + 1e-6 &&
    a.back < b.front + margin - 1e-6 &&
    a.front > b.back - margin + 1e-6
  );
}

type Surface = Pick<Setup, 'deskId'> & Partial<Pick<Setup, 'riser' | 'monitors' | 'magpad'>>;

function obstructions(s: Surface, height: number) {
  // Allow 1 mm of vertical clearance in addition to the mat.
  const top = height + (s.magpad ? magpadPreview.thickness : 0) + 1;
  const result: Rect[] = [];
  function add(x: number, y: number, z: number, rx: number, ry: number, rz: number) {
    if (y + ry <= 0 || y - ry >= top) return;
    result.push({ left: x - rx, right: x + rx, back: z - rz, front: z + rz });
  }
  if (s.riser) {
    for (const { at, size } of riserGeometry(s.deskId, s.riser.x).collisions)
      add(...at, size[0] / 2, size[1] / 2, size[2] / 2);
  }
  if (s.monitors) {
    for (const { center, bounds } of tabletopDisplayBounds({ ...s, monitors: s.monitors }, top))
      add(center.x, center.y, center.z, bounds.x, bounds.y, bounds.z);
  }
  return result;
}

// Search obstacle boundaries and desk edges for the closest legal center.
export function nearestPosition(
  s: Surface,
  f: Rect & { height: number },
  [x, z]: DeviceOffset,
  occupied: Rect[] = [],
) {
  const obstacles = [...occupied, ...obstructions(s, f.height)];
  const { split, front } = deskGeometry(s.deskId, 0);
  const half = getDesk(s.deskId).width / 2;
  const minX = -half + margin + f.left,
    maxX = half - margin - f.right;
  const minZ = split + margin + f.back,
    maxZ = front - margin - f.front;
  const xs = [Math.min(maxX, Math.max(minX, x)), minX, maxX];
  const zs = [Math.min(maxZ, Math.max(minZ, z)), minZ, maxZ];
  for (const o of obstacles) {
    xs.push(o.left - margin - f.right, o.right + margin + f.left);
    zs.push(o.back - margin - f.front, o.front + margin + f.back);
  }
  let best: DeviceOffset | undefined;
  let distance = Infinity;
  for (const a of xs)
    for (const b of zs) {
      if (a < minX || a > maxX || b < minZ || b > maxZ) continue;
      const d = Math.hypot(a - x, b - z);
      if (best && d >= distance) continue;
      const rect = { left: a - f.left, right: a + f.right, back: b - f.back, front: b + f.front };
      if (obstacles.some((o) => overlaps(o, rect))) continue;
      if (d === 0) return [a, b] as DeviceOffset;
      best = [a, b];
      distance = d;
    }
  return best;
}
