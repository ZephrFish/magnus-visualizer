import { Euler } from 'three/src/math/Euler.js';
import { Vector3 } from 'three/src/math/Vector3.js';
import { headRotation } from './contact';
import { curveDepth, headOffset, screenSize, type Monitor, type Pose } from './monitors';
import type { Point } from './setup';

export interface ScreenBounds { x: Point; y: Point; front: number }
export interface MonitorSnap { axis: 'x' | 'y'; edge: number; neighbor: number; delta: number }
export interface SnapGuide { start: Point; end: Point; label: string }

export function screenBounds(screen: Monitor, pose: Pose, vesa: Point): ScreenBounds {
  const { width, height } = screenSize(screen);
  const rotation = new Euler(...headRotation(pose));
  const points = [-width / 2, 0, width / 2].flatMap((x) => [-height / 2, height / 2].map((y) =>
    new Vector3(x - screen.offsetX, y - screen.offsetY,
      headOffset + screen.depth + curveDepth(x, screen.radius) - curveDepth(screen.offsetX, screen.radius))
      .applyEuler(rotation).add(new Vector3(...vesa))));
  const span = (axis: 'x' | 'y'): Point => {
    const values = points.map((point) => point[axis]);
    const min = Math.min(...values);
    const max = Math.max(...values);
    return [min, (min + max) / 2, max];
  };
  return { x: span('x'), y: span('y'), front: Math.max(...points.map((point) => point.z)) };
}

export function monitorSnapDistance(pixelsPerMillimeter: number) {
  return Math.max(20, Math.min(55, 10 / Math.max(0.01, pixelsPerMillimeter)));
}

export function nearestMonitorSnap(moving: ScreenBounds, neighbors: (ScreenBounds | undefined)[], latched?: MonitorSnap,
  distance: Record<'x' | 'y', number> = { x: 16, y: 16 }) {
  let best: MonitorSnap | undefined;
  neighbors.forEach((other, neighbor) => {
    if (!other) return;
    const stacked = Math.abs(moving.y[1] - other.y[1]) > Math.abs(moving.x[1] - other.x[1]);
    const axis = stacked ? 'x' : 'y';
    for (const edge of stacked ? [1] : [2, 1, 0]) {
      const delta = other[axis][edge] - moving[axis][edge];
      const same = latched?.axis === axis && latched.edge === edge && latched.neighbor === neighbor;
      if (same && Math.abs(delta) <= distance[axis] * 1.875) {
        best = { axis, edge, neighbor, delta };
        return;
      }
      if (best && latched?.axis === best.axis && latched.edge === best.edge && latched.neighbor === best.neighbor) continue;
      if (Math.abs(delta) <= distance[axis] && (!best || Math.abs(delta) < Math.abs(best.delta) - 0.01)) {
        best = { axis, edge, neighbor, delta };
      }
    }
  });
  return best;
}

export function monitorSnapGuide(snap: MonitorSnap, a: ScreenBounds, b: ScreenBounds): SnapGuide {
  const z = Math.max(a.front, b.front) + 9;
  const value = b[snap.axis][snap.edge];
  const label = snap.axis === 'x' ? 'Stack centered' : ['Bottom edges aligned', 'Centers aligned', 'Top edges aligned'][snap.edge];
  return snap.axis === 'y'
    ? { label, start: [Math.min(a.x[0], b.x[0]) - 20, value, z], end: [Math.max(a.x[2], b.x[2]) + 20, value, z] }
    : { label, start: [value, Math.min(a.y[0], b.y[0]) - 20, z], end: [value, Math.max(a.y[2], b.y[2]) + 20, z] };
}
