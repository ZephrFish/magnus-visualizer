import { parseDevice, type TableDevice } from './tabletop';
import { isWebcam, type WebcamId } from './webcams';
import { themeFor, type CableThemeId } from './cableThemes';
import { defaultCableBundle, type CableBundle } from './cableKit';
import { microphones, type MicModel } from './microphones';
import { ergoArchSpec } from './ergoArch';
import { CATALOG_VERSION, DESK_HEIGHT, GEOMETRY_VERSION, deskIds, getDesk, type DeskId, type Finish } from './catalog';

import { makeLayout, parseMonitorLayout, type MonitorLayout } from './monitors';
import { riserSpec, type Riser } from './riser';
import { ethernetSpec, type EthernetExtender } from './ethernet';

import { parsePcMount, type PcMount } from './pcMount';
import { hangerEdges, hangerSpec, type Hanger } from './hanger';
import type { Casters } from './casters';
import { availableMagpadDesigns, type Magpad } from './magpad';
import { magrgbColors, type MagrgbColor } from './magrgb';
import { keyboardIds, mouseIds, type DeviceOffset, type KeyboardId, type MouseId } from './desktopDevices';
import { parseSpaces, type DeskSpace } from './deskSpaces';

import { foldedTiltLimits, boomLimits, speakers, speakerSpec, type SpeakerModel, type BoomPose, type BoomSide, type SpeakerAim } from './audioAccessories';

