import type { ReactNode } from 'react';
import type { HolidayRouteKey, HolidayTheme } from '../lib/holidayTheme';
import { getExclusive3dAsset, type Theme3dAsset } from '../lib/theme3dAssets';
import { resolveWelcomeDirectorSpec, type WelcomeSceneId } from '../lib/welcomeThemeDirector';
import { ProceduralMenuArtwork, RouteBackdropTexture } from './ProceduralMenuArtwork';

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
 * 13 genuinely distinct architectural menu banner layouts.
 * - Switching menus inside ANY theme transforms the layout geometry, backdrop
 *   texture, ornament framing, text alignment, and focal visual completely!
 * - Each of the 28 transparent 3D PNG stickers appears in AT MOST ONE
 *   (sceneId:route) slot across the entire app (zero duplication anywhere).
 * - Every other (sceneId:route) renders a 100% unique, richly layered
 *   ProceduralMenuArtwork illustration seeded deterministically.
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
  const { primary, light } = theme.palette;

  /**
   * Renders EITHER the exclusive 1-of-1 3D PNG sticker (owned strictly by this
   * exact theme+route) OR a 100% unique seeded ProceduralMenuArtwork illustration.
   */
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

  const eyebrowRow = (align: 'left' | 'center' | 'right' = 'left', accentColor?: string) => (
    <div
      className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] font-bold uppercase tracking-[0.18em] ${
        align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : 'justify-start'
      }`}
      style={{ color: accentColor || 'rgba(255,255,255,0.9)' }}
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

  const cornerSparkles = (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <span
        className="absolute top-3 left-4 w-1.5 h-1.5 rounded-full holiday-twinkle"
        style={{ backgroundColor: light }}
      />
      <span
        className="absolute bottom-4 right-8 w-2 h-2 rounded-full holiday-twinkle-slow"
        style={{ backgroundColor: primary, opacity: 0.7 }}
      />
    </div>
  );

  // Clean border class fallback (prevents clipped/mismatched double outlines)
  const cleanBorder = borderClass || 'border-white/20';

  // 1. DASHBOARD — Grand Split Hero Showcase (Left copy + right showcase stage + bottom accent rail)
  if (route === 'dashboard') {
    return (
      <div
        className={`${bgClass} ${cleanBorder} border rounded-2xl mb-5 relative overflow-hidden shadow-lg no-print`}
        role="status"
        aria-label={titleText}
      >
        {ambientParticles}
        <RouteBackdropTexture theme={theme} sceneId={sceneId} route={route} />
        {cornerSparkles}
        {/* Flush inner accent strip clipped cleanly by rounded-2xl overflow-hidden */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5"
          style={{ background: `linear-gradient(90deg, ${light} 0%, ${primary} 50%, ${light} 100%)`, opacity: 0.9 }}
          aria-hidden="true"
        />
        <div className="relative z-10 px-5 sm:px-7 pt-6 pb-6 flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="min-w-0 flex-1 space-y-2.5 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
              {annivEmblem}
              <div className="space-y-0.5">
                {eyebrowRow('left', '#FDE68A')}
                {annivTagline && (
                  <p className="text-[11.5px] font-semibold text-white/95">“{annivTagline}”</p>
                )}
              </div>
            </div>
            <h3 className={`text-2xl sm:text-[30px] font-black leading-tight ${titleFontClass} ${titleClass}`}>
              {titleText}
            </h3>
            {subtitleNode}
            {actionBar}
          </div>

          <div className="shrink-0 flex items-end justify-center gap-3 sm:gap-4">
            {renderHeroVisual(124, 'h-[112px] lg:h-[128px]', true)}
            <div className="flex flex-col items-center shrink-0">{mascotNode}</div>
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // 2. DAILY — Asymmetric Left-Stage Poster (Artwork anchored LEFT inside angled pedestal, copy RIGHT)
  if (route === 'daily') {
    return (
      <div
        className={`${bgClass} ${cleanBorder} border rounded-tr-[34px] rounded-bl-[34px] rounded-tl-xl rounded-br-xl mb-5 relative overflow-hidden shadow-lg no-print`}
        role="status"
        aria-label={titleText}
      >
        {ambientParticles}
        <RouteBackdropTexture theme={theme} sceneId={sceneId} route={route} />
        <div
          className="pointer-events-none absolute left-0 inset-y-0 w-2"
          style={{ background: `linear-gradient(180deg, ${light}, ${primary})` }}
          aria-hidden="true"
        />
        <div className="relative z-10 px-5 sm:px-7 py-5 flex flex-col md:flex-row items-center gap-5">
          <div className="shrink-0 flex items-center justify-center gap-2 sm:pr-4 md:border-r md:border-white/20">
            {renderHeroVisual(118, 'h-[108px] lg:h-[120px]')}
          </div>

          <div className="min-w-0 flex-1 space-y-2 text-center md:text-left">
            {eyebrowRow('left', light)}
            <h3 className={`text-xl sm:text-[26px] font-extrabold leading-tight ${titleFontClass} ${titleClass}`}>
              {titleText}
            </h3>
            {subtitleNode}
            {actionBar}
          </div>

          <div className="hidden lg:flex shrink-0 items-end justify-center">{mascotNode}</div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // 3. BRANKAS — Symmetrical Vault Archway (Centered headline framed by inner arch + visual flanked left)
  if (route === 'brankas') {
    return (
      <div
        className={`${bgClass} ${cleanBorder} border rounded-[32px] mb-5 relative overflow-hidden shadow-lg no-print`}
        role="status"
        aria-label={titleText}
      >
        {ambientParticles}
        <RouteBackdropTexture theme={theme} sceneId={sceneId} route={route} />
        <div className="relative z-10 px-5 sm:px-8 py-5 grid grid-cols-1 md:grid-cols-[auto_1fr_auto] items-center gap-5">
          <div className="flex items-center justify-center shrink-0">
            {renderHeroVisual(114, 'h-[102px] lg:h-[114px]', true)}
          </div>

          <div className="min-w-0 text-center space-y-2 flex flex-col items-center">
            {eyebrowRow('center', '#FDE68A')}
            <h3 className={`text-xl sm:text-[26px] font-bold leading-tight ${titleFontClass} ${titleClass}`}>
              {titleText}
            </h3>
            <div
              className="h-[2px] w-24 rounded-full"
              style={{ background: `linear-gradient(90deg, transparent, ${light}, transparent)` }}
              aria-hidden="true"
            />
            <div className="max-w-xl">{subtitleNode}</div>
            {actionBar}
          </div>

          <div className="hidden md:flex flex-col items-center justify-center shrink-0 pl-4 border-l border-white/20 text-center min-w-[78px]">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">Edisi</span>
            <span className={`text-xl font-black tracking-tight ${titleFontClass}`} style={{ color: light }}>
              {yearLabel || '2027'}
            </span>
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // 4. UTANG — Dual-Column Ledger Spread (Vertical spine separating metadata/headline and showcase artwork)
  if (route === 'utang') {
    return (
      <div
        className={`${bgClass} ${cleanBorder} border rounded-xl mb-5 relative overflow-hidden shadow-md no-print`}
        role="status"
        aria-label={titleText}
      >
        {ambientParticles}
        <RouteBackdropTexture theme={theme} sceneId={sceneId} route={route} />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1"
          style={{ background: `linear-gradient(90deg, ${primary}, ${light}, ${primary})` }}
          aria-hidden="true"
        />
        <div className="relative z-10 px-5 sm:px-7 py-5 grid grid-cols-1 md:grid-cols-[1fr_auto_auto] items-center gap-5">
          <div className="min-w-0 space-y-2 text-center md:text-left">
            {eyebrowRow('left', light)}
            <h3 className={`text-xl sm:text-2xl font-extrabold leading-tight ${titleFontClass} ${titleClass}`}>
              {titleText}
            </h3>
            {subtitleNode}
            {actionBar}
          </div>

          <div className="hidden md:block w-px self-stretch bg-white/25" aria-hidden="true" />

          <div className="shrink-0 flex items-center justify-center px-2">
            {renderHeroVisual(108, 'h-[98px] lg:h-[110px]')}
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // 5. CORPORATE — Executive Diagonal Sash (Slanted color ribbon right + sharp hairline-framed left copy)
  if (route === 'corporate') {
    return (
      <div
        className={`${bgClass} ${cleanBorder} border rounded-2xl mb-5 relative overflow-hidden shadow-lg no-print`}
        role="status"
        aria-label={titleText}
      >
        {ambientParticles}
        <RouteBackdropTexture theme={theme} sceneId={sceneId} route={route} />
        <div className="relative z-10 px-5 sm:px-7 py-5 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="min-w-0 flex-1 space-y-2.5 text-center md:text-left">
            <div className="inline-block border-y border-white/30 py-1">
              {eyebrowRow('left', '#FEF3C7')}
            </div>
            <h3 className={`text-2xl sm:text-[27px] font-black tracking-tight leading-tight ${titleFontClass} ${titleClass}`}>
              {titleText}
            </h3>
            {subtitleNode}
            {actionBar}
          </div>

          <div className="shrink-0 flex items-end justify-center gap-4">
            {renderHeroVisual(110, 'h-[100px] lg:h-[112px]', true)}
            <div className="hidden sm:flex items-end">{mascotNode}</div>
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // 6. COD — Express Track Strip (Horizontal dashed route path + right ticket-cut emblem panel)
  if (route === 'cod') {
    return (
      <div
        className={`${bgClass} ${cleanBorder} border rounded-[20px] mb-5 relative overflow-hidden shadow-lg no-print`}
        role="status"
        aria-label={titleText}
      >
        {ambientParticles}
        <RouteBackdropTexture theme={theme} sceneId={sceneId} route={route} />
        <div className="relative z-10 flex flex-col md:flex-row items-stretch">
          <div className="flex-1 min-w-0 px-5 sm:px-7 py-5 flex flex-col justify-center space-y-2 text-center md:text-left">
            {eyebrowRow('left', light)}
            <h3 className={`text-xl sm:text-[26px] font-black leading-tight ${titleFontClass} ${titleClass}`}>
              {titleText}
            </h3>
            {subtitleNode}
            {actionBar}
          </div>

          <div className="shrink-0 px-5 sm:px-7 py-4 flex items-center justify-center gap-3 bg-white/10 border-t md:border-t-0 md:border-l border-dashed border-white/35">
            {renderHeroVisual(104, 'h-[94px] lg:h-[106px]')}
            <div className="hidden sm:flex items-end">{mascotNode}</div>
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // 7. SUB AGEN — Twin-Arch Pavilion (Arched scalloped cornice top + left emblem + serene centered-left copy)
  if (route === 'sub_agen') {
    return (
      <div
        className={`${bgClass} ${cleanBorder} border rounded-t-[36px] rounded-b-xl mb-5 relative overflow-hidden shadow-lg no-print`}
        role="status"
        aria-label={titleText}
      >
        {ambientParticles}
        <RouteBackdropTexture theme={theme} sceneId={sceneId} route={route} />
        <div className="relative z-10 px-5 sm:px-7 py-5 flex flex-col md:flex-row items-center gap-5">
          <div className="shrink-0 flex items-center justify-center pr-0 md:pr-5 md:border-r md:border-dotted md:border-white/40">
            {renderHeroVisual(112, 'h-[102px] lg:h-[112px]', true)}
          </div>

          <div className="min-w-0 flex-1 space-y-2 text-center md:text-left">
            {eyebrowRow('left', '#FDE68A')}
            <h3 className={`text-xl sm:text-[25px] font-extrabold leading-tight ${titleFontClass} ${titleClass}`}>
              {titleText}
            </h3>
            {subtitleNode}
            {actionBar}
          </div>

          <div className="hidden lg:flex shrink-0 items-end">{mascotNode}</div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // 8. KHUSUS — Framed Gallery Plaque (Inset double museum frame with L-bracket corners)
  if (route === 'khusus') {
    return (
      <div
        className={`${bgClass} ${cleanBorder} border rounded-2xl mb-5 p-2 relative overflow-hidden shadow-lg no-print`}
        role="status"
        aria-label={titleText}
      >
        {ambientParticles}
        <RouteBackdropTexture theme={theme} sceneId={sceneId} route={route} />
        <div className="relative z-10 rounded-xl border border-white/28 px-5 sm:px-7 py-4 flex flex-col md:flex-row items-center justify-between gap-5">
          {/* Crisp ornamental L-brackets */}
          <span className="pointer-events-none absolute top-1.5 left-1.5 w-3.5 h-3.5 border-t-2 border-l-2 border-amber-200/80" aria-hidden="true" />
          <span className="pointer-events-none absolute top-1.5 right-1.5 w-3.5 h-3.5 border-t-2 border-r-2 border-amber-200/80" aria-hidden="true" />
          <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-3.5 h-3.5 border-b-2 border-l-2 border-amber-200/80" aria-hidden="true" />
          <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-3.5 h-3.5 border-b-2 border-r-2 border-amber-200/80" aria-hidden="true" />

          <div className="min-w-0 flex-1 space-y-2 text-center md:text-left">
            {eyebrowRow('left', light)}
            <h3 className={`text-xl sm:text-[26px] font-bold leading-tight ${titleFontClass} ${titleClass}`}>
              {titleText}
            </h3>
            {subtitleNode}
            {actionBar}
          </div>

          <div className="shrink-0 flex items-center justify-center">
            {renderHeroVisual(112, 'h-[100px] lg:h-[112px]', true)}
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // 9. MONTHLY — Calendar Spine Panorama (Vertical left period strip + curved horizon bottom + right visual)
  if (route === 'monthly') {
    return (
      <div
        className={`${bgClass} ${cleanBorder} border rounded-2xl mb-5 relative overflow-hidden shadow-lg no-print`}
        role="status"
        aria-label={titleText}
      >
        {ambientParticles}
        <RouteBackdropTexture theme={theme} sceneId={sceneId} route={route} />
        <div className="relative z-10 flex flex-col md:flex-row items-stretch">
          <div
            className="hidden md:flex flex-col items-center justify-center px-3.5 py-4 border-r border-white/20 shrink-0 min-w-[66px]"
            style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
          >
            <span className="text-[9.5px] font-bold uppercase tracking-[0.22em] text-white/75">Tahun</span>
            <span className={`text-lg font-black mt-0.5 ${titleFontClass}`} style={{ color: light }}>
              {yearLabel || '2027'}
            </span>
          </div>

          <div className="flex-1 min-w-0 px-5 sm:px-7 py-5 flex flex-col justify-center space-y-2 text-center md:text-left">
            {eyebrowRow('left', light)}
            <h3 className={`text-xl sm:text-[26px] font-extrabold leading-tight ${titleFontClass} ${titleClass}`}>
              {titleText}
            </h3>
            {subtitleNode}
            {actionBar}
          </div>

          <div className="shrink-0 px-5 sm:px-7 py-4 flex items-center justify-center gap-3">
            {renderHeroVisual(110, 'h-[100px] lg:h-[110px]', true)}
            <div className="hidden lg:flex items-end">{mascotNode}</div>
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // 10. ANNUAL — Grand Gala Amphitheater (Spotlight cones + majestic centered title + symmetric left visual & right mascot)
  if (route === 'annual') {
    return (
      <div
        className={`${bgClass} ${cleanBorder} border rounded-[28px] mb-5 relative overflow-hidden shadow-xl no-print`}
        role="status"
        aria-label={titleText}
      >
        {ambientParticles}
        <RouteBackdropTexture theme={theme} sceneId={sceneId} route={route} />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5"
          style={{ background: `linear-gradient(90deg, transparent, ${light}, ${primary}, ${light}, transparent)` }}
          aria-hidden="true"
        />
        <div className="relative z-10 px-5 sm:px-8 py-6 grid grid-cols-1 md:grid-cols-[auto_1fr_auto] items-center gap-5">
          <div className="flex items-center justify-center shrink-0">
            {renderHeroVisual(118, 'h-[108px] lg:h-[120px]', true)}
          </div>

          <div className="min-w-0 text-center space-y-2 flex flex-col items-center">
            {annivEmblem}
            {eyebrowRow('center', '#FDE68A')}
            <h3 className={`text-2xl sm:text-[30px] font-black leading-tight ${titleFontClass} ${titleClass}`}>
              {titleText}
            </h3>
            <div className="max-w-xl">{subtitleNode}</div>
            {actionBar}
          </div>

          <div className="flex items-end justify-center shrink-0">{mascotNode}</div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // 11. SETTINGS — Precision Architectural Console (Fine grid backdrop + top rule + right geometric pedestal)
  if (route === 'settings') {
    return (
      <div
        className={`${bgClass} ${cleanBorder} border rounded-xl mb-5 relative overflow-hidden shadow-md no-print`}
        role="status"
        aria-label={titleText}
      >
        {ambientParticles}
        <RouteBackdropTexture theme={theme} sceneId={sceneId} route={route} />
        <div className="relative z-10 px-5 sm:px-7 py-5 flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="min-w-0 flex-1 space-y-1.5 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: light }} aria-hidden="true" />
              {eyebrowRow('left', light)}
            </div>
            <h3 className={`text-xl sm:text-2xl font-extrabold leading-tight ${titleFontClass} ${titleClass}`}>
              {titleText}
            </h3>
            {subtitleNode}
            {actionBar}
          </div>

          <div className="shrink-0 flex items-center justify-center p-2">
            {renderHeroVisual(100, 'h-[92px]')}
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // 12. GUIDE — Open Editorial Book Spread (Vertical center fold gutter + left chapter + right plate)
  if (route === 'guide') {
    return (
      <div
        className={`${bgClass} ${cleanBorder} border rounded-2xl mb-5 relative overflow-hidden shadow-md no-print`}
        role="status"
        aria-label={titleText}
      >
        {ambientParticles}
        <RouteBackdropTexture theme={theme} sceneId={sceneId} route={route} />
        <div className="relative z-10 px-5 sm:px-8 py-5 grid grid-cols-1 md:grid-cols-2 items-center gap-6">
          <div className="min-w-0 space-y-2 text-center md:text-left md:pr-4">
            {eyebrowRow('left', '#FDE68A')}
            <h3 className={`text-xl sm:text-[25px] font-bold leading-tight ${titleFontClass} ${titleClass}`}>
              {titleText}
            </h3>
            {subtitleNode}
            {actionBar}
          </div>

          <div className="flex items-center justify-center md:justify-end gap-4 md:pl-4">
            {renderHeroVisual(112, 'h-[100px] lg:h-[112px]', true)}
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // 13. TRASH — Muted Archive Ticket (Perforated vertical tear-line stub separating headline & emblem)
  return (
    <div
      className={`${bgClass} ${cleanBorder} border rounded-2xl mb-5 relative overflow-hidden shadow-md no-print`}
      role="status"
      aria-label={titleText}
    >
      {ambientParticles}
      <RouteBackdropTexture theme={theme} sceneId={sceneId} route={route} />
      <div className="relative z-10 flex flex-col sm:flex-row items-stretch">
        <div className="flex-1 min-w-0 px-5 sm:px-7 py-5 flex flex-col justify-center space-y-1.5 text-center sm:text-left">
          {eyebrowRow('left', light)}
          <h3 className={`text-xl sm:text-2xl font-bold leading-tight ${titleFontClass} ${titleClass}`}>
            {titleText}
          </h3>
          {subtitleNode}
          {actionBar}
        </div>

        <div className="shrink-0 px-6 py-4 flex items-center justify-center border-t sm:border-t-0 sm:border-l border-dashed border-white/35">
          {renderHeroVisual(96, 'h-[88px]')}
        </div>
      </div>
      {riddleDrawer}
    </div>
  );
}
