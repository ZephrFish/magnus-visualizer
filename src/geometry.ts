import { getDesk, type DeskId } from './catalog';

export const mm = (value: number) => value / 1000;

// Reviewable visual parameters. These values have no authority for fit or clearance.
export const preview = {
  maxCoverAngle: 75,
  coverThickness: 11,
  seamWidth: 2,
  footWidth: 72,
  footDepth: 645,
  footHeight: 26,
  columnSetback: 93,
  trayBackInset: 10,
  trayWallThickness: 2,
} as const;

export function deskGeometry(id: DeskId, height: number) {
  const desk = getDesk(id);
  const back = -desk.depth / 2;
  const front = desk.depth / 2;
  const split = back + desk.coverDepth;

  return {
    back,
    front,
    split,
    topCenterZ: front - desk.fixedDepth / 2,
    // The drawn inner-width references the inner faces of the floor feet.
    legCenterX: (desk.clearFootWidth + preview.footWidth) / 2,
    liftY: height,
    trayBack: back + preview.trayBackInset,
    trayFloorY: -desk.thickness - desk.tray.storageHeight,
  };
}

export function coverRotation(percent: number) {
  return -(Math.PI / 180) * preview.maxCoverAngle * (percent / 100);
}
