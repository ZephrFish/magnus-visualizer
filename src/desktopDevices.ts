import { deskGeometry } from './geometry';
import type { DeskId } from './catalog';
import { nearestPosition } from './surfacePlacement';
import type { Setup } from './setup';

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
  // 291 × 103 × 34.5 mm, 61-key ANSI, from the POK3R manual's specification table. The typing angle is not
  // published: case height and angle are estimated so the modeled overall height matches 34.5 mm.
  pok3r: { name: 'Vortex POK3R · 60%', width: 291, depth: 103, height: 15.3, angle: 4,
    source: 'https://cdn.shopify.com/s/files/1/0575/2278/2371/files/THE_NEW_POK3R.pdf#page=1' },
  // Apple lists 278.9 (or 418.7) × 114.9 mm and a 4.1–10.9 mm height range. The deck is modeled 2.5 mm thick at the
  // front with 1.6 mm keys, so the front and back heights match Apple's range. Key shapes and spacing are estimated.
  magic: { name: 'Apple Magic Keyboard with Touch ID', width: 278.9, depth: 114.9, height: 2.5, angle: 3.39,
    source: 'https://support.apple.com/121954' },
  magicNumeric: { name: 'Apple Magic Keyboard with Touch ID and Numeric Keypad', width: 418.7, depth: 114.9, height: 2.5, angle: 3.39,
    source: 'https://support.apple.com/121953' },
  // ZSA lists each half as 140 × 145 mm and 16 mm tall with keycaps; 52 keys in all. The footprint covers both
  // halves splayed 8° with an estimated 70 mm gap; stagger and key positions are estimated.
  voyager: { name: 'ZSA Voyager · split', width: 390, depth: 145, height: 9, angle: 0,
    source: 'https://zsa.io/voyager/faq/what-are-the-physical-dimensions-of-the-voyager' },
} as const;
export const splitSpec = { halfWidth: 140, splay: 8, center: 115 } as const;
export const isAppleKeyboard = (id: KeyboardId) => id === 'magic' || id === 'magicNumeric';
// Key travel height in mm: Apple's scissor keys are much lower than mechanical keycaps.
export const capHeight = (id: KeyboardId) => isAppleKeyboard(id) ? 1.6 : 10;

export const mouseSpec = {
  name: 'Logitech G PRO X SUPERLIGHT 2',
  width: 63.5, depth: 125, height: 40,
  source: 'https://support.logi.com/hc/en-001/articles/15235304069783-Specification-G-PRO-X-Superlight-2-Lightspeed-Gaming-Mouse',
} as const;
export const mice = {
  superlight: mouseSpec,
  // Logitech lists height 132.5, width 99.8 and depth 51.4 mm; its "height" is the front-to-back length.
  // The ball size and shell contours are estimated.
  mxErgo: { name: 'Logitech MX Ergo trackball', width: 99.8, depth: 132.5, height: 51.4,
    source: 'https://support.logi.com/hc/en-ca/articles/360023463493-Mx-Ergo-Wireless-Trackball-Technical-Specifications' },
  // Logitech lists these as "124.9 mm H x 84.3 mm W x 51 mm D": H is the length, D the height.
  mxMaster: { name: 'Logitech MX Master 3S', width: 84.3, depth: 124.9, height: 51,
    source: 'https://www.logitech.com/content/dam/logitech/en/business/pdf/mx-master-3s-business-wireless-mouse.pdf' },
  // Height 100.5, width 65, depth 34.4 mm as listed; height is the length, depth the height.
  mxAnywhere: { name: 'Logitech MX Anywhere 3S', width: 65, depth: 100.5, height: 34.4,
    source: 'https://support.logi.com/hc/en-sg/articles/12895142964887-Specification-MX-Anywhere-3S-for-Mac' },
  // 78.5 mm H x 79 mm W x 120 mm L, from the data sheet.
  mxVertical: { name: 'Logitech MX Vertical', width: 79, depth: 120, height: 78.5,
    source: 'https://logitech.com/content/dam/logitech/en/business/pdf/mx-vertical-advanced-ergo-mouse-data-sheet.pdf' },
  // Height 71, width 70, depth 108 mm as listed; depth is the length.
  lift: { name: 'Logitech Lift vertical mouse', width: 70, depth: 108, height: 71,
    source: 'https://hub.sync.logitech.com/lift/post/specifications---lift-vertical-my3k1FjQMnVAtf0' },
  // Height 131.4, width 41.1, depth 79.2 mm as listed: those are the length, height and width.
  g502x: { name: 'Logitech G502 X', width: 79.2, depth: 131.4, height: 41.1,
    source: 'https://support.logi.com/hc/sv/articles/7638880729367-Specification-G502-X-Gaming-Mouse' },
} as const;
export const verticalMice: readonly MouseId[] = ['mxVertical', 'lift'];
export type MouseId = keyof typeof mice;
export const mouseIds = Object.keys(mice) as MouseId[];
// Saved setups store `true` for the original mouse.
export const mouseOf = (mouse: true | MouseId | undefined): MouseId => mouse === true || !mouse ? 'superlight' : mouse;
export const mouseAngle = 0.12;
export const mouseZ = -16;
export type DeviceOffset = [x: number, z: number];

