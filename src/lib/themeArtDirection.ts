import type { HolidayMotif, HolidayRouteKey, HolidayTheme } from './holidayTheme';
import {
  getThemeConcept,
  type BannerFrameStyle,
  type CanvasPatternKind,
  type InputVisualStyle,
  type NavChromeStyle,
  type NavPosition,
  type ThemeOrnamentKind,
} from './themeConcepts';

export type ThemeLayoutArchetype =
  | 'kinetic-countdown'
  | 'floral-tribute'
  | 'archway-zen'
  | 'bold-ticker-zine'
  | 'editorial-poster'
  | 'frost-stage'
  | 'maritime-horizon'
  | 'minimal-studio';

export type MascotAnchorPosition =
  | 'left-peek'
  | 'top-right-overhang'
  | 'bottom-left-anchor'
  | 'diagonal-soar'
  | 'right-editorial-frame'
  | 'left-editorial-frame'
  | 'floating-duo'
  | 'horizon-sail'
  | 'bottom-right-anchor';

export type MotionMood = 'energetic' | 'serene' | 'editorial' | 'playful' | 'bold';

/**
 * Strictly LEFT or TOP navigation modes — right-side navigation is never allowed.
 */
export type ShellLayoutMode =
  | 'left-rail'
  | 'top-zine'
  | 'editorial-light'
  | 'left-arch'
  | 'floating-glass'
  | 'soft-linen-rail'
  | 'cockpit-dark-header'
  | 'top-horizon';

export interface ThemeArtDirection {
  /** Unique per-motif concept title (never a shared group name) */
  conceptName: string;
  conceptTagline: string;
  /** Strictly 'left' or 'top' */
  navPosition: NavPosition;
  navChrome: NavChromeStyle;
  bannerFrame: BannerFrameStyle;
  canvasPattern: CanvasPatternKind;
  ornamentKind: ThemeOrnamentKind;
  inputStyle: InputVisualStyle;
  loginMirrored: boolean;
  angleDeg: number;
  /** Derived layout compatibility tokens */
  archetype: ThemeLayoutArchetype;
  archetypeLabel: string;
  shellLayout: ShellLayoutMode;
  mascotAnchor: MascotAnchorPosition;
  mascotAnchorLabel: string;
  mascotAnimClass: string;
  mascotScaleClass: string;
  secondaryMascotSrc?: string;
  motionMood: MotionMood;
  surfaceFlavor: string;
  accentWash: string;
  taglinePrefix: string;
  footerStyle: 'convoy' | 'editorial' | 'serene' | 'wave' | 'spark' | 'floral';
}

export interface LiveTrendBrief {
  motif: string;
  dateISO: string;
  aestheticName: string;
  trendSummary: string;
  headlineTwist: string;
  vibeKeywords: string[];
  socialHashtags: string[];
  motionMood: MotionMood;
  layoutHint?: ThemeLayoutArchetype;
  accentHex?: string;
  sources: Array<{ url: string; title?: string }>;
  isLive: boolean;
  providerLabel: string;
  fetchedAt: string;
  errorNote?: string;
}

export const ANCHOR_LABELS: Record<MascotAnchorPosition, string> = {
  'left-peek': 'Mengintip Sisi Kiri',
  'top-right-overhang': 'Sudut Kanan Atas',
  'bottom-left-anchor': 'Dasar Kiri',
  'diagonal-soar': 'Lintasan Diagonal Atas',
  'right-editorial-frame': 'Bingkai Kanan',
  'left-editorial-frame': 'Bingkai Kiri',
  'floating-duo': 'Duo Melayang',
  'horizon-sail': 'Garis Cakrawala',
  'bottom-right-anchor': 'Dasar Kanan',
};

const HARI_IBU_TRIBUTES = [
  'Selamat Hari Ibu! Terima kasih atas doa yang tak pernah putus dan langkah kuat yang selalu menemani setiap perjalanan kami.',
  'Di balik setiap paket yang tiba selamat dan setiap usaha yang tumbuh, ada doa tulus seorang ibu. Selamat Hari Ibu.',
  'Untuk semua ibu hebat — di rumah maupun di garda terdepan karya — sehat selalu, bahagia selalu, dan terus bersinar.',
  'Ibu adalah rumah pertama dan sumber tenang terbaik. Hari ini dan seterusnya, terima kasih tak terhingga untukmu.',
];

export function getHariIbuTributes(): string[] {
  return HARI_IBU_TRIBUTES;
}

const VALID_ARCHETYPES = new Set<ThemeLayoutArchetype>([
  'kinetic-countdown',
  'floral-tribute',
  'archway-zen',
  'bold-ticker-zine',
  'editorial-poster',
  'frost-stage',
  'maritime-horizon',
  'minimal-studio',
]);

export function sanitizeLayoutArchetype(value: unknown): ThemeLayoutArchetype | undefined {
  if (typeof value === 'string' && VALID_ARCHETYPES.has(value as ThemeLayoutArchetype)) {
    return value as ThemeLayoutArchetype;
  }
  return undefined;
}

