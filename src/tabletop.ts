import { getDesk } from './catalog';
import { tabletopSpeakerBounds } from './contact';
import { clampDeviceOffset, desktopDevicePlacement, keyboardFootprint, mouseOf, type DeviceOffset } from './desktopDevices';
import { pcCases } from './pcMount';
import { spacePresets, spaceRect, type DeskSpace, type SpaceKind } from './deskSpaces';
import { deskGeometry } from './geometry';
import { nearestPosition, obstructions, overlaps, surfaceHeight, surfaceBounds, type DeviceSurface, type Rect } from './surfacePlacement';
import type { Setup } from './setup';
import { deskLaptops, laptopFootprint } from './tabletopLaptop';

// W × D × H in mm. Published sizes are kept separate from estimated
// working clearance for extended parts and controls.
export const dialProjection = 13.56;
export const scarlettRearRim = 2.6;
export const hubPowerX = { element: 36, owc: -39, ts4: 9 } as const;
export const interfaceUsbX = { scarlett: [-65, -50], m2: [-17] } as const;
export const tabletop = {
  laptop: deskLaptops,
  hub: {
    element: {
      name: 'CalDigit Element Hub · Thunderbolt 4',
      width: 114,
      depth: 70,
      height: 18,
      note: 'Host port on the right. Port spacing and feet estimated.',
      source: 'https://downloads.caldigit.com/TBT4-USB4-Element-Hub/CalDigit_TB4_Element_Hub_manual_EN.pdf#page=15',
    },
    owc: {
      name: 'OWC Thunderbolt 5 Hub',
      width: 178,
      depth: 78,
      height: 22,
      note: 'Port spacing, power button and feet estimated.',
      source: 'https://www.owc.com/solutions/thunderbolt-5-hub',
    },
    ts4: {
      name: 'CalDigit TS4 · upright dock',
      width: 42,
      depth: 113.4,
      height: 141,
      note: 'Upright. Depth follows the English manual (CalDigit lists 113.0 mm on its support page). Fins and port centers are estimated.',
      source: 'https://downloads.caldigit.com/TS4/CalDigit_TS4_Manual.pdf#page=17',
    },
  },
  // A tower standing on the desktop, front facing the user. Sizes are the case makers' published dimensions.
  pc: Object.fromEntries(Object.entries(pcCases).map(([id, c]) => [id, {
    name: c.name, ...c.dimensions, source: c.source, note: 'Feet, ports and panel details are estimated.',
  }])) as Record<keyof typeof pcCases, { name: string; width: number; height: number; depth: number; source: string; note: string }>,
  // Apple's current specs pages list these sizes for the M6 / M5 Pro Mac mini and M5 Max / M5 Ultra Mac Studio.
  mac: {
    mini: { name: 'Apple Mac mini', width: 127, depth: 127, height: 50, note: 'Port and vent details are estimated.',
      source: 'https://www.apple.com/mac-mini/specs/' },
    studio: { name: 'Apple Mac Studio', width: 197, depth: 197, height: 95, note: 'Port and vent details are estimated.',
      source: 'https://www.apple.com/mac-studio/specs/' },
  },
  charger: {
    anker737: {
      name: 'Anker 737 MagGo Charger · 3-in-1 Station',
      // 115.5 × 101 × 105 mm from the A2599 manual. Its axes are not labeled: width × depth × height is assumed.
      width: 115.5,
      depth: 101,
      height: 105,
      note: 'Axis order, stand, pads and the phone and watch shown on it are estimated.',
      source: 'https://salesforce-knowledge-download.s3.us-west-2.amazonaws.com/000011604/en_US/000011604.pdf#page=1',
    },
  },
  audioInterface: {
    scarlett: {
      name: 'Focusrite Scarlett 2i2 · 4th Gen',
      width: 180,
      depth: 117,
      height: 47.5,
      note: 'Control and connector positions estimated.',
      source:
        'https://userguides.focusrite.com/hc/en-gb/articles/19640392541202-Scarlett-2i2-4th-Gen-Specifications',
    },
    m2: {
      name: 'MOTU M2',
      width: 190.5,
      depth: 107.95,
      height: 44.45,
      note: 'Enclosure dimensions from a retailer, converted from inches. Modeled depth and height with protrusions are approximately 125 and 46.5 mm.',
      source: 'https://www.bhphotovideo.com/c/compare/MOTU_M2_vs_MOTU_M6_vs_MOTU_M4_vs_MOTU_MicroBook%2BIIc/BHitems/1514482-REG_1733035-REG_1514483-REG_1192938-REG',
    },
  },
} as const;

