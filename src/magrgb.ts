import type { DeskId } from './catalog';
import { deskGeometry } from './geometry';

export const magrgbSpec = {
  name: 'MAGRGB Diffused LED Strip',
  height: 10,
  depth: 16,
  manual: 'https://assets.secretlab.co/assets/secretlab-magrgb-smart-lighting-edition-v4-user-manual-en.pdf#page=4',
} as const;

export const magrgbColors = {
  off: { label: 'Off', color: '#73777a' },
  white: { label: 'Warm white', color: '#ffe0b5' },
  blue: { label: 'Blue', color: '#476fff' },
  purple: { label: 'Purple', color: '#b268ff' },
  red: { label: 'Red', color: '#ff4747' },
} as const;

export type MagrgbColor = keyof typeof magrgbColors;

export function magrgbGeometry(deskId: DeskId) {
  const length = deskId === 'magnus-pro' ? 1500 : deskId === 'magnus-pro-xl' ? 1740 : undefined;
  if (!length) return undefined;
  return { length, z: deskGeometry(deskId, 0).split + magrgbSpec.depth / 2 };
}