function mapChromeToShell(navPosition: NavPosition, navChrome: NavChromeStyle): ShellLayoutMode {
  if (navPosition === 'top') {
    if (navChrome === 'wave-horizon-deck' || navChrome === 'coastal-compass-bar' || navChrome === 'ribbon-top-bar') {
      return 'top-horizon';
    }
    return 'top-zine';
  }
  switch (navChrome) {
    case 'broadsheet-index':
      return 'editorial-light';
    case 'arch-lantern-rail':
    case 'heritage-spine':
      return 'left-arch';
    case 'frosted-capsule':
      return 'floating-glass';
    case 'linen-letter':
    case 'botanical-frame':
      return 'soft-linen-rail';
    case 'obsidian-cockpit':
    case 'blueprint-grid-bar':
    case 'command-strip':
      return 'cockpit-dark-header';
    default:
      return 'left-rail';
  }
}

function mapBannerFrameToArchetype(frame: BannerFrameStyle): ThemeLayoutArchetype {
  switch (frame) {
    case 'offset-zine':
    case 'ticket-notch':
    case 'poster-band':
      return 'bold-ticker-zine';
    case 'framed-letter':
    case 'arched-top':
      return 'floral-tribute';
    case 'arch-frame':
    case 'double-border':
      return 'archway-zen';
    case 'diagonal-energy':
    case 'corner-cut':
      return 'kinetic-countdown';
    case 'editorial-split':
    case 'editorial-left':
    case 'minimal-rule':
      return 'editorial-poster';
    case 'frosted-stage':
      return 'frost-stage';
    case 'panoramic-wave':
      return 'maritime-horizon';
    default:
      return 'minimal-studio';
  }
}

const ROUTE_PLACEMENT_SHIFT: Partial<Record<HolidayRouteKey, MascotAnchorPosition>> = {
  utang: 'left-peek',
  sub_agen: 'bottom-left-anchor',
  daily: 'horizon-sail',
  monthly: 'diagonal-soar',
  corporate: 'right-editorial-frame',
  cod: 'top-right-overhang',
  khusus: 'left-editorial-frame',
  brankas: 'bottom-right-anchor',
};

export function resolveThemeArtDirection(
  theme: HolidayTheme,
  route: HolidayRouteKey = 'dashboard',
  trendOverride?: LiveTrendBrief | null
): ThemeArtDirection {
  const concept = getThemeConcept(theme.motif);
  const isPrimaryRoute = route === 'dashboard' || route === 'annual';
  const mascotAnchor = isPrimaryRoute
    ? concept.mascotPlacement
    : (ROUTE_PLACEMENT_SHIFT[route] ?? concept.mascotPlacement);

  const shellLayout = mapChromeToShell(concept.navPosition, concept.navChrome);
  const archetype = mapBannerFrameToArchetype(concept.bannerFrame);

  return {
    conceptName: concept.conceptName,
    conceptTagline: concept.conceptTagline,
    navPosition: concept.navPosition,
    navChrome: concept.navChrome,
    bannerFrame: concept.bannerFrame,
    canvasPattern: concept.canvasPattern,
    ornamentKind: concept.ornamentKind,
    inputStyle: concept.inputStyle,
    loginMirrored: Boolean(concept.loginMirrored),
    angleDeg: concept.angleDeg ?? 0,
    archetype,
    archetypeLabel: concept.conceptName,
    shellLayout,
    mascotAnchor,
    mascotAnchorLabel: ANCHOR_LABELS[mascotAnchor],
    mascotAnimClass: concept.mascotAnimClass,
    mascotScaleClass: concept.mascotScaleClass,
    secondaryMascotSrc: concept.secondaryMascotSrc,
    motionMood: trendOverride?.motionMood || concept.motionMood,
    surfaceFlavor: trendOverride?.aestheticName || concept.conceptName,
    accentWash: concept.accentWash,
    taglinePrefix: concept.taglinePrefix,
    footerStyle: concept.footerStyle,
  };
}

/**
 * Honest curated fallback trend cues (clearly labeled as curated reference, never fake live search).
 */
