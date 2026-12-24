import { getDesk, type DeskId } from './catalog';
import { acceptsLaptop, laptopPreview, laptopSpec } from './laptop';
import { riserPlacement, riserRearOverhang, riserSpec, type Riser } from './riser';

const radians = (degrees: number) => degrees * Math.PI / 180;
const degrees = (angle: number) => angle * 180 / Math.PI;
const bounded = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
type Vec = [number, number, number];

// Approximate distance from the arm's tilt axis to the VESA mounting face.
export const headOffset = 29;
export const plateBack = headOffset - 5;

export const sizes = [24, 27, 32, 34, 38, 40, 43, 45, 49, 57] as const;
export const ratios = { '16:9': 16 / 9, '21:9': 21 / 9, '32:9': 32 / 9 } as const;
export type Ratio = keyof typeof ratios;
export type ScreenSize = typeof sizes[number];

// Typical formats for the size picker. Imported setups retain their saved ratio.
export const sizeRatios: Record<ScreenSize, Ratio> = {
  24: '16:9', 27: '16:9', 32: '16:9',
  34: '21:9', 38: '21:9', 40: '21:9', 43: '16:9', 45: '21:9',
  49: '32:9', 57: '32:9',
};
export const poses = {
  baseYaw: { label: 'Base swivel', min: -180, max: 180 },
  elbowYaw: { label: 'Elbow swivel', min: -172, max: 172 },
  lift: { label: 'Arm lift', min: -28, max: 70 },
  yaw: { label: 'Screen swivel', min: -90, max: 90 },
  tilt: { label: 'Screen tilt', min: -90, max: 90 },
  roll: { label: 'Screen rotation', min: -90, max: 90 },
} as const;
export type Pose = Record<keyof typeof poses, number>;

// Saved yaw faces the room. The swivel stop is relative to the upper link.
export function headSwivel(pose: Pose) {
  const relative = pose.yaw - pose.baseYaw - pose.elbowYaw;
  return ((relative % 360 + 540) % 360) - 180;
}

export const mountSpecs = {
  single: {
    name: 'MAGNUS Single Monitor Arm', reach: 515.7, links: [245, 270.7], lowerRise: 101, tilt: [-90, 70],
    maxSize: 34, minSize: 0, minMass: 2.5, maxMass: 8, source: 'https://secretlab.co/products/magnus-monitor-arm',
    manual: 'https://assets.secretlab.co/assets/magnus-pro-usermanual_secretlabmagnussinglemonitorarm_en_220615_expanded.pdf#page=2',
  },
  dual: {
    name: 'MAGNUS Dual Monitor Arm', reach: 515.7, links: [245, 270.7], lowerRise: 101, tilt: [-90, 70],
    maxSize: 34, minSize: 0, minMass: 2.5, maxMass: 8, source: 'https://secretlab.co/products/magnus-monitor-arm',
    manual: 'https://assets.secretlab.co/assets/magnus-pro-usermanual_secretlabmagnusdualmonitorarm_en_220615_expanded.pdf#page=2',
  },
  heavy: {
    name: 'MAGNUS Heavy Duty Monitor Arm', reach: 530, links: [242, 288], lowerRise: 104, tilt: [-20, 20],
    maxSize: 57, minSize: 34, minMass: 8, maxMass: 16, source: 'https://secretlab.co/products/magnus-heavy-duty-monitor-arm',
    manual: 'https://assets.secretlab.co/assets/secretlab-magnus-monitor-arm-heavy-duty-edition-assembly-guide-en.pdf#page=2',
  },
  vertical: {
    name: 'MAGNUS Vertical Monitor Stand', reach: 515.7, links: [205, 310.7], lowerRise: 95, tilt: [-90, 70],
    maxSize: 32, minSize: 24, minMass: 2.5, maxMass: 8,
    source: 'https://assets.secretlab.co/assets/secretlab-magnus-vertical-monitor-stand-technical-specifications.pdf#page=1',
    manual: 'https://assets.secretlab.co/assets/secretlab-magnus-vertical-monitor-stand-assembly-and-user-manual-en.pdf#page=3',
  },
} as const;
export type MountKind = keyof typeof mountSpecs;
type SingleMount = 'single' | 'heavy';

// Documented Vertical Stand connector levels, in mm above the clamp surface. Each level has an arm
// mount either side of the pole.
export const standLevels = { upper: 368, lower: 138 } as const;
export const standPoints = ['upper-left', 'upper-right', 'lower-left', 'lower-right'] as const;
export type StandPoint = typeof standPoints[number];

