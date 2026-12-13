import { getDesk, type DeskId, type Finish } from './catalog';
import { deskGeometry } from './geometry';

export const magpadSpec = {
  name: 'MAGPAD desk mat',
  product: 'https://secretlab.co/products/magpad-desk-mat',
  manual: 'https://assets.secretlab.co/assets/secretlab-magpad-assembly-guide-en.pdf#page=2',
  sizes: 'https://www.reddit.com/r/secretlab/comments/1xsp52l/faq_new_secretlab_magnus_pro_compact_and_xxl/',
} as const;

const swatches = 'https://images.secretlab.co/swatch/';
const photos = 'https://secretlab.co/cdn/shop/';

export const magpadDesigns = {
  black: {
    name: 'Signature Black', surface: '#303134', stitch: '#222326', sleeve: '#25282a', mark: '#141517',
    material: 'leatherette', swatch: swatches + 'magpad-desk-mat-BLACK.jpg',
  },
  stealth: {
    name: 'Signature Stealth', surface: '#2e2f32', stitch: '#ae3535', sleeve: '#282a2c', mark: '#c9ad72',
    material: 'leatherette', swatch: swatches + 'magpad-desk-mat-STEALTH.jpg',
  },
  'ash-gray': {
    name: 'Ash Gray', surface: '#b6b8bb', stitch: '#d1d3d5', sleeve: '#d0d2d1', mark: '#e7e8e8',
    material: 'leatherette', swatch: swatches + 'magpad-desk-mat-ASHGY.jpg',
  },
  'silver-suede': {
    name: 'Silver Suede', surface: '#98999f', stitch: '#dadbdd', sleeve: '#dddeda', mark: '#ececed',
    material: 'microsuede', swatch: swatches + 'magpad-desk-mat-SILSU.jpg',
  },
  'black-suede': {
    name: 'Black Suede', surface: '#242426', stitch: '#202023', sleeve: '#202225', mark: '#1a1b1d',
    material: 'microsuede', swatch: swatches + 'magpad-desk-mat-BLKSU.jpg',
  },
  'white-nanogen': {
    name: 'White NanoGen', surface: '#dededf', stitch: '#d1d2d4', sleeve: '#dddede', mark: '#b7babe',
    material: 'nanogen', swatch: swatches + 'magpad-desk-mat-WNNGN.jpg',
  },
  'pastel-pink': {
    name: 'Pastel Pink', surface: '#d5a1b3', stitch: '#bc6585', sleeve: '#ca7799', mark: '#a92e58',
    material: 'leatherette', swatch: swatches + 'magpad-desk-mat-PASTELPNK.jpg',
  },
  'cream-white': {
    name: 'Cream White', surface: '#d6c9ab', stitch: '#b5a47f', sleeve: '#27282a', mark: '#252325',
    material: 'leatherette', swatch: swatches + 'magpad-desk-mat-CREAMWHT.jpg',
  },
  'on-stage-standard': {
    name: 'On-Stage Standard', surface: '#282828', sleeve: '#1f2022', material: 'leatherette',
    swatch: photos + 'files/MMAT17PU-OSSBK_1000x.jpg?v=1759481641',
    artwork: {
      'magnus-pro': new URL('./assets/magpad/on-stage-pro.webp', import.meta.url).href,
      'magnus-pro-xl': new URL('./assets/magpad/on-stage-xl.webp', import.meta.url).href,
    },
  },
  'dark-knight': {
    name: 'Dark Knight (Batman)', surface: '#363636', sleeve: '#26272a', material: 'leatherette',
    swatch: photos + 'products/MMAT17PU-BATMAN_1000x.jpg?v=1659180228',
    artwork: {
      'magnus-pro': new URL('./assets/magpad/batman-pro.webp', import.meta.url).href,
      'magnus-pro-xl': new URL('./assets/magpad/batman-xl.webp', import.meta.url).href,
    },
  },
  diablo: {
    name: 'Diablo', surface: '#af8965', sleeve: '#222326', material: 'leatherette',
    swatch: photos + 'files/MMAT15PU-DIABL_997e4fcf-6e6c-4aa6-b714-dc1afda4c3f8_1000x.jpg?v=1774521389',
    artwork: {
      'magnus-pro': new URL('./assets/magpad/diablo.webp', import.meta.url).href,
      'magnus-pro-xl': new URL('./assets/magpad/diablo.webp', import.meta.url).href,
    },
  },
  'harry-potter': {
    name: "Harry Potter (Marauder’s Map)", surface: '#c59f7c', sleeve: '#782721', material: 'microsuede',
    swatch: photos + 'files/MMAT15SU-HPOTT_2d4b48dd-e122-4409-9110-8681d0f78a6c_1000x.jpg?v=1755740878',
    artwork: {
      'magnus-pro': new URL('./assets/magpad/harry-potter-pro.webp', import.meta.url).href,
      'magnus-pro-xl': new URL('./assets/magpad/harry-potter-xl.webp', import.meta.url).href,
    },
  },
} as const;
export type MagpadDesign = keyof typeof magpadDesigns;
export interface Magpad { design?: MagpadDesign }

const standardDesigns: readonly MagpadDesign[] = ['black', 'stealth'];
const extendedDesigns = Object.keys(magpadDesigns) as MagpadDesign[];

export function availableMagpadDesigns(deskId: DeskId) {
  return deskId === 'magnus-pro' || deskId === 'magnus-pro-xl' ? extendedDesigns : standardDesigns;
}

export function magpadArtwork(deskId: DeskId, design: MagpadDesign) {
  const spec = magpadDesigns[design];
  if (!('artwork' in spec) || (deskId !== 'magnus-pro' && deskId !== 'magnus-pro-xl')) return undefined;
  return spec.artwork[deskId];
}

export function magpadDesign(deskId: DeskId, finish: Finish, selection: Magpad) {
  const available = availableMagpadDesigns(deskId);
  if (selection.design && available.includes(selection.design)) return selection.design;
  return finish === 'white' && available.includes('silver-suede') ? 'silver-suede' : 'black';
}

// The sleeved mat follows the published fixed desktop. The small seam and material
// thicknesses are preview values and need a physical sample to establish tolerances.
export const magpadPreview = { thickness: 2, sleeveWidth: 13, sleeveCap: 0.65, rearInset: 2, frontInset: 0.5 } as const;

export function magpadGeometry(deskId: DeskId) {
  const { width, fixedDepth } = getDesk(deskId);
  const { topCenterZ } = deskGeometry(deskId, 0);
  return {
    width,
    depth: fixedDepth - magpadPreview.rearInset - magpadPreview.frontInset,
    centerZ: topCenterZ + (magpadPreview.rearInset - magpadPreview.frontInset) / 2,
    textileWidth: width - 2 * magpadPreview.sleeveWidth,
  };
}

// The estimated offsets are projected from manufacturer product photos. Both marks
// sit near the front edge, with the MAGNUS mark turned to follow the right sleeve.
export function magpadMarks(deskId: DeskId) {
  const { width, depth } = magpadGeometry(deskId);
  return {
    secretlab: { x: -width / 2 + 105, z: depth / 2 - 50, width: 128, depth: 40, rotation: 0 },
    magnus: { x: width / 2 - 52, z: depth / 2 - 128, width: 205, depth: 44, rotation: Math.PI / 2 },
  } as const;
}
