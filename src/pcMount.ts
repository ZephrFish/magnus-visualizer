import type { DeskId } from './catalog';
import { deskGeometry, preview } from './geometry';
import type { Point } from './setup';

export const pcMountSpec = {
  id: 'premium-pc-mount',
  name: 'Premium PC Mount',
  nominal: [219, 98, 414.5],
  width: { min: 170, max: 300 },
  height: { min: 354, max: 543 },
  maxMass: 25,
  manual: 'https://assets.secretlab.co/assets/magnus-pro-pack_secretlab-premium-pc-mount_assembly-guide.pdf#page=4',
  product: 'https://secretlab.co/products/premium-pc-mount?sku=MAG-PCMNT-BLK',
  testedCases: 'https://assets.secretlab.co/assets/pc-mount-compatible-case-en.pdf#page=1',
} as const;

export interface PcMount {
  id: typeof pcMountSpec.id;
  leg: 'left' | 'right';
  width: number;
  height: number;
  depth: number;
}

export const defaultPcMount: PcMount = { id: pcMountSpec.id, leg: 'right', width: 210, height: 450, depth: 420 };
// Depth is an input to the preview, independent of Secretlab's published mount limits.
export const casePreviewDepth = { min: 100, max: 1000 } as const;

export function parsePcMount(value: Record<string, unknown>): PcMount {
  const { id, leg, width, height, depth } = value;
  const inRange = (n: unknown, { min, max }: { min: number; max: number }): n is number =>
    typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
  if (id !== pcMountSpec.id || (leg !== 'left' && leg !== 'right') || !inRange(width, pcMountSpec.width) ||
    !inRange(height, pcMountSpec.height) || !inRange(depth, casePreviewDepth)) {
    throw new Error('This setup contains invalid PC mount settings.');
  }
  return { id, leg, width, height, depth };
}

interface Part {
  name: string;
  size: Point;
  at: Point;
  color: string;
}

export function pcMountGeometry(deskId: DeskId, mount: PcMount) {
  const legX = deskGeometry(deskId, 0).legCenterX;
  const side = mount.leg === 'right' ? 1 : -1;
  // Millimetres from the column center, inward. Hardware dimensions and installed offsets
  // not called out by Secretlab are reconstructed from the assembly diagrams.
  const position = (x: number, y: number, z = 0): Point => [side * (legX - x), y, z - preview.columnSetback];
  const part = (name: string, size: Point, x: number, y: number, z = 0, color = '#343739'): Part =>
    ({ name, size, at: position(x, y, z), color });
  const track = 48;
  const caseEdge = 58;
  // The modeled tray bottom reaches 134 mm below the desk. Leave room for the
  // case and width clamp below it until the underside mounting datum is measured.
  const caseTop = -154;
  const caseBottom = caseTop - mount.height;
  const clamp = caseEdge + mount.width;
  const bracketDepth = pcMountSpec.nominal[1];
  const baseLength = 170;
  const tower = part('PC tower', [mount.width, mount.height, mount.depth], caseEdge + mount.width / 2, caseTop - mount.height / 2, 0, '#262a30');
  const support = part('PC mount support', [baseLength, 5, bracketDepth], caseEdge + baseLength / 2, caseBottom - 7.5);
  const slideLength = 240;
  const parts = [
    part('Top mounting plate', [44, 5, 86], 24, -62),
    part('Receiver flange', [8, 66, 78], track - 8, -99),
    part('Captive plate', [35, 7, 78], track - 6, -133),
    part('Top channel', [116, 9, bracketDepth], track + 49, caseTop + 10),
    part('Width slide', [mount.width - 90, 5, 86], (caseEdge + 90 + clamp) / 2, caseTop + 9, 0, '#414648'),
    part('Clamp housing', [22, 16, bracketDepth], clamp + 8, caseTop + 10),
    part('Clamp jaw', [4, 81, 86], clamp + 2, caseTop - 36),
    part('Clamp pad', [2, 64, 82], clamp + 0.9, caseTop - 35, 0, '#1e2222'),
    part('Upper rail', [8, 343, 90], track, caseTop - 162),
    part('Lower carriage', [9, slideLength, 82], track + 4, caseBottom + 119),
    ...[-1, 1].flatMap((edge) => [
      part('Folded rail edge', [16, 343, 4], track + 1, caseTop - 162, edge * 47),
      part('Carriage lip', [16, slideLength, 4], track + 4, caseBottom + 119, edge * 43),
      part('Base pad', [baseLength - 16, 5, 15], caseEdge + baseLength / 2, caseBottom - 2.5, edge * 28, '#202526'),
    ]),
    part('Height latch housing', [7, 43, 43], track - 5, caseBottom + 186, 0, '#4b5051'),
    part('Height release', [3, 20, 21], track - 10, caseBottom + 186, 0, '#242728'),
    part('Width release', [11, 2, 16], clamp + 9, caseTop + 19, 0, '#202324'),
    support,
  ];
  const fasteners = [-1, 1].flatMap((x) => [-1, 1].map((z) => position(24 + x * 13, -65, z * 29)));
  const marks = Array.from({ length: 25 }, (_, i) => part('Adjustment track', [1, 1.9, 8], track - 4.3,
    Math.max(caseTop - 325, caseBottom + 188) + i * 5, 12, '#212627'))
    .filter(({ at }) => at[1] < caseTop - 60);
  return { parts, fasteners, tower, marks, support, minimumHeight: -support.at[1] + support.size[1] / 2 };
}
