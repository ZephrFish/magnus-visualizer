import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlignVerticalJustifyCenter, Magnet, Minus, Move, MoveVertical, Orbit, Plus, RotateCcw, RotateCw, X } from 'lucide-react';
import { alignMonitors, alignmentOptions, closestScreen } from '../monitorAlignment';
import { useAlignments } from '../useAlignments';
import { withPose, type Contact } from '../contact';
import { adjustMonitor, angleRange } from '../monitorTools';
import type { MonitorLayout } from '../monitors';
import type { Setup } from '../setup';
import type { MonitorDragMode } from '../useSceneDrag';
import './MonitorToolbar.css';

const actions = {
  position: ['Move', Move], aim: ['Swivel', Orbit], tilt: ['Tilt', MoveVertical], rotate: ['Rotate', RotateCw],
} as const;

interface Props {
  onAlignChange: (open: boolean) => void;
  setup: Setup;
  index: number;
  screens: number[];
  mode: MonitorDragMode;
  setMode: (mode: MonitorDragMode) => void;
  snap: boolean;
  toggleSnap: () => void;
  ready: () => boolean;
  preview: (layout?: MonitorLayout) => void;
  commit: (layout: MonitorLayout) => void;
  report: (hit?: Contact) => void;
  message: (text: string) => void;
  notify: (text: string) => void;
}

