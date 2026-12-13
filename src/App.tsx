import type { SnapGuide } from './monitorSnap';
import { Component, lazy, Suspense, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { deskIds, evidence, finishes, getDesk, type DeskId, type Finish } from './catalog';
import { type CameraPose, type Setup, type View } from './setup';
import { useStore } from './store';
import SetupLibrary from './SetupLibrary';
import MonitorEditor from './MonitorEditor';
import { changeDualMount, changeMountSurface, makeLaptopLayout, makeLayout, offersDualMount, presetIds, presets, screenRig, supportsRiserMount,
  type MonitorLayout, type Preset } from './monitors';
import { checkChange, contactMessage, contacts, guardCover, guardHanger, guardMonitors, type Contact } from './contact';
import type { Adjustment, MonitorDragMode } from './useSceneDrag';
import { coverRotation, mm } from './geometry';
import { monitorCableSpec } from './monitorCables';
import { powerStripSpec } from './powerStrip';
import { ergoArchSpec } from './ergoArch';
import { magrgbColors, magrgbGeometry, magrgbSpec, type MagrgbColor } from './magrgb';
import { cableKitSpec } from './cableKit';
import { keyboardIds, keyboards, mouseSpec } from './desktopDevices';
import { alignMonitors, alignmentOptions, type Alignment } from './monitorAlignment';
import { boomRearSlots, boomSpec, defaultBoomPose, desktopSpeakerSpec, speakerMounts, speakerSpec, type BoomSide } from './audioAccessories';
import { riserPlacement, riserSpec } from './riser';
import { fitOnInstalledRiser, fitRiser } from './riserFit';
import { ethernetGeometry, ethernetSpec, type EthernetExtender } from './ethernet';

import { casePreviewDepth, defaultPcMount, pcMountGeometry, pcMountSpec, type PcMount } from './pcMount';

import { defaultHanger, hangerEdges, hangerHeadset, hangerSpec, type Hanger } from './hanger';
import { casterRise, casterSpec, type Casters } from './casters';
import { availableMagpadDesigns, magpadDesign, magpadDesigns, magpadGeometry, magpadMarks, magpadSpec } from './magpad';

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
  perspective: 'Perspective', front: 'Front', rear: 'Rear', top: 'Top', tray: 'Tray', mount: 'Clamps',
};

const mmText = (value: number) => new Intl.NumberFormat('en-US').format(value);

const configurationSections = {
  desk: 'Desk',
  monitors: 'Monitors',
  peripherals: 'Peripherals',
  accessories: 'Accessories',
  cables: 'Cables',
} as const;
type ConfigurationSection = keyof typeof configurationSections;
type AccessoryId = 'riser' | 'ethernet' | 'pc' | 'hanger' | 'mat' | 'casters' | 'ergo' | 'rgb' | 'boom' | 'speakers';
const configurationIds = Object.keys(configurationSections) as ConfigurationSection[];

