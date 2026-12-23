import { dragMonitorPose } from './armDragPose';
import { micGeometry } from './microphones';
import { boomMount, boomPoints, boomRearSlots, boomSpec, defaultBoomPose, defaultSpeakerAim, desktopSpeakerGeometry, nearestRearSlot, speakerMounts, speakers, speakerSpec, type BoomPose, type SpeakerAim } from './audioAccessories';
import { Euler } from 'three/src/math/Euler.js';
import { Matrix4 } from 'three/src/math/Matrix4.js';
import { Vector3 } from 'three/src/math/Vector3.js';
import { getDesk } from './catalog';
import { coverGeometry, coverRotation, deskGeometry, legGeometry, preview, trayGeometry } from './geometry';
import { armPoints, mountSpecs, offersDualMount, onRiser, clampKey, clampGeometry, clampPosition, curveDepth, headOffset, headSwivel, poses, screenRig, tiltRange, screenSize, type MonitorLayout, type Pose } from './monitors';
import { riserGeometry, riserPlacement, type Riser } from './riser';
import { ethernetGeometry } from './ethernet';
import { pcMountGeometry } from './pcMount';
import { hangerBodies, hangerHeadsetBodies, hangerPlacement, type Hanger } from './hanger';
import { casterRise } from './casters';
import { laptopHinge, laptopParts, laptopPreview } from './laptop';
import type { Point, Setup } from './setup';

type Model = Pick<Setup, 'deskId' | 'height' | 'cover' | 'monitors' | 'riser' | 'ethernet' | 'pcMount' | 'hanger' | 'casters' | 'boomArm' | 'micModel' | 'boomPose' | 'boomX' | 'speakerModel' | 'speakerStands' | 'speakerAim' | 'speakerPositions'>;
type Kind = 'desk' | 'lid' | 'screen' | 'arm' | 'head' | 'clamp' | 'accessory';
type Axes = [Vector3, Vector3, Vector3];

interface Body {
  name: string;
  kind: Kind;
  owner: number;
  mount: string;
  center: Vector3;
  half: Point;
  axes: Axes;
  bounds: Vector3;
  outsideElbow?: Body;
}

export interface Contact {
  first: string;
  second: string;
  depth: number;
}

const cardinal: Axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
const contactTolerance = 0.08;

export function headRotation(pose: Pose): [number, number, number, 'YXZ'] {
  const scale = Math.PI / 180;
  return [-pose.tilt * scale, pose.yaw * scale, pose.roll * scale, 'YXZ'];
}

export function linkDimensions(heavy: boolean) {
  return { width: heavy ? 49 : 37, thickness: heavy ? 41 : 32, endInset: 14.5 };
}

function rotatedAxes(rotation: Euler): Axes {
  const transform = new Matrix4().makeRotationFromEuler(rotation);
  return cardinal.map((axis) => axis.clone().transformDirection(transform)) as Axes;
}

function box(name: string, kind: Kind, size: Point, center: Vector3, axes = cardinal, owner = -1, mount = ''): Body {
  const half: Point = [size[0] / 2, size[1] / 2, size[2] / 2];
  const extent = (dimension: 'x' | 'y' | 'z') =>
    Math.abs(axes[0][dimension]) * half[0] + Math.abs(axes[1][dimension]) * half[1] + Math.abs(axes[2][dimension]) * half[2];
  return { name, kind, owner, mount, center, half, axes, bounds: new Vector3(extent('x'), extent('y'), extent('z')) };
}

function depth(a: Body, b: Body, offset: Vector3, normal: Vector3) {
  function radius(body: Body) {
    return Math.abs(body.axes[0].dot(normal)) * body.half[0] +
      Math.abs(body.axes[1].dot(normal)) * body.half[1] +
      Math.abs(body.axes[2].dot(normal)) * body.half[2];
  }

  return radius(a) + radius(b) - Math.abs(offset.dot(normal));
}

function overlap(a: Body, b: Body) {
  const delta = b.center.clone().sub(a.center);
  if (Math.abs(delta.x) >= a.bounds.x + b.bounds.x || Math.abs(delta.y) >= a.bounds.y + b.bounds.y ||
      Math.abs(delta.z) >= a.bounds.z + b.bounds.z) return 0;

  let least = Infinity;
  for (const axis of [...a.axes, ...b.axes]) {
    least = Math.min(least, depth(a, b, delta, axis));
    if (least <= contactTolerance) return 0;
  }
  const cross = new Vector3();
  for (const u of a.axes) {
    for (const v of b.axes) {
      cross.crossVectors(u, v);
      if (cross.lengthSq() < 1e-10) continue;
      least = Math.min(least, depth(a, b, delta, cross.normalize()));
      if (least <= contactTolerance) return 0;
    }
  }
  return least;
}

