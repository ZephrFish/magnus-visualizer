import { deskGeometry } from './geometry';
import { getDesk, type DeskId } from './catalog';
import { riserGeometry, type Riser } from './riser';

export const keyboards = {
  q4: { name: 'Keychron Q4 · 60%', width: 303, depth: 121, height: 20, angle: 6.5,
    source: 'https://www.keychron.com/products/keychron-q4-qmk-via-custom-mechanical-keyboard' },
  q2: { name: 'Keychron Q2 Max · 65%', width: 327.5, depth: 121, height: 21, angle: 6.5,
    source: 'https://www.keychron.com/products/keychron-q2-max-qmk-via-wireless-custom-mechanical-keyboard' },
  q1: { name: 'Keychron Q1 Max · 75%', width: 327.5, depth: 145, height: 22.6, angle: 5.2,
    source: 'https://www.keychron.com/collections/aesthetic-keyboard/products/keychron-q1-max-qmk-via-wireless-custom-mechanical-keyboard' },
  q3: { name: 'Keychron Q3 Max · TKL', width: 365, depth: 137, height: 20.1, angle: 5.2,
    source: 'https://www.keychron.com/blogs/news/keychron-q3-max-review-guide' },
  q6: { name: 'Keychron Q6 Max · Full size', width: 446, depth: 137, height: 20.1, angle: 5.2,
    source: 'https://www.keychron.com/products/keychron-q6-max-qmk-via-wireless-custom-mechanical-keyboard' },
} as const;

export const mouseSpec = {
  name: 'Logitech G PRO X SUPERLIGHT 2',
  width: 63.5, depth: 125, height: 40,
  source: 'https://support.logi.com/hc/en-001/articles/15235304069783-Specification-G-PRO-X-Superlight-2-Lightspeed-Gaming-Mouse',
} as const;
export const mouseAngle = 0.12;
export const mouseZ = -16;
export type DeviceOffset = [x: number, z: number];

export type KeyboardId = keyof typeof keyboards;
export const keyboardIds = Object.keys(keyboards) as KeyboardId[];
export const keyPitch = 19.05;
type RowKey = string | readonly [string, number];
export interface Keycap { label: string; x: number; z: number; width: number; depth: number; tone: number }

