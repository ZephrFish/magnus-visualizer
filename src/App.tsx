import { Component, lazy, Suspense, useCallback, useState, type CSSProperties, type ReactNode } from 'react';
import { deskIds, DESK_HEIGHT, evidence, finishes, getDesk, type DeskId } from './catalog';
import { type CameraPose, type Setup, type View } from './setup';
import { useStore } from './store';
import SetupLibrary from './SetupLibrary';

const DeskScene = lazy(() => import('./DeskScene'));

class ViewportBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) {
      return <div className="scene-message">3D preview is unavailable in this browser. Desk dimensions remain available.</div>;
    }
    return this.props.children;
  }
}

const viewLabels: Record<View, string> = {
  perspective: 'Perspective', front: 'Front', rear: 'Rear', top: 'Top', tray: 'Tray',
};

const mmText = (value: number) => new Intl.NumberFormat('en-US').format(value);

function Range({ id, label, min, max, value, display, onChange }: {
  id: string; label: string; min: number; max: number; value: number; display: string; onChange: (value: number) => void;
}) {
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div className="range">
      <div className="section-line">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{display}</output>
      </div>
      <input id={id} type="range" min={min} max={max} value={value} aria-valuetext={display}
        style={{ '--fill': fill + '%' } as CSSProperties}
        onChange={(event) => onChange(event.target.valueAsNumber)} />
    </div>
  );
}

