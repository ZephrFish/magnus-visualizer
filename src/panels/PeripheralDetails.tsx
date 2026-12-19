import { keyboardIds, keyboards, mouseSpec } from '../desktopDevices';
import type { Setup } from '../setup';
import { parseDevice, tabletop } from '../tabletop';
import { verticalStand } from '../tabletopLaptop';

export const peripheralLabels = {
  keyboardMouse: 'Keyboard & mouse',
  laptop: 'Laptop stand',
  hub: 'Thunderbolt hub or dock',
  audioInterface: 'Audio interface',
} as const;

export type Peripheral = keyof typeof peripheralLabels;

type Options = Record<string, { name: string }>;
type Detail = {
  model: string | undefined;
  options: Options;
  remove: () => void;
  choose: (id: string) => void;
  hint?: string;
};

export function addPeripheral(id: Peripheral): Partial<Setup> {
  if (id === 'keyboardMouse') return { keyboard: 'q1', mouse: true };
  if (id === 'laptop') return { laptop: { model: 'macbook14' } };
  if (id === 'hub') return { hub: { model: 'element' } };
  return { audioInterface: { model: 'scarlett' } };
}

export function PeripheralDetails({ id, setup, change }: {
  id: Peripheral;
  setup: Setup;
  change: (patch: Partial<Setup>) => void;
}) {
  const label = peripheralLabels[id];
  const dragHint = setup.riser ? 'Drag it onto the riser to place it there.' : undefined;
  const add = () => change(addPeripheral(id));
  const details: Record<Peripheral, Detail> = {
    keyboardMouse: {
      model: setup.keyboard, options: keyboards,
      remove: () => change({ keyboard: undefined, mouse: undefined }),
      choose: id => {
        const keyboard = keyboardIds.find(model => model === id);
        if (keyboard) change({ keyboard, mouse: true });
      },
      hint: 'The keyboard and ' + mouseSpec.name + ' move together.',
    },
    laptop: {
      model: setup.laptop?.model, options: tabletop.laptop,
      remove: () => change({ laptop: undefined }),
      choose: model => change({ laptop: parseDevice('laptop', { ...setup.laptop, model }) }),
      hint: dragHint,
    },
    hub: {
      model: setup.hub?.model, options: tabletop.hub,
      remove: () => change({ hub: undefined }),
      choose: model => change({ hub: parseDevice('hub', { ...setup.hub, model }) }),
      hint: dragHint,
    },
    audioInterface: {
      model: setup.audioInterface?.model, options: tabletop.audioInterface,
      remove: () => change({ audioInterface: undefined }),
      choose: model => change({ audioInterface: parseDevice('audioInterface', { ...setup.audioInterface, model }) }),
      hint: dragHint,
    },
  };
  const { model, options, remove, choose, hint } = details[id];
  const modelLabel = id === 'keyboardMouse' ? 'Keyboard model' : id === 'laptop' ? 'Laptop model' : label + ' model';
  return <div className="accessory-detail">
    <label><input type="checkbox" checked={!!model} onChange={event => event.target.checked ? add() : remove()} /> {label}</label>
    {model && <div className="accessory-detail-options">
      <label className="monitor-field stacked-field">
        <span>{modelLabel}</span>
        <select value={model} onChange={event => choose(event.target.value)}>
          {Object.entries(options).map(([key, item]) => <option key={key} value={key}>{item.name}</option>)}
        </select>
      </label>
      {id === 'laptop' && setup.laptop && <LaptopStandSpecs laptop={setup.laptop} />}
      {hint && <p className="secondary">{hint}</p>}
    </div>}
  </div>;
}

function LaptopStandSpecs({ laptop }: { laptop: NonNullable<Setup['laptop']> }) {
  const spec = tabletop.laptop[laptop.model];
  return <>
    <p className="secondary">Closed laptop {spec.width} × {spec.depth} × {spec.height} mm. <a href={spec.source} target="_blank" rel="noreferrer">Apple specifications</a></p>
    <p className="secondary">{verticalStand.name} · {verticalStand.width} × {verticalStand.depth} × {verticalStand.height} mm. <a href={verticalStand.source} target="_blank" rel="noreferrer">Stand specifications</a></p>
  </>;
}
