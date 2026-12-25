import { ergoArchGeometry, ergoArchSpec } from './ergoArch';
import { foldedMicDrag, boomLimits, boomMount, boomPoints, boomRearSlots, bound, defaultBoomPose, defaultSpeakerAim, nearestRearSlot, speakerMounts, speakerSpec, type SpeakerAim } from './audioAccessories';
import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useState, type RefObject } from 'react';
import { productNames } from './studio';
import { highlightAccessory } from './accessoryHover';
import { Euler, Matrix4, Mesh, Plane, Quaternion, Raycaster, Vector2, Vector3, type Object3D } from 'three';
import { DESK_HEIGHT } from './catalog';
import { tiltPose } from './monitorTools';
import { armPoints, poses, screenRig, type Pose } from './monitors';
import { dragArmPose, dragMonitorPose, type ArmSection } from './armDragPose';
import { coverRotation, deskGeometry, mm, preview as dimensions } from './geometry';
import { guardBoomPose, guardBoomSlide, guardSpeakerAim, guardSpeakerSlide, guardCover, guardHanger, guardHeight, guardMonitors, guardRiser, headRotation, withPose, type Contact } from './contact';
import { hangerEdges, hangerPlacement, hangerSpan } from './hanger';
import { casterRise } from './casters';
import { riserPlacement } from './riser';
import type { Setup } from './setup';
import { devicePositions, moveSpace, keyboardFits, moveTableDevice } from './tabletop';
import { surfaceHeight } from './surfacePlacement';
import { clampDeviceOffset } from './desktopDevices';
import { monitorSnapDistance, monitorSnapGuide, nearestMonitorSnap, screenBounds, type MonitorSnap, type SnapGuide } from './monitorSnap';

type Section = ArmSection | 'clamp' | 'screen' | 'rotation' | 'lid' | 'height' | 'riser' | 'hanger' | 'hub' | 'audioInterface' | 'laptop' | 'charger' | 'pc' | 'mac' | 'space' | 'desktop-devices' | 'boom-clamp' | 'boom-mic' | 'speaker-aim' | 'speaker-slide' | 'light-height';
type Pixel = readonly [number, number];
export type Adjustment = Pick<Setup, 'monitors' | 'cover' | 'height' | 'riser' | 'hanger' | 'hub' | 'audioInterface' | 'laptop' | 'charger' | 'pc' | 'mac' | 'spaces' | 'deviceOffset' | 'boomX' | 'boomPose' | 'speakerAim' | 'speakerPositions' | 'ergoArchHeight'>;
export type MonitorDragMode = 'position' | 'slide' | 'aim' | 'tilt' | 'fine';

interface Grip {
  index: number;
  section: Section;
}

interface Drag {
  section: Section;
  pointer: number;
  touch?: { x: number; swivel: (pose: Pose) => Drag['adjust']; second?: { id: number; x: number } };
  start: Pixel;
  index: number;
  adjust: (current: Adjustment, x: number, y: number) => { update: Adjustment; hit?: Contact; guide?: SnapGuide };
  update: Adjustment;
  moved: boolean;
  swivel: boolean;
  last?: Pixel;
  guide?: SnapGuide;
}

const sections: readonly Section[] = ['lower', 'upper', 'clamp', 'screen', 'rotation', 'lid', 'height', 'riser', 'hanger', 'hub', 'audioInterface', 'laptop', 'charger', 'pc', 'mac', 'space', 'desktop-devices', 'boom-clamp', 'boom-mic', 'speaker-aim', 'speaker-slide', 'light-height'];
const bounded = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function sameGrip(first: Grip | null, second: Grip | null) {
  return first?.index === second?.index && first?.section === second?.section;
}

// Project allowable motion into screen space so a drag follows the object at any camera angle.
export function closestPosition(min: number, max: number, initial: number, target: Pixel, project: (value: number) => Pixel) {
  let best = initial;
  const error = (value: number) => {
    const [x, y] = project(value);
    return (x - target[0]) ** 2 + (y - target[1]) ** 2;
  };
  let difference = error(best);
  let lo = min;
  let hi = max;
  for (let pass = 0; pass < 4; pass++) {
    const step = (hi - lo) / 12;
    for (let i = 0; i <= 12; i++) {
      const candidate = lo + step * i;
      const distance = error(candidate);
      if (distance + 1e-8 < difference) {
        difference = distance;
        best = candidate;
      }
    }
    lo = Math.max(min, best - step);
    hi = Math.min(max, best + step);
  }
  return best;
}

