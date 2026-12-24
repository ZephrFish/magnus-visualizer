import { Move, MoveVertical, Orbit, RotateCcw, X } from 'lucide-react';
import type { Contact } from '../contact';
import { resetMonitor } from '../monitorTools';
import type { MonitorLayout } from '../monitors';
import type { Setup } from '../setup';
import type { MonitorDragMode } from '../useSceneDrag';
import './MonitorToolbar.css';

const actions = {
  position: ['Move', Move], aim: ['Swivel', Orbit], tilt: ['Tilt', MoveVertical],
} as const;

interface Props {
  dismiss: () => void;
  setup: Setup;
  index: number;
  mode: MonitorDragMode;
  setMode: (mode: MonitorDragMode) => void;
  ready: () => boolean;
  commit: (layout: MonitorLayout) => void;
  report: (hit?: Contact) => void;
  notify: (text: string) => void;
}

export function MonitorToolbar({ dismiss, setup, index, mode, setMode, ready, commit, report, notify }: Props) {
  const layout = setup.monitors;
  return <div className="monitor-toolbar">
    <div className="tool-strip" role="group" aria-label={'Screen ' + (index + 1) + ' controls'}>
      {(Object.keys(actions) as (keyof typeof actions)[]).map(tool => {
        const [label, Icon] = actions[tool];
        return <button key={tool} aria-pressed={mode === tool}
          onClick={() => {
            setMode(tool);
            report();
            if (tool === 'aim') notify('Drag a screen left or right to swivel.');
            if (tool === 'tilt') notify('Drag a screen up or down to tilt.');
          }}>
          <Icon/>{label}
        </button>;
      })}
      <button title="Reset selected screen pose" onClick={() => {
        if (!ready()) return;
        const result = resetMonitor(setup, index);
        report(result.hit);
        if (result.monitors !== layout) commit(result.monitors);
        setMode('position');
      }}><RotateCcw/>Reset</button>
    </div>
    <button className="monitor-dismiss" aria-label="Deselect monitor" onClick={dismiss}><X size={16}/></button>
  </div>;
}
