import { getDesk, type DeskId, type Finish } from './catalog';
import { deskGeometry, preview, sideFrameGeometry, trayGeometry } from './geometry';
import type { Point } from './setup';

export const hangerSpec = {
  id: 'magnetic-headphone-hanger',
  name: 'Magnetic headphone hanger',
  product: 'https://secretlab.co/products/magnetic-headphone-hanger',
  manual: 'https://assets.secretlab.co/assets/secretlab-magnetic-headphone-hanger-user-manual-en.pdf',
  length: 123.3,
  width: 62,
  height: 30,
  maxLoad: 0.8,
} as const;

export const hangerEdges = ['front', 'left', 'right'] as const;
export type HangerEdge = typeof hangerEdges[number];

export interface Hanger {
  id: typeof hangerSpec.id;
  edge: HangerEdge;
  /** Relative position on the clear span so resizing the desk preserves intent. */
  offset: number;
  headsetHidden?: boolean;
  headsetFinish?: Finish;
}

export const hangerHeadset = {
  name: 'Arctis Nova Pro Wireless',
  source: 'https://steelseries.com/gaming-headsets/arctis-nova-pro?color=black&connectivityType=wireless',
  // Photo-guided dimensions for the retracted hanging pose.
  centerZ: 43,
  cupX: 74,
  cupY: -119,
  cupSize: [37, 92, 80],
} as const;

export const defaultHanger: Hanger = { id: hangerSpec.id, edge: 'front', offset: -0.75 };

// Millimetres relative to the magnet contact plane and the edge the bracket registers against.
// Subdivision inside Secretlab's published envelope is inferred from the installation drawing.
export const hangerProfile = {
  back: -62,
  tip: hangerSpec.length - 62,
  step: 0,
  mountBottom: -5,
  saddleTop: -24,
  padThickness: 1.1,
  saddleBottom: -hangerSpec.height,
  lipTop: -22,
} as const;

export function hangerSpan(deskId: DeskId, edge: HangerEdge) {
  const desk = getDesk(deskId);
  const { front } = deskGeometry(deskId, 0);
  const half = hangerSpec.width / 2;
  const margin = 5;
  if (edge === 'front') {
    // The right-side controller occupies the front edge next to the right corner.
    return { min: -desk.width / 2 + half + margin, max: desk.width / 2 - preview.controlPanel.centerInset - preview.controlPanel.width / 2 - half - margin };
  }
  const rail = sideFrameGeometry(deskId, trayGeometry(deskId));
  return { min: rail.mountFront + half + margin, max: Math.min(front, rail.railFront + 6) - half - margin };
}

export function hangerPlacement(deskId: DeskId, { edge, offset }: Hanger) {
  const desk = getDesk(deskId);
  const { min, max } = hangerSpan(deskId, edge);
  const along = min + (max - min) * (1 + offset) / 2;
  const side = edge === 'left' ? -1 : 1;
  const front = edge === 'front';
  const anchor: Point = front
    ? [along, -desk.thickness, desk.depth / 2]
    : [side * (desk.width / 2 - preview.sideRailInset), -desk.thickness - preview.sideRailHeight, along];
  const angle = front ? 0 : side * Math.PI / 2;
  const axis: 0 | 2 = front ? 0 : 2;
  return { anchor, angle, min, max, along, axis };
}

export function hangerBodies(deskId: DeskId, hanger: Hanger) {
  const { anchor: [x, y, z], axis } = hangerPlacement(deskId, hanger);
  const { back, tip, mountBottom, saddleTop, saddleBottom, lipTop } = hangerProfile;
  const side = hanger.edge === 'left' ? -1 : 1;
  const body = (inner: number, outer: number, low: number, high: number) => {
    const reach = outer - inner;
    const depth = (inner + outer) / 2;
    const [widthX, widthZ] = axis === 0 ? [hangerSpec.width, reach] : [reach, hangerSpec.width];
    const at: Point = [x + (axis === 0 ? 0 : side * depth), y + (low + high) / 2, z + (axis === 0 ? depth : 0)];
    const size: Point = [widthX, high - low, widthZ];
    return { size, at };
  };
  return [
    body(back, -11, mountBottom, 0),
    body(-11, 7, saddleBottom, 0),
    body(7, tip - 6, saddleBottom, saddleTop + hangerProfile.padThickness),
    body(tip - 6, tip, saddleBottom, lipTop),
  ];
}

export function hangerHeadsetBodies(deskId: DeskId, hanger: Hanger) {
  if (hanger.headsetHidden) return [];
  const { anchor: [x, y, z], angle } = hangerPlacement(deskId, hanger);
  const [width, height, depth] = hangerHeadset.cupSize;
  const front = hanger.edge === 'front';
  const size: Point = front ? [width, height, depth] : [depth, height, width];
  const bodyY = y + hangerProfile.saddleTop + hangerProfile.padThickness + hangerHeadset.cupY;
  // The cushion extends farther inwards than the outer shell plate.
  return [-1, 1].map((side) => {
    const localX = side * (hangerHeadset.cupX - 4.5);
    const localZ = hangerHeadset.centerZ;
    const at: Point = [
      x + localX * Math.cos(angle) + localZ * Math.sin(angle),
      bodyY,
      z - localX * Math.sin(angle) + localZ * Math.cos(angle),
    ];
    return { size, at };
  });
}
