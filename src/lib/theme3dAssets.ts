import type { HolidayRouteKey } from './holidayTheme';
import type { WelcomeSceneId } from './welcomeThemeDirector';

export interface Theme3dAsset {
  key: string;
  src: string;
  alt: string;
  bannerClass?: string;
  welcomeClass?: string;
}

const P = (slug: string) => `/assets/theme3d/theme3d_${slug}.png?v=3`;

/** Complete studio library of 28 TRUE transparent 3D PNG stickers (zero black boxes!) */
export const STICKER_3D = {
  // Original 18
  natal:           { key: 'natal',            src: P('natal'),            alt: 'Pohon Natal 3D' },
  lebaran:         { key: 'lebaran',          src: P('lebaran'),          alt: 'Ketupat Lebaran 3D' },
  quran:           { key: 'quran',            src: P('quran'),            alt: "Al-Qur'an 3D" },
  ramadhanAwal:    { key: 'ramadhan_awal',    src: P('ramadhan_awal'),    alt: 'Hilal dan Lentera 3D' },
  ramadhanMid:     { key: 'ramadhan_mid',     src: P('ramadhan_mid'),     alt: 'Karavan Unta Gurun 3D' },
  imlek:           { key: 'imlek',            src: P('imlek'),            alt: 'Lampion Imlek 3D' },
  hutri:           { key: 'hutri',            src: P('hutri'),            alt: 'Pita Merah Putih 3D' },
  newyear:         { key: 'newyear',          src: P('newyear'),          alt: 'Medali Waktu 3D' },
  hariibu:         { key: 'hariibu',          src: P('hariibu'),          alt: 'Buket Mawar 3D' },
  waisak:          { key: 'waisak',           src: P('waisak'),           alt: 'Lampion Teratai 3D' },
  nyepi:           { key: 'nyepi',            src: P('nyepi'),            alt: 'Candi Bentar 3D' },
  hutTiki:         { key: 'hut_tiki',         src: P('hut_tiki'),         alt: 'Pita Kecepatan TIKI 3D' },
  iduladha:        { key: 'iduladha',         src: P('iduladha'),         alt: "Ka'bah Emas 3D" },
  maulid:          { key: 'maulid',           src: P('maulid'),           alt: 'Lentera Fanous 3D' },
  pancasila:       { key: 'pancasila',        src: P('pancasila'),        alt: 'Perisai Bintang Emas 3D' },
  guru:            { key: 'guru',             src: P('guru'),             alt: 'Buku dan Pena Emas 3D' },
  paskah:          { key: 'paskah',           src: P('paskah'),           alt: 'Telur Paskah dan Lili 3D' },
  maritime:        { key: 'maritime',         src: P('maritime'),         alt: 'Kapal Kaca Safir 3D' },
  // New 10 complementary Pixar-grade 3D props
  santaSleigh:     { key: 'santa_sleigh',     src: P('santa_sleigh'),     alt: 'Kereta Santa dan Rusa 3D' },
  monasFireworks:  { key: 'monas_fireworks',  src: P('monas_fireworks'),  alt: 'Monas dan Kembang Api 3D' },
  mosqueDome:      { key: 'mosque_dome',      src: P('mosque_dome'),      alt: 'Kubah Masjid Marmer 3D' },
  bedugDates:      { key: 'bedug_dates',      src: P('bedug_dates'),      alt: 'Bedug dan Kurma 3D' },
  dragonAngpao:    { key: 'dragon_angpao',    src: P('dragon_angpao'),    alt: 'Naga Emas dan Angpao 3D' },
  brassGlobe:      { key: 'brass_globe',      src: P('brass_globe'),      alt: 'Globe Kuningan dan Buku 3D' },
  pearlOrchid:     { key: 'pearl_orchid',     src: P('pearl_orchid'),     alt: 'Anggrek Mutiara 3D' },
  goldenTorch:     { key: 'golden_torch',     src: P('golden_torch'),     alt: 'Obor Abadi Emas 3D' },
  brassCompass:    { key: 'brass_compass',    src: P('brass_compass'),    alt: 'Kompas Bahari Safir 3D' },
  christmasWreath: { key: 'christmas_wreath', src: P('christmas_wreath'), alt: 'Karangan Bunga Natal 3D' },
} as const;

