import { Euler, Vector3 } from 'three';
import { defaultSpeakerAim, desktopSpeakerSpec, speakers, type SpeakerModel, speakerMounts, speakerSpec } from './audioAccessories';
import { getDesk } from './catalog';
import { preview, trayGeometry } from './geometry';
import { trayLead } from './trayLead';
import { powerStripGeometry } from './powerStrip';
import type { Point, Setup } from './setup';

export const speakerPorts = {
  passive: [0, 45, -87] as Point,
  active: [22, 61, -87] as Point,
  power: [24, 23, -87] as Point,
};
// Approximate socket centers on the rear baffles, relative to the cabinet base.
export function portsFor(model: SpeakerModel) {
  if (model === 'mr3') return speakerPorts;
  const rear = -speakers[model].cabinetDepth / 2;
  return {
    passive: [0, 32, rear] as Point,
    active: [19, 35, rear] as Point,
    power: [-19, 24, rear] as Point,
  };
}

export const trayStart = 9;
export const speakerStrap: Point = [0, -7, -54];
const point = (x: number, y: number, z: number) => new Vector3(x, y, z);

export function speakerCableRoutes(setup: Setup) {
  const model = setup.speakerModel ?? 'mr3';
  const ports = portsFor(model);
  const powered = speakers[model].poweredSide;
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
    const channelX = x + (index ? -31 : 31);
    const entryX = Math.max(-tray.length / 2 + 31, Math.min(tray.length / 2 - 31, x + (index ? -1 : 1) * 45 + lane));
    const slotZ = z - preview.coverCableGap / 2;
    return [
      world(point(px, py + desktopSpeakerSpec.platformOffset, pz)),
      world(point(px, py + desktopSpeakerSpec.platformOffset, lip - 12)),
      world(point(lane, 8, lip - 12)),
      world(point(lane, -8, lip - 11)),
      world(point(lane, speakerStrap[1], speakerStrap[2])),
      point(channelX, platformY - 19, z - 15 + lane),
      point(channelX, platformY - 25, z + 12 + lane),
      point(channelX, 38, z + 12 + lane),
      point(entryX, 17, slotZ),
      point(entryX, -46, slotZ),
      point(entryX, tray.floor + 9, tray.back + 33),
    ];
  };
  const link = (index: number) => index === powered ? branch(index, ports.active, -4) : branch(index, ports.passive, 0);
  const left = link(0);
  const right = link(1);
  const power = branch(powered, ports.power, 4);
  const socket = powerStripGeometry(setup.deskId).sockets[5];
  power.splice(trayStart, 2, ...trayLead(setup.deskId, power[trayStart], socket, 5));
  return { left, right, power, socket };
}
