import { describe, expect, it } from 'vitest';
import { popupSide } from '../src/monitorPopup';

describe('monitor popup', () => {
  it('starts above when possible and otherwise picks the larger space', () => {
    expect(popupSide(78, 200)).toBe('above');
    expect(popupSide(45, 200)).toBe('below');
    expect(popupSide(45, 30)).toBe('above');
  });

  it('stays below through a move and orbit that open and close space above', () => {
    let side = popupSide(24, 340);
    for (const room of [89, 120, 78, 42]) {
      side = popupSide(room, 240, side);
      expect(side).toBe('below');
    }
  });

  it('absorbs small changes on either side and flips when crowded', () => {
    expect(popupSide(70, 200, 'above')).toBe('above');
    expect(popupSide(200, 70, 'below')).toBe('below');
    expect(popupSide(60, 200, 'above')).toBe('below');
    expect(popupSide(200, 60, 'below')).toBe('above');
    expect(popupSide(48, 53, 'above')).toBe('above');
    expect(popupSide(53, 48, 'below')).toBe('below');
  });
});