function deskBodies({ deskId, height, cover, ethernet }: Model) {
  const desk = getDesk(deskId);
  const layout = deskGeometry(deskId, height);
  const tray = trayGeometry(deskId);
  const legs = legGeometry(height);
  const bodies = [
    box('desktop', 'desk', [desk.width, desk.thickness, desk.fixedDepth], new Vector3(0, -desk.thickness / 2, layout.topCenterZ)),
    box('desk frame', 'desk', [desk.width - 82, 25, 145], new Vector3(0, -32.5, layout.split + 150)),
    box('tray base', 'desk', [tray.length, preview.trayWallThickness, tray.profile[2][0] - tray.profile[1][0]],
      new Vector3(0, (tray.floor + tray.bottom) / 2, (tray.profile[1][0] + tray.profile[2][0]) / 2)),
  ];
  function traySheet(from: readonly [number, number], to: readonly [number, number], start: number, end: number, thickness: number) {
    const [z1, y1] = from;
    const [z2, y2] = to;
    const angle = Math.atan2(y1 - y2, z2 - z1);
    bodies.push(box('cable tray', 'desk', [end - start, thickness, Math.hypot(z2 - z1, y2 - y1)],
      new Vector3((start + end) / 2, (y1 + y2) / 2 - thickness / 2, (z1 + z2) / 2), rotatedAxes(new Euler(angle, 0, 0))));
  }
  traySheet(tray.profile[0], tray.profile[1], -tray.length / 2, tray.length / 2, preview.trayWallThickness * 2);
  for (const [start, end] of tray.flangeSpans) {
    traySheet(tray.flange[0], tray.flange[1], start, end, preview.trayWallThickness);
    traySheet(tray.flange[1], tray.flange[2], start, end, preview.trayWallThickness);
  }
  for (const side of [-1, 1]) {
    for (const [span, width, length] of [[legs.outer, 76, preview.legStageDepths[0]],
      [legs.middle, 68, preview.legStageDepths[1]], [legs.inner, 60, preview.legStageDepths[2]]] as const) {
      bodies.push(box('desk leg', 'desk', [width, span[1] - span[0], length],
        new Vector3(side * layout.legCenterX, (span[0] + span[1]) / 2 - height, -preview.columnSetback)));
    }
    bodies.push(box('desk foot', 'desk', [preview.footWidth, preview.footHeight, preview.footDepth],
      new Vector3(side * layout.legCenterX, preview.footHeight / 2 - height, preview.footCenterZ)));
  }

  const extender = ethernet && ethernetGeometry(deskId, height, ethernet.leg);
  if (extender) {
    for (const { size, at: [x, y, z] } of extender.collision) {
      bodies.push(box('Ethernet extender', 'accessory', size, new Vector3(x, y - height, z)));
    }
  }

  const { panelWidth, panelDepth } = coverGeometry(deskId);
  const rotation = new Euler(coverRotation(cover), 0, 0);
  const axes = rotatedAxes(rotation);
  const pivot = new Vector3(0, -preview.coverPivotDrop, layout.back + preview.coverPivotInset);
  const topY = preview.coverPivotDrop - 1.5;
  const foldedHeight = preview.coverThickness - 3;
  const foldedY = topY - 1.5 - foldedHeight / 2;
  const centerZ = panelDepth / 2 - preview.coverPivotInset;
  function lid(size: Point, point: Vector3) {
    bodies.push(box('tray lid', 'lid', size, point.applyEuler(rotation).add(pivot), axes));
  }
  lid([panelWidth, 3, panelDepth], new Vector3(0, topY, centerZ));
  for (const side of [-1, 1]) {
    lid([panelWidth, foldedHeight, 2.5], new Vector3(0, foldedY, centerZ + side * (panelDepth / 2 - 1.25)));
    lid([2.5, foldedHeight, panelDepth - 5], new Vector3(side * (panelWidth / 2 - 1.25), foldedY, centerZ));
  }
  return bodies;
}

