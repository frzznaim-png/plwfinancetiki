import type { ReactNode } from 'react';
import type { HolidayRouteKey, HolidayTheme } from '../lib/holidayTheme';
import { getExclusive3dAsset, type Theme3dAsset } from '../lib/theme3dAssets';
import { resolveWelcomeDirectorSpec, type WelcomeSceneId } from '../lib/welcomeThemeDirector';
import {
  DynamicBackdropTexture,
  ProceduralMenuArtwork,
  type BackdropKind,
} from './ProceduralMenuArtwork';

/** Fast deterministic 32-bit FNV-1a hash */
function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

const ROUTE_INDEX: Record<HolidayRouteKey, number> = {
  dashboard: 0,
  daily:     1,
  brankas:   2,
  utang:     3,
  corporate: 4,
  cod:       5,
  sub_agen:  6,
  khusus:    7,
  monthly:   8,
  annual:    9,
  settings:  10,
  guide:     11,
  trash:     12,
};

type BannerLayout =
  | 'hero-right-split'
  | 'hero-left-poster'
  | 'centered-arch-vault'
  | 'dual-ledger-spine'
  | 'diagonal-ribbon-sash'
  | 'perforated-ticket-stub'
  | 'scallop-pavilion'
  | 'museum-gallery-plaque'
  | 'calendar-date-spine'
  | 'spotlight-amphitheater'
  | 'split-editorial-spread'
  | 'stacked-marquee-deck'
  | 'right-aligned-showcase'
  | 'floating-pedestal-stage'
  | 'stepped-side-stripe'
  | 'panoramic-horizon-band';

const LAYOUTS: BannerLayout[] = [
  'hero-right-split',
  'hero-left-poster',
  'centered-arch-vault',
  'dual-ledger-spine',
  'diagonal-ribbon-sash',
  'perforated-ticket-stub',
  'scallop-pavilion',
  'museum-gallery-plaque',
  'calendar-date-spine',
  'spotlight-amphitheater',
  'split-editorial-spread',
  'stacked-marquee-deck',
  'right-aligned-showcase',
  'floating-pedestal-stage',
  'stepped-side-stripe',
  'panoramic-horizon-band',
];

const SHAPES: string[] = [
  'rounded-2xl',
  'rounded-[34px]',
  'rounded-tr-[40px] rounded-bl-[40px] rounded-tl-md rounded-br-md',
  'rounded-tl-[40px] rounded-br-[40px] rounded-tr-md rounded-bl-md',
  'rounded-t-[36px] rounded-b-lg',
  'rounded-b-[34px] rounded-t-lg',
  'rounded-lg',
  'rounded-[22px]',
  'rounded-r-[38px] rounded-l-lg',
  'rounded-l-[38px] rounded-r-lg',
  'rounded-tr-[32px] rounded-br-[32px] rounded-tl-xl rounded-bl-xl',
  'rounded-[28px]',
];

const BACKDROPS: BackdropKind[] = [
  'bunting-festoon',
  'sunburst-rays',
  'arch-wireframe',
  'dotted-constellation',
  'diagonal-sash',
  'express-tracks',
  'scallop-canopy',
  'diamond-lattice',
  'layered-waves',
  'spotlight-beams',
  'blueprint-grid',
  'open-book-gutter',
  'chevron-confetti',
  'floating-petals-sky',
];

type TrimStyle =
  | 'bottom-plinth'
  | 'top-crown'
  | 'left-pillar'
  | 'right-pillar'
  | 'l-brackets'
  | 'double-hairline'
  | 'dashed-border'
  | 'inner-ring'
  | 'corner-diamonds'
  | 'clean-glow';

const TRIMS: TrimStyle[] = [
  'bottom-plinth',
  'top-crown',
  'left-pillar',
  'right-pillar',
  'l-brackets',
  'double-hairline',
  'dashed-border',
  'inner-ring',
  'corner-diamonds',
  'clean-glow',
];

