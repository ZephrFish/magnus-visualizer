import type { DeskId } from './catalog';
import { deskGeometry, integratedOutletFace, preview, trayGeometry } from './geometry';
import { magrgbGeometry } from './magrgb';
import type { Point, Setup } from './setup';

export function hasCables(setup: Setup) {
  return !!setup.pcMount || setup.monitors.screens.some(screen => !screen.laptop) || !!setup.speakerStands ||
    !!setup.boomArm || !!setup.ethernet || !!(setup.magrgb && magrgbGeometry(setup.deskId));
}

export function includesPowerStrip(setup: Setup) {
  return !!setup.powerStrip || hasCables(setup);
}

export const powerStripSpec = {
  name: 'Power Strip Surge Protector',
  acCount: 6,
  usbACount: 3,
  usbCCount: 1,
  // Photo-guided case envelope and receptacle spacing in millimeters.
  length: 330,
  depth: 59,
  height: 30,
  photo: 'https://images.secretlab.co/theme/common/magnus-pro-accessory-slides-power-strip.jpg',
  ports: 'https://blog.secretlab.co/stories/9-desk-accessories-to-get-organized-in-2024/',
  deskGuide: 'https://assets.secretlab.co/assets/secretlab-magnus-pro-assembly-guide-and-user-manual-2mbp-v2-en.pdf#page=12',
};

// Monitor plugs fill from the left, then the PC. Speakers use the far end.
export function rgbOutlet(setup: Setup) {
  const occupied = setup.monitors.screens.filter(screen => !screen.laptop).length + Number(!!setup.pcMount);
  const index = Math.max(4, occupied);
  return index < powerStripSpec.acCount - Number(!!setup.speakerStands) ? index : undefined;
}

export function powerStripGeometry(deskId: DeskId) {
  const { legCenterX } = deskGeometry(deskId, 0);
  const tray = trayGeometry(deskId);
  const left = -legCenterX + 82;
  const z = tray.back + 76;
  const top = tray.floor + powerStripSpec.height;
  const sockets: Point[] = Array.from({ length: powerStripSpec.acCount }, (_, index) =>
    [left + 82 + index * 29 + (index === 5 ? 19 : 0), top, z]);
  const outlet: Point = [-legCenterX, preview.integratedOutlet.y, integratedOutletFace(-preview.columnSetback)];
  const plug: Point = [outlet[0], outlet[1], outlet[2] - 18];
  const strainRelief: Point = [left - 10, tray.floor + 14, z];
  const feed: Point[] = [strainRelief, [left - 34, strainRelief[1], z], [outlet[0], tray.floor + 17, z + 16],
    [outlet[0], tray.floor + 30, plug[2] - 23], [outlet[0], plug[1], plug[2] - 23], plug];
  const usbC: Point = [left + powerStripSpec.length - 28, top, z + 12.5];
  return { left, z, top, usbC, floor: tray.floor, sockets, outlet, plug, strainRelief, feed };
}