function displayBodies(model: Pick<Model, 'deskId' | 'monitors' | 'riser'>): Body[] {
  const bodies: Body[] = [];
  const clamps = new Set<string>();

  for (const [index, screen] of model.monitors.screens.entries()) {
    const rig = screenRig(model.monitors, index, model.deskId, model.riser);
    const mount = String(rig.key);
    const kind = rig.mount;
    const heavy = kind === 'heavy';
    const name = 'monitor ' + (index + 1);
    const armName = 'arm ' + (index + 1);
    const { width, height } = screenSize(screen);
    const rotation = new Euler(...headRotation(screen.pose));
    const axes = rotatedAxes(rotation);
    const vesa = new Vector3(...rig.vesa);
    if (screen.laptop) {
      for (const { name, size, center } of laptopParts()) {
        bodies.push(box(name + ' ' + (index + 1), 'screen', size,
          new Vector3(...center).applyEuler(rotation).add(vesa), axes, index, mount));
      }
      const { deviceWidth, deviceHeight, screenThickness, hingePitch } = laptopPreview;
      const hinge = new Euler(hingePitch, 0, 0);
      const center = new Vector3(0, deviceHeight / 2, 0).applyEuler(hinge).add(new Vector3(...laptopHinge));
      const lidAxes = rotatedAxes(hinge).map((axis) => axis.applyEuler(rotation)) as Axes;
      bodies.push(box('laptop screen ' + (index + 1), 'screen', [deviceWidth, deviceHeight, screenThickness],
        center.applyEuler(rotation).add(vesa), lidAxes, index, mount));
    } else {
      const strips = screen.radius ? 16 : 1;
      const step = width / strips;
      const sag = curveDepth(screen.offsetX, screen.radius);
      for (let strip = 0; strip < strips; strip++) {
        const left = -width / 2 + strip * step;
        const right = left + step;
        const nearest = left === 0 || right === 0 || (left < 0 && right > 0) ? 0 : Math.min(Math.abs(left), Math.abs(right));
        const zMin = curveDepth(nearest, screen.radius);
        const zMax = curveDepth(Math.max(Math.abs(left), Math.abs(right)), screen.radius) + screen.depth;
        // The strip encloses the curved back and the slightly proud front screen surface.
        const center = new Vector3((left + right) / 2 - screen.offsetX, -screen.offsetY, headOffset - sag + (zMin + zMax + 0.8) / 2);
        bodies.push(box(name, 'screen', [step, height, zMax - zMin + 0.8],
          center.applyEuler(rotation).add(vesa), axes, index, mount));
      }
    }
    const behindPlate = new Vector3(0, 0, headOffset - 3).applyEuler(rotation).add(vesa);
    const plateSize: Point = screen.laptop ? [laptopPreview.adapterWidth, laptopPreview.adapterHeight, 4] : [heavy ? 124 : 115, 113, 4];
    bodies.push(box(armName, 'head', plateSize, behindPlate, axes, index, mount));
    const headHousing = new Vector3(0, 0, 1).applyEuler(rotation).add(vesa);
    bodies.push(box(armName, 'head', [heavy ? 58 : 48, 52, 45], headHousing, axes, index, mount));

    const dimensions = linkDimensions(heavy);
    for (const [section, from, to] of [['lower', rig.pivot, rig.elbow], ['upper', rig.elbow, rig.vesa]] as const) {
      const start = new Vector3(...from);
      const end = new Vector3(...to);
      const delta = end.clone().sub(start);
      const length = delta.length();
      const axis = delta.normalize();
      const side = new Vector3().crossVectors(cardinal[1], axis).normalize();
      const normal = new Vector3().crossVectors(side, axis);
      const axes: Axes = [side, axis, normal];
      const coreLength = length - dimensions.endInset * 2;
      const center = start.lerp(end, 0.5);
      const body = box(armName + ' ' + section + ' link', 'arm', [dimensions.width, coreLength, dimensions.thickness + 6],
        center, axes, index, mount);
      // Adjacent link envelopes may overlap right at the shared elbow housing.
      const jointEnvelope = heavy ? 46 : 40;
      body.outsideElbow = box(body.name, 'arm', [dimensions.width, coreLength - jointEnvelope, dimensions.thickness + 6],
        center.clone().addScaledVector(axis, (section === 'lower' ? -1 : 1) * jointEnvelope / 2), axes, index, mount);
      bodies.push(body);
    }

    if (!clamps.has(mount)) {
      clamps.add(mount);
      const { plateWidth, backProjection, bite, lowerContactY } = clampGeometry(kind, rig.edge, rig.thickness);
      const clampName = 'clamp for arm ' + (rig.key + 1);
      bodies.push(box(clampName, 'clamp', [plateWidth - 6, 30, backProjection],
        new Vector3(rig.clampX, rig.surfaceY - 12, rig.edge - backProjection / 2), cardinal, index, mount));
      bodies.push(box(clampName, 'clamp', [plateWidth, 5, bite + 4],
        new Vector3(rig.clampX, rig.surfaceY + 2.5, rig.edge + (bite - 4) / 2), cardinal, index, mount));
      bodies.push(box(clampName, 'clamp', [plateWidth - 8, 14, 42],
        new Vector3(rig.clampX, rig.surfaceY + lowerContactY - 7, rig.edge + 16), cardinal, index, mount));
      if (kind === 'vertical') bodies.push(box('vertical stand', 'clamp', [74, 389, 42],
        new Vector3(rig.clampX, 205.5, rig.edge + 35), cardinal, index, mount));
    }
  }
  return bodies;
}

// Split long, angled parts before projecting onto the desk. A single bounding
// box would block the space below the high end of an arm or behind a turned screen.
export function tabletopDisplayBounds(model: Pick<Model, 'deskId' | 'monitors' | 'riser'>, top: number, bottom = 0) {
  const result: { center: Vector3; bounds: Vector3 }[] = [];
  for (const body of displayBodies(model)) {
    const { center, bounds, half, axes } = body;
    if (center.y + bounds.y <= bottom || center.y - bounds.y >= top) continue;
    const axis = body.kind === 'arm' ? 1 : 0;
    const direction = axes[axis];
    const length = 2 * half[axis];
    const steps = Math.ceil(length / 30);
    if (steps <= 1 || Math.abs(direction.x) === 1 || Math.abs(direction.z) === 1) {
      result.push({ center, bounds });
      continue;
    }
    const inset = half[axis] - length / (2 * steps);
    const extent = bounds.clone().sub(new Vector3(Math.abs(direction.x), Math.abs(direction.y), Math.abs(direction.z)).multiplyScalar(inset));
    for (let i = 0; i < steps; i++) {
      const point = center.clone().addScaledVector(direction, i * length / steps - inset);
      if (point.y - extent.y < top && point.y + extent.y > bottom) result.push({ center: point, bounds: extent });
    }
  }
  return result;
}

