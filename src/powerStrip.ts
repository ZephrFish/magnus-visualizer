import type { DeskId } from './catalog';
import { deskGeometry, integratedOutletFace, preview, trayGeometry } from './geometry';
import type { Point } from './setup';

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
  return { left, z, top, floor: tray.floor, sockets, outlet, plug, strainRelief, feed };
}
