import { getDesk, type DeskId } from './catalog';
import { deskGeometry, trayGeometry } from './geometry';
import { clampGeometry, screenRig } from './monitors';
import { riserPlacement, riserSpec } from './riser';
import type { Point, Setup } from './setup';

export const boomSpec = {
  name: 'MAGNUS Boom Arm',
  horizontalReach: 867,
  verticalReach: 665,
  minLoad: 0.25,
  maxLoad: 1.2,
  clampDepth: 64,
  clampWidth: 54,
  manual: 'https://assets.secretlab.co/assets/secretlab-magnus-boom-arm-assembly-guide-and-user-manual-en.pdf#page=3',
  faq: 'https://www.reddit.com/r/secretlab/comments/1yfzg7a/faq_secretlab_magnus_boom_arm/',
} as const;

export const speakerSpec = {
  name: 'Speaker Stand Mount',
  depth: 213,
  width: 130,
  height: 203,
  platformDepth: 200,
  maxLoad: 10,
  maxTilt: 10,
  endInset: 100,
  clampWidth: 52,
  pivotZ: 24,
  manual: 'https://assets.secretlab.co/assets/secretlab-magnus-speaker-stand-mount-assembly-guide-and-user-manual-en.pdf#page=4',
} as const;

export const desktopSpeakerSpec = {
  name: 'Edifier MR3',
  width: 125.5,
  height: 220,
  cabinetDepth: 176,
  activeDepth: 185,
  pairWeight: 3.85,
  platformOffset: 4.2,
  source: 'https://us.edifier.com/products/mr3',
} as const;

export const speakers = {
  mr3: { ...desktopSpeakerSpec, poweredSide: 1 },
  ora: { name: 'Kanto ORA', width: 100, height: 175, cabinetDepth: 141, activeDepth: 141,
    poweredSide: 1, source: 'https://kantoaudio.com/en-ca/products/ora' },
  a2: { name: 'Audioengine A2+ Wireless', width: 102, height: 152, cabinetDepth: 133, activeDepth: 133,
    poweredSide: 0, source: 'https://audioengine.com/product-tech-specs/a2-wireless-computer-speakers/' },
} as const;
export type SpeakerModel = keyof typeof speakers;

export function desktopSpeakerGeometry(active: boolean, model: SpeakerModel = 'mr3') {
  const { width, height, cabinetDepth, activeDepth } = speakers[model];
  const { platformOffset } = desktopSpeakerSpec;
  const depth = active ? activeDepth : cabinetDepth;
  return { size: [width, height, depth] as Point, at: [0, platformOffset + height / 2, (depth - cabinetDepth) / 2] as Point };
}

export type BoomSide = 'left' | 'right' | 'rear';
export type BoomPose = { yaw: number; lower: number; upper: number; fold?: number; micTilt?: number };
export type SpeakerAim = { yaw: number; tilt: number };
export const defaultBoomPose: BoomPose = { yaw: 0, lower: 74.5, upper: -26 };
export const defaultSpeakerAim: SpeakerAim = { yaw: 0, tilt: 0 };
// Estimated joint travel from the assembly illustrations.
export const boomLimits = { yaw: [-180, 180], lower: [15, 88], upper: [-65, 70] } as const;
export const bound = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

// Estimated wrist travel leaves space for the rear connector beside the folded links.
export const foldedTiltLimits = [-14, 25] as const;
export function foldedMicDrag(start: BoomPose, dx: number, dy: number): BoomPose {
  return { ...start, yaw: ((start.yaw + dx * 0.55 + 180) % 360 + 360) % 360 - 180,
    micTilt: bound((start.micTilt ?? -10) + dy * 0.24, ...foldedTiltLimits) };
}

