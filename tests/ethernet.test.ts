import { describe, expect, it } from 'vitest';
import { DESK_HEIGHT, deskIds } from '../src/catalog';
import { ethernetDrawing, ethernetGeometry, ethernetSpec } from '../src/ethernet';
import { deskGeometry, preview } from '../src/geometry';
import { riserSpec } from '../src/riser';
import { defaultSetup, parseSetup } from '../src/setup';

describe('MAGNUS Ethernet extender', () => {
  it.each(deskIds)('stays mounted to either leg across the full modeled stroke on %s', (deskId) => {
    const right = ethernetGeometry(deskId, DESK_HEIGHT.min, 'right');
    const left = ethernetGeometry(deskId, DESK_HEIGHT.min, 'left');
    const raised = ethernetGeometry(deskId, DESK_HEIGHT.max, 'right');
    expect(right.x).toBe(deskGeometry(deskId, 0).legCenterX);
    expect(left.x).toBe(-right.x);
    expect(right.bottom).toBeGreaterThan(preview.footHeight);
    expect(right.bottom).toBe(raised.bottom);
    expect(right.lowerJack).toEqual(raised.lowerJack);
    expect(raised.upperJack.y - right.upperJack.y).toBe(DESK_HEIGHT.max - DESK_HEIGHT.min);
    expect(right.length).toBeGreaterThanOrEqual(ethernetSpec.minLength);
    expect(raised.length).toBe(ethernetSpec.maxLength);
    expect(right.back).toBe(right.front - ethernetSpec.depth);
    expect(right.shoulder.size[0]).toBe(ethernetSpec.width);
  });

  it('places the powered-leg socket in the modeled open bay', () => {
    const { bottom } = ethernetGeometry('magnus-pro', 900, 'left');
    const low = preview.powerInlet.y - preview.powerInlet.height / 2 - bottom;
    const high = preview.powerInlet.y + preview.powerInlet.height / 2 - bottom;
    expect(low).toBeGreaterThan(ethernetDrawing.plugNeckHeight);
    expect(high).toBeLessThan(ethernetDrawing.plugBayHeight);
    const width = ethernetDrawing.plugNeckWidth +
      (ethernetDrawing.plugBayWidth - ethernetDrawing.plugNeckWidth) *
      Math.min(1, (low - ethernetDrawing.plugNeckHeight) / (17 - ethernetDrawing.plugNeckHeight));
    expect(width).toBeGreaterThan(preview.powerInlet.width);
  });

  it('persists the selected leg and keeps older risers during migration', () => {
    const riser = { id: riserSpec.id, x: 22, finish: 'black' } as const;
    const ethernet = { id: ethernetSpec.id, leg: 'left' } as const;
    const setup = { ...defaultSetup, riser, ethernet };
    expect(parseSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
    expect(parseSetup({ ...defaultSetup, version: 3, riser })).toEqual({ ...defaultSetup, riser });
    expect(() => parseSetup({ ...setup, ethernet: { ...ethernet, leg: 'front' } })).toThrow();
  });
});
