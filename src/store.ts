import { create } from 'zustand';
import type { DeskId } from './catalog';
import { defaultSetup, chooseDesk, LIMIT, readLibrary, setupName, STORAGE_KEY, type Library, type Setup } from './setup';

interface Store extends Library {
  storageAvailable: boolean;
  cloneShared: (setup: Setup) => void;
  change: (update: Partial<Setup>) => void;
  selectDesk: (id: DeskId) => void;
  load: (setup: Setup) => void;
  save: (name: string, setup?: Setup) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
}

let raw: string | null = null;
let storageAvailable = true;
try {
  raw = localStorage.getItem(STORAGE_KEY);
} catch {
  storageAvailable = false;
}

export const useStore = create<Store>((set, get) => ({
  ...readLibrary(raw),
  storageAvailable,
  cloneShared: setup => {
    const {active,named} = get();
    const same = (other: Setup) => JSON.stringify(active) === JSON.stringify(other);
    const backup = !same(defaultSetup) && !named.some(entry => same(entry.setup));
    if (named.length + (backup ? 2 : 1) > LIMIT) throw new Error('Free up space in My Setup before cloning.');
    const entries = [...named];
    if (backup) entries.push({ id:crypto.randomUUID(), name:'Before cloning', setup:active });
    entries.push({ id:crypto.randomUUID(), name:'Shared setup copy', setup:structuredClone(setup) });
    set({named:entries});
  },
  change: (update) => set(({ active }) => ({ active: { ...active, ...update } })),
  selectDesk: (id) => set(({ active }) => ({ active: chooseDesk(active, id) })),
  load: (active) => set({ active: { ...active } }),
  save: (input, setup) => {
    const { named, active } = get();
    if (named.length >= LIMIT) throw new Error('The library is full. Delete a setup before adding another.');
    const name = setupName(input);
    set({ named: [...named, { id: crypto.randomUUID(), name, setup: { ...(setup ?? active) } }] });
  },
  rename: (id, input) => {
    const name = setupName(input);
    set(({ named }) => ({ named: named.map((entry) => entry.id === id ? { ...entry, name } : entry) }));
  },
  remove: (id) => set(({ named }) => ({ named: named.filter((entry) => entry.id !== id) })),
}));

useStore.subscribe((state, previous) => {
  if (state.active === previous.active && state.named === previous.named) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ active: state.active, named: state.named }));
    if (!state.storageAvailable) useStore.setState({ storageAvailable: true });
  } catch {
    if (state.storageAvailable) useStore.setState({ storageAvailable: false });
  }
});

// Camera gestures and library edits don't consume desk undo steps.
interface History { past: Setup[]; future: Setup[] }
export const useHistory = create<History>(() => ({ past: [], future: [] }));
let replaying = false;
useStore.subscribe(({ active }, previous) => {
  if (replaying || active === previous.active) return;
  const keys = new Set([...Object.keys(active), ...Object.keys(previous.active)] as (keyof Setup)[]);
  if (![...keys].some(key => key !== 'camera' && key !== 'view' && active[key] !== previous.active[key])) return;
  useHistory.setState(({ past }) => ({ past: [...past.slice(-49), previous.active], future: [] }));
});

export function travel(direction: 'past' | 'future') {
  const { active } = useStore.getState();
  const opposite = direction === 'past' ? 'future' : 'past';
  const history = useHistory.getState();
  const target = history[direction].at(-1);
  if (!target) return;
  replaying = true;
  try {
    useStore.getState().load({ ...target, view: active.view, camera: active.camera });
    useHistory.setState({ [direction]: history[direction].slice(0, -1), [opposite]: [...history[opposite], active] });
  } finally { replaying = false; }
}