export function MonitorToolbar({ onAlignChange, setup, index, screens, mode, setMode, snap, toggleSnap, ready, preview, commit, report, message, notify }: Props) {
  const [panel, show] = useState<'rotate' | 'align'>();
  useLayoutEffect(() => {
    if (panel !== 'align') return;
    onAlignChange(true);
    return () => onAlignChange(false);
  }, [panel, onAlignChange]);
  const [reference, select] = useState<number>();
  const others = screens.filter(i => i !== index);
  const relative = reference !== undefined && others.includes(reference) ? reference : closestScreen(setup, index, others);
  const checked = useAlignments(setup, index, others.length > 0);
  const targets = checked ?? [];
  const preferred = targets.some(t => t.index === relative) ? relative
    : targets.length && closestScreen(setup, index, targets.map(t => t.index));
  const target = targets.find(t => t.index === preferred);
  const root = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const pending = useRef<MonitorLayout | undefined>(undefined);
  const [draft, setDraft] = useState<number>();
  const layout = setup.monitors;
  const pose = layout.screens[index].pose;
  const range = angleRange(setup, index, 'rotate');
  const degrees = Math.round(draft ?? pose.roll);

  useEffect(() => {
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) show(undefined);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && panel) {
        dragging.current = false;
        pending.current = undefined;
        preview(undefined);
        setDraft(undefined);
        e.stopPropagation();
        show(undefined);
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [panel, preview]);

  useEffect(() => () => preview(undefined), [preview]);

  function save(next: MonitorLayout) {
    const target = next.screens[index].pose;
    if ((Object.keys(pose) as (keyof typeof pose)[]).some(k => Math.abs(target[k] - pose[k]) > 0.00001)) commit(next);
  }

  function adjust(value: number) {
    if (!ready() || !Number.isFinite(value)) return;
    const result = adjustMonitor(setup, index, 'rotate', value);
    report(result.hit);
    if (dragging.current) {
      pending.current = result.monitors;
      setDraft(result.monitors.screens[index].pose.roll);
      preview(result.monitors);
    } else save(result.monitors);
  }

  function finish(saveChange: boolean) {
    dragging.current = false;
    if (saveChange && pending.current) save(pending.current);
    pending.current = undefined;
    setDraft(undefined);
    preview(undefined);
  }

  function snapTo(other: number) {
    if (!ready()) return;
    const result = alignMonitors(setup, index, other, 'snap');
    report(result?.hit);
    show(undefined);
    setMode('position');
    if (!result) {
      message('Outside arm reach. Move the screens closer and try again.');
      return;
    }
    if (result.hit) return;
    if (result.monitors === layout) {
      notify('Screens already snapped together.');
      return;
    }
    save(result.monitors);
    notify('Snapped to Screen ' + (other + 1));
  }

  return <div className="monitor-toolbar" ref={root}>
    {panel && <div className="tool-card">
      <header><strong>{panel === 'align' ? 'Align' : actions[panel][0]}</strong>
        <span>Screen {index + 1}</span>
        <button aria-label="Close adjustment" onClick={() => show(undefined)}><X size={15}/></button>
      </header>
      {panel === 'rotate' && <>
        <input type="range" min={range.min} max={range.max} value={degrees} aria-label="Rotate" aria-valuetext={degrees + '°'}
          onPointerDown={e => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); }}
          onChange={e => adjust(e.target.valueAsNumber)}
          onPointerUp={() => finish(true)} onPointerCancel={() => finish(false)}
          onLostPointerCapture={() => { if (dragging.current) finish(false); }}/>
        <div className="angle-limits"><span>{range.min}°</span><span>+{range.max}°</span></div>
        <div className="angle-step">
          <button aria-label="Decrease angle" onClick={() => adjust(degrees - 1)}><Minus size={15}/></button>
          <label><input type="number" key={degrees} defaultValue={degrees} min={range.min} max={range.max} aria-label="Angle in degrees"
            onKeyDown={e => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') e.currentTarget.value = String(degrees);
            }}
            onBlur={e => {
              const value = e.currentTarget.valueAsNumber;
              e.currentTarget.value = String(degrees);
              if (value !== degrees) adjust(value);
            }}/>°</label>
          <button aria-label="Increase angle" onClick={() => adjust(degrees + 1)}><Plus size={15}/></button>
          <button onClick={() => adjust(0)}>Reset</button>
        </div>
      </>}
      {panel === 'align' && <>
        {!checked ? <span role="status">Checking alignment…</span> : target ? <>
          {targets.length === 1 ? <span>Align to Screen {target.index + 1}</span> :
            <label>Align to <select value={target.index} onChange={e => select(Number(e.target.value))}>
              {targets.map(t => <option value={t.index} key={t.index}>Screen {t.index + 1}</option>)}
            </select></label>}
          <div className="align-options">
            {target.options.map(({ key, pose }) => <button key={key} onClick={() => {
              if (!ready()) return;
              report();
              save(withPose(layout, index, pose));
              show(undefined);
              notify((key === 'angles' ? 'Matched angles' : 'Aligned') + ' to Screen ' + (target.index + 1));
            }}>
              {key === 'angles' ? 'Match angles' : alignmentOptions[key].label}
            </button>)}
          </div>
        </> : <span>No alignment changes available for this screen.</span>}
        <label className="drag-snap">Snap while moving<input type="checkbox" checked={snap} onChange={toggleSnap}/></label>
      </>}
    </div>}
    <div className="tool-strip" role="group" aria-label="Monitor controls">
      {(Object.keys(actions) as (keyof typeof actions)[]).map(tool => {
        const [label, Icon] = actions[tool];
        return <button key={tool} aria-pressed={mode === tool && panel !== 'align'}
          onClick={() => {
            setMode(tool);
            show(tool === 'rotate' && panel !== 'rotate' ? 'rotate' : undefined);
            report();
            if (tool === 'aim') notify('Drag a screen left or right to swivel.');
            if (tool === 'tilt') notify('Drag a screen up or down to tilt.');
          }}>
          <Icon/>{label}
        </button>;
      })}
      {others.length > 0 && <>
        <button aria-expanded={panel === 'align'} onClick={() => { report(); setMode('position'); show(current => current === 'align' ? undefined : 'align'); }}>
          <AlignVerticalJustifyCenter/>Align</button>
        <button title={'Snap to Screen ' + (relative + 1)} onClick={() => snapTo(relative)}><Magnet/>Snap</button>
      </>}
      <button title="Reset selected screen pose" onClick={() => {
        if (!ready()) return;
        const result = adjustMonitor(setup, index);
        report(result.hit);
        save(result.monitors);
        setMode('position');
        show(undefined);
      }}><RotateCcw/>Reset</button>
    </div>
  </div>;
}
