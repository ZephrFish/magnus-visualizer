import { Cable, Keyboard, Layers, Monitor, Sun, Table2 } from 'lucide-react';

export const sections = {
  desk: ['Desk', Table2], monitors: ['Monitors', Monitor], accessories: ['Accessories', Layers],
  peripherals: ['Peripherals', Keyboard], lighting: ['Lighting', Sun], cables: ['Cables', Cable],
} as const;
export type Section = keyof typeof sections;
export const categories = {
  riser:'accessories', mat:'accessories', pc:'accessories', hanger:'accessories', casters:'accessories',
  laptop:'peripherals', keyboardMouse:'peripherals', hub:'peripherals', audioInterface:'peripherals', charger:'peripherals', deskPc:'peripherals', mac:'peripherals', spaces:'peripherals',
  ethernet:'accessories', boom:'accessories', speakers:'accessories', ergo:'lighting', rgb:'lighting',
} as const;
export type AccessoryId = keyof typeof categories;
export type Target = Section | AccessoryId;
export type Panel = Target | 'shop' | 'library' | 'info' | 'view' | 'share';

// Dismissing a panel preserves the rail's visibility, including monitor focus mode.
export function sidebarAfterPanelChange(next: Panel | undefined, menuHidden: boolean) {
  return next === undefined && menuHidden;
}

export function togglePanel(current: Panel | undefined, requested: Panel, collapsed: boolean) {
  return !collapsed && current === requested ? undefined : requested;
}

export const productNames: Record<string, Target> = {
  'premium-pc-mount':'pc', 'magnus-desk-riser':'riser', 'magpad-desk-mat':'mat',
  'magnetic-headphone-hanger':'hanger', 'lockable-caster':'casters', 'magnus-boom-arm':'boom',
  'magnus-speaker-stand':'speakers', 'ergoarch-monitor-light-bar':'ergo', magrgb:'rgb',
  'magnetic-ethernet-cable-extender':'ethernet', 'magnetic-cable-anchor':'cables', 'power-strip':'cables', 'magnetic-leg-cable-sheath':'cables',
  hub:'hub', audioInterface:'audioInterface', charger:'charger', 'desk-pc':'deskPc', 'desk-mac':'mac', 'logitech-mx-ergo':'keyboardMouse', 'desk-laptop':'laptop',
  'webcam':'ergo', 'monitor-mounts':'monitors', 'keychron-keyboard':'keyboardMouse','logitech-g-pro-x-superlight-2':'keyboardMouse',
};
