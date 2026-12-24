import { expect, test } from 'vitest';
import { sidebarAfterPanelChange, togglePanel } from '../src/studio';
import { makeLayout } from '../src/monitors';
import type { Point } from '../src/setup';
import { shareHash, sharedSetup } from '../src/sharing/links';
import { defaultSetup } from '../src/setup';
import { travel, useHistory, useStore } from '../src/store';

test('share fragments round trip and invalid links cannot replace the desk', () => {
  expect(sharedSetup('#setup=' + encodeURIComponent(JSON.stringify(defaultSetup)))).toEqual(defaultSetup);
  for (const hash of ['#setup=%', '#setup={}', '#setup=null', '#other']) expect(sharedSetup(hash)).toBeUndefined();
});

test('undo and redo preserve camera position and branch on the next desk edit', () => {
  const { change } = useStore.getState();
  change({height:800});
  change({view:'top'});
  travel('past');
  expect(useStore.getState().active).toMatchObject({height:defaultSetup.height,view:'top'});
  travel('future');
  expect(useStore.getState().active.height).toBe(800);
  travel('past');
  change({height:900});
  expect(useHistory.getState().future).toHaveLength(0);
});

test('compact links keep exact camera coordinates and screen settings', () => {
  const setup = { ...defaultSetup, monitors: makeLayout('dual'), camera: {
    position: [1.4567891,1.5,2.2] as Point, target: [0,0.74,0] as Point,
  }};
  const hash = shareHash(setup);
  expect(hash.length).toBeLessThan(JSON.stringify(setup).length / 2);
  expect(sharedSetup(hash)).toEqual(setup);
  expect(sharedSetup(shareHash(defaultSetup))).toEqual(defaultSetup);
  expect(sharedSetup('#s1.invalid')).toBeUndefined();
  expect(sharedSetup('#s1.'+'A'.repeat(128000))).toBeUndefined();
});

test('cloning is temporary across edits, undo and redo until explicitly saved', () => {
  const before = { ...defaultSetup, height: 860 };
  const shared = { ...defaultSetup, monitors: makeLayout('dual') };
  useStore.setState({ active: before, named: [], retained: undefined });
  useHistory.setState({ past: [], future: [] });
  const { load, change, save } = useStore.getState();
  load(shared, 'clone');
  expect(useStore.getState()).toMatchObject({ active: shared, named: [], retained: before });
  travel('past');
  expect(useStore.getState()).toMatchObject({ active: before, named: [], retained: undefined });
  travel('future');
  change({ height: 910 });
  expect(useStore.getState()).toMatchObject({ retained: before, named: [] });
  save('My copy');
  expect(useStore.getState().retained).toBeUndefined();
  expect(useStore.getState().named.map(entry => entry.setup)).toEqual([{ ...shared, height: 910 }]);
});

test('a panel shortcut only closes a panel that is already visible', () => {
  expect(togglePanel('view', 'view', true)).toBe('view');
  expect(togglePanel('view', 'view', false)).toBeUndefined();
  expect(togglePanel('desk', 'library', true)).toBe('library');
  expect(togglePanel(undefined, 'shop', true)).toBe('shop');
});

test('dismissing monitor controls preserves the mobile menu choice', () => {
  expect(sidebarAfterPanelChange(undefined, true)).toBe(true);
  expect(sidebarAfterPanelChange(undefined, false)).toBe(false);
  expect(sidebarAfterPanelChange('monitors', true)).toBe(false);
  expect(sidebarAfterPanelChange('desk', true)).toBe(false);
});
