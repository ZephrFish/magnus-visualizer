import { useState, type ReactNode } from 'react';
import type { DeskId } from './catalog';
import { acceptsLaptop, laptopSpec } from './laptop';
import { changeMountedDevice, changeMountSurface, changeSingleMount, fitWarnings, monitorProblem, mountSpecs, screenRig, sizes, supportsRiserMount,
  sizeRatios, type MonitorLayout, type ScreenSize } from './monitors';
import type { Riser } from './riser';

interface Props {
  layout: MonitorLayout;
  deskId: DeskId;
  riser?: Riser;
  selected: number;
  onSelect: (index: number) => void;
  changeLayout: (layout: MonitorLayout) => boolean;
  mountOptions: ReactNode;
  onInspect: () => void;
  onFineAdjustments: () => void;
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

export default function MonitorEditor({ layout, deskId, riser, selected, onSelect, changeLayout, mountOptions,
  onInspect, onFineAdjustments }: Props) {
  const [error, setError] = useState('');
  const index = Math.min(selected, layout.screens.length - 1);
  const screen = layout.screens[index];
  if (!screen) return null;
  const rig = screenRig(layout, index, deskId, riser);
  const mount = mountSpecs[rig.mount];
  const warnings = screen.laptop ? [] : fitWarnings(screen, rig.mount);
  const sizeOutsideRange = !screen.laptop && (screen.diagonal < mount.minSize || screen.diagonal > mount.maxSize);

  function selectSize(diagonal: ScreenSize) {
    const ratio = sizeRatios[diagonal];
    if (diagonal === screen.diagonal && ratio === screen.ratio) return;
    // Legacy custom dimensions would otherwise override the new size selection.
    const next = { ...screen, diagonal, ratio, width: null, height: null };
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
              onClick={() => selectSize(size)}>{size}″</button>)}
          </div>
          {sizeOutsideRange && <p className="monitor-warnings" role="status">{warnings[0]}</p>}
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
        </dl>
        <p className="secondary">Clamp body dimensions, pivot positions and cover clearance are estimates. <a href={mount.manual} target="_blank" rel="noreferrer">Assembly drawing</a> · <a href={mount.source} target="_blank" rel="noreferrer">Manufacturer specifications</a></p>
        <div className="monitor-warnings" role="status">
          {!screen.laptop && (warnings.length > 0 ? <ul>{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
            : <p>Entered specs are within the published limits. Physical fit still needs checking.</p>)}
          {rig.clampedPosition && <p>Clamp position is limited by the desk edge in this preview.</p>}

        </div>
        <div className="monitor-tools">
          <button type="button" className="button" onClick={onInspect}>Inspect clamps</button>
          <button type="button" className="button" onClick={onFineAdjustments}>Fine adjustments</button>
        </div>
      </details>
    </div>
  </div>;
}