export type KeyboardId = keyof typeof keyboards;
export const keyboardIds = Object.keys(keyboards) as KeyboardId[];
export const keyPitch = 19.05;
type RowKey = string | readonly [string, number];
export interface Keycap { label: string; x: number; z: number; width: number; depth: number; tone: number }

// Apple ANSI rows are 14.5 units wide, 22.2 with the navigation keys and keypad. Pitch is fitted to the case.
function appleLayout(id: KeyboardId) {
  const { width, depth } = keyboards[id];
  const numeric = id === 'magicNumeric';
  const pitch = (width - 12) / (numeric ? 22.2 : 14.5);
  const left = -width / 2 + 6;
  const rows = 5.6;
  const top = -depth / 2 + (depth - rows * pitch) / 2;
  const keys: Keycap[] = [];
  function key(label: string, x: number, z: number, units = 1, height = 1) {
    keys.push({ label, x: left + (x + units / 2) * pitch, z: top + (z + height / 2) * pitch,
      width: units * pitch - 2, depth: height * pitch - 2, tone: label.length === 1 && !'←↑↓→'.includes(label) ? 0 : 1 });
  }
  function row(content: readonly RowKey[], z: number, start = 0, height = 1) {
    let x = start;
    for (const cell of content) {
      const [label, units] = typeof cell === 'string' ? [cell, 1] as const : cell;
      key(label, x, z, units, height);
      x += units;
    }
  }
  row([['esc', numeric ? 1 : 1.5], ...Array.from({ length: 12 }, (_, i) => 'F' + (i + 1)), ...(numeric ? [] : [''])], 0, 0, 0.6);
  row(['`', ...'1234567890-='.split(''), ['delete', 1.5]], 0.6);
  row([['tab', 1.5], ...'QWERTYUIOP[]'.split(''), '\\'], 1.6);
  row([['caps', 1.75], ..."ASDFGHJKL;'".split(''), ['return', 1.75]], 2.6);
  row([['shift', 2.25], ...'ZXCVBNM,./'.split(''), ['shift', 2.25]], 3.6);
  row(['fn', 'ctrl', 'opt', ['cmd', 1.25], ['', 5], ['cmd', 1.25], 'opt'], 4.6);
  if (!numeric) {
    // Half-height up and down keys share one column after the right option key.
    key('←', 11.5, 4.6); key('↑', 12.5, 4.6, 1, 0.5); key('↓', 12.5, 5.1, 1, 0.5); key('→', 13.5, 4.6);
  } else {
    key('↑', 15.85, 3.6);
    row(['←', '↓', '→'], 4.6, 14.85);
    row(['F13', 'F14', 'F15', 'F16', 'F17', 'F18', 'F19'], 0, 15.2, 0.6);
    row(['fn', 'home', 'pg up'], 0.6, 14.85);
    row(['del', 'end', 'pg dn'], 1.6, 14.85);
    row(['clear', '=', '/', '*'], 0.6, 18.2);
    row(['7', '8', '9', '-'], 1.6, 18.2);
    row(['4', '5', '6', '+'], 2.6, 18.2);
    row(['1', '2', '3'], 3.6, 18.2);
    row([['0', 2], '.'], 4.6, 18.2);
    key('enter', 21.2, 3.6, 1, 2);
  }
  return { keys, knob: undefined };
}

