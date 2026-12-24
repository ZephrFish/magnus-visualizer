import { guardMonitors, withPose } from './contact';
import { screenBounds } from './monitorSnap';
import { mountSpecs, poses, screenRig, tiltRange } from './monitors';
import type { Setup } from './setup';

export const alignmentOptions = {
  top: { label: 'Top edges', axis: 'y', edge: 2 },
  middle: { label: 'Same height', axis: 'y', edge: 1 },
  bottom: { label: 'Bottom edges', axis: 'y', edge: 0 },
  stack: { label: 'Stack center', axis: 'x', edge: 1 },
} as const;

export type Alignment = keyof typeof alignmentOptions | 'angles' | 'snap';

function boundsFor({ monitors, deskId, riser }: Setup, index: number) {
  const screen = monitors.screens[index];
  return screenBounds(screen, screen.pose, screenRig(monitors, index, deskId, riser).vesa);
}

// Pick the nearest facing edges, preferring a row or column over a diagonal.
export function closestScreen(setup: Setup, index: number, others: number[]) {
  const a = boundsFor(setup, index);
  let closest = others[0], distance = Infinity;
  for (const i of others) {
    const b = boundsFor(setup, i);
    const dx = Math.max(0, a.x[0] - b.x[2], b.x[0] - a.x[2]);
    const dy = Math.max(0, a.y[0] - b.y[2], b.y[0] - a.y[2]);
    const score = Math.hypot(dx, dy) + Math.min(Math.abs(a.x[1] - b.x[1]), Math.abs(a.y[1] - b.y[1]));
    if (score < distance) {
      closest = i;
      distance = score;
    }
  }
  return closest;
}

export function isStackedPair(setup: Setup, index: number, other: number) {
  const a = boundsFor(setup, index), b = boundsFor(setup, other);
  return Math.abs(a.y[1] - b.y[1]) > Math.abs(a.x[1] - b.x[1]);
}

// A camera change does not affect reach or clearance. All physical edits and
// the selected screen are part of the key for reusing a checked pose.
export function alignmentKey(setup: Setup, index: number) {
  return JSON.stringify([index, { ...setup, camera: undefined, view: undefined }]);
}

export type AlignmentTargets = ReturnType<typeof availableAlignments>;

export function availableAlignments(setup: Setup, index: number) {
  const { screens } = setup.monitors;
  if (!screens[index] || screens[index].laptop) return [];
  const moving = boundsFor(setup, index);
  return screens.flatMap((screen, other) => {
    if (other === index || screen.laptop) return [];
    const target = boundsFor(setup, other);
    const height = (bounds: typeof moving) => bounds.y[2] - bounds.y[0];
    // With equal visible heights all three edge choices produce the same pose.
    const candidates: Exclude<Alignment, 'snap'>[] = isStackedPair(setup, index, other)
      ? ['stack', 'angles']
      : Math.abs(height(moving) - height(target)) < 0.01
        ? ['middle', 'angles']
        : ['top', 'middle', 'bottom', 'angles'];
    const options = candidates.flatMap(key => {
      const result = alignMonitors(setup, index, other, key);
      if (!result || result.hit || result.monitors === setup.monitors) return [];
      return [{ key, pose: result.monitors.screens[index].pose }];
    });
    return options.length ? [{ index: other, options }] : [];
  });
}

export function alignmentPoses(rig: ReturnType<typeof screenRig>, pose: Setup['monitors']['screens'][number]['pose'],
  target: [number, number, number]) {
  const [x, y, z] = target.map((value, index) => value - rig.pivot[index]);
  const spec = mountSpecs[rig.mount];
  const [lower, upper] = spec.links;
  const rise = (y - spec.lowerRise) / upper;
  if (Math.abs(rise) > 1) return [];
  const lift = Math.asin(rise);
  const first = Math.sqrt(lower * lower - spec.lowerRise * spec.lowerRise);
  const second = upper * Math.cos(lift);
  const cosine = (x * x + z * z - first * first - second * second) / (2 * first * second);
  if (Math.abs(cosine) > 1) return [];
  const deg = 180 / Math.PI;
  return [-1, 1].map((side) => {
    const elbow = side * Math.acos(cosine);
    const base = Math.atan2(x, z) - Math.atan2(second * Math.sin(elbow), first + second * Math.cos(elbow));
    return { ...pose, baseYaw: (base * deg + 540) % 360 - 180, elbowYaw: elbow * deg, lift: lift * deg };
  }).filter((candidate) => (['lift', 'elbowYaw'] as const).every((joint) =>
    candidate[joint] >= poses[joint].min && candidate[joint] <= poses[joint].max))
    .sort((a, b) => Math.hypot(a.baseYaw - pose.baseYaw, a.elbowYaw - pose.elbowYaw) -
      Math.hypot(b.baseYaw - pose.baseYaw, b.elbowYaw - pose.elbowYaw));
}

export function alignMonitors(setup: Setup, movingIndex: number, referenceIndex: number, alignment: Alignment) {
  const { monitors, deskId, riser } = setup;
  const moving = monitors.screens[movingIndex];
  const reference = monitors.screens[referenceIndex];
  if (!moving || !reference || movingIndex === referenceIndex || moving.laptop || reference.laptop) return undefined;
  const rig = screenRig(monitors, movingIndex, deskId, riser);
  if (alignment === 'angles') {
    const { yaw, tilt, roll } = reference.pose;
    const range = tiltRange(rig.mount);
    if (tilt < range.min || tilt > range.max) return undefined;
    if (moving.pose.yaw === yaw && moving.pose.tilt === tilt && moving.pose.roll === roll) return { monitors };
    const goal = withPose(monitors, movingIndex, { ...moving.pose, yaw, tilt, roll });
    const result = guardMonitors(setup, goal, true);
    return result.hit ? { monitors, hit: result.hit } : { monitors: result.monitors };
  }
  const a = boundsFor(setup, movingIndex), b = boundsFor(setup, referenceIndex);
  const [x, y, z] = rig.vesa;
  const delta = { x: 0, y: 0 };
  if (alignment === 'snap') {
    // Center on the perpendicular axis and leave the same 4 mm clearance as resizing.
    const axis = isStackedPair(setup, movingIndex, referenceIndex) ? 'y' : 'x';
    const center = axis === 'x' ? 'y' : 'x';
    delta[center] = b[center][1] - a[center][1];
    delta[axis] = a[axis][1] < b[axis][1] ? b[axis][0] - 4 - a[axis][2] : b[axis][2] + 4 - a[axis][0];
  } else {
    const { axis, edge } = alignmentOptions[alignment];
    delta[axis] = b[axis][edge] - a[axis][edge];
  }
  const faceOffset = alignment === 'snap' ? b.front - a.front : 0;
  if (Math.max(Math.abs(delta.x), Math.abs(delta.y), Math.abs(faceOffset)) <= 1) return { monitors };
  const nextX = x + delta.x;
  const nextY = y + delta.y;
  let hit: ReturnType<typeof guardMonitors>['hit'];
  // Snap brings the faces together. Edge alignment keeps the original depth
  // unless a small change is needed to stay within reach.
  const depths = alignment === 'snap' ? [faceOffset] : [0, -4, 4, -10, 10, -20, 20, -35, 35];
  for (const depthChange of depths) {
    for (const pose of alignmentPoses(rig, moving.pose, [nextX, nextY, z + depthChange])) {
      const checked = guardMonitors(setup, withPose(monitors, movingIndex, pose), true);
      if (!checked.hit) return { monitors: checked.monitors, depthChange };
      hit ??= checked.hit;
    }
  }
  return hit ? { monitors, hit } : undefined;
}
