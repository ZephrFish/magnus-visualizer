import { themeFor } from '../cableThemes';
import { cableBundles, defaultCableBundle } from '../cableKit';
import { finishes, getDesk, type DeskId, type Finish } from '../catalog';
import { magpadDesign, magpadDesigns, type MagpadDesign } from '../magpad';
import { ergoArchScreenIndices } from '../ergoArch';
import { clampKey, screenRig, unsupportedOnRiser } from '../monitors';
import type { Setup } from '../setup';
import { includesPowerStrip, powerStripSpec } from '../powerStrip';
import { deskVariants } from './variants';

const sizes: Record<DeskId, string> = {
  'magnus-pro-compact': '12',
  'magnus-pro': '15',
  'magnus-pro-xl': '17',
  'magnus-pro-xxl': '20',
};
const mats: Record<MagpadDesign, string> = {
  black: 'BLACK',
  stealth: 'STELH',
  'ash-gray': 'ASHGY',
  'silver-suede': 'SILSU',
  'black-suede': 'BLKSU',
  'white-nanogen': 'WNNGN',
  'pastel-pink': 'PSPNK',
  'cream-white': 'CRWHT',
  'on-stage-standard': 'OSSBK',
  'dark-knight': 'BATMN',
  diablo: 'DIABL',
  'harry-potter': 'HPOTT',
};

// US storefront only. A desk requires both boxes, with the optional mat bundled into box 2.
export function secretlabCart(s: Setup) {
  const lines = new Map<string, { name: string; quantity: number }>();
  const manual: { name: string; url: string }[] = [];
  function add(id: string, name: string) {
    const prev = lines.get(id);
    if (prev) prev.quantity++;
    else lines.set(id, { name, quantity: 1 });
  }
  function colored(name: string, finish: Finish, black: string, white: string) {
    add(finish === 'white' ? white : black, name + ' · ' + finishes[finish].name);
  }
  const size = sizes[s.deskId];
  const key = (s.finish === 'white' ? 'W' : 'B') + size;
  const top = deskVariants['4MPB1-' + key + 'L'];
  const legs = '4MPB2-' + key + 'B';
  const mat = s.magpad && magpadDesign(s.deskId, s.finish, s.magpad);
  const bundle = mat && deskVariants[legs + '-' + mats[mat]];
  const base = bundle || deskVariants[legs];
  const desk =
    'MAGNUS ' + (size === '15' ? '' : 'Pro ') + getDesk(s.deskId).name + ' · ' + finishes[s.finish].name;
  const matName = mat ? 'MAGPAD · ' + magpadDesigns[mat].name : '';
  if (!top || !base) throw new Error('Missing US desk variant');
  add(top, desk + ' · Desktop');
  add(base, 'Motorized legs' + (bundle ? ' + ' + matName : ''));
  if (mat && !bundle) {
    const separate = deskVariants['mat' + size + '-' + mats[mat]];
    if (separate) add(separate, matName);
    else manual.push({ name: matName, url: 'https://secretlab.co/products/magpad-desk-mat' });
  }
  const finish = s.armFinish ?? s.finish;
  s.monitors.screens.forEach((screen, i) => {
    if (screen.laptop) add('40620197576792', 'Laptop mount attachment');
    if (clampKey(s.monitors, i) !== i) return;
    switch (screenRig(s.monitors, i, s.deskId, s.riser).mount) {
      case 'single':
        colored('Single monitor arm', finish, '40011220418648', '42057978183768');
        break;
      case 'dual':
        colored('Dual monitor arm', finish, '40024691179608', '42058005839960');
        break;
      case 'heavy':
        add('40638485168216', 'Heavy Duty monitor arm' + (unsupportedOnRiser(s.monitors, i) ? ' · confirm Desk Riser fit with Secretlab' : ''));
        break;
      case 'vertical':
        manual.push({
          name: 'Vertical stand · ' + s.monitors.screens.filter((_, j) => clampKey(s.monitors, j) === i).length + ' screens',
          url: 'https://secretlab.co/products/magnus-vertical-monitor-stand',
        });
        break;
    }
  });
  if (s.riser) colored('Desk riser', s.riser.finish ?? s.finish, '40620197838936', '42057978282072');
  if (s.pcMount) add('40011220385880', 'Premium PC mount');
  if (s.casters) add('43687573913688', 'Lockable casters');
  if (s.ethernet) add('42256604463192', 'Ethernet cable extender');
  if (s.hanger) add('43842708897880', 'Headphone hanger');
  if (s.ergoArch) {
    const rigs = s.monitors.screens.map((_, i) => screenRig(s.monitors, i, s.deskId, s.riser));
    ergoArchScreenIndices(s.monitors.screens, rigs, s.ergoArchScreens).forEach(() => add('43257790791768', 'ErgoArch light bar'));
  }
  if (s.boomArm) add('68076264718424', 'MAGNUS boom arm');
  if (s.speakerStands) add('68076264554584', 'Speaker stand mount');
  if (s.magrgb && (size === '15' || size === '17'))
    add(size === '15' ? '42256586080344' : '42256586113112', 'MAGRGB strip');
  if (s.cableKit) {
    const bundle = cableBundles[s.cableBundle ?? defaultCableBundle(s.deskId)];
    const white = (s.cableKit === 'auto' ? s.finish : s.cableKit) === 'white';
    const theme = themeFor(s.cableTheme, s.cableBundle ?? defaultCableBundle(s.deskId));
    add(
      theme?.variant ?? (white ? bundle.white : bundle.black),
      'Cable management bundle · ' + bundle.name + ' · ' + (theme?.name ?? (white ? 'White' : 'Stealth')),
    );
  }
  if (includesPowerStrip(s)) add('42161090560088', powerStripSpec.name + ' · 6 sockets, Type B');
  const path = [...lines].map(([id, item]) => id + ':' + item.quantity).join(',');
  return {
    items: [...lines.values()],
    manual,
    url: 'https://secretlab.co/cart/' + path + '?storefront=true',
  };
}
