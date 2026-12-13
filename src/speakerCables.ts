import { Euler, Vector3 } from 'three';
import { defaultSpeakerAim, desktopSpeakerSpec, speakerMounts, speakerSpec } from './audioAccessories';
import { getDesk } from './catalog';
import { preview, trayGeometry } from './geometry';
import { powerStripGeometry, powerStripSpec } from './powerStrip';
import type { Point, Setup } from './setup';

export const speakerPorts = {
  passive: [0, 45, -87] as Point,
  active: [22, 61, -87] as Point,
  power: [24, 23, -87] as Point,
};
export const speakerStrap: Point = [0, -7, -54];
const point = (x: number, y: number, z: number) => new Vector3(x, y, z);

export function speakerCableRoutes(setup: Setup) {
  const routes = speakerMounts(setup);
  if (routes.length !== 2) return undefined;
  const tray = trayGeometry(setup.deskId);
  const platformY = speakerSpec.height - getDesk(setup.deskId).thickness - 12;
  const branch = (index: number, port: Point, lane: number) => {
    const { x, z } = routes[index];
    const aim = setup.speakerAim?.[index] ?? defaultSpeakerAim;
    const radians = Math.PI / 180;
    const rotation = new Euler(aim.tilt * radians, aim.yaw * radians, 0, 'YXZ');
    const pivot = point(x, platformY, z + speakerSpec.pivotZ);
    const world = (at: Vector3) => at.applyEuler(rotation).add(pivot);
    const [px, py, pz] = port;
    const lip = -speakerSpec.depth / 2;
    const entryX = Math.max(-tray.length / 2 + 31, Math.min(tray.length / 2 - 31, x + (index ? -1 : 1) * 45 + lane));
    const slotZ = z - preview.coverCableGap / 2;
    return [
      world(point(px, py + desktopSpeakerSpec.platformOffset, pz)),
      world(point(px, py + desktopSpeakerSpec.platformOffset, lip - 12)),
      world(point(lane, 8, lip - 12)),
      world(point(lane, -8, lip - 11)),
      world(point(lane, speakerStrap[1], speakerStrap[2])),
      point(x + lane, platformY - 25, z - 10),
      point(x + lane, 38, z - 10),
      point(entryX, 17, slotZ),
      point(entryX, -46, slotZ),
      point(entryX, tray.floor + 9, tray.back + 33),
    ];
  };
  const left = branch(0, speakerPorts.passive, 0);
  const right = branch(1, speakerPorts.active, -4);
  const power = branch(1, speakerPorts.power, 4);
  const strip = setup.powerStrip ? powerStripGeometry(setup.deskId) : undefined;
  const socket = strip?.sockets.at(-1);
  const end = power[power.length - 1];
  if (socket) {
    const [x, y, z] = socket;
    const aisle = z + powerStripSpec.depth / 2 + 9;
    power.push(point(end.x, y + 19, aisle), point(x, y + 19, aisle), point(x, y + 19, z), point(x, y + 11, z));
  } else {
    power.push(point(end.x - 23, tray.floor + 5, tray.back + 55), point(end.x - 56, tray.floor + 5, tray.back + 58));
  }
  return { left, right, power, socket };
}