export interface Monitor {
  laptop?: true;
  // Overrides the layout's Vertical Stand mount point for this screen.
  standPoint?: StandPoint;
  diagonal: number;
  ratio: Ratio;
  width: number | null;
  height: number | null;
  depth: number;
  bezel: number;
  radius: number;
  mass: number | null;
  vesa: 75 | 100 | 'other' | null;
  offsetX: number;
  offsetY: number;
  recess: number;
  pose: Pose;
}

export const presets = {
  empty: 'Desk only',
  single: 'Single',
  dual: 'Dual',
  portrait: 'Landscape + portrait',
  triple: 'Triple',
  stacked: 'Stacked',
  quad: 'Quad',
  ultrawide: 'Ultrawide',
  superwide: 'Super-ultrawide',
  widePortrait: 'Ultrawide + portrait',
  widePortraits: '43" + two portrait',
  widePortraitsStand: '43" + portraits + laptop',
  wideLandscapes: '43" + two 27"',
  ultrawide40: '40" ultrawide',
  ultrawide45: '45" ultrawide',
  superwide57: '57" super-ultrawide',
  dualUltrawide: 'Two ultrawides',
  tripleUltrawide: 'Three ultrawides, wrapped',
  ultrawidePortraits: 'Ultrawide + two portrait',
} as const;
export type Preset = keyof typeof presets;
export const presetIds = Object.keys(presets) as Preset[];
// Narrowest desk a layout fits, where not every desk does. On the Compact the Vertical Stand can't clamp
// far enough out for its outer arm to reach the laptop past the left portrait.
const presetMinWidth: Partial<Record<Preset, number>> = { widePortraitsStand: 1500 };
export const presetFits = (preset: Preset, deskId: DeskId) => getDesk(deskId).width >= (presetMinWidth[preset] ?? 0);

export interface MonitorLayout {
  preset: Preset;
  singleMount: SingleMount;
  dualMount?: 'separate';
  screens: Monitor[];
  clampShift: number;
  clampPositions?: Record<number, number>;
  mountSurface?: 'riser';
}

interface Slot {
  mount: MountKind;
  clamp: number;
  connector: number;
  pivotHeight: number;
  diagonal: number;
  ratio: Ratio;
  target: Vec;
  roll?: number;
  radius?: number;
  // Screen swivel in degrees, so side screens can turn in toward the user.
  yaw?: number;
  // Stays on the fixed desktop when the layout's other arms move onto the riser.
  desk?: true;
  laptop?: true;
}

const slot = (mount: MountKind, clamp: number, connector: number, pivotHeight: number, diagonal: number,
  target: Vec, ratio: Ratio = '16:9', roll = 0, radius = 0): Slot =>
  ({ mount, clamp, connector, pivotHeight, diagonal, target, ratio, roll, radius });

// Estimated fit, swept against the collision model. -626 is the Pro desk's outermost Vertical Stand clamp
// position. The laptop sits level with the screens beside the left portrait (closer in, it hits that
// screen), overhanging the desk's left edge.
const STAND_X = -626;
const LAPTOP_TARGET: Vec = [-1020, 370, 230];