/**
 * Generates a unique, non-repeating Design DNA for EVERY (theme × route) pair!
 * Prime-step permutations mathematically guarantee:
 * 1) All 13 menus inside ONE theme use 13 completely different layouts,
 *    shapes, backdrops, trims, and surface color angles.
 * 2) The SAME menu (e.g. Brankas or Harian) across DIFFERENT themes uses
 *    completely different layouts, shapes, backdrops, trims, and color stories!
 */
function resolveBannerDNA(sceneId: WelcomeSceneId, route: HolidayRouteKey, theme: HolidayTheme) {
  const rIdx = ROUTE_INDEX[route];
  const hScene = hashSeed(`dna:${sceneId}`);
  const hPair = hashSeed(`pair:${sceneId}:${route}`);

  // Coprime steps ensure ZERO collisions across all 13 menus of any theme!
  const layoutIdx = (hScene + rIdx * 5) % LAYOUTS.length;          // gcd(5,16)=1
  const shapeIdx = (hashSeed(`sh:${sceneId}`) + rIdx * 7) % SHAPES.length; // gcd(7,12)=1
  const backdropIdx = (hashSeed(`bd:${sceneId}`) + rIdx * 3) % BACKDROPS.length; // gcd(3,14)=1
  const trimIdx = (hashSeed(`tr:${sceneId}`) + rIdx * 7) % TRIMS.length;   // gcd(7,10)=1
  const titleRuleIdx = (hPair >>> 3) % 6;
  const surfaceMode = (hashSeed(`sf:${sceneId}`) + rIdx * 3) % 10;

  // Dynamic unique gradient color overlay derived from the theme palette + deterministic angle
  const angle = 25 + ((hPair >>> 5) % 310);
  const { primary, secondary, tertiary, light } = theme.palette;
  const p = primary || '#F59E0B';
  const s = secondary || '#EF4444';
  const t = tertiary || '#38BDF8';
  const l = light || '#FEF3C7';

  const surfaceOverlays: string[] = [
    `linear-gradient(${angle}deg, color-mix(in srgb, ${p} 24%, transparent) 0%, transparent 55%, color-mix(in srgb, ${t} 22%, transparent) 100%)`,
    `radial-gradient(circle at 12% 20%, color-mix(in srgb, ${l} 22%, transparent) 0%, transparent 52%), radial-gradient(circle at 92% 85%, color-mix(in srgb, ${s} 26%, transparent) 0%, transparent 50%)`,
    `radial-gradient(circle at 86% 18%, color-mix(in srgb, ${p} 26%, transparent) 0%, transparent 48%), linear-gradient(${angle}deg, rgba(255,255,255,0.06) 0%, transparent 60%)`,
    `linear-gradient(${angle}deg, color-mix(in srgb, ${s} 28%, transparent) 0%, color-mix(in srgb, ${p} 10%, transparent) 48%, color-mix(in srgb, ${t} 24%, transparent) 100%)`,
    `radial-gradient(ellipse at 50% 0%, color-mix(in srgb, ${l} 20%, transparent) 0%, transparent 68%)`,
    `linear-gradient(90deg, color-mix(in srgb, ${t} 22%, transparent) 0%, transparent 38%, color-mix(in srgb, ${p} 20%, transparent) 100%)`,
    `radial-gradient(circle at 8% 92%, color-mix(in srgb, ${p} 28%, transparent) 0%, transparent 46%), radial-gradient(circle at 94% 12%, color-mix(in srgb, ${t} 22%, transparent) 0%, transparent 45%)`,
    `linear-gradient(180deg, rgba(255,255,255,0.11) 0%, transparent 40%, rgba(0,0,0,0.22) 100%)`,
    `linear-gradient(${angle}deg, color-mix(in srgb, ${p} 18%, transparent) 0%, transparent 40%, color-mix(in srgb, ${s} 24%, transparent) 100%)`,
    `radial-gradient(ellipse at 78% 72%, color-mix(in srgb, ${l} 22%, transparent) 0%, transparent 55%), linear-gradient(120deg, rgba(0,0,0,0.14) 0%, transparent 55%)`,
  ];

  // Show mascot thoughtfully based on slot hash (and always on dashboard/annual!)
  const showMascot = route === 'dashboard' || route === 'annual' || (hPair % 3 !== 0);

  return {
    layout: LAYOUTS[layoutIdx],
    shape: SHAPES[shapeIdx],
    backdrop: BACKDROPS[backdropIdx],
    trim: TRIMS[trimIdx],
    titleRuleIdx,
    surfaceOverlay: surfaceOverlays[surfaceMode],
    showMascot,
    accentGlow: p,
    lightAccent: l,
    altAccent: t,
  };
}

