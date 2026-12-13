import { DESK_HEIGHT, type DeskId } from './catalog';
import { deskGeometry, preview } from './geometry';
import type { Point } from './setup';

export const ethernetSpec = {
  id: 'magnus-ethernet-extender',
  name: 'Ethernet cable extender',
  width: 50.5,
  depth: 41,
  minLength: 525,
  maxLength: 1146,
  manual: 'https://assets.secretlab.co/assets/secretlab-magnetic-ethernet-cable-extender-user-manual.pdf#page=1',
  product: 'https://secretlab.co/products/ethernet-cable-extender',
} as const;

export interface EthernetExtender {
  id: typeof ethernetSpec.id;
  leg: 'left' | 'right';
}

// Front drawing proportions, scaled against the published 525 mm retracted length.
export const ethernetDrawing = {
  baseLength: 103,
  upperLength: 412,
  upperWidth: 42,
  upperJackInset: 15.5,
  lowerJackHeight: 73,
  plugBayHeight: 56,
  plugBayWidth: 41,
  plugNeckWidth: 14,
  plugNeckHeight: 9,
} as const;

interface Body {
  size: Point;
  at: Point;
}

export function ethernetGeometry(deskId: DeskId, height: number, leg: EthernetExtender['leg']) {
  const desk = deskGeometry(deskId, height);
  const bottom = preview.footHeight + 5;
  // The combined installation inset leaves the published maximum length at full desk height.
  const top = height - (DESK_HEIGHT.max - ethernetSpec.maxLength - bottom);
  const length = top - bottom;
  const x = leg === 'left' ? -desk.legCenterX : desk.legCenterX;
  const rearLegFace = -preview.columnSetback - preview.legStageDepths[0] / 2;
  const front = rearLegFace - 3;
  const back = front - ethernetSpec.depth;
  const upperBottom = top - ethernetDrawing.upperLength;
  const baseTop = bottom + ethernetDrawing.baseLength;
  const railJoin = (baseTop + upperBottom) / 2;
  function body(width: number, depth: number, low: number, high: number, centerX = x): Body {
    return { size: [width, high - low, depth], at: [centerX, (high + low) / 2, front - depth / 2] };
  }

  const upper = body(ethernetDrawing.upperWidth, 32, upperBottom, top);
  const outerRail = body(35, 27, railJoin - 14, upperBottom + 8);
  const innerRail = body(29, 23, baseTop - 8, railJoin + 14);
  const shoulder = body(ethernetSpec.width, ethernetSpec.depth, bottom + ethernetDrawing.plugBayHeight, baseTop);
  const rails = [-1, 1].map((side) => {
    const legWidth = (ethernetSpec.width - ethernetDrawing.plugBayWidth) / 2;
    return body(legWidth, ethernetSpec.depth, bottom, bottom + ethernetDrawing.plugBayHeight,
      x + side * (ethernetSpec.width - legWidth) / 2);
  });
  return {
    x, bottom, top, length, front, back, upper, shoulder, outerRail, innerRail,
    upperJack: { y: top - ethernetDrawing.upperJackInset, z: front - upper.size[2] },
    lowerJack: { y: bottom + ethernetDrawing.lowerJackHeight, z: back },
    // The lower foot has an open bay for the desk power plug.
    collision: [upper, outerRail, innerRail, shoulder, ...rails],
  };
}
