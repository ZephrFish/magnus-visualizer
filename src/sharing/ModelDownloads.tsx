import { useState, type RefObject } from 'react';
import type { Group } from 'three';
import { Download } from 'lucide-react';
import type { ModelFormat } from './exportModel';

const formats = {
  glb: 'Materials and textures · meters',
  obj: 'OBJ + MTL colors · ZIP · meters',
  stl: 'Geometry only · millimeters',
} as const;

export function ModelDownloads({ root, filename }: { root: RefObject<Group | null>; filename: string }) {
  const [busy, setBusy] = useState<ModelFormat>();
  const [error, setError] = useState('');
  async function download(format: ModelFormat) {
    setBusy(format);
    setError('');
    try {
      const { downloadModel } = await import('./exportModel');
      if (!root.current) throw new Error('Preview unavailable');
      await downloadModel(root.current, format, filename);
    } catch (e) {
      console.error(e);
      setError('Could not export the model. Wait for the preview to finish loading and try again.');
    } finally {
      setBusy(undefined);
    }
  }
  return (
    <div className="model-downloads">
      <strong>Download 3D model</strong>
      {(Object.keys(formats) as ModelFormat[]).map((id) => (
        <button key={id} className="row" disabled={!!busy} onClick={() => download(id)}>
          <Download />
          <span>
            {busy === id ? 'Preparing…' : id.toUpperCase()}
            <small>{formats[id]}</small>
          </span>
        </button>
      ))}
      <small className="secondary">
        Static preview with estimated parts. STL meshes may need repair before printing.
      </small>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