export function useSceneDrag(
  { monitors: layout, deskId, height, cover, riser, ethernet, pcMount, hanger, casters, magpad, keyboard, mouse, hub, audioInterface, laptop, charger, pc, mac, spaces, deviceOffset,
    boomArm, micModel, speakerModel, boomX, boomPose, speakerStands, speakerAim, speakerPositions, ergoArchHeight }: Setup,
  renderedLidAngle: RefObject<number | null>,
  onCommit: (before: Adjustment, update: Adjustment, index: number, snap?: SnapGuide) => void,
  onContact: (hit?: Contact) => void,
  onLidMoving: () => void,
  cameraReset: number,
  monitorDragMode: MonitorDragMode,
  readOnly = false,
) {
  const { camera, gl, scene } = useThree();
  const [hover, setHover] = useState<Grip | null>(null);
  const [preview, setPreview] = useState<Adjustment | null>(null);
  const [guide, setGuide] = useState<SnapGuide>();

  useLayoutEffect(() => {
    if (readOnly) return;
    const canvas = gl.domElement;
    const initialCursor = canvas.style.cursor;
    const popup = canvas.closest<HTMLElement>('.popup-mode');
    const raycaster = new Raycaster();
    const screenPoint = new Vector2();
    const fineAdjustments = monitorDragMode === 'fine';
    let drag: Drag | null = null;
    let grip: Grip | null = null;

    // Use the same product groups as click selection, including non-draggable parts.
    let highlighted: Object3D | undefined;
    let clearHighlight: (() => void) | undefined;
    function highlight(part?: Object3D) {
      if (part === highlighted) return;
      clearHighlight?.();
      highlighted = part;
      clearHighlight = part ? highlightAccessory(part) : undefined;
    }

    function cursor(next: Grip | null) {
      if (!sameGrip(grip, next)) {
        grip = next;
        setHover(next);
      }
      canvas.style.cursor = drag ? 'grabbing' : next ? 'grab' : highlighted ? 'pointer' : initialCursor;
    }

    function pick(event: PointerEvent) {
      const bounds = canvas.getBoundingClientRect();
      screenPoint.set(2 * (event.clientX - bounds.left) / bounds.width - 1,
        1 - 2 * (event.clientY - bounds.top) / bounds.height);
      raycaster.setFromCamera(screenPoint, camera);
      const hit = raycaster.intersectObjects(scene.children, true).find(({ object }) => {
        if (!(object instanceof Mesh) || !object.visible) return false;
        if (object.userData.dragHandle) return true;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        return materials.some((material) => material.visible && (!material.transparent || material.opacity >= 0.5));
      });
      if (event.type === 'pointermove') {
        let part: Object3D | null = hit?.object ?? null;
        while (part && !productNames[part.name]) part = part.parent;
        // These products already tint their interactive surfaces on hover.
        if (part && ['monitors', 'riser', 'hanger', 'ergo'].includes(productNames[part.name])) part = null;
        highlight(part ?? undefined);
      }
      if (!hit) return null;
      for (let object: Object3D | null = hit.object; object; object = object.parent) {
        const { dragIndex, dragSection, rotationCorner } = object.userData;
        if (sections.includes(dragSection)) {
          let section: Section = dragSection;
          if (!fineAdjustments && (section === 'lower' || section === 'upper')) section = 'clamp';
          if (!fineAdjustments && section === 'rotation') return null;
          if (fineAdjustments && section === 'screen' && rotationCorner && !event.ctrlKey && !event.metaKey) {
            const point = object.worldToLocal(hit.point.clone());
            if (point.x >= rotationCorner[0] && point.y >= rotationCorner[1]) section = 'rotation';
          }
          return { index: typeof dragIndex === 'number' ? dragIndex : -1, section, hit: hit.point };
        }
      }
      return null;
    }

    function suppress(event: Event) {
      if (event.cancelable) event.preventDefault();
      event.stopImmediatePropagation();
    }

    function pointerDown(event: PointerEvent) {
      highlight();
      if (drag) {
        suppress(event);
        const touch = drag.touch;
        if (event.pointerType === 'touch' && touch && !touch.second) {
          canvas.setPointerCapture(event.pointerId);
          touch.second = { id: event.pointerId, x: event.clientX };
          // Start at the current pose so landing the second finger never jumps the arm.
          drag.adjust = touch.swivel(drag.update.monitors.screens[drag.index].pose);
          drag.start = [(touch.x + event.clientX) / 2, 0];
          drag.last = undefined;
          drag.guide = undefined;
          setGuide(undefined);
        }
        return;
      }
      if (event.button !== 0 || !event.isPrimary) return;
      const picked = pick(event);
      if (!picked || (picked.section === 'riser' && !riser)) return;
      if (picked.section !== 'light-height' && renderedLidAngle.current !== coverRotation(cover)) {
        suppress(event);
        onLidMoving();
        return;
      }
      onContact();

      const { index, section, hit } = picked;
      // Keyboard modifiers are sampled only at the start of the drag.
      const dragSnap = !event.shiftKey;
      const forcedSwivel = fineAdjustments || event.ctrlKey || event.metaKey;
      const bounds = canvas.getBoundingClientRect();
      const transform = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const pixel = (point: Vector3): Pixel => {
        const projected = point.applyMatrix4(transform);
        return [projected.x * bounds.width / 2, -projected.y * bounds.height / 2];
      };
      const atDeskTop = new Vector3(0, mm(height + casterRise(casters)), 0);
      const initial = { monitors: layout, cover, height, riser, hanger, hub, audioInterface, laptop, charger, pc, mac, spaces, deviceOffset, boomX, boomPose, speakerAim, speakerPositions, ergoArchHeight };
      const collisionModel = (current: Adjustment) => ({ ...current, deskId, ethernet, pcMount, casters, boomArm, micModel, speakerModel, speakerStands });
      const adjust = makeAdjustment();
      drag = { pointer: event.pointerId, start: [event.clientX, event.clientY], index, section, adjust, update: initial, swivel: forcedSwivel, moved: false };
      if (section === 'screen' && event.pointerType === 'touch') {
        drag.touch = { x: event.clientX, swivel: pose => makeAdjustment(pose) };
      }
      suppress(event);
      canvas.setPointerCapture(event.pointerId);
      cursor(picked);

      function makeAdjustment(swivelStart?: Pose): Drag['adjust'] {
        if (section === 'light-height') {
          const screen = layout.screens[index];
          const rig = screenRig(layout, index, deskId, riser);
          const rotation = new Euler(...headRotation(screen.pose));
          const origin = new Vector3(...rig.vesa).multiplyScalar(mm(1)).add(atDeskTop);
          const point = (offset: number) => new Vector3(...ergoArchGeometry(screen, offset).light)
            .applyEuler(rotation).multiplyScalar(mm(1)).add(origin);
          const initialOffset = ergoArchHeight ?? 0;
          const gripOffset = hit.clone().sub(point(initialOffset));
          const project = (offset: number) => pixel(point(offset).add(gripOffset));
          const start = project(initialOffset);
          return (current, x, y) => {
            const offset = closestPosition(-ergoArchSpec.heightTravel, ergoArchSpec.heightTravel,
              current.ergoArchHeight ?? initialOffset, [start[0] + x, start[1] + y], project);
            const actual = ergoArchGeometry(screen, offset).light[1] - ergoArchGeometry(screen).light[1];
            return { update: { ...current, ergoArchHeight: actual } };
          };
        }
        if (section === 'speaker-slide') {
          const mount = speakerMounts({ deskId, monitors: layout, riser, speakerPositions })[index];
          if (!mount) return (current) => ({ update: current });
          const project = (value: number) => pixel(hit.clone().add(new Vector3(mm(value - mount.x), 0, 0)));
          const start = project(mount.x);
          return (current, x, y) => {
            const desired = closestPosition(index === 0 ? -1000 : 0, index === 0 ? 0 : 1000,
              mount.x, [start[0] + x, start[1] + y], project);
            const checked = guardSpeakerSlide(collisionModel(current), index, desired);
            return { update: { ...current, speakerPositions: checked.positions }, hit: checked.hit };
          };
        }
        if (section === 'speaker-aim') {
          const aim = speakerAim?.[index] ?? defaultSpeakerAim;
          return (current, x, y) => {
            const next: [SpeakerAim, SpeakerAim] = [...(speakerAim ?? [defaultSpeakerAim, defaultSpeakerAim])];
            const checked = guardSpeakerAim(collisionModel(current), index, {
              yaw: ((aim.yaw + x * 0.6 + 180) % 360 + 360) % 360 - 180,
              tilt: bound(aim.tilt + y * 0.18, -speakerSpec.maxTilt, speakerSpec.maxTilt),
            });
            next[index] = checked.aim;
            return { update: { ...current, speakerAim: next }, hit: checked.hit };
          };
        }
        if (section === 'boom-clamp' || section === 'boom-mic') {
          if (!boomArm) return (current) => ({ update: current });
          const slots = boomArm === 'rear' ? boomRearSlots({ deskId, monitors: layout, riser, speakerStands, speakerPositions }) : [];
          const rearX = nearestRearSlot(slots, boomX ?? 0);
          if (section === 'boom-clamp') {
            if (rearX === undefined) return (current) => ({ update: current });
            const start = pixel(hit.clone());
            return (current, x, y) => {
              const target: Pixel = [start[0] + x, start[1] + y];
              const project = (value: number) => pixel(hit.clone().add(new Vector3(mm(value - rearX), 0, 0)));
              const desired = closestPosition(slots[0], slots[slots.length - 1], rearX, target, project);
              const checked = guardBoomSlide(collisionModel(current), desired);
              return { update: { ...current, boomX: checked.x }, hit: checked.hit };
            };
          }
          const mount = boomMount(deskId, boomArm, rearX);
          const pose = boomPose ?? defaultBoomPose;
          if (pose.fold) {
            return (current, x, y) => {
              const checked = guardBoomPose(collisionModel(current), foldedMicDrag(pose, x, y));
              return { update: { ...current, boomPose: checked.pose }, hit: checked.hit };
            };
          }
          const axis = new Vector3(0, 1, 0);
          const origin = atDeskTop.clone().add(new Vector3(mm(mount.x), 0, mm(mount.z)));
          const point = (trial: typeof pose) => new Vector3(...boomPoints(trial).tip)
            .multiplyScalar(mm(1)).applyAxisAngle(axis, mount.yaw).add(origin);
          const offset = hit.clone().sub(point(pose));
          const start = pixel(hit.clone());
          const project = (trial: typeof pose) => pixel(point(trial).add(offset));
          return (current, x, y) => {
            const target: Pixel = [start[0] + x, start[1] + y];
            let next = current.boomPose ?? pose;
            for (let pass = 0; pass < 3; pass++) {
              for (const joint of ['yaw', 'lower', 'upper'] as const) {
                const [min, max] = boomLimits[joint];
                const value = closestPosition(min, max, next[joint], target, (angle) => project({ ...next, [joint]: angle }));
                next = { ...next, [joint]: value };
              }
            }
            const model = collisionModel(current);
            const checked = guardBoomPose(model, next);
            if (!checked.hit) return { update: { ...current, boomPose: checked.pose } };
            // At a surface, allow another joint to move along it if that brings the
            // microphone closer to the pointer.
            const error = (trial: typeof pose) => {
              const [px, py] = project(trial);
              return Math.hypot(px - target[0], py - target[1]);
            };
            let best = checked.pose;
            for (const joint of ['yaw', 'lower', 'upper'] as const) {
              const candidate = { ...best, [joint]: next[joint] };
              if (error(candidate) >= error(best)) continue;
              const alternate = guardBoomPose({ ...model, boomPose: best }, candidate);
              if (error(alternate.pose) + 0.5 < error(best)) best = alternate.pose;
            }
            return { update: { ...current, boomPose: best }, hit: checked.hit };
          };
        }
        if (section === 'desktop-devices' || section === 'hub' || section === 'audioInterface' || section === 'laptop' ||
            section === 'charger' || section === 'pc' || section === 'mac' || section === 'space') {
          const surface = { deskId, monitors: layout, magpad, keyboard, mouse, hub, audioInterface, laptop, charger, pc, mac, spaces, deviceOffset, riser,
            speakerStands, speakerModel, speakerAim, speakerPositions };
          const placed = section === 'desktop-devices' || section === 'space' ? undefined : devicePositions(surface)[section];
          const origin = section === 'desktop-devices'
            ? keyboard && clampDeviceOffset(deskId, keyboard, deviceOffset, surface)
            : section === 'space' ? spaces?.[index]?.position : placed?.position;
          if (!origin) return current => ({ update: current });
          const [startX, startZ] = origin;
          const base = placed?.y ?? surfaceHeight(surface, 'desk');
          const normal = new Vector3(0, 1, 0);
          // Keep the same spot on the device under the pointer on either surface.
          const planeAt = (y: number) => new Plane(normal, -hit.y - mm(y - base));
          const deskPlane = planeAt(surfaceHeight(surface, 'desk'));
          const shelfPlane = placed && riser ? planeAt(surfaceHeight(surface, 'riser')) : undefined;
          const projected = new Vector3();
          const startPixel = screenPoint.clone();
          const targetAt = (plane: Plane): [number, number] | undefined =>
            raycaster.ray.intersectPlane(plane, projected)
              ? [startX + (projected.x - hit.x) / mm(1), startZ + (projected.z - hit.z) / mm(1)]
              : undefined;
          return (current, x, y) => {
            screenPoint.set(startPixel.x + 2 * x / bounds.width, startPixel.y - 2 * y / bounds.height);
            raycaster.setFromCamera(screenPoint, camera);
            const target = targetAt(deskPlane);
            if (!target) return { update: current };
            if (section === 'space') {
              const position = moveSpace(surface, index, target);
              return { update: spaces && position
                ? { ...current, spaces: spaces.map((space, i) => i === index ? { ...space, position } : space) } : current };
            }
            if (section !== 'desktop-devices') {
              const device = surface[section];
              const next = moveTableDevice(surface, section, target, shelfPlane && targetAt(shelfPlane));
              return { update: device && next ? { ...current, [section]: { ...device, ...next, surface: next.surface } } : current };
            }
            if (!keyboard) return { update: current };
            const offset = clampDeviceOffset(deskId, keyboard, target, surface);
            return { update: keyboardFits(surface, offset) ? { ...current, deviceOffset: offset } : current };
          };
        }
        if (section === 'hanger') {
          if (!hanger) return (current) => ({ update: current });
          const { anchor: [startX, , startZ] } = hangerPlacement(deskId, hanger);
          const start = pixel(hit.clone());
          return (current, x, y) => {
            const previous = current.hanger ?? hanger;
            const target: Pixel = [start[0] + x, start[1] + y];
            const candidate = (edge: typeof previous.edge) => {
              const { min, max } = hangerSpan(deskId, edge);
              const project = (offset: number) => {
                const { anchor: [railX, , railZ] } = hangerPlacement(deskId, { ...previous, edge, offset });
                return pixel(hit.clone().add(new Vector3(mm(railX - startX), 0, mm(railZ - startZ))));
              };
              const offset = closestPosition(-1, 1, edge === previous.edge ? previous.offset : 0, target, project);
              const [px, py] = project(offset);
              return { edge, offset, along: min + (max - min) * (1 + offset) / 2, min, max,
                distance: Math.hypot(px - target[0], py - target[1]) };
            };
            const same = candidate(previous.edge);
            let best = same;
            // Only switch near a shared corner. A pixel margin prevents flicker between rails.
            for (const edge of hangerEdges) {
              if (edge === same.edge || (same.edge !== 'front' && edge !== 'front')) continue;
              const corner = same.edge === 'front' && edge === 'left' ? same.min : same.max;
              if (Math.abs(same.along - corner) > 45) continue;
              const next = candidate(edge);
              if (next.distance + 10 < best.distance) best = next;
            }
            const checked = guardHanger(collisionModel(current),
              { ...previous, edge: best.edge, offset: best.offset });
            return { update: { ...current, hanger: checked.hanger }, hit: checked.hit };
          };
        }
        if (section === 'riser') {
          if (!riser) return (current) => ({ update: current });
          const { x: start, limit } = riserPlacement(deskId, riser.x);
          const project = (value: number) => pixel(hit.clone().add(new Vector3(mm(value - start), 0, 0)));
          const anchor = project(start);
          return (current, x, y) => {
            const previous = riserPlacement(deskId, current.riser?.x ?? start).x;
            const position = closestPosition(-limit, limit, previous, [anchor[0] + x, anchor[1] + y], project);
            const checked = guardRiser(collisionModel(current), { ...riser, x: position });
            return { update: { ...current, riser: checked.riser }, hit: checked.hit };
          };
        }
        if (section === 'height') {
          const project = (value: number) => pixel(hit.clone().add(new Vector3(0, mm(value - height), 0)));
          const anchor = project(height);
          return (current, x, y) => {
            const requested = Math.round(closestPosition(DESK_HEIGHT.min, DESK_HEIGHT.max, current.height, [anchor[0] + x, anchor[1] + y], project));
            const checked = guardHeight(collisionModel(current), requested);
            return { update: { ...current, height: checked.height }, hit: checked.hit };
          };
        }
        if (section === 'lid') {
          const { back } = deskGeometry(deskId, height);
          const hinge = new Vector3(0, mm(height + casterRise(casters) - dimensions.coverPivotDrop), mm(back + dimensions.coverPivotInset));
          const axis = new Vector3(1, 0, 0);
          const project = (value: number) => pixel(hit.clone().sub(hinge)
            .applyAxisAngle(axis, coverRotation(value) - coverRotation(cover)).add(hinge));
          const anchor = project(cover);
          return (current, x, y) => {
            const requested = Math.round(closestPosition(0, 100, current.cover, [anchor[0] + x, anchor[1] + y], project));
            const checked = guardCover(collisionModel(current), requested);
            return { update: { ...current, cover: checked.cover }, hit: checked.hit };
          };
        }
        const rig = screenRig(layout, index, deskId, riser);
        const pose = swivelStart ?? layout.screens[index].pose;
        const translated = (point: readonly [number, number, number]) => new Vector3(...point).multiplyScalar(mm(1)).add(atDeskTop);
        if (section === 'clamp') {
          const projected = (value: number) => pixel(hit.clone().add(new Vector3(mm(value - rig.clampX), 0, 0)));
          const min = rig.origin - rig.limit;
          const max = rig.origin + rig.limit;
          const sideways = Math.abs(projected(max)[0] - projected(min)[0]) > 12;
          const project = (value: number): Pixel => sideways ? [projected(value)[0], 0] : projected(value);
          const anchor = project(rig.clampX);
          return (current, x, y) => {
            const currentX = screenRig(current.monitors, index, deskId, riser).clampX;
            const position = closestPosition(min, max, currentX, [anchor[0] + x, anchor[1] + (sideways ? 0 : y)], project);
            return check(current, { ...current.monitors, clampPositions: {
              ...current.monitors.clampPositions, [rig.key]: position - rig.origin,
            } });
          };
        }
        const applyPose = (current: Adjustment, next: Pose) => check(current, withPose(current.monitors, index, next));
        if (section === 'screen') {
          const mode = forcedSwivel || swivelStart ? 'aim' : layout.screens[index].laptop ? 'position' : monitorDragMode;
          if (mode === 'tilt') {
            return (current, _, y) => applyPose(current, tiltPose(pose, rig.mount, y));
          }
          if (mode !== 'aim') {
            const gripOffset = hit.clone().sub(translated(rig.vesa));
            const [hitX, hitY] = pixel(hit.clone());
            const [aboveX, aboveY] = pixel(hit.clone().add(new Vector3(0, 0.01, 0)));
            const [sideX, sideY] = pixel(hit.clone().add(new Vector3(0.01, 0, 0)));
            const vertical = Math.hypot(aboveX - hitX, aboveY - hitY);
            const horizontal = Math.hypot(sideX - hitX, sideY - hitY);
            const depthWeight = Math.max(vertical, horizontal) / mm(10);
            const distance = { x: monitorSnapDistance(horizontal / 10), y: monitorSnapDistance(vertical / 10) };
            // Keep the grip in the plane of the camera view. From the side this
            // lets the pointer change desk depth as readily as it changes height.
            const project = (trial: Pose) => {
              const { vesa } = armPoints(rig.mount, rig.pivot, trial);
              const grip = translated(vesa).add(gripOffset);
              const cameraDepth = grip.clone().applyMatrix4(camera.matrixWorldInverse).z;
              return [...pixel(grip), cameraDepth * depthWeight] as const;
            };
            const [anchorX, anchorY, depth] = project(pose);
            const screen = layout.screens[index];
            const world = (trial: Pose) => armPoints(rig.mount, rig.pivot, trial).vesa;
            const neighbors = layout.screens.map((neighbor, otherIndex) => otherIndex === index || neighbor.laptop
              ? undefined : screenBounds(neighbor, neighbor.pose, screenRig(layout, otherIndex, deskId, riser).vesa));
            let latched: MonitorSnap | undefined;
            return (current, x, y) => {
              const target: Pixel = [anchorX + x, anchorY + y];
              const trial = dragMonitorPose(current.monitors.screens[index].pose, target, depth, project);
              if (dragSnap && !screen.laptop) {
                const snap = nearestMonitorSnap(screenBounds(screen, trial, world(trial)), neighbors, latched, distance);
                if (snap) {
                  const [tx, ty, tz] = world(trial);
                  const neighbor = neighbors[snap.neighbor]!;
                  const direction = Math.sign(tx - neighbor.x[1]) || 1;
                  // A millimeter-scale nudge can clear adjacent bezels when the
                  // arm's joint path would otherwise bump the target monitor.
                  for (const clearance of snap.axis === 'y' ? [0, 3, 8, 14] : [0]) {
                    const aligned = dragMonitorPose(trial, [tx + (snap.axis === 'x' ? snap.delta : direction * clearance),
                      ty + (snap.axis === 'y' ? snap.delta : 0)], tz, world);
                    const checked = applyPose(current, aligned);
                    const actual = checked.update.monitors.screens[index].pose;
                    const bounds = screenBounds(screen, actual, world(actual));
                    if (!checked.hit && Math.abs(bounds[snap.axis][snap.edge] - neighbor[snap.axis][snap.edge]) <= 1.5) {
                      latched = snap;
                      return { ...checked, guide: monitorSnapGuide(snap, bounds, neighbor) };
                    }
                    const screenContact = [checked.hit?.first, checked.hit?.second];
                    if (!screenContact.includes('monitor ' + (index + 1)) ||
                        !screenContact.includes('monitor ' + (snap.neighbor + 1))) break;
                  }
                }
              }
              latched = undefined;
              const checked = applyPose(current, trial);
              if (!checked.hit) return checked;
              // Continue from the point of contact along either screen axis.
              // Both alternate paths still pass through the same collision sweep.
              const stopped = checked.update.monitors.screens[index].pose;
              const [safeX, safeY, safeDepth] = project(stopped);
              const error = (next: Pose) => {
                const [px, py] = project(next);
                return Math.hypot(target[0] - px, target[1] - py);
              };
              let best = checked.update;
              let remaining = error(stopped);
              for (const axisTarget of [[target[0], safeY], [safeX, target[1]]] as const) {
                const next = applyPose(checked.update, dragMonitorPose(stopped, axisTarget, safeDepth, project));
                const gap = error(next.update.monitors.screens[index].pose);
                if (gap + 0.5 < remaining) {
                  remaining = gap;
                  best = next.update;
                }
              }
              return { update: best, hit: checked.hit };
            };
          }
          return (current, x) => applyPose(current, {
            ...pose,
            yaw: bounded(pose.yaw + x * 0.45, poses.yaw.min, poses.yaw.max),
          });
        }
        if (section === 'rotation') {
          const center = translated(rig.vesa);
          const head = new Quaternion().setFromEuler(new Euler(...headRotation(pose))).invert();
          const grip = hit.clone().sub(center).applyQuaternion(head);
          const project = (roll: number) => pixel(grip.clone().applyEuler(new Euler(...headRotation({ ...pose, roll }))).add(center));
          const anchor = project(pose.roll);
          return (current, x, y) => {
            const currentRoll = current.monitors.screens[index].pose.roll;
            const roll = closestPosition(poses.roll.min, poses.roll.max, currentRoll, [anchor[0] + x, anchor[1] + y], project);
            return applyPose(current, { ...pose, roll });
          };
        }
        const from = translated(section === 'lower' ? rig.pivot : rig.elbow);
        const to = translated(section === 'lower' ? rig.elbow : rig.vesa);
        const axis = to.sub(from);
        const distance = hit.clone().sub(from).dot(axis) / axis.lengthSq();
        const grip = bounded(distance, 0.08, 0.96);
        const project = (trial: Pose) => {
          const { elbow, vesa } = armPoints(rig.mount, rig.pivot, trial);
          return pixel(translated(section === 'lower' ? rig.pivot : elbow)
            .lerp(translated(section === 'lower' ? elbow : vesa), grip));
        };
        const anchor = project(pose);
        return (current, x, y) => applyPose(current, dragArmPose(
          current.monitors.screens[index].pose, section, [anchor[0] + x, anchor[1] + y], project,
        ));

        function check(current: Adjustment, monitors: Setup['monitors']) {
          const checked = guardMonitors(collisionModel(current), monitors, true);
          return { update: { ...current, monitors: checked.monitors }, hit: checked.hit };
        }
      }
    }

    function tracks(current: Drag, id: number) {
      return id === current.pointer || id === current.touch?.second?.id;
    }

    function move(event: PointerEvent) {
      if (!drag) { if (event.pointerType === 'mouse' && event.buttons === 0) cursor(pick(event)); return; }
      if (!tracks(drag, event.pointerId)) return;
      suppress(event);
      const touch = drag.touch;
      if (touch?.second?.id === event.pointerId) touch.second.x = event.clientX;
      else if (touch) touch.x = event.clientX;
      const x = (touch?.second ? (touch.x + touch.second.x) / 2 : event.clientX) - drag.start[0];
      const y = touch?.second ? 0 : event.clientY - drag.start[1];
      if (!drag.moved && Math.hypot(x, y) < 3) return;
      if (drag.last?.[0] === x && drag.last[1] === y) return;
      drag.last = [x, y];
      if (!drag.moved && popup && drag.section === 'screen') {
        const swivel = touch?.second || drag.swivel || monitorDragMode === 'aim';
        popup.dataset.screenDrag = swivel || monitorDragMode === 'tilt' ? 'adjust' : 'move';
      }
      drag.moved = true;
      const { update, hit, guide } = drag.adjust(drag.update, x, y);
      drag.update = update;
      drag.guide = guide;
      onContact(hit);
      setPreview(update);
      setGuide(guide);
    }

    function finish(save: boolean) {
      if (!drag) return;
      if (popup) delete popup.dataset.screenDrag;
      const complete = drag;
      drag = null;
      for (const id of [complete.pointer, complete.touch?.second?.id]) {
        if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
      }
      setPreview(null);
      setGuide(undefined);
      cursor(null);
      if (save && complete.moved) onCommit({ monitors: layout, height, cover, riser, hanger, hub, audioInterface, laptop, charger, pc, mac, spaces, deviceOffset, boomX, boomPose, speakerAim, speakerPositions, ergoArchHeight },
        complete.update, complete.index >= 0 && complete.section !== 'space' && complete.section !== 'speaker-aim' && complete.section !== 'speaker-slide' && complete.section !== 'light-height' ? complete.index : -1, complete.guide);
    }

    function pointerUp(event: PointerEvent) {
      if (!drag || !tracks(drag, event.pointerId)) return;
      move(event);
      finish(true);
    }

    function cancel(event: PointerEvent) {
      if (!drag || !tracks(drag, event.pointerId)) return;
      onContact();
      finish(false);
    }

    function leave() {
      highlight();
      if (!drag) cursor(null);
    }

    function keyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && drag) {
        suppress(event);
        onContact();
        finish(false);
      }
    }

    function wheel(event: WheelEvent) {
      if (drag) suppress(event);
    }

    canvas.addEventListener('pointerdown', pointerDown, true);
    canvas.addEventListener('pointermove', move, true);
    canvas.addEventListener('pointerup', pointerUp, true);
    canvas.addEventListener('pointercancel', cancel, true);
    canvas.addEventListener('lostpointercapture', cancel);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('wheel', wheel, { capture: true, passive: false });
    window.addEventListener('keydown', keyDown, true);

    return () => {
      canvas.removeEventListener('pointerdown', pointerDown, true);
      canvas.removeEventListener('pointermove', move, true);
      canvas.removeEventListener('pointerup', pointerUp, true);
      canvas.removeEventListener('pointercancel', cancel, true);
      canvas.removeEventListener('lostpointercapture', cancel);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('wheel', wheel, true);
      window.removeEventListener('keydown', keyDown, true);
      finish(false);
      highlight();
      canvas.style.cursor = initialCursor;
      setHover(null);
    };
  }, [readOnly, boomArm, micModel, speakerModel, boomPose, boomX, speakerAim, speakerPositions, speakerStands, ergoArchHeight, camera, cameraReset, casters, cover, deskId, hub, audioInterface, laptop, charger, pc, mac, spaces, mouse, deviceOffset, ethernet, gl, hanger, height, keyboard, magpad, layout, monitorDragMode,
    pcMount, onCommit, onContact, onLidMoving, renderedLidAngle, riser, scene]);

  return { hover, preview, guide };
}
