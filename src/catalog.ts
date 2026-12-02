export const DESK_HEIGHT = { min: 650, max: 1250 } as const;
export const CATALOG_VERSION = 'm0-2026-12-02';
export const GEOMETRY_VERSION = 'm1.0';

export const finishes = {
  black: { name: 'Black', top: '#303435', frame: '#272a2c', swatch: '#303434' },
  white: { name: 'Pure White', top: '#e5e5df', frame: '#d2d4cf', swatch: '#e8e7e1' },
} as const;

export type Finish = keyof typeof finishes;

interface DeskSpec {
  name: string;
  width: number;
  depth: number;
  fixedDepth: number;
  coverDepth: number;
  thickness: number;
  clearFootWidth: number;
  finishes: readonly Finish[];
  tray: {
    length: number;
    depth: number;
    channelHeight: number;
    storageHeight: number;
    reportedClearArea?: readonly [number, number];
  };
}

export const desks = {
  'magnus-pro-compact': {
    name: 'Compact', width: 1200, depth: 700, fixedDepth: 585, coverDepth: 115,
    thickness: 20, clearFootWidth: 920, finishes: ['black'],
    tray: { length: 1060, depth: 275, channelHeight: 59, storageHeight: 112 },
  },
  'magnus-pro': {
    name: 'Pro', width: 1500, depth: 700, fixedDepth: 585, coverDepth: 115,
    thickness: 20, clearFootWidth: 1229, finishes: ['black', 'white'],
    tray: { length: 1367, depth: 275.6, channelHeight: 61.2, storageHeight: 111, reportedClearArea: [1365.3, 178.4] },
  },
  'magnus-pro-xl': {
    name: 'XL', width: 1770, depth: 800, fixedDepth: 670, coverDepth: 130,
    thickness: 20, clearFootWidth: 1492, finishes: ['black', 'white'],
    tray: { length: 1630, depth: 275.6, channelHeight: 61.2, storageHeight: 111, reportedClearArea: [1628.5, 178.4] },
  },
  'magnus-pro-xxl': {
    name: 'XXL', width: 1968, depth: 800, fixedDepth: 670, coverDepth: 130,
    thickness: 20, clearFootWidth: 1688, finishes: ['black'],
    tray: { length: 1828, depth: 275, channelHeight: 59, storageHeight: 112 },
  },
} as const satisfies Record<string, DeskSpec>;

export type DeskId = keyof typeof desks;
export const deskIds = Object.keys(desks) as DeskId[];
export const getDesk = (id: DeskId): DeskSpec => desks[id];

export const evidence = {
  technical: 'https://assets.secretlab.co/assets/secretlab-magnus-pro-compact-pro-proxl-tech-spec-en.pdf#page=2',
  tray: 'https://www.reddit.com/r/secretlab/comments/13hfe4k/',
  launch: 'https://www.reddit.com/r/secretlab/comments/1xsp52l/faq_new_secretlab_magnus_pro_compact_and_xxl/',
};
