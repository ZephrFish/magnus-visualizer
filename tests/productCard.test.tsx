import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { ProductCard } from '../src/panels/ProductCard';
import { peripheralPatch, PeripheralDetails } from '../src/panels/PeripheralDetails';
import { defaultSetup, readLibrary } from '../src/setup';
import { shareHash, sharedSetup } from '../src/sharing/links';
import { travel, useHistory, useStore } from '../src/store';

function card(installed: boolean, available = true) {
  return renderToStaticMarkup(<ProductCard id="riser" label="Desk riser"
    installed={installed} available={available} open={() => {}} setInstalled={() => {}} />);
}

test('installed products have separate named detail and removal buttons', () => {
  const markup = card(true);
  expect(markup.match(/<button /g)).toHaveLength(2);
  expect(markup).toContain('aria-label="Desk riser, installed"');
  expect(markup).toMatch(/<\/button><button [^>]*aria-label="Remove Desk riser"/);
  expect(markup).not.toContain('aria-label="Add"');
  expect(markup).toContain('data-installed="true"');
  expect(markup).toContain('lucide-minus');
  expect(markup).not.toContain('lucide-check');
});

test('absent and unavailable products never offer removal', () => {
  expect(card(false)).toContain('aria-label="Add"');
  expect(card(false, false)).toContain('Unavailable');
  for (const available of [true, false]) {
    expect(card(false, available).match(/<button /g)).toHaveLength(1);
    expect(card(false, available)).not.toContain('Remove Desk riser');
  }
});

test.each(['keyboardMouse', 'hub', 'audioInterface', 'laptop'] as const)(
  'removing %s survives sharing and reload and undoes in a single step', id => {
    const active = { ...defaultSetup, ...peripheralPatch(id, true) };
    const detail = renderToStaticMarkup(<PeripheralDetails id={id} setup={active} change={() => {}} />);
    expect(detail).toContain('<select');
    expect(detail).not.toContain('type="checkbox"');
    useStore.setState({ active, retained: undefined, named: [] });
    useHistory.setState({ past: [], future: [] });
    const { change, load } = useStore.getState();
    change(peripheralPatch(id, false));
    const keys = id === 'keyboardMouse' ? ['keyboard', 'mouse'] as const : [id] as const;
    const removed = useStore.getState().active;
    const reloaded = readLibrary(JSON.stringify({ active: removed, named: [] })).active;
    const shared = sharedSetup(shareHash(removed))!;
    for (const key of keys) {
      expect(active[key]).toBeDefined();
      expect(removed[key]).toBeUndefined();
      expect(reloaded[key]).toBeUndefined();
      expect(shared[key]).toBeUndefined();
    }
    travel('past');
    expect(useStore.getState().active).toEqual(active);
    load(shared, 'clone');
    for (const key of keys) expect(useStore.getState().active[key]).toBeUndefined();
  }
);