export const SCHEMA_VERSION = 26;
export const STORAGE_KEY = 'magnus-setup-builder.v1';
export const LIMIT = 80;
export const views = ['perspective', 'front', 'rear', 'top', 'tray', 'mount'] as const;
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
  monitors: MonitorLayout;
  riser?: Riser;
  ethernet?: EthernetExtender;
  pcMount?: PcMount;
  hanger?: Hanger;
  casters?: Casters;
  magpad?: Magpad;
  powerStrip?: true;
  webcam?: WebcamId;
  ergoArch?: true;
  ergoArchHeight?: number;
  // The screens with an ErgoArch. Unset, or none that can take a light, means the highest landscape screen.
  ergoArchScreens?: number[];
  magrgb?: MagrgbColor;
  cableKit?: Finish | 'auto';
  cableBundle?: CableBundle;
  cableTheme?: CableThemeId;
  hub?: TableDevice<'hub'>;
  laptop?: TableDevice<'laptop'>;
  audioInterface?: TableDevice<'audioInterface'>;
  charger?: TableDevice<'charger'>;
  // A tower standing on the desktop, separate from the under-desk Premium PC Mount.
  pc?: TableDevice<'pc'>;
  mac?: TableDevice<'mac'>;
  // Placeholder items and clear work zones on the fixed desktop.
  spaces?: DeskSpace[];
  keyboard?: KeyboardId;
  // `true` is the G PRO X SUPERLIGHT 2, as saved before other mice existed.
  mouse?: true | MouseId;
  deviceOffset?: DeviceOffset;
  boomArm?: BoomSide;
  micModel?: MicModel;
  boomX?: number;
  boomPose?: BoomPose;
  boomReturnPose?: BoomPose;
  speakerAim?: [SpeakerAim, SpeakerAim];
  speakerStands?: true;
  speakerModel?: SpeakerModel;
  speakerPositions?: [number, number];
  armFinish?: Finish;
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
  monitors: makeLayout('empty'),
  powerStrip: true,
  cableKit: 'auto',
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
  if (!isRecord(value) || !allowedInteger(value.version, 1, SCHEMA_VERSION)) {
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

  let riser: Riser | undefined;
  if (value.version >= 3 && value.riser !== undefined) {
    const item = value.riser;
    if (!isRecord(item) || item.id !== riserSpec.id || (item.finish !== 'black' && item.finish !== 'white' && (value.version < 5 || item.finish !== undefined)) ||
        typeof item.x !== 'number' || !Number.isFinite(item.x) || Math.abs(item.x) > (getDesk('magnus-pro-xxl').width - riserSpec.width) / 2) {
      throw new Error('This setup contains an invalid desk riser.');
    }
    riser = { id: riserSpec.id, finish: item.finish, x: item.x };
  }

  let ethernet: EthernetExtender | undefined;
  if (value.version >= 4 && value.ethernet !== undefined) {
    const item = value.ethernet;
    if (!isRecord(item) || item.id !== ethernetSpec.id || (item.leg !== 'left' && item.leg !== 'right')) {
      throw new Error('This setup contains an invalid Ethernet extender.');
    }
    ethernet = { id: ethernetSpec.id, leg: item.leg };
  }

  let pcMount: PcMount | undefined;
  const armFinish = value.version >= 5 ? value.armFinish : undefined;
  if (armFinish !== undefined && armFinish !== 'white' && armFinish !== 'black') {
    throw new Error('This setup contains an invalid monitor arm finish.');
  }
  if (value.version >= 5 && value.pcMount !== undefined) {
    if (!isRecord(value.pcMount)) throw new Error('This setup contains invalid PC mount settings.');
    pcMount = parsePcMount(value.pcMount);
  }

  let hanger: Hanger | undefined;
  if (value.version >= 6 && value.hanger !== undefined) {
    const item = value.hanger;
    if (!isRecord(item)) throw new Error('This setup contains invalid headphone hanger settings.');
    const edge = hangerEdges.find((edge) => edge === item.edge);
    if (item.id !== hangerSpec.id || !edge || typeof item.offset !== 'number' ||
      !Number.isFinite(item.offset) || Math.abs(item.offset) > 1) {
      throw new Error('This setup contains invalid headphone hanger settings.');
    }
    const headsetHidden = value.version >= 7 ? item.headsetHidden : undefined;
    const headsetFinish = value.version >= 7 ? item.headsetFinish : undefined;
    if ((headsetHidden !== undefined && typeof headsetHidden !== 'boolean') ||
      (headsetFinish !== undefined && headsetFinish !== 'black' && headsetFinish !== 'white')) {
      throw new Error('This setup contains invalid headset settings.');
    }
    hanger = {
      id: hangerSpec.id, edge, offset: item.offset,
      ...(headsetHidden && { headsetHidden }),
      ...(headsetFinish && { headsetFinish }),
    };
  }

  let casters: Casters | undefined;
  if (value.version >= 7 && value.casters !== undefined) {
    if (!isRecord(value.casters) || typeof value.casters.locked !== 'boolean') {
      throw new Error('This setup contains invalid caster settings.');
    }
    casters = { locked: value.casters.locked };
  }

  let magpad: Magpad | undefined;
  if (value.version >= 7 && value.magpad !== undefined) {
    const item = value.magpad;
    if (!isRecord(item)) throw new Error('This setup contains invalid MAGPAD settings.');
    const design = availableMagpadDesigns(deskId).find((option) => option === item.design);
    if (item.design !== undefined && !design) throw new Error('This MAGPAD design is unavailable for the selected desk size.');
    magpad = design ? { design } : {};
  }

  const powerStrip = value.version >= 10 ? value.powerStrip : defaultSetup.powerStrip;
  if (powerStrip !== undefined && powerStrip !== true) throw new Error('This setup contains invalid power strip settings.');
  const ergoArch = value.version >= 11 ? value.ergoArch : undefined;
  if (ergoArch !== undefined && ergoArch !== true) throw new Error('This setup contains invalid monitor light settings.');
  const magrgb = value.version >= 13 ? value.magrgb : undefined;
  if (magrgb !== undefined && (typeof magrgb !== 'string' || !Object.hasOwn(magrgbColors, magrgb))) {
    throw new Error('This setup contains invalid MAGRGB settings.');
  }
  const cableKit = value.version >= 13 ? value.cableKit : defaultSetup.cableKit;
  const cableBundle = value.cableBundle;
  if (cableBundle !== undefined && cableBundle !== 'standard' && cableBundle !== 'xl') {
    throw new Error('Invalid cable bundle size.');
  }
  if (cableKit !== undefined && cableKit !== 'auto' && cableKit !== 'black' && cableKit !== 'white') {
    throw new Error('This setup contains invalid cable management settings.');
  }
  const cableTheme = value.cableTheme;
  if (cableTheme !== undefined && (!cableKit || !themeFor(cableTheme, cableBundle ?? defaultCableBundle(deskId)))) {
    throw new Error('Invalid theme for this cable bundle.');
  }
  const laptop = value.version >= 25 ? parseDevice('laptop', value.laptop) : undefined;
  const hub = value.version >= 23 ? parseDevice('hub', value.hub) : undefined;
  const audioInterface = value.version >= 22 ? parseDevice('audioInterface', value.audioInterface) : undefined;
  const charger = value.version >= 26 ? parseDevice('charger', value.charger) : undefined;
  const pc = value.version >= 26 ? parseDevice('pc', value.pc) : undefined;
  const mac = value.version >= 26 ? parseDevice('mac', value.mac) : undefined;
  const spaces = value.version >= 26 ? parseSpaces(value.spaces) : undefined;
  const keyboardValue = value.version >= 15 ? value.keyboard : undefined;
  const keyboard = keyboardIds.find((id) => id === keyboardValue);
  if (keyboardValue !== undefined && !keyboard) throw new Error('This setup contains an invalid keyboard.');
  const mouse = value.version >= 15 ? value.mouse : undefined;
  const mouseId = value.version >= 26 && mouse !== true ? mouseIds.find((id) => id === mouse) : undefined;
  if (mouse !== undefined && mouse !== true && !mouseId) throw new Error('This setup contains invalid mouse settings.');
  const deviceOffset = value.version >= 16 ? value.deviceOffset : undefined;
  if (deviceOffset !== undefined && (!Array.isArray(deviceOffset) || deviceOffset.length !== 2 ||
    deviceOffset.some((coordinate) => typeof coordinate !== 'number' || !Number.isFinite(coordinate)))) {
    throw new Error('This setup contains an invalid keyboard and mouse position.');
  }

  const micModel = value.micModel;
  if (micModel !== undefined && (typeof micModel !== 'string' || !Object.hasOwn(microphones, micModel))) {
    throw new Error('Unknown microphone model.');
  }
  const boomArm = value.version >= 17 ? value.boomArm : undefined;
  const speakerModel = value.speakerModel;
  if (speakerModel !== undefined && (typeof speakerModel !== 'string' || !Object.hasOwn(speakers, speakerModel))) {
    throw new Error('Unknown speaker model.');
  }
  const speakerStands = value.version >= 17 ? value.speakerStands : undefined;
  if (boomArm !== undefined && boomArm !== 'left' && boomArm !== 'right' && !(value.version >= 18 && boomArm === 'rear')) throw new Error('This setup has an invalid boom arm side.');
  if (speakerStands !== undefined && speakerStands !== true) throw new Error('This setup has invalid speaker stand settings.');

  const boomX = value.version >= 18 ? value.boomX : undefined;
  const boomPose = value.version >= 18 ? value.boomPose : undefined;
  const speakerAim = value.version >= 18 ? value.speakerAim : undefined;
  const within = (number: unknown, min: number, max: number): number is number =>
    typeof number === 'number' && Number.isFinite(number) && number >= min && number <= max;
  const webcam = value.version >= 21 ? value.webcam : undefined;
  if (webcam !== undefined && !isWebcam(webcam)) throw new Error('Unknown webcam model.');
  const ergoArchScreens = value.version >= 26 ? value.ergoArchScreens : undefined;
  if (ergoArchScreens !== undefined && !(Array.isArray(ergoArchScreens) && ergoArchScreens.length > 0 && ergoArchScreens.length <= 8 &&
      new Set(ergoArchScreens).size === ergoArchScreens.length &&
      ergoArchScreens.every((i) => Number.isInteger(i) && i >= 0 && i < 8))) {
    throw new Error('This setup contains invalid ErgoArch screens.');
  }
  const ergoArchHeight = value.version >= 20 ? value.ergoArchHeight : undefined;
  if (ergoArchHeight !== undefined && !within(ergoArchHeight, -ergoArchSpec.heightTravel, ergoArchSpec.heightTravel)) {
    throw new Error('This setup has an invalid monitor light height.');
  }
  const speakerPositions = value.version >= 19 ? value.speakerPositions : undefined;
  if (speakerPositions !== undefined && (!Array.isArray(speakerPositions) || speakerPositions.length !== 2 ||
    !within(speakerPositions[0], -1000, 0) || !within(speakerPositions[1], 0, 1000))) {
    throw new Error('This setup has invalid speaker stand positions.');
  }
  if (boomX !== undefined && !within(boomX, -1000, 1000)) throw new Error('This setup has an invalid boom arm position.');
  const boomReturnPose = value.boomReturnPose;
  for (const pose of [boomPose, boomReturnPose]) {
    if (pose !== undefined && (!isRecord(pose) || !within(pose.yaw, ...boomLimits.yaw) ||
      (pose.fold !== undefined && pose.fold !== 1) ||
      (pose.micTilt !== undefined && (pose.fold !== 1 || !within(pose.micTilt, ...foldedTiltLimits))) || !within(pose.lower, ...boomLimits.lower) || !within(pose.upper, ...boomLimits.upper))) {
      throw new Error('This setup has an invalid boom arm pose.');
    }
  }
  if (speakerAim !== undefined && (!Array.isArray(speakerAim) || speakerAim.length !== 2 ||
    !speakerAim.every((aim) => isRecord(aim) && within(aim.yaw, -180, 180) && within(aim.tilt, -speakerSpec.maxTilt, speakerSpec.maxTilt)))) {
    throw new Error('This setup has invalid speaker stand aim.');
  }

  const monitors = value.version === 1 ? makeLayout('empty') : parseMonitorLayout(value.monitors);
  if (monitors.mountSurface === 'riser' && !riser) throw new Error('This setup needs a desk riser for its monitor mount.');
  return {
    version: SCHEMA_VERSION, catalogVersion: CATALOG_VERSION, geometryVersion: GEOMETRY_VERSION,
    deskId, finish, view, height: value.height, cover: value.cover, ...(camera && { camera }),
    monitors,
    ...(riser && { riser }),
    ...(ethernet && { ethernet }),
    ...(pcMount && { pcMount }),
    ...(hanger && { hanger }),
    ...(casters && { casters }),
    ...(magpad && { magpad }),
    ...(powerStrip && { powerStrip }),
    ...(ergoArch && webcam && { webcam }),
    ...(ergoArch && { ergoArch }),
    ...(ergoArch && ergoArchHeight !== undefined && { ergoArchHeight }),
    ...(ergoArch && ergoArchScreens !== undefined && { ergoArchScreens: ergoArchScreens as number[] }),
    ...(magrgb && { magrgb: magrgb as MagrgbColor }),
    ...(cableKit && { cableKit }),
    ...(cableTheme !== undefined && { cableTheme: cableTheme as CableThemeId }),
    ...(cableKit && cableBundle && { cableBundle }),
    // Older setups allowed either device alone. Keep the existing size, or pair a lone mouse with the 75% model.
    ...((keyboard || mouse !== undefined) && { keyboard: keyboard ?? 'q1', mouse: mouseId && mouseId !== 'superlight' ? mouseId : true as const }),
    ...(hub && { hub }),
    ...(charger && { charger }),
    ...(pc && { pc }),
    ...(mac && { mac }),
    ...(spaces && spaces.length > 0 ? { spaces } : {}),
    ...(laptop && { laptop }),
    ...(audioInterface && { audioInterface }),
    ...(deviceOffset && { deviceOffset: deviceOffset as DeviceOffset }),
    ...(boomArm && { boomArm }),
    ...(boomArm && micModel && { micModel: micModel as MicModel }),
    ...(boomArm === 'rear' && boomX !== undefined && { boomX }),
    ...(boomArm && boomPose !== undefined && { boomPose: boomPose as BoomPose }),
    ...(boomArm && boomPose !== undefined && boomReturnPose !== undefined && { boomReturnPose: boomReturnPose as BoomPose }),
    ...(speakerStands && speakerAim && { speakerAim: speakerAim as [SpeakerAim, SpeakerAim] }),
    ...(speakerStands && { speakerStands }),
    ...(speakerStands && speakerModel && { speakerModel: speakerModel as SpeakerModel }),
    ...(speakerStands && speakerPositions && { speakerPositions: speakerPositions as [number, number] }),
    ...(armFinish && { armFinish }),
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
  const finish = available.includes(setup.finish) ? setup.finish : available[0];
  const design = setup.magpad?.design;
  const magpad = design && !availableMagpadDesigns(deskId).includes(design) ? {} : setup.magpad;
  const cableTheme = themeFor(setup.cableTheme, setup.cableBundle ?? defaultCableBundle(deskId)) ? setup.cableTheme : undefined;
  return { ...setup, deskId, finish, cableTheme, ...(magpad && { magpad }) };
}
