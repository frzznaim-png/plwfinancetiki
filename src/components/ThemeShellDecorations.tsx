import type { HolidayRouteKey, HolidayTheme } from '../lib/holidayTheme';
import type { WeatherAtmosphere } from '../lib/weather';
import { getHolidayTitleFontClass, getThemeOrnaments } from '../lib/mascotAssets';
import { resolveThemeArtDirection } from '../lib/themeArtDirection';
import { useLiveThemeTrend } from '../lib/liveThemeTrends';
import { TikiMascotSvg } from './TikiMascotSvg';
import { TikiLogo } from './TikiLogo';
import { WeatherAmbientOverlay } from './WeatherAmbientOverlay';
import { MarqueeText } from './MarqueeText';

/**
 * Full-viewport ambient themed canvas behind the main workspace.
 * Adapts atmosphere, floating companion asset, and subtle geometric pattern
 * to the active theme's layout archetype so every event feels genuinely different.
 */
export function ThemeAmbientBackdrop({
  theme,
  route,
  weatherAtmosphere = 'sunny',
  hasWeather = false,
}: {
  theme: HolidayTheme;
  route: HolidayRouteKey;
  weatherAtmosphere?: WeatherAtmosphere;
  hasWeather?: boolean;
}) {
  const { primary, secondary, tertiary } = theme.palette;
  const isHoliday = theme.isHoliday !== false;
  const art = resolveThemeArtDirection(theme, route);

  const soaringAsset =
    art.archetype === 'maritime-horizon'
      ? '/assets/mascot/mas_tiki_23.png'
      : art.archetype === 'floral-tribute' || art.archetype === 'archway-zen'
        ? null
        : '/assets/mascot/mas_tiki_20.png';

  return (
    <div
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden no-print"
      aria-hidden="true"
    >
      {/* Subtle themed base tint across center & side margins */}
      <div
        className={`absolute inset-0 ${isHoliday ? 'opacity-[0.14]' : 'opacity-[0.08]'}`}
        style={{
          background:
            art.archetype === 'floral-tribute'
              ? `radial-gradient(ellipse 68% 48% at 82% 14%, ${primary} 0%, transparent 72%),
                 radial-gradient(ellipse 56% 44% at 14% 88%, ${secondary} 0%, transparent 70%)`
              : art.archetype === 'archway-zen'
                ? `radial-gradient(ellipse 72% 40% at 50% 8%, ${primary} 0%, transparent 70%),
                   radial-gradient(ellipse 58% 40% at 50% 96%, ${secondary} 0%, transparent 72%)`
                : `radial-gradient(ellipse 65% 42% at 15% 18%, ${primary} 0%, transparent 70%),
                   radial-gradient(ellipse 58% 44% at 88% 36%, ${secondary} 0%, transparent 72%),
                   radial-gradient(ellipse 62% 38% at 50% 92%, ${tertiary} 0%, transparent 70%)`,
        }}
      />

      {/* Soft aurora glow orbs on side edges */}
      <div
        className={`${isHoliday ? 'tiki-aurora-drift opacity-[0.17]' : 'opacity-[0.09]'} absolute -top-24 -left-20 w-[340px] h-[340px] rounded-full blur-3xl`}
        style={{ background: primary }}
      />
      <div
        className={`${isHoliday ? 'tiki-aurora-drift-delay opacity-[0.15]' : 'opacity-[0.08]'} absolute top-1/3 -right-24 w-[380px] h-[380px] rounded-full blur-3xl`}
        style={{ background: secondary }}
      />

      {isHoliday && (
        <>
          <svg className="absolute inset-0 w-full h-full opacity-[0.06]" preserveAspectRatio="none">
            <defs>
              <pattern id={`tiki-route-grid-${route}-${art.archetype}`} width="160" height="160" patternUnits="userSpaceOnUse">
                {art.archetype === 'floral-tribute' ? (
                  <circle cx="80" cy="80" r="24" fill="none" stroke={primary} strokeWidth="0.9" strokeDasharray="3 7" />
                ) : art.archetype === 'bold-ticker-zine' ? (
                  <path d="M 0 160 L 160 0" fill="none" stroke="#0f172a" strokeWidth="1" strokeDasharray="4 10" />
                ) : (
                  <>
                    <path d="M 0 120 Q 80 40 160 120" fill="none" stroke="#002B7F" strokeWidth="1.2" strokeDasharray="4 8" />
                    <circle cx="80" cy="78" r="2.2" fill={primary} />
                  </>
                )}
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#tiki-route-grid-${route}-${art.archetype})`} />
          </svg>

          {soaringAsset && (
            <div className="tiki-ad-fly absolute top-20 left-0 opacity-40">
              <img
                src={soaringAsset}
                alt=""
                referrerPolicy="no-referrer"
                className="h-14 w-auto object-contain drop-shadow-md"
              />
            </div>
          )}
        </>
      )}

      <WeatherAmbientOverlay atmosphere={weatherAtmosphere} hasWeather={hasWeather} />
    </div>
  );
}