function boomBodies(model: Model) {
  if (!model.boomArm) return [];
  const rearX = model.boomArm === 'rear' ? nearestRearSlot(boomRearSlots(model), model.boomX ?? 0) : undefined;
  if (model.boomArm === 'rear' && rearX === undefined) return [];
  const { x, z, yaw } = boomMount(model.deskId, model.boomArm, rearX);
  const pose = model.boomPose ?? defaultBoomPose;
  const { base, elbow, hinge, tip, head: socket, pitch, roll, wrist } = boomPoints(pose, model.micModel === 'podmic');
  const root = new Euler(0, yaw, 0);
  const origin = new Vector3(x, 0, z);
  const world = (point: Point) => new Vector3(...point).applyEuler(root).add(origin);
  const head = new Euler(0, yaw + pose.yaw * Math.PI / 180, 0);
  const headAxes = rotatedAxes(head);
  const tipWorld = world(tip);
  const micRotation = new Euler(pitch, head.y, roll, 'YXZ');
  const micAxes = rotatedAxes(micRotation);
  const micOrigin = world(socket);

  const bodies = [
    box('boom arm base', 'accessory', [41, 37, 45], world([0, 20, 20]), rotatedAxes(root)),
    box('boom arm elbow', 'accessory', [44, 32, 32], world(elbow), headAxes),
    box('boom arm head', 'accessory', [48, 44, 24 + wrist], tipWorld.clone().lerp(micOrigin, 0.5), headAxes),
    ...(!pose.fold ? [] : [box('boom arm elbow', 'accessory', [44, 40, 32 + 36 * pose.fold],
      world(elbow).lerp(world(hinge), 0.5), headAxes)]),
    ...micGeometry(model.micModel).boxes.map(({size, at}) =>
      box('microphone', 'accessory', size, new Vector3(...at).applyEuler(micRotation).add(micOrigin), micAxes)),
  ];
  for (const [label, from, to, width] of [
    ['lower', base, elbow, 43], ['upper', hinge, tip, 36],
  ] as const) {
    const local = new Vector3(...to).sub(new Vector3(...from));
    const rotation = new Euler(Math.acos(local.y / local.length()), pose.yaw * Math.PI / 180, 0, 'YXZ');
    const axes = cardinal.map((axis) => axis.clone().applyEuler(rotation).applyEuler(root)) as Axes;
    const center = world(from).lerp(world(to), 0.5);
    bodies.push(box('boom arm ' + label + ' link', 'accessory', [width, local.length() - 22, 30], center, axes));
  }
  return bodies;
}

type SpeakerGeometry = Pick<Model, 'deskId' | 'monitors' | 'riser' | 'speakerStands' | 'speakerModel' | 'speakerAim' | 'speakerPositions'>;

function speakerBodies(model: SpeakerGeometry) {
  if (!model.speakerStands) return [];
  const platformY = speakerSpec.height - getDesk(model.deskId).thickness - 9;
  return speakerMounts(model).flatMap(({ x, z }, index) => {
    const name = index === 0 ? 'left speaker' : 'right speaker';
    const aim = model.speakerAim?.[index] ?? defaultSpeakerAim;
    const { size, at } = desktopSpeakerGeometry(index === speakers[model.speakerModel ?? 'mr3'].poweredSide, model.speakerModel);
    const rotation = new Euler(aim.tilt * Math.PI / 180, aim.yaw * Math.PI / 180, 0, 'YXZ');
    const axes = rotatedAxes(rotation);
    const pivot = new Vector3(x, platformY - 3, z + speakerSpec.pivotZ);
    return [
      box(name + ' stand', 'accessory', [52, platformY - 12, 36], new Vector3(x, (platformY - 12) / 2 + 3, z + 14)),
      box(name + ' platform', 'accessory', [speakerSpec.width, 11, speakerSpec.depth], pivot.clone(), axes),
      box(name, 'accessory', size, new Vector3(...at).applyEuler(rotation).add(pivot), axes),
    ];
  });
}

export function tabletopSpeakerBounds(model: SpeakerGeometry, bottom: number, top: number) {
  return speakerBodies(model)
    .filter(({ center, bounds }) => center.y - bounds.y < top && center.y + bounds.y > bottom)
    .map(({ center, bounds }) => ({
      left: center.x - bounds.x, right: center.x + bounds.x,
      back: center.z - bounds.z, front: center.z + bounds.z,
    }));
}

function checks(a: Body, b: Body) {
  if (a.owner === b.owner && (
    a.kind === 'screen' && b.kind === 'screen' || a.kind === 'head' || b.kind === 'head'
  )) return false;
  // Connections between an arm and its own installed clamp/post are intentional.
  if (a.kind === 'arm' && b.kind === 'clamp' || b.kind === 'arm' && a.kind === 'clamp') return a.mount !== b.mount;
  if (a.kind === 'clamp' && b.kind === 'desk') return false;
  if (a.kind === 'clamp' && b.kind === 'clamp') return a.mount !== b.mount;
  return true;
}

