import type { MountKind } from './monitors';
import type { Point } from './setup';

export const laptopSpec = {
  name: 'Laptop Mount Attachment',
  width: 290,
  depth: 210,
  diagonal: 17.3,
  minLoad: 0.5,
  maxLoad: 6,
  maxAngleFromLevel: 75,
  product: 'https://secretlab.co/products/laptop-mount-attachment',
  manual: 'https://assets.secretlab.co/assets/secretlab-laptop-mount-attachment-user-manual.pdf#page=2',
  compatibility: 'https://assets.secretlab.co/assets/secretlab-magnus-monitor-arm-setup-guide-en.pdf#page=5',
} as const;

export const acceptsLaptop = (mount: MountKind) => mount !== 'heavy';

// Local X/Y run along the tray, and +Z points towards the device it supports.
// Overall tray width and depth are published. The offsets and the generic laptop are estimates.
export const laptopPreview = {
  rear: 105,
  frontBend: -87,
  front: -105,
  panelZ: 33,
  gauge: 3,
  adapterWidth: 54,
  adapterHeight: 66,
  defaultTilt: 68,
  deviceWidth: 326,
  deviceDepth: 224,
  deviceHeight: 211,
  baseBottom: 38,
  baseThickness: 14,
  baseFront: -83,
  screenThickness: 6,
  hingePitch: 73 * Math.PI / 180,
} as const;

const preview = laptopPreview;
export const laptopHinge: Point = [
  0, preview.baseFront + preview.deviceDepth - 3, preview.baseBottom + preview.baseThickness - 1,
];
export const laptopBase: Point = [0, preview.baseFront + preview.deviceDepth / 2, preview.baseBottom + preview.baseThickness / 2];

export const laptopVents = [122, 105, 87.5, 70, 52.5, 35, 17.5, 0, -17.5, -35, -52.5, -70, -87.5, -105, -122].map((x) => {
  const middle = Math.abs(x);
  const [low, high] = middle >= 120 ? [-61, 73] : middle >= 103 ? [-71, 83]
    : middle >= 51 ? [-72, 88] : middle >= 34 ? [-72, 48] : [-72, -13 - (middle === 0 ? 9 : 0)];
  return { x, low, high };
});

export function laptopParts() {
  return [
    {
      name: 'laptop tray', size: [laptopSpec.width, preview.rear - preview.frontBend, preview.gauge] as Point,
      center: [0, (preview.rear + preview.frontBend) / 2, preview.panelZ + preview.gauge / 2] as Point,
    },
    { name: 'laptop tray', size: [laptopSpec.width, preview.frontBend - preview.front, 8] as Point,
      center: [0, (preview.frontBend + preview.front) / 2, 31] as Point },
    ...[-1, 1].map((side) => ({ name: 'laptop tray', size: [91, 3.3, 11] as Point,
      center: [side * 83, preview.frontBend + 5, preview.panelZ + preview.gauge + 5] as Point })),
    { name: 'laptop body', size: [preview.deviceWidth, preview.deviceDepth, preview.baseThickness] as Point, center: laptopBase },
  ];
}