const layouts: Record<Preset, Slot[]> = {
  empty: [],
  single: [slot('single', -145, 0, 112, 27, [0, 330, 245])],
  dual: [slot('dual', 0, -36, 112, 27, [-313, 315, 190]), slot('dual', 0, 36, 112, 27, [313, 315, 190])],
  portrait: [slot('dual', 35, -36, 112, 27, [-205, 330, 190]), slot('dual', 35, 36, 112, 24, [269, 335, 190], '16:9', 90)],
  triple: [-554, 0, 554].map((x) => slot('single', x * 0.86 - 42, 0, 112, 24, [x, 312, 230])),
  stacked: [slot('vertical', -75, 0, 138, 24, [0, 305, 174]), slot('vertical', -75, 0, 368, 24, [0, 627, 172])],
  quad: [138, 368].flatMap((y) => [-1, 1].map((side) =>
    slot('vertical', 0, side * 32, y, 24, [side * 275, y === 138 ? 304 : 626, 161]))),
  ultrawide: [slot('heavy', -120, 0, 117, 34, [0, 340, 220], '21:9', 0, 1800)],
  superwide: [slot('heavy', -120, 0, 117, 49, [0, 345, 211], '32:9', 0, 1000)],
  widePortrait: [
    slot('heavy', -315, 0, 117, 34, [-195, 336, 214], '21:9', 0, 1800),
    slot('single', 330, 0, 112, 24, [388, 335, 220], '16:9', 90),
  ],
  // 43" 16:9 housing is 968 mm wide; portrait 27" is 352 mm wide, leaving a 20 mm gap at x = ±680.
  widePortraits: [
    slot('heavy', 0, 0, 117, 43, [0, 370, 220]),
    ...[-1, 1].map((side) => ({ ...slot('single', side * 560, 0, 112, 27, [side * 680, 370, 230], '16:9', 90), desk: true as const })),
  ],
  // Landscape 27" housings are 614 mm wide: 484 + 20 mm gap + 307 puts them at x = ±811, past every desk edge.
  // ±544 is the Compact desk's outermost Single arm clamp position.
  wideLandscapes: [
    slot('heavy', 0, 0, 117, 43, [0, 370, 220]),
    ...[-1, 1].map((side) => ({ ...slot('single', side * 544, 0, 112, 27, [side * 811, 370, 230]), desk: true as const })),
  ],
  // Curves are typical for these sizes (LG 40WP95C 2500R, LG 45GR95QE 800R, Samsung G95NC 1000R) and can be edited.
  ultrawide40: [slot('heavy', -120, 0, 117, 40, [0, 360, 220], '21:9', 0, 2500)],
  ultrawide45: [slot('heavy', -120, 0, 117, 45, [0, 370, 230], '21:9', 0, 800)],
  superwide57: [slot('heavy', -120, 0, 117, 57, [0, 375, 230], '32:9', 0, 1000)],
  // 34" 21:9 housings are 809 mm wide, so two meet 20 mm apart at x = ±415, each on its own Single arm.
  dualUltrawide: [-1, 1].map((side) => ({ ...slot('single', side * 180, 0, 112, 34, [side * 425, 340, 225], '21:9', 0, 1800), yaw: -side * 8 })),
  // A Heavy Duty centre with Single arm wings turned 25° in. The wings overhang every desk; estimated fit.
  tripleUltrawide: [
    slot('heavy', 0, 0, 117, 34, [0, 340, 200], '21:9', 0, 1800),
    ...[-1, 1].map((side) => ({ ...slot('single', side * 544, 0, 112, 34, [side * 770, 330, 300], '21:9', 0, 1800), yaw: -side * 25, desk: true as const })),
  ],
  // 34" centre (809 mm) with portrait 27" housings (352 mm) 20 mm either side.
  ultrawidePortraits: [
    slot('heavy', 0, 0, 117, 34, [0, 340, 220], '21:9', 0, 1800),
    ...[-1, 1].map((side) => ({ ...slot('single', side * 544, 0, 112, 27, [side * 605, 345, 230], '16:9', 90), desk: true as const })),
  ],
  // Heavy Duty + Single arm (right portrait) + Vertical Stand on the left: its outer arm holds the laptop,
  // its inner arm the left portrait.
  widePortraitsStand: [
    slot('heavy', 0, 0, 117, 43, [0, 370, 220]),
    { ...slot('single', 560, 0, 112, 27, [680, 370, 230], '16:9', 90), desk: true },
    { ...slot('vertical', STAND_X, -32, 368, 27, LAPTOP_TARGET), desk: true, laptop: true },
    { ...slot('vertical', STAND_X, 32, 138, 27, [-680, 370, 230], '16:9', 90), desk: true },
  ],
};

const separateArms = {
  dual: [slot('single', -180, 0, 112, 27, [-313, 315, 190]), slot('single', 180, 0, 112, 27, [313, 315, 190])],
  portrait: [slot('single', -180, 0, 112, 27, [-205, 330, 190]),
    slot('single', 180, 0, 112, 24, [269, 335, 190], '16:9', 90)],
};

export function offersDualMount(preset: Preset): preset is keyof typeof separateArms {
  return preset === 'dual' || preset === 'portrait';
}

type LayoutChoice = Pick<MonitorLayout, 'preset' | 'singleMount' | 'dualMount'>;

function slotsFor({ preset, dualMount }: LayoutChoice) {
  return dualMount === 'separate' && offersDualMount(preset) ? separateArms[preset] : layouts[preset];
}