export default function App() {
  const active = useStore((state) => state.active);
  const change = useStore((state) => state.change);
  const selectDesk = useStore((state) => state.selectDesk);
  const load = useStore((state) => state.load);
  const [isolate, setIsolate] = useState(false);
  const [hideDisplays, setHideDisplays] = useState(false);
  const [monitorDragMode, setMonitorDragMode] = useState<MonitorDragMode>('position');
  const [showJaws, setShowJaws] = useState(false);
  const [selectedScreen, setSelectedScreen] = useState(0);
  const [dragSnap, setDragSnap] = useState(true);
  const [snapStatus, setSnapStatus] = useState('');
  const [alignmentReference, setAlignmentReference] = useState(0);
  const [alignmentMoving, setAlignmentMoving] = useState(1);
  const [configurationSection, setConfigurationSection] = useState<ConfigurationSection>('desk');
  const [selectedAccessory, setSelectedAccessory] = useState<AccessoryId>();
  const previewRef = useRef<HTMLElement>(null);
  const monitorDialog = useRef<HTMLDialogElement>(null);
  const libraryPanel = useRef<HTMLDetailsElement>(null);
  const [cameraReset, setCameraReset] = useState(0);
  const [setupLoad, setSetupLoad] = useState(0);
  const renderedLidAngle = useRef<number | null>(null);
  const [movementStatus, setMovementStatus] = useState('');
  const desk = getDesk(active.deskId);
  const { magpad } = active;
  const selectedMat = magpad && magpadDesigns[magpadDesign(active.deskId, active.finish, magpad)];
  const { deskId, height, cover, monitors, riser, ethernet, pcMount, hanger, casters } = active;
  const hasMonitor = monitors.screens.some((screen) => !screen.laptop);
  const screenIndices = monitors.screens.flatMap((screen, index) => screen.laptop ? [] : [index]);
  const referenceScreen = screenIndices.includes(alignmentReference) ? alignmentReference : screenIndices[0];
  const movingOptions = screenIndices.filter((index) => index !== referenceScreen);
  const movingScreen = movingOptions.includes(alignmentMoving) ? alignmentMoving : movingOptions[0];
  const rgbStrip = magrgbGeometry(deskId);
  const hasLaptop = monitors.screens.some((screen) => screen.laptop);
  const laptopOnly = monitors.preset === 'single' && hasLaptop;
  const speakerFits = useMemo(() => speakerMounts({ deskId, monitors, riser, speakerPositions: active.speakerPositions }).length === 2,
    [deskId, monitors, riser, active.speakerPositions]);
  const rearBoomFits = useMemo(() => boomRearSlots({ deskId, monitors, riser, speakerStands: active.speakerStands, speakerPositions: active.speakerPositions }).length > 0,
    [deskId, monitors, riser, active.speakerStands, active.speakerPositions]);
  const accessories: { id: AccessoryId; label: string; installed: boolean; available: boolean }[] = [
    { id: 'riser', label: 'Desk riser', installed: !!riser, available: true },
    { id: 'mat', label: 'MAGPAD', installed: !!magpad, available: true },
    { id: 'pc', label: 'PC mount', installed: !!pcMount, available: true },
    { id: 'hanger', label: 'Headphone hanger', installed: !!hanger, available: true },
    { id: 'ergo', label: 'ErgoArch', installed: hasMonitor && !!active.ergoArch, available: hasMonitor },
    { id: 'rgb', label: 'MAGRGB', installed: !!rgbStrip && !!active.magrgb, available: !!rgbStrip },
    { id: 'boom', label: 'Boom arm', installed: !!active.boomArm, available: true },
    { id: 'speakers', label: 'Speaker stands', installed: !!active.speakerStands && speakerFits, available: speakerFits },
    { id: 'ethernet', label: 'Ethernet extender', installed: !!ethernet, available: true },
    { id: 'casters', label: 'Casters', installed: !!casters, available: true },
  ];
  const accessoryCount = accessories.filter((item) => item.installed).length;
  const accessoryPanel = (id: AccessoryId) => ({
    id: 'accessory-panel-' + id,
    hidden: selectedAccessory !== id,
    className: 'accessory-detail',
  });
  const configurationSummaries: Record<ConfigurationSection, string> = {
    desk: desk.name,
    monitors: laptopOnly ? 'Laptop only' : presets[monitors.preset],
    peripherals: active.keyboard && active.mouse ? 'Keyboard + mouse' : active.keyboard ? 'Keyboard' : active.mouse ? 'Mouse' : 'Keyboard & mouse',
    accessories: accessoryCount ? accessoryCount + ' added' : 'Add-ons',
    cables: active.powerStrip ? 'Power strip added' : (hasMonitor || active.speakerStands || active.boomArm) ? 'Routing shown' : 'Tray & power',
  };
  const sectionProps = (id: ConfigurationSection) => ({
    id: 'configuration-' + id,
    'aria-labelledby': 'configuration-card-' + id,
    hidden: configurationSection !== id,
    role: 'region',
  });
  const riserX = riser && Math.round(riserPlacement(deskId, riser.x).x);
  const { boomArm, boomX, boomPose, speakerStands, speakerAim, speakerPositions } = active;
  const existingContact = useMemo(() =>
    contacts({ deskId, height, cover, monitors, riser, ethernet, pcMount, hanger, casters, boomArm, boomX, boomPose, speakerStands, speakerAim, speakerPositions })[0],
  [deskId, height, cover, monitors, riser, ethernet, pcMount, hanger, casters, boomArm, boomX, boomPose, speakerStands, speakerAim, speakerPositions]);
  const status = movementStatus || (existingContact && (
    'Existing overlap between ' + existingContact.first + ' and ' + existingContact.second + '. Move them apart.'
  ));
  const resetCamera = () => setCameraReset((count) => count + 1);
  const reportContact = useCallback((hit?: Contact) => {
    setSnapStatus('');
    setMovementStatus(hit ? contactMessage(hit) : '');
  }, []);
  const reportLidMoving = useCallback(() => setMovementStatus('Wait for the tray lid to stop moving.'), []);

  function lidAtRest() {
    const actual = renderedLidAngle.current;
    if (actual === null || actual === coverRotation(useStore.getState().active.cover)) return true;
    reportLidMoving();
    return false;
  }

  function moveCover(requested: number) {
    const current = useStore.getState().active;
    const result = guardCover(current, requested);
    if (result.cover !== current.cover) change({ cover: result.cover });
    reportContact(result.hit);
  }

  function mountBoom(boomArm?: BoomSide) {
    if (!lidAtRest()) return;
    const current = useStore.getState().active;
    const update = { boomArm, boomX: undefined, boomPose: boomArm ? current.boomPose : undefined };
    const hit = checkChange(current, { ...current, ...update });
    if (boomArm && hit) {
      const upright = { ...update, boomPose: { ...defaultBoomPose, lower: 85, upper: 55 } };
      if (!checkChange(current, { ...current, ...upright })) {
        change(upright);
        reportContact();
        return;
      }
    }
    if (!hit) change(update);
    reportContact(hit);
  }

  function toggleSpeakers(enabled: boolean) {
    if (!lidAtRest()) return;
    const current = useStore.getState().active;
    const update = { speakerStands: enabled ? true as const : undefined, speakerAim: undefined, speakerPositions: undefined };
    const hit = checkChange(current, { ...current, ...update });
    if (!hit) change(update);
    reportContact(hit);
  }

  function changeSize(id: DeskId) {
    if (!lidAtRest()) return;
    const current = useStore.getState().active;
    const hit = checkChange(current, { ...current, deskId: id });
    reportContact(hit);
    if (!hit) selectDesk(id);
  }

  function changeMonitors(requested: MonitorLayout) {
    if (!lidAtRest()) return false;
    const current = useStore.getState().active;
    const before = current.monitors;
    if (current.riser && requested.mountSurface === 'riser' && (
      before.mountSurface !== 'riser' || before.preset !== requested.preset || before.dualMount !== requested.dualMount
    )) {
      const fit = fitOnInstalledRiser({ ...current, riser: current.riser }, requested);
      if (fit) {
        change(fit);
        if (fit.cover !== current.cover) {
          setSetupLoad((count) => count + 1);
          setMovementStatus('Adjusted the tray lid for clearance.');
        } else {
          reportContact();
        }
        return true;
      }
    }
    const result = guardMonitors(current, requested);
    if (result.monitors !== current.monitors) change({ monitors: result.monitors });
    reportContact(result.hit);
    return result.monitors === requested;
  }

  function toggleRiser() {
    if (!lidAtRest()) return;
    const current = useStore.getState().active;
    if (current.riser) {
      const monitors = changeMountSurface(current.monitors, undefined);
      const hit = checkChange(current, { ...current, monitors, riser: undefined });
      if (!hit) change({ riser: undefined, monitors });
      reportContact(hit);
      return;
    }
    const { placement, resetMonitors, hit } = fitRiser(current);
    if (!placement) {
      const obstacle = hit && (hit.first === 'desk riser' ? hit.second : hit.first);
      setMovementStatus(obstacle
        ? 'The riser needs more room near ' + obstacle + '. Try repositioning the arm or choosing a smaller monitor layout.'
        : 'The riser needs more space along the rear edge.');
      return;
    }
    change(placement);
    setIsolate(false);
    // Placement is a remount, so the new configuration appears at its checked lid angle.
    if (placement.cover !== current.cover) setSetupLoad((count) => count + 1);
    const changes: string[] = [];
    if (placement.riser.x) {
      const x = placement.riser.x;
      changes.push('Placed the riser ' + mmText(Math.abs(x)) + ' mm ' + (x < 0 ? 'left' : 'right') + ' of center.');
    }
    if (placement.monitors.mountSurface === 'riser') changes.push('Repositioned the monitors on the riser.');
    else if (resetMonitors) changes.push('Repositioned the monitors on the desktop for clearance.');
    if (placement.cover !== current.cover) changes.push('Adjusted the tray lid for clearance.');
    setMovementStatus(changes.join(' '));
  }

  function showView(view: View) {
    if ((view === 'tray' || view === 'mount') && active.cover === 0) moveCover(100);
    change({ view, camera: undefined });
    resetCamera();
  }

  function inspectMagpad() {
    const { centerZ } = magpadGeometry(deskId);
    const mark = magpadMarks(deskId).secretlab;
    const x = mm(mark.x + 48);
    const y = mm(height + casterRise(casters));
    const z = mm(centerZ + mark.z - 35);
    setIsolate(false);
    setShowJaws(false);
    change({ view: 'perspective', camera: {
      position: [x - 0.03, y + 0.33, z + 0.27],
      target: [x, y, z],
    } });
    resetCamera();
    previewRef.current?.scrollIntoView({ block: 'nearest' });
  }

  function changeEthernet(leg?: EthernetExtender['leg']) {
    const current = useStore.getState().active;
    const ethernet = leg ? { id: ethernetSpec.id, leg } : undefined;
    const hit = checkChange(current, { ...current, ethernet });
    reportContact(hit);
    if (!hit) change({ ethernet });
  }

  function changePcMount(pcMount?: PcMount) {
    const current = useStore.getState().active;
    const height = pcMount
      ? Math.max(current.height, Math.ceil(pcMountGeometry(current.deskId, pcMount).minimumHeight - casterRise(current.casters)))
      : current.height;
    const hit = checkChange(current, { ...current, height, pcMount });
    reportContact(hit);
    if (hit) return false;
    change({ height, pcMount });
    if (height !== current.height) setMovementStatus('Raised the desk to give the PC mount floor clearance.');
    return true;
  }

  function changeHanger(hanger?: Hanger) {
    const current = useStore.getState().active;
    if (!hanger) {
      change({ hanger: undefined });
      reportContact();
      return;
    }
    const checked = guardHanger(current, hanger);
    reportContact(checked.hit);
    if (!checked.hit) {
      change({ hanger: checked.hanger });
      setIsolate(false);
    }
  }

  function changeCasters(casters?: Casters) {
    const current = useStore.getState().active;
    const height = !casters && current.pcMount
      ? Math.max(current.height, Math.ceil(pcMountGeometry(current.deskId, current.pcMount).minimumHeight))
      : current.height;
    const hit = checkChange(current, { ...current, casters, height });
    reportContact(hit);
    if (hit) return;
    change({ casters, height });
    if (height !== current.height) setMovementStatus('Raised the desk to keep the PC mount clear of the floor.');
    if (casters) setIsolate(false);
  }

  function showIsolation() {
    setIsolate(!isolate);
    setMonitorDragMode('position');
    resetCamera();
  }

  function loadSetup(setup: Setup) {
    load(setup);
    setSetupLoad((count) => count + 1);
    setMovementStatus('');
    setIsolate(false);
    setHideDisplays(false);
    setMonitorDragMode('position');
    setShowJaws(false);
    setSelectedScreen(0);
    resetCamera();
  }

  function choosePreset(preset: Preset | 'laptop') {
    const current = useStore.getState().active;
    const layout = preset === 'laptop' ? makeLaptopLayout() : makeLayout(preset, undefined, current.monitors.dualMount);
    const mountOnRiser = current.riser && supportsRiserMount(layout) && (
      current.monitors.mountSurface === 'riser' || checkChange(current, { ...current, monitors: layout })
    );
    if (!changeMonitors(mountOnRiser ? changeMountSurface(layout, 'riser') : layout)) return;
    const reframe = !active.camera || (preset === 'empty' && active.view === 'mount');
    if (reframe) change({ view: 'perspective', camera: undefined });
    setIsolate(false);
    setHideDisplays(false);
    setMonitorDragMode('position');
    setShowJaws(false);
    setSelectedScreen(0);
    if (reframe) resetCamera();
  }

  function inspectMounts() {
    monitorDialog.current?.close();
    setIsolate(false);
    setHideDisplays(true);
    setMonitorDragMode('position');
    setShowJaws(true);
    showView('mount');
    previewRef.current?.scrollIntoView({ block: 'nearest' });
  }

  const saveCamera = useCallback((camera: CameraPose) => {
    if (!isolate) change({ camera });
  }, [change, isolate]);
  const saveAdjustment = useCallback((before: Adjustment, update: Adjustment, index: number, snap?: SnapGuide) => {
    const current = useStore.getState().active;
    if (current.monitors !== before.monitors || current.cover !== before.cover || current.height !== before.height ||
        current.riser !== before.riser || current.hanger !== before.hanger || current.deviceOffset !== before.deviceOffset ||
        current.boomX !== before.boomX || current.boomPose !== before.boomPose || current.speakerAim !== before.speakerAim ||
        current.speakerPositions !== before.speakerPositions ||
        current.ergoArchHeight !== before.ergoArchHeight) return;
    change(update);
    if (index >= 0) setSelectedScreen(index);
    if (snap) setSnapStatus(snap.label);
  }, [change]);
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
          <a className="header-link" href="#saved-setups" onClick={() => {
            if (libraryPanel.current) libraryPanel.current.open = true;
          }}>Saved setups</a>
        </div>
      </header>
      <main>
        <h1 className="page-heading">Configure your desk</h1>
        <div className="workspace">
          <section className="controls" aria-label="Desk configuration">
            <nav className="configuration-cards" aria-label="Configuration categories">
              {configurationIds.map((id) => <button type="button" key={id} id={'configuration-card-' + id}
                className="configuration-card" aria-expanded={configurationSection === id} aria-controls={'configuration-' + id}
                onClick={() => setConfigurationSection(id)}>
                <span className={'configuration-icon configuration-icon-' + id} aria-hidden="true" />
                <span className="configuration-card-label">{configurationSections[id]}</span>
                <span className="configuration-card-summary">{configurationSummaries[id]}</span>
              </button>)}
            </nav>
            <div className="control-group configuration-panel" {...sectionProps('desk')}>
              <label className="monitor-field"><span>Desk size</span>
                <select value={deskId} onChange={(event) => changeSize(event.target.value as DeskId)}>
                  {deskIds.map((id) => {
                    const option = getDesk(id);
                    return <option key={id} value={id}>{option.name} · {mmText(option.width)} × {option.depth} mm</option>;
                  })}
                </select>
              </label>
              {desk.finishes.length > 1 && <fieldset className="finish-section">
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
              </fieldset>}
            </div>
            <div className="control-group configuration-panel" {...sectionProps('monitors')}>
              <label className="monitor-field"><span>Monitor layout</span>
                <select value={laptopOnly ? 'laptop' : monitors.preset} onChange={(event) => choosePreset(event.target.value as Preset | 'laptop')}>
                  {presetIds.map((preset) => <option key={preset} value={preset}>{presets[preset]}</option>)}
                  <option value="laptop">Laptop only</option>
                </select>
              </label>
              {!!monitors.screens.length && <button type="button" className="button settings-button"
                onClick={() => monitorDialog.current?.showModal()} aria-haspopup="dialog">
                Monitor settings
              </button>}
              {screenIndices.length > 1 && <details className="monitor-alignment">
                <summary>Align monitors</summary>
                <div className="monitor-fields">
                  <label className="monitor-field"><span>Move</span>
                    <select value={movingScreen} onChange={(event) => setAlignmentMoving(Number(event.target.value))}>
                      {movingOptions.map((index) => <option key={index} value={index}>Screen {index + 1}</option>)}
                    </select>
                  </label>
                  <label className="monitor-field"><span>Match</span>
                    <select value={referenceScreen} onChange={(event) => setAlignmentReference(Number(event.target.value))}>
                      {screenIndices.map((index) => <option key={index} value={index}>Screen {index + 1}</option>)}
                    </select>
                  </label>
                </div>
                <div className="monitor-fields">
                  {(Object.keys(alignmentOptions) as Alignment[]).map((id) => <button key={id} type="button"
                    className="button button-small" onClick={() => {
                      if (!lidAtRest()) return;
                      const result = alignMonitors(useStore.getState().active, movingScreen, referenceScreen, id);
                      if (!result) {
                        setMovementStatus('The arm cannot reach that alignment at this spacing and depth.');
                      } else if (result.hit) {
                        setMovementStatus('Alignment blocked by contact between ' + result.hit.first + ' and ' + result.hit.second + '.');
                      } else {
                        change({ monitors: result.monitors });
                        setSelectedScreen(movingScreen);
                        const depth = result.depthChange;
                        setMovementStatus('Screen ' + (movingScreen + 1) + ' aligned to screen ' + (referenceScreen + 1) + '.' +
                          (depth ? ' Adjusted depth by ' + Math.abs(depth) + ' mm for clearance.' : ''));
                      }
                    }}>{alignmentOptions[id].label}</button>)}
                </div>
              </details>}
            </div>
            <div className="control-group accessory-control configuration-panel" {...sectionProps('peripherals')}>
              <label className="monitor-field stacked-field"><span>Keyboard</span>
                <select value={active.keyboard ?? ''} onChange={(event) =>
                  change({ keyboard: keyboardIds.find((id) => id === event.target.value) })}>
                  <option value="">No keyboard</option>
                  {keyboardIds.map((id) => <option key={id} value={id}>{keyboards[id].name}</option>)}
                </select>
              </label>
              <label><input type="checkbox" checked={!!active.mouse} onChange={(event) =>
                change({ mouse: event.target.checked ? true : undefined })} /> {mouseSpec.name}</label>
            </div>
            <div className="control-group accessory-control configuration-panel" {...sectionProps('accessories')}>
              <div className="accessory-picker" aria-label="Choose an accessory">
                {accessories.map(({ id, label, installed, available }) => <button type="button" key={id}
                  className="accessory-card" aria-expanded={selectedAccessory === id} aria-controls={'accessory-panel-' + id}
                  onClick={() => setSelectedAccessory(selectedAccessory === id ? undefined : id)}>
                  <span className={'accessory-symbol accessory-symbol-' + id} aria-hidden="true" />
                  <span className="accessory-card-name">{label}</span>
                  {(installed || !available) && <span className="accessory-card-state" data-installed={installed}>
                    {installed ? 'Added' : 'Unavailable'}
                  </span>}
                </button>)}
              </div>
              <div {...accessoryPanel('riser')}>
                <label><input type="checkbox" checked={!!riser} onChange={toggleRiser} /> {riserSpec.name}</label>
                {riser && <div className="accessory-detail-options">
                  <label className="monitor-field"><span>Riser finish</span>
                    <AccessoryFinish value={riser.finish} onChange={(finish) => change({ riser: { ...riser, finish } })} />
                  </label>
                  <div className="section-line position-readout"><span>Riser position</span>
                    <output>{riserX ? mmText(Math.abs(riserX)) + ' mm ' + (riserX < 0 ? 'left' : 'right') : 'Centered'}</output>
                  </div>
                </div>}
              </div>
              <div {...accessoryPanel('ethernet')}>
                <label><input type="checkbox" checked={!!ethernet}
                  onChange={(event) => changeEthernet(event.target.checked ? 'right' : undefined)} /> {ethernetSpec.name}</label>
                {ethernet && <div className="accessory-detail-options">
                  <label className="monitor-field"><span>Mounting leg</span>
                    <select value={ethernet.leg} onChange={(event) => changeEthernet(event.target.value === 'left' ? 'left' : 'right')}>
                      <option value="right">Right leg</option>
                      <option value="left">Left leg</option>
                    </select>
                  </label>
                  <button type="button" className="button button-small"
                    onClick={() => { setIsolate(false); showView('rear'); }}>Show rear view</button>
                </div>}
              </div>
              <div {...accessoryPanel('pc')}>
                <label><input type="checkbox" checked={!!pcMount}
                  onChange={(event) => changePcMount(event.target.checked ? defaultPcMount : undefined)} /> {pcMountSpec.name}</label>
                {pcMount && <div className="accessory-detail-options">
                  <label className="monitor-field"><span>PC mounting leg</span>
                    <select value={pcMount.leg} onChange={(event) => changePcMount({
                      ...pcMount, leg: event.target.value === 'left' ? 'left' : 'right',
                    })}>
                      <option value="right">Right leg</option>
                      <option value="left">Left leg</option>
                    </select>
                  </label>
                  {([
                    ['width', 'Case width (mm)', pcMountSpec.width],
                    ['height', 'Case height (mm)', pcMountSpec.height],
                    ['depth', 'Case depth (mm)', casePreviewDepth],
                  ] as const).map(([dimension, label, { min, max }]) =>
                    <label key={dimension} className="monitor-field"><span>{label}</span>
                      <input key={pcMount[dimension]} type="number" min={min} max={max} step="any" required
                        defaultValue={pcMount[dimension]} onKeyDown={(event) => {
                          if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); }
                        }}
                        onBlur={(event) => {
                          const input = event.currentTarget;
                          if (!input.validity.valid || !changePcMount({ ...pcMount, [dimension]: input.valueAsNumber })) {
                            input.value = String(pcMount[dimension]);
                          }
                        }} />
                    </label>)}
                  <button type="button" className="button button-small"
                    onClick={() => { setIsolate(false); showView('front'); }}>Show front view</button>
                </div>}
              </div>
              <div {...accessoryPanel('hanger')}>
                <label><input type="checkbox" checked={!!hanger}
                  onChange={(event) => changeHanger(event.target.checked ? defaultHanger : undefined)} /> {hangerSpec.name}</label>
                {hanger && <div className="accessory-detail-options">
                  <label><input type="checkbox" checked={!hanger.headsetHidden}
                    onChange={(event) => changeHanger({ ...hanger, headsetHidden: !event.target.checked })} />
                    Show {hangerHeadset.name}</label>
                  {!hanger.headsetHidden && <label className="monitor-field"><span>Headset finish</span>
                    <AccessoryFinish value={hanger.headsetFinish} onChange={(headsetFinish) => changeHanger({ ...hanger, headsetFinish })} />
                  </label>}
                  <label className="monitor-field"><span>Mounting edge</span>
                    <select value={hanger.edge} onChange={(event) => {
                      const edge = hangerEdges.find((option) => option === event.target.value);
                      if (edge && edge !== hanger.edge) changeHanger({ ...hanger, edge, offset: edge === 'front' ? defaultHanger.offset : 0.55 });
                    }}>
                      <option value="front">Front edge</option>
                      <option value="left">Left side</option>
                      <option value="right">Right side</option>
                    </select>
                  </label>
                </div>}
              </div>
              <div {...accessoryPanel('mat')}>
                <label><input type="checkbox" checked={!!magpad} onChange={(event) => {
                  change({ magpad: event.target.checked ? {} : undefined });
                  if (event.target.checked) setIsolate(false);
                }} /> {magpadSpec.name}</label>
                {magpad && <div className="accessory-detail-options">
                  <label className="monitor-field"><span>Mat design</span>
                    <select value={magpad.design ?? 'auto'} onChange={(event) => {
                      const design = availableMagpadDesigns(deskId).find((option) => option === event.target.value);
                      change({ magpad: design ? { design } : {} });
                    }}>
                      <option value="auto">Match desk ({magpadDesigns[magpadDesign(deskId, active.finish, {})].name})</option>
                      {availableMagpadDesigns(deskId).map((design) =>
                        <option key={design} value={design}>{magpadDesigns[design].name}</option>)}
                    </select>
                  </label>
                  <div className="section-line">
                    <button type="button" className="button button-small" onClick={inspectMagpad}>Inspect surface</button>
                    {selectedMat && <a className="text-link" href={selectedMat.swatch} target="_blank" rel="noreferrer">
                      {'artwork' in selectedMat ? 'Official product photo' : 'Official swatch'}
                    </a>}
                  </div>
                </div>}
              </div>
              <div {...accessoryPanel('boom')}>
                <label><input type="checkbox" checked={!!active.boomArm}
                  onChange={(event) => mountBoom(event.target.checked ? 'left' : undefined)} /> {boomSpec.name}</label>
                {active.boomArm && <><label className="monitor-field"><span>Mounting edge</span>
                  <select value={active.boomArm} onChange={(event) => mountBoom(event.target.value as BoomSide)}>
                    <option value="left">Left side</option>
                    <option value="right">Right side</option>
                    <option value="rear" disabled={!rearBoomFits}>Rear edge</option>
                  </select>
                </label>
                  <small className="secondary">Drag the microphone to reposition the arm.{active.boomArm === 'rear' && ' Drag the clamp to move it along the rear edge.'}</small>
                  {!rearBoomFits && <small className="secondary">The current layout leaves no clear rear mounting space.</small>}
                </>}
              </div>
              <div {...accessoryPanel('speakers')}>
                <label><input type="checkbox" checked={!!active.speakerStands} disabled={!speakerFits && !active.speakerStands}
                  onChange={(event) => toggleSpeakers(event.target.checked)} /> {speakerSpec.name} pair</label>
                {active.speakerStands && speakerFits && <small className="secondary">Shown with {desktopSpeakerSpec.name} speakers. Drag either speaker to swivel or tilt it. Drag the stand below it to slide the clamp along the rear edge.</small>}
                {!speakerFits && <small className="secondary">The current setup leaves too little clear rear-edge mounting space for both stands.</small>}
              </div>
              <div {...accessoryPanel('casters')}>
                <label><input type="checkbox" checked={!!casters}
                  onChange={(event) => changeCasters(event.target.checked ? { locked: true } : undefined)} /> {casterSpec.name}</label>
                {casters && <div className="accessory-detail-options">
                  <label><input type="checkbox" checked={casters.locked}
                    onChange={(event) => changeCasters({ locked: event.target.checked })} /> Lock all four brakes</label>
                </div>}
              </div>
              <div {...accessoryPanel('ergo')}>
                {!hasMonitor && <p className="secondary">Add a monitor to use the ErgoArch.</p>}
                {hasMonitor && <label><input type="checkbox" checked={!!active.ergoArch}
                  onChange={(event) => change({ ergoArch: event.target.checked ? true : undefined, ergoArchOff: undefined, ergoArchHeight: undefined })} /> {ergoArchSpec.name}</label>}
                {hasMonitor && active.ergoArch && <label className="accessory-settings">
                  <input type="checkbox" checked={!active.ergoArchOff}
                    onChange={(event) => change({ ergoArchOff: event.target.checked ? undefined : true })} /> Task light on
                </label>}
                {hasMonitor && active.ergoArch && <small className="secondary">Drag the light bar or its arm up or down to adjust the height.</small>}
              </div>
              <div {...accessoryPanel('rgb')}>
                <label><input type="checkbox" checked={!!rgbStrip && !!active.magrgb} disabled={!rgbStrip}
                  onChange={(event) => change({ magrgb: event.target.checked ? 'purple' : undefined })} /> {magrgbSpec.name}</label>
                {!rgbStrip && <small className="secondary">{deskId === 'magnus-pro-compact' ?
                  'MAGRGB is incompatible with Compact.' : 'MAGRGB fit is unverified for XXL.'}</small>}
                {rgbStrip && active.magrgb && <label className="monitor-field accessory-settings"><span>MAGRGB lighting</span>
                  <select value={active.magrgb} onChange={(event) => change({ magrgb: event.target.value as MagrgbColor })}>
                    {Object.entries(magrgbColors).map(([value, mode]) => <option key={value} value={value}>{mode.label}</option>)}
                  </select>
                </label>}
              </div>
            </div>
            <div className="control-group accessory-control configuration-panel" {...sectionProps('cables')}>
              <label><input type="checkbox" checked={!!active.powerStrip} onChange={(event) => {
                const checked = event.target.checked;
                change({ powerStrip: checked ? true : undefined });
              }} /> {powerStripSpec.name}</label>
              {hasMonitor && <label><input type="checkbox" checked={!!active.cableKit}
                onChange={(event) => change({ cableKit: event.target.checked ? 'auto' : undefined })} /> {cableKitSpec.name}</label>}
              {hasMonitor && active.cableKit && <label className="monitor-field stacked-field">
                <span>Cable hardware finish</span>
                <AccessoryFinish value={active.cableKit === 'auto' ? undefined : active.cableKit}
                  onChange={(finish) => change({ cableKit: finish ?? 'auto' })} />
              </label>}
              {(active.powerStrip || hasMonitor || active.speakerStands || active.boomArm) && <button type="button" className="button button-small"
                onClick={() => { setIsolate(false); showView('tray'); }}>Inspect tray</button>}
            </div>
          </section>
          <section className="viewer" aria-label="Desk preview" ref={previewRef}>
            <div className="viewer-header">
              <h2>3D preview</h2>
              <div className="viewer-toolbar">
                <label className="monitor-field camera-field"><span>View</span>
                  <select value={visibleView} onChange={(event) => { setIsolate(false); showView(event.target.value as View); }}>
                    {(Object.keys(viewLabels) as View[]).filter((view) =>
                      view !== 'mount' || visibleView === 'mount' || monitors.screens.length > 0 || riser).map((view) =>
                      <option key={view} value={view}>{viewLabels[view]}</option>)}
                  </select>
                </label>
                <button type="button" className="button button-small" aria-label="Reset camera"
                  onClick={() => { if (!isolate) change({ camera: undefined }); resetCamera(); }}>Reset</button>
                {!isolate && !hideDisplays && screenIndices.length > 1 && (monitorDragMode === 'position' || monitorDragMode === 'slide') &&
                  <button type="button" className="button button-small snap-toggle" aria-label="Auto-snap monitors" aria-pressed={dragSnap}
                    onClick={() => { setDragSnap((enabled) => !enabled); setSnapStatus(''); }}>Auto-snap {dragSnap ? 'on' : 'off'}</button>}
                {!isolate && !!monitors.screens.length && monitorDragMode !== 'fine' &&
                  <button type="button" className="button button-small" aria-pressed={monitorDragMode === 'slide'}
                    onClick={() => setMonitorDragMode((mode) => mode === 'slide' ? 'position' : 'slide')}>Slide mount</button>}
                {!isolate && !hideDisplays && !!monitors.screens.length && monitorDragMode !== 'fine' &&
                  <button type="button" className="button button-small" aria-pressed={monitorDragMode === 'aim'}
                    onClick={() => setMonitorDragMode((mode) => mode === 'aim' ? 'position' : 'aim')}>Aim displays</button>}
                {monitorDragMode === 'fine' && <button type="button" className="button button-small button-primary"
                  onClick={() => setMonitorDragMode('position')}>Done adjusting</button>}
              </div>
            </div>
            <div className="scene">
              <ViewportBoundary>
                <Suspense fallback={<div className="scene-message">Loading 3D preview…</div>}>
                  <DeskScene setup={sceneSetup} isolate={isolate} hideDisplays={hideDisplays} monitorDragMode={monitorDragMode} dragSnap={dragSnap}
                    showJaws={visibleView === 'mount' && showJaws}
                    cameraReset={cameraReset} onCameraChange={saveCamera} onAdjustment={saveAdjustment}
                    renderedLidAngle={renderedLidAngle} setupLoad={setupLoad}
                    onContact={reportContact} onLidMoving={reportLidMoving} />
                </Suspense>
              </ViewportBoundary>
              {(visibleView === 'tray' || visibleView === 'mount' || hideDisplays) && <div className="scene-tools">
                {visibleView === 'tray' && <button type="button" className="button" aria-pressed={isolate}
                  onClick={showIsolation}>{isolate ? 'Show full desk' : 'Isolate tray'}</button>}
                {visibleView === 'mount' && <button type="button" className="button" aria-pressed={showJaws}
                  onClick={() => setShowJaws((value) => !value)}>{showJaws ? 'Exit cutaway' : 'Show clamp jaws'}</button>}
                {hideDisplays && !isolate && <button type="button" className="button" onClick={() => setHideDisplays(false)}>Show displays</button>}
              </div>}
            </div>
            <div className="viewer-footer">
              <div className="viewer-readouts">
                <span className="viewer-readout">Desk height <output>{mmText(height + casterRise(casters))} mm</output></span>
                <span className="viewer-readout">Tray lid <output>{cover === 0 ? 'Closed' : cover === 100 ? 'Open' : cover + '%'}</output></span>
                {!isolate && !!monitors.screens.length && monitorDragMode === 'position' && !hideDisplays && <span className="viewer-hint">{screenIndices.length > 1 && dragSnap ? 'Drag a screen near alignment to snap to another.' :
                  <>Drag a {hasLaptop ? 'device' : 'screen'} to position it or a clamp to slide it.</>}</span>}
                {monitorDragMode === 'slide' && <span className="viewer-hint">Drag an arm or clamp to slide the mount.{!hideDisplays && ' Drag a screen to position it.'}</span>}
                {monitorDragMode === 'aim' && !hideDisplays &&
                  <span className="viewer-hint">Drag sideways to swivel the display.</span>}
                {monitorDragMode === 'fine' && <span className="viewer-hint">Fine adjustments</span>}
              </div>
              <details className="drag-help">
                <summary>Drag controls</summary>
                <ul>
                  {!isolate && <li>Drag the desktop up or down.</li>}
                  <li>Drag the tray lid to open or close it.</li>
                  {riser && !isolate && <li>Drag the riser along the rear edge.</li>}
                  {hanger && !isolate && <li>Drag the headphone hanger along an edge or around a front corner to switch rails.</li>}
                  {!isolate && (active.keyboard || active.mouse) && <li>Drag the keyboard or mouse to move them together across the desktop.</li>}
                  {!isolate && !!monitors.screens.length && (monitorDragMode === 'fine'
                    ? <li>Drag a clamp to slide it, an arm link to adjust its joint, or a screen to aim it. Drag a green corner to rotate the screen.</li>
                    : <li>Drag a clamp along the rear edge to move its whole mount. Use Slide mount to grab the arm.</li>)}
                  {!isolate && !!monitors.screens.length && !hideDisplays &&
                    <li>Hold Ctrl or Command while dragging a screen sideways to swivel it. On touch, select Aim displays first.</li>}
                  <li>Drag the background to orbit. Scroll or pinch to zoom. Right-drag or use two fingers to pan.</li>
                </ul>
              </details>
              <div className="viewer-status" role="status">{status ? <p className="movement-status">{status}</p> :
                snapStatus && dragSnap && screenIndices.length > 1 && !isolate && !hideDisplays && <p className="snap-status">{snapStatus}</p>}</div>
            </div>
          </section>
        </div>
        <dialog ref={monitorDialog} className="dialog monitor-dialog" aria-labelledby="monitor-heading">
          <div className="section-line dialog-heading">
            <h2 id="monitor-heading">Monitor settings</h2>
            <button type="button" className="button button-small" onClick={() => monitorDialog.current?.close()} autoFocus>Done</button>
          </div>
          {offersDualMount(monitors.preset) && <label className="monitor-field"><span>Monitor arms</span>
            <select value={monitors.dualMount ?? 'shared'} onChange={(event) =>
              changeMonitors(changeDualMount(monitors, event.target.value === 'separate' ? 'separate' : undefined))}>
              <option value="shared">Dual arm · shared clamp</option>
              <option value="separate">Two Single arms · separate clamps</option>
            </select>
          </label>}
          {monitors.screens.some((_, index) => {
            const { mount } = screenRig(monitors, index, deskId, riser);
            return mount === 'single' || mount === 'dual';
          }) && <label className="monitor-field"><span>Monitor arm finish</span>
            <AccessoryFinish value={active.armFinish} onChange={(armFinish) => change({ armFinish })} />
          </label>}
          <MonitorEditor key={monitors.preset} layout={monitors} deskId={deskId} riser={riser}
            selected={selectedScreen} onSelect={setSelectedScreen} changeLayout={changeMonitors} hideDisplays={hideDisplays} status={status || ''}
            onToggleDisplays={() => setHideDisplays((value) => !value)} onInspect={inspectMounts}
            onFineAdjustments={() => {
              monitorDialog.current?.close();
              if (isolate) showIsolation();
              setMonitorDragMode('fine');
              previewRef.current?.scrollIntoView({ block: 'nearest' });
            }} />
        </dialog>
        <details className="measurements disclosure">
          <summary>Dimensions & sources</summary>
          {(active.boomArm || active.speakerStands) && <details>
            <summary>Boom arm and speaker stand specifications</summary>
            {active.boomArm && <p className="secondary">Secretlab lists boom arm reach up to {boomSpec.horizontalReach} mm horizontally and {boomSpec.verticalReach} mm vertically.
              Secretlab specifies {boomSpec.minLoad}–{boomSpec.maxLoad} kg including the microphone mount. The preview estimates link lengths, joint travel, clamp details, and finish. <a href={boomSpec.manual} target="_blank" rel="noreferrer">Assembly guide</a> · <a href={boomSpec.faq} target="_blank" rel="noreferrer">Reach specifications</a></p>}
            {active.speakerStands && <p className="secondary">Each stand measures {speakerSpec.depth} × {speakerSpec.width} × {speakerSpec.height} mm overall.
              The {speakerSpec.platformDepth} × {speakerSpec.width} mm platform supports up to {speakerSpec.maxLoad} kg. Each platform swivels 360° and tilts ±{speakerSpec.maxTilt}°. The preview estimates clamp and joint details and surface finish. <a href={speakerSpec.manual} target="_blank" rel="noreferrer">Technical drawing</a></p>}
            {active.speakerStands && <p className="secondary">The {desktopSpeakerSpec.name} pair measures {desktopSpeakerSpec.width} × {desktopSpeakerSpec.height} × {desktopSpeakerSpec.cabinetDepth} mm on the left and {desktopSpeakerSpec.width} × {desktopSpeakerSpec.height} × {desktopSpeakerSpec.activeDepth} mm on the right (W × H × D). The stands’ included straps guide the speaker link and power lead into the tray. The preview assumes Bluetooth for the audio input. Driver recesses, finishes, and cable slack are estimated. <a href={desktopSpeakerSpec.source} target="_blank" rel="noreferrer">Edifier specifications and photos</a></p>}
          </details>}
          <div className="section-line">
            <a className="text-link" href={evidence.technical} target="_blank" rel="noreferrer">Manufacturer drawing</a>
          </div>
          <dl className="measure-grid">
            <div><dt>Desktop width × depth</dt><dd>{mmText(desk.width)} × {desk.depth} mm</dd></div>
            <div><dt>Desktop thickness</dt><dd>{desk.thickness} mm</dd></div>
            <div><dt>Nominal rear section depth</dt><dd>{desk.coverDepth} mm</dd></div>
            <div><dt>Width between feet</dt><dd>{mmText(desk.clearFootWidth)} mm</dd></div>
          </dl>
          <div className="evidence-note">
            <strong>Geometry awaiting measurement</strong>
            <p>The frame, feet, controls and folded tray cover follow the drawings and photos. Their exact contours, cable gap, hinge movement, outlet and XXL brace still need measurement. Collision checks use simplified shapes for the modeled parts. Physical clearance still depends on the actual hardware and monitor housing.</p>
          </div>
          {riser && <details>
            <summary>Desk riser dimensions and sources</summary>
            <dl className="measure-grid tray-metrics">
              <div><dt>Overall width × depth × height</dt><dd>{riserSpec.width} × {riserSpec.depth} × {riserSpec.overallHeight} mm</dd></div>
              <div><dt>Desktop to platform top</dt><dd>{riserSpec.platformTop} mm</dd></div>
              <div><dt>Clear width between columns</dt><dd>{riserSpec.insideColumns} mm</dd></div>
              <div><dt>Desktop to platform underside</dt><dd>{riserSpec.platformUnderside} mm</dd></div>
            </dl>
            <p className="secondary">Secretlab rates the riser for up to {riserSpec.loadLimit} kg. The clamp jaws, column depth and platform overhang are estimated from the drawings. The Single and Dual arm placement uses a conservative estimate of the illustrated mounting zone. <a href={riserSpec.manual} target="_blank" rel="noreferrer">Assembly guide</a> · <a href={riser.finish === 'white' ? riserSpec.storefront + '?sku=' + riserSpec.whiteSku : riserSpec.storefront} target="_blank" rel="noreferrer">Product specifications</a></p>
          </details>}
          {hasMonitor && <details>
            <summary>Monitor cable routing and sources</summary>
            <p className="secondary">The preview traces one {monitorCableSpec.diameter} mm power cable per monitor through its arm guides {active.powerStrip ? 'to an AC socket on the strip' : 'to a loose end in the tray'}. Generic connector locations, bends, and slack are estimated. <a href={monitorCableSpec.armGuide} target="_blank" rel="noreferrer">Arm routing guide</a> · <a href={monitorCableSpec.verticalGuide} target="_blank" rel="noreferrer">Vertical Stand guide</a> · <a href={monitorCableSpec.deskGuide} target="_blank" rel="noreferrer">Desk routing guide</a></p>
          </details>}
          {(active.keyboard || active.mouse) && <details>
            <summary>Keyboard and mouse dimensions</summary>
            {active.keyboard && <p className="secondary">{keyboards[active.keyboard].name}, {keyboards[active.keyboard].width} × {keyboards[active.keyboard].depth} mm.
              Keycap profiles and case details are estimated from product references. <a href={keyboards[active.keyboard].source} target="_blank" rel="noreferrer">Keychron specifications</a></p>}
            {active.mouse && <p className="secondary">{mouseSpec.name}, {mouseSpec.width} × {mouseSpec.depth} × {mouseSpec.height} mm.
              The shell contours and controls are estimated from product views. <a href={mouseSpec.source} target="_blank" rel="noreferrer">Logitech specifications</a></p>}
          </details>}
          {hasMonitor && active.cableKit && <details>
            <summary>Cable anchor and sheath dimensions</summary>
            <p className="secondary">The preview uses 25.7 × 25.7 × 11 mm anchors and a 265 × 58.7 × 16.8 mm leg sheath.
              The sheath shows a separate cable drop with free ends. Channel profiles and installed positions are estimated. <a href={cableKitSpec.anchors} target="_blank" rel="noreferrer">Cable anchors</a> · <a href={cableKitSpec.sheaths} target="_blank" rel="noreferrer">Cable sheaths</a></p>
          </details>}
          {rgbStrip && active.magrgb && <details>
            <summary>MAGRGB dimensions and source</summary>
            <p className="secondary">Installed strip {rgbStrip.length} × {magrgbSpec.height} × {magrgbSpec.depth} mm.
              The mounting offset is estimated. <a href={magrgbSpec.manual} target="_blank" rel="noreferrer">Installation guide</a></p>
          </details>}
          {hasMonitor && active.ergoArch && <details>
            <summary>ErgoArch dimensions and sources</summary>
            <dl>
              <div><dt>Published task light length × diameter</dt><dd>{ergoArchSpec.length} × {ergoArchSpec.diameter} mm</dd></div>
              <div><dt>Published magnetic base width × height</dt><dd>{ergoArchSpec.baseWidth} × {ergoArchSpec.baseHeight} mm</dd></div>
            </dl>
            <p className="secondary">The preview mounts one light to a monitor arm’s VESA plate. Joint geometry, the arm’s preview travel, and the task light’s beam are estimated. <a href={ergoArchSpec.manual} target="_blank" rel="noreferrer">Assembly guide</a></p>
          </details>}
          {active.powerStrip && <details>
            <summary>Power strip dimensions and sources</summary>
            <dl>
              <div><dt>Published ports</dt><dd>{powerStripSpec.acCount} AC, {powerStripSpec.usbACount} USB-A, {powerStripSpec.usbCCount} USB-C</dd></div>
              <div><dt>Estimated case length × depth × height</dt><dd>{powerStripSpec.length} × {powerStripSpec.depth} × {powerStripSpec.height} mm</dd></div>
            </dl>
            <p className="secondary">The strip rests on the tray floor and connects to the integrated socket at the top of the left leg. The case, outlet spacing, plug geometry, and cord slack are estimates for the US/Canada version. <a href={powerStripSpec.deskGuide} target="_blank" rel="noreferrer">Assembly guide</a> · <a href={powerStripSpec.ports} target="_blank" rel="noreferrer">Port specifications</a> · <a href={powerStripSpec.photo} target="_blank" rel="noreferrer">Official installation photo</a></p>
          </details>}
          {magpad && <details>
            <summary>MAGPAD dimensions and sources</summary>
            <dl>
              <div><dt>Published fixed desktop width × depth</dt><dd>{desk.width} × {desk.fixedDepth} mm</dd></div>
              <div><dt>Estimated installed mat width × depth</dt><dd>{magpadGeometry(deskId).width} × {magpadGeometry(deskId).depth} mm</dd></div>
            </dl>
            <p className="secondary">The mat follows the fixed desktop, leaving the hinged cover clear. Surface grain, stitching, logo placement, and sleeve dimensions are modeled from reference photos. <a href={magpadSpec.manual} target="_blank" rel="noreferrer">Installation guide</a> · <a href={magpadSpec.product} target="_blank" rel="noreferrer">MAGPAD designs</a> · <a href={magpadSpec.sizes} target="_blank" rel="noreferrer">Compact and XXL fit</a></p>
          </details>}
          {casters && <details>
            <summary>Caster dimensions and sources</summary>
            <dl>
              <div><dt>Published increase in desk height</dt><dd>{casterSpec.rise} mm</dd></div>
              <div><dt>Published load limit including the desktop</dt><dd>{casterSpec.loadLimit} kg</dd></div>
            </dl>
            <p className="secondary">Wheel diameter, stud size, and pedal geometry are estimated from the drawings. <a href={casterSpec.manual} target="_blank" rel="noreferrer">Assembly and usage guide</a></p>
          </details>}
          {hanger && <details>
            <summary>Headphone hanger dimensions and sources</summary>
            <dl>
              <div><dt>Published length × width × height</dt><dd>{hangerSpec.length} × {hangerSpec.width} × {hangerSpec.height} mm</dd></div>
              <div><dt>Published static load limit</dt><dd>{hangerSpec.maxLoad} kg</dd></div>
            </dl>
            <p className="secondary">The bracket bends, pad locations, and usable side-rail span are estimated. The front preview keeps the hanger clear of the height controls. The {hangerHeadset.name} headset is modeled from SteelSeries reference images, with estimated dimensions. <a href={hangerSpec.manual} target="_blank" rel="noreferrer">Installation guide</a> · <a href={hangerSpec.product} target="_blank" rel="noreferrer">Product specifications</a> · <a href={hangerHeadset.source} target="_blank" rel="noreferrer">Headset reference</a></p>
          </details>}
          {pcMount && <details>
            <summary>PC mount dimensions and sources</summary>
            <dl>
              <div><dt>Published nominal mount dimensions</dt><dd>{pcMountSpec.nominal.join(' × ')} mm</dd></div>
              <div><dt>Published case width</dt><dd>{pcMountSpec.width.min}–{pcMountSpec.width.max} mm</dd></div>
              <div><dt>Published case height</dt><dd>{pcMountSpec.height.min}–{pcMountSpec.height.max} mm</dd></div>
              <div><dt>Published load capacity</dt><dd>{pcMountSpec.maxMass} kg</dd></div>
            </dl>
            <p className="secondary">The bracket profile and installed offsets are estimated. Secretlab suggests a desk height preset of about 780 mm for floor clearance. Published width and height are only part of case compatibility. Check the support pad placement against your case. <a href={pcMountSpec.manual} target="_blank" rel="noreferrer">Assembly guide</a> · <a href={pcMountSpec.product} target="_blank" rel="noreferrer">Product specifications</a> · <a href={pcMountSpec.testedCases} target="_blank" rel="noreferrer">Tested cases</a></p>
          </details>}
          {ethernet && <details>
            <summary>Ethernet extender dimensions and sources</summary>
            <dl className="measure-grid tray-metrics">
              <div><dt>Published width × depth</dt><dd>{ethernetSpec.width} × {ethernetSpec.depth} mm</dd></div>
              <div><dt>Published extension range</dt><dd>{ethernetSpec.minLength}–{mmText(ethernetSpec.maxLength)} mm</dd></div>
              <div><dt>Preview installed length</dt><dd>{mmText(ethernetGeometry(deskId, height, ethernet.leg).length)} mm</dd></div>
            </dl>
            <p className="secondary">The mount offsets and internal rail profiles are estimated. Secretlab’s product page names Pro and Pro XL. The Compact and XXL previews use their modeled leg geometry. <a href={ethernetSpec.manual} target="_blank" rel="noreferrer">Installation guide</a> · <a href={ethernetSpec.product} target="_blank" rel="noreferrer">Product specifications</a></p>
          </details>}
          <details>
            <summary>Tray dimensions and sources</summary>
            <dl className="measure-grid tray-metrics">
              <div><dt>Reported outer tray</dt><dd>{mmText(desk.tray.length)} × {desk.tray.depth} mm</dd></div>
              <div><dt>Reported channel height</dt><dd>{desk.tray.channelHeight} mm</dd></div>
              <div><dt>Reported storage height</dt><dd>{desk.tray.storageHeight} mm</dd></div>
              <div><dt>Reported inner area</dt><dd>{desk.tray.reportedClearArea
                ? desk.tray.reportedClearArea.map(mmText).join(' × ') + ' mm'
                : 'Unverified'}</dd></div>
            </dl>
            <p className="secondary">The preview uses the outer dimensions and storage height reported by <a href={traySource} target="_blank" rel="noreferrer">Secretlab support</a>. See the <a href={evidence.assembly} target="_blank" rel="noreferrer">assembly drawings</a> for the tray shape. Physical clearance remains unverified.</p>
            <p className="secondary">Side rails and mounting blocks partly enclose the tray ends. Secretlab shows <a href={evidence.sideChannels} target="_blank" rel="noreferrer">cable channels on both sides</a>. The preview represents those openings with estimated geometry.</p>
            <p className="secondary">Compare the <a href={evidence.revisedAssembly} target="_blank" rel="noreferrer">side finishing caps</a> and the <a href={evidence.whiteCollection} target="_blank" rel="noreferrer">closed lid and cable slot in Secretlab’s photos</a>.</p>
          </details>
        </details>
        <details className="library disclosure" id="saved-setups" ref={libraryPanel}>
          <summary>Saved setups</summary>
          <SetupLibrary onLoad={loadSetup} />
        </details>
        <footer>Independent configurator for Secretlab MAGNUS Pro desks.</footer>
      </main>
    </>
  );
}

function AccessoryFinish({ value, onChange }: { value?: Finish; onChange: (value?: Finish) => void }) {
  return <select value={value ?? 'auto'} onChange={(event) => {
    const choice = event.target.value;
    onChange(choice === 'black' || choice === 'white' ? choice : undefined);
  }}>
    <option value="auto">Match desk</option>
    <option value="black">Black</option>
    <option value="white">Pure White</option>
  </select>;
}
