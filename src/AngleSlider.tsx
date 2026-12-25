import { useId, type KeyboardEvent } from 'react';
import { beginGesture, endGesture } from './store';

// The pointer or key can be released outside the slider, so listen on the window.
const endEvents = ['pointerup', 'pointercancel', 'keyup', 'blur'];
function track() {
  function end() {
    endGesture();
    for (const name of endEvents) window.removeEventListener(name, end);
  }
  beginGesture();
  for (const name of endEvents) window.addEventListener(name, end);
}

interface Props { label: string; suffix: string; value: number; min: number; max: number; onChange: (value: number) => void }

// The label points at the slider by id. Wrapping both would name the readout instead.
export function AngleSlider({ label, suffix, value, min, max, onChange }: Props) {
  const id = useId();
  const readout = Math.round(value) + suffix;
  return <div className="monitor-field">
    <span><label htmlFor={id}>{label}</label> <output htmlFor={id}>{readout}</output></span>
    <input id={id} type="range" min={min} max={max} step={1} value={value} aria-valuetext={readout}
      onPointerDown={track} onKeyDown={(event: KeyboardEvent) => { if (!event.repeat) track(); }}
      onChange={event => onChange(Number(event.target.value))} />
  </div>;
}