export function boomPoints({ yaw, lower, upper, fold = 0, micTilt = -10 }: BoomPose, longPlug = false) {
  const radians = Math.PI / 180;
  const base: Point = [0, 43, 21];
  function extend(from: Point, length: number, pitch: number): Point {
    const reach = length * Math.cos(pitch * radians);
    return [from[0] + reach * Math.sin(yaw * radians), from[1] + length * Math.sin(pitch * radians),
      from[2] + reach * Math.cos(yaw * radians)];
  }
  // Photo estimate from Secretlab boom-arm-feature-01: the elbow pivots
  // sit beside each other, and the wrist turns the yoke upright at the base.
  const elbow = extend(base, 427, lower + 16 * fold);
  const hinge = extend(elbow, 36 * fold, 14);
  const tip = extend(hinge, 352, upper - 11 * fold);
  const wrist = (longPlug ? 136 : 101) * fold;
  const head = extend(tip, wrist, 0);
  return { base, elbow, hinge, tip, head, wrist, roll: Math.PI * fold, pitch: micTilt * radians * fold };
}

type SpeakerSetup = Pick<Setup, 'deskId' | 'monitors' | 'riser'>;

function rearObstacles({ deskId, monitors, riser }: SpeakerSetup) {
  const hingeX = trayGeometry(deskId).length / 2 - 37;
  const occupied = [-hingeX, hingeX].map((x) => ({ x, half: 20 }));
  if (monitors.mountSurface !== 'riser') {
    const keys = new Set<number>();
    monitors.screens.forEach((_, index) => {
      const rig = screenRig(monitors, index, deskId, riser);
      if (keys.has(rig.key)) return;
      keys.add(rig.key);
      occupied.push({ x: rig.clampX, half: clampGeometry(rig.mount, rig.edge, rig.thickness).plateWidth / 2 });
    });
  }
  if (riser) {
    occupied.push({ x: riserPlacement(deskId, riser.x).x, half: riserSpec.width / 2 });
  }
  return occupied;
}

export function speakerMounts(setup: SpeakerSetup & Pick<Setup, 'speakerPositions'>) {
  const desk = getDesk(setup.deskId);
  const { split } = deskGeometry(setup.deskId, 0);
  const occupied = rearObstacles(setup);
  const halfClamp = speakerSpec.clampWidth / 2;
  const preferred = desk.width / 2 - speakerSpec.endInset;
  const mounts = [-1, 1].flatMap((side, index) => {
    const outer = setup.speakerPositions ? Math.floor(desk.width / 2 - speakerSpec.width / 2 - 3) : preferred;
    const inner = speakerSpec.width / 2 + 3;
    const desired = bound(Math.abs(setup.speakerPositions?.[index] ?? preferred), inner, outer);
    let best: number | undefined;
    for (let along = inner; along <= outer; along++) {
      const x = side * along;
      if (best !== undefined && Math.abs(along - desired) >= Math.abs(Math.abs(best) - desired)) continue;
      if (occupied.every((item) => Math.abs(item.x - x) >= item.half + halfClamp + 3)) best = x;
    }
    return best === undefined ? [] : [{ x: best, z: split }];
  });
  return mounts.length === 2 && mounts[1].x - mounts[0].x >= speakerSpec.width + 6 ? mounts : [];
}


type BoomSetup = SpeakerSetup & Pick<Setup, 'speakerStands' | 'speakerPositions'>;

export function boomRearSlots(setup: BoomSetup) {
  const occupied = rearObstacles(setup);
  if (setup.speakerStands) {
    for (const { x } of speakerMounts(setup)) occupied.push({ x, half: speakerSpec.clampWidth / 2 });
  }
  const half = boomSpec.clampWidth / 2;
  const limit = Math.floor(getDesk(setup.deskId).width / 2 - half - 3);
  return Array.from({ length: 2 * limit + 1 }, (_, index) => index - limit)
    .filter((x) => occupied.every((item) => Math.abs(item.x - x) >= item.half + half + 3));
}

export function boomMount(deskId: DeskId, side: BoomSide, x = 0) {
  const desk = getDesk(deskId);
  if (side === 'rear') return { x, z: deskGeometry(deskId, 0).split, yaw: 0 };
  const direction = side === 'left' ? 1 : -1;
  return { x: -direction * desk.width / 2, z: desk.depth / 2 - 130, yaw: direction * Math.PI / 2 };
}

export function nearestRearSlot(slots: number[], desired: number) {
  return slots.reduce<number | undefined>((best, x) =>
    best === undefined || Math.abs(x - desired) < Math.abs(best - desired) ? x : best, undefined);
}
