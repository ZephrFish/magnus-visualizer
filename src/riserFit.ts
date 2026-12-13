import { checkChange, contacts, guardCover } from './contact';
import { changeMountSurface, clampPosition, laptopPose, makeLayout, supportsRiserMount, type MonitorLayout } from './monitors';
import { riserPlacement, riserSpec } from './riser';
import type { Riser } from './riser';
import type { Setup } from './setup';

type StartingSetup = Pick<Setup, 'deskId' | 'height' | 'cover' | 'monitors' | 'ethernet' | 'pcMount' | 'hanger' | 'casters'>;
type Placement = Required<Pick<Setup, 'riser' | 'monitors' | 'cover'>>;

function offsets(limit: number, step: number) {
  const values = [0];
  for (let distance = step; distance < limit; distance += step) values.push(-distance, distance);
  if (limit) values.push(-limit, limit);
  return values;
}

function shelfLayouts(model: StartingSetup, layout: MonitorLayout, riser: Riser) {
  const clamps = layout.screens.flatMap((_, index) => {
    const clamp = clampPosition(layout, index, model.deskId, riser);
    return clamp.key === index ? [clamp] : [];
  });
  const min = Math.max(...clamps.map(({ clampX, origin, limit }) => origin - limit - clampX));
  const max = Math.min(...clamps.map(({ clampX, origin, limit }) => origin + limit - clampX));
  return [...new Set([0, ...offsets(Math.max(-min, max), 32).filter((x) => x >= min && x <= max), min, max])]
    .map((shift) => ({
      ...layout,
      clampPositions: Object.fromEntries(clamps.map(({ key, clampX, origin }) => [key, clampX - origin + shift])),
    }));
}

export function fitOnInstalledRiser(model: StartingSetup & { riser: Riser }, requested: MonitorLayout) {
  const layout = changeMountSurface(requested, 'riser');
  if (layout.mountSurface !== 'riser') return;
  const candidates = shelfLayouts(model, layout, model.riser);
  const findFit = (cover: number) => candidates.find((monitors) => !checkChange(model, { ...model, monitors, cover }));
  const clear = findFit(model.cover);
  if (clear) return { monitors: clear, cover: model.cover };
  if (!model.cover) return;
  const lowered = guardCover(model, 0).cover;
  if (lowered >= model.cover) return;
  const monitors = findFit(lowered);
  if (monitors) return { monitors, cover: guardCover({ ...model, monitors, cover: lowered }, model.cover).cover };
}

export function fitRiser(model: StartingSetup, finish?: Placement['riser']['finish']) {
  const { monitors, deskId, cover } = model;
  const { limit } = riserPlacement(deskId, 0);
  const place = (x: number, monitors: MonitorLayout, cover: number): Placement =>
    ({ riser: { id: riserSpec.id, finish, x }, monitors, cover });
  const center = place(0, monitors, cover);
  const hit = checkChange(model, { ...model, ...center });
  const canMountOnRiser = supportsRiserMount(monitors);
  if (!hit && !canMountOnRiser) return { placement: center };

  const existingOverlap = contacts(model).length > 0;
  const fits = (placement: Placement) => existingOverlap
    ? !checkChange(model, { ...model, ...placement })
    : contacts({ ...model, ...placement }).length === 0;

  // Start from the preset's poses and clamp spacing, preserving the selected hardware and display properties.
  const startingLayout = makeLayout(monitors.preset, monitors.singleMount, monitors.dualMount);
  const reset = {
    ...startingLayout,
    screens: monitors.screens.map((screen, index) => ({ ...screen, pose: screen.laptop ? laptopPose(startingLayout.screens[index].pose) : startingLayout.screens[index].pose })),
  };
  const shelfPositions = offsets(limit, 32);
  const shelfMount = canMountOnRiser ? changeMountSurface(reset, 'riser') : undefined;
  function fitShelfMount(layout: MonitorLayout, lid: number) {
    for (const x of shelfPositions) {
      const { riser } = place(x, layout, lid);
      for (const monitors of shelfLayouts(model, layout, riser)) {
        const placement = { riser, monitors, cover: lid };
        if (fits(placement)) return placement;
      }
    }
  }

  if (shelfMount) {
    const placement = fitShelfMount(shelfMount, cover);
    if (placement) return { placement, resetMonitors: true };
    if (!hit) return { placement: center };

    // Verify lid travel on both the existing and new mount configurations.
    const lowered = cover ? guardCover(model, 0).cover : cover;
    if (lowered < cover) {
      const closed = fitShelfMount(shelfMount, lowered);
      if (closed) {
        return {
          placement: { ...closed, cover: guardCover({ ...model, ...closed }, cover).cover },
          resetMonitors: true,
        };
      }
    }
  }

  const desktopClamps = reset.screens.flatMap((_, index) => {
    const clamp = clampPosition(reset, index, deskId);
    return clamp.key === index ? [clamp] : [];
  });
  if (desktopClamps.length) {
    const min = Math.max(...desktopClamps.map(({ clampX, limit }) => -limit - clampX));
    const max = Math.min(...desktopClamps.map(({ clampX, limit }) => limit - clampX));
    const shifts = [...new Set([...offsets(Math.max(-min, max), 24).filter((x) => x >= min && x <= max), min, max])]
      .sort((a, b) => Math.abs(a) - Math.abs(b));
    for (const x of shelfPositions) {
      for (const shift of shifts) {
        const clampPositions = Object.fromEntries(desktopClamps.map(({ key, clampX }) => [key, clampX + shift]));
        const placement = place(x, { ...reset, clampPositions }, cover);
        if (fits(placement)) return { placement, resetMonitors: true };
      }
    }
  }

  // A saved custom pose might still fit beside a shifted riser, even if the preset cannot.
  for (const x of offsets(limit, 4).slice(1)) {
    const placement = place(x, monitors, cover);
    if (fits(placement)) return { placement };
  }

  return { hit };
}