export type DeviceKind = keyof typeof tabletop;
export type TableDevice<K extends DeviceKind> = { model: keyof (typeof tabletop)[K]; position?: DeviceOffset; surface?: 'riser' };
type Surface = Pick<Setup, DeviceKind | 'deskId' | 'riser' | 'keyboard' | 'mouse' | 'deviceOffset' | 'monitors' | 'magpad' | 'speakerStands' | 'speakerModel' | 'speakerAim' | 'speakerPositions' | 'spaces'>;

export function parseDevice<K extends DeviceKind>(kind: K, input: unknown): TableDevice<K> | undefined {
  if (input === undefined) return;
  if (
    input &&
    typeof input === 'object' &&
    'model' in input &&
    typeof input.model === 'string' &&
    Object.hasOwn(tabletop[kind], input.model)
  ) {
    const position = 'position' in input ? input.position : undefined;
    const surface = 'surface' in input ? input.surface : undefined;
    // Earlier laptop links could specify a vertical mode; the stand is now the only mode.
    const vertical = 'vertical' in input ? input.vertical : undefined;
    if (
      (vertical === undefined || (kind === 'laptop' && vertical === true)) &&
      (surface === undefined || (surface === 'riser' && position !== undefined)) &&
      (position === undefined || (Array.isArray(position) && position.length === 2 && position.every(Number.isFinite)))
    ) {
      return {
        model: input.model as keyof (typeof tabletop)[K],
        ...(position && { position: position as DeviceOffset }),
        ...(surface === 'riser' && { surface }),
      };
    }
  }
  throw new Error('Invalid desktop device or placement.');
}

function keyboardArea(s: Surface): Rect | undefined {
  if (!s.keyboard) return;
  const mouse = mouseOf(s.mouse);
  const f = keyboardFootprint(s.keyboard, mouse);
  const { z } = desktopDevicePlacement(s.deskId, s.keyboard, mouse);
  const [x, dz] = clampDeviceOffset(s.deskId, s.keyboard, s.deviceOffset, s);
  return { left: x - f.left, right: x + f.right, back: z + dz - f.back, front: z + dz + f.front };
}

export function footprint(s: Surface, kind: DeviceKind) {
  if (kind === 'laptop' && s.laptop) return laptopFootprint(s.laptop.model);
  if (kind === 'hub' && s.hub) {
    const { width, depth, height } = tabletop.hub[s.hub.model];
    return { left: width / 2, right: width / 2, back: depth / 2, front: depth / 2, height };
  }
  if (kind === 'pc' && s.pc) {
    const { width, depth, height } = tabletop.pc[s.pc.model];
    return { left: width / 2, right: width / 2, back: depth / 2, front: depth / 2, height };
  }
  if (kind === 'mac' && s.mac) {
    const { width, depth, height } = tabletop.mac[s.mac.model];
    return { left: width / 2, right: width / 2, back: depth / 2, front: depth / 2, height };
  }
  if (kind === 'charger' && s.charger) {
    const { width, depth } = tabletop.charger[s.charger.model];
    // A phone on the stand reaches about 170 mm, above the station itself (estimated).
    return { left: width / 2, right: width / 2, back: depth / 2, front: depth / 2, height: 175 };
  }
  if (kind === 'audioInterface' && s.audioInterface) {
    const spec = tabletop.audioInterface[s.audioInterface.model];
    return {
      left: spec.width / 2,
      height: spec.height + (s.audioInterface.model === 'm2' ? 2 : 0),
      right: spec.width / 2,
      back: spec.depth / 2 + (s.audioInterface.model === 'm2' ? 3.15 : 0),
      front: spec.depth / 2 + (s.audioInterface.model === 'm2' ? dialProjection : 0),
    };
  }
}

function area(s: Surface, kind: DeviceKind, [x, z]: DeviceOffset): Rect {
  const f = footprint(s, kind)!;
  return { left: x - f.left, right: x + f.right, back: z - f.back, front: z + f.front };
}