export function tiltRange(kind: MountKind, laptop = false) {
  return {
    min: laptop ? 90 - laptopSpec.maxAngleFromLevel : mountSpecs[kind].tilt[0],
    max: mountSpecs[kind].tilt[1],
  };
}

export function laptopPose(pose: Pose): Pose {
  return { ...pose, tilt: laptopPreview.defaultTilt, roll: 0 };
}

export function changeMountedDevice(layout: MonitorLayout, index: number, useLaptop: boolean): MonitorLayout {
  const screen = layout.screens[index];
  if (!screen || !!screen.laptop === useLaptop) return layout;
  const slot = slotsFor(layout)[index];
  const mount = slotKind(layout, slot);
  if (useLaptop && !acceptsLaptop(mount)) return layout;
  const next = useLaptop ? { ...screen, laptop: true as const, pose: laptopPose(screen.pose) }
    : { ...screen, laptop: undefined, pose: { ...screen.pose, tilt: 0, roll: slot.roll ?? 0 } };
  return { ...layout, screens: layout.screens.map((item, i) => index === i ? next : item) };
}

export function makeLaptopLayout() {
  const layout = changeMountedDevice(makeLayout('single'), 0, true);
  const slot = slotsFor(layout)[0];
  const pose = solvePresetPose({ ...slot, target: [0, 245, 254] }, 'single');
  return { ...layout, screens: [{ ...layout.screens[0], pose: laptopPose(pose) }] };
}

function slotKind(layout: Pick<MonitorLayout, 'preset' | 'singleMount'>, screen: Slot): MountKind {
  return layouts[layout.preset].length === 1 ? layout.singleMount : screen.mount;
}

function solvePresetPose(screen: Slot, mount: MountKind): Pose {
  const [first, second] = mountSpecs[mount].links;
  const pivotHeight = mount === 'vertical' ? screen.pivotHeight : mount === 'heavy' ? 47 : 41;
  const rise = mountSpecs[mount].lowerRise;
  const firstRun = Math.sqrt(first ** 2 - rise ** 2);
  const baseX = mount === screen.mount ? screen.clamp : mount === 'heavy' ? -120 : -145;
  const [x, y, z] = screen.target;
  const deltaX = x - baseX - screen.connector;
  const pitch = Math.asin((y - pivotHeight - rise) / second);
  const effective = second * Math.cos(pitch);
  const turn = -Math.sign(screen.connector || deltaX || 1) * Math.acos(
    (deltaX ** 2 + z ** 2 - firstRun ** 2 - effective ** 2) / (2 * firstRun * effective),
  );
  const swivel = Math.atan2(deltaX, z) - Math.atan2(effective * Math.sin(turn), firstRun + effective * Math.cos(turn));
  if (![pitch, swivel, turn].every(Number.isFinite) || Math.abs(degrees(turn)) > poses.elbowYaw.max ||
      degrees(pitch) < poses.lift.min || degrees(pitch) > poses.lift.max) {
    throw new Error('Preset screen target is outside the preview arm range.');
  }
  return { baseYaw: degrees(swivel), elbowYaw: degrees(turn), lift: degrees(pitch), yaw: screen.yaw ?? 0, tilt: 0, roll: screen.roll ?? 0 };
}

function slotPoint(slot: Slot | undefined): StandPoint | undefined {
  if (slot?.mount !== 'vertical' || !slot.connector) return;
  return (slot.pivotHeight === standLevels.upper ? 'upper' : 'lower') + '-' + (slot.connector < 0 ? 'left' : 'right') as StandPoint;
}

// Undefined unless the screen hangs from a Vertical Stand arm with mounts either side of the pole.
export function standPointOf(layout: MonitorLayout, index: number) {
  return slotPoint(slotsFor(layout)[index]) && (layout.screens[index]?.standPoint ?? slotPoint(slotsFor(layout)[index]));
}

// Mount points on the same stand that no other screen uses.
export function freeStandPoints(layout: MonitorLayout, index: number) {
  if (!standPointOf(layout, index)) return [];
  const key = clampKey(layout, index);
  const taken = layout.screens.flatMap((_, i) => i !== index && clampKey(layout, i) === key ? [standPointOf(layout, i)] : []);
  return standPoints.filter((point) => !taken.includes(point));
}

export function onRiser(layout: MonitorLayout, index: number) {
  return layout.mountSurface === 'riser' && !slotsFor(layout)[index]?.desk;
}

