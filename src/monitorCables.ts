import { Euler } from 'three/src/math/Euler.js';
import { Vector3 } from 'three/src/math/Vector3.js';
import type { DeskId } from './catalog';
import { anchorPosition } from './cableKit';
import { headRotation, linkDimensions } from './contact';
import { deskGeometry, preview, trayGeometry } from './geometry';
import { clampGeometry, curveDepth, headOffset, screenRig, screenSize, type MonitorLayout } from './monitors';
import { trayLead } from './trayLead';
import { powerStripGeometry } from './powerStrip';
import { riserGeometry, type Riser } from './riser';
import type { Point } from './setup';

export const monitorCableSpec = {
  diameter: 5.5,
  preferredBend: 15,
  armGuide: 'https://assets.secretlab.co/assets/secretlab-magnus-monitor-arm-setup-guide-en.pdf#page=4',
  verticalGuide: 'https://assets.secretlab.co/assets/secretlab-magnus-vertical-monitor-stand-assembly-and-user-manual-en.pdf#page=5',
  deskGuide: 'https://assets.secretlab.co/assets/secretlab-magnus-pro-assembly-guide-and-user-manual-2mbp-v2-en.pdf#page=17',
};

export const cableRadius = monitorCableSpec.diameter / 2;
const up = new Vector3(0, 1, 0);
const bounded = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

function armGuide(from: Point, to: Point, offset: number) {
  const start = new Vector3(...from);
  const axis = new Vector3(...to).sub(start);
  const length = axis.length();
  axis.normalize();
  const side = new Vector3().crossVectors(up, axis).normalize();
  const underside = new Vector3().crossVectors(side, axis).multiplyScalar(offset);
  const at = (distance: number) => start.clone().addScaledVector(axis, distance).add(underside);
  // Keep the straight run inside the arm channel and expose slack at the joints.
  return [at(length - 33), at(33)];
}

