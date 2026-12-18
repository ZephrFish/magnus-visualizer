import { describe, expect, it } from 'vitest';
import { deskIds, getDesk } from '../src/catalog';
import { availableMagpadDesigns } from '../src/magpad';
import { makeLayout } from '../src/monitors';
import { defaultSetup } from '../src/setup';
import { secretlabCart } from '../src/shop';

describe('Secretlab US cart', () => {
  it.each(deskIds)('includes both boxes and exactly one selected mat on %s', deskId => {
    for (const finish of getDesk(deskId).finishes) {
      const setup = { ...defaultSetup, deskId, finish };
      expect(secretlabCart(setup).items).toHaveLength(2);
      for (const design of availableMagpadDesigns(deskId)) {
        const cart = secretlabCart({ ...setup, magpad: { design } });
        expect(cart.items.filter(item => item.name.includes('MAGPAD'))).toHaveLength(1);
        expect(cart.url).toMatch(/^https:\/\/secretlab\.co\/cart\/\d+:1(,\d+:1){1,2}\?storefront=true$/);
      }
    }
  });
  it('uses a single bundled mat and counts independent clamps', () => {
    const cart = secretlabCart({ ...defaultSetup, magpad: {}, monitors: makeLayout('dual','single','separate') });
    expect(cart.url).toBe('https://secretlab.co/cart/42004697055320:1,42004832518232:1,40011220418648:2?storefront=true');
    expect(secretlabCart({ ...defaultSetup, monitors: makeLayout('dual'), armFinish:'white' }).url).toContain('42058005839960:1');
  });
  it('keeps unverified vertical configurations out of the cart', () => {
    const cart = secretlabCart({ ...defaultSetup, monitors: makeLayout('quad') });
    expect(cart.manual).toHaveLength(1);
    expect(cart.items).toHaveLength(2);
  });
});
