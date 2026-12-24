import { useNotice } from './useNotice';
import { type ReactNode } from 'react';
import { getDesk, type DeskId } from './catalog';
import { displayExtent } from './contact';
import { laptopSpot, laptopSpots, moveToStandPoint } from './laptopMoves';
import { acceptsLaptop } from './laptop';
import { riserSpec } from './riser';
import { changeDualMount, offersDualMount, changeMountedDevice, changeMountSurface, changeSingleMount, changeMonitorSize, fitsSize, monitorProblem, mountSpecs, screenRig, sizes, supportsRiserMount, unsupportedOnRiser, freeStandPoints, standPointOf, tiltRange, type StandPoint,
  sizeRatios, curves, editPose, editScreen, poses, ratios, screenLimits, type MonitorLayout, type Pose, type Ratio, type ScreenSize } from './monitors';
import type { Riser } from './riser';
import type { Setup } from './setup';

interface Props {
  model: Setup;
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

export default function MonitorEditor({ model, layout, deskId, riser, selected, onSelect, changeLayout, mountOptions,
  onInspect, onFineAdjustments }: Props) {
  const [error, setError] = useNotice();
  const index = Math.min(selected, layout.screens.length - 1);
  const screen = layout.screens[index];
  if (!screen) return null;
  const rig = screenRig(layout, index, deskId, riser);
  const mount = mountSpecs[rig.mount];

  const sizeLimit = (kind: typeof rig.mount) => {
    const { minSize, maxSize } = mountSpecs[kind];
    return (minSize ? minSize + '–' : 'up to ') + maxSize + '″';
  };
  const other = layout.singleMount === 'single' ? 'heavy' : 'single';
  const invalidPair = offersDualMount(layout.preset) && layout.screens.some(s => !s.laptop && !fitsSize(s.diagonal, 'dual'));

  function selectSize(diagonal: ScreenSize) {
    if (diagonal === screen.diagonal && sizeRatios[diagonal] === screen.ratio) return;
    const next = changeMonitorSize(layout, index, diagonal);
    if (!next) return;
    const problem = monitorProblem(next.screens[index]);
    setError(problem ?? '');
    if (!problem) changeLayout(next);
  }

  function apply(next: MonitorLayout | undefined, problem: string) {
    const issue = next ? monitorProblem(next.screens[index]) : problem;
    setError(issue ?? '');
    if (next && !issue) changeLayout(next);
  }
  // Numbers commit when the field loses focus, so typing a value doesn't check every keystroke.
  function numberField(label: string, field: keyof typeof screenLimits, step = 1, scale = 1) {
    const value = screen[field] ?? 0;
    const [min, max] = screenLimits[field];
    return <label key={field} className="monitor-field stacked-field"><span>{label}</span>
      <input type="number" inputMode="decimal" min={min} max={max} step={step} defaultValue={value / scale} key={String(value)}
        onBlur={event => {
          const next = +event.target.value * scale;
          if (next !== value) apply(editScreen(layout, index, { [field]: next }, deskId), `Enter ${min / scale}–${max / scale}.`);
        }}
        onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
    </label>;
  }
  function angleField(field: keyof Pose, label?: string) {
    const range = field === 'tilt' ? tiltRange(rig.mount, !!screen.laptop) : poses[field];
    return <label key={field} className="monitor-field">
      <span>{label ?? poses[field].label} <output>{Math.round(screen.pose[field])}°</output></span>
      <input type="range" min={range.min} max={range.max} step={1} value={Math.round(screen.pose[field])}
        onChange={event => apply(editPose(layout, index, field, +event.target.value, deskId), 'That angle is outside the arm’s range.')} />
    </label>;
  }
  function screenPanel() {
    return <div className="monitor-card">
      <div className="section-line"><strong>Screen details</strong></div>
      <div className="monitor-fields">
        {numberField("Custom size (in)", "diagonal", 0.5)}
        <SelectField label="Aspect ratio" value={screen.ratio}
          onChange={value => apply(editScreen(layout, index, { ratio: value as Ratio }, deskId), '')}>
          {(Object.keys(ratios) as Ratio[]).map(ratio => <option key={ratio} value={ratio}>{ratio}</option>)}
        </SelectField>
        <SelectField label="Curve" value={String(screen.radius)}
          onChange={value => apply(editScreen(layout, index, { radius: +value }, deskId), '')}>
          {!(screen.radius in curves) && <option value={String(screen.radius)}>{screen.radius}R</option>}
          {Object.entries(curves).map(([radius, name]) => <option key={radius} value={radius}>{name}</option>)}
        </SelectField>
        <SelectField label="Orientation" value={String(Math.round(screen.pose.roll))}
          onChange={value => apply(editPose(layout, index, 'roll', +value, deskId), '')}>
          {![0, 90, -90].includes(Math.round(screen.pose.roll)) && <option value={String(Math.round(screen.pose.roll))}>{Math.round(screen.pose.roll)}°</option>}
          <option value="0">Landscape</option><option value="90">Portrait (turned left)</option><option value="-90">Portrait (turned right)</option>
        </SelectField>
        {numberField("Bezel (mm)", "bezel")}
        {numberField("Depth (mm)", "depth")}
        {numberField("Weight (kg)", "mass", 0.1)}
        <SelectField label="VESA pattern" value={String(screen.vesa ?? '')}
          onChange={value => apply(editScreen(layout, index, { vesa: value === '75' ? 75 : value === '100' ? 100 : null }, deskId), '')}>
          <option value="100">100 × 100</option><option value="75">75 × 75</option><option value="">Not set</option>
          {screen.vesa === 'other' && <option value="other">Other (unsupported)</option>}
        </SelectField>
        {numberField("Mount offset across (mm)", "offsetX")}
        {numberField("Mount offset up (mm)", "offsetY")}
      </div>
    </div>;
  }
  function anglePanel() {
    return <div className="monitor-card">
      <div className="section-line"><strong>Angle and arm position</strong></div>
      <p className="arm-limits">Each change is checked against the desk and other parts. You can also drag the screen in Fine adjustments.</p>
      {angleField("yaw", "Screen swivel")}
      {angleField("tilt", "Screen tilt")}
      {angleField("roll", "Screen rotation")}
      {angleField("lift", "Arm lift")}
      {angleField("baseYaw")}
      {angleField("elbowYaw")}
    </div>;
  }
  function laptopPanel() {
    const extent = displayExtent(model, index);
    const half = getDesk(deskId).width / 2;
    const over = Math.max(extent.right - half, -half - extent.left);
    const point = standPointOf(layout, index);
    const pole = Math.sign(rig.clampX) || -1;
    const pointName = (p: StandPoint) => (p.startsWith('upper') ? 'Upper' : 'Lower') + ', ' +
      ((p.endsWith('left') ? -1 : 1) === pole ? 'outer' : 'inner') + ' side of the pole';
    const tilt = tiltRange(rig.mount, true);
    // Tray angle from level; the saved tilt is measured from upright.
    const angle = 90 - screen.pose.tilt;
    return <div className="monitor-card">
      <div className="section-line"><strong>Laptop position</strong></div>
      <p className="arm-limits">
        Lowest edge {Math.round(extent.bottom)} mm above the desk · {over > 0
          ? Math.round(over) + ' mm past the ' + (extent.left < -half ? 'left' : 'right') + ' edge' : 'within the desk width'}
      </p>
      {point && <SelectField label="Stand mount point" value={point} onChange={(value) =>
        apply(moveToStandPoint(model, index, value as StandPoint), 'That mount point can’t reach the laptop’s current spot. Try a quick position.')}>
        {freeStandPoints(layout, index).map((p) => <option key={p} value={p}>{pointName(p)}</option>)}
      </SelectField>}
      {point && <div className="monitor-tools" role="group" aria-label="Quick laptop positions">
        {laptopSpots.map(({ id, label }) => <button key={id} type="button" className="button"
          onClick={() => apply(laptopSpot(model, index, id), label + ' isn’t reachable without a collision from any free mount point.')}>{label}</button>)}
      </div>}
      <label className="monitor-field">
        <span>Tray angle <output>{Math.round(angle)}° from level</output></span>
        <input type="range" min={90 - tilt.max} max={90 - tilt.min} step={1} value={angle}
          onChange={(event) => changeLayout({ ...layout, screens: layout.screens.map((s, i) => i === index
            ? { ...s, pose: { ...s.pose, tilt: 90 - Number(event.target.value) } } : s) })} />
      </label>
      {error && <p role="alert" className="monitor-warnings">{error}</p>}
    </div>;
  }

  return <div className="monitor-editor">
    {offersDualMount(layout.preset) && <div role="group" aria-label="Monitor arms">
      <div className="section-line"><strong>Monitor arms</strong></div>
      <div className="monitor-tabs arm-options">
        {([undefined, 'separate'] as const).map(mode =>
          <button key={mode ?? 'shared'} type="button" className="button" aria-pressed={layout.dualMount === mode}
            disabled={invalidPair && layout.dualMount !== mode}
            onClick={() => { if (layout.dualMount !== mode) changeLayout(changeDualMount(layout, mode)); }}>
            <svg width="56" height="24" viewBox="0 0 56 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <rect x="3" y="2" width="23" height="13" rx="2" />
              <rect x="30" y="2" width="23" height="13" rx="2" />
              <path d={mode ? 'M14 15v7m-5 0h10M42 15v7m-5 0h10' : 'M14 15v3h28v-3M28 18v4m-5 0h10'} />
            </svg>
            <strong>{mode ? 'Two single arms' : 'Dual arm'}</strong>
            <span>{mode ? 'Separate clamps' : 'Shared clamp'}</span>
          </button>)}
      </div>
      {invalidPair && <p className="monitor-warnings">Correct the saved screen size before switching arms.</p>}
    </div>}
    {layout.screens.length > 1 && <div className="monitor-tabs" role="group" aria-label="Screen to edit">
      {layout.screens.map((item, i) =>
        <button key={i} type="button" className="button" aria-pressed={i === index}
          onClick={() => { onSelect(i); setError(''); }}>
          {item.laptop ? 'Laptop' : 'Screen'} {i + 1}{item.laptop ? '' : ' · ' + item.diagonal + ' in'}
        </button>,
      )}
    </div>}
    <div className="monitor-columns" key={index}>
      {screen.laptop && laptopPanel()}
      {!screen.laptop && <div className="monitor-card">
        <div className="section-line"><strong>Screen size</strong><span>{screen.diagonal}″</span></div>
        <p className="arm-limits">{mount.name.replace('MAGNUS ', '')} · {sizeLimit(rig.mount)}</p>
        <div className="size-grid" role="group" aria-label="Screen size">
          {sizes.map(size => <button className="button" key={size} disabled={!fitsSize(size, rig.mount)} aria-pressed={size === screen.diagonal}
            onClick={() => selectSize(size)}>{size}″</button>)}
        </div>
        {!fitsSize(screen.diagonal, rig.mount) && <p className="monitor-warnings">Saved size outside this arm’s range. Choose {sizeLimit(rig.mount)}.</p>}
      </div>}
      {!screen.laptop && screenPanel()}
      {!screen.laptop && anglePanel()}
      {!screen.laptop && error && <p role="alert" className="monitor-warnings">{error}</p>}
      {acceptsLaptop(rig.mount) && <SelectField label="Mounted device" value={screen.laptop ? 'laptop' : 'monitor'}
        onChange={(value) => changeLayout(changeMountedDevice(layout, index, value === 'laptop'))}>
        <option value="monitor">Monitor</option><option value="laptop">Laptop Mount Attachment</option>
      </SelectField>}
      {mountOptions}
      {!screen.laptop && layout.screens.length === 1 && <SelectField label="Mount model" value={layout.singleMount}
        onChange={(value) => { setError(''); changeLayout(changeSingleMount(layout, value === 'heavy' ? 'heavy' : 'single')); }}>
        <option value="single" disabled={!fitsSize(screen.diagonal, 'single')}>Single Monitor Arm</option>
        <option value="heavy" disabled={layout.mountSurface === 'riser' || !fitsSize(screen.diagonal, 'heavy')}>Heavy Duty Monitor Arm</option>
      </SelectField>}
      {!screen.laptop && layout.screens.length === 1 && !fitsSize(screen.diagonal, other) &&
        <small className="secondary">{mountSpecs[other].name.replace('MAGNUS ', '')} · {sizeLimit(other)}</small>}
      {riser && supportsRiserMount(layout) && <SelectField label="Mounting surface" value={layout.mountSurface ?? 'desk'}
        onChange={(value) => changeLayout(changeMountSurface(layout, value === 'riser' ? 'riser' : undefined))}>
        <option value="desk">Desktop</option><option value="riser">Desk riser</option>
      </SelectField>}
      {unsupportedOnRiser(layout, index) && <p className="monitor-warnings">
        Secretlab's sources disagree here: the <a href="https://secretlab.co/products/magnus-desk-riser" target="_blank" rel="noreferrer">riser product page</a> lists the Heavy Duty arm, but the <a href={riserSpec.manual} target="_blank" rel="noreferrer">riser manual</a> names only the Single and Dual arms. A <a href="https://www.reddit.com/r/secretlab/comments/1d81arp/heavy_duty_arm_desk_riser/" target="_blank" rel="noreferrer">Secretlab moderator on r/secretlab</a> recommends fitting it straight to the desk, but says reviewers have used it on the riser. Leave room for the screen and keep the total load under the riser's 70 kg limit.
      </p>}
      <div className="monitor-tools">
        <button type="button" className="button" onClick={onInspect}>Inspect clamps</button>
        <button type="button" className="button" onClick={onFineAdjustments}>Fine adjustments</button>
      </div>
    </div>
  </div>;
}