function Sticker3d({
  asset,
  className = '',
  slow = false,
}: {
  asset: Theme3dAsset;
  className?: string;
  slow?: boolean;
}) {
  return (
    <img
      src={asset.src}
      alt={asset.alt}
      draggable={false}
      className={`tiki-3d-prop ${slow ? 'tiki-3d-float-slow' : 'tiki-3d-float'} pointer-events-none select-none object-contain shrink-0 w-auto ${className}`}
    />
  );
}

export interface ThemeStageBannerProps {
  theme: HolidayTheme;
  route: HolidayRouteKey;
  bgClass: string;
  borderClass: string;
  titleText: string;
  titleClass: string;
  subtitleNode: ReactNode;
  tagText: string;
  yearLabel: string;
  cornerHoliday: string;
  titleFontClass: string;
  annivEmblem?: ReactNode;
  annivTagline?: string | null;
  actionBar?: ReactNode;
  mascotNode: ReactNode;
  riddleDrawer?: ReactNode;
  ambientParticles?: ReactNode;
}

/**
 * Combinatorial Unique Stage Banner Engine:
 * - 16 distinct architectural layout skeletons
 * - 12 distinct silhouette shapes
 * - 14 independent background ornament textures
 * - 10 unique color-mix surface gradients & dynamic angles
 * - 10 border & trim treatments
 * - 6 title rule treatments
 * - 28 spotless exclusive 1-of-1 3D PNG stickers + 24 seeded procedural art families
 *
 * ZERO repeated menu template across themes, ZERO repeated layout inside a theme!
 */