export function keyboardLayout(id: KeyboardId) {
  const { width, depth } = keyboards[id];
  const compact = id === 'q4' || id === 'q2' || id === 'q1';
  const arrows = id === 'q2' || id === 'q1';
  const hasFunction = id !== 'q4' && id !== 'q2';
  const keys: Keycap[] = [];
  const left = -width / 2 + (id === 'q4' ? 8 : compact ? 9 : 7);
  const startZ = depth / 2 - (hasFunction ? 13 : 22.4) - 4 * keyPitch;
  function key(label: string, x: number, z: number, units = 1, rows = 1) {
    const accent = label === 'Esc' || label === 'Enter';
    const alpha = label.length === 1 && !'←↑↓→'.includes(label);
    keys.push({ label, x: left + (x + units / 2) * keyPitch, z: startZ + z * keyPitch,
      width: units * keyPitch - 1.35, depth: rows * keyPitch - 1.35, tone: accent ? 2 : alpha ? 0 : 1 });
  }
  function row(content: readonly RowKey[], z: number, start = 0) {
    let x = start;
    for (const cell of content) {
      const [label, units] = typeof cell === 'string' ? [cell, 1] as const : cell;
      key(label, x, z, units);
      x += units;
    }
  }
  row([hasFunction ? '~' : 'Esc', ...'1234567890-='.split(''), ['Back', 2]], 0);
  row([['Tab', 1.5], ...'QWERTYUIOP[]'.split(''), ['\\', 1.5]], 1);
  row([['Caps', 1.75], ..."ASDFGHJKL;'".split(''), ['Enter', 2.25]], 2);
  row([['Shift', 2.25], ...'ZXCVBNM,./'.split(''), ['Shift', arrows ? 1.75 : 2.75], ...(arrows ? ['↑'] : [])], 3);
  row(arrows
    ? [['Ctrl', 1.25], ['Win', 1.25], ['Alt', 1.25], ['', 6.25], ['Alt', 1.25], ['Fn', 1.25], '←', '↓', '→']
    : [['Ctrl', 1.25], ['Win', 1.25], ['Alt', 1.25], ['', 6.25], ['Alt', 1.25], ['Fn', 1.25], ['Menu', 1.25], ['Ctrl', 1.25]], 4);
  if (arrows) ['Del', 'Home', 'PgUp', 'PgDn'].slice(id === 'q2' ? 1 : 0).forEach((label, index) =>
    key(label, 15.3, index + (id === 'q2' ? 1 : 0)));
  if (hasFunction) {
    key('Esc', 0, -1.24);
    for (let index = 0; index < 12; index++) {
      key('F' + (index + 1), (compact ? 1.25 : 2) + index + Math.floor(index / 4) * (compact ? 0.12 : 0.5), -1.24);
    }
  }
  if (!compact) {
    row(['Ins', 'Home', 'PgUp'], 0, 15.35);
    row(['Del', 'End', 'PgDn'], 1, 15.35);
    key('↑', 16.35, 3);
    row(['←', '↓', '→'], 4, 15.35);
    row(id === 'q3' ? ['Prt', 'Scr'] : ['Prt', 'Scr', 'Pause'], -1.24, 15.35);
  }
  if (id === 'q6') {
    row(['Num', '/', '*', '-'], 0, 18.75);
    row(['7', '8', '9'], 1, 18.75);
    row(['4', '5', '6'], 2, 18.75);
    row(['1', '2', '3'], 3, 18.75);
    row([['0', 2], '.'], 4, 18.75);
    key('+', 21.75, 1.5, 1, 2);
    key('Enter', 21.75, 3.5, 1, 2);
    row(['M1', 'M2', 'M3'], -1.24, 18.75);
  }
  const knob = id === 'q4' ? undefined : {
    x: id === 'q2' ? left + 15.8 * keyPitch : id === 'q1' ? left + 15.8 * keyPitch : width / 2 - 17,
    z: startZ + (id === 'q2' ? 0 : -1.24) * keyPitch,
  };
  return { keys, knob };
}

export function desktopDevicePlacement(deskId: DeskId, keyboard?: KeyboardId) {
  const { front } = deskGeometry(deskId, 0);
  return { z: front - 130, mouseX: keyboard ? keyboards[keyboard].width / 2 + 125 : 220 };
}

export function clampDeviceOffset(deskId: DeskId, keyboard: KeyboardId | undefined, mouse: boolean,
  offset: DeviceOffset = [0, 0], riser?: Riser): DeviceOffset {
  const { split, front } = deskGeometry(deskId, 0);
  const { z, mouseX } = desktopDevicePlacement(deskId, keyboard);
  const halfWidth = keyboard ? keyboards[keyboard].width / 2 : 0;
  const halfDepth = keyboard ? keyboards[keyboard].depth / 2 : 0;
  const mouseHalfWidth = (mouseSpec.width * Math.cos(mouseAngle) + mouseSpec.depth * Math.sin(mouseAngle)) / 2;
  const mouseHalfDepth = (mouseSpec.depth * Math.cos(mouseAngle) + mouseSpec.width * Math.sin(mouseAngle)) / 2;
  const left = keyboard ? -halfWidth : mouseX - mouseHalfWidth;
  const right = mouse ? mouseX + mouseHalfWidth : halfWidth;
  const back = mouse ? Math.min(keyboard ? -halfDepth : Infinity, mouseZ - mouseHalfDepth) : -halfDepth;
  const forward = mouse ? Math.max(keyboard ? halfDepth : -Infinity, mouseZ + mouseHalfDepth) : halfDepth;
  const halfDesk = getDesk(deskId).width / 2;
  const margin = 8;
  const column = riser && riserGeometry(deskId, riser.x).clamps[0].column;
  const rearLimit = column ? column.at[2] + column.size[2] / 2 : split;
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  return [
    clamp(offset[0], -halfDesk + margin - left, halfDesk - margin - right),
    clamp(offset[1], rearLimit + margin - z - back, front - margin - z - forward),
  ];
}
