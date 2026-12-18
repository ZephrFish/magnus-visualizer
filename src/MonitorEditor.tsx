import { useState, type ReactNode } from 'react';
import type { DeskId } from './catalog';
import { acceptsLaptop, laptopSpec } from './laptop';
import { changeMountedDevice, changeMountSurface, changeSingleMount, fitWarnings, monitorProblem, mountSpecs, screenRig, screenSize, sizes, supportsRiserMount,
  type Monitor, type MonitorLayout, type Ratio } from './monitors';
import type { Riser } from './riser';

interface Props {
  layout: MonitorLayout;
  deskId: DeskId;
  riser?: Riser;
  selected: number;
  onSelect: (index: number) => void;
  changeLayout: (layout: MonitorLayout) => boolean;
  mountOptions: ReactNode;
  adjustmentOptions: ReactNode;
  hideDisplays: boolean;
  onToggleDisplays: () => void;
  onInspect: () => void;
  onFineAdjustments: () => void;
}

function NumberField({ label, value, min, max, onChange, placeholder, step = 1 }: {
  label: string; value: number | null; min: number; max: number; step?: number | 'any'; placeholder?: string;
  onChange: (value: number | null) => boolean;
}) {
  return (
    <label className="monitor-field">
      <span>{label}</span>
      <input key={value ?? 'auto'} type="number" defaultValue={value ?? ''} min={min} max={max} step={step}
        placeholder={placeholder} onKeyDown={(event) => {
          if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); }
        }} onBlur={(event) => {
          const input = event.currentTarget;
          const next = input.value === '' ? null : input.valueAsNumber;
          if (!input.validity.valid || !onChange(next)) input.value = value === null ? '' : String(value);
        }} />
    </label>
  );
}

function SelectField({ label, children, value, onChange }: {
  label: string; children: ReactNode; value: string | number; onChange: (value: string) => void;
}) {
  return <label className="monitor-field">
    <span>{label}</span>
    <select value={value} onChange={(event) => onChange(event.target.value)}>{children}</select>
  </label>;
}

const numberLabel = (n: number) => Math.round(n).toLocaleString('en-US');

