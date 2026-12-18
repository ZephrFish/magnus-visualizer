import { expect, test } from 'vitest';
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

test('cloning preserves an unsaved workspace and stores a separate copy', () => {
  const before = {...defaultSetup,height:860};
  useStore.setState({active:before,named:[]});
  useStore.getState().cloneShared(defaultSetup);
  const {named} = useStore.getState();
  expect(named.map(entry=>entry.setup)).toEqual([before,defaultSetup]);
  expect(named[1].setup.monitors).not.toBe(defaultSetup.monitors);
});
