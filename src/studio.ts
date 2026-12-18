import { Headphones, Keyboard, Layers, Monitor, Sun, Table2 } from 'lucide-react';
import { parseSetup, type Setup } from './setup';

export const sections = {
  desk: ['Desk', Table2], monitors: ['Monitors', Monitor], accessories: ['Accessories', Layers],
  peripherals: ['Devices', Keyboard], audio: ['Audio', Headphones], lighting: ['Lighting', Sun],
} as const;
export type Section = keyof typeof sections;
export const categories = {
  riser:'accessories', mat:'accessories', pc:'accessories', hanger:'accessories', casters:'accessories',
  ethernet:'accessories', boom:'audio', speakers:'audio', ergo:'lighting', rgb:'lighting',
} as const;
export type AccessoryId = keyof typeof categories;
export type Target = Section | AccessoryId | 'cables';
export const productNames: Record<string, Target> = {
  'premium-pc-mount':'pc', 'magnus-desk-riser':'riser', 'magpad-desk-mat':'mat',
  'magnetic-headphone-hanger':'hanger', 'lockable-caster':'casters', 'magnus-boom-arm':'boom',
  'magnus-speaker-stand-pair':'speakers', 'ergoarch-monitor-light-bar':'ergo', magrgb:'rgb',
  'magnetic-ethernet-cable-extender':'ethernet', 'power-strip':'cables', 'magnetic-leg-cable-sheath':'cables',
  'monitor-mounts':'monitors', 'keychron-keyboard':'peripherals','logitech-g-pro-x-superlight-2':'peripherals',
};

export function sharedSetup(hash: string): Setup | undefined {
  if (!hash.startsWith('#setup=') || hash.length > 128000) return;
  try { return parseSetup(JSON.parse(decodeURIComponent(hash.slice(7)))); }
  catch { return; }
}