export function buildCuratedFallbackTrend(theme: HolidayTheme, dateISO: string): LiveTrendBrief {
  const concept = getThemeConcept(theme.motif);
  const nowIso = new Date().toISOString();

  if (theme.motif === 'hariibu') {
    return {
      motif: theme.motif,
      dateISO,
      aestheticName: concept.conceptName,
      trendSummary:
        'Tren ucapan Hari Ibu di media sosial menonjolkan tipografi hangat bergaya editorial surat pribadi, nuansa blush-rose & krem lembut, serta pesan tulus yang mudah dibagikan.',
      headlineTwist: 'Untuk Sosok Pertama yang Mengajarkan Arti Tulus',
      vibeKeywords: ['Warm Rose', 'Handwritten Note', 'Editorial Tribute', 'Soft Gold'],
      socialHashtags: ['#HariIbu', '#TerimaKasihIbu', '#KisahIbuHebat', '#TIKIPLW'],
      motionMood: concept.motionMood,
      accentHex: '#F9A8D4',
      sources: [],
      isLive: false,
      providerLabel: 'Referensi Terkurasi',
      fetchedAt: nowIso,
    };
  }

  return {
    motif: theme.motif,
    dateISO,
    aestheticName: concept.conceptName,
    trendSummary: concept.conceptTagline,
    headlineTwist: theme.title,
    vibeKeywords: [
      concept.navPosition === 'top' ? 'Navigasi Atas' : 'Navigasi Kiri',
      concept.canvasPattern.replace(/-/g, ' '),
      concept.inputStyle.replace(/-/g, ' '),
    ],
    socialHashtags: [`#${theme.motif}`, '#TIKIPLW'],
    motionMood: concept.motionMood,
    accentHex: theme.palette.primary,
    sources: [],
    isLive: false,
    providerLabel: 'Referensi Terkurasi',
    fetchedAt: nowIso,
  };
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function darkenRgb([r, g, b]: [number, number, number], factor: number): string {
  const d = (v: number) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return `rgb(${d(r)}, ${d(g)}, ${d(b)})`;
}

function rgba([r, g, b]: [number, number, number], alpha: number): string {
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Applies the active theme's unique concept tokens (colors, fonts, canvas pattern, input style,
 * card silhouette, and navigation position) as CSS variables & attributes on <html>.
 */
export function applyDocumentThemeVars(theme: HolidayTheme | null): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (!theme) {
    root.removeAttribute('data-theme-archetype');
    root.removeAttribute('data-theme-shell');
    root.removeAttribute('data-theme-motif');
    root.removeAttribute('data-theme-nav');
    root.removeAttribute('data-theme-chrome');
    root.removeAttribute('data-theme-banner');
    root.removeAttribute('data-theme-pattern');
    root.removeAttribute('data-theme-input');
    return;
  }

  const concept = getThemeConcept(theme.motif);
  const art = resolveThemeArtDirection(theme);

  const rawHex = theme.palette.accent || '#0040C0';
  const rgb = hexToRgb(rawHex) ?? [0, 64, 192];
  const luminance = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  const safeAccent = luminance > 0.58 ? darkenRgb(rgb, 0.56) : rawHex;
  const safeHover = luminance > 0.58 ? darkenRgb(rgb, 0.44) : darkenRgb(rgb, 0.8);
  const primaryRgb = hexToRgb(theme.palette.primary) ?? rgb;

  root.setAttribute('data-theme-archetype', art.archetype);
  root.setAttribute('data-theme-shell', art.shellLayout);
  root.setAttribute('data-theme-motif', theme.motif);
  root.setAttribute('data-theme-nav', concept.navPosition);
  root.setAttribute('data-theme-chrome', concept.navChrome);
  root.setAttribute('data-theme-banner', concept.bannerFrame);
  root.setAttribute('data-theme-pattern', concept.canvasPattern);
  root.setAttribute('data-theme-input', concept.inputStyle);

  root.style.setProperty('--tiki-accent', safeAccent);
  root.style.setProperty('--tiki-accent-hover', safeHover);
  root.style.setProperty('--tiki-primary', theme.palette.primary);
  root.style.setProperty('--tiki-primary-soft', rgba(primaryRgb, 0.14));
  root.style.setProperty('--tiki-accent-soft', rgba(rgb, 0.08));
  root.style.setProperty('--tiki-accent-tint', rgba(rgb, 0.14));
  root.style.setProperty('--tiki-accent-border', rgba(rgb, 0.28));
  root.style.setProperty(
    '--tiki-accent-ink-border',
    concept.inputStyle === 'brutal' ? '#0f172a' : rgba(rgb, 0.3)
  );
  root.style.setProperty('--tiki-accent-ring', rgba(rgb, 0.24));
  root.style.setProperty(
    '--tiki-input-bg',
    concept.inputStyle === 'underline'
      ? 'transparent'
      : concept.inputStyle === 'brutal'
        ? '#FFFFFF'
        : concept.inputStyle === 'soft-tint'
          ? rgba(rgb, 0.055)
          : '#FFFFFF'
  );
  root.style.setProperty('--tiki-input-radius', concept.inputRadius);
  root.style.setProperty(
    '--tiki-input-border-w',
    concept.inputStyle === 'underline' ? '0px' : concept.inputStyle === 'brutal' ? '2px' : '1px'
  );
  root.style.setProperty('--tiki-card-radius', concept.cardRadius);
  root.style.setProperty('--tiki-card-border-w', concept.cardBorderW);
  root.style.setProperty('--tiki-card-bg', concept.cardBg);
  root.style.setProperty('--tiki-btn-radius', concept.btnRadius);
  root.style.setProperty('--tiki-card-shadow', concept.cardShadow);
  root.style.setProperty('--tiki-canvas-bg', concept.canvasBg);
  root.style.setProperty('--tiki-font-display', concept.fontDisplay);
  root.style.setProperty('--tiki-font-body', concept.fontBody);
  root.style.setProperty('--tiki-font-data', concept.fontData);
}

export function getThemeConceptByMotif(motif: HolidayMotif) {
  return getThemeConcept(motif);
}
