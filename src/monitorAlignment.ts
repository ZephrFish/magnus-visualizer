import { guardMonitors, withPose } from './contact';
import { screenBounds } from './monitorSnap';
import { mountSpecs, poses, screenRig } from './monitors';
import type { Setup } from './setup';

export const alignmentOptions = {
  top: { label: 'Top edges', axis: 'y', edge: 2 },
  middle: { label: 'Same height', axis: 'y', edge: 1 },
  bottom: { label: 'Bottom edges', axis: 'y', edge: 0 },
  stack: { label: 'Stack center', axis: 'x', edge: 1 },
} as const;

export type Alignment = keyof typeof alignmentOptions;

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
  const { axis, edge } = alignmentOptions[alignment];
  const rig = screenRig(monitors, movingIndex, deskId, riser);
  const referenceRig = screenRig(monitors, referenceIndex, deskId, riser);
  const target = screenBounds(reference, reference.pose, referenceRig.vesa)[axis][edge];
  const current = screenBounds(moving, moving.pose, rig.vesa)[axis][edge];
  const delta = target - current;
  if (Math.abs(delta) <= 1) return { monitors };
  const [x, y, z] = rig.vesa;
  const nextX = x + (axis === 'x' ? delta : 0);
  const nextY = y + (axis === 'y' ? delta : 0);
  let hit: ReturnType<typeof guardMonitors>['hit'];
  // Try the current depth first. Small depth adjustments can free up reach
  // near full extension while preserving the requested axis and screen spacing.
  for (const depthChange of [0, -4, 4, -10, 10, -20, 20, -35, 35]) {
    for (const pose of alignmentPoses(rig, moving.pose, [nextX, nextY, z + depthChange])) {
      const checked = guardMonitors(setup, withPose(monitors, movingIndex, pose), true);
      if (!checked.hit) return { monitors: checked.monitors, depthChange };
      hit ??= checked.hit;
    }
  }
  return hit ? { monitors, hit } : undefined;
}
