import type { DeviceOffset } from './desktopDevices';
import type { Rect } from './surfacePlacement';

// Starting sizes in mm. They are typical sizes, not measurements of a product, and every one can be edited.
// A clear zone has no height: nothing may be placed on it, whatever its height.
export const spacePresets = {
  zone: { name: 'Clear work zone', width: 450, depth: 300, height: 0 },
  notebook: { name: 'A4 notebook', width: 210, depth: 297, height: 15 },
  mug: { name: 'Mug', width: 90, depth: 90, height: 100 },
  lamp: { name: 'Lamp base', width: 180, depth: 180, height: 450 },
  other: { name: 'Other item', width: 200, depth: 150, height: 100 },
} as const;
export type SpaceKind = keyof typeof spacePresets;
export const spaceKinds = Object.keys(spacePresets) as SpaceKind[];
export const spaceLimits = { width: [30, 1200], depth: [30, 600], height: [1, 800] } as const;
export const maxSpaces = 12;

export interface DeskSpace {
  kind: SpaceKind;
  width: number;
  depth: number;
  height: number;
  position: DeviceOffset;
}

export function spaceRect({ width, depth, position: [x, z] }: DeskSpace): Rect {
  return { left: x - width / 2, right: x + width / 2, back: z - depth / 2, front: z + depth / 2 };
}

const within = (value: unknown, [min, max]: readonly [number, number]): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

export function parseSpaces(value: unknown): DeskSpace[] | undefined {
  if (value === undefined) return;
  if (!Array.isArray(value) || value.length > maxSpaces) throw new Error('This setup contains invalid desk spaces.');
  return value.map((item: unknown): DeskSpace => {
    const space = item as Partial<DeskSpace> | null;
    const kind = spaceKinds.find((id) => id === space?.kind);
    const position = space?.position;
    if (!space || !kind || !within(space.width, spaceLimits.width) || !within(space.depth, spaceLimits.depth) ||
        !(kind === 'zone' ? space.height === 0 : within(space.height, spaceLimits.height)) ||
        !Array.isArray(position) || position.length !== 2 || !position.every((n) => within(n, [-2000, 2000]))) {
      throw new Error('This setup contains invalid desk spaces.');
    }
    return { kind, width: space.width!, depth: space.depth!, height: space.height!, position: [position[0], position[1]] };
  });
}
