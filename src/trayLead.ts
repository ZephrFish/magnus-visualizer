import { Vector3 } from 'three';
import type { DeskId } from './catalog';
import { powerStripSpec } from './powerStrip';
import type { Point } from './setup';

// Millimetres relative to the desktop. Separate the runs on the tray floor,
// lifting only the portion crossing the XXL centre reinforcement.
export function trayLead(deskId: DeskId, entry: Vector3, socket: Point, lane: number) {
  const [x, top, z] = socket;
  const floorY = top - powerStripSpec.height + 3;
  const aisle = z + 105 - lane * 7;
  const distance = entry.x - x;
  const run = [entry];
  const height = (at: number) => floorY + (deskId === 'magnus-pro-xxl'
    ? 17 * Math.max(0, Math.min(1, (80 - Math.abs(at)) / 40)) : 0);
  // Leave slack where the cable drops from the slot and approaches the plug.
  if (Math.abs(distance) > 100) {
    run.push(new Vector3(entry.x, height(entry.x) + 12, aisle),
      new Vector3(entry.x - Math.sign(distance) * 24, height(entry.x - Math.sign(distance) * 24), aisle));
    if (deskId === 'magnus-pro-xxl') {
      for (const at of [80, 40, -40, -80]) {
        if (at < entry.x - 24 && at > x + 35) run.push(new Vector3(at, height(at), aisle));
      }
    }
    run.push(new Vector3(x + Math.sign(distance) * 35, floorY, aisle));
  }
  run.push(new Vector3(x, floorY + 6, aisle), new Vector3(x, top + 24, z + 46),
    new Vector3(x, top + 24, z), new Vector3(x, top + 11, z));
  return run;
}
