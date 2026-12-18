import type { Point } from './setup';

// Millimeters in the hanging yoke's frame. Published overall dimensions,
// estimated pivot, housing profiles and plug offsets. +Z faces the speaker.
export const microphones = {
  mv7: { name: 'Shure MV7+', connector: 'USB-C', mass: 0.5735,
    length: 169.5, width: 90, height: 164, diameter: 66, rear: 56, plug: 24,
    source: 'https://www.shure.com/en-US/docs/guide/MV7plus' },
  sm7b: { name: 'Shure SM7B', connector: 'XLR', mass: 0.764,
    length: 189.7, width: 96, height: 117, diameter: 63.5, rear: 62, plug: 53,
    source: 'https://www.shure.com/en-US/docs/guide/SM7B' },
  podmic: { name: 'RØDE PodMic', connector: 'XLR', mass: 0.937,
    length: 172, width: 109, height: 109, diameter: 62, rear: 58, plug: 53,
    source: 'https://edge.rode.com/pdf/products/108/PodMic_Datasheet_FA.pdf' },
} as const;
export type MicModel = keyof typeof microphones;

export function micGeometry(model: MicModel = 'mv7') {
  const spec = microphones[model];
  const { length, diameter, width, height, rear, plug } = spec;
  const top = -25;
  const y = top - height + diameter / 2;
  const z = 2;
  const socket: Point = model === 'sm7b' ? [0, top-19, z-27] : [model === 'mv7' ? 14 : 0, y, z - rear];
  const exit: Point = [socket[0], y, socket[2] - plug];
  const boxes: { at: Point; size: Point }[] = [
    { at: [0,y,z - rear + length/2], size: [diameter,diameter,length] },
    { at: [0,(top+y-12)/2,z], size: [width,top-y+12,26] },
    { at: [socket[0],socket[1],socket[2]-plug/2], size: [model === 'mv7' ? 12 : 20,20,plug] },
  ];
  return { spec, y, z, top, socket, exit, boxes };
}
