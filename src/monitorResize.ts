import { checkChange, guardMonitors, spaceSeparateArms } from './contact';
import { alignmentPoses } from './monitorAlignment';
import { screenBounds, type ScreenBounds } from './monitorSnap';
import { screenRig, type MonitorLayout } from './monitors';
import type { Setup } from './setup';

// Keep rows and columns together. Preserve small bezel gaps when reducing
// a display, but leave deliberately wide gaps and offset arrangements alone.
function spacing(groups: number[][], axis: 'x' | 'y', before: ScreenBounds[], after: ScreenBounds[]) {
  const edge = (bounds: ScreenBounds[], group: number[], end: 0 | 2) =>
    (end ? Math.max : Math.min)(...group.map(i => bounds[i][axis][end]));
  const offsets = after.map(() => 0);
  let shift = 0;
  for (const [i, group] of groups.entries()) {
    if (i) {
      const gap = (bounds: ScreenBounds[]) => edge(bounds, group, 0) - edge(bounds, groups[i - 1], 2);
      const oldGap = gap(before), nextGap = gap(after);
      if (nextGap < oldGap && nextGap < 0) shift += 4 - nextGap;
      if (nextGap > oldGap && oldGap >= -0.01 && oldGap <= 16) shift += oldGap - nextGap;
    }
    for (const index of group) offsets[index] = shift;
  }
  return offsets;
}

export function fitMonitorResize(model: Setup, goal: MonitorLayout) {
  const before = model.monitors;
  if (goal.screens.length < 2 || before.preset !== goal.preset ||
      before.dualMount !== goal.dualMount || before.mountSurface !== goal.mountSurface ||
      goal.screens.some(s => s.laptop)) return;
  const rigs = before.screens.map((_, i) => screenRig(before, i, model.deskId, model.riser));
  const bounds = (layout: MonitorLayout) => layout.screens.map((s, i) => screenBounds(s, s.pose, rigs[i].vesa));
  const prev = bounds(before), next = bounds(goal);
  const quad = goal.preset === 'quad', stacked = goal.preset === 'stacked';
  const all = goal.screens.map((_, i) => i);
  const columns = quad ? [[0, 2], [1, 3]] : stacked ? [all] : all.map(i => [i]);
  const rows = quad ? [[0, 1], [2, 3]] : stacked ? [[0], [1]] : [all];
  const dx = spacing(columns, 'x', prev, next);
  const dy = spacing(rows, 'y', prev, next);
  const width = dx[dx.length - 1], height = dy[dy.length - 1];
  const minLift = next.map((b, i) => rigs[i].surfaceY + 4 - b.y[0]);
  if (!width && !height && !minLift.some(d => d > 0)) return;
  const blocked = !!checkChange(model, { ...model, monitors: goal });
  if (!blocked && (width > 0 || height > 0)) return;
  if (blocked && goal.dualMount === 'separate') {
    const spaced = spaceSeparateArms(model, goal);
    if (spaced) return spaced;
  }

  // Try a centered arrangement, then bias toward either side if a joint
  // runs out of reach. Reuse the alignment solver and the drag collision sweep.
  for (const depth of [0, -20, -40, -60]) {
    for (const horizontal of width ? [0.5, 0, 1, 0.25, 0.75] : [0]) {
      for (const vertical of height ? [0.5, 0.25, 0, 0.75, 1] : [0]) {
        const screens: MonitorLayout['screens'] = [];
        for (const [i, rig] of rigs.entries()) {
          const screen = goal.screens[i];
          const [x, y, z] = rig.vesa;
          const moveX = dx[i] - width * horizontal, moveY = Math.max(dy[i] - height * vertical, minLift[i]);
          const pose = !moveX && !moveY ? screen.pose : alignmentPoses(rig, screen.pose,
            [x + moveX, y + moveY, z + depth])[0];
          if (!pose) break;
          screens.push({ ...screen, pose });
        }
        if (screens.length !== rigs.length) continue;
        const candidate = { ...goal, screens };
        if (checkChange(model, { ...model, monitors: candidate })) continue;
        // Spread with the old displays before growing. Shrink first when closing a gap.
        const moving = blocked ? before : goal;
        const target = { ...moving, screens: moving.screens.map((s, i) => ({ ...s, pose: screens[i].pose })) };
        if (!guardMonitors({ ...model, monitors: moving }, target, true).hit) return candidate;
      }
    }
  }
}
