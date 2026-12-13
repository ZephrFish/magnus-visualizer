import { preview } from './geometry';

export const casterSpec = {
  name: 'Lockable casters',
  count: 4,
  rise: 59,
  loadLimit: 120,
  manual: 'https://assets.secretlab.co/assets/secretlab-magnus-lockable-casters-assembly-guide-and-user-manual-en.pdf#page=6',
} as const;

export interface Casters {
  locked: boolean;
}

export const casterRise = (casters?: Casters) => casters ? casterSpec.rise : 0;

export const levelerPositions = [-1, 1].map((end) => ({
  end,
  z: preview.footCenterZ + end * (preview.footDepth / 2 - preview.levelerEndInset),
}));

// Dimensions inferred from the guide's illustrations. The tire bottoms use the floor as datum.
export const casterPreview = {
  tireRadius: 25,
  tireWidth: 12,
  wheelCenterX: 14,
  axleOffset: 8,
  brakePivotY: 32,
  brakePivotZ: 23,
} as const;
