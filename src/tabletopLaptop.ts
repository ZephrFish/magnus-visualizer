export const deskLaptops = {
  macbook14: {
    name: 'MacBook Pro 14-inch (2024)',
    width: 312.6, depth: 221.2, height: 15.5,
    source: 'https://support.apple.com/en-us/121552',
  },
  macbook16: {
    name: 'MacBook Pro 16-inch (2024)',
    width: 355.7, depth: 248.1, height: 16.8,
    source: 'https://support.apple.com/en-us/121554',
  },
} as const;

export type DeskLaptopModel = keyof typeof deskLaptops;

export const verticalStand = {
  name: 'Twelve South BookArc Flex',
  width: 214, depth: 93, height: 55,
  thicknessLimit: 25.4,
  seatHeight: 12, // Estimated from the product gallery.
  source: 'https://www.twelvesouth.com/products/bookarc-flex',
} as const;

export function laptopFootprint(model: DeskLaptopModel) {
  const laptop = deskLaptops[model];
  const halfAcross = verticalStand.depth / 2;
  const halfAlong = laptop.width / 2;
  const foot = verticalStand.width / 2;
  return {
    left: halfAcross, right: halfAcross, back: halfAlong, front: halfAlong,
    height: verticalStand.seatHeight + laptop.depth,
    // The chassis can extend beyond the shelf while the stand stays fully supported.
    support: { left: halfAcross, right: halfAcross, back: foot, front: foot },
  };
}
