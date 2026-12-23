import { contacts } from './contact';
import { alignmentPoses } from './monitorAlignment';
import { freeStandPoints, screenRig, standPointOf, type MonitorLayout, type StandPoint } from './monitors';
import type { Setup } from './setup';

type Vec = [number, number, number];
type Model = Setup;

function withPoint(layout: MonitorLayout, index: number, standPoint: StandPoint): MonitorLayout {
  return { ...layout, screens: layout.screens.map((s, i) => i === index ? { ...s, standPoint } : s) };
}

// Aims the arm so the mount head reaches `target` and returns the first collision-free result.
function placeAt(model: Model, layout: MonitorLayout, index: number, target: Vec) {
  const rig = screenRig(layout, index, model.deskId, model.riser);
  return alignmentPoses(rig, layout.screens[index].pose, target)
    .map((pose) => ({ ...layout, screens: layout.screens.map((s, i) => i === index ? { ...s, pose } : s) }))
    .find((monitors) => !contacts({ ...model, monitors }).length);
}

// Keeps the laptop where it is while moving its arm to another free mount point on the stand.
export function moveToStandPoint(model: Model, index: number, point: StandPoint) {
  const { monitors } = model;
  if (!freeStandPoints(monitors, index).includes(point)) return;
  return placeAt(model, withPoint(monitors, index, point), index, screenRig(monitors, index, model.deskId, model.riser).vesa);
}

// Estimated spots for a laptop on a Vertical Stand arm, measured from the pole, outboard of the screens.
const spots = {
  beside: { label: 'Beside the screens', out: 394, y: 370, z: 230 },
  low: { label: 'Beside, keyboard height', out: 394, y: 150, z: 280 },
  tucked: { label: 'Tucked back', out: 394, y: 370, z: 60 },
} as const;
export type LaptopSpot = keyof typeof spots;
export const laptopSpots = Object.entries(spots).map(([id, { label }]) => ({ id: id as LaptopSpot, label }));

// Tries the laptop's own mount point first, then any free one on the stand.
export function laptopSpot(model: Model, index: number, spot: LaptopSpot) {
  const { monitors } = model;
  const own = standPointOf(monitors, index);
  if (!own || !monitors.screens[index]?.laptop) return;
  const rig = screenRig(monitors, index, model.deskId, model.riser);
  const { out, y, z } = spots[spot];
  const side = Math.sign(rig.clampX) || -1;
  const target: Vec = [rig.clampX + side * out, rig.surfaceY + y, rig.edge + 35 + z];
  for (const point of [own, ...freeStandPoints(monitors, index).filter((p) => p !== own)]) {
    const placed = placeAt(model, withPoint(monitors, index, point), index, target);
    if (placed) return placed;
  }
}
