import { create } from 'zustand';
import type { DeskId } from './catalog';
import { chooseDesk, LIMIT, readLibrary, setupName, STORAGE_KEY, type Library, type Setup } from './setup';

interface Store extends Library {
  storageAvailable: boolean;
  // While editing a shared copy, keep the previous workspace on disk.
  retained?: Setup;
  change: (update: Partial<Setup>) => void;
  selectDesk: (id: DeskId) => void;
  load: (setup: Setup, mode?: 'clone') => void;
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
  load: (active, mode) => set(state => ({
    active: { ...active },
    retained: mode === 'clone' ? state.retained ?? state.active : undefined,
  })),
  save: (input, setup) => {
    const { named, active } = get();
    if (named.length >= LIMIT) throw new Error('The library is full. Delete a setup before adding another.');
    const name = setupName(input);
    set({
      named: [...named, { id: crypto.randomUUID(), name, setup: { ...(setup ?? active) } }],
      // Duplicating a library entry must not save a temporary workspace.
      retained: setup ? get().retained : undefined,
    });
  },
  rename: (id, input) => {
    const name = setupName(input);
    set(({ named }) => ({ named: named.map((entry) => entry.id === id ? { ...entry, name } : entry) }));
  },
  remove: (id) => set(({ named }) => ({ named: named.filter((entry) => entry.id !== id) })),
}));

useStore.subscribe((state, previous) => {
  const active = state.retained ?? state.active;
  if (active === (previous.retained ?? previous.active) && state.named === previous.named) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ active, named: state.named }));
    if (!state.storageAvailable) useStore.setState({ storageAvailable: true });
  } catch {
    if (state.storageAvailable) useStore.setState({ storageAvailable: false });
  }
});

// Camera gestures and library edits don't consume desk undo steps.
type Workspace = Pick<Store, 'active' | 'retained'>;
interface History { past: Workspace[]; future: Workspace[] }
export const useHistory = create<History>(() => ({ past: [], future: [] }));
let replaying = false;
// A slider drag or held arrow key is one undo step: only the first change in it is recorded.
let gesture: 'open' | 'recorded' | undefined;
export function beginGesture() { gesture = 'open'; }
export function endGesture() { gesture = undefined; }
useStore.subscribe(({ active, retained }, previous) => {
  if (replaying || active === previous.active) return;
  const keys = new Set([...Object.keys(active), ...Object.keys(previous.active)] as (keyof Setup)[]);
  if (retained === previous.retained && ![...keys].some(key => key !== 'camera' && key !== 'view' && active[key] !== previous.active[key])) return;
  if (gesture === 'recorded' && retained === previous.retained) return;
  if (gesture) gesture = 'recorded';
  useHistory.setState(({ past }) => ({ past: [...past.slice(-49), { active: previous.active, retained: previous.retained }], future: [] }));
});

export function travel(direction: 'past' | 'future') {
  const { active, retained } = useStore.getState();
  const opposite = direction === 'past' ? 'future' : 'past';
  const history = useHistory.getState();
  const target = history[direction].at(-1);
  if (!target) return;
  endGesture();
  replaying = true;
  try {
    const restoreCamera = retained !== target.retained;
    useStore.setState({
      active: restoreCamera ? target.active : { ...target.active, view: active.view, camera: active.camera },
      retained: target.retained,
    });
    useHistory.setState({ [direction]: history[direction].slice(0, -1), [opposite]: [...history[opposite], { active, retained }] });
  } finally { replaying = false; }
}