export function contacts(model: Model) {
  const moving = displayBodies(model);
  if (!moving.length && !model.riser && !model.pcMount && !model.hanger && !model.boomArm) return [];
  const fixed = deskBodies(model);
  const pc = model.pcMount && pcMountGeometry(model.deskId, model.pcMount);
  const pcBodies = pc ? [pc.tower, pc.support].map(({ name, size, at }) =>
    box(name, 'accessory', size, new Vector3(...at))) : [];
  const riser = model.riser ? riserGeometry(model.deskId, model.riser.x).collisions.map(({ size, at }) =>
    box('desk riser', 'accessory', size, new Vector3(...at))) : [];
  const floorDepth = model.height + casterRise(model.casters);
  const found = new Map<string, Contact>();
  function record(first: string, second: string, penetration: number) {
    if (penetration <= contactTolerance) return;
    const key = [first, second].sort().join('|');
    if ((found.get(key)?.depth ?? 0) < penetration) found.set(key, { first, second, depth: penetration });
  }
  for (const a of pcBodies) {
    record(a.name, 'floor', a.bounds.y - a.center.y - floorDepth);
    for (const b of fixed) record(a.name, b.name, overlap(a, b));
  }
  if (model.hanger) {
    const mountedParts = [
      ...hangerBodies(model.deskId, model.hanger).map(({ at, size }) =>
        box('headphone hanger', 'accessory', size, new Vector3(...at))),
      ...hangerHeadsetBodies(model.deskId, model.hanger).map(({ at, size }) =>
        box('headset', 'accessory', size, new Vector3(...at))),
    ];
    for (const part of mountedParts) {
      for (const other of pcBodies) record(part.name, other.name, overlap(part, other));
    }
    fixed.push(...mountedParts);
  }
  fixed.push(...pcBodies, ...speakerBodies(model));
  for (const [index, a] of moving.entries()) {
    if (a.kind !== 'clamp') record(a.name, 'floor', a.bounds.y - a.center.y - floorDepth);
    for (const b of fixed) if (checks(a, b)) record(a.name, b.name, overlap(a, b));
    for (const b of riser) {
      if (a.kind !== 'clamp' || !onRiser(model.monitors, a.owner)) record(a.name, b.name, overlap(a, b));
    }
    for (let i = index + 1; i < moving.length; i++) {
      const b = moving[i];
      if (!checks(a, b)) continue;
      const penetration = a.owner === b.owner && a.outsideElbow && b.outsideElbow
        ? overlap(a.outsideElbow, b.outsideElbow) : overlap(a, b);
      record(a.name, b.name, penetration);
    }
  }
  for (const a of riser) {
    for (const b of fixed) if (b.kind === 'lid') record(a.name, b.name, overlap(a, b));
  }
  if (model.boomArm) {
    const obstacles = [...fixed, ...riser, ...moving];
    const boom = boomBodies(model);
    // A saved pose can put the capsule below the desktop with only the yoke
    // intersecting it. Measure upward clearance for the entire assembly.
    const micBottom = Math.min(...boom.filter(part => part.name === 'microphone')
      .map(part => part.center.y - part.bounds.y));
    for (const part of boom) {
      for (const obstacle of obstacles) {
        const hit = overlap(part, obstacle);
        record(part.name, obstacle.name, hit && part.name === 'microphone' && obstacle.name === 'desktop'
          ? obstacle.center.y + obstacle.bounds.y - micBottom : hit);
      }
    }
  }
  return [...found.values()];
}

function blocker(existing: Contact[], trial: Contact[]) {
  return trial.find((hit) => {
    const previous = existing.find((old) =>
      (old.first === hit.first && old.second === hit.second) || (old.first === hit.second && old.second === hit.first));
    // Older saved layouts can back out of an existing overlap without introducing a deeper one.
    return !previous || hit.depth > previous.depth + 0.00001;
  });
}

function sweep(model: Model, frames: number, at: (t: number) => Model, discrete = false,
  limit?: (trial: Model) => Contact | undefined) {
  const existing = contacts(model);
  const blocked = (trial: Model) => limit?.(trial) ?? blocker(existing, contacts(trial));
  let previous = 0;
  for (let frame = 1; frame <= frames; frame++) {
    const progress = frame / frames;
    const hit = blocked(at(progress));
    if (!hit) { previous = progress; continue; }
    if (discrete) return { progress: previous, hit };
    let low = previous;
    let high = progress;
    for (let refine = 0; refine < 6; refine++) {
      const mid = (low + high) / 2;
      if (blocked(at(mid))) high = mid;
      else low = mid;
    }
    return { progress: low, hit };
  }
  return { progress: 1, hit: undefined };
}

export function contactMessage({ first, second }: Contact, layout: MonitorLayout) {
  if (second.endsWith('joint limit')) {
    return first.charAt(0).toUpperCase() + first.slice(1) + ' reached its ' + second + '. Drag back toward the starting position.';
  }
  const message = 'Stopped when ' + first + ' met ' + second + '.';
  const monitorIndex = (name: string) => Number(/^monitor (\d+)$/.exec(name)?.[1]) - 1;
  const a = monitorIndex(first);
  const b = monitorIndex(second);
  if (layout.screens[a] && layout.screens[b]) {
    return message + (clampKey(layout, a) === clampKey(layout, b)
      ? ' Drag the screens apart or choose a smaller screen.'
      : ' Use Inspect clamps to slide the clamps farther apart.');
  }
  if (layout.screens[a] && second === 'desktop') return message + ' Drag the screen higher.';
  return message;
}

export function withPose(layout: MonitorLayout, index: number, pose: Pose): MonitorLayout {
  return { ...layout, screens: layout.screens.map((screen, i) => i === index ? { ...screen, pose } : screen) };
}

export function guardCover(model: Model, requested: number) {
  if (model.cover === requested || (!model.monitors.screens.length && !model.riser && !model.boomArm)) return { cover: requested, hit: undefined };
  const direction = Math.sign(requested - model.cover);
  const steps = Math.abs(requested - model.cover) * 4;
  const result = sweep(model, steps, (t) => ({ ...model, cover: model.cover + direction * Math.round(steps * t) / 4 }), true);
  // Saved setups store whole percentages. Round toward the last fully checked position.
  return { cover: model.cover + direction * Math.floor(Math.round(steps * result.progress) / 4), hit: result.hit };
}

export function guardRiser(model: Model, requested: Riser) {
  const target = riserPlacement(model.deskId, requested.x).x;
  const start = model.riser && riserPlacement(model.deskId, model.riser.x).x;
  const riser = { ...requested, x: target };
  if (start === undefined) {
    const hit = checkChange(model, { ...model, riser });
    return { riser: hit ? undefined : riser, hit };
  }
  const travel = target - start;
  if (!travel) return { riser, hit: undefined };
  const at = (t: number) => ({ ...riser, x: start + travel * t });
  const result = sweep(model, Math.ceil(Math.abs(travel) / 2), (t) => ({ ...model, riser: at(t) }));
  return { riser: result.progress === 0 ? model.riser : at(result.progress), hit: result.hit };
}

