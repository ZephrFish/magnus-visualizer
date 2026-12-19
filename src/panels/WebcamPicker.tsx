import type { Setup } from '../setup';
import { adapter, isWebcam, webcams, type WebcamId } from '../webcams';

export function WebcamPicker({ setup, onChange }: {
  setup: Setup; onChange: (id?: WebcamId) => void;
}) {
  const spec = setup.webcam && webcams[setup.webcam];
  return <div>
    <label className="monitor-field stacked-field"><span>Webcam</span>
      <select value={setup.webcam ?? ''}
        onChange={({ target }) => onChange(isWebcam(target.value) ? target.value : undefined)}>
        <option value="">None</option>
        {Object.entries(webcams).map(([id, camera]) =>
          <option key={id} value={id} disabled={camera.mass > adapter.limit}>
            {camera.name}
          </option>)}
      </select>
    </label>
    {spec && <p className="secondary">
        Clipped to the magnetic ErgoArch adapter · {spec.mass} of {adapter.limit} g. Fit estimated.
      </p>}
  </div>;
}