export default function App() {
  const active = useStore((state) => state.active);
  const change = useStore((state) => state.change);
  const selectDesk = useStore((state) => state.selectDesk);
  const load = useStore((state) => state.load);
  const [isolate, setIsolate] = useState(false);
  const [cameraReset, setCameraReset] = useState(0);
  const desk = getDesk(active.deskId);
  const resetCamera = () => setCameraReset((count) => count + 1);

  function chooseSize(id: DeskId) {
    selectDesk(id);
    resetCamera();
  }

  function showView(view: View) {
    change({ view, camera: undefined, ...(view === 'tray' && active.cover === 0 ? { cover: 100 } : {}) });
    resetCamera();
  }

  function showIsolation() {
    setIsolate(!isolate);
    resetCamera();
  }

  function loadSetup(setup: Setup) {
    load(setup);
    setIsolate(false);
    resetCamera();
  }

  const saveCamera = useCallback((camera: CameraPose) => {
    if (!isolate) change({ camera });
  }, [change, isolate]);
  const sceneSetup: Setup = isolate
    ? { ...active, view: 'tray', camera: undefined }
    : active;
  const visibleView = sceneSetup.view;
  const traySource = active.deskId === 'magnus-pro-compact' || active.deskId === 'magnus-pro-xxl'
    ? evidence.launch : evidence.tray;

  return (
    <>
      <header className="site-header">
        <div className="header-content">
          <a className="identity" href="./">
            <span className="identity-mark" aria-hidden="true"><i /><i /><i /></span>
            <span>MAGNUS <span>Setup Builder</span></span>
          </a>
          <a className="header-link" href="#library-title">Saved setups</a>
        </div>
      </header>
      <main>
        <div className="page-heading">
          <div>
            <h1>Configure your desk</h1>
            <p>Compare MAGNUS Pro sizes and explore the cable tray in 3D.</p>
          </div>
        </div>
        <div className="workspace">
          <section className="controls" aria-label="Desk configuration">
            <fieldset className="control-group">
              <legend>Desk size</legend>
              <div className="sizes">
                {deskIds.map((id) => {
                  const option = getDesk(id);
                  return <label className="size-card" key={id}>
                    <input type="radio" name="desk" value={id} checked={id === active.deskId}
                      onChange={() => chooseSize(id)} />
                    <span>{option.name}</span>
                    <small>{mmText(option.width)} × {option.depth} mm</small>
                  </label>;
                })}
              </div>
            </fieldset>
            <fieldset className="control-group finish-section">
              <legend>Finish</legend>
              <div className="finish-options">
                {desk.finishes.map((finish) => (
                  <label key={finish} className="finish-option">
                    <input type="radio" name="finish" checked={finish === active.finish} onChange={() => change({ finish })} />
                    <span className="swatch" style={{ background: finishes[finish].swatch }} />
                    <span>{finishes[finish].name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="control-group movement">
              <Range id="desk-height" label="Desk height" min={DESK_HEIGHT.min} max={DESK_HEIGHT.max}
                value={active.height} display={mmText(active.height) + ' mm'} onChange={(height) => change({ height })} />
              <div className="range-ends"><span>650 mm</span><span>1,250 mm</span></div>
            </div>
            <div className="control-group tray-control">
              <div className="section-line tray-heading">
                <h2>Cable tray</h2>
                <button className="button button-small" aria-pressed={isolate} onClick={showIsolation}
                  type="button">{isolate ? 'Show full desk' : 'Isolate tray'}</button>
              </div>
              <Range id="cover-position" label="Cover position" min={0} max={100} value={active.cover}
                display={active.cover === 0 ? 'Closed' : active.cover === 100 ? 'Open' : active.cover + '%'}
                onChange={(cover) => change({ cover })} />
              <div className="tray-actions">
                <button className="button" type="button" onClick={() => change({ cover: 0 })}>Close cover</button>
                <button className="button" type="button" onClick={() => change({ cover: 100 })}>Open cover</button>
              </div>
            </div>
          </section>
          <section className="viewer" aria-label="Desk preview">
            <div className="viewer-header">
              <div className="viewer-label"><span className="live-dot" aria-hidden="true" /> MAGNUS Pro{active.deskId === 'magnus-pro' ? '' : ' ' + desk.name}</div>
              <div className="view-buttons" role="group" aria-label="Camera view">
                {(Object.keys(viewLabels) as View[]).map((view) => (
                  <button className="view-button" type="button" key={view}
                    aria-pressed={view === visibleView} onClick={() => { setIsolate(false); showView(view); }}>
                    {viewLabels[view]}
                  </button>
                ))}
              </div>
            </div>
            <div className="scene">
              <ViewportBoundary>
                <Suspense fallback={<div className="scene-message">Loading 3D preview…</div>}>
                  <DeskScene setup={sceneSetup} isolate={isolate} cameraReset={cameraReset} onCameraChange={saveCamera} />
                </Suspense>
              </ViewportBoundary>
              <span className="scene-badge">{isolate ? 'Cable tray isolated' : active.cover > 0 ? 'Tray motion estimated' : '3D preview'}</span>
              <div className="scene-tools">
                <button className="button" type="button" onClick={() => { if (!isolate) change({ camera: undefined }); resetCamera(); }}>Reset camera</button>
              </div>
            </div>
            <div className="viewer-footer">
              <span>Drag to orbit · Scroll or pinch to zoom · Right-drag or two fingers to pan</span>
            </div>
          </section>
        </div>
        <section className="measurements" aria-labelledby="measurements-title">
          <div className="section-line">
            <h2 id="measurements-title">Dimensions & evidence</h2>
            <a className="text-link" href={evidence.technical} target="_blank" rel="noreferrer">Manufacturer drawing</a>
          </div>
          <dl className="measure-grid">
            <div><dt>Desktop width × depth</dt><dd>{mmText(desk.width)} × {desk.depth} mm</dd></div>
            <div><dt>Desktop thickness</dt><dd>{desk.thickness} mm</dd></div>
            <div><dt>Rear cover depth</dt><dd>{desk.coverDepth} mm</dd></div>
            <div><dt>Width between feet</dt><dd>{mmText(desk.clearFootWidth)} mm</dd></div>
          </dl>
          <div className="evidence-note">
            <strong>Geometry awaiting measurement</strong>
            <p>Leg profiles and offsets, the cover gap, hinge supports, pivot and opening limit, tray mounting details, the outlet and XXL brace are estimated in the preview. Physical fit and clearance are unverified.</p>
          </div>
          <details>
            <summary>Tray dimensions and sources</summary>
            <dl className="measure-grid tray-metrics">
              <div><dt>Reported outer tray</dt><dd>{mmText(desk.tray.length)} × {desk.tray.depth} mm</dd></div>
              <div><dt>Reported storage height</dt><dd>{desk.tray.storageHeight} mm</dd></div>
              <div><dt>Reported inner area</dt><dd>{desk.tray.reportedClearArea
                ? desk.tray.reportedClearArea.map(mmText).join(' × ') + ' mm'
                : 'Unverified'}</dd></div>
            </dl>
            <p className="secondary">Tray dimensions come from <a href={traySource} target="_blank" rel="noreferrer">Secretlab support</a>. The preview uses reported outer dimensions and storage height.</p>
          </details>
        </section>
        <SetupLibrary onLoad={loadSetup} />
        <footer>Independent configurator for Secretlab MAGNUS Pro desks.</footer>
      </main>
    </>
  );
}