export function guardHanger(model: Model, requested: Hanger) {
  if (!model.monitors.screens.length && !model.pcMount) return { hanger: requested, hit: undefined };
  const start = model.hanger;
  if (!start || start.edge !== requested.edge) {
    const hit = checkChange(model, { ...model, hanger: requested });
    return { hanger: hit ? start : requested, hit };
  }
  const distance = hangerPlacement(model.deskId, requested).along - hangerPlacement(model.deskId, start).along;
  if (!distance) {
    const hit = checkChange(model, { ...model, hanger: requested });
    return { hanger: hit ? start : requested, hit };
  }
  const at = (t: number) => ({ ...requested, offset: start.offset + (requested.offset - start.offset) * t });
  const result = sweep(model, Math.ceil(Math.abs(distance) / 2), (t) => ({ ...model, hanger: at(t) }));
  return { hanger: at(result.progress), hit: result.hit };
}

export function guardHeight(model: Model, requested: number) {
  const distance = requested - model.height;
  if (!distance || (!model.monitors.screens.length && !model.pcMount)) return { height: requested, hit: undefined };
  const steps = Math.abs(distance);
  const result = sweep(model, steps, (t) => ({ ...model, height: model.height + Math.round(distance * t) }), true);
  return { height: model.height + Math.round(distance * result.progress), hit: result.hit };
}

function settingTravel(layout: MonitorLayout, goal: MonitorLayout) {
  const angle = Math.PI / 180;
  return layout.screens.reduce((travel, screen, index) => {
    const nextScreen = goal.screens[index];
    const rotation = (Object.keys(screen.pose) as (keyof Pose)[]).reduce((sum, key) =>
      sum + Math.abs(nextScreen.pose[key] - screen.pose[key]), 0) * angle;
    const size = screenSize(screen);
    return Math.max(travel, rotation * (550 + Math.hypot(size.width, size.height, screen.depth)));
  }, 0);
}

export function guardMonitors(model: Model, goal: MonitorLayout, enforceJointLimits = false) {
  const layout = model.monitors;
  const sameParts = layout.preset === goal.preset && layout.singleMount === goal.singleMount && layout.dualMount === goal.dualMount &&
    layout.mountSurface === goal.mountSurface && layout.screens.length === goal.screens.length &&
    // A new stand mount point moves the pivot, so only the end state is checked.
    layout.screens.every((screen, index) => screen.laptop === goal.screens[index].laptop &&
      screen.standPoint === goal.screens[index].standPoint);
  if (!sameParts) {
    const hit = blocker(contacts(model), contacts({ ...model, monitors: goal }));
    return { monitors: hit ? layout : goal, hit };
  }
  const clamps = layout.screens.flatMap((_, index) => {
    const start = clampPosition(layout, index, model.deskId, model.riser);
    if (start.key !== index) return [];
    const end = clampPosition(goal, index, model.deskId, model.riser);
    return start.clampX === end.clampX ? [] : [{ key: index, start: start.clampX - start.origin, delta: end.clampX - start.clampX }];
  });
  const travel = settingTravel(layout, goal) + Math.max(0, ...clamps.map(({ delta }) => Math.abs(delta)));
  if (!travel) {
    const hit = blocker(contacts(model), contacts({ ...model, monitors: goal }));
    return { monitors: hit ? layout : goal, hit };
  }
  const at = (t: number) => ({
    ...goal,
    ...(clamps.length ? { clampPositions: {
      ...goal.clampPositions,
      ...Object.fromEntries(clamps.map(({ key, start, delta }) => [key, start + delta * t])),
    } } : {}),
    screens: goal.screens.map((screen, index) => {
      const previous = layout.screens[index].pose;
      const pose = { ...screen.pose };
      for (const key of Object.keys(pose) as (keyof Pose)[]) pose[key] = previous[key] + (pose[key] - previous[key]) * t;
      return { ...screen, pose };
    }),
  });
  const jointLimit = enforceJointLimits ? monitorJointLimit(model) : undefined;
  // Sample by estimated surface travel so a large pointer jump still checks the intervening poses.
  const result = sweep(model, Math.max(1, Math.ceil(travel / 2)), (t) => ({ ...model, monitors: at(t) }), false, jointLimit);
  return { monitors: result.progress === 0 ? layout : result.progress === 1 ? goal : at(result.progress), hit: result.hit };
}

// A shared clamp stays fixed. Spread the two VESA heads at their existing
// height and depth, respecting reach and checking the entire new setup.
export function spaceSharedArm(model: Model, goal: MonitorLayout) {
  if (model.monitors.dualMount !== 'separate' || goal.dualMount ||
      model.monitors.preset !== goal.preset || !offersDualMount(goal.preset) ||
      goal.screens.some(screen => screen.laptop)) return;
  const rigs = goal.screens.map((_, i) => screenRig(goal, i, model.deskId, model.riser));
  const jointLimit = monitorJointLimit({ ...model, monitors: goal });
  for (let shift = 4; shift <= mountSpecs.dual.reach; shift += 4) {
    const screens = goal.screens.map((screen, i) => {
      const { pivot, vesa: [x, y, z] } = rigs[i];
      const pose = dragMonitorPose(screen.pose, [x + (i ? shift : -shift), y], z,
        trial => armPoints('dual', pivot, trial).vesa);
      return { ...screen, pose };
    });
    const monitors = { ...goal, screens };
    const trial = { ...model, monitors };
    if (jointLimit(trial) || rigs.some(({ pivot, vesa }, i) =>
      Math.abs(armPoints('dual', pivot, screens[i].pose).vesa[0] - vesa[0]) < shift - 1)) return;
    if (!checkChange(model, trial)) return monitors;
  }
}

