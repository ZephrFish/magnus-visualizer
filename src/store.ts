import { create } from 'zustand';
import type { DeskId } from './catalog';
import { chooseDesk, LIMIT, readLibrary, setupName, STORAGE_KEY, type Library, type Setup } from './setup';

interface Store extends Library {
  storageAvailable: boolean;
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
