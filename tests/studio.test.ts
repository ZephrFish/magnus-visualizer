import { expect, test } from 'vitest';
import { sharedSetup } from '../src/studio';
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