// For a size edit, slide the clamps with the old screens first. Sweeping
// with the larger screen already installed would start inside its neighbor.
export function spaceSeparateArms(model: Model, goal: MonitorLayout) {
  const before = model.monitors;
  if (goal.dualMount !== 'separate' || before.preset !== goal.preset ||
      before.mountSurface !== goal.mountSurface || goal.screens.some(s => s.laptop)) return;
  const remount = before.dualMount !== goal.dualMount;
  if (!remount && !goal.screens.some((screen, i) => {
    const previous = screenSize(before.screens[i]);
    const next = screenSize(screen);
    return next.width > previous.width || next.height > previous.height;
  })) return;
  const clamps = goal.screens.map((_, i) => clampPosition(goal, i, model.deskId, model.riser));
  const [left, right] = clamps.map(c => c.clampX - c.origin);
  const room = Math.floor(Math.min(left + clamps[0].limit, clamps[1].limit - right));
  for (let shift = 0; shift < room; shift += 4) {
    const distance = Math.min(shift + 4, room);
    const clampPositions = { 0: left - distance, 1: right + distance };
    const candidate = { ...goal, clampPositions };
    if (checkChange(model, { ...model, monitors: candidate })) continue;
    if (!remount && guardMonitors(model, { ...before, clampPositions }).hit) return;
    return candidate;
  }
}

function monitorJointLimit(model: Model) {
  const limits = model.monitors.screens.map((screen, index) => {
    const { mount } = screenRig(model.monitors, index, model.deskId, model.riser);
    const excess = (pose: Pose) => {
      const tilt = tiltRange(mount, screen.laptop);
      return [
        { name: 'swivel joint limit', depth: Math.max(0, Math.abs(headSwivel(pose)) - poses.yaw.max) },
        { name: 'tilt joint limit', depth: Math.max(0, tilt.min - pose.tilt, pose.tilt - tilt.max) },
        { name: 'rotation joint limit', depth: Math.max(0, Math.abs(pose.roll) - (screen.laptop ? 0 : poses.roll.max)) },
      ];
    };
    return { excess, initial: excess(screen.pose) };
  });
  return (trial: Model): Contact | undefined => {
    for (const [index, { excess, initial }] of limits.entries()) {
      const reached = excess(trial.monitors.screens[index].pose).find((joint, i) => joint.depth > initial[i].depth + 1e-6);
      if (reached) return { first: 'monitor ' + (index + 1), second: reached.name, depth: reached.depth };
    }
  };
}

export function guardBoomPose(model: Model, goal: BoomPose) {
  const start = model.boomPose ?? defaultBoomPose;
  const delta = { yaw: goal.yaw - start.yaw, lower: goal.lower - start.lower, upper: goal.upper - start.upper };
  // Bound the distance traveled by the tip (including the mic) between collision samples.
  const folded = start.fold === 1 && goal.fold === 1;
  if (folded) delta.yaw = (delta.yaw + 540) % 360 - 180;
  const tilt = start.micTilt ?? -10;
  const tiltDelta = (goal.micTilt ?? -10) - tilt;
  const foldDelta = (goal.fold ?? 0) - (start.fold ?? 0);
  const travel = 1200 * Math.abs(foldDelta) + (240 * Math.abs(tiltDelta) + (folded ? 330 : 900) * Math.abs(delta.yaw) + 427 * Math.abs(delta.lower) + 352 * Math.abs(delta.upper)) * Math.PI / 180;
  const at = (t: number) => ({
    ...((start.fold || goal.fold) && { fold: (start.fold ?? 0) + foldDelta * t }),
    ...((start.micTilt !== undefined || goal.micTilt !== undefined) && { micTilt: tilt + tiltDelta * t }),
    yaw: folded ? (start.yaw + delta.yaw * t + 540) % 360 - 180 : start.yaw + delta.yaw * t, lower: start.lower + delta.lower * t, upper: start.upper + delta.upper * t,
  });
  const { progress, hit } = sweep(model, Math.ceil(travel / 3), (t) => ({ ...model, boomPose: at(t) }));
  return { pose: progress === 1 ? goal : at(progress), hit };
}

// A direct swing can cross a display even when both endpoints are clear.
// Check the reverse route the same way: the desk may have changed since parking.
export function toggleBoomTuck(model: Model & Pick<Setup, 'boomReturnPose'>) {
  const previous = model.boomPose ?? defaultBoomPose;
  const rear = model.boomArm === 'rear';
  const sign = rear ? Math.sign(previous.yaw || model.boomX || 1) : model.boomArm === 'left' ? 1 : -1;
  const angles = rear ? [0, 90, -90, 115, -115] : [0, 45, 90, 120, -90];
  const goals = model.boomReturnPose ? [model.boomReturnPose] :
    angles.map(angle => ({ yaw: angle * sign, lower: 88, upper: -65, fold: 1 }));
  let hit: Contact | undefined;
  const raised = { lower: 88, upper: 68, yaw: previous.yaw };
  let canRaise: boolean | undefined;
  for (const goal of goals) {
    const target = { ...model, boomPose: goal };
    hit = checkChange(model, target);
    if (hit) continue;
    const direct = guardBoomPose(model, goal);
    if (direct.hit) {
      hit = direct.hit;
      canRaise ??= !guardBoomPose(model, raised).hit;
      if (!canRaise) continue;
      const turned = { ...raised, yaw: goal.yaw };
      if (guardBoomPose({ ...model, boomPose: raised }, turned).hit ||
          guardBoomPose({ ...model, boomPose: turned }, goal).hit) continue;
    }
    return { update: { boomPose: goal, boomReturnPose: model.boomReturnPose ? undefined : previous } };
  }
  return { hit };
}

