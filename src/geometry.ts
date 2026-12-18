import { getDesk, type DeskId } from './catalog';

export const mm = (value: number) => value / 1000;

// Reviewable visual parameters. These values have no authority for fit or clearance.
export const preview = {
  // Riser gallery side elevation M-RISER-BLACK_01, scaled using the
  // 124 mm shelf. The open panel extends roughly 51 mm below the top.
  // Pivot offsets and the upright stop remain visual estimates.
  maxCoverAngle: 90,
  coverThickness: 18,
  coverCableGap: 19,
  coverEndInset: 3,
  coverPivotInset: 36,
  coverPivotDrop: 15,
  footWidth: 72,
  footDepth: 645,
  footHeight: 26,
  footShellBottom: 5,
  levelerEndInset: 38,
  footCenterZ: 20,
  footTipCut: 12,
  legStageLengths: [440, 445, 455],
  legStageDepths: [87, 79, 71],
  legHeadDepthBelowTop: 53,
  columnSetback: 93,
  legHeadRearOffset: 73,
  integratedOutlet: { y: -41, faceOffset: 3 },
  controlPanel: { width: 169, centerInset: 108 },
  powerInlet: { width: 30, height: 23, y: 59 },
  trayBackInset: 10,
  trayWallThickness: 2,
  trayRearBendRun: 24,
  trayFrontBendRun: 28,
  trayFallbackFloorDepth: 176,
  trayLegCutoutWidth: 98,
  sideRailInset: 9,
  sideRailWidth: 58,
  sideRailHeight: 30,
  sideRailRearInset: 9,
  sideRailFrontInset: 24,
  trayMountOverlap: 12,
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

export function integratedOutletFace(legZ: number) {
  return legZ - preview.legHeadRearOffset - preview.integratedOutlet.faceOffset;
}

export function coverGeometry(id: DeskId) {
  const desk = getDesk(id);
  return {
    // The drawing specifies the nominal rear zone. The visible slot is photo-guided.
    panelDepth: desk.coverDepth - preview.coverCableGap,
    panelWidth: desk.width - preview.coverEndInset * 2,
  };
}

export function legGeometry(desktopHeight: number) {
  const base = preview.footHeight;
  const [outerLength, middleLength, innerLength] = preview.legStageLengths;
  const outerTop = base + outerLength;
  const innerTop = desktopHeight - preview.legHeadDepthBelowTop;
  const overlap = (outerLength + middleLength + innerLength - (innerTop - base)) / 2;
  const middleBottom = outerTop - overlap;
  return {
    outer: [base, outerTop] as const,
    middle: [middleBottom, middleBottom + middleLength] as const,
    inner: [innerTop - innerLength, innerTop] as const,
  };
}

type TrayPoint = readonly [depth: number, height: number];

export function trayGeometry(id: DeskId) {
  const { tray } = getDesk(id);
  const { legCenterX, trayBack, trayFloorY } = deskGeometry(id, 0);
  const gauge = preview.trayWallThickness;
  const back = trayBack;
  const front = back + tray.depth;
  const rearBend = back + preview.trayRearBendRun;
  // Inner depth is reported for Pro/XL. The bend locations around it remain estimates.
  const frontBend = rearBend + (tray.reportedClearArea?.[1] ?? preview.trayFallbackFloorDepth);
  const floor = trayFloorY;
  const bottom = floor - gauge;
  const rim = bottom + tray.channelHeight;
  const profile: TrayPoint[] = [
    [back, rim], [rearBend, floor], [frontBend, floor],
    [frontBend, bottom], [rearBend - gauge, bottom], [back, rim - gauge * 3],
  ];
  const flange: TrayPoint[] = [
    [frontBend, floor], [frontBend + preview.trayFrontBendRun, rim], [front, rim],
    [front, rim - gauge], [frontBend + preview.trayFrontBendRun + gauge, rim - gauge], [frontBend, bottom],
  ];
  const halfLength = tray.length / 2;
  const cutoutHalf = preview.trayLegCutoutWidth / 2;
  const leftEnd = Math.max(-halfLength, -legCenterX - cutoutHalf);
  const rightEnd = Math.min(halfLength, legCenterX + cutoutHalf);
  const flangeSpans = [
    [-halfLength, leftEnd], [-legCenterX + cutoutHalf, legCenterX - cutoutHalf], [rightEnd, halfLength],
  ].filter(([start, end]) => end > start);

  return { profile, flange, flangeSpans, length: tray.length, floor, back, bottom, rim };
}

export function sideFrameGeometry(id: DeskId, tray: ReturnType<typeof trayGeometry>) {
  const desk = getDesk(id);
  const outerX = desk.width / 2 - preview.sideRailInset;
  const railRear = -desk.depth / 2 + desk.coverDepth + preview.sideRailRearInset;
  const railFront = desk.depth / 2 - preview.sideRailFrontInset;
  const mountRear = tray.back + 6;
  const mountFront = railRear + 26;
  const mountInnerX = tray.length / 2 - preview.trayMountOverlap;
  const mountSide: TrayPoint[] = [
    [mountRear, tray.rim + 6],
    [mountRear + 18, tray.bottom + 6],
    [mountFront - 24, tray.bottom + 6],
    [mountFront, -desk.thickness - preview.sideRailHeight + 4],
    [mountFront - 16, tray.rim + 10],
  ];
  return { outerX, railRear, railFront, mountRear, mountFront, mountInnerX, mountSide };
}
