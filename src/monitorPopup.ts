export type PopupSide = 'above' | 'below';

// Distances exclude the viewport margins and the space reserved for View.
export function popupSide(above: number, below: number, previous?: PopupSide): PopupSide {
  const preferred = 62 + 16; // toolbar height plus the normal gap
  if (!previous) return above >= preferred || above >= below ? 'above' : 'below';

  // Allow the gap to shrink before switching. When neither side fits,
  // require a meaningful gain so tiny movements can't reverse the decision.
  const current = previous === 'above' ? above : below;
  const opposite = previous === 'above' ? below : above;
  if (current >= preferred - 8 || opposite < current + 12) return previous;
  return previous === 'above' ? 'below' : 'above';
}