export function guardBoomSlide(model: Model, requested: number) {
  const slots = boomRearSlots(model);
  const start = nearestRearSlot(slots, model.boomX ?? 0);
  const end = nearestRearSlot(slots, requested);
  if (start === undefined || end === undefined || model.boomArm !== 'rear') return { x: model.boomX, hit: undefined };
  // Sliding keeps the clamp installed, so it cannot skip occupied mounting positions.
  const direction = Math.sign(end - start);
  const legal = new Set(slots);
  const existing = contacts(model);
  let x = start;
  while (x !== end) {
    const next = x + direction;
    if (!legal.has(next)) return { x, hit: { first: 'boom arm clamp', second: 'rear-edge hardware', depth: 0 } };
    const hit = blocker(existing, contacts({ ...model, boomX: next }));
    if (hit) return { x, hit };
    x = next;
  }
  return { x, hit: undefined };
}

export function guardSpeakerSlide(model: Model, index: number, requested: number) {
  const mounts = speakerMounts(model);
  if (mounts.length !== 2) return { positions: model.speakerPositions, hit: undefined };
  const positions: [number, number] = [mounts[0].x, mounts[1].x];
  const outer = Math.floor(getDesk(model.deskId).width / 2 - speakerSpec.width / 2 - 3);
  const inner = speakerSpec.width / 2 + 3;
  const sign = index === 0 ? -1 : 1;
  const end = sign * Math.max(inner, Math.min(outer, Math.round(sign * requested)));
  const direction = Math.sign(end - positions[index]);
  const obstacles = [...deskBodies(model), ...displayBodies(model), ...boomBodies(model)];
  if (model.riser) {
    obstacles.push(...riserGeometry(model.deskId, model.riser.x).collisions.map(({ size, at }) =>
      box('desk riser', 'accessory', size, new Vector3(...at))));
  }
  const bodies = speakerBodies(model);
  const moving = bodies.slice(index * 3, index * 3 + 3);
  obstacles.push(...bodies.slice((1 - index) * 3, (1 - index) * 3 + 3));
  const existing = moving.map((part) => obstacles.map((obstacle) => overlap(part, obstacle)));
  const start = positions[index];
  const boomX = model.boomArm === 'rear' ? nearestRearSlot(boomRearSlots(model), model.boomX ?? 0) : undefined;
  const clampClearance = (boomSpec.clampWidth + speakerSpec.clampWidth) / 2 + 3;
  while (positions[index] !== end) {
    const next = positions[index] + direction;
    const candidate: [number, number] = [...positions];
    candidate[index] = next;
    const trial = { ...model, speakerPositions: candidate };
    if (speakerMounts(trial)[index]?.x !== next ||
        (boomX !== undefined && Math.abs(next - boomX) < clampClearance)) {
      return { positions, hit: { first: 'speaker clamp', second: 'rear-edge hardware', depth: 0 } };
    }
    const shift = new Vector3(next - start, 0, 0);
    for (const [partIndex, part] of moving.entries()) {
      const shifted = { ...part, center: part.center.clone().add(shift) };
      for (const [obstacleIndex, obstacle] of obstacles.entries()) {
        const depth = overlap(shifted, obstacle);
        if (depth > existing[partIndex][obstacleIndex] + contactTolerance) {
          return { positions, hit: { first: part.name, second: obstacle.name, depth } };
        }
      }
    }
    positions[index] = next;
  }
  return { positions, hit: undefined };
}

export function guardSpeakerAim(model: Model, index: number, goal: SpeakerAim) {
  if (!model.boomArm) return { aim: goal, hit: undefined };
  const start = model.speakerAim?.[index] ?? defaultSpeakerAim;
  const yaw = ((goal.yaw - start.yaw + 540) % 360) - 180;
  const tilt = goal.tilt - start.tilt;
  const at = (t: number) => ({ yaw: ((start.yaw + yaw * t + 540) % 360) - 180, tilt: start.tilt + tilt * t });
  const { progress, hit } = sweep(model, Math.ceil((Math.abs(yaw) + Math.abs(tilt)) * Math.PI / 3), (t) => {
    const speakerAim: [SpeakerAim, SpeakerAim] = [...(model.speakerAim ?? [defaultSpeakerAim, defaultSpeakerAim])];
    speakerAim[index] = at(t);
    return { ...model, speakerAim };
  });
  return { aim: at(progress), hit };
}

// Bottom, left and right extents of a screen or laptop, in mm (the desktop is y = 0).
export function displayExtent(model: Pick<Model, 'deskId' | 'monitors' | 'riser'>, index: number) {
  const parts = displayBodies(model).filter((body) => body.owner === index && body.kind === 'screen');
  const edge = (axis: 'x' | 'y', side: 1 | -1) => side * Math.max(...parts.map((b) => side * (b.center[axis] + side * b.bounds[axis])));
  return { bottom: edge('y', -1), left: edge('x', -1), right: edge('x', 1) };
}

export function checkChange(before: Model, after: Model) {
  return blocker(contacts(before), contacts(after));
}
