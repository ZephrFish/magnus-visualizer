import { Vector3 } from 'three';
import { ergoArchScreenIndex } from './ergoArch';
import { trayGeometry } from './geometry';
import { monitorCableRoute, roundedCable } from './monitorCables';
import { screenRig } from './monitors';
import { pcMountGeometry } from './pcMount';
import type { Setup } from './setup';
import { webcamFit, webcams } from './webcams';

export function webcamCable(setup: Setup) {
  const { webcam, monitors, deskId, riser, pcMount } = setup;
  if (!setup.ergoArch || !webcam) return;
  const rigs = monitors.screens.map((_, i) => screenRig(monitors, i, deskId, riser));
  const index = ergoArchScreenIndex(monitors.screens, rigs);
  const route = monitorCableRoute(monitors, index, deskId, riser);
  if (!route) return;
  const fit = webcamFit(monitors.screens[index], webcam, setup.ergoArchHeight ?? 0);
  const local = (x: number, y: number, z: number) =>
    new Vector3(x,y,z).applyEuler(route.rotation).add(new Vector3(...rigs[index].vesa));
  const [x,y,z] = fit.seat;
  const portY = y + fit.centerY;
  const portZ = z + fit.outlet[2];
  // Leave slack behind the moving light, clear its arm to one side and
  // follow the screen cable through the arm guides into a separate lane.
  const points = [local(x,portY,portZ), local(x,portY,portZ-15),
    local(x+36,portY+6,portZ-41), local(x+42,portY,Math.min(fit.back-25,z-fit.hinge-16)),
    local(58,94,-29), local(59,27,-30),
    ...route.points.slice(3,-route.trayPoints.length).map(p => p.clone().add(new Vector3(0,-5,0)))];
  const tray = trayGeometry(deskId);
  const entry = route.trayPoints[0].clone().add(new Vector3(0,0,5));
  const inside = [entry, new Vector3(entry.x,tray.floor+28,tray.back+71)];
  if (pcMount) {
    // Estimated USB socket in the modelled motherboard I/O area.
    const { tower } = pcMountGeometry(deskId,pcMount);
    const [cx,cy,cz] = tower.at;
    const rear = cz - pcMount.depth/2;
    const exit = cx + 25;
    const outside = Math.min(tray.back-14,rear-55);
    const socketX = cx + (pcMount.model === 'o11d-evo' ? 16 : 57);
    inside.push(new Vector3(exit,tray.floor+28,tray.back+71),
      new Vector3(exit,tray.rim+14,tray.back+30), new Vector3(exit,tray.rim+14,outside),
      new Vector3(socketX,cy+110,outside),new Vector3(socketX,cy+95,rear-43),
      new Vector3(socketX,cy+95,rear));
  } else {
    // No computer selected. Park the data connector in the tray.
    inside.push(new Vector3(entry.x+(entry.x>0?-100:100),tray.floor+6,tray.back+71));
  }
  const path = [...points,...inside];
  const samples = roundedCable(path);
  const length = samples.reduce((sum,p,i) => i ? sum+p.distanceTo(samples[i-1]) : 0,0);
  return { path, inside, length, needsExtension: length > webcams[webcam].cable };
}