export default function MonitorEditor({ layout, deskId, riser, selected, onSelect, changeLayout, mountOptions, adjustmentOptions, hideDisplays,
  onToggleDisplays, onInspect, onFineAdjustments }: Props) {
  const [error, setError] = useState('');
  const index = Math.min(selected, layout.screens.length - 1);
  const screen = layout.screens[index];
  if (!screen) return null;
  const rig = screenRig(layout, index, deskId, riser);
  const mount = mountSpecs[rig.mount];
  const { width, height } = screenSize(screen);
  const warnings = screen.laptop ? [] : fitWarnings(screen, rig.mount);
  const sizeOutsideRange = !screen.laptop && (screen.diagonal < mount.minSize || screen.diagonal > mount.maxSize);

  function update(values: Partial<Monitor>) {
    const next = { ...screen, ...values };
    const problem = monitorProblem(next);
    setError(problem ?? '');
    if (problem) return false;
    return changeLayout({ ...layout, screens: layout.screens.map((item, i) => i === index ? next : item) });
  }

  return <div className="monitor-editor">
    {layout.screens.length > 1 && <div className="monitor-tabs" role="group" aria-label="Screen to edit">
      {layout.screens.map((item, i) =>
        <button key={i} type="button" className="button" aria-pressed={i === index}
          onClick={() => { onSelect(i); setError(''); }}>
          {item.laptop ? 'Laptop' : 'Screen'} {i + 1}{item.laptop ? '' : ' · ' + item.diagonal + ' in'}
        </button>,
      )}
    </div>}
    <div className="monitor-columns" key={index}>
      <div className="monitor-card">
        {screen.laptop ? <>
          <p className="secondary monitor-summary">{laptopSpec.width} × {laptopSpec.depth} mm tray · up to {laptopSpec.diagonal} in</p>
          <p className="secondary">Published load range {laptopSpec.minLoad}–{laptopSpec.maxLoad} kg. The generic laptop and the tray’s internal features are estimated. <a href={laptopSpec.manual} target="_blank" rel="noreferrer">Installation guide</a></p>
        </> : <>
          <div className="section-line"><strong>Screen size</strong><span>{screen.diagonal}″</span></div>
          <div className="size-grid" role="group" aria-label="Screen size">
            {sizes.map(size => <button className="button" key={size} aria-pressed={size === screen.diagonal}
              onClick={() => update({ diagonal: size })}>{size}″</button>)}
          </div>
          {sizeOutsideRange && <p className="monitor-warnings" role="status">{warnings[0]}</p>}
          <SelectField label="Aspect ratio" value={screen.ratio} onChange={(ratio) => update({ ratio: ratio as Ratio })}>
              {['16:9', '21:9', '32:9'].map((ratio) => <option key={ratio}>{ratio}</option>)}
            </SelectField>
          <p className="secondary monitor-summary">{numberLabel(width)} × {numberLabel(height)} mm housing
            {screen.width === null || screen.height === null ? ' · estimated' : ''}</p>
          <details>
            <summary>Housing and VESA dimensions</summary>
            <div className="monitor-fields monitor-advanced">
              <NumberField label="Diagonal (in)" value={screen.diagonal} min={10} max={80} step="any" onChange={(n) => n !== null && update({ diagonal: n })} />
              <NumberField label="Housing width (mm)" value={screen.width} min={100} max={2300} step="any" placeholder="Estimated" onChange={(width) => update({ width })} />
              <NumberField label="Housing height (mm)" value={screen.height} min={80} max={1200} step="any" placeholder="Estimated" onChange={(height) => update({ height })} />
              <NumberField label="Housing depth (mm)" value={screen.depth} min={12} max={200} step="any" onChange={(n) => n !== null && update({ depth: n })} />
              <NumberField label="Bezel (mm)" value={screen.bezel} min={0} max={45} step="any" onChange={(n) => n !== null && update({ bezel: n })} />
              <NumberField label="Curve radius (mm)" value={screen.radius} min={0} max={10000} step="any" onChange={(n) => n !== null && update({ radius: n })} />
              <NumberField label="Weight without stand (kg)" value={screen.mass} min={0.1} max={50} step="any" placeholder="Unknown" onChange={(mass) => update({ mass })} />
              <SelectField label="VESA pattern" value={screen.vesa ?? ''} onChange={(v) => update({ vesa: v === '' ? null : v === 'other' ? 'other' : v === '75' ? 75 : 100 })}>
                <option value="">Unknown</option><option value="75">75 × 75 mm</option><option value="100">100 × 100 mm</option><option value="other">Other</option>
              </SelectField>
              <NumberField label="VESA offset right (mm)" value={screen.offsetX} min={-300} max={300} step="any" onChange={(n) => n !== null && update({ offsetX: n })} />
              <NumberField label="VESA offset up (mm)" value={screen.offsetY} min={-300} max={300} step="any" onChange={(n) => n !== null && update({ offsetY: n })} />
              <NumberField label="VESA recess (mm)" value={screen.recess} min={0} max={90} step="any" onChange={(n) => n !== null && update({ recess: n })} />
            </div>
            <p className="secondary">Use 0 mm for a flat screen. Enter the manufacturer’s housing dimensions for closer preview sizing.</p>
          </details>
        </>}
      </div>
      {error && <p role="alert" className="movement-status">{error}</p>}
      <details className="monitor-fold">
        <summary>Mount & device</summary>
        {acceptsLaptop(rig.mount) && <SelectField label="Mounted device" value={screen.laptop ? 'laptop' : 'monitor'}
          onChange={(value) => changeLayout(changeMountedDevice(layout, index, value === 'laptop'))}>
          <option value="monitor">Monitor</option><option value="laptop">Laptop Mount Attachment</option>
        </SelectField>}
        {mountOptions}
        <h3>{mount.name}</h3>
        {!screen.laptop && layout.screens.length === 1 && <SelectField label="Mount model" value={layout.singleMount}
          onChange={(value) => { setError(''); changeLayout(changeSingleMount(layout, value === 'heavy' ? 'heavy' : 'single')); }}>
          <option value="single">Single Monitor Arm</option>
          <option value="heavy" disabled={layout.mountSurface === 'riser'}>Heavy Duty Monitor Arm</option>
        </SelectField>}
        {riser && supportsRiserMount(layout) && <SelectField label="Mounting surface" value={layout.mountSurface ?? 'desk'}
          onChange={(value) => changeLayout(changeMountSurface(layout, value === 'riser' ? 'riser' : undefined))}>
          <option value="desk">Desktop</option><option value="riser">Desk riser</option>
        </SelectField>}
        <dl className="monitor-mount-info">
          <div><dt>Published clamp range</dt><dd>10–50 mm</dd></div>
          <div><dt>Published reach</dt><dd>{mount.reach} mm</dd></div>
          <div><dt>Clamp offset from center</dt><dd>{numberLabel(Math.abs(rig.clampX))} mm{rig.clampX ? (rig.clampX < 0 ? ' left' : ' right') : ''}</dd></div>
          <div><dt>Preview VESA height</dt><dd>{numberLabel(rig.vesa[1])} mm</dd></div>
        </dl>
        <p className="secondary">Use Fine adjustments to reposition the clamp or adjust a joint. Clamp body dimensions, pivot positions and cover clearance are estimates. <a href={mount.manual} target="_blank" rel="noreferrer">Assembly drawing</a> · <a href={mount.source} target="_blank" rel="noreferrer">Manufacturer specifications</a></p>
        <div className="monitor-warnings" role="status">
          {!screen.laptop && (warnings.length > 0 ? <ul>{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
            : <p>Entered specs are within the published limits. Physical fit still needs checking.</p>)}
          {rig.clampedPosition && <p>Clamp position is limited by the desk edge in this preview.</p>}

        </div>
      </details>
    </div>
    <details className="monitor-fold">
      <summary>{layout.screens.length > 1 ? 'Position & snapping' : 'Position'}</summary>
      {adjustmentOptions}
      <div className="monitor-tools">
        <button type="button" className="button" aria-pressed={hideDisplays} onClick={onToggleDisplays}>
          {hideDisplays ? 'Show displays' : 'Hide displays'}
        </button>
        <button type="button" className="button" onClick={onInspect}>Inspect clamps</button>
        <button type="button" className="button" onClick={onFineAdjustments}>Fine adjustments</button>
      </div>
    </details>
  </div>;
}