export function monitorCableRoute(layout: MonitorLayout, index: number, deskId: DeskId, riser?: Riser,
  strip = powerStripGeometry(deskId), useAnchor = false) {
  const screen = layout.screens[index];
  if (!screen || screen.laptop) return undefined;
  const rig = screenRig(layout, index, deskId, riser);
  const { width, height } = screenSize(screen);
  const rotation = new Euler(...headRotation(screen.pose));
  const pivot = new Vector3(...rig.vesa);
  const portX = Math.min(36, width / 5);
  const portZ = headOffset + curveDepth(portX, screen.radius) - curveDepth(screen.offsetX, screen.radius);
  const port = new Vector3(portX - screen.offsetX, -height / 2 - screen.offsetY + Math.min(height / 4, 48), portZ);
  const fromPort = (x: number, y: number, z: number) => port.clone().add(new Vector3(x, y, z)).applyEuler(rotation).add(pivot);
  const socket = fromPort(0, 0, 0);
  const plug = fromPort(0, 0, -6);
  const [upperNearHead, upperNearElbow] = armGuide(rig.elbow, rig.vesa,
    linkDimensions(rig.mount === 'heavy').thickness / 2);
  const [lowerNearElbow, lowerNearBase] = armGuide(rig.pivot, rig.elbow,
    linkDimensions(rig.mount === 'heavy').thickness / 2);
  // Let the free spans hang below the moving joints, outside the steel links.
  const headLoop = fromPort(0, -22, -34);
  const elbowLoop = upperNearElbow.clone().lerp(lowerNearElbow, 0.5);
  elbowLoop.y = Math.min(upperNearElbow.y, lowerNearElbow.y, rig.elbow[1] - 19) - 18;

  const desk = deskGeometry(deskId, 0);
  const tray = trayGeometry(deskId);
  const slotZ = desk.split - preview.coverCableGap / 2;
  const limit = tray.length / 2 - 60;
  const { plateWidth } = clampGeometry(rig.mount, rig.edge, rig.thickness);
  const connector = rig.pivot[0] - rig.clampX;
  const side = Math.sign(connector) || Math.sign(-rig.origin) || 1;
  const lane = rig.mount === 'vertical' ? (index - rig.key - 1.5) * 8 : 0;
  let entryX = bounded(rig.clampX + side * (plateWidth / 2 + 16) + lane, -limit, limit);
  const guides: Vector3[] = [];

  let anchor: Point | undefined;
  let anchorRotation = 0;
  const rearEntry = layout.mountSurface === 'riser' && riser;
  if (rearEntry) {
    const shelf = riserGeometry(deskId, riser.x);
    const [left, right] = shelf.clamps;
    const inside = left.column.size[0] / 2 + 24;
    entryX = bounded(entryX + side * 10, left.center + inside, right.center - inside);
    const rear = shelf.platform[3][0];
    const bevel = shelf.platform[0][0] - rear;
    // The riser guide (p. 5) and M-RISER-BLACK_04 show an anchor seated
    // against the angled rear face. The cord turns forward into the lid gap.
    anchorRotation = -Math.PI / 2 - Math.atan2(bevel, shelf.top - shelf.underside);
    const midY = (shelf.top + shelf.underside) / 2;
    const midZ = rear + bevel / 2;
    if (useAnchor) anchor = [entryX, midY, midZ];
    const alongEdge = (distance: number) => new Vector3(entryX,
      midY + 6 * Math.cos(anchorRotation) - distance * Math.sin(anchorRotation),
      midZ + 6 * Math.sin(anchorRotation) + distance * Math.cos(anchorRotation));
    guides.push(new Vector3(entryX, shelf.top + 19, rig.edge + 19),
      new Vector3(entryX, shelf.top + 13, rear + 20),
      alongEdge(29), alongEdge(14), alongEdge(0), alongEdge(-14), alongEdge(-26),
      new Vector3(entryX, 72, rear + 36), new Vector3(entryX, 52, slotZ - 20),
      new Vector3(entryX, 25, slotZ));
  } else if (rig.mount === 'vertical') {
    const postX = rig.clampX + lane;
    guides.push(new Vector3(postX, rig.pivot[1] - 37, rig.edge + 7),
      new Vector3(postX, 59, rig.edge + 7), new Vector3(entryX, 38, useAnchor ? slotZ + 70 : rig.edge + 7));
  } else {
    guides.push(new Vector3(entryX, 32, useAnchor ? slotZ + 70 : rig.edge + 35));
  }
  if (useAnchor && !rearEntry) {
    anchor = anchorPosition(deskId, entryX);
    guides.push(new Vector3(entryX, 6, anchor[2] + 30), new Vector3(entryX, 6, anchor[2] + 14),
      new Vector3(entryX, 6, anchor[2]), new Vector3(entryX, 6, anchor[2] - 14),
      new Vector3(entryX, 6, slotZ + 6));
  }
  if (!rearEntry) guides.push(new Vector3(entryX, anchor ? 6 : 18, slotZ));
  const belowSlot = new Vector3(entryX, -43, slotZ);
  const socketIndex = layout.screens.slice(0, index).filter((item) => !item.laptop).length;
  const stripSocket = strip.sockets[socketIndex];
  const trayPoints = trayLead(deskId, belowSlot, stripSocket, socketIndex);

  return {
    socket, plug, rotation, socketIndex, stripSocket, anchor, anchorRotation, entry: { x: entryX, z: belowSlot.z }, trayPoints,
    points: [plug, fromPort(0, -4, -22), headLoop, upperNearHead, upperNearElbow, elbowLoop,
      lowerNearElbow, lowerNearBase, ...guides, ...trayPoints],
  };
}

// Fillet each polyline corner, allowing tighter transitions only where the available span
// requires it. This is a visual bend, independent of the actual cable's rated radius.
export function roundedCable(points: readonly Vector3[]) {
  const result = [points[0].clone()];
  for (let index = 1; index < points.length - 1; index++) {
    const center = points[index];
    const incoming = points[index - 1].clone().sub(center);
    const outgoing = points[index + 1].clone().sub(center);
    const minLeg = Math.min(incoming.length(), outgoing.length());
    if (minLeg < 0.01) continue;
    const angle = incoming.normalize().angleTo(outgoing.normalize());
    if (angle < 0.08 || angle > Math.PI - 0.08) {
      result.push(center.clone());
      continue;
    }
    const trim = Math.min(minLeg * 0.45, monitorCableSpec.preferredBend / Math.tan(angle / 2));
    const start = center.clone().addScaledVector(incoming, trim);
    const end = center.clone().addScaledVector(outgoing, trim);
    result.push(start);
    for (let step = 1; step <= 8; step++) {
      const t = step / 8;
      result.push(start.clone().multiplyScalar((1 - t) ** 2).addScaledVector(center, 2 * t * (1 - t)).addScaledVector(end, t ** 2));
    }
  }
  result.push(points[points.length - 1].clone());
  return result;
}
