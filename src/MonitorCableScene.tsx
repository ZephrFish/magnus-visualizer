import { webcamCable } from './webcamCable';
import { cableThemes } from './cableThemes';
import { ergoArchScreenIndex, ergoMount } from './ergoArch';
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
  const camera = useMemo(() => webcamCable(setup), [setup]);
  const plug = camera?.inside.at(-1);
  const previous = camera?.inside.at(-2);
  const direction = plug && previous && plug.clone().sub(previous).normalize();
  const lightIndex = setup.ergoArch
    ? ergoArchScreenIndex(monitors.screens, monitors.screens.map((_, index) => screenRig(monitors, index, deskId, riser)))
    : -1;
  const lightRoute = lightIndex >= 0 ? monitorCableRoute(monitors, lightIndex, deskId, riser, strip) : undefined;
  const lightRig = lightRoute ? screenRig(monitors, lightIndex, deskId, riser) : undefined;
  const lightOffset = cableKit && monitors.mountSurface === 'riser' ? 18 : 5;
  const lightPath: Vector3[] = [];
  if (lightRoute && lightRig) {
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
            : new Vector3(i >= 4 ? lightOffset : 5, 0, 0))));
    }
    lightPath.push(...trayLead(deskId, lightRoute.trayPoints[0].clone().add(new Vector3(lightOffset, 0, 0)), strip.usbC, 6));
  }
  return <group name="monitor-cable-routing">
    {camera && plug && direction && <group name="webcam-usb">
      <CableTube path={trayOnly ? camera.inside : camera.path} radius={1.65} color="#232428"/>
      <mesh position={plug.clone().addScaledVector(direction,-10).multiplyScalar(mm(1)).toArray()}
        rotation-y={Math.atan2(direction.x,direction.z)} castShadow>
        <boxGeometry args={[mm(setup.webcam === 'brio500' ? 11 : 16), mm(7), mm(20)]}/>
        <meshStandardMaterial color="#353639"/>
      </mesh>
    </group>}
    {lightRoute && <CablePlug socket={strip.usbC} usb />}
    {lightRoute && <CableTube path={lightPath} radius={1.45} color="#252729" />}
    {routes.map((route, index) => route && <Cable key={index} route={route} accent={accents[index % accents.length]} kitFinish={kitFinish} trayOnly={trayOnly || hideDisplays} />)}
  </group>;
}