export function makeLayout(preset: Preset, singleMount: SingleMount = layouts[preset][0]?.mount === 'heavy' ? 'heavy' : 'single',
  dualMount?: MonitorLayout['dualMount']): MonitorLayout {
  const choice: LayoutChoice = { preset, singleMount, ...(dualMount && offersDualMount(preset) && { dualMount }) };
  return {
    ...choice,
    clampShift: 0,
    screens: slotsFor(choice).map((screen) => {
      const pose = solvePresetPose(screen, slotKind(choice, screen));
      return {
        diagonal: screen.diagonal, ratio: screen.ratio, width: null, height: null,
        depth: 42, bezel: 8, radius: screen.radius ?? 0, mass: null, vesa: null,
        offsetX: 0, offsetY: 0, recess: 0,
        ...(screen.laptop ? { laptop: true as const, pose: laptopPose(pose) } : { pose }),
      };
    }),
  };
}

export function changeDualMount(layout: MonitorLayout, dualMount: MonitorLayout['dualMount']): MonitorLayout {
  if (!offersDualMount(layout.preset) || layout.dualMount === dualMount) return layout;
  if (layout.screens.some(s => !s.laptop && !fitsSize(s.diagonal, dualMount === 'separate' ? 'single' : 'dual'))) return layout;
  const next = makeLayout(layout.preset, layout.singleMount, dualMount);
  return {
    ...next,
    mountSurface: layout.mountSurface,
    screens: layout.screens.map((screen, index) => ({
      ...screen,
      pose: { ...next.screens[index].pose, yaw: screen.pose.yaw, tilt: screen.pose.tilt, roll: screen.pose.roll },
    })),
  };
}

export function changeSingleMount(layout: MonitorLayout, kind: SingleMount): MonitorLayout {
  const screen = layouts[layout.preset][0];
  const current = layout.screens[0];
  if (layout.screens.length !== 1 || !screen || !current || layout.singleMount === kind || !fitsSize(current.diagonal, kind) ||
      ((layout.mountSurface === 'riser' || current.laptop) && kind === 'heavy')) return layout;
  return { ...layout, singleMount: kind, screens: [{
    ...current,
    pose: { ...solvePresetPose(screen, kind), yaw: current.pose.yaw,
      tilt: bounded(current.pose.tilt, tiltRange(kind).min, tiltRange(kind).max), roll: current.pose.roll },
  }] };
}

export function screenFaceDepth(screen: Monitor) {
  return screen.depth + 0.8;
}

export function screenSize(screen: Monitor) {
  const ratio = ratios[screen.ratio];
  const activeHeight = screen.diagonal * 25.4 / Math.hypot(ratio, 1);
  return { width: screen.width ?? activeHeight * ratio + screen.bezel * 2, height: screen.height ?? activeHeight + screen.bezel * 2 };
}

export function curveDepth(x: number, radius: number) {
  if (!radius) return 0;
  // Stable near x=0 and for shallow curves. Radius validation keeps the square root real.
  return (x * x) / (radius + Math.sqrt(radius * radius - x * x));
}

export function monitorProblem(screen: Monitor): string | undefined {
  const { width, height } = screenSize(screen);
  if (screen.radius && screen.radius <= width / 2) return 'Curve radius must be greater than half the housing width.';
  if (width <= 2 * screen.bezel || height <= 2 * screen.bezel) return 'The bezel must leave room for the screen inside the housing.';
  if (Math.abs(screen.offsetX) >= width / 2 || Math.abs(screen.offsetY) >= height / 2) return 'The VESA center must be within the housing.';
}

export function clampKey(layout: MonitorLayout, index: number) {
  const slots = slotsFor(layout);
  const slot = slots[index];
  return slots.findIndex((item) => item.mount === slot.mount && item.clamp === slot.clamp);
}

// Secretlab's riser product page (https://secretlab.co/products/magnus-desk-riser) lists the Heavy Duty
// arm, but the riser manual names only the Single and Dual arms. A Secretlab moderator on r/secretlab
// (https://www.reddit.com/r/secretlab/comments/1d81arp/heavy_duty_arm_desk_riser/) prefers the desk but allows the riser within its 70 kg limit. Layouts that keep other arms on the
// desk may put a Heavy Duty arm on the riser; the editor and cart ask the user to confirm it.
export function supportsRiserMount(layout: MonitorLayout) {
  const all = slotsFor(layout);
  const shelf = all.filter((slot) => !slot.desk);
  if (!layout.screens.length || !shelf.length || shelf.length > 2) return false;
  return shelf.every((slot) => {
    const kind = slotKind(layout, slot);
    return kind === 'single' || kind === 'dual' || (kind === 'heavy' && shelf.length < all.length);
  });
}