/**
 * Archetype-aware bottom showcase strip — no longer pastes the exact same truck convoy
 * onto tender themes like Hari Ibu or serene themes like Ramadhan/Lebaran!
 */
export function ThemeBottomShowcase({
  theme,
  route,
  weatherOverlay = 'transparent',
  weatherLabel,
}: {
  theme: HolidayTheme;
  route: HolidayRouteKey;
  weatherOverlay?: string;
  weatherLabel?: string;
}) {
  const { primary, secondary, light } = theme.palette;
  const copy = theme.routeCopy[route] || theme.routeCopy.dashboard;
  const isHoliday = theme.isHoliday !== false;
  const ornaments = getThemeOrnaments(theme);
  const titleFontClass = getHolidayTitleFontClass(theme);
  const { brief: trendBrief } = useLiveThemeTrend(theme);
  const art = resolveThemeArtDirection(theme, route, trendBrief);

  const marqueeItems = [
    '#PaketmuDuniaku',
    'TIKI Lebih Mudah Kirim Paket',
    theme.badgeText,
    ...(trendBrief?.socialHashtags?.slice(0, 2) ?? []),
    ...(weatherLabel ? [weatherLabel] : []),
    copy.title,
  ];

  const renderMiddleStage = () => {
    if (art.footerStyle === 'floral') {
      return (
        <div className="relative z-10 px-5 py-3.5 border-y border-white/15 bg-black/15 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-center sm:text-left space-y-0.5 max-w-2xl">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-rose-200/90">
              {art.surfaceFlavor}
            </p>
            <p className={`text-xs sm:text-[13px] font-medium text-white/95 italic ${titleFontClass}`}>
              {theme.motif === 'hariibu'
                ? '“Terima kasih untuk setiap doa hangat yang menyertai langkah kami setiap hari.”'
                : `“${theme.subtitle}”`}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {ornaments.slice(0, 2).map((orn) => (
              <img
                key={orn.src}
                src={orn.src}
                alt={orn.alt}
                referrerPolicy="no-referrer"
                className="h-7 w-auto object-contain opacity-90 drop-shadow-sm"
              />
            ))}
          </div>
        </div>
      );
    }

    if (art.footerStyle === 'serene') {
      return (
        <div className="relative z-10 px-5 py-3 border-y border-white/15 bg-black/15 flex items-center justify-center gap-4 text-center">
          <span className="h-px w-12 bg-white/30 hidden sm:block" />
          <p className={`text-xs font-medium tracking-wide text-white/90 ${titleFontClass}`}>
            {theme.subtitle}
          </p>
          <span className="h-px w-12 bg-white/30 hidden sm:block" />
        </div>
      );
    }

    if (art.footerStyle === 'wave') {
      return (
        <div className="relative z-10 h-16 overflow-hidden border-y border-white/15 bg-black/15">
          <svg viewBox="0 0 800 32" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-8 w-full opacity-30" aria-hidden="true">
            <path d="M0 16 Q100 0 200 16 T400 16 T600 16 T800 16 L800 32 L0 32 Z" fill={light} />
          </svg>
          <div className="tiki-ad-convoy h-full">
            {[0, 1].map((dup) => (
              <div
                key={dup}
                className="w-1/2 shrink-0 h-full flex items-end justify-around px-10 sm:px-16"
                aria-hidden={dup === 1 ? true : undefined}
              >
                <div className="tiki-horizon-cruise pb-1 shrink-0">
                  <img src="/assets/mascot/mas_tiki_23.png" alt="" referrerPolicy="no-referrer" className="h-12 w-auto object-contain drop-shadow-lg" />
                </div>
                <div className="tiki-convoy-bob-air mb-3.5 shrink-0 opacity-95">
                  <img src="/assets/mascot/mas_tiki_20.png" alt="" referrerPolicy="no-referrer" className="h-10 w-auto object-contain drop-shadow-md" />
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (art.footerStyle === 'editorial') {
      return (
        <div className="relative z-10 px-5 py-3 border-y border-white/15 bg-black/15 flex flex-wrap items-center justify-between gap-3 text-[11px] text-white/85">
          <span className="font-mono uppercase tracking-[0.14em]">
            {art.archetypeLabel} · {art.mascotAnchorLabel}
          </span>
          <span className="font-medium text-white/95">{theme.subtitle}</span>
        </div>
      );
    }

    // Default kinetic/spark/convoy lane for energetic & logistics-forward themes
    return (
      <div className="relative z-10 h-16 overflow-hidden border-y border-white/15 bg-black/15">
        <div
          className="absolute inset-x-0 bottom-2 border-b-2 border-dashed opacity-35"
          style={{ borderColor: light }}
        />
        <div className="tiki-ad-convoy h-full">
          {[0, 1].map((dup) => (
            <div
              key={dup}
              className="w-1/2 shrink-0 h-full flex items-end justify-around px-10 sm:px-16"
              aria-hidden={dup === 1 ? true : undefined}
            >
              <div className="tiki-convoy-bob-road pb-0.5 shrink-0">
                <img
                  src="/assets/mascot/mas_tiki_21.png"
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-12 w-auto object-contain drop-shadow-lg"
                />
              </div>
              <div className="tiki-convoy-bob-air mb-3.5 shrink-0 opacity-95">
                <img
                  src="/assets/mascot/mas_tiki_20.png"
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-10 w-auto object-contain drop-shadow-md"
                />
              </div>
              {isHoliday && (
                <div
                  className="tiki-convoy-bob-air mb-3 shrink-0 opacity-95"
                  style={{ animationDelay: '-1.4s' }}
                >
                  <img
                    src="/assets/mascot/mas_tiki_29.png"
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-9 w-auto object-contain drop-shadow-md"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="relative z-10 mt-auto no-print">
      <div
        className={`relative overflow-hidden mx-3 sm:mx-4 lg:mx-5 mb-3 rounded-2xl border shadow-md ${
          isHoliday ? 'tiki-gradient-flow' : ''
        } ${theme.bannerBgClass} ${theme.bannerBorderClass}`}
      >
        {weatherOverlay && weatherOverlay !== 'transparent' && (
          <div
            className="pointer-events-none absolute inset-0 z-0"
            style={{ background: weatherOverlay }}
            aria-hidden="true"
          />
        )}
        <div
          className={`tiki-ad-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 ${
            isHoliday ? 'opacity-24' : 'opacity-12'
          }`}
          style={{
            background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.6) 50%, transparent 100%)',
          }}
          aria-hidden="true"
        />

        {/* Upper row: Logo + tagline + ornaments + mascot */}
        <div className="relative z-10 px-5 pt-3.5 pb-2.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <TikiLogo variant="dark" size="sm" />
            <div className="min-w-0 border-l border-white/25 pl-3">
              <p className={`text-xs sm:text-sm font-extrabold tracking-tight ${titleFontClass} ${theme.titleClass}`}>
                #PaketmuDuniaku
              </p>
              <p className={`text-[11px] font-medium ${theme.subtitleClass}`}>
                <MarqueeText>
                  TIKI Lebih Mudah Kirim Paket · {theme.badgeText}
                  {trendBrief?.aestheticName ? ` · ${trendBrief.aestheticName}` : ''}
                </MarqueeText>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {art.footerStyle !== 'floral' && (
              <div className="hidden md:flex items-center gap-2.5 pr-1">
                {ornaments.map((orn) => (
                  <img
                    key={orn.src}
                    src={orn.src}
                    alt={orn.alt}
                    referrerPolicy="no-referrer"
                    className="h-7 w-auto object-contain opacity-95 drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]"
                  />
                ))}
              </div>
            )}
            <TikiMascotSvg
              route={route}
              theme={theme}
              slot="footer"
              size="md"
              className={art.mascotAnimClass}
            />
          </div>
        </div>

        {/* Archetype-specific middle visual showcase */}
        {renderMiddleStage()}

        {/* Smooth looping kinetic brand marquee */}
        <div className="relative z-10 overflow-hidden py-2 bg-black/25">
          <div className="tiki-ad-marquee items-center gap-8 text-[11px] font-semibold tracking-wide text-white/90">
            {[...marqueeItems, ...marqueeItems].map((item, idx) => (
              <span key={idx} className="inline-flex items-center gap-3 whitespace-nowrap">
                <span>{item}</span>
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ background: idx % 2 === 0 ? primary : secondary }}
                />
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Seamless themed copyright footer */}
      <footer
        className={`relative overflow-hidden px-4 sm:px-6 lg:px-8 py-3 border-t text-center text-[11px] font-medium ${theme.sidebarBgClass} ${theme.bannerBorderClass} ${theme.sidebarSubtextClass}`}
      >
        <div
          className="absolute inset-x-0 top-0 h-[2px] tiki-gradient-flow"
          style={{ background: theme.accentGradientStyle }}
          aria-hidden="true"
        />
        <span>© {new Date().getFullYear()} by Fariz Naim · PT. TIKI IRHANA BERKAH · Agen Utama Kota Palu</span>
      </footer>
    </div>
  );
}
