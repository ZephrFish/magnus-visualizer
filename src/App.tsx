import { MonitorToolbar } from './panels/MonitorToolbar';
import { fitMonitorResize } from './monitorResize';
import { addSpace, freeDeskArea, tabletop } from './tabletop';
import { ProductCard } from './panels/ProductCard';
import { peripheralPatch, PeripheralDetails, peripheralLabels } from './panels/PeripheralDetails';
import { adapter, webcams } from './webcams';
import { WebcamPicker } from './panels/WebcamPicker';
import { useNotice } from './useNotice';
import type { Group } from 'three';
import { SharePanel } from './sharing/SharePanel';
import { sharedSetup } from './sharing/links';
import { CablesPanel } from './panels/CablesPanel';
import { ShopPanel } from './shop/ShopPanel';
import { microphones, type MicModel } from './microphones';
import { PanelLeftClose, PanelLeftOpen, ShoppingCart, Box, Check, ChevronDown, ChevronLeft, Info, Keyboard, Laptop, Maximize, Redo2, RotateCcw, SlidersHorizontal, BatteryCharging, Cpu, Server, SquareDashed, Undo2, Upload, Usb, X, Save } from 'lucide-react';
import { sections, categories, togglePanel, sidebarAfterPanelChange, type Panel, type Section, type Target, type AccessoryId } from './studio';
import { travel, useStore, useHistory } from './store';
import type { SnapGuide } from './monitorSnap';
import { Component, useEffect, lazy, Suspense, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { deskIds, evidence, finishes, getDesk, type DeskId, type Finish } from './catalog';
import { defaultSetup, type CameraPose, type Setup, type View } from './setup';
import SetupLibrary from './sharing/SetupLibrary';
import MonitorLayouts, { type LayoutChoice } from './MonitorLayouts';
import MonitorEditor from './MonitorEditor';
import { changeMountSurface, makeLaptopLayout, makeLayout, screenRig, supportsRiserMount,
  presets, unsupportedOnRiser, type MonitorLayout } from './monitors';
import { toggleBoomTuck, checkChange, contactMessage, contacts, guardCover, guardHanger, guardMonitors, spaceSeparateArms, spaceSharedArm, type Contact } from './contact';
import type { Adjustment, MonitorDragMode } from './useSceneDrag';
import { coverRotation, mm } from './geometry';
import { monitorCableSpec } from './monitorCables';
import { hasCables, powerStripSpec, rgbOutlet } from './powerStrip';
import { acceptsErgoArch, ergoArchScreenIndices, ergoArchSpec } from './ergoArch';
import { magrgbColors, magrgbGeometry, magrgbSpec, type MagrgbColor } from './magrgb';
import { cableKitSpec } from './cableKit';
import { isAppleKeyboard, keyboards, mice, mouseOf } from './desktopDevices';
import { boomRearSlots, boomSpec, defaultBoomPose, speakers, type SpeakerModel, speakerMounts, speakerSpec, type BoomSide } from './audioAccessories';
import { riserPlacement, riserSpec } from './riser';
import { fitLayoutWithRiser, fitOnInstalledRiser, fitRiser } from './riserFit';
import { ethernetGeometry, ethernetSpec, type EthernetExtender } from './ethernet';

import { pcCases, isCaseModel, casePreviewDepth, defaultPcMount, pcMountGeometry, pcMountSpec, type PcMount } from './pcMount';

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

const peripheralIcons = { keyboardMouse: Keyboard, laptop: Laptop, hub: Usb, audioInterface: SlidersHorizontal, charger: BatteryCharging, deskPc: Cpu, mac: Server, spaces: SquareDashed } as const;

const mmText = (value: number) => new Intl.NumberFormat('en-US').format(value);


export default function App() {
  const active = useStore((state) => state.active);
  const mic = microphones[active.micModel ?? 'mv7'];
  const desktopSpeakerSpec = speakers[active.speakerModel ?? 'mr3'];
  const change = useStore((state) => state.change);
  const selectDesk = useStore((state) => state.selectDesk);
  const load = useStore((state) => state.load);
  const [isolate, setIsolate] = useState(false);
  const [hideDisplays, setHideDisplays] = useState(false);
  const [monitorDragMode, setMonitorDragMode] = useState<MonitorDragMode>('position');
  const [showJaws, setShowJaws] = useState(false);
  const [browsingLayouts, setBrowsingLayouts] = useState(false);
  const [selectedScreen, setSelectedScreen] = useState(0);
  const [snapStatus, setSnapStatus] = useNotice(2000);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [monitorMenuOpen, setMonitorMenuOpen] = useState(false);
  const [panel, setPanel] = useState<Panel | undefined>('desk');
  const [saveRequest, setSaveRequest] = useState(0);
  const [picked, setPicked] = useState<Target>();
  const {past,future} = useHistory();
  const selectedAccessory = panel && panel in categories ? panel as AccessoryId : undefined;
  const category = selectedAccessory ? categories[selectedAccessory] : panel;
  const modelRef = useRef<Group>(null);
  const temporary = useStore(state => !!state.retained);
  const [incoming,setIncoming] = useState(()=>sharedSetup(location.hash));
  function open(next?: typeof panel) {
    if (next === 'share') {
      setHideDisplays(false);
      setShowJaws(false);
      setIsolate(false);
    }
    setBrowsingLayouts(false);
    setSidebarCollapsed(sidebarAfterPanelChange(next, menuHidden));
    setMonitorMenuOpen(false);
    setPanel(next);
    setSaveRequest(0);
    setPicked(undefined);
    setSnapStatus('');
    setMovementStatus('');
    if(next!=='monitors') setMonitorDragMode('position');
  }
  function undo(redo=false) {
    travel(redo?'future':'past');
    setMovementStatus('');
    setSnapStatus('');
    setPicked(undefined);
    setSelectedScreen(0);
    setSetupLoad(n=>n+1);
  }
  useEffect(()=>{
    function key(e: KeyboardEvent) {
      if(incoming || document.querySelector('dialog[open]')) return;
      if(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if((e.metaKey || e.ctrlKey) && e.key.toLowerCase()==='z'){
        e.preventDefault();
        undo(e.shiftKey);
      }
    }
    const receiveLink = () => setIncoming(sharedSetup(location.hash));
    window.addEventListener('hashchange', receiveLink);
    window.addEventListener('keydown',key);
    return () => {
      window.removeEventListener('keydown',key);
      window.removeEventListener('hashchange', receiveLink);
    };
  },[incoming]);
  const previewRef = useRef<HTMLElement>(null);
  const [cameraReset, setCameraReset] = useState(0);
  const [setupLoad, setSetupLoad] = useState(0);
  const renderedLidAngle = useRef<number | null>(null);
  const [movementStatus, setMovementStatus] = useNotice();
  const desk = getDesk(active.deskId);
  const { magpad } = active;
  const selectedMat = magpad && magpadDesigns[magpadDesign(active.deskId, active.finish, magpad)];
  const { deskId, height, cover, monitors, riser, ethernet, pcMount, hanger, casters } = active;
  const automaticStrip = hasCables(active);
  const lightCompatible = monitors.screens.some(acceptsErgoArch);
  const cameraSpec = lightCompatible && active.ergoArch && active.webcam && webcams[active.webcam];
  const hasMonitor = monitors.screens.some((screen) => !screen.laptop);
  const screenIndices = monitors.screens.flatMap((screen, index) => screen.laptop ? [] : [index]);
  const rgbStrip = magrgbGeometry(deskId);
  const hasLaptop = monitors.screens.some((screen) => screen.laptop);
  const laptopOnly = monitors.preset === 'single' && hasLaptop;
  const speakerFits = useMemo(() => speakerMounts({ deskId, monitors, riser, speakerPositions: active.speakerPositions }).length === 2,
    [deskId, monitors, riser, active.speakerPositions]);
  const rearBoomFits = useMemo(() => boomRearSlots({ deskId, monitors, riser, speakerStands: active.speakerStands, speakerPositions: active.speakerPositions }).length > 0,
    [deskId, monitors, riser, active.speakerStands, active.speakerPositions]);
  const accessories: { id: AccessoryId; label: string; installed: boolean; available: boolean; icon?: typeof Keyboard }[] = [
    { id: 'keyboardMouse', label: peripheralLabels.keyboardMouse, installed: !!active.keyboard, available: true, icon: peripheralIcons.keyboardMouse },
    { id: 'laptop', label: peripheralLabels.laptop, installed: !!active.laptop, available: true, icon: peripheralIcons.laptop },
    { id: 'hub', label: peripheralLabels.hub, installed: !!active.hub, available: true, icon: peripheralIcons.hub },
    { id: 'audioInterface', label: peripheralLabels.audioInterface, installed: !!active.audioInterface, available: true, icon: peripheralIcons.audioInterface },
    { id: 'charger', label: peripheralLabels.charger, installed: !!active.charger, available: true, icon: peripheralIcons.charger },
    { id: 'deskPc', label: peripheralLabels.deskPc, installed: !!active.pc, available: true, icon: peripheralIcons.deskPc },
    { id: 'mac', label: peripheralLabels.mac, installed: !!active.mac, available: true, icon: peripheralIcons.mac },
    { id: 'spaces', label: peripheralLabels.spaces, installed: !!active.spaces, available: true, icon: peripheralIcons.spaces },
    { id: 'riser', label: 'Desk riser', installed: !!riser, available: true },
    { id: 'mat', label: 'MAGPAD', installed: !!magpad, available: true },
    { id: 'pc', label: 'PC mount', installed: !!pcMount, available: true },
    { id: 'hanger', label: 'Headphone hanger', installed: !!hanger, available: true },
    { id: 'ergo', label: 'ErgoArch', installed: lightCompatible && !!active.ergoArch, available: lightCompatible },
    { id: 'rgb', label: 'MAGRGB', installed: !!rgbStrip && !!active.magrgb, available: !!rgbStrip },
    { id: 'boom', label: 'Boom arm', installed: !!active.boomArm, available: true },
    { id: 'speakers', label: 'Speaker stands', installed: !!active.speakerStands && speakerFits, available: speakerFits },
    { id: 'ethernet', label: 'Ethernet extender', installed: !!ethernet, available: true },
    { id: 'casters', label: 'Casters', installed: !!casters, available: true },
  ];

  const detail = accessories.find(item => item.id === selectedAccessory);
  // Undo and blocked additions can leave no settings to show. Keep unavailable
  // items open so their compatibility explanation is still accessible.
  useEffect(() => {
    if (detail?.available && !detail.installed) setPanel(categories[detail.id]);
  }, [detail?.id, detail?.installed, detail?.available]);

  const panelTitle = detail ? detail.label :
    panel==='cables' ? 'Cable management' : panel && panel in sections ? sections[panel as Section][0] :
    panel==='shop'?'Shop this setup':panel==='library'?'My setups':panel==='info'?'Dimensions & sources':panel==='share'?'Share setup':panel==='view'?'View':'Cables & power';
  const accessoryPanel = (id: AccessoryId) => ({hidden:selectedAccessory!==id,className:'accessory-detail'});
  const sectionProps = (id: Target | "view") => ({hidden:panel!==id});
  const setInstalled: Record<AccessoryId, (enabled: boolean) => void> = {
    riser: enabled => { if (enabled !== !!riser) toggleRiser(); },
    mat: enabled => {
      change({ magpad: enabled ? {} : undefined });
      if (enabled) setIsolate(false);
    },
    pc: enabled => changePcMount(enabled ? defaultPcMount : undefined),
    hanger: enabled => changeHanger(enabled ? defaultHanger : undefined),
    casters: enabled => changeCasters(enabled ? { locked: true } : undefined),
    ethernet: enabled => changeEthernet(enabled ? 'right' : undefined),
    boom: enabled => mountBoom(enabled ? 'left' : undefined),
    speakers: toggleSpeakers,
    ergo: enabled => change({ ergoArch: enabled ? true : undefined, ergoArchHeight: undefined, ergoArchScreens: undefined, webcam: undefined }),
    rgb: enabled => change({ magrgb: enabled ? 'purple' : undefined }),
    laptop: enabled => change(peripheralPatch('laptop', enabled)),
    keyboardMouse: enabled => change(peripheralPatch('keyboardMouse', enabled)),
    hub: enabled => change(peripheralPatch('hub', enabled)),
    audioInterface: enabled => change(peripheralPatch('audioInterface', enabled)),
    charger: enabled => change(peripheralPatch('charger', enabled)),
    deskPc: enabled => change(peripheralPatch('deskPc', enabled)),
    mac: enabled => change(peripheralPatch('mac', enabled)),
    spaces: enabled => {
      const zone = enabled && addSpace(active, 'zone');
      change({ spaces: zone ? [zone] : undefined });
    },
  };
  const riserX = riser && Math.round(riserPlacement(deskId, riser.x).x);
  const { boomArm, micModel, boomX, boomPose, speakerStands, speakerModel, speakerAim, speakerPositions } = active;
  const existingContact = useMemo(() =>
    contacts({ deskId, height, cover, monitors, riser, ethernet, pcMount, hanger, casters, boomArm, micModel, boomX, boomPose, speakerStands, speakerModel, speakerAim, speakerPositions })[0],
  [deskId, height, cover, monitors, riser, ethernet, pcMount, hanger, casters, boomArm, micModel, boomX, boomPose, speakerStands, speakerModel, speakerAim, speakerPositions]);
  const status = movementStatus || (existingContact && (
    'Existing overlap between ' + existingContact.first + ' and ' + existingContact.second + '. Move them apart.'
  )) || (rgbStrip && active.magrgb && rgbOutlet(active) === undefined
    ? 'All six AC sockets are in use. MAGRGB is unplugged.' : undefined);
  const freeDesk = useMemo(() => freeDeskArea(active), [active]);
  const zones = active.spaces?.filter(space => space.kind === 'zone') ?? [];
  const layoutName = monitors.preset in presets ? presets[monitors.preset as keyof typeof presets] : undefined;
  const unlistedArms = monitors.screens.filter((_, index) => unsupportedOnRiser(monitors, index)).length;
  const resetCamera = () => setCameraReset((count) => count + 1);
  const reportContact = useCallback((hit?: Contact) => {
    setSnapStatus('');
    setMovementStatus(hit ? contactMessage(hit, useStore.getState().active.monitors) : '');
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
    const update = { boomArm, boomReturnPose: undefined, micModel: boomArm ? current.micModel : undefined, boomX: undefined, boomPose: boomArm ? current.boomReturnPose ?? current.boomPose : undefined };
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
    const update = { speakerModel: undefined, speakerStands: enabled ? true as const : undefined, speakerAim: undefined, speakerPositions: undefined };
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
    const resizing = requested.preset === before.preset && requested.screens.some((s, i) =>
      s.diagonal !== before.screens[i].diagonal || s.ratio !== before.screens[i].ratio);
    if (resizing) {
      const fitted = fitMonitorResize(current, requested);
      if (fitted) {
        change({ monitors: fitted });
        setMovementStatus('Adjusted monitor spacing to fit the new screen size.');
        return true;
      }
    }
    if (current.riser && requested.mountSurface === 'riser' && (
      before.mountSurface !== 'riser' || before.preset !== requested.preset || before.dualMount !== requested.dualMount ||
      (requested.preset === 'dual' && requested.screens.some((s, i) => s.diagonal !== before.screens[i]?.diagonal))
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
    const collision = result.hit && [result.hit.first, result.hit.second];
    if (!resizing && collision?.includes('monitor 1') && collision.includes('monitor 2')) {
      const spaced = requested.dualMount === 'separate'
        ? spaceSeparateArms(current, requested) : spaceSharedArm(current, requested);
      if (spaced) {
        change({ monitors: spaced });
        setMovementStatus(spaced.dualMount === 'separate'
          ? 'Moved the two clamps apart to fit both screens.' : 'Adjusted the dual arm to fit both screens.');
        return true;
      }
    }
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
      if (!hit) change({
        riser: undefined, monitors,
        ...(current.laptop?.surface === 'riser' && { laptop: { model: current.laptop.model } }),
        ...(current.hub?.surface === 'riser' && { hub: { model: current.hub.model } }),
        ...(current.audioInterface?.surface === 'riser' && { audioInterface: { model: current.audioInterface.model } }),
      });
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

  // One PC, either standing on the desktop or hung under it on the Premium PC mount.
  function placePc(where: 'desk' | 'under') {
    const current = useStore.getState().active;
    const model = current.pc?.model ?? current.pcMount?.model ?? 'north';
    if (where === 'under') {
      const mount = { ...defaultPcMount, ...(current.pcMount ?? {}), model, ...pcCases[model].dimensions };
      const height = Math.max(current.height, Math.ceil(pcMountGeometry(current.deskId, mount).minimumHeight - casterRise(current.casters)));
      const next = { ...current, pc: undefined, pcMount: mount, height };
      const hit = checkChange(current, next);
      reportContact(hit);
      if (!hit) change({ pc: undefined, pcMount: mount, height });
    } else {
      change({ pcMount: undefined, pc: { model } });
    }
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

  function loadSetup(setup: Setup, mode?: 'clone') {
    load(setup, mode);
    setSetupLoad((count) => count + 1);
    setMovementStatus('');
    setIsolate(false);
    setHideDisplays(false);
    setMonitorDragMode('position');
    setShowJaws(false);
    setSelectedScreen(0);
    resetCamera();
  }

  function choosePreset(preset: LayoutChoice) {
    if (preset === (laptopOnly ? 'laptop' : monitors.preset)) {
      setBrowsingLayouts(false);
      return;
    }
    const current = useStore.getState().active;
    const layout = preset === 'laptop' ? makeLaptopLayout() : makeLayout(preset, undefined, current.monitors.dualMount);
    const mountOnRiser = current.riser && supportsRiserMount(layout) && (
      current.monitors.mountSurface === 'riser' || checkChange(current, { ...current, monitors: layout })
    );
    const target = mountOnRiser ? changeMountSurface(layout, 'riser') : layout;
    const refit = current.riser && checkChange(current, { ...current, monitors: target })
      ? fitLayoutWithRiser({ ...current, riser: current.riser }, layout) : undefined;
    if (refit) change(refit);
    else if (!changeMonitors(target)) return;
    setBrowsingLayouts(false);
    setPicked(undefined);
    setIsolate(false);
    setHideDisplays(false);
    setMonitorDragMode('position');
    setShowJaws(false);
    setSelectedScreen(0);
  }

  function resetSetup() {
    loadSetup({ ...defaultSetup, deskId: active.deskId, finish: active.finish });
    open('desk');
  }

  function inspectMounts() {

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
        current.laptop !== before.laptop || current.hub !== before.hub || current.audioInterface !== before.audioInterface ||
        current.charger !== before.charger || current.pc !== before.pc || current.mac !== before.mac || current.spaces !== before.spaces ||
        current.riser !== before.riser || current.hanger !== before.hanger || current.deviceOffset !== before.deviceOffset ||
        current.boomX !== before.boomX || current.boomPose !== before.boomPose || current.speakerAim !== before.speakerAim ||
        current.speakerPositions !== before.speakerPositions ||
        current.ergoArchHeight !== before.ergoArchHeight) return;
    change(!update.boomPose?.fold && update.boomPose !== before.boomPose
      ? { ...update, boomReturnPose: undefined } : update);
    if (index >= 0) setSelectedScreen(index);
    if (snap) setSnapStatus(snap.label);
  }, [change]);
  const showToolbar = panel === 'monitors' && !browsingLayouts && !isolate && !hideDisplays &&
    monitorDragMode !== 'fine' && screenIndices.includes(selectedScreen);
  const menuHidden = sidebarCollapsed || (showToolbar && !monitorMenuOpen);
  useEffect(() => {
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !incoming && !document.querySelector('dialog[open]')) open();
    };
    window.addEventListener('keydown', dismiss);
    return () => window.removeEventListener('keydown', dismiss);
  }, [incoming, menuHidden]);
  const sceneSetup: Setup = isolate
    ? { ...active, view: 'tray', camera: undefined }
    : active;
  const visibleView = sceneSetup.view;
  const traySource = active.deskId === 'magnus-pro-compact' || active.deskId === 'magnus-pro-xxl'
    ? evidence.launch : evidence.tray;

  if (incoming) {
    const dismiss = () => {
      history.replaceState(null,'',location.pathname + location.search);
      setIncoming(undefined);
      open();
    };
    return <>
      <header className="bar"><h1>MAGNUS <span>Studio</span></h1>
        <div className="grow"/>
        <button onClick={dismiss}>My workspace</button>
        <button className="primary" onClick={() => {
          loadSetup(incoming, 'clone');
          dismiss();
        }}>Clone setup</button>
      </header>
      <main>
        <div className="incoming" role="status">Shared setup · Preview</div>
        <section className="viewer" aria-label="Shared desk preview"><div className="scene">
          <ViewportBoundary><Suspense fallback={<div className="scene-message">Loading shared setup…</div>}>
            <DeskScene key={location.hash} setup={incoming} readOnly selectedScreen={0} isolate={false}
              hideDisplays={false} monitorDragMode="position" showJaws={false}
              cameraReset={0} setupLoad={0} renderedLidAngle={renderedLidAngle}
              onPick={()=>{}} onCameraChange={()=>{}} onAdjustment={()=>{}} onContact={()=>{}} onLidMoving={()=>{}}/>
          </Suspense></ViewportBoundary>
        </div></section>
      </main>
    </>;
  }

  return (
    <>

      <header className="bar">
        <h1>MAGNUS <span>Studio</span></h1>
        <button aria-label="My setups" onClick={()=>open(togglePanel(panel, 'library', sidebarCollapsed))}>My Setup <ChevronDown size={16}/></button>
        <div className="grow"/>
        <button aria-label="Reset setup" title="Reset to desk and default cable accessories" onClick={resetSetup}>
          <RotateCcw/><span>Reset setup</span>
        </button>
        <button aria-label="Undo" disabled={!past.length} onClick={()=>undo()}><Undo2/></button>
        <button aria-label="Redo" disabled={!future.length} onClick={()=>undo(true)}><Redo2/></button>
        <button aria-label="Shop this setup" title="Shop this setup" onClick={()=>open(togglePanel(panel, 'shop', sidebarCollapsed))}><ShoppingCart/><span>Shop</span></button>
        <button className="save" aria-label="Save setup" onClick={()=>{open('library');setSaveRequest(saveRequest+1)}}><Save/><span>{temporary ? 'Save copy' : 'Save'}</span></button>
        <button className="primary" aria-label="Share" onClick={()=>open('share')}><Upload/><span>Share</span></button>
      </header>
      <main className={sidebarCollapsed ? 'sidebar-collapsed' : showToolbar && !monitorMenuOpen ? 'monitor-focus' : undefined}>
        <button className="views sidebar-toggle" aria-controls={showToolbar ? 'categories' : 'categories configuration'}
          aria-expanded={!menuHidden} aria-label={menuHidden ? 'Show menu' : 'Hide menu'}
          onClick={() => {
            if (showToolbar) {
              setSidebarCollapsed(false);
              setMonitorMenuOpen(menuHidden);
            } else setSidebarCollapsed(value => !value);
          }}>
          {menuHidden ? <><PanelLeftOpen/> Menu</> : <PanelLeftClose/>}
        </button>
        <button className="views" onClick={()=>open(togglePanel(panel, 'view', sidebarCollapsed))}><Box/> View <ChevronDown size={15}/></button>
        <nav id="categories" className="dock" aria-label="Configuration categories">
          {(Object.keys(sections) as Section[]).map(id=>{
            const [label,Icon]=sections[id];
            return <button key={id} aria-expanded={category===id} onClick={()=>open(togglePanel(panel, id, sidebarCollapsed))}><Icon/>{label}</button>
          })}
        </nav>
        <section id="configuration" hidden={!panel} className="controls" aria-label="Configuration">
          <div className="panel-title">
            {selectedAccessory && <button aria-label="Back" onClick={()=>open(category as Section)}><ChevronLeft/></button>}
            <h2>{panelTitle}</h2>
            <button aria-label="Close panel" onClick={()=>open()}><X/></button>
          </div>
          <div className="panel-body" key={panel}>
            {panel==='shop' && <ShopPanel setup={active}/>}
            {panel === 'share' && <SharePanel active={active} modelRef={modelRef} />}
            {panel==='library' && <SetupLibrary saveRequest={saveRequest} onLoad={setup=>{loadSetup(setup);open()}}/>}
            <div {...sectionProps('desk')}>
              <div className="products">
                {deskIds.map(id=><button key={id} aria-pressed={deskId===id} onClick={()=>changeSize(id)}>
                  <img alt="" src={'/products/'+id+'.webp'}/>
                  {getDesk(id).name}<small>{getDesk(id).width} × {getDesk(id).depth} mm</small>
                  {deskId===id && <Check className="badge"/>}
                </button>)}
              </div>
              <fieldset className="finish-section">
                <legend>Finish</legend>
                {desk.finishes.length === 1 ? (
                  <div className="fixed-finish">
                    <span className="swatch" style={{ background: finishes[desk.finishes[0]].swatch }} />
                    Available in {finishes[desk.finishes[0]].name} only
                  </div>
                ) : <div className="finish-options">
                  {desk.finishes.map((finish) => (
                    <label key={finish} className="finish-option">
                      <input type="radio" name="finish" checked={finish === active.finish} onChange={() => change({ finish })} />
                      <span className="swatch" style={{ background: finishes[finish].swatch }} />
                      <span>{finishes[finish].name}</span>
                    </label>
                  ))}
                </div>}
              </fieldset>
              <div className="viewer-readouts">
                <span className="viewer-readout">Desk height <output>{mmText(height + casterRise(casters))} mm</output></span>
                <span className="viewer-readout">Tray lid <output>{cover === 0 ? 'Closed' : cover === 100 ? 'Open' : cover + '%'}</output></span>

              </div>
              <button className="row" onClick={()=>open('info')}><Info/> Dimensions & sources</button>
            </div>
            <div className="control-group configuration-panel" {...sectionProps('monitors')}>
              <MonitorLayouts current={laptopOnly ? 'laptop' : monitors.preset} deskId={active.deskId} browsing={browsingLayouts}
                browse={() => { setBrowsingLayouts(true); setMonitorDragMode('position'); setPicked(undefined); }}
                choose={choosePreset} />
              {!browsingLayouts && !!monitors.screens.length && <div className="monitor-dialog">
                {!isolate && !hideDisplays && monitorDragMode === 'position' && hasMonitor &&
                  <p className="secondary swivel-tip"><span className="swivel-keys">Hold <kbd>⌘ Command</kbd> or <kbd>Ctrl</kbd> and drag a screen sideways to swivel it.</span>
                    <span className="swivel-touch">Drag a screen sideways with two fingers to swivel it.</span>
                  </p>}
          <MonitorEditor key={monitors.preset + selectedScreen} model={active} layout={monitors} deskId={deskId} riser={riser}
            selected={selectedScreen} onSelect={index => { setSelectedScreen(index); setPicked('monitors'); }} changeLayout={changeMonitors}
            mountOptions={<>
          {monitors.screens.some((_, index) => {
            const { mount } = screenRig(monitors, index, deskId, riser);
            return mount === 'single' || mount === 'dual';
          }) && <label className="monitor-field"><span>Monitor arm finish</span>
            <AccessoryFinish value={active.armFinish} onChange={(armFinish) => change({ armFinish })} />
          </label>}
            </>}
            onInspect={inspectMounts}
            onFineAdjustments={() => {
              if (isolate) showIsolation();
              setMonitorDragMode('fine');
              previewRef.current?.scrollIntoView({ block: 'nearest' });
            }} />
              {!isolate && monitorDragMode === 'fine' && <div className="monitor-tools">
                <span className="viewer-hint">Drag a joint to adjust it or a screen to swivel it.</span>
                <button type="button" className="button button-primary" onClick={() => setMonitorDragMode('position')}>Done adjusting</button>
              </div>}
              </div>}
            </div>
            {(panel==='accessories'||panel==='lighting'||panel==='peripherals') &&
              <div className="products">
                {accessories.filter(item => categories[item.id] === panel).map(item =>
                  <ProductCard key={item.id} {...item} open={() => open(item.id)} setInstalled={setInstalled[item.id]} />)}
              </div>}
            {(selectedAccessory === 'laptop' || selectedAccessory === 'keyboardMouse' || selectedAccessory === 'hub' || selectedAccessory === 'audioInterface' ||
              selectedAccessory === 'charger' || selectedAccessory === 'deskPc' || selectedAccessory === 'mac' || selectedAccessory === 'spaces') &&
              <PeripheralDetails id={selectedAccessory} setup={active} change={change} placePc={placePc} />}
              <div {...accessoryPanel('riser')}>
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
                {pcMount && <div className="accessory-detail-options">
                  {pcMount.model && <button type="button" className="button" onClick={() => placePc('desk')}>Stand the PC on the desk instead</button>}
                  <label className="monitor-field"><span>Case model</span>
                    <select value={pcMount.model ?? 'custom'} onChange={event => changePcMount(
                      isCaseModel(event.target.value)
                        ? { ...pcMount, model: event.target.value, ...pcCases[event.target.value].dimensions }
                        : { ...pcMount, model: undefined }
                    )}>
                      <option value="custom">Custom dimensions</option>
                      {Object.entries(pcCases).map(([id, spec]) => <option key={id} value={id}>{spec.name}</option>)}
                    </select>
                  </label>
                  <label className="monitor-field"><span>PC case color</span>
                    <AccessoryFinish value={pcMount.caseFinish}
                      onChange={(caseFinish) => change({ pcMount: { ...pcMount, caseFinish } })} />
                  </label>
                  <label className="monitor-field"><span>PC mounting leg</span>
                    <select value={pcMount.leg} onChange={(event) => changePcMount({
                      ...pcMount, leg: event.target.value === 'left' ? 'left' : 'right',
                    })}>
                      <option value="right">Right leg</option>
                      <option value="left">Left leg</option>
                    </select>
                  </label>
                  {pcMount.model ? <div className="secondary">
                    <a href={pcCases[pcMount.model].source} target="_blank" rel="noreferrer">{pcMount.width} W × {pcMount.height} H × {pcMount.depth} D mm</a>
                    <p>Example build. Interior, ports and support contact are estimated. Mount fit unverified. Check pad placement and the 25 kg limit.</p>
                  </div> : ([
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
                  <button type="button" className="button button-small"
                    onClick={() => { setIsolate(false); showView('rear'); }}>View rear cables</button>
                </div>}
              </div>
              <div {...accessoryPanel('hanger')}>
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
                {active.boomArm && <><label className="monitor-field"><span>Mounting edge</span>
                  <select value={active.boomArm} onChange={(event) => mountBoom(event.target.value as BoomSide)}>
                    <option value="left">Left side</option>
                    <option value="right">Right side</option>
                    <option value="rear" disabled={!rearBoomFits}>Rear edge</option>
                  </select>
                </label>
                  <label className="monitor-field"><span>Microphone</span>
                    <select value={micModel ?? 'mv7'} onChange={event => {
                      const model = event.target.value as MicModel;
                      const hit = checkChange(active, { ...active, micModel: model });
                      if (!hit) change({ micModel: model });
                      reportContact(hit);
                    }}>
                      {Object.entries(microphones).map(([id, spec]) =>
                        <option key={id} value={id}>{spec.name} · {spec.connector}</option>)}
                    </select>
                  </label>
                  <button type="button" className="button" onClick={() => {
                    if (!lidAtRest()) return;
                    const result = toggleBoomTuck(active);
                    if (result.update) change(result.update);
                    reportContact(result.hit);
                  }}>{active.boomReturnPose ? 'Restore mic' : 'Tuck mic to side'}</button>
                  <small className="secondary">{boomPose?.fold ? 'Drag the mic sideways to swivel or up and down to tilt.' : 'Drag the microphone to reposition the arm.'}{active.boomArm === 'rear' && ' Drag the clamp to move it along the rear edge.'}</small>
                  {!rearBoomFits && <small className="secondary">The current layout leaves no clear rear mounting space.</small>}
                </>}
              </div>
              <div {...accessoryPanel('speakers')}>
                {active.speakerStands && speakerFits && <label className="monitor-field"><span>Speakers</span>
                  <select value={speakerModel ?? 'mr3'} onChange={event => {
                    const model = event.target.value as SpeakerModel;
                    const hit = checkChange(active, { ...active, speakerModel: model });
                    if (!hit) change({ speakerModel: model });
                    reportContact(hit);
                  }}>
                    {Object.entries(speakers).map(([id, spec]) => <option key={id} value={id}>{spec.name}</option>)}
                  </select>
                </label>}
                {!speakerFits && <small className="secondary">The current setup leaves too little clear rear-edge mounting space for both stands.</small>}
              </div>
              <div {...accessoryPanel('casters')}>
                {casters && <div className="accessory-detail-options">
                  <label><input type="checkbox" checked={casters.locked}
                    onChange={(event) => changeCasters({ locked: event.target.checked })} /> Lock all four brakes</label>
                </div>}
              </div>
              <div {...accessoryPanel('ergo')}>
                {!lightCompatible && <p className="secondary">Use a landscape monitor to attach the ErgoArch.</p>}
                {lightCompatible && active.ergoArch && monitors.screens.filter(acceptsErgoArch).length > 1 && (() => {
                  const lights = ergoArchScreenIndices(monitors.screens, monitors.screens.map((_, i) => screenRig(monitors, i, deskId, riser)), active.ergoArchScreens);
                  const toggle = (i: number, on: boolean) => {
                    const next = on ? [...lights, i] : lights.filter(n => n !== i);
                    if (next.length) change({ ergoArchScreens: next.sort((a, b) => a - b) });
                  };
                  return <fieldset className="finish-section"><legend>Light on each screen</legend>
                    {monitors.screens.map((screen, i) => acceptsErgoArch(screen) &&
                      <label key={i}><input type="checkbox" checked={lights.includes(i)} disabled={lights.length === 1 && lights.includes(i)}
                        onChange={event => toggle(i, event.target.checked)} /> Screen {i + 1} · {screen.diagonal}″</label>)}
                    <small className="secondary">{lights.length} ErgoArch{lights.length === 1 ? '' : 'es'}. The webcam goes on the highest one. Height changes apply to all of them.</small>
                  </fieldset>;
                })()}
                {panel === 'ergo' && lightCompatible && active.ergoArch &&
                  <WebcamPicker setup={active} onChange={webcam => change({ webcam })}/>}
                {lightCompatible && active.ergoArch && <small className="secondary">Drag the bar or arm to adjust height. Remove the light before rotating the display.</small>}
              </div>
              <div {...accessoryPanel('rgb')}>
                {!rgbStrip && <small className="secondary">{deskId === 'magnus-pro-compact' ?
                  'MAGRGB is incompatible with Compact.' : 'MAGRGB fit is unverified for XXL.'}</small>}
                {rgbStrip && active.magrgb && <label className="monitor-field accessory-settings"><span>MAGRGB lighting</span>
                  <select value={active.magrgb} onChange={(event) => change({ magrgb: event.target.value as MagrgbColor })}>
                    {Object.entries(magrgbColors).map(([value, mode]) => <option key={value} value={value}>{mode.label}</option>)}
                  </select>
                </label>}
              </div>
            {panel === 'cables' && <CablesPanel active={active} change={change} showView={showView} setIsolate={setIsolate} />}

            <div {...sectionProps('view')}>
              <div className="views-grid">
                {(Object.keys(viewLabels) as View[]).filter(view=>view!=='mount'||monitors.screens.length||riser).map(view=>
                  <button className="button" key={view} aria-pressed={view===visibleView} onClick={()=>{setIsolate(false);showView(view);open()}}>{viewLabels[view]}</button>)}
              </div>
                <button type="button" className="button button-small" aria-label="Reset camera"
                  onClick={() => { if (!isolate) change({ camera: undefined }); resetCamera(); }}>Reset</button>

              {document.fullscreenEnabled && <button className="button" onClick={()=>{open();if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen()}}><Maximize size={15}/> Fullscreen</button>}
              <details className="drag-help">
                <summary>Drag controls</summary>
                <ul>
                  {!isolate && <li>Drag the desktop up or down.</li>}
                  <li>Drag the tray lid to open or close it.</li>
                  {riser && !isolate && <li>Drag the riser along the rear edge.</li>}
                  {hanger && !isolate && <li>Drag the headphone hanger along an edge or around a front corner to switch rails.</li>}
                  {!isolate && active.keyboard && <li>Drag the keyboard or mouse to move them together across the desktop.</li>}
                  {!isolate && !!monitors.screens.length && (monitorDragMode === 'fine'
                    ? <li>Drag a clamp to slide it, an arm link to adjust its joint, or a screen to aim it. Drag a green corner to rotate the screen.</li>
                    : <li>Drag an arm or clamp to slide the mount. Hold Shift before dragging a screen to skip snapping.</li>)}
                  {!isolate && !!monitors.screens.length && !hideDisplays &&
                    <li>Hold Ctrl or Command while dragging a screen sideways to swivel it. On touch, drag the screen sideways with two fingers.</li>}
                  <li>Drag the background to orbit. Scroll or pinch to zoom. Right-drag or use two fingers to pan.</li>
                </ul>
              </details>

              <button className="row" onClick={()=>open('info')}><Info/> Dimensions & sources</button>
            </div>
            {panel==='info' && <div className="measurements">
          {(active.boomArm || active.speakerStands) && <details>
            <summary>Boom arm and speaker stand specifications</summary>
            {active.boomArm && <p className="secondary">Secretlab lists boom arm reach up to {boomSpec.horizontalReach} mm horizontally and {boomSpec.verticalReach} mm vertically.
              Secretlab specifies {boomSpec.minLoad}–{boomSpec.maxLoad} kg including the microphone mount. The preview estimates link lengths, joint travel, clamp details, and finish. <a href={boomSpec.manual} target="_blank" rel="noreferrer">Assembly guide</a> · <a href={boomSpec.faq} target="_blank" rel="noreferrer">Reach specifications</a></p>}
            {active.boomArm && <p className="secondary"><a href={mic.source} target="_blank" rel="noreferrer">{mic.name}</a> · {mic.mass * 1000} g. The {mic.connector} lead runs to the tray. Housing details, mounting offsets and cable bends are estimated.</p>}
            {active.speakerStands && <p className="secondary">Each stand measures {speakerSpec.depth} × {speakerSpec.width} × {speakerSpec.height} mm overall.
              The {speakerSpec.platformDepth} × {speakerSpec.width} mm platform supports up to {speakerSpec.maxLoad} kg. Each platform swivels 360° and tilts ±{speakerSpec.maxTilt}°. The preview estimates clamp and joint details and surface finish. <a href={speakerSpec.manual} target="_blank" rel="noreferrer">Technical drawing</a></p>}
            {active.speakerStands && <p className="secondary">The {desktopSpeakerSpec.name} pair measures {desktopSpeakerSpec.width} × {desktopSpeakerSpec.height} × {desktopSpeakerSpec.cabinetDepth} mm on the left and {desktopSpeakerSpec.width} × {desktopSpeakerSpec.height} × {desktopSpeakerSpec.activeDepth} mm on the right (W × H × D). The stands’ included straps guide the speaker link and power lead into the tray. The preview assumes Bluetooth for the audio input. Driver recesses, finishes, and cable slack are estimated. <a href={desktopSpeakerSpec.source} target="_blank" rel="noreferrer">Speaker specifications</a></p>}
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
            <p className="secondary">The preview traces one {monitorCableSpec.diameter} mm power cable per monitor through its arm guides to an AC socket on the strip. With a PC mounted, separate display leads run through both arm guides to the graphics card. Secretlab recommends at least 1.8 m for a mounted PC, 2 m with a riser and 2.3 m for upper-row displays. Connector positions, the drop over the rear tray lip, bends and slack are estimated. <a href={monitorCableSpec.armGuide} target="_blank" rel="noreferrer">Arm routing guide</a> · <a href={monitorCableSpec.verticalGuide} target="_blank" rel="noreferrer">Vertical Stand guide</a> · <a href={monitorCableSpec.deskGuide} target="_blank" rel="noreferrer">Desk routing guide</a></p>
          </details>}
          {[active.hub && tabletop.hub[active.hub.model],
            active.audioInterface && tabletop.audioInterface[active.audioInterface.model],
            active.charger && tabletop.charger[active.charger.model],
            active.pc && tabletop.pc[active.pc.model],
            active.mac && tabletop.mac[active.mac.model]].map(item => item &&
            <details key={item.name}>
              <summary>{item.name}</summary>
              <p className="secondary">{item.width} × {item.depth} × {item.height} mm (W × D × H). {item.note} {item.name.startsWith('Anker') || item.name.startsWith('Apple') || (active.pc && item === tabletop.pc[active.pc.model]) ? '' : 'Cable routing into the tray is simulated.'} <a href={item.source} target="_blank" rel="noreferrer">Specifications</a></p>
            </details>)}
          {active.keyboard && <details>
            <summary>Keyboard and mouse dimensions</summary>
            {active.keyboard && <p className="secondary">{keyboards[active.keyboard].name}, {keyboards[active.keyboard].width} × {keyboards[active.keyboard].depth} mm.
              Keycap profiles and case details are estimated from product references. <a href={keyboards[active.keyboard].source} target="_blank" rel="noreferrer">{active.keyboard === 'pok3r' ? 'Vortex manual' : isAppleKeyboard(active.keyboard) ? 'Apple specifications' : active.keyboard === 'voyager' ? 'ZSA dimensions' : 'Keychron specifications'}</a></p>}
            {active.mouse && <p className="secondary">{mice[mouseOf(active.mouse)].name}, {mice[mouseOf(active.mouse)].width} × {mice[mouseOf(active.mouse)].depth} × {mice[mouseOf(active.mouse)].height} mm.
              The shell contours and controls are estimated from product views. <a href={mice[mouseOf(active.mouse)].source} target="_blank" rel="noreferrer">Logitech specifications</a></p>}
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
          {cameraSpec && <details>
            <summary>{cameraSpec.name} dimensions and sources</summary>
            <p className="secondary">{cameraSpec.width} × {cameraSpec.height} × {cameraSpec.depth} mm (W × H × D with clip), {cameraSpec.mass} g. <a href={cameraSpec.source} target="_blank" rel="noreferrer">Logitech guide</a></p>
            <p className="secondary">The <a href={ergoArchSpec.manual + '#page=5'} target="_blank" rel="noreferrer">ErgoArch adapter</a> supports up to {adapter.limit} g. Model-specific fit is unverified. Clip angles, adapter dimensions, C920s housing, and port locations are estimates. Webcam cable omitted.</p>
          </details>}
          {lightCompatible && active.ergoArch && <details>
            <summary>ErgoArch dimensions and sources</summary>
            <dl>
              <div><dt>Published task light length × diameter</dt><dd>{ergoArchSpec.length} × {ergoArchSpec.diameter} mm</dd></div>
              <div><dt>Published magnetic base width × height</dt><dd>{ergoArchSpec.baseWidth} × {ergoArchSpec.baseHeight} mm</dd></div>
            </dl>
            <p className="secondary">Two magnetic pads grip the rear of the plate around the pivot. On Heavy Duty arms the connector fits through the handle. Pad shapes, handle dimensions, hinge positions, travel and beam are estimated. <a href={ergoArchSpec.manual} target="_blank" rel="noreferrer">Assembly guide</a></p>
          </details>}
          {(automaticStrip || active.powerStrip) && <details>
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
        <footer>Independent configurator for Secretlab MAGNUS Pro desks.</footer>

            </div>}
          </div>
        </section>
          <section className="viewer" onClick={event => { if (event.target === event.currentTarget) open(); }} aria-label="Desk preview" ref={previewRef}>
            <div className="scene popup-mode">
              <ViewportBoundary>
                <Suspense fallback={<div className="scene-message">Loading 3D preview…</div>}>
                  <DeskScene modelRef={modelRef} selection={showToolbar ? 'monitors' : picked} selectedScreen={selectedScreen} onPick={(target,index)=>{
                      if (sidebarCollapsed || target !== panel) open(target);
                      setPicked(target);
                      if (target === 'monitors') {
                        setBrowsingLayouts(false);
                        if (index !== undefined) setSelectedScreen(index);
                      }
                    }} setup={sceneSetup} isolate={isolate} hideDisplays={hideDisplays}
                    monitorDragMode={showToolbar || monitorDragMode === 'fine' ? monitorDragMode : 'position'}
                    showJaws={visibleView === 'mount' && showJaws}
                    cameraReset={cameraReset} onCameraChange={saveCamera} onAdjustment={saveAdjustment}
                    renderedLidAngle={renderedLidAngle} setupLoad={setupLoad}
                    onContact={reportContact} onLidMoving={reportLidMoving} />
                </Suspense>
              </ViewportBoundary>
              {showToolbar && <MonitorToolbar dismiss={() => open()} key={monitors.preset + selectedScreen}
                setup={active} index={selectedScreen}
                mode={monitorDragMode} setMode={setMonitorDragMode}
                ready={lidAtRest} report={reportContact} notify={setSnapStatus}
                commit={monitors => change({ monitors })} />}
              {(visibleView === 'tray' || visibleView === 'mount' || hideDisplays) && <div className="scene-tools">
                {visibleView === 'tray' && <button type="button" className="button" aria-pressed={isolate}
                  onClick={showIsolation}>{isolate ? 'Show full desk' : 'Isolate tray'}</button>}
                {visibleView === 'mount' && <button type="button" className="button" aria-pressed={showJaws}
                  onClick={() => setShowJaws((value) => !value)}>{showJaws ? 'Exit cutaway' : 'Show clamp jaws'}</button>}
                {hideDisplays && !isolate && <button type="button" className="button" onClick={() => setHideDisplays(false)}>Show displays</button>}
              </div>}
            </div>
              {!isolate && <div className="layout-chips">
                {layoutName && <span>{layoutName}</span>}
                {unlistedArms > 0 && <span className="warn">{unlistedArms === 1 ? '1 arm' : unlistedArms + ' arms'} not listed for the riser</span>}
              </div>}
              {!isolate && <dl className="desk-status" aria-label="Desk status">
                <div><dt>Free desktop</dt><dd>{Math.round(freeDesk.share * 100)}%</dd></div>
                <div className="wide"><dt>Largest clear area</dt><dd>{freeDesk.largest.width} × {freeDesk.largest.depth} mm</dd></div>
                {zones.length > 0 && <div className="wide"><dt>Work zone</dt><dd>{zones.map(zone => zone.width + ' × ' + zone.depth).join(', ')} mm reserved</dd></div>}
                <div><dt>Collisions</dt><dd className={existingContact ? 'bad' : 'ok'}>{existingContact ? 'Overlap' : 'None'}</dd></div>
                <p className="hint wide">Drag items on the desk to move them</p>
              </dl>}
              <div className="viewer-status" role="status">{status ? <p className="movement-status">{status}</p> :
                snapStatus && (showToolbar || screenIndices.length > 1) && !isolate && !hideDisplays && <p className="snap-status">{snapStatus}</p>}</div>
          </section>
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