export function unsupportedOnRiser(layout: MonitorLayout, index: number) {
  return onRiser(layout, index) && slotKind(layout, slotsFor(layout)[index]) === 'heavy';
}

export function changeMountSurface(layout: MonitorLayout, surface: MonitorLayout['mountSurface']): MonitorLayout {
  if (surface === layout.mountSurface || (surface && !supportsRiserMount(layout))) return layout;
  const next = { ...layout, mountSurface: surface, clampPositions: undefined, clampShift: 0 };
  const slots = slotsFor(layout);
  if (!slots.some((slot) => slot.desk)) return next;
  // Mixed layouts: re-aim the riser arms so their screens stay level with the desk-mounted ones.
  return { ...next, screens: next.screens.map((screen, i) => {
    const slot = slots[i];
    if (slot.desk) return screen;
    const [x, y, z] = slot.target;
    const pose = solvePresetPose({ ...slot, target: surface ? [x, y - riserSpec.platformTop, z + riserRearOverhang] : slot.target },
      slotKind(layout, slot));
    return { ...screen, pose: { ...pose, yaw: screen.pose.yaw, tilt: screen.pose.tilt, roll: screen.pose.roll } };
  }) };
}

export function clampPosition(layout: MonitorLayout, index: number, deskId: DeskId, riser?: Riser) {
  const spec = getDesk(deskId);
  const slot = slotsFor(layout)[index];
  const mount = slotKind(layout, slot);
  const key = clampKey(layout, index);
  const clampWidth = mount === 'vertical' ? 211 : mount === 'dual' ? 158 : mount === 'heavy' ? 111 : 76;
  const baseX = mount === slot.mount ? slot.clamp : mount === 'heavy' ? -120 : -145;
  const shelf = onRiser(layout, index) && riser ? riserPlacement(deskId, riser.x) : undefined;
  const limit = (shelf ? riserSpec.armZoneHalfWidth : spec.width / 2 - 18) - clampWidth / 2;
  const origin = shelf?.x ?? 0;
  const requested = layout.clampPositions?.[key] ?? baseX + layout.clampShift;
  const offset = bounded(requested, -limit, limit);
  const clampX = origin + offset;
  const surfaceY = shelf ? riserSpec.platformTop : 0;
  const edge = shelf?.back ?? spec.coverDepth - spec.depth / 2;
  const thickness = shelf ? riserSpec.platformTop - riserSpec.platformUnderside : spec.thickness;
  return { key, clampWidth, clampX, limit, origin, surfaceY, edge, thickness, clampedPosition: offset !== requested };
}

export function screenRig(layout: MonitorLayout, index: number, deskId: DeskId, riser?: Riser) {
  const slot = slotsFor(layout)[index];
  const screen = layout.screens[index];
  const mount = slotKind(layout, slot);
  const position = clampPosition(layout, index, deskId, riser);
  const point = standPointOf(layout, index);
  const connector = point ? Math.abs(slot.connector) * (point.endsWith('left') ? -1 : 1) : slot.connector;
  const level = point ? standLevels[point.startsWith('upper') ? 'upper' : 'lower'] : slot.pivotHeight;
  const pivot: Vec = [position.clampX + connector,
    position.surfaceY + (mount === 'vertical' ? level : mount === 'heavy' ? 47 : 41), position.edge + 35];
  return { ...position, mount, pivot, ...armPoints(mount, pivot, screen.pose) };
}

export function armPoints(mount: MountKind, pivot: Vec, pose: Pose) {
  const [first, second] = mountSpecs[mount].links;
  const rise = mountSpecs[mount].lowerRise;
  const firstRun = Math.sqrt(first ** 2 - rise ** 2);
  const yaw = radians(pose.baseYaw);
  const turn = yaw + radians(pose.elbowYaw);
  const lift = radians(pose.lift);
  const elbow: Vec = [pivot[0] + firstRun * Math.sin(yaw), pivot[1] + rise, pivot[2] + firstRun * Math.cos(yaw)];
  const vesa: Vec = [elbow[0] + second * Math.cos(lift) * Math.sin(turn), elbow[1] + second * Math.sin(lift),
    elbow[2] + second * Math.cos(lift) * Math.cos(turn)];
  return { elbow, vesa };
}

