import { Check, ChevronDown, Laptop, Trash2 } from 'lucide-react';
import type { DeskId } from './catalog';
import { presetFits, presets, type Preset } from './monitors';

export type LayoutChoice = Preset | 'laptop';
const labels = { ...presets, laptop: 'Laptop only' };
const choices = [
  'single', 'dual', 'triple', 'quad', 'stacked', 'portrait',
  'ultrawide', 'superwide', 'widePortrait', 'widePortraits', 'widePortraitsStand', 'wideLandscapes',
  'ultrawide40', 'ultrawide45', 'superwide57', 'dualUltrawide', 'tripleUltrawide', 'ultrawidePortraits', 'laptop',
] as const;

// Width and height of each display in a schematic row, in SVG units.
const rows = {
  single: [[40, 23]], dual: [[32, 18], [32, 18]], triple: [[23, 14], [23, 14], [23, 14]],
  stacked: [[28, 15]], quad: [[28, 15], [28, 15]], portrait: [[36, 21], [16, 29]],
  ultrawide: [[53, 23]], superwide: [[72, 20]], widePortrait: [[49, 21], [16, 29]],
  widePortraits: [[14, 26], [42, 24], [14, 26]],
  widePortraitsStand: [[12, 24], [36, 21], [12, 24], [10, 7]],
  wideLandscapes: [[20, 12], [36, 21], [20, 12]],
  ultrawide40: [[58, 25]], ultrawide45: [[64, 27]], superwide57: [[78, 22]],
  dualUltrawide: [[38, 16], [38, 16]], tripleUltrawide: [[24, 11], [24, 11], [24, 11]],
  ultrawidePortraits: [[12, 22], [44, 19], [12, 22]],
} as const;

function Diagram({ id }: { id: Exclude<LayoutChoice, 'empty'> }) {
  if (id === 'laptop') return <Laptop aria-hidden size={38} strokeWidth={1.2} />;
  const row = rows[id];
  const stacked = id === 'quad' || id === 'stacked';
  const width = row.reduce<number>((sum, [w]) => sum + w + 3, -3);
  return <svg aria-hidden viewBox="0 0 84 40" width="84" height="40" fill="currentColor">
    {(stacked ? [11, 29] : [20]).map(y => {
      let left = (84 - width) / 2;
      return <g key={y}>{row.map(([w, h]) => {
        const x = left;
        left += w + 3;
        return <rect key={x} x={x} y={y - h / 2} width={w} height={h} rx="2"
          stroke="currentColor" strokeWidth="1.4" fillOpacity=".12" />;
      })}</g>;
    })}
  </svg>;
}

export default function MonitorLayouts({ current, deskId, browsing, browse, choose }: {
  current: LayoutChoice;
  deskId: DeskId;
  browsing: boolean;
  browse: () => void;
  choose: (id: LayoutChoice) => void;
}) {
  if (current !== 'empty' && !browsing) return (
    <button className="current-layout" onClick={browse} aria-label={'Change layout, ' + labels[current]}>
      <Diagram id={current} />
      <span>{labels[current]}</span>
      Change <ChevronDown size={15} />
    </button>
  );
  return <>
    <div className="layout-grid" role="group" aria-label="Monitor layout">
      {choices.map(id => {
        const fits = id === 'laptop' || presetFits(id, deskId);
        return <button key={id} aria-pressed={current === id} disabled={!fits} onClick={() => choose(id)}>
        <Diagram id={id} />
        {labels[id]}
        {!fits && <small>Needs a Pro or larger desk</small>}
        {current === id && <Check className="badge" size={17} />}
      </button>;
      })}
    </div>
    {current !== 'empty' && <button className="row" onClick={() => choose('empty')}>
      <Trash2 /> Remove displays
    </button>}
  </>;
}