export type Sticker3dKey = keyof typeof STICKER_3D;

/**
 * STRICT 1-TO-1 EXCLUSIVE SLOT REGISTRY.
 * Every single one of the 28 transparent 3D PNG stickers appears in
 * EXACTLY ONE (sceneId:route) combination across the ENTIRE app.
 * Zero reuse across menus! Zero reuse across themes!
 *
 * Every other (sceneId:route) renders a unique, richly layered procedural
 * studio illustration generated deterministically by ProceduralMenuArtwork.
 */
const EXCLUSIVE_3D_SLOTS: Record<string, Sticker3dKey> = {
  // Christian — 3 unique Christmas pieces strictly on Natal only
  'natal:dashboard':         'natal',
  'natal:daily':             'santaSleigh',
  'natal:brankas':           'christmasWreath',
  'paskah:dashboard':        'paskah',

  // Islamic — 6 distinct sacred pieces, each used ONCE across the whole app
  'ramadhan_awal:dashboard': 'ramadhanAwal',
  'ramadhan_mid:dashboard':  'ramadhanMid',
  'nuzulul_quran:dashboard': 'quran',
  'lebaran:dashboard':       'lebaran',
  'lebaran:daily':           'bedugDates',
  'iduladha:dashboard':      'iduladha',
  'islami:dashboard':        'mosqueDome',
  'maulid:dashboard':        'maulid',

  // Cultural & heritage
  'imlek:dashboard':         'imlek',
  'imlek:daily':             'dragonAngpao',
  'nyepi:dashboard':         'nyepi',
  'waisak:dashboard':        'waisak',

  // National & TIKI — Monas ONLY on HUT RI Dasbor, Pita TIKI ONLY on HUT TIKI Dasbor!
  'hutri:dashboard':         'monasFireworks',
  'hutri:daily':             'hutri',
  'hut_tiki:dashboard':      'hutTiki',
  'pancasila:dashboard':     'pancasila',
  'pahlawan:dashboard':      'goldenTorch',
  'newyear:dashboard':       'newyear',

  // Family, education & maritime
  'hariibu:dashboard':       'hariibu',
  'kartini:dashboard':       'pearlOrchid',
  'guru:dashboard':          'guru',
  'buku:dashboard':          'brassGlobe',
  'darmasamudra:dashboard':  'maritime',
  'mar_nusantara:dashboard': 'brassCompass',
};

/**
 * Returns the EXCLUSIVE 3D sticker owned solely by (sceneId, route),
 * or null so the UI renders a 100% unique procedural artwork instead.
 * Never recycles a 3D sticker across another menu or another theme.
 */
export function getExclusive3dAsset(
  sceneId: WelcomeSceneId | 'maritime' | 'generic',
  route: HolidayRouteKey = 'dashboard',
): Theme3dAsset | null {
  if (sceneId === 'generic') return null;
  const resolved: WelcomeSceneId = sceneId === 'maritime' ? 'darmasamudra' : sceneId;
  const key = EXCLUSIVE_3D_SLOTS[`${resolved}:${route}`];
  if (!key) return null;
  const item = STICKER_3D[key];
  return { key: item.key, src: item.src, alt: item.alt };
}

/**
 * Backwards-compatible wrapper that strictly enforces 1-to-1 uniqueness:
 * only returns a primary asset if THIS exact (sceneId, route) owns it exclusively.
 */
export function getTheme3dPairForRoute(
  sceneId: WelcomeSceneId | 'maritime' | 'generic',
  route: HolidayRouteKey = 'dashboard',
): { primary: Theme3dAsset; secondary: Theme3dAsset | null; tertiary: Theme3dAsset | null } | null {
  const primary = getExclusive3dAsset(sceneId, route);
  if (!primary) return null;
  return { primary, secondary: null, tertiary: null };
}

export function getTheme3dAsset(sceneId: WelcomeSceneId | 'maritime' | 'generic'): Theme3dAsset | null {
  return getExclusive3dAsset(sceneId, 'dashboard');
}

export function getTheme3dAssetForRoute(
  sceneId: WelcomeSceneId | 'maritime' | 'generic',
  route: HolidayRouteKey = 'dashboard',
): Theme3dAsset | null {
  return getExclusive3dAsset(sceneId, route);
}
