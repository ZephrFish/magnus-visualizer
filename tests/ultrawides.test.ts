import { describe, expect, it } from 'vitest';
import { deskIds } from '../src/catalog';
import { contacts } from '../src/contact';
import { makeLayout, screenSize } from '../src/monitors';
import { defaultSetup, parseSetup } from '../src/setup';
import { sharedSetup, shareHash } from '../src/sharing/links';

const presets = ['ultrawide40', 'ultrawide45', 'superwide57', 'dualUltrawide', 'tripleUltrawide', 'ultrawidePortraits'] as const;

describe.each(presets)('%s preset', (preset) => {
  it.each(deskIds)('fits without collisions on %s', (deskId) => {
    const setup = parseSetup({ ...defaultSetup, deskId, monitors: makeLayout(preset) });
    expect(contacts(setup)).toEqual([]);
  });
  it('round-trips through share links', () => {
    const setup = { ...defaultSetup, monitors: makeLayout(preset) };
    expect(sharedSetup(shareHash(setup))?.monitors.preset).toBe(preset);
  });
});

it('turns the wrapped wings in toward the user', () => {
  const [, left, right] = makeLayout('tripleUltrawide').screens;
  expect(left.pose.yaw).toBe(-right.pose.yaw);
  expect(Math.abs(left.pose.yaw)).toBe(25);
  expect(Math.round(screenSize(left).width)).toBe(810);
});

describe('ZSA Voyager', () => {
  it('has 26 keys on each half', async () => {
    const { keyboardLayout } = await import('../src/desktopDevices');
    const keys = keyboardLayout('voyager').keys;
    expect(keys.filter(k => k.x < 0)).toHaveLength(26);
    expect(keys.filter(k => k.x > 0)).toHaveLength(26);
  });
});

describe('PC on or under the desk', () => {
  it('saves either placement', () => {
    const under = { ...defaultSetup, pcMount: { id: 'premium-pc-mount', leg: 'right', width: 215, height: 469, depth: 447, model: 'north' } };
    expect(sharedSetup(shareHash(parseSetup({ ...defaultSetup, pc: { model: 'north' } })))?.pc?.model).toBe('north');
    expect(sharedSetup(shareHash(parseSetup(under)))?.pcMount?.model).toBe('north');
  });
});
