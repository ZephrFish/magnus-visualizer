import { CATALOG_VERSION, DESK_HEIGHT, GEOMETRY_VERSION, deskIds, getDesk, type DeskId, type Finish } from './catalog';

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'magnus-setup-builder.v1';
export const LIMIT = 80;
export const MAX_FILE_BYTES = 128_000;
export const views = ['perspective', 'front', 'rear', 'top', 'tray'] as const;
export type View = typeof views[number];

export type Point = [number, number, number];
export interface CameraPose {
  position: Point;
  target: Point;
}

export interface Setup {
  version: typeof SCHEMA_VERSION;
  catalogVersion: typeof CATALOG_VERSION;
  geometryVersion: typeof GEOMETRY_VERSION;
  deskId: DeskId;
  finish: Finish;
  height: number;
  cover: number;
  view: View;
  camera?: CameraPose;
}

export interface NamedSetup {
  id: string;
  name: string;
  setup: Setup;
}

export interface Library {
  active: Setup;
  named: NamedSetup[];
}

export const defaultSetup: Setup = {
  version: SCHEMA_VERSION,
  catalogVersion: CATALOG_VERSION,
  geometryVersion: GEOMETRY_VERSION,
  deskId: 'magnus-pro',
  finish: 'black',
  height: 740,
  cover: 0,
  view: 'perspective',
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const allowedInteger = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

const point = (value: unknown): Point | undefined => {
  if (
    !Array.isArray(value) || value.length !== 3 ||
    !value.every((n: unknown) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 20)
  ) return undefined;
  return [value[0], value[1], value[2]];
};

export function parseSetup(value: unknown): Setup {
  if (!isRecord(value) || value.version !== SCHEMA_VERSION) {
    throw new Error('This setup file uses an unsupported version.');
  }
  if (value.catalogVersion !== CATALOG_VERSION || value.geometryVersion !== GEOMETRY_VERSION) {
    throw new Error('This setup requires a different catalog or model revision.');
  }
  const deskId = deskIds.find((id) => id === value.deskId);
  const view = views.find((preset) => preset === value.view);
  if (!deskId || !view || !allowedInteger(value.height, DESK_HEIGHT.min, DESK_HEIGHT.max) ||
      !allowedInteger(value.cover, 0, 100)) {
    throw new Error('This setup contains an invalid desk, height, tray position, or camera view.');
  }
  const finish = getDesk(deskId).finishes.find((option) => option === value.finish);
  if (!finish) throw new Error('This finish is unavailable for the selected desk size.');

  let camera: CameraPose | undefined;
  if (value.camera !== undefined) {
    const position = isRecord(value.camera) && point(value.camera.position);
    const target = isRecord(value.camera) && point(value.camera.target);
    if (!position || !target ||
      Math.hypot(position[0] - target[0], position[1] - target[1], position[2] - target[2]) < 0.1) {
      throw new Error('This setup contains an invalid camera position.');
    }
    camera = { position, target };
  }

  return {
    version: SCHEMA_VERSION, catalogVersion: CATALOG_VERSION, geometryVersion: GEOMETRY_VERSION,
    deskId, finish, view, height: value.height, cover: value.cover, ...(camera && { camera }),
  };
}

export function setupName(value: string) {
  const name = value.trim();
  if (!name || name.length > 60) throw new Error('Enter a setup name between 1 and 60 characters.');
  return name;
}

export function readLibrary(raw: string | null): Library {
  const initial: Library = { active: { ...defaultSetup }, named: [] };
  if (!raw) return initial;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return initial;
  }
  if (!isRecord(data)) return initial;
  try {
    initial.active = parseSetup(data.active);
  } catch {
    // Recover saved setups independently of the working copy.
  }
  if (!Array.isArray(data.named)) return initial;
  for (const entry of data.named.slice(0, LIMIT)) {
    if (!isRecord(entry) || typeof entry.id !== 'string' || typeof entry.name !== 'string' ||
      !entry.id || entry.id.length > 100 || initial.named.some(({ id }) => id === entry.id)) continue;
    try {
      initial.named.push({ id: entry.id, name: setupName(entry.name), setup: parseSetup(entry.setup) });
    } catch {
      // One malformed entry must not prevent loading the remaining setups.
    }
  }
  return initial;
}

export function chooseDesk(setup: Setup, deskId: DeskId): Setup {
  const available = getDesk(deskId).finishes;
  return { ...setup, deskId, finish: available.includes(setup.finish) ? setup.finish : available[0], camera: undefined };
}
