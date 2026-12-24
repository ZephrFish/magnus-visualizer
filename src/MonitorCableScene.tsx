import { cableThemes } from './cableThemes';
import { ergoArchScreenIndices, ergoMount } from './ergoArch';
import { Vector3 } from 'three';
import { linkDimensions } from './contact';
import { screenRig } from './monitors';
import { useMemo } from 'react';
import { trayLead } from './trayLead';
import { CableTube, CablePlug } from './CableTube';
import { cableBundles, defaultCableBundle } from './cableKit';
import { CableAnchor } from './CableKitScene';
import { mm } from './geometry';
import { monitorCableRoute } from './monitorCables';
import { powerStripGeometry } from './powerStrip';
import type { Finish } from './catalog';
import type { Setup } from './setup';

function Cable({ route, trayOnly, kitFinish, accent }: {
  route: NonNullable<ReturnType<typeof monitorCableRoute>>; trayOnly: boolean; kitFinish?: Finish; accent?: string;
}) {
  const plug = route.plug.clone().lerp(route.socket, 0.5).multiplyScalar(mm(1)).toArray();
  const { x, y, z, order } = route.rotation;
  const socket = route.stripSocket;
  return <group>
    {!trayOnly && route.anchor && kitFinish && <CableAnchor accent={accent} at={route.anchor} rotation={route.anchorRotation} finish={kitFinish} />}
    <CableTube path={trayOnly ? route.trayPoints : route.points} color="#292b2c" />
    <CablePlug socket={socket} />
    {!trayOnly && <mesh position={plug} rotation={[x, y, z, order]} raycast={() => null}>
      <boxGeometry args={[mm(16), mm(8), mm(11)]} />
      <meshStandardMaterial color="#293433" roughness={0.76} metalness={0.18} />
    </mesh>}
  </group>;
}

export default function MonitorCableScene({ setup, trayOnly, hideDisplays }: {
  setup: Setup; trayOnly: boolean; hideDisplays: boolean;
}) {
  const { deskId, monitors, riser, cableKit, finish } = setup;
  const kitFinish = cableKit === 'auto' ? finish : cableKit;
  const strip = useMemo(() => powerStripGeometry(deskId), [deskId]);
  const accents = setup.cableTheme ? cableThemes[setup.cableTheme].anchors :
    kitFinish === 'black' ? ['#b4272e'] : ['#babcbf'];
  const anchorCount = cableKit ? cableBundles[setup.cableBundle ?? defaultCableBundle(deskId)].anchors : 0;
  const routes = useMemo(() => {
    let remaining = anchorCount;
    return monitors.screens.map((screen, index) =>
      monitorCableRoute(monitors, index, deskId, riser, strip, !screen.laptop && remaining-- > 0));
  }, [deskId, monitors, riser, anchorCount, strip]);
  const rigs = monitors.screens.map((_, index) => screenRig(monitors, index, deskId, riser));
  const lightIndices = setup.ergoArch ? ergoArchScreenIndices(monitors.screens, rigs, setup.ergoArchScreens) : [];
  const lightOffset = cableKit && monitors.mountSurface === 'riser' ? 18 : 5;
  // One USB-C lead per light. Leads after the first are offset so they don't overlap in the tray.
  const lights = lightIndices.map((lightIndex, n) => {
    const lightRoute = monitorCableRoute(monitors, lightIndex, deskId, riser, strip);
    if (!lightRoute) return;
    const lightRig = rigs[lightIndex];
    const lightPath: Vector3[] = [];
    const lead = lightOffset + n * 6;
    if (!trayOnly) {
      // The USB-C socket is on the stationary connector. Leave a loop
      // behind the pivot before entering the upper arm's magnetic guide.
      const local = (at: [number, number, number]) =>
        new Vector3(...at).applyEuler(lightRoute.rotation).add(new Vector3(...lightRig.vesa));
      const origin = new Vector3(...lightRig.vesa);
      const towardElbow = new Vector3(...lightRig.elbow).sub(origin).normalize();
      const side = new Vector3().crossVectors(new Vector3(0, 1, 0), towardElbow).normalize();
      const down = new Vector3().crossVectors(side, towardElbow).normalize();
      const rear = new Vector3(0, 0, -1).applyEuler(lightRoute.rotation);
      if (side.dot(rear) < 0) side.negate();
      const arm = linkDimensions(lightRig.mount === 'heavy');
      const around = (along: number, across: number, below: number) =>
        origin.clone().addScaledVector(towardElbow, along).addScaledVector(side, across).addScaledVector(down, below);
      const margin = arm.width / 2 + 12;
      const underside = arm.thickness / 2;
      lightPath.push(local(ergoMount.cableExit), local([0, ergoMount.usb[1], -48]),
        around(39, margin, -underside - 10), around(43, margin, underside + 10),
        around(45, 5, underside + 5),
        ...lightRoute.points.slice(4, -lightRoute.trayPoints.length)
          .map((point, i) => point.clone().add(i === 0 ? side.clone().multiplyScalar(5)
            : new Vector3(i >= 4 ? lead : 5, 0, 0))));
    }
    lightPath.push(...trayLead(deskId, lightRoute.trayPoints[0].clone().add(new Vector3(lead, 0, 0)), strip.usbC, 6));
    return { key: lightIndex, path: lightPath };
  }).filter((light) => light !== undefined);
  return <group name="monitor-cable-routing">
    {lights.length > 0 && <CablePlug socket={strip.usbC} usb />}
    {lights.map(light => <CableTube key={light.key} path={light.path} radius={1.45} color="#252729" />)}
    {routes.map((route, index) => route && <Cable key={index} route={route} accent={accents[index % accents.length]} kitFinish={kitFinish} trayOnly={trayOnly || hideDisplays} />)}
  </group>;
}
