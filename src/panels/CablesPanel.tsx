import { cableThemes, themeFor, type CableThemeId } from '../cableThemes';
import { cableBundles, defaultCableBundle } from '../cableKit';
import { hasCables, powerStripSpec } from '../powerStrip';
import type { Setup, View } from '../setup';

type Props = {
  active: Setup;
  change: (update: Partial<Setup>) => void;
  showView: (view: View) => void;
  setIsolate: (value: boolean) => void;
};

export function CablesPanel({ active, change, showView, setIsolate }: Props) {
  const { deskId, monitors, riser, pcMount } = active;
  const automaticStrip = hasCables(active);
  const autoBundle = defaultCableBundle(deskId);
  const bundleSize = active.cableBundle ?? autoBundle;
  const bundle = cableBundles[bundleSize];
  const theme = themeFor(active.cableTheme, bundleSize);
  const hasMonitor = monitors.screens.some((screen) => !screen.laptop);

  return (
    <div className="control-group accessory-control configuration-panel">
      {automaticStrip ? (
        <small className="secondary">Power strip included with cables</small>
      ) : (
        <label>
          <input
            type="checkbox"
            checked={!!active.powerStrip}
            onChange={(event) => {
              const checked = event.target.checked;
              change({ powerStrip: checked ? true : undefined });
            }}
          />{' '}
          {powerStripSpec.name}
        </label>
      )}
      {pcMount && (
        <p className="secondary">
          PC power runs to the strip.
          {hasMonitor && ' Each monitor connects to the graphics card through its arm guides.'} The rear tray
          exit and PC ports are estimated.
        </p>
      )}
      {monitors.mountSurface === 'riser' && (
        <small className="secondary">
          Cables curve from the riser’s rear edge into the tray slot. Magnetic anchors attach to the riser.
        </small>
      )}
      <label className="monitor-field stacked-field">
        <span>Cable management bundle</span>
        <select
          value={active.cableKit ? (active.cableBundle ?? 'auto') : 'none'}
          onChange={(event) => {
            const size = event.target.value;
            change({
              cableKit: size === 'none' ? undefined : (active.cableKit ?? 'auto'),
              cableTheme:
                theme && (size === 'auto' ? autoBundle : size) === theme.bundle
                  ? active.cableTheme
                  : undefined,
              cableBundle: size === 'standard' || size === 'xl' ? size : undefined,
            });
          }}
        >
          <option value="auto">Match desk size · {cableBundles[autoBundle].name}</option>
          <option value="standard">Standard</option>
          <option value="xl">XL</option>
          <option value="none">None</option>
        </select>
      </label>
      {active.cableKit && (
        <small className="secondary">
          {bundle.anchors} anchors · {bundle.sheaths} sheaths · {bundle.straps} straps
        </small>
      )}
      {active.cableKit && (
        <label className="monitor-field stacked-field">
          <span>Bundle theme</span>
          <select
            value={active.cableTheme ?? active.cableKit}
            onChange={(event) => {
              const id = event.target.value;
              if (id === 'auto' || id === 'black' || id === 'white')
                change({ cableKit: id, cableTheme: undefined });
              else if (themeFor(id, bundleSize)) change({ cableTheme: id as CableThemeId });
            }}
          >
            <option value="auto">Match desk finish</option>
            <option value="black">Stealth</option>
            <option value="white">Pure White</option>
            {Object.entries(cableThemes)
              .filter(([, item]) => item.bundle === bundleSize)
              .map(([id, item]) => (
                <option key={id} value={id}>
                  {item.name}
                </option>
              ))}
          </select>
        </label>
      )}
      {theme && <img className="bundle-preview" alt={theme.name + ' cable bundle'} src={theme.photo} />}
      {active.cableKit && bundleSize === 'xl' && (
        <small className="secondary">Choose Standard for more themes.</small>
      )}
      {theme && hasMonitor && (
        <button
          className="button"
          onClick={() => {
            setIsolate(false);
            showView('rear');
          }}
        >
          View leg sheaths
        </button>
      )}
      {(active.powerStrip || automaticStrip) && (
        <button
          type="button"
          className="button button-small"
          onClick={() => {
            setIsolate(!!riser || monitors.screens.length > 0);
            showView('tray');
          }}
        >
          Inspect tray
        </button>
      )}
    </div>
  );
}