const kinds = ['audioInterface', 'hub', 'laptop', 'charger', 'pc', 'mac'] as const;
export type Placement = { position: DeviceOffset; surface: DeviceSurface; y: number };

function defaultPosition(s: Surface, kind: DeviceKind): DeviceOffset {
  const { split } = deskGeometry(s.deskId, 0);
  const half = getDesk(s.deskId).width / 2;
  const f = footprint(s, kind)!;
  if (kind === 'laptop') return [half - f.right - 44, split + f.back + 45];
  if (kind === 'mac') return [-half + f.left + 40, split + f.back + 30];
  if (kind === 'pc') return [half - f.right - 30, split + f.back + 20];
  if (kind === 'charger') return [-half + f.left + 40, deskGeometry(s.deskId, 0).front - f.front - 40];
  // Reserve space behind the ports for the plugs and keep the typing area open.
  return [kind === 'hub' ? -half + f.left + 32 : half - f.right - 32, split + f.back + 34];
}

function occupiedArea(s: Surface, kind: DeviceKind, other: DeviceKind, placement: Placement, surface: DeviceSurface) {
  const y = surfaceHeight(s, surface);
  const top = y + footprint(s, kind)!.height;
  const otherTop = placement.y + footprint(s, other)!.height;
  if (placement.y < top && otherTop > y) return area(s, other, placement.position);
}

function place(
  s: Surface, kind: DeviceKind, target: DeviceOffset, surface: DeviceSurface,
  positions: Partial<Record<DeviceKind, Placement>>,
): Placement | undefined {
  const y = surfaceHeight(s, surface);
  const size = footprint(s, kind)!;
  const occupied = kind === 'laptop' ? tabletopSpeakerBounds(s, y, y + size.height) : [];
  const keys = surface === 'desk' && keyboardArea(s);
  if (keys) occupied.push(keys);
  if (surface === 'desk') occupied.push(...(s.spaces ?? []).map(spaceRect));
  for (const other of kinds) {
    const placement = positions[other];
    if (other === kind || !placement) continue;
    const rect = occupiedArea(s, kind, other, placement, surface);
    if (rect) occupied.push(rect);
  }
  const position = nearestPosition(s, size, target, occupied, surface);
  if (position) return { position, surface, y };
}

function shelfCenter(s: Surface): DeviceOffset | undefined {
  const bounds = surfaceBounds(s, 'riser');
  if (bounds) return [(bounds.left + bounds.right) / 2, (bounds.back + bounds.front) / 2];
}

// Shelf offsets are relative to the riser so devices follow it sideways.
export function devicePositions(s: Surface) {
  const positions: Partial<Record<DeviceKind, Placement>> = {};
  for (const kind of kinds) {
    const device = s[kind];
    if (!device) continue;
    if (device.surface === 'riser') {
      const center = shelfCenter(s);
      if (center && device.position) {
        const target: DeviceOffset = [center[0] + device.position[0], center[1] + device.position[1]];
        positions[kind] = place(s, kind, target, 'riser', positions) ?? place(s, kind, target, 'desk', positions);
        continue;
      }
    }
    positions[kind] = place(s, kind, device.surface ? defaultPosition(s, kind) : device.position ?? defaultPosition(s, kind), 'desk', positions);
  }
  return positions;
}

export function moveTableDevice(s: Surface, kind: DeviceKind, deskTarget: DeviceOffset, riserTarget?: DeviceOffset): { position: DeviceOffset; surface?: 'riser' } | undefined {
  if (!s[kind]) return;
  const positions = devicePositions(s);
  const bounds = surfaceBounds(s, 'riser');
  if (bounds && riserTarget) {
    const [x, z] = riserTarget;
    if (x >= bounds.left && x <= bounds.right && z >= bounds.back && z <= bounds.front) {
      const shelf = place(s, kind, riserTarget, 'riser', positions);
      const center = shelfCenter(s)!;
      if (shelf) {
        const position: DeviceOffset = [shelf.position[0] - center[0], shelf.position[1] - center[1]];
        return { position, surface: 'riser' };
      }
    }
  }
  const desk = place(s, kind, deskTarget, 'desk', positions);
  if (desk) return { position: desk.position };
}