export function fitsSize(diagonal: number, kind: MountKind) {
  const { minSize, maxSize } = mountSpecs[kind];
  return diagonal >= minSize && diagonal <= maxSize;
}

export function changeMonitorSize(layout: MonitorLayout, index: number, diagonal: ScreenSize) {
  const screen = layout.screens[index];
  if (!screen || screen.laptop || !fitsSize(diagonal, slotKind(layout, slotsFor(layout)[index]))) return;
  // Clear legacy housing overrides so the new diagonal determines the dimensions.
  const next = { ...screen, diagonal, ratio: sizeRatios[diagonal], width: null, height: null };
  return { ...layout, screens: layout.screens.map((s, i) => i === index ? next : s) };
}

// Editable screen properties and their limits, matching what saved setups accept.
export const screenLimits = {
  diagonal: [10, 80], depth: [12, 200], bezel: [0, 45], mass: [0.1, 50], offsetX: [-300, 300], offsetY: [-300, 300],
} as const;
export const curves = { 0: 'Flat', 1000: '1000R', 1500: '1500R', 1800: '1800R', 2300: '2300R', 3800: '3800R' } as const;

type ScreenPatch = Partial<Pick<Monitor, 'diagonal' | 'ratio' | 'depth' | 'bezel' | 'radius' | 'mass' | 'vesa' | 'offsetX' | 'offsetY'>>;

// Returns a layout with one screen's properties changed, or undefined when a value is outside its limits
// or the arm can't carry the result. Collisions are checked by the caller.
export function editScreen(layout: MonitorLayout, index: number, patch: ScreenPatch, deskId: DeskId) {
  const screen = layout.screens[index];
  if (!screen || screen.laptop) return;
  for (const [key, range] of Object.entries(screenLimits) as [keyof typeof screenLimits, readonly [number, number]][]) {
    const value = patch[key];
    if (value !== undefined && value !== null && !(Number.isFinite(value) && value >= range[0] && value <= range[1])) return;
  }
  if (patch.diagonal !== undefined && !fitsSize(patch.diagonal, screenRig(layout, index, deskId).mount)) return;
  const sized = patch.diagonal !== undefined || patch.ratio !== undefined;
  const next = { ...screen, ...patch, ...(sized && { width: null, height: null }) };
  return { ...layout, screens: layout.screens.map((s, i) => i === index ? next : s) };
}

// Sets one arm joint or screen angle, clamped to its range and, for tilt, to the arm's published tilt range.
export function editPose(layout: MonitorLayout, index: number, key: keyof Pose, value: number, deskId: DeskId) {
  const screen = layout.screens[index];
  if (!screen || !Number.isFinite(value)) return;
  const tilt = tiltRange(screenRig(layout, index, deskId).mount, !!screen.laptop);
  const [min, max] = key === 'tilt' ? [tilt.min, tilt.max] : [poses[key].min, poses[key].max];
  const pose = { ...screen.pose, [key]: Math.round(Math.max(min, Math.min(max, value))) };
  return { ...layout, screens: layout.screens.map((s, i) => i === index ? { ...s, pose } : s) };
}

export function fitWarnings(screen: Monitor, kind: MountKind) {
  const mount = mountSpecs[kind];
  const warnings: string[] = [];
  if (!fitsSize(screen.diagonal, kind)) {
    warnings.push(mount.minSize ? 'Diagonal is outside the published ' + mount.minSize + '–' + mount.maxSize + ' in range.'
      : 'Diagonal exceeds the published ' + mount.maxSize + ' in limit.');
  }
  if (screen.vesa === 'other') warnings.push('The saved mounting pattern is unsupported.');
  if (screen.recess > 20) warnings.push('The saved mounting recess exceeds the supported depth.');
  return warnings;
}