// Each half has a 6 × 4 column-staggered grid on 18 × 17 mm choc spacing and two thumb keys. Outer half first.
function splitLayout() {
  const stagger = [6, 6, 2, 0, 2, 4];
  const legends = [['=', '1', '2', '3', '4', '5'], ['Tab', 'Q', 'W', 'E', 'R', 'T'], ['Esc', 'A', 'S', 'D', 'F', 'G'], ['Shift', 'Z', 'X', 'C', 'V', 'B']];
  const right = [['6', '7', '8', '9', '0', '-'], ['Y', 'U', 'I', 'O', 'P', '\\'], ['H', 'J', 'K', 'L', ';', "'"], ['N', 'M', ',', '.', '/', 'Shift']];
  const keys: Keycap[] = [];
  for (const side of [-1, 1]) {
    const cap = (label: string, x: number, z: number) => keys.push({ label, x: side * splitSpec.center + x, z, width: 16.5, depth: 15.5,
      tone: label.length === 1 ? 0 : 1 });
    for (let row = 0; row < 4; row++) for (let col = 0; col < 6; col++) {
      // Column 0 is the outer column of either half.
      cap(side < 0 ? legends[row][col] : right[row][5 - col], side < 0 ? -45 + col * 18 : 45 - col * 18, -40 + row * 17 + stagger[col]);
    }
    cap(side < 0 ? 'Enter' : 'Bksp', side * -38, 42);
    cap(side < 0 ? 'Fn' : 'Space', side * -18, 46);
  }
  return { keys, knob: undefined };
}

export function keyboardLayout(id: KeyboardId) {
  if (id === 'voyager') return splitLayout();
  if (isAppleKeyboard(id)) return appleLayout(id);
  const { width, depth } = keyboards[id];
  const sixty = id === 'q4' || id === 'pok3r';
  const compact = sixty || id === 'q2' || id === 'q1';
  const arrows = id === 'q2' || id === 'q1';
  const hasFunction = !sixty && id !== 'q2';
  const keys: Keycap[] = [];
  // The POK3R's 15-unit rows fill its case, leaving an even 2.6 mm bezel either side.
  const left = -width / 2 + (id === 'q4' ? 8 : sixty ? (width - 15 * keyPitch) / 2 : compact ? 9 : 7);
  // Five rows fill the POK3R's 103 mm case, so they are centered front to back.
  const startZ = depth / 2 - (id === 'pok3r' ? (depth - 4 * keyPitch) / 2 : hasFunction ? 13 : 22.4) - 4 * keyPitch;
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
  const knob = sixty ? undefined : {
    x: id === 'q2' ? left + 15.8 * keyPitch : id === 'q1' ? left + 15.8 * keyPitch : width / 2 - 17,
    z: startZ + (id === 'q2' ? 0 : -1.24) * keyPitch,
  };
  return { keys, knob };
}

// Keeps the original mouse's 93.25 mm gap from the keyboard for every mouse.
const mouseCenter = (keyboard: KeyboardId, mouse: MouseId) => keyboards[keyboard].width / 2 + 93.25 + mice[mouse].width / 2;

export function desktopDevicePlacement(deskId: DeskId, keyboard: KeyboardId, mouse: MouseId = 'superlight') {
  const { front } = deskGeometry(deskId, 0);
  return { z: front - 130, mouseX: mouseCenter(keyboard, mouse) };
}

export function keyboardFootprint(keyboard: KeyboardId, mouse: MouseId = 'superlight') {
  const { width, depth, height, angle } = keyboards[keyboard];
  const spec = mice[mouse];
  const mouseX = mouseCenter(keyboard, mouse);
  const mx = (spec.width * Math.cos(mouseAngle) + spec.depth * Math.sin(mouseAngle)) / 2;
  const mz = (spec.depth * Math.cos(mouseAngle) + spec.width * Math.sin(mouseAngle)) / 2;
  return {
    left: width / 2, right: mouseX + mx,
    back: Math.max(depth / 2, mz - mouseZ), front: Math.max(depth / 2, mouseZ + mz),
    height: Math.max(spec.height, height + depth * Math.tan(angle * Math.PI / 180) + 12),
  };
}

export function clampDeviceOffset(deskId: DeskId, keyboard: KeyboardId,
  offset: DeviceOffset = [0, 0], surface: Partial<Pick<Setup, 'monitors' | 'riser' | 'magpad' | 'mouse'>> = {}): DeviceOffset {
  const mouse = mouseOf(surface.mouse);
  const { z } = desktopDevicePlacement(deskId, keyboard, mouse);
  const point = nearestPosition({ deskId, ...surface }, keyboardFootprint(keyboard, mouse), [offset[0], z + offset[1]]);
  return point ? [point[0], point[1] - z] : [0, 0];
}