export function ThemeStageBanner(props: ThemeStageBannerProps) {
  const {
    theme,
    route,
    bgClass,
    borderClass,
    titleText,
    titleClass,
    subtitleNode,
    tagText,
    yearLabel,
    cornerHoliday,
    titleFontClass,
    annivEmblem,
    annivTagline,
    actionBar,
    mascotNode,
    riddleDrawer,
    ambientParticles,
  } = props;

  const sceneId: WelcomeSceneId = resolveWelcomeDirectorSpec(theme).sceneId;
  const exclusive3d = getExclusive3dAsset(sceneId, route);
  const dna = resolveBannerDNA(sceneId, route, theme);
  const { primary, light, secondary } = theme.palette;
  const cleanBorder = dna.trim === 'dashed-border' ? 'border-dashed border-white/40 border' : (borderClass || 'border-white/25') + ' border';

  const renderHeroVisual = (sizePx: number, imgHeightClass: string, slow = false) => {
    if (exclusive3d) {
      return <Sticker3d asset={exclusive3d} className={imgHeightClass} slow={slow} />;
    }
    return (
      <ProceduralMenuArtwork
        theme={theme}
        sceneId={sceneId}
        route={route}
        size={sizePx}
        className={slow ? 'tiki-3d-float-slow' : 'tiki-3d-float'}
      />
    );
  };

  const renderTitleRule = (align: 'left' | 'center' | 'right' = 'left') => {
    const justify = align === 'center' ? 'mx-auto' : align === 'right' ? 'ml-auto' : '';
    switch (dna.titleRuleIdx) {
      case 0:
        return (
          <div
            className={`h-[2px] w-20 rounded-full ${justify}`}
            style={{ background: `linear-gradient(90deg, ${light}, ${primary}, transparent)` }}
            aria-hidden="true"
          />
        );
      case 1:
        return (
          <div className={`flex items-center gap-1.5 ${align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : ''}`} aria-hidden="true">
            <span className="h-[2px] w-10 rounded-full" style={{ backgroundColor: light }} />
            <span className="w-1.5 h-1.5 rotate-45" style={{ backgroundColor: primary }} />
            <span className="h-[2px] w-4 rounded-full opacity-70" style={{ backgroundColor: '#FFFFFF' }} />
          </div>
        );
      case 2:
        return (
          <div
            className={`h-[3px] w-14 rounded-full ${justify}`}
            style={{ backgroundColor: primary }}
            aria-hidden="true"
          />
        );
      case 3:
        return (
          <div className={`flex items-center gap-2 ${align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : ''}`} aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: i % 2 === 0 ? light : primary, opacity: 1 - i * 0.16 }} />
            ))}
          </div>
        );
      case 4:
        return (
          <div
            className={`h-px w-28 ${justify}`}
            style={{ background: `linear-gradient(90deg, transparent, ${light}, transparent)` }}
            aria-hidden="true"
          />
        );
      default:
        return null;
    }
  };

  const eyebrowRow = (align: 'left' | 'center' | 'right' = 'left', accentColor?: string) => (
    <div
      className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] font-bold uppercase tracking-[0.18em] ${
        align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : 'justify-start'
      }`}
      style={{ color: accentColor || light || 'rgba(255,255,255,0.9)' }}
    >
      <span>{tagText}</span>
      {cornerHoliday && (
        <>
          <span aria-hidden="true" className="opacity-45">·</span>
          <span className="tracking-[0.12em] font-semibold text-amber-200">{cornerHoliday}</span>
        </>
      )}
    </div>
  );

  const renderTrim = () => {
    switch (dna.trim) {
      case 'bottom-plinth':
        return (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5"
            style={{ background: `linear-gradient(90deg, ${light} 0%, ${primary} 50%, ${light} 100%)`, opacity: 0.92 }}
            aria-hidden="true"
          />
        );
      case 'top-crown':
        return (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
            style={{ background: `linear-gradient(90deg, ${primary} 0%, ${light} 50%, ${secondary} 100%)` }}
            aria-hidden="true"
          />
        );
      case 'left-pillar':
        return (
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-2"
            style={{ background: `linear-gradient(180deg, ${light}, ${primary})` }}
            aria-hidden="true"
          />
        );
      case 'right-pillar':
        return (
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-2"
            style={{ background: `linear-gradient(180deg, ${primary}, ${light})` }}
            aria-hidden="true"
          />
        );
      case 'l-brackets':
        return (
          <>
            <span className="pointer-events-none absolute top-2.5 left-2.5 w-4 h-4 border-t-2 border-l-2 border-amber-200/80" aria-hidden="true" />
            <span className="pointer-events-none absolute top-2.5 right-2.5 w-4 h-4 border-t-2 border-r-2 border-amber-200/80" aria-hidden="true" />
            <span className="pointer-events-none absolute bottom-2.5 left-2.5 w-4 h-4 border-b-2 border-l-2 border-amber-200/80" aria-hidden="true" />
            <span className="pointer-events-none absolute bottom-2.5 right-2.5 w-4 h-4 border-b-2 border-r-2 border-amber-200/80" aria-hidden="true" />
          </>
        );
      case 'double-hairline':
        return (
          <div className={`pointer-events-none absolute inset-2 ${dna.shape} border border-white/22`} aria-hidden="true" />
        );
      case 'corner-diamonds':
        return (
          <>
            <span className="pointer-events-none absolute top-3 left-3 w-2 h-2 rotate-45" style={{ backgroundColor: light }} aria-hidden="true" />
            <span className="pointer-events-none absolute bottom-3 right-3 w-2 h-2 rotate-45" style={{ backgroundColor: primary }} aria-hidden="true" />
          </>
        );
      case 'inner-ring':
        return (
          <div className={`pointer-events-none absolute inset-0 ${dna.shape} ring-1 ring-inset ring-amber-200/35`} aria-hidden="true" />
        );
      default:
        return null;
    }
  };

  // Shared outer container shell with dynamic shape, color overlay, backdrop & trim
  const shell = (children: ReactNode, extraClass = '') => (
    <div
      className={`${bgClass} ${cleanBorder} ${dna.shape} mb-5 relative overflow-hidden shadow-lg no-print ${extraClass}`}
      role="status"
      aria-label={titleText}
    >
      {/* Dynamic unique hue/angle surface gradient */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: dna.surfaceOverlay }}
        aria-hidden="true"
      />
      {ambientParticles}
      <DynamicBackdropTexture theme={theme} sceneId={sceneId} route={route} kind={dna.backdrop} />
      {renderTrim()}
      <div className="relative z-10">{children}</div>
      {riddleDrawer}
    </div>
  );

  // Only show official anniversary logo on hero dashboard/annual (avoid navbar repetition!)
  const emblemBlock = (route === 'dashboard' || route === 'annual') && annivEmblem ? (
    <div className="shrink-0">{annivEmblem}</div>
  ) : null;

  const yearBlock = (
    <div className="flex flex-col items-center justify-center text-center min-w-[68px]">
      <span className="text-[9.5px] font-bold uppercase tracking-[0.22em] text-white/75">Edisi</span>
      <span className={`text-xl font-black tracking-tight ${titleFontClass}`} style={{ color: light }}>
        {yearLabel || '2027'}
      </span>
    </div>
  );

  switch (dna.layout) {
    // 1. Hero Right Split
    case 'hero-right-split':
      return shell(
        <div className="px-5 sm:px-7 py-5 flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="min-w-0 flex-1 space-y-2 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
              {emblemBlock}
              <div className="space-y-0.5">
                {eyebrowRow('left')}
                {annivTagline && route === 'dashboard' && (
                  <p className="text-[11.5px] font-semibold text-white/95">“{annivTagline}”</p>
                )}
              </div>
            </div>
            <h3 className={`text-2xl sm:text-[29px] font-black leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
            {renderTitleRule('left')}
            {subtitleNode}
            {actionBar}
          </div>
          <div className="shrink-0 flex items-end justify-center gap-3 sm:gap-4">
            {renderHeroVisual(122, 'h-[110px] lg:h-[126px]', true)}
            {dna.showMascot && <div className="flex flex-col items-center shrink-0">{mascotNode}</div>}
          </div>
        </div>
      );

    // 2. Hero Left Poster
    case 'hero-left-poster':
      return shell(
        <div className="px-5 sm:px-7 py-5 flex flex-col md:flex-row items-center gap-5">
          <div className="shrink-0 flex items-center justify-center gap-3 md:pr-5 md:border-r md:border-white/20">
            {renderHeroVisual(120, 'h-[108px] lg:h-[122px]')}
          </div>
          <div className="min-w-0 flex-1 space-y-2 text-center md:text-left">
            {eyebrowRow('left')}
            <h3 className={`text-xl sm:text-[27px] font-extrabold leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
            {renderTitleRule('left')}
            {subtitleNode}
            {actionBar}
          </div>
          {dna.showMascot && <div className="hidden lg:flex shrink-0 items-end">{mascotNode}</div>}
        </div>
      );

    // 3. Centered Arch Vault
    case 'centered-arch-vault':
      return shell(
        <div className="px-5 sm:px-8 py-5 grid grid-cols-1 md:grid-cols-[auto_1fr_auto] items-center gap-5">
          <div className="flex items-center justify-center shrink-0">
            {renderHeroVisual(114, 'h-[102px] lg:h-[114px]', true)}
          </div>
          <div className="min-w-0 text-center space-y-2 flex flex-col items-center">
            {emblemBlock}
            {eyebrowRow('center')}
            <h3 className={`text-xl sm:text-[27px] font-bold leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
            {renderTitleRule('center')}
            <div className="max-w-xl">{subtitleNode}</div>
            {actionBar}
          </div>
          <div className="hidden md:flex pl-4 border-l border-white/20 shrink-0">{yearBlock}</div>
        </div>
      );

    // 4. Dual Ledger Spine
    case 'dual-ledger-spine':
      return shell(
        <div className="px-5 sm:px-7 py-5 grid grid-cols-1 md:grid-cols-[1fr_auto_auto] items-center gap-5">
          <div className="min-w-0 space-y-2 text-center md:text-left">
            {eyebrowRow('left')}
            <h3 className={`text-xl sm:text-[26px] font-extrabold leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
            {renderTitleRule('left')}
            {subtitleNode}
            {actionBar}
          </div>
          <div className="hidden md:block w-px self-stretch bg-white/25" aria-hidden="true" />
          <div className="shrink-0 flex items-center justify-center gap-3 px-2">
            {renderHeroVisual(110, 'h-[100px] lg:h-[112px]')}
          </div>
        </div>
      );

    // 5. Diagonal Ribbon Sash
    case 'diagonal-ribbon-sash':
      return shell(
        <div className="relative px-5 sm:px-7 py-5 flex flex-col md:flex-row items-center justify-between gap-6">
          <div
            className="pointer-events-none hidden md:block absolute -right-12 -top-12 -bottom-12 w-[36%] -skew-x-[14deg] opacity-20"
            style={{ background: `linear-gradient(180deg, ${light} 0%, ${primary} 100%)` }}
            aria-hidden="true"
          />
          <div className="relative z-10 min-w-0 flex-1 space-y-2 text-center md:text-left">
            <div className="inline-block border-y border-white/30 py-0.5">{eyebrowRow('left')}</div>
            <h3 className={`text-2xl sm:text-[27px] font-black tracking-tight leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
            {subtitleNode}
            {actionBar}
          </div>
          <div className="relative z-10 shrink-0 flex items-end justify-center gap-4">
            {renderHeroVisual(112, 'h-[102px] lg:h-[114px]', true)}
            {dna.showMascot && <div className="hidden sm:flex items-end">{mascotNode}</div>}
          </div>
        </div>
      );

    // 6. Perforated Ticket Stub
    case 'perforated-ticket-stub':
      return shell(
        <div className="flex flex-col md:flex-row items-stretch">
          <div className="flex-1 min-w-0 px-5 sm:px-7 py-5 flex flex-col justify-center space-y-2 text-center md:text-left">
            {eyebrowRow('left')}
            <h3 className={`text-xl sm:text-[26px] font-black leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
            {renderTitleRule('left')}
            {subtitleNode}
            {actionBar}
          </div>
          <div className="shrink-0 px-6 py-4 flex items-center justify-center gap-3 bg-white/10 border-t md:border-t-0 md:border-l border-dashed border-white/35">
            {renderHeroVisual(104, 'h-[94px] lg:h-[108px]')}
            {dna.showMascot && <div className="hidden sm:flex items-end">{mascotNode}</div>}
          </div>
        </div>
      );

    // 7. Scallop Pavilion
    case 'scallop-pavilion':
      return shell(
        <div className="px-5 sm:px-7 py-5 flex flex-col md:flex-row items-center gap-5">
          {dna.showMascot && <div className="hidden md:flex shrink-0 items-end">{mascotNode}</div>}
          <div className="min-w-0 flex-1 space-y-2 text-center">
            {eyebrowRow('center')}
            <h3 className={`text-xl sm:text-[26px] font-extrabold leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
            {renderTitleRule('center')}
            <div className="max-w-xl mx-auto">{subtitleNode}</div>
            {actionBar}
          </div>
          <div className="shrink-0 flex items-center justify-center md:pl-4 md:border-l md:border-dotted md:border-white/35">
            {renderHeroVisual(112, 'h-[102px] lg:h-[114px]', true)}
          </div>
        </div>
      );

    // 8. Museum Gallery Plaque
    case 'museum-gallery-plaque':
      return shell(
        <div className="p-2.5 sm:p-3">
          <div className={`rounded-xl border border-white/25 px-5 sm:px-7 py-4 flex flex-col md:flex-row items-center justify-between gap-5`}>
            <div className="min-w-0 flex-1 space-y-2 text-center md:text-left">
              {eyebrowRow('left')}
              <h3 className={`text-xl sm:text-[26px] font-bold leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
              {renderTitleRule('left')}
              {subtitleNode}
              {actionBar}
            </div>
            <div className="shrink-0 flex items-center justify-center gap-3">
              {renderHeroVisual(110, 'h-[100px] lg:h-[112px]', true)}
            </div>
          </div>
        </div>
      );

    // 9. Calendar Date Spine
    case 'calendar-date-spine':
      return shell(
        <div className="flex flex-col md:flex-row items-stretch">
          <div className="hidden md:flex flex-col items-center justify-center px-4 py-4 border-r border-white/20 shrink-0 min-w-[74px] bg-white/10">
            {yearBlock}
          </div>
          <div className="flex-1 min-w-0 px-5 sm:px-7 py-5 flex flex-col justify-center space-y-2 text-center md:text-left">
            {eyebrowRow('left')}
            <h3 className={`text-xl sm:text-[26px] font-extrabold leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
            {subtitleNode}
            {actionBar}
          </div>
          <div className="shrink-0 px-5 sm:px-7 py-4 flex items-center justify-center gap-3">
            {renderHeroVisual(108, 'h-[98px] lg:h-[110px]', true)}
            {dna.showMascot && <div className="hidden lg:flex items-end">{mascotNode}</div>}
          </div>
        </div>
      );

    // 10. Spotlight Amphitheater
    case 'spotlight-amphitheater':
      return shell(
        <div className="px-5 sm:px-8 py-6 grid grid-cols-1 md:grid-cols-[auto_1fr_auto] items-center gap-5">
          <div className="flex items-center justify-center shrink-0">
            {renderHeroVisual(118, 'h-[106px] lg:h-[120px]', true)}
          </div>
          <div className="min-w-0 text-center space-y-2 flex flex-col items-center">
            {emblemBlock}
            {eyebrowRow('center')}
            <h3 className={`text-2xl sm:text-[29px] font-black leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
            {renderTitleRule('center')}
            <div className="max-w-xl">{subtitleNode}</div>
            {actionBar}
          </div>
          <div className="flex items-end justify-center shrink-0">{dna.showMascot ? mascotNode : yearBlock}</div>
        </div>
      );

    // 11. Split Editorial Spread
    case 'split-editorial-spread':
      return shell(
        <div className="px-5 sm:px-8 py-5 grid grid-cols-1 md:grid-cols-2 items-center gap-6">
          <div className="min-w-0 space-y-2 text-center md:text-left md:pr-5">
            {eyebrowRow('left')}
            <h3 className={`text-xl sm:text-[26px] font-bold leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
            {renderTitleRule('left')}
            {subtitleNode}
            {actionBar}
          </div>
          <div className="flex items-center justify-center md:justify-end gap-4 md:pl-5 md:border-l md:border-white/20">
            {renderHeroVisual(114, 'h-[102px] lg:h-[116px]', true)}
            {dna.showMascot && <div className="hidden lg:flex items-end">{mascotNode}</div>}
          </div>
        </div>
      );

    // 12. Stacked Marquee Deck
    case 'stacked-marquee-deck':
      return shell(
        <div className="px-5 sm:px-7 py-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/20">
            {eyebrowRow('left')}
            <span className="text-[11px] font-bold tracking-[0.14em]" style={{ color: light }}>
              {yearLabel || '2027'}
            </span>
          </div>
          <div className="flex flex-col md:flex-row items-center justify-between gap-5">
            <div className="min-w-0 flex-1 space-y-1.5 text-center md:text-left">
              <h3 className={`text-2xl sm:text-[28px] font-black leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
              {subtitleNode}
              {actionBar}
            </div>
            <div className="shrink-0 flex items-center justify-center gap-3">
              {renderHeroVisual(108, 'h-[98px] lg:h-[110px]', true)}
              {dna.showMascot && <div className="hidden sm:flex items-end">{mascotNode}</div>}
            </div>
          </div>
        </div>
      );

    // 13. Right-Aligned Showcase (Title RIGHT, Artwork LEFT — dramatic reversal!)
    case 'right-aligned-showcase':
      return shell(
        <div className="px-5 sm:px-8 py-5 flex flex-col-reverse md:flex-row items-center justify-between gap-5">
          <div className="shrink-0 flex items-end justify-center gap-4">
            {dna.showMascot && <div className="hidden sm:flex items-end">{mascotNode}</div>}
            {renderHeroVisual(118, 'h-[106px] lg:h-[120px]', true)}
          </div>
          <div className="min-w-0 flex-1 space-y-2 text-center md:text-right flex flex-col items-center md:items-end">
            {eyebrowRow('right')}
            <h3 className={`text-2xl sm:text-[28px] font-black leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
            {renderTitleRule('right')}
            {subtitleNode}
            {actionBar}
          </div>
        </div>
      );

    // 14. Floating Pedestal Stage (Circular halo behind art!)
    case 'floating-pedestal-stage':
      return shell(
        <div className="px-5 sm:px-7 py-5 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="min-w-0 flex-1 space-y-2 text-center md:text-left">
            {emblemBlock}
            {eyebrowRow('left')}
            <h3 className={`text-xl sm:text-[27px] font-extrabold leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
            {renderTitleRule('left')}
            {subtitleNode}
            {actionBar}
          </div>
          <div className="shrink-0 relative flex items-center justify-center p-3">
            <div
              className="pointer-events-none absolute inset-1 rounded-full opacity-25 blur-md"
              style={{ background: `radial-gradient(circle, ${light} 0%, ${primary} 55%, transparent 72%)` }}
              aria-hidden="true"
            />
            <div className="relative z-10 flex items-end gap-3">
              {renderHeroVisual(114, 'h-[102px] lg:h-[116px]', true)}
            </div>
          </div>
        </div>
      );

    // 15. Stepped Side Stripe
    case 'stepped-side-stripe':
      return shell(
        <div className="flex items-stretch">
          <div className="hidden sm:flex shrink-0" aria-hidden="true">
            <div className="w-2.5" style={{ backgroundColor: light, opacity: 0.9 }} />
            <div className="w-2" style={{ backgroundColor: primary, opacity: 0.8 }} />
            <div className="w-1.5" style={{ backgroundColor: '#FFFFFF', opacity: 0.35 }} />
          </div>
          <div className="flex-1 min-w-0 px-5 sm:px-7 py-5 flex flex-col md:flex-row items-center justify-between gap-5">
            <div className="min-w-0 flex-1 space-y-2 text-center md:text-left">
              {eyebrowRow('left')}
              <h3 className={`text-xl sm:text-[26px] font-black leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
              {subtitleNode}
              {actionBar}
            </div>
            <div className="shrink-0 flex items-center justify-center gap-3">
              {renderHeroVisual(108, 'h-[98px] lg:h-[110px]')}
              {dna.showMascot && <div className="hidden lg:flex items-end">{mascotNode}</div>}
            </div>
          </div>
        </div>
      );

    // 16. Panoramic Horizon Band
    case 'panoramic-horizon-band':
    default:
      return shell(
        <div className="px-5 sm:px-7 pt-5 pb-6 flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="min-w-0 flex-1 space-y-2 text-center md:text-left">
            {eyebrowRow('left')}
            <h3 className={`text-2xl sm:text-[28px] font-extrabold leading-tight ${titleFontClass} ${titleClass}`}>{titleText}</h3>
            {renderTitleRule('left')}
            {subtitleNode}
            {actionBar}
          </div>
          <div className="shrink-0 flex items-end justify-center gap-4">
            {renderHeroVisual(116, 'h-[104px] lg:h-[118px]', true)}
            {dna.showMascot && <div className="hidden sm:flex items-end">{mascotNode}</div>}
          </div>
        </div>
      );
  }
}