export function keyboardFits(s: Surface, offset: DeviceOffset) {
  const keys = keyboardArea({ ...s, deviceOffset: offset });
  if (!keys || !s.keyboard) return true;
  const top = surfaceHeight(s, 'desk') + keyboardFootprint(s.keyboard, mouseOf(s.mouse)).height;
  const positions = devicePositions(s);
  if ((s.spaces ?? []).some((space) => overlaps(keys, spaceRect(space)))) return false;
  return kinds.every((kind) => {
    const placement = positions[kind];
    return !placement || placement.y >= top || !overlaps(keys, area(s, kind, placement.position));
  });
}

// Everything a desk space must stay clear of on the fixed desktop.
function deskOccupied(s: Surface, skip?: number) {
  const rects: Rect[] = [];
  const keys = keyboardArea(s);
  if (keys) rects.push(keys);
  const positions = devicePositions(s);
  for (const kind of kinds) {
    const placement = positions[kind];
    if (placement?.surface === 'desk') rects.push(area(s, kind, placement.position));
  }
  (s.spaces ?? []).forEach((space, i) => { if (i !== skip) rects.push(spaceRect(space)); });
  return rects;
}

const spaceFootprint = ({ width, depth, height }: Pick<DeskSpace, 'width' | 'depth' | 'height'>) =>
  ({ left: width / 2, right: width / 2, back: depth / 2, front: depth / 2, height: Math.max(height, 1) });

// Moves a space to the nearest clear spot on the fixed desktop.
export function moveSpace(s: Surface, index: number, target: DeviceOffset): DeviceOffset | undefined {
  const space = s.spaces?.[index];
  if (space) return nearestPosition(s, spaceFootprint(space), target, deskOccupied(s, index), 'desk');
}

// Adds a space at the front corner it fits best, or returns undefined when the desk is full.
export function addSpace(s: Surface, kind: SpaceKind): DeskSpace | undefined {
  const { width, depth, height } = spacePresets[kind];
  const bounds = surfaceBounds(s, 'desk')!;
  const target: DeviceOffset = [bounds.left + width / 2 + 40, bounds.front - depth / 2 - 30];
  const position = nearestPosition(s, spaceFootprint({ width, depth, height }), target, deskOccupied(s), 'desk');
  if (position) return { kind, width, depth, height, position };
}

// Resizes a space in place, nudging it to the nearest clear spot.
export function resizeSpace(s: Surface, index: number, size: Pick<DeskSpace, 'width' | 'depth' | 'height'>): DeskSpace | undefined {
  const space = s.spaces?.[index];
  if (!space) return;
  const position = nearestPosition(s, spaceFootprint(size), space.position, deskOccupied(s, index), 'desk');
  if (position) return { ...space, ...size, position };
}

// Clear fixed desktop at a 10 mm grid. Clear zones count as used: they are reserved for work.
export function freeDeskArea(s: Surface) {
  const cell = 10;
  const bounds = surfaceBounds(s, 'desk')!;
  const cols = Math.floor((bounds.right - bounds.left) / cell);
  const rows = Math.floor((bounds.front - bounds.back) / cell);
  const blocked = [...deskOccupied(s), ...obstructions(s, surfaceHeight(s, 'desk'), 20)];
  const heights = new Array<number>(cols).fill(0);
  let free = 0;
  let best = { width: 0, depth: 0, area: 0 };
  for (let row = 0; row < rows; row++) {
    const z = bounds.back + (row + 0.5) * cell;
    for (let col = 0; col < cols; col++) {
      const x = bounds.left + (col + 0.5) * cell;
      const used = blocked.some((r) => x > r.left && x < r.right && z > r.back && z < r.front);
      heights[col] = used ? 0 : heights[col] + 1;
      if (!used) free++;
    }
    // Largest rectangle under the histogram of clear cells ending at this row.
    const stack: number[] = [];
    for (let col = 0; col <= cols; col++) {
      const h = col < cols ? heights[col] : 0;
      while (stack.length && heights[stack[stack.length - 1]] >= h) {
        const top = heights[stack.pop()!];
        const width = stack.length ? col - stack[stack.length - 1] - 1 : col;
        if (top * width > best.area) best = { width: width * cell, depth: top * cell, area: top * width };
      }
      stack.push(col);
    }
  }
  return { largest: { width: best.width, depth: best.depth }, share: free / (cols * rows) };
}
