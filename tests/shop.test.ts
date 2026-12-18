import { cableThemes } from '../src/cableThemes';
import { describe, expect, it } from 'vitest';
import { deskIds, getDesk } from '../src/catalog';
import { availableMagpadDesigns } from '../src/magpad';
import { makeLayout } from '../src/monitors';
import { chooseDesk, defaultSetup, readLibrary, parseSetup } from '../src/setup';
import { secretlabCart } from '../src/shop/cart';

describe('Secretlab US cart', () => {
  it('matches the default, removed and cable-required strip in the tray', () => {
    const fresh = readLibrary(null).active;
    expect(fresh.powerStrip).toBe(true);
    const removed = parseSetup({ ...fresh, powerStrip: undefined });
    expect(secretlabCart(removed).url).not.toContain('42161090560088');
    for (const setup of [fresh, { ...removed, monitors: makeLayout('single') }]) {
      expect(secretlabCart(setup).url.match(/42161090560088:1/g)).toHaveLength(1);
    }
  });
  it('matches bundle size and finish across desk changes and respects overrides', () => {
    for (const deskId of deskIds) {
      const setup = chooseDesk(defaultSetup, deskId);
      const xl = deskId === 'magnus-pro-xl' || deskId === 'magnus-pro-xxl';
      expect(secretlabCart(setup).url).toContain(xl ? '40619959648344:1' : '39296882606168:1');
      expect(secretlabCart({ ...setup, cableKit: 'white' }).url).toContain(xl ? '42057906225240:1' : '42057906126936:1');
      expect(secretlabCart(parseSetup({ ...setup, cableBundle: 'standard' })).url).toContain('39296882606168:1');
      expect(secretlabCart(parseSetup({ ...setup, cableKit: undefined })).items).toHaveLength(3);
    }
  });
  it('round-trips every theme and selects only its US variant', () => {
    for (const [id, theme] of Object.entries(cableThemes)) {
      const setup = parseSetup({ ...defaultSetup, cableBundle: theme.bundle, cableTheme: id });
      expect(setup.cableTheme).toBe(id);
      const cart = secretlabCart(setup);
      expect(cart.url).toContain(theme.variant + ':1');
      expect(cart.items.filter(item => item.name.includes('Cable management bundle'))).toHaveLength(1);
      expect(cart.items.some(item => item.name.includes(theme.name))).toBe(true);
    }
  });

  it('clears incompatible automatic themes and retains manual bundle choices', () => {
    const kit = parseSetup({ ...defaultSetup, cableTheme: 'jinxx' });
    expect(chooseDesk(kit, 'magnus-pro-xl').cableTheme).toBeUndefined();
    expect(chooseDesk({ ...kit, cableBundle:'standard' }, 'magnus-pro-xl').cableTheme).toBe('jinxx');
    expect(() => parseSetup({ ...kit, cableBundle:'xl' })).toThrow(/theme/);
    expect(() => parseSetup({ ...kit, cableTheme:'toString' })).toThrow(/theme/);
  });
  it.each(deskIds)('includes both boxes and exactly one selected mat on %s', deskId => {
    for (const finish of getDesk(deskId).finishes) {
      const setup = { ...defaultSetup, deskId, finish };
      expect(secretlabCart(setup).items).toHaveLength(4);
      for (const design of availableMagpadDesigns(deskId)) {
        const cart = secretlabCart({ ...setup, magpad: { design } });
        expect(cart.items.filter(item => item.name.includes('MAGPAD'))).toHaveLength(1);
        expect(cart.url).toMatch(/^https:\/\/secretlab\.co\/cart\/\d+:1(,\d+:1){3,4}\?storefront=true$/);
      }
    }
  });
  it('uses a single bundled mat and counts independent clamps', () => {
    const cart = secretlabCart({ ...defaultSetup, magpad: {}, monitors: makeLayout('dual','single','separate') });
    expect(cart.url).toBe('https://secretlab.co/cart/42004697055320:1,42004832518232:1,40011220418648:2,39296882606168:1,42161090560088:1?storefront=true');
    expect(secretlabCart({ ...defaultSetup, monitors: makeLayout('dual'), armFinish:'white' }).url).toContain('42058005839960:1');
  });
  it('keeps unverified vertical configurations out of the cart', () => {
    const cart = secretlabCart({ ...defaultSetup, monitors: makeLayout('quad') });
    expect(cart.manual).toHaveLength(1);
    expect(cart.items).toHaveLength(4);
  });
});
