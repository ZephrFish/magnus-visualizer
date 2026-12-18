import type { CableBundle } from './cableKit';

// US catalog variants and official product views. Face corners in a 200-unit
// image square, clockwise from the far left corner of each printed panel.
type Quad = [number,number,number,number,number,number,number,number];
export const faces: Record<string, [Quad, Quad]> = {
  normal: [[124,26,145,33,61,121,35,109],[167,41,191,49,112,145,84,131]],
  narrow: [[114,50,125,56,78,124,66,116],[138,62,150,69,108,146,93,137]],
  mid: [[121,49,140,56,69,125,48,115],[157,62,176,69,111,146,88,136]],
  star: [[124,34,145,40,60,123,37,113],[164,48,186,56,111,147,85,135]],
};
const cdn = 'https://cdn.shopify.com/s/files/1/1640/2231/';
export const cableThemes = {
  kda26: { name: "K/DA FIRESTARTER", bundle: 'standard', variant: '44632423333976',
    anchors: ['#d73580'], shells: ['#d93863', '#24232a'], layout: 'narrow',
    photo: cdn + 'files/MCBLBDL-KDA26_03e2c6cf-04b8-481f-b7a5-88d0e5817fff.jpg?v=1792050887' },
  diabl: { name: "Diablo", bundle: 'standard', variant: '43914892869720',
    anchors: ['#dfc597'], shells: ['#292723', '#302b27'], layout: 'narrow',
    photo: cdn + 'files/MCBLBDL-DIABL.jpg?v=1774521571' },
  arcne: { name: "Arcane", bundle: 'standard', variant: '43266466054232',
    anchors: ['#356993'], shells: ['#232623', '#232623'], layout: 'mid',
    photo: cdn + 'files/MCBLBDL-ARCNE.jpg?v=1761726074' },
  hpott: { name: "Harry Potter", bundle: 'standard', variant: '43115057741912',
    anchors: ['#a93425', '#e9c58e', '#a93425'], shells: ['#943e31', '#923e38'], layout: 'mid',
    photo: cdn + 'files/MCBLBDL-HPOTT.jpg?v=1755740949' },
  genim: { name: "Genshin Impact Liyue", bundle: 'standard', variant: '42931306430552',
    anchors: ['#d8c196'], shells: ['#edd49c', '#82644a'], layout: 'mid',
    photo: cdn + 'files/MCBLBDL-GENIM.jpg?v=1750056915' },
  jinxx: { name: "Jinx", bundle: 'standard', variant: '42277440487512',
    anchors: ['#bb2573'], shells: ['#252932', '#252932'], layout: 'normal',
    photo: cdn + 'files/MCBLBDL-JINXX.jpg?v=1726815463' },
  akatsuki: { name: "Akatsuki", bundle: 'standard', variant: '41928255635544',
    anchors: ['#af2125', '#242426', '#ddddda'], shells: ['#232324', '#232324'], layout: 'normal',
    photo: cdn + 'files/MCBLBDL-AKATSUKI.jpg?v=1718769275' },
  batmn: { name: "Dark Knight", bundle: 'standard', variant: '42698547200088',
    anchors: ['#252527'], shells: ['#2c2e30', '#262628'], layout: 'normal',
    photo: cdn + 'files/MCBLBDL-BATMN.png?v=1741309694' },
  t1gam: { name: "T1", bundle: 'standard', variant: '43137973551192',
    anchors: ['#ececec'], shells: ['#a5292d', '#a5292d'], layout: 'narrow',
    photo: cdn + 'files/t1-cmb.png?v=1755679698' },
  swars: { name: "Star Wars", bundle: 'standard', variant: '42816144408664',
    anchors: ['#bababd'], shells: ['#e5e6ea', '#333335'], layout: 'star',
    photo: cdn + 'files/MCBLBDL-SWARS.jpg?v=1744854730' },
  whfor: { name: "Warhammer 40,000", bundle: 'standard', variant: '42866149228632',
    anchors: ['#a4a5a5'], shells: ['#343438', '#363336'], layout: 'normal',
    photo: cdn + 'files/MCBLBDL-WHFOR.jpg?v=1747288838' },
  msgun: { name: "Mobile Suit Gundam", bundle: 'standard', variant: '42646249865304',
    anchors: ['#eeeeee'], shells: ['#ececec', '#952c22'], layout: 'normal',
    photo: cdn + 'files/MSG_Accessories_Set_v003b.png?v=1740972307' },
  valorant: { name: "VALORANT", bundle: 'standard', variant: '40136995045464',
    anchors: ['#bc262a'], shells: ['#e9484c', '#292832'], layout: 'normal',
    photo: cdn + 'products/MCBLBDL-VALORANT.jpg?v=1666316064' },
  cp2077: { name: "Cyberpunk 2077", bundle: 'standard', variant: '40005633835096',
    anchors: ['#e1e1e1'], shells: ['#303030', '#e9d639'], layout: 'normal',
    photo: cdn + 'products/MCBLBDL-CP2077.jpg?v=1663054663' },
  acreed: { name: "Assassin's Creed", bundle: 'standard', variant: '39977174925400',
    anchors: ['#e3e3e3'], shells: ['#dedede', '#dedede'], layout: 'normal',
    photo: cdn + 'products/MCBLBDL-ACREED.jpg?v=1657690580' },
  cloud: { name: "Cloud9", bundle: 'standard', variant: '42698547069016',
    anchors: ['#eeeeee'], shells: ['#212123', '#29292b'], layout: 'normal',
    photo: cdn + 'files/MCBLBDL-CLOUD.png?v=1741309657' },
  secrt: { name: "Team Secret", bundle: 'standard', variant: '42698547167320',
    anchors: ['#eeeeee'], shells: ['#e7e7e7', '#333337'], layout: 'normal',
    photo: cdn + 'files/MCBLBDL-SECRT.png?v=1741309673' },
  atlmb: { name: "Automobili Lamborghini", bundle: 'xl', variant: '42023851491416',
    anchors: ['#ab211e', '#286834', '#e6e6e6'], shells: ['#232326', '#232326'], layout: 'normal',
    photo: cdn + 'files/MCBLBDL-ATLMB_95ce113c-43dd-4d4a-aa18-7266fa5d3629.jpg?v=1721123086' },
} as const;
export type CableThemeId = keyof typeof cableThemes;
export type CableTheme = typeof cableThemes[CableThemeId];

export function themeFor(id: unknown, size: CableBundle) {
  if (typeof id !== 'string' || !Object.hasOwn(cableThemes,id)) return undefined;
  const theme = cableThemes[id as CableThemeId];
  return theme.bundle === size ? theme : undefined;
}