const number = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function parseMonitorLayout(value: unknown): MonitorLayout {
  if (!record(value)) throw new Error('This setup contains an invalid monitor layout.');
  const preset = presetIds.find((id) => value.preset === id);
  const singleMount = value.singleMount;
  if (!preset || (singleMount !== 'single' && singleMount !== 'heavy') || !number(value.clampShift, -220, 220) ||
      !Array.isArray(value.screens) || value.screens.length !== layouts[preset].length) {
    throw new Error('This setup contains an invalid monitor layout.');
  }
  const dualMount = value.dualMount;
  if (dualMount !== undefined && (dualMount !== 'separate' || !offersDualMount(preset))) {
    throw new Error('This setup contains an invalid dual monitor mount.');
  }
  const choice: LayoutChoice = { preset, singleMount, ...(dualMount && { dualMount }) };
  const screens = value.screens.map((item: unknown, index): Monitor => {
    if (!record(item)) throw new Error('This setup contains invalid monitor data.');
    const { diagonal, width, height, depth, bezel, radius, mass, vesa, offsetX, offsetY, recess } = item;
    const ratio = (Object.keys(ratios) as Ratio[]).find((option) => option === item.ratio);
    if (!ratio || !number(diagonal, 10, 80) || !(width === null || number(width, 100, 2300)) ||
        !(height === null || number(height, 80, 1200)) || !number(depth, 12, 200) ||
        !number(bezel, 0, 45) || !number(radius, 0, 10000) ||
        !(mass === null || number(mass, 0.1, 50)) || !(vesa === 75 || vesa === 100 || vesa === 'other' || vesa === null) ||
        !number(offsetX, -300, 300) || !number(offsetY, -300, 300) || !number(recess, 0, 90)) {
      throw new Error('This setup contains invalid monitor dimensions or mount data.');
    }
    const laptop = item.laptop;
    const rawPose = item.pose;
    const pose = {} as Pose;
    const kind = slotKind(choice, slotsFor(choice)[index]);
    if (laptop !== undefined && (laptop !== true || !acceptsLaptop(kind))) {
      throw new Error('This setup contains a laptop attachment on an unsupported arm.');
    }
    for (const key of Object.keys(poses) as (keyof Pose)[]) {
      const range = key === 'tilt' ? tiltRange(kind, laptop) : key === 'roll' && laptop ? { min: 0, max: 0 } : poses[key];
      if (!record(rawPose) || !number(rawPose[key], range.min, range.max)) {
        throw new Error('This setup contains a joint angle outside the preview range.');
      }
      pose[key] = rawPose[key];
    }
    const standPoint = item.standPoint;
    if (standPoint !== undefined && (!standPoints.includes(standPoint as StandPoint) || !slotPoint(slotsFor(choice)[index]))) {
      throw new Error('This setup contains an invalid Vertical Stand mount point.');
    }
    const screen: Monitor = { diagonal, ratio, width, height, depth, bezel, radius, mass, vesa,
      offsetX, offsetY, recess, pose, ...(laptop && { laptop }), ...(standPoint !== undefined && { standPoint: standPoint as StandPoint }) };
    const issue = monitorProblem(screen);
    if (issue) throw new Error(issue);
    return screen;
  });
  const layout: MonitorLayout = { ...choice, clampShift: value.clampShift, screens };
  if (screens.some((_, i) => standPointOf(layout, i) && !freeStandPoints(layout, i).includes(standPointOf(layout, i)!))) {
    throw new Error('This setup puts two screens on the same Vertical Stand mount point.');
  }
  if (value.mountSurface !== undefined) {
    if (value.mountSurface !== 'riser' || !supportsRiserMount(layout)) throw new Error('This mount is unavailable on the desk riser.');
    layout.mountSurface = value.mountSurface;
  }
  if (value.clampPositions === undefined) return layout;
  if (!record(value.clampPositions)) throw new Error('This setup contains invalid clamp positions.');
  const clampPositions: Record<number, number> = {};
  for (const [key, position] of Object.entries(value.clampPositions)) {
    const index = Number(key);
    if (String(index) !== key || !Number.isInteger(index) || index < 0 || index >= screens.length ||
        clampKey(layout, index) !== index || !number(position, -1000, 1000)) {
      throw new Error('This setup contains invalid clamp positions.');
    }
    clampPositions[index] = position;
  }
  return { ...layout, clampPositions };
}

export function clampGeometry(kind: MountKind, edge: number, thickness: number) {
  const plateWidth = { single: 76, dual: 158, heavy: 111, vertical: 108 }[kind];
  const bite = { single: 65, dual: 71, heavy: 85, vertical: 119 }[kind];
  const backProjection = { single: 11, dual: 11, heavy: 13, vertical: 12 }[kind];
  return {
    plateWidth, bite, backProjection,
    fixedEdge: edge, spineRear: edge - backProjection,
    upperContactY: 0, lowerContactY: -thickness,
  };
}

export function monitorIndices(layout: MonitorLayout) {
  return layout.screens.flatMap((screen, index) => screen.laptop ? [] : [index]);
}
