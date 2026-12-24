import { useState } from 'react';
import { keyboardIds, keyboards, mice, mouseIds, mouseOf } from '../desktopDevices';
import { maxSpaces, spaceKinds, spaceLimits, spacePresets, type DeskSpace } from '../deskSpaces';
import { useNotice } from '../useNotice';
import type { Setup } from '../setup';
import { addSpace, devicePositions, freeDeskArea, parseDevice, resizeSpace, tabletop } from '../tabletop';
import { verticalStand } from '../tabletopLaptop';

export const peripheralLabels = {
  keyboardMouse: 'Keyboard & mouse',
  laptop: 'Laptop stand',
  hub: 'Thunderbolt hub or dock',
  audioInterface: 'Audio interface',
  charger: 'Phone & watch charger',
  deskPc: 'PC on the desk',
  mac: 'Mac mini or Mac Studio',
  spaces: 'Desk space',
} as const;

export type Peripheral = keyof typeof peripheralLabels;

type Options = Record<string, { name: string }>;
type Detail = {
  model: string | undefined;
  options: Options;
  choose: (id: string) => void;
  hint?: string;
};

export function peripheralPatch(id: Peripheral, enabled: boolean): Partial<Setup> {
  if (id === 'keyboardMouse') return { keyboard: enabled ? 'q1' : undefined, mouse: enabled ? true : undefined };
  if (id === 'laptop') return { laptop: enabled ? { model: 'macbook14' } : undefined };
  if (id === 'hub') return { hub: enabled ? { model: 'element' } : undefined };
  if (id === 'charger') return { charger: enabled ? { model: 'anker737' } : undefined };
  if (id === 'mac') return { mac: enabled ? { model: 'mini' } : undefined };
  if (id === 'deskPc') return { pc: enabled ? { model: 'north' } : undefined };
  if (id === 'spaces') return { spaces: undefined };
  return { audioInterface: enabled ? { model: 'scarlett' } : undefined };
}

