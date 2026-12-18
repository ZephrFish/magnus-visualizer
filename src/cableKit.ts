import type { DeskId } from './catalog';
import { deskGeometry, preview } from './geometry';
import type { Point } from './setup';

export const cableBundles = {
  standard: { name: 'Standard', anchors: 3, sheaths: 2, straps: 10, black: '39296882606168', white: '42057906126936' },
  xl: { name: 'XL', anchors: 9, sheaths: 2, straps: 20, black: '40619959648344', white: '42057906225240' },
} as const;
export type CableBundle = keyof typeof cableBundles;

export function defaultCableBundle(id: DeskId): CableBundle {
  return id === 'magnus-pro-xl' || id === 'magnus-pro-xxl' ? 'xl' : 'standard';
}

export const cableKitSpec = {
  name: 'Magnetic cable management',
  anchor: { width: 25.7, height: 11, depth: 25.7 },
  sheath: { width: 58.7, height: 265, depth: 16.8 },
  anchors: 'https://secretlab.co/products/magnetic-cable-anchors',
  sheaths: 'https://secretlab.co/products/magnetic-cable-sheath',
} as const;

export function anchorPosition(deskId: DeskId, entryX: number): Point {
  return [entryX, 0, deskGeometry(deskId, 0).split + 15];
}

export function legSheathGeometry(deskId: DeskId, deskHeight: number, side: 'left' | 'right') {
  const { legCenterX } = deskGeometry(deskId, deskHeight);
  const { height, depth } = cableKitSpec.sheath;
  const rear = -preview.columnSetback - preview.legStageDepths[0] / 2;
  const x = side === 'left' ? -legCenterX : legCenterX;
  const top = preview.footHeight + 360;
  const bottom = top - height;
  const cableZ = rear - depth / 2;
  const at: Point = [x, (top + bottom) / 2, cableZ];
  const cable: Point[] = [
    [x, deskHeight - 112, cableZ - 13],
    [x, deskHeight - 172, cableZ - 28],
    [x, top + 54, cableZ - 32],
    [x, top + 15, cableZ],
    [x, bottom - 12, cableZ],
    [x, 57, cableZ - 16],
    [x, 32, cableZ - 77],
    [x, 13, cableZ - 182],
  ];
  return { at, cable };
}
