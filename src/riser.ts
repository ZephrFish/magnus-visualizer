import { getDesk, type DeskId, type Finish } from './catalog';
import { deskGeometry } from './geometry';
import type { Point } from './setup';

export const riserSpec = {
  id: 'magnus-desk-riser',
  name: 'MAGNUS Desk Riser',
  width: 868,
  depth: 294,
  overallHeight: 154,
  platformTop: 124,
  platformUnderside: 102,
  insideColumns: 560,
  // The illustrated mounting strip sits between the columns. Inset the preview
  // boundary from both inner faces because the red zone has no dimension callouts.
  armZoneHalfWidth: 240,
  loadLimit: 70,
  manual: 'https://assets.secretlab.co/assets/secretlab-magnus-desk-riser-assembly-guide-and-user-manual-en.pdf#page=5',
  storefront: 'https://secretlab.co/products/magnus-desk-riser',
  whiteSku: 'M-RISER-WHITE',
} as const;

export interface Riser {
  id: typeof riserSpec.id;
  finish?: Finish;
  x: number;
}

// Read from the orthographic drawing against its published dimension lines.
export const riserRearOverhang = 99;
const drawing = { columnWidth: 50, columnDepth: 80, rearOverhang: riserRearOverhang, bevel: 12, sideCoverWidth: 16, jawWidth: 40, jawDepth: 74 } as const;
const jawGauge = 4;
const spineGauge = 4;
const coverGauge = 1.5;

type Section = readonly [z: number, y: number];

export function riserPlacement(deskId: DeskId, requestedX: number) {
  const desk = getDesk(deskId);
  const edge = deskGeometry(deskId, 0).split;
  const limit = (desk.width - riserSpec.width) / 2;
  const x = Math.max(-limit, Math.min(limit, requestedX));
  const back = edge - drawing.rearOverhang;
  return { x, limit, edge, back };
}

export function riserGeometry(deskId: DeskId, requestedX: number) {
  const desk = getDesk(deskId);
  const { x, limit, edge, back } = riserPlacement(deskId, requestedX);
  const front = back + riserSpec.depth;
  const top = riserSpec.platformTop;
  const underside = riserSpec.platformUnderside;
  const platform: Section[] = [[back + drawing.bevel, underside], [front - drawing.bevel, underside], [front, top], [back, top]];
  const cover: Section[] = [[back + drawing.bevel * coverGauge / (top - underside), top - coverGauge],
    [front - drawing.bevel * coverGauge / (top - underside), top - coverGauge], [front, top], [back, top]];
  const core: Section[] = [platform[0], platform[1], cover[1], cover[0]];
  const jawBottom = top - riserSpec.overallHeight;
  const jawTop = jawBottom + jawGauge;
  const clamps = [-1, 1].map((side) => {
    const center = x + side * (riserSpec.insideColumns + drawing.columnWidth) / 2;
    const column = {
      size: [drawing.columnWidth, underside, drawing.columnDepth] as Point,
      at: [center, underside / 2, edge + drawing.columnDepth / 2] as Point,
    };
    const jaw: Section[] = [
      [edge + drawing.jawDepth, jawBottom], [edge + 3, jawBottom], [edge - 2, jawBottom + 1.5],
      [edge - spineGauge, jawBottom + 5], [edge - spineGauge, 0], [edge, 0], [edge, jawBottom + 6],
      [edge + 3, jawTop], [edge + drawing.jawDepth, jawTop],
    ];
    const pad = { size: [drawing.jawWidth - 4, -desk.thickness - jawTop, drawing.jawDepth - 10] as Point,
      at: [center, (jawTop - desk.thickness) / 2, edge + drawing.jawDepth / 2 + 2] as Point };
    const collisions = [
      column,
      { size: [drawing.jawWidth, -jawTop, spineGauge] as Point, at: [center, jawTop / 2, edge - spineGauge / 2] as Point },
      { size: [drawing.jawWidth, jawGauge, drawing.jawDepth + 2] as Point,
        at: [center, (jawBottom + jawTop) / 2, edge + (drawing.jawDepth - 2) / 2] as Point },
      pad,
    ];
    return { center, column, jaw, pad, start: center - drawing.jawWidth / 2, width: drawing.jawWidth, collisions };
  });

  // Enclose the sloped front and rear edges while keeping their lower clearance.
  const steps = 6;
  const thickness = (top - underside) / steps;
  const shelf = Array.from({ length: steps }, (_, i) => {
    const inset = drawing.bevel * (steps - i - 1) / steps;
    return {
      size: [riserSpec.width, thickness, riserSpec.depth - inset * 2] as Point,
      at: [x, underside + (i + 0.5) * thickness, (back + front) / 2] as Point,
    };
  });
  return { x, limit, edge, top, underside, platform, core, cover, clamps, sideCoverWidth: drawing.sideCoverWidth,
    collisions: [...shelf, ...clamps.flatMap(({ collisions }) => collisions)] };
}
