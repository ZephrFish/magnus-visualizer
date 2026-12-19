import { getDesk } from './catalog';
import { tabletopSpeakerBounds } from './contact';
import { clampDeviceOffset, desktopDevicePlacement, keyboardFootprint, type DeviceOffset } from './desktopDevices';
import { deskGeometry } from './geometry';
import { nearestPosition, overlaps, surfaceHeight, surfaceBounds, type DeviceSurface, type Rect } from './surfacePlacement';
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
type Surface = Pick<Setup, DeviceKind | 'deskId' | 'riser' | 'keyboard' | 'deviceOffset' | 'monitors' | 'magpad' | 'speakerStands' | 'speakerModel' | 'speakerAim' | 'speakerPositions'>;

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
  const f = keyboardFootprint(s.keyboard);
  const { z } = desktopDevicePlacement(s.deskId, s.keyboard);
  const [x, dz] = clampDeviceOffset(s.deskId, s.keyboard, s.deviceOffset, s);
  return { left: x - f.left, right: x + f.right, back: z + dz - f.back, front: z + dz + f.front };
}

export function footprint(s: Surface, kind: DeviceKind) {
  if (kind === 'laptop' && s.laptop) return laptopFootprint(s.laptop.model);
  if (kind === 'hub' && s.hub) {
    const { width, depth, height } = tabletop.hub[s.hub.model];
    return { left: width / 2, right: width / 2, back: depth / 2, front: depth / 2, height };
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

const kinds = ['audioInterface', 'hub', 'laptop'] as const;
export type Placement = { position: DeviceOffset; surface: DeviceSurface; y: number };

function defaultPosition(s: Surface, kind: DeviceKind): DeviceOffset {
  const { split } = deskGeometry(s.deskId, 0);
  const half = getDesk(s.deskId).width / 2;
  const f = footprint(s, kind)!;
  if (kind === 'laptop') return [half - f.right - 44, split + f.back + 45];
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
  const top = surfaceHeight(s, 'desk') + keyboardFootprint(s.keyboard).height;
  const positions = devicePositions(s);
  return kinds.every((kind) => {
    const placement = positions[kind];
    return !placement || placement.y >= top || !overlaps(keys, area(s, kind, placement.position));
  });
}
