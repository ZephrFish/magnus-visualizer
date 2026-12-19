import { getDesk } from './catalog';
import { clampDeviceOffset, desktopDevicePlacement, keyboardFootprint, type DeviceOffset } from './desktopDevices';
import { deskGeometry } from './geometry';
import { nearestPosition, overlaps, type Rect } from './surfacePlacement';
import type { Setup } from './setup';

// W × D × H in mm. Published sizes are kept separate from estimated
// working clearance for extended parts and controls.
export const dialProjection = 13.56;
export const tabletop = {
  hub: {
    element: {
      name: 'CalDigit Element Hub · Thunderbolt 4',
      width: 114,
      depth: 70,
      height: 18,
      note: 'Host port on the right. Port spacing and feet estimated.',
      source: 'https://www.caldigit.com/element-hub-support/',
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
      depth: 113,
      height: 141,
      note: 'Upright. Fins and port centers estimated from the chassis drawing.',
      source: 'https://www.caldigit.com/ts4-support/',
    },
  },
  charger: {
    belkin: {
      name: 'Belkin BoostCharge Pro 3-in-1',
      width: 133.73,
      depth: 133.73,
      height: 143.64,
      note: 'WIZ017. Arm spacing and pad angles estimated.',
      source:
        'https://www.belkin.com/au/p/3-in-1-wireless-charger-with-official-magsafe-charging-15w/P-WIZ017.html',
    },
    anker: {
      name: 'Anker 3-in-1 Cube',
      width: 58.42,
      depth: 58.42,
      height: 63.25,
      note: 'Y1811 folded. Estimated open size with watch tray extended is 94 × 62 × 100 mm.',
      source: 'https://service.anker.com/ca/article-description/Introduction-to-Anker-3-in-1-Cube-with-MagSafe',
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
      depth: 108,
      height: 45,
      note: 'Enclosure only. Estimated total size with feet, knobs and sockets is 190.5 × 125 × 47 mm.',
      source: 'https://paudio.com/product/motu-m2-audio-interface/',
    },
  },
} as const;

export type DeviceKind = keyof typeof tabletop;
export type TableDevice<K extends DeviceKind> = { model: keyof (typeof tabletop)[K]; position?: DeviceOffset };
type Surface = Pick<Setup, DeviceKind | 'deskId' | 'riser' | 'keyboard' | 'deviceOffset' | 'monitors' | 'magpad'>;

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
    if (
      position === undefined ||
      (Array.isArray(position) && position.length === 2 && position.every(Number.isFinite))
    ) {
      return {
        model: input.model as keyof (typeof tabletop)[K],
        ...(position && { position: position as DeviceOffset }),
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
  if (kind === 'hub' && s.hub) {
    const { width, depth, height } = tabletop.hub[s.hub.model];
    return { left: width / 2, right: width / 2, back: depth / 2, front: depth / 2, height };
  }
  if (kind === 'charger' && s.charger) {
    const spec = tabletop.charger[s.charger.model];
    const cube = s.charger.model === 'anker';
    return {
      left: spec.width / 2,
      height: cube ? 100 : spec.height,
      right: cube ? 64.5 : spec.width / 2,
      back: spec.depth / 2,
      front: cube ? 33.2 : spec.depth / 2,
    };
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
// Resolve again after desk, riser, keyboard or model changes without rewriting saved positions.
function place(s: Surface, kind: DeviceKind, requested: DeviceOffset | undefined, obstacles: Rect[]) {
  const f = footprint(s, kind)!;
  const { front } = deskGeometry(s.deskId, 0);
  const half = getDesk(s.deskId).width / 2;
  const target: DeviceOffset =
    requested ??
    (kind === 'hub'
      ? [-half + 165, front - 310]
      : kind === 'charger'
        ? [half - 125, front - 210]
        : [-half + 165, front - 135]);
  return nearestPosition(s, f, target, obstacles);
}

function obstacles(s: Surface) {
  const keys = keyboardArea(s);
  return keys ? [keys] : [];
}
// Preserve the placement priority of existing setups when adding a hub.
const kinds = ['charger', 'audioInterface', 'hub'] as const satisfies readonly DeviceKind[];
export function devicePositions(s: Surface) {
  const occupied = obstacles(s);
  const positions: Partial<Record<DeviceKind, DeviceOffset>> = {};
  for (const kind of kinds) {
    const device = s[kind];
    if (!device) continue;
    const point = place(s, kind, device.position, occupied);
    if (point) {
      positions[kind] = point;
      occupied.push(area(s, kind, point));
    }
  }
  return positions;
}

export function moveTableDevice(s: Surface, kind: DeviceKind, target: DeviceOffset) {
  const occupied = obstacles(s);
  const positions = devicePositions(s);
  for (const other of kinds) {
    const point = positions[other];
    if (other !== kind && point) occupied.push(area(s, other, point));
  }
  return place(s, kind, target, occupied);
}

export function keyboardFits(s: Surface, deviceOffset: DeviceOffset) {
  const keys = keyboardArea({ ...s, deviceOffset });
  const positions = devicePositions(s);
  return (
    !keys ||
    kinds.every((kind) => {
      const point = positions[kind];
      return !point || !overlaps(keys, area(s, kind, point));
    })
  );
}
