import { Vector3 } from 'three';
import { trayGeometry } from './geometry';
import { monitorCableRoute } from './monitorCables';
import { pcCases, pcMountGeometry } from './pcMount';
import { powerStripGeometry } from './powerStrip';
import type { Setup } from './setup';

// Port locations and the over-rim drop are visual estimates.
// All coordinates move with the desktop, including the suspended PC.
export function pcCableRoutes(setup: Setup) {
  const { pcMount, deskId, monitors, riser } = setup;
  if (!pcMount) return;
  const { tower } = pcMountGeometry(deskId, pcMount);
  const [cx, cy, cz] = tower.at;
  const spec = pcMount.model && pcCases[pcMount.model];
  const rear = cz - pcMount.depth / 2;
  const tray = trayGeometry(deskId);
  const strip = powerStripGeometry(deskId);
  const bendY = tray.rim + 12;
  const dropZ = tray.back - 5;
  // From the rear connector to the top of the rear lip. Keep deeper towers
  // clear by returning toward the desk only above the top of the case.
  function drop(x: number, y: number, lane: number) {
    const bundleX = cx + lane * 8;
    const leadZ = rear - 55;
    const outside = Math.min(dropZ, leadZ - 12);
    const path = [new Vector3(x, y, rear), new Vector3(x, y, leadZ),
      new Vector3(bundleX, y + 24, outside), new Vector3(bundleX, cy + tower.size[1] / 2 + 10, outside)];
    if (outside < dropZ - 2) path.push(new Vector3(bundleX, tray.rim - 10, outside));
    path.push(new Vector3(bundleX, tray.rim - 6, dropZ), new Vector3(bundleX, bendY, dropZ));
    return path;
  }
  const displays = monitors.screens.flatMap((screen, index) => {
    if (screen.laptop) return [];
    const route = monitorCableRoute(monitors, index, deskId, riser, strip);
    if (!route) return [];
    const port = route.socketIndex;
    const gpu = drop(cx + (spec ? spec.gpuX : 0) + (port - 1.5) * 24,
      cy + (spec ? spec.gpuY : -pcMount.height * 0.09), port - 2);
    const exit = gpu[gpu.length - 1];
    // Bypass the single-cord magnetic anchor. Follow both arm guides, leaving
    // the light lead on the opposite side and the power cord in the centre.
    const separation = setup.cableKit && monitors.mountSurface === 'riser' ? 18 : 6;
    const offset = (p: Vector3, i: number) => p.clone().add(i < 3
      ? new Vector3(-26, 0, 0).applyEuler(route.rotation) : new Vector3(i >= 8 ? -separation : -6, 0, 0));
    const arm = route.points.slice(0, -route.trayPoints.length).map(offset);
    const entry = offset(route.trayPoints[0], 8);
    const laneZ = tray.back + 32 + port * 7;
    const laneY = tray.floor + 19 + port * 8;
    const inside = [entry, new Vector3(entry.x, bendY, laneZ + 28),
      new Vector3(entry.x, laneY, laneZ), new Vector3(exit.x, laneY, laneZ),
      new Vector3(exit.x, bendY, laneZ), exit];
    return [{ arm, inside, gpu, rotation: route.rotation }];
  });
  const socket = strip.sockets[displays.length];
  const psu = drop(cx + (spec ? spec.psuX : 46), cy + (spec ? spec.psuY : -pcMount.height / 2 + 39), 5);
  const exit = psu[psu.length - 1];
  const [x, y, z] = socket;
  const inside = [exit, new Vector3(exit.x, bendY, tray.back + 27),
    new Vector3(exit.x, y + 34, tray.back + 38),
    ...(exit.x - x > 460 ? [
      new Vector3(exit.x - 70, tray.floor + 5, tray.back + 64),
      new Vector3(strip.left + 400, tray.floor + 5, tray.back + 64),
      new Vector3(strip.left + 343, y + 34, tray.back + 38),
    ] : []),
    new Vector3(x, y + 34, tray.back + 38),
    new Vector3(x, y + 34, z), new Vector3(x, y + 11, z)];
  return { displays, psu, inside, socket };
}