export function PeripheralDetails({ id, setup, change, placePc }: {
  id: Peripheral;
  setup: Setup;
  change: (patch: Partial<Setup>) => void;
  placePc?: (where: 'desk' | 'under') => void;
}) {
  if (id === 'spaces') return <DeskSpaces setup={setup} change={change} />;
  const label = peripheralLabels[id];
  const dragHint = setup.riser ? 'Drag it onto the riser to place it there.' : undefined;
  const details: Record<Exclude<Peripheral, 'spaces'>, Detail> = {
    keyboardMouse: {
      model: setup.keyboard, options: keyboards,
      choose: id => {
        const keyboard = keyboardIds.find(model => model === id);
        if (keyboard) change({ keyboard, mouse: setup.mouse ?? true });
      },
      hint: 'The keyboard and mouse move together.',
    },
    mac: {
      model: setup.mac?.model, options: tabletop.mac,
      choose: model => change({ mac: parseDevice('mac', { ...setup.mac, model }) }),
      hint: dragHint ?? 'Drag it anywhere on the desk.',
    },
    deskPc: {
      model: setup.pc?.model, options: tabletop.pc,
      choose: model => change({ pc: parseDevice('pc', { ...setup.pc, model }) }),
      hint: 'Drag it anywhere on the desk or onto the riser. To hang it under the desk instead, use the PC mount in Accessories.',
    },
    charger: {
      model: setup.charger?.model, options: tabletop.charger,
      choose: model => change({ charger: parseDevice('charger', { ...setup.charger, model }) }),
      hint: 'Drag it anywhere on the desk. ' + tabletop.charger.anker737.note,
    },
    laptop: {
      model: setup.laptop?.model, options: tabletop.laptop,
      choose: model => change({ laptop: parseDevice('laptop', { ...setup.laptop, model }) }),
      hint: dragHint,
    },
    hub: {
      model: setup.hub?.model, options: tabletop.hub,
      choose: model => change({ hub: parseDevice('hub', { ...setup.hub, model }) }),
      hint: dragHint,
    },
    audioInterface: {
      model: setup.audioInterface?.model, options: tabletop.audioInterface,
      choose: model => change({ audioInterface: parseDevice('audioInterface', { ...setup.audioInterface, model }) }),
      hint: dragHint,
    },
  };
  const { model, options, choose, hint } = details[id];
  const modelLabel = id === 'keyboardMouse' ? 'Keyboard model' : id === 'laptop' ? 'Laptop model' : label + ' model';
  return <div className="accessory-detail">
    {model && <div className="accessory-detail-options">
      <label className="monitor-field stacked-field">
        <span>{modelLabel}</span>
        <select value={model} onChange={event => choose(event.target.value)}>
          {Object.entries(options).map(([key, item]) => <option key={key} value={key}>{item.name}</option>)}
        </select>
      </label>
      {id === 'keyboardMouse' && <label className="monitor-field stacked-field">
        <span>Mouse</span>
        <select value={mouseOf(setup.mouse)} onChange={event => {
          const mouse = mouseIds.find(item => item === event.target.value);
          if (mouse) change({ mouse: mouse === 'superlight' ? true : mouse });
        }}>
          {mouseIds.map(item => <option key={item} value={item}>{mice[item].name}</option>)}
        </select>
      </label>}
      {id === 'keyboardMouse' && <p className="secondary">{mice[mouseOf(setup.mouse)].name} · {mice[mouseOf(setup.mouse)].width} × {mice[mouseOf(setup.mouse)].depth} × {mice[mouseOf(setup.mouse)].height} mm. <a href={mice[mouseOf(setup.mouse)].source} target="_blank" rel="noreferrer">Logitech specifications</a></p>}
      {id === 'mac' && setup.mac && <p className="secondary">{tabletop.mac[setup.mac.model].width} × {tabletop.mac[setup.mac.model].depth} × {tabletop.mac[setup.mac.model].height} mm. <a href={tabletop.mac[setup.mac.model].source} target="_blank" rel="noreferrer">Apple specifications</a></p>}
      {id === 'charger' && setup.charger && <p className="secondary">{tabletop.charger.anker737.width} × {tabletop.charger.anker737.depth} × {tabletop.charger.anker737.height} mm. <a href={tabletop.charger.anker737.source} target="_blank" rel="noreferrer">Anker manual</a></p>}
      {id === 'laptop' && setup.laptop && <LaptopStandSpecs laptop={setup.laptop} />}
      {id === 'deskPc' && setup.pc && placePc && <button type="button" className="button" onClick={() => placePc('under')}>Hang it under the desk on the PC mount</button>}
      {id === 'deskPc' && setup.pc && !devicePositions(setup).pc && <p className="monitor-warnings" role="alert">There's no clear spot on this desk for that case with the current monitors. Try a smaller case, fewer screens, a wider desk or the under-desk PC mount.</p>}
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

const percent = (share: number) => Math.round(share * 100) + '%';

function DeskSpaces({ setup, change }: { setup: Setup; change: (patch: Partial<Setup>) => void }) {
  const [notice, show] = useNotice();
  const [kind, setKind] = useState<DeskSpace['kind']>('zone');
  const spaces = setup.spaces ?? [];
  const free = freeDeskArea(setup);
  const add = () => {
    if (spaces.length >= maxSpaces) return show('Remove a space before adding another.');
    const space = addSpace(setup, kind);
    if (!space) return show('There is no clear spot large enough for that. Make it smaller after adding a smaller item, or move devices.');
    change({ spaces: [...spaces, space] });
  };
  const resize = (index: number, field: 'width' | 'depth' | 'height', value: number) => {
    const space = spaces[index];
    const [min, max] = spaceLimits[field];
    if (!Number.isFinite(value) || value < min || value > max) return show(`Enter ${min}–${max} mm.`);
    const next = resizeSpace(setup, index, { width: space.width, depth: space.depth, height: space.height, [field]: value });
    if (!next) return show('That size does not fit anywhere clear on the desk.');
    change({ spaces: spaces.map((item, i) => i === index ? next : item) });
  };
  return <div className="accessory-detail-options desk-spaces">
    <div className="section-line position-readout"><span>Free desktop</span>
      <output>{percent(free.share)} · largest clear area {free.largest.width} × {free.largest.depth} mm</output>
    </div>
    <p className="secondary">Clear work zones and placeholders reserve desk space. Devices and other spaces are kept off them. Drag them to move.</p>
    {spaces.map((space, index) => <fieldset key={index} className="monitor-card desk-space">
      <legend>{spacePresets[space.kind].name}</legend>
      <div className="desk-space-size">
        {(space.kind === 'zone' ? ['width', 'depth'] as const : ['width', 'depth', 'height'] as const).map(field =>
          <label key={field} className="monitor-field stacked-field"><span>{field[0].toUpperCase() + field.slice(1)} (mm)</span>
            <input type="number" inputMode="numeric" min={spaceLimits[field][0]} max={spaceLimits[field][1]} step={10}
              defaultValue={space[field]} key={space[field]}
              onBlur={event => { if (+event.target.value !== space[field]) resize(index, field, +event.target.value); }}
              onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
          </label>)}
      </div>
      <button type="button" className="button button-small" onClick={() => {
        const rest = spaces.filter((_, i) => i !== index);
        change({ spaces: rest.length ? rest : undefined });
      }}>Remove</button>
    </fieldset>)}
    <div className="desk-space-add">
      <label className="monitor-field stacked-field"><span>Add</span>
        <select value={kind} onChange={event => setKind(spaceKinds.find(item => item === event.target.value) ?? 'zone')}>
          {spaceKinds.map(item => <option key={item} value={item}>{spacePresets[item].name}</option>)}
        </select>
      </label>
      <button type="button" className="button button-small" onClick={add}>Add to desk</button>
    </div>
    <p className="secondary" role="status">{notice}</p>
  </div>;
}
