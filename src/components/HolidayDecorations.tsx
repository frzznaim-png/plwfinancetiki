import { useEffect, useMemo, useState } from 'react';
import {
  HelpCircle,
  Eye,
  EyeOff,
  Copy,
  Check,
  Heart,
  Compass,
} from 'lucide-react';
import type { HolidayMotif, HolidayRouteKey, HolidayTheme } from '../lib/holidayTheme';
import { buildRouteQuotePool } from '../lib/holidayQuotes';
import { getHolidayTitleFontClass } from '../lib/mascotAssets';
import {
  getHariIbuTributes,
  resolveThemeArtDirection,
  type ThemeArtDirection,
} from '../lib/themeArtDirection';
import { useLiveThemeTrend } from '../lib/liveThemeTrends';
import { TikiMascotSvg } from './TikiMascotSvg';
import { MarqueeText } from './MarqueeText';
import { OfficialAnniversaryEmblem } from './OfficialAnniversaryEmblem';
import {
  isAnniversaryLogoMotif,
  resolveYearFromThemeLabel,
  useOfficialAnniversary,
} from '../lib/officialAnniversaryLogos';

function Sparkle({
  cx,
  cy,
  size = 6,
  fill,
  className = '',
}: {
  cx: number;
  cy: number;
  size?: number;
  fill: string;
  className?: string;
}) {
  const s = size;
  const inner = s * 0.28;
  const d = `M ${cx} ${cy - s} L ${cx + inner} ${cy - inner} L ${cx + s} ${cy} L ${cx + inner} ${cy + inner} L ${cx} ${cy + s} L ${cx - inner} ${cy + inner} L ${cx - s} ${cy} L ${cx - inner} ${cy - inner} Z`;
  return <path d={d} fill={fill} className={className} />;
}

function FireworkBurst({
  cx,
  cy,
  r = 18,
  color,
  coreColor,
  className = 'holiday-burst',
}: {
  cx: number;
  cy: number;
  r?: number;
  color: string;
  coreColor: string;
  className?: string;
}) {
  const rays = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  return (
    <g className={className}>
      {rays.map((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        const inner = idx % 2 === 0 ? r * 0.34 : r * 0.48;
        const outer = idx % 2 === 0 ? r : r * 0.72;
        return (
          <line
            key={deg}
            x1={cx + Math.cos(rad) * inner}
            y1={cy + Math.sin(rad) * inner}
            x2={cx + Math.cos(rad) * outer}
            y2={cy + Math.sin(rad) * outer}
            stroke={color}
            strokeWidth={idx % 2 === 0 ? 1.8 : 1.2}
            strokeLinecap="round"
            opacity={idx % 2 === 0 ? 0.92 : 0.7}
          />
        );
      })}
      <circle cx={cx} cy={cy} r={r * 0.16} fill={coreColor} />
    </g>
  );
}

function HangingLantern({
  x,
  height = 24,
  bodyColor,
  trimColor,
  className = 'holiday-sway',
}: {
  x: number;
  height?: number;
  bodyColor: string;
  trimColor: string;
  className?: string;
}) {
  return (
    <g className={className}>
      <line x1={x} y1={0} x2={x} y2={height} stroke={trimColor} strokeWidth="1.2" opacity="0.85" />
      <rect x={x - 5} y={height} width={10} height={3} rx={1} fill={trimColor} />
      <ellipse cx={x} cy={height + 11} rx={9} ry={8.5} fill={bodyColor} stroke={trimColor} strokeWidth="1.1" />
      <ellipse cx={x} cy={height + 11} rx={4} ry={8.5} fill="none" stroke={trimColor} strokeWidth="0.8" opacity="0.7" />
      <rect x={x - 4} y={height + 19} width={8} height={2.5} rx={1} fill={trimColor} />
      <line x1={x} y1={height + 21.5} x2={x} y2={height + 28} stroke={trimColor} strokeWidth="1.3" />
    </g>
  );
}

function BotanicalLineArt({ color, accent }: { color: string; accent: string }) {
  return (
    <svg
      viewBox="0 0 220 120"
      className="pointer-events-none absolute right-2 bottom-0 w-48 sm:w-64 h-28 opacity-28"
      aria-hidden="true"
    >
      <path d="M 190 120 C 175 78, 138 56, 90 36" fill="none" stroke={color} strokeWidth="1.6" />
      <path d="M 162 82 C 142 74, 130 82, 118 96" fill="none" stroke={color} strokeWidth="1.2" />
      <path d="M 140 60 C 138 40, 152 24, 170 20" fill="none" stroke={color} strokeWidth="1.2" />
      <ellipse cx="116" cy="96" rx="10" ry="5" transform="rotate(-24 116 96)" fill={color} opacity="0.5" />
      <ellipse cx="170" cy="20" rx="11" ry="5.5" transform="rotate(-18 170 20)" fill={color} opacity="0.55" />
      <circle cx="90" cy="36" r="12" fill="none" stroke={accent} strokeWidth="1.4" />
      <circle cx="90" cy="36" r="5" fill={accent} opacity="0.6" />
      <path d="M 78 36 Q 90 18 102 36 Q 90 54 78 36 Z" fill={color} opacity="0.28" />
      <Sparkle cx={48} cy={28} size={5} fill={accent} className="holiday-twinkle-slow" />
      <Sparkle cx={198} cy={40} size={4} fill={color} className="holiday-twinkle" />
    </svg>
  );
}

function BannerRiddleControl({
  hasRiddle,
  riddleOpen,
  onToggle,
}: {
  hasRiddle: boolean;
  riddleOpen: boolean;
  onToggle: () => void;
}) {
  if (!hasRiddle) return null;
  return (
    <button
      type="button"
      onClick={onToggle}
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-white/14 hover:bg-white/24 text-white border border-white/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      aria-expanded={riddleOpen}
    >
      <HelpCircle className="w-3 h-3" />
      <span>{riddleOpen ? 'Tutup Tebakan' : 'Tebak-tebakan'}</span>
    </button>
  );
}

function MascotFigure({
  route,
  theme,
  art,
  className = '',
  size = 'lg',
}: {
  route: HolidayRouteKey;
  theme: HolidayTheme;
  art: ThemeArtDirection;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <TikiMascotSvg
      route={route}
      theme={theme}
      slot="banner"
      size={size}
      className={`${art.mascotAnimClass} ${className}`}
    />
  );
}

function splitBannerTitle(rawTitle: string, theme: HolidayTheme): {
  mainHeadline: string;
  cornerHoliday: string | null;
} {
  const parts = rawTitle.split(/\s+[—–]\s+/);
  if (parts.length >= 2) {
    return {
      mainHeadline: parts[0].trim(),
      cornerHoliday: parts.slice(1).join(' · ').trim(),
    };
  }
  if (theme.isHoliday !== false) {
    const label = theme.sidebarChip || theme.badgeText;
    return {
      mainHeadline: rawTitle,
      cornerHoliday: label && label.toLowerCase() !== rawTitle.toLowerCase() ? label : null,
    };
  }
  return {
    mainHeadline: rawTitle,
    cornerHoliday: null,
  };
}

function CornerHolidayStamp({
  label,
  archetype,
  titleFontClass,
  className = '',
}: {
  label: string | null;
  archetype: ThemeArtDirection['archetype'];
  titleFontClass: string;
  className?: string;
}) {
  if (!label) return null;

  const styleClass =
    archetype === 'bold-ticker-zine'
      ? 'font-mono uppercase tracking-[0.14em] px-2.5 py-1 rounded-sm border-2 border-white/60 bg-black/25 shadow-[2px_2px_0_rgba(0,0,0,0.28)]'
      : archetype === 'kinetic-countdown'
        ? 'uppercase tracking-[0.16em] px-3 py-1 rounded-none -skew-x-6 bg-white/15 border border-white/35'
        : archetype === 'floral-tribute'
          ? 'tracking-[0.06em] px-2.5 py-1 rounded-lg bg-white/14 border border-rose-200/45'
          : archetype === 'archway-zen'
            ? 'tracking-[0.1em] px-2.5 py-1 rounded-lg bg-black/20 border border-white/25'
            : archetype === 'editorial-poster'
              ? 'font-mono uppercase tracking-[0.12em] px-2.5 py-0.5 rounded-sm border-b-2 border-white/60 bg-white/10'
              : 'px-2.5 py-1 rounded-lg bg-white/14 border border-white/25';

  return (
    <span
      className={`inline-flex items-center text-[11px] sm:text-xs font-extrabold text-amber-100 whitespace-nowrap leading-none ${styleClass} ${titleFontClass} ${className}`}
    >
      {label}
    </span>
  );
}

/**
 * Motif-specific SVG watermark driven directly by art.ornamentKind so even themes
 * within the same structural rhythm carry a distinct graphic emblem.
 */
function ThemeOrnamentWatermark({
  kind,
  color,
  accent,
}: {
  kind: ThemeArtDirection['ornamentKind'];
  color: string;
  accent: string;
}) {
  if (kind === 'gear-badge') {
    return (
      <svg viewBox="0 0 120 120" className="pointer-events-none absolute right-24 top-1/2 -translate-y-1/2 w-28 h-28 opacity-[0.14]" aria-hidden="true">
        <circle cx="60" cy="60" r="32" fill="none" stroke={accent} strokeWidth="10" strokeDasharray="12 8" />
        <circle cx="60" cy="60" r="16" fill="none" stroke={color} strokeWidth="4" />
        <circle cx="60" cy="60" r="5" fill={accent} />
      </svg>
    );
  }
  if (kind === 'youth-chevron') {
    return (
      <svg viewBox="0 0 140 100" className="pointer-events-none absolute right-28 top-1/2 -translate-y-1/2 w-32 h-24 opacity-[0.18]" aria-hidden="true">
        <polyline points="20,20 56,50 20,80" fill="none" stroke={accent} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="54,20 90,50 54,80" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="88,20 124,50 88,80" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" opacity="0.65" />
      </svg>
    );
  }
  if (kind === 'bunting-flags') {
    return (
      <svg viewBox="0 0 360 36" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-0 h-8 w-full opacity-90" aria-hidden="true">
        <path d="M0 4 Q90 18 180 4 T360 4" fill="none" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.7" />
        {[24, 62, 100, 138, 222, 260, 298, 336].map((x, idx) => (
          <polygon
            key={x}
            points={`${x - 12},${idx % 2 === 0 ? 8 : 7} ${x + 12},${idx % 2 === 0 ? 7 : 8} ${x},26`}
            fill={idx % 2 === 0 ? '#FFFFFF' : '#FDE68A'}
            opacity={idx % 2 === 0 ? 0.9 : 0.72}
          />
        ))}
      </svg>
    );
  }
  if (kind === 'pixel-confetti') {
    return (
      <svg viewBox="0 0 180 90" className="pointer-events-none absolute right-24 top-2 w-40 h-20 opacity-40" aria-hidden="true">
        <rect x="12" y="10" width="8" height="8" fill="#FBBF24" />
        <rect x="36" y="28" width="6" height="6" fill="#FFFFFF" />
        <rect x="64" y="12" width="10" height="10" fill={accent} />
        <rect x="98" y="42" width="7" height="7" fill="#34D399" />
        <rect x="128" y="16" width="9" height="9" fill="#FFFFFF" opacity="0.7" />
        <rect x="150" y="54" width="6" height="6" fill="#FBBF24" />
      </svg>
    );
  }
  if (kind === 'compass-rose' || kind === 'globe-orbit') {
    return (
      <svg viewBox="0 0 120 120" className="pointer-events-none absolute right-20 top-1/2 -translate-y-1/2 w-28 h-28 opacity-[0.14]" aria-hidden="true">
        <circle cx="60" cy="60" r="44" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="4 4" />
        <ellipse cx="60" cy="60" rx="22" ry="44" fill="none" stroke={accent} strokeWidth="1.4" />
        <line x1="16" y1="60" x2="104" y2="60" stroke="#FFFFFF" strokeWidth="1.2" />
        <polygon points="60,18 68,60 60,102 52,60" fill={color} opacity="0.65" />
      </svg>
    );
  }
  if (kind === 'ketupat-diamond' || kind === 'batik-medallion') {
    return (
      <svg viewBox="0 0 120 120" className="pointer-events-none absolute right-16 top-1/2 -translate-y-1/2 w-28 h-28 opacity-[0.16]" aria-hidden="true">
        <polygon points="60,12 108,60 60,108 12,60" fill="none" stroke={accent} strokeWidth="2.5" />
        <polygon points="60,26 94,60 60,94 26,60" fill="none" stroke={color} strokeWidth="1.8" />
        <line x1="36" y1="36" x2="84" y2="84" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.7" />
        <line x1="84" y1="36" x2="36" y2="84" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.7" />
      </svg>
    );
  }
  if (kind === 'lotus-bloom' || kind === 'floral-garland' || kind === 'easter-bloom') {
    return (
      <svg viewBox="0 0 120 100" className="pointer-events-none absolute right-24 bottom-0 w-32 h-24 opacity-[0.16]" aria-hidden="true">
        <ellipse cx="60" cy="66" rx="14" ry="30" fill={accent} />
        <ellipse cx="60" cy="66" rx="14" ry="28" transform="rotate(-32 60 66)" fill={color} opacity="0.8" />
        <ellipse cx="60" cy="66" rx="14" ry="28" transform="rotate(32 60 66)" fill={color} opacity="0.8" />
      </svg>
    );
  }
  if (kind === 'stock-candles' || kind === 'pulse-line') {
    return (
      <svg viewBox="0 0 180 70" className="pointer-events-none absolute right-20 bottom-2 w-44 h-16 opacity-[0.18]" aria-hidden="true">
        <polyline points="0,54 32,46 58,52 86,28 112,38 146,16 180,22" fill="none" stroke="#34D399" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return null;
}

export function HolidayBannerStrip({
  theme,
  route = 'dashboard',
  weatherOverlay = 'transparent',
}: {
  theme: HolidayTheme | null;
  route?: HolidayRouteKey;
  weatherOverlay?: string;
}) {
  const [riddleOpen, setRiddleOpen] = useState(false);
  const [answerShown, setAnswerShown] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [quoteExiting, setQuoteExiting] = useState(false);
  const [tributeIdx, setTributeIdx] = useState(0);
  const [copiedTribute, setCopiedTribute] = useState(false);

  // Silently auto-fetch today's internet trend in the background (hidden from user-facing banners)
  const { brief: trendBrief } = useLiveThemeTrend(theme);

  // Automatically resolve official year logo & tagline for HUT TIKI / HUT RI (zero upload)
  const annivMotif = theme && isAnniversaryLogoMotif(theme.motif) ? theme.motif : null;
  const annivYear = annivMotif ? resolveYearFromThemeLabel(annivMotif, theme?.yearLabel) : new Date().getFullYear();
  const { record: annivRecord } = useOfficialAnniversary(annivMotif, annivYear);

  const quotePool = useMemo(() => {
    if (!theme) return [];
    const base = buildRouteQuotePool(theme, route);
    const enriched = [...base];
    if (trendBrief?.isLive && trendBrief.headlineTwist && !enriched.includes(trendBrief.headlineTwist)) {
      enriched.unshift(trendBrief.headlineTwist);
    }
    if (annivRecord?.officialTagline && !enriched.includes(annivRecord.officialTagline)) {
      enriched.unshift(annivRecord.officialTagline);
    }
    return enriched;
  }, [theme, route, trendBrief, annivRecord]);

  const themeKey = theme ? `${theme.motif}:${theme.title}:${route}` : '';

  useEffect(() => {
    setQuoteIdx(0);
    setQuoteExiting(false);
    if (quotePool.length <= 1) return;

    let swapTimer: number | undefined;
    const interval = window.setInterval(() => {
      setQuoteExiting(true);
      swapTimer = window.setTimeout(() => {
        setQuoteIdx((prev) => (prev + 1) % quotePool.length);
        setQuoteExiting(false);
      }, 280);
    }, 10_000);

    return () => {
      window.clearInterval(interval);
      if (swapTimer !== undefined) {
        window.clearTimeout(swapTimer);
      }
    };
  }, [themeKey, quotePool.length]);

  const QUOTE_ENTER_CLASSES = [
    'tiki-quote-in-glide',
    'tiki-quote-in-flip',
    'tiki-quote-in-rise',
    'tiki-quote-in-unveil',
  ];
  const quoteAnimClass = quoteExiting
    ? 'tiki-quote-out'
    : QUOTE_ENTER_CLASSES[quoteIdx % QUOTE_ENTER_CLASSES.length];

  if (!theme) return null;

  const copy = theme.routeCopy[route] || theme.routeCopy.dashboard;
  const activeSubtitle = quotePool[quoteIdx] || copy.subtitle;
  const riddle = theme.riddle;
  const isHoliday = theme.isHoliday !== false;
  const titleFontClass = getHolidayTitleFontClass(theme);
  const art = resolveThemeArtDirection(theme, route, trendBrief);
  const { mainHeadline, cornerHoliday } = splitBannerTitle(copy.title, theme);
  const isHariIbu = theme.motif === 'hariibu';
  const tributes = getHariIbuTributes();
  const activeTribute = tributes[tributeIdx % tributes.length];

  const handleToggleRiddle = () => {
    setRiddleOpen((prev) => !prev);
    if (riddleOpen) setAnswerShown(false);
  };

  const handleCopyTribute = async () => {
    try {
      await navigator.clipboard.writeText(`${activeTribute} #HariIbu #TIKIPLW`);
      setCopiedTribute(true);
      window.setTimeout(() => setCopiedTribute(false), 2000);
    } catch {
      // Clipboard fallback ignored safely
    }
  };

  const sharedOverlays = (
    <>
      {weatherOverlay && weatherOverlay !== 'transparent' && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: weatherOverlay }}
          aria-hidden="true"
        />
      )}
      <div
        className={`tiki-ad-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 ${
          isHoliday ? 'opacity-20' : 'opacity-10'
        }`}
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.5) 50%, transparent 100%)',
        }}
        aria-hidden="true"
      />
    </>
  );

  const riddleDrawer = riddle && riddleOpen ? (
    <div className="tiki-riddle-reveal relative z-20 mt-3 pt-3 border-t border-white/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <TikiMascotSvg route={route} theme={theme} slot="riddle" size="sm" className="hidden sm:block" />
        <div className="text-[11.5px] sm:text-xs text-white/95 space-y-1 max-w-3xl">
          <p className="font-semibold">
            <span className="text-amber-200 mr-1.5">Tebak Kurir:</span>
            {riddle.question}
          </p>
          {riddle.hint && !answerShown && (
            <p className="text-[11px] text-white/75 italic">Petunjuk: {riddle.hint}</p>
          )}
          {answerShown && (
            <p className="text-[11.5px] text-emerald-200 font-semibold">
              Jawaban: {riddle.answer}
            </p>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setAnswerShown((prev) => !prev)}
        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/30 text-[11px] font-bold text-white transition-colors cursor-pointer shrink-0 self-start sm:self-center"
      >
        {answerShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
        <span>{answerShown ? 'Sembunyikan' : 'Lihat Jawaban'}</span>
      </button>
    </div>
  ) : null;

  // --- ARCHETYPE 1: FLORAL TRIBUTE (Hari Ibu, Kartini, Valentine, Keluarga, Lansia) ---
  // Asymmetric arched sanctuary + overhanging top-right mascot + botanical linework + interactive tribute note
  if (art.archetype === 'floral-tribute') {
    return (
      <div
        className={`${copy.bgClass} ${copy.borderClass} border rounded-2xl px-5 sm:px-7 py-5 mb-5 overflow-visible relative shadow-md no-print`}
        role="status"
        aria-label={copy.title}
      >
        <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none" aria-hidden="true">
          {sharedOverlays}
          {/* Warm editorial arch silhouette on the right */}
          <div
            className="absolute -right-8 -top-12 w-56 h-56 sm:w-72 sm:h-72 rounded-full border border-white/20"
            style={{ background: 'radial-gradient(circle, rgba(253,230,138,0.22) 0%, transparent 70%)' }}
          />
          <BotanicalLineArt color={theme.palette.primary} accent={theme.palette.secondary} />
          {/* Gentle drifting floral petals */}
          <span
            className="tiki-petal-drift absolute top-2 right-28 w-2.5 h-1.5 rounded-full"
            style={{ background: theme.palette.primary, animationDelay: '0s' }}
          />
          <span
            className="tiki-petal-drift absolute top-0 right-44 w-2 h-1.5 rounded-full"
            style={{ background: theme.palette.secondary, animationDelay: '-2.6s' }}
          />
        </div>

        {/* Mascot overhanging gracefully from TOP-RIGHT corner (completely different spot!) */}
        <div className="hidden sm:block absolute -top-5 right-5 z-20 pointer-events-none">
          <div className="relative">
            <div
              className="absolute inset-1 rounded-full blur-xl opacity-45"
              style={{ background: theme.palette.secondary }}
              aria-hidden="true"
            />
            <MascotFigure route={route} theme={theme} art={art} size="lg" className="relative h-[104px] max-w-[120px] drop-shadow-[0_12px_20px_rgba(0,0,0,0.36)]" />
          </div>
        </div>

        <div className="relative z-10 sm:pr-32 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold uppercase tracking-[0.18em] text-white/85">
            <div className="flex items-center gap-2">
              <Heart className="w-3.5 h-3.5 text-rose-200 fill-rose-200/80" />
              <span>{art.taglinePrefix}</span>
              <span aria-hidden="true" className="opacity-50">·</span>
              <span>{copy.tag}</span>
            </div>
            <CornerHolidayStamp label={cornerHoliday} archetype={art.archetype} titleFontClass={titleFontClass} />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div className="space-y-1">
              <h3 className={`text-xl sm:text-2xl lg:text-[26px] font-bold leading-tight ${titleFontClass} ${theme.titleClass}`}>
                {mainHeadline}
              </h3>
              <p
                key={`${themeKey}:${quoteIdx}`}
                className={`text-xs sm:text-[13px] leading-relaxed max-w-2xl ${quoteAnimClass} ${theme.subtitleClass}`}
              >
                {isHariIbu ? activeTribute : activeSubtitle}
              </p>
            </div>
            <div className="sm:hidden self-end">
              <MascotFigure route={route} theme={theme} art={art} size="md" />
            </div>
          </div>

          {(isHariIbu || riddle) && (
            <div className="pt-1 flex flex-wrap items-center justify-end gap-2 border-t border-white/15">
              {isHariIbu && (
                <>
                  <button
                    type="button"
                    onClick={() => setTributeIdx((prev) => (prev + 1) % tributes.length)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] font-semibold bg-white/12 hover:bg-white/22 text-white border border-white/25 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Heart className="w-3 h-3" />
                    <span>Ganti Ucapan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyTribute()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] font-semibold bg-rose-100/95 hover:bg-white text-rose-950 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedTribute ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedTribute ? 'Tersalin' : 'Salin Ucapan'}</span>
                  </button>
                </>
              )}
              <BannerRiddleControl hasRiddle={Boolean(riddle)} riddleOpen={riddleOpen} onToggle={handleToggleRiddle} />
            </div>
          )}
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // --- UNIQUE BANNER FRAME: OFFSET-ZINE (HUT RI — Ceremonial Merah-Putih Bunting Stage) ---
  if (art.bannerFrame === 'offset-zine') {
    return (
      <div
        className={`${copy.bgClass} ${copy.borderClass} border-2 rounded-2xl px-5 sm:px-7 pt-8 pb-5 mb-5 relative overflow-hidden shadow-lg no-print`}
        role="status"
        aria-label={copy.title}
      >
        {sharedOverlays}
        <ThemeOrnamentWatermark kind={art.ornamentKind} color={theme.palette.primary} accent={theme.palette.secondary} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2 bg-white/85" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-x-0 bottom-2 h-1 bg-amber-300/65" aria-hidden="true" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              {isAnniversaryLogoMotif(theme.motif) && (
                <OfficialAnniversaryEmblem
                  motif={theme.motif}
                  yearLabel={theme.yearLabel}
                  size="md"
                  surface="dark"
                />
              )}
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-amber-200">
                  {copy.tag} · {art.taglinePrefix}
                </p>
                {annivRecord?.officialTagline && (
                  <p className="text-[11px] font-semibold text-white/95 truncate max-w-md">
                    “{annivRecord.officialTagline}”
                  </p>
                )}
              </div>
            </div>
            <h3 className={`text-xl sm:text-2xl lg:text-[26px] font-black tracking-tight leading-tight ${titleFontClass} ${theme.titleClass}`}>
              {mainHeadline}
            </h3>
            <p
              key={`${themeKey}:${quoteIdx}`}
              className={`text-xs sm:text-[13px] leading-relaxed max-w-2xl ${quoteAnimClass} ${theme.subtitleClass}`}
            >
              {activeSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <BannerRiddleControl hasRiddle={Boolean(riddle)} riddleOpen={riddleOpen} onToggle={handleToggleRiddle} />
            </div>
          </div>

          <div className="flex flex-col items-end justify-between gap-2 shrink-0">
            <CornerHolidayStamp label={cornerHoliday} archetype={art.archetype} titleFontClass={titleFontClass} />
            <MascotFigure
              route={route}
              theme={theme}
              art={art}
              size="lg"
              className="h-[88px] sm:h-[108px] max-w-[120px] -mb-3"
            />
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // --- UNIQUE BANNER FRAME: TICKET-NOTCH (Sumpah Pemuda, Valentine, Pramuka, Desember — Boarding Pass / Event Ticket) ---
  if (art.bannerFrame === 'ticket-notch') {
    return (
      <div
        className={`${copy.bgClass} ${copy.borderClass} border rounded-2xl mb-5 relative overflow-hidden shadow-md no-print`}
        role="status"
        aria-label={copy.title}
      >
        {sharedOverlays}
        {/* Circular ticket punch notches left & right */}
        <span
          className="pointer-events-none hidden sm:block absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full"
          style={{ backgroundColor: 'var(--tiki-canvas-bg, #f4f6fa)' }}
          aria-hidden="true"
        />
        <span
          className="pointer-events-none hidden sm:block absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full"
          style={{ backgroundColor: 'var(--tiki-canvas-bg, #f4f6fa)' }}
          aria-hidden="true"
        />
        <ThemeOrnamentWatermark kind={art.ornamentKind} color={theme.palette.primary} accent={theme.palette.secondary} />

        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-[1fr_auto] items-stretch">
          <div className="px-5 sm:px-7 py-4 sm:py-5 space-y-1.5 flex flex-col justify-center">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/15 border border-white/25 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200">
                PASS · {copy.tag}
              </span>
              <CornerHolidayStamp label={cornerHoliday} archetype={art.archetype} titleFontClass={titleFontClass} />
            </div>
            <h3 className={`text-lg sm:text-2xl font-black tracking-tight ${titleFontClass} ${theme.titleClass}`}>
              {mainHeadline}
            </h3>
            <p
              key={`${themeKey}:${quoteIdx}`}
              className={`text-xs sm:text-[12.5px] leading-snug max-w-xl ${quoteAnimClass} ${theme.subtitleClass}`}
            >
              {activeSubtitle}
            </p>
            {riddle && (
              <div className="pt-1">
                <BannerRiddleControl hasRiddle={Boolean(riddle)} riddleOpen={riddleOpen} onToggle={handleToggleRiddle} />
              </div>
            )}
          </div>

          {/* Ticket stub column separated by dashed tear line */}
          <div className="sm:w-44 px-4 py-3 border-t sm:border-t-0 sm:border-l-2 border-dashed border-white/35 bg-black/15 flex flex-col items-center justify-center gap-1 text-center">
            <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-white/70">
              {theme.yearLabel}
            </span>
            <MascotFigure
              route={route}
              theme={theme}
              art={art}
              size="md"
              className="h-[78px] sm:h-[88px] max-w-[104px]"
            />
            <span className="font-mono text-[9px] tracking-[0.22em] text-amber-200/90 uppercase">
              {art.taglinePrefix}
            </span>
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // --- UNIQUE BANNER FRAME: POSTER-BAND (Hari Buruh, Kesaktian, Kejaksaan — Industrial Accent Spine Banner) ---
  if (art.bannerFrame === 'poster-band') {
    return (
      <div
        className={`${copy.bgClass} ${copy.borderClass} border border-l-[10px] border-l-amber-400 rounded-xl px-5 sm:px-6 py-4 mb-5 relative overflow-hidden shadow-md no-print`}
        role="status"
        aria-label={copy.title}
      >
        {sharedOverlays}
        <ThemeOrnamentWatermark kind={art.ornamentKind} color={theme.palette.primary} accent={theme.palette.secondary} />
        <div
          className="pointer-events-none absolute right-0 inset-y-0 w-3 opacity-80"
          style={{
            background:
              'repeating-linear-gradient(-45deg, #FBBF24 0 8px, #0F172A 8px 16px)',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.2em] text-amber-300">
                {art.taglinePrefix} // {copy.tag}
              </p>
              <CornerHolidayStamp label={cornerHoliday} archetype={art.archetype} titleFontClass={titleFontClass} />
            </div>
            <h3 className={`text-xl sm:text-2xl lg:text-[26px] font-black uppercase tracking-tight leading-none ${titleFontClass} ${theme.titleClass}`}>
              {mainHeadline}
            </h3>
            <p
              key={`${themeKey}:${quoteIdx}`}
              className={`text-xs sm:text-[12.5px] leading-snug max-w-2xl ${quoteAnimClass} ${theme.subtitleClass}`}
            >
              {activeSubtitle}
            </p>
            {riddle && (
              <div className="pt-0.5">
                <BannerRiddleControl hasRiddle={Boolean(riddle)} riddleOpen={riddleOpen} onToggle={handleToggleRiddle} />
              </div>
            )}
          </div>

          <div className="shrink-0 flex items-center justify-center rounded-xl bg-black/20 border border-white/15 px-3 py-1.5">
            <MascotFigure
              route={route}
              theme={theme}
              art={art}
              size="lg"
              className="h-[82px] sm:h-[98px] max-w-[112px]"
            />
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // --- UNIQUE BANNER FRAME: CORNER-CUT (HUT TIKI, Pahlawan, Pekerja, TNI, May Express, Oct Global, Nov Mountain) ---
  if (art.bannerFrame === 'corner-cut') {
    return (
      <div
        className={`${copy.bgClass} ${copy.borderClass} border px-5 sm:px-7 py-4 mb-5 relative overflow-hidden shadow-lg no-print`}
        style={{
          clipPath: 'polygon(0 0, calc(100% - 34px) 0, 100% 34px, 100% 100%, 24px 100%, 0 calc(100% - 24px))',
        }}
        role="status"
        aria-label={copy.title}
      >
        {sharedOverlays}
        <ThemeOrnamentWatermark kind={art.ornamentKind} color={theme.palette.primary} accent={theme.palette.secondary} />
        <div
          className="pointer-events-none absolute -right-12 -top-8 bottom-0 w-1/2 -skew-x-12 opacity-18 border-l border-white/40"
          style={{ background: `linear-gradient(135deg, ${theme.palette.primary}, transparent 75%)` }}
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                {isAnniversaryLogoMotif(theme.motif) ? (
                  <>
                    <OfficialAnniversaryEmblem
                      motif={theme.motif}
                      yearLabel={theme.yearLabel}
                      size="sm"
                      surface="dark"
                    />
                    {annivRecord?.officialTagline && (
                      <span className="font-mono text-[10.5px] font-bold tracking-[0.1em] uppercase text-amber-200 max-w-[260px] truncate">
                        “{annivRecord.officialTagline}”
                      </span>
                    )}
                  </>
                ) : (
                  <span className="font-mono text-[10.5px] font-bold tracking-[0.2em] uppercase text-amber-200">
                    {theme.yearLabel} · {art.taglinePrefix}
                  </span>
                )}
              </div>
              <CornerHolidayStamp label={cornerHoliday} archetype={art.archetype} titleFontClass={titleFontClass} />
            </div>
            <h3 className={`text-lg sm:text-xl lg:text-2xl font-extrabold tracking-tight ${titleFontClass} ${theme.titleClass}`}>
              {mainHeadline}
            </h3>
            <p
              key={`${themeKey}:${quoteIdx}`}
              className={`text-xs sm:text-[12.5px] leading-snug max-w-2xl ${quoteAnimClass} ${theme.subtitleClass}`}
            >
              {activeSubtitle}
            </p>
            {riddle && (
              <div className="pt-0.5">
                <BannerRiddleControl hasRiddle={Boolean(riddle)} riddleOpen={riddleOpen} onToggle={handleToggleRiddle} />
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 shrink-0 pr-2">
            <MascotFigure
              route={route}
              theme={theme}
              art={art}
              size="lg"
              className="h-[90px] sm:h-[106px] max-w-[120px] -my-2"
            />
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // --- ARCHETYPE 2: KINETIC COUNTDOWN (New Year, Kebangkitan, Jan Newstart) ---
  // Bold diagonal split + monumental year numeral + diagonal soaring mascot
  if (art.archetype === 'kinetic-countdown') {
    return (
      <div
        className={`${copy.bgClass} ${copy.borderClass} border rounded-2xl px-4 sm:px-6 py-4 mb-5 overflow-hidden relative shadow-md tiki-gradient-flow no-print`}
        role="status"
        aria-label={copy.title}
      >
        {sharedOverlays}
        <ThemeOrnamentWatermark kind={art.ornamentKind} color={theme.palette.primary} accent={theme.palette.secondary} />
        {/* Diagonal speed geometry panel */}
        <div
          className="pointer-events-none absolute -right-12 -top-8 bottom-0 w-1/2 -skew-x-12 opacity-20 border-l border-white/40"
          style={{ background: `linear-gradient(135deg, ${theme.palette.primary}, transparent 75%)` }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute right-28 top-1/2 -translate-y-1/2 text-[68px] sm:text-[92px] font-black tracking-tighter leading-none text-white/[0.08] select-none hidden md:block font-mono"
          aria-hidden="true"
        >
          {theme.yearLabel}
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                {isAnniversaryLogoMotif(theme.motif) ? (
                  <>
                    <OfficialAnniversaryEmblem
                      motif={theme.motif}
                      yearLabel={theme.yearLabel}
                      size="sm"
                      surface="dark"
                    />
                    {annivRecord?.officialTagline && (
                      <span className="font-mono text-[10.5px] font-bold tracking-[0.1em] uppercase text-amber-200 max-w-[260px] truncate">
                        “{annivRecord.officialTagline}”
                      </span>
                    )}
                  </>
                ) : (
                  <span className="font-mono text-[10.5px] font-bold tracking-[0.2em] uppercase text-amber-200">
                    {theme.yearLabel} · {art.taglinePrefix}
                  </span>
                )}
                <span aria-hidden="true" className="text-white/40">·</span>
                <span className="text-[10.5px] font-semibold text-white/85">{copy.tag}</span>
              </div>
              <CornerHolidayStamp label={cornerHoliday} archetype={art.archetype} titleFontClass={titleFontClass} />
            </div>
            <h3 className={`text-lg sm:text-xl lg:text-2xl font-extrabold tracking-tight ${titleFontClass} ${theme.titleClass}`}>
              {mainHeadline}
            </h3>
            <p
              key={`${themeKey}:${quoteIdx}`}
              className={`text-xs sm:text-[12.5px] leading-snug max-w-2xl ${quoteAnimClass} ${theme.subtitleClass}`}
            >
              {activeSubtitle}
            </p>
            <div className="pt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <BannerRiddleControl hasRiddle={Boolean(riddle)} riddleOpen={riddleOpen} onToggle={handleToggleRiddle} />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 shrink-0">
            <svg viewBox="0 0 90 64" className="hidden lg:block w-20 h-14 opacity-85" aria-hidden="true">
              <FireworkBurst cx={30} cy={28} r={16} color={theme.palette.primary} coreColor={theme.palette.light} />
              <path d="M8 54 L84 18" stroke={theme.palette.secondary} strokeWidth="2" strokeDasharray="6 4" opacity="0.7" />
              <Sparkle cx={72} cy={46} size={5} fill={theme.palette.light} className="holiday-twinkle-fast" />
            </svg>
            <MascotFigure
              route={route}
              theme={theme}
              art={art}
              size="lg"
              className="h-[92px] sm:h-[108px] max-w-[126px] -my-2"
            />
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // --- ARCHETYPE 4: ARCHWAY ZEN (Lebaran, Ramadhan, Idul Adha, Maulid, Isra Mikraj, Nyepi, Waisak) ---
  // Calm symmetrical dome silhouette + lanterns + bottom-left grounded mascot
  if (art.archetype === 'archway-zen') {
    return (
      <div
        className={`${copy.bgClass} ${copy.borderClass} border rounded-2xl px-5 sm:px-7 pt-5 pb-4 mb-5 overflow-hidden relative shadow-sm no-print ${
          art.bannerFrame === 'double-border' ? 'ring-1 ring-inset ring-amber-200/45 outline outline-1 outline-offset-[-6px] outline-white/20' : ''
        }`}
        role="status"
        aria-label={copy.title}
      >
        {sharedOverlays}
        <ThemeOrnamentWatermark kind={art.ornamentKind} color={theme.palette.primary} accent={theme.palette.secondary} />
        {/* Hanging lantern pair tucked top-right */}
        <svg viewBox="0 0 120 72" className="pointer-events-none absolute top-0 right-6 w-28 h-16 opacity-85" aria-hidden="true">
          <HangingLantern x={34} height={8} bodyColor={theme.palette.primary} trimColor={theme.palette.light} />
          <HangingLantern x={84} height={16} bodyColor={theme.palette.secondary} trimColor={theme.palette.primary} />
        </svg>
        {/* Subtle centered arch frame line */}
        <div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-10 w-[72%] h-40 rounded-b-2xl border-b border-x border-white/15"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
          <div className="shrink-0 order-2 sm:order-1 -mb-4 pt-1">
            <MascotFigure
              route={route}
              theme={theme}
              art={art}
              size="lg"
              className="h-[88px] sm:h-[104px] max-w-[116px]"
            />
          </div>
          <div className="min-w-0 flex-1 text-center sm:text-left space-y-1.5 order-1 sm:order-2">
            <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
              <p className="text-[10.5px] font-semibold tracking-[0.2em] uppercase text-white/80">
                {copy.tag} · {theme.yearLabel}
              </p>
              <CornerHolidayStamp label={cornerHoliday} archetype={art.archetype} titleFontClass={titleFontClass} />
            </div>
            <h3 className={`text-lg sm:text-2xl font-bold tracking-tight ${titleFontClass} ${theme.titleClass}`}>
              {mainHeadline}
            </h3>
            <p
              key={`${themeKey}:${quoteIdx}`}
              className={`text-xs sm:text-[13px] leading-relaxed max-w-2xl ${quoteAnimClass} ${theme.subtitleClass}`}
            >
              {activeSubtitle}
            </p>
            {riddle && (
              <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start">
                <BannerRiddleControl hasRiddle={Boolean(riddle)} riddleOpen={riddleOpen} onToggle={handleToggleRiddle} />
              </div>
            )}
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // --- ARCHETYPE 5: EDITORIAL POSTER (Buku, Pers, Tritura, Guru, Batik, Dokter, Bidan, PMI, Gizi, Tani) ---
  // Split magazine layout: crisp copy left + inset right visual frame
  if (art.archetype === 'editorial-poster') {
    const flipMascotLeft = art.bannerFrame === 'editorial-left';
    return (
      <div
        className={`${copy.bgClass} ${copy.borderClass} border rounded-xl overflow-hidden mb-5 relative shadow-sm no-print ${
          art.bannerFrame === 'double-border' ? 'ring-1 ring-inset ring-white/35 outline outline-1 outline-offset-[-5px] outline-white/20' : ''
        }`}
        role="status"
        aria-label={copy.title}
      >
        {sharedOverlays}
        <ThemeOrnamentWatermark kind={art.ornamentKind} color={theme.palette.primary} accent={theme.palette.secondary} />
        <div
          className={`relative z-10 grid grid-cols-1 ${
            flipMascotLeft ? 'sm:grid-cols-[auto_1fr]' : 'sm:grid-cols-[1fr_auto]'
          } items-stretch`}
        >
          <div className={`p-4 sm:p-5 space-y-2 flex flex-col justify-center ${flipMascotLeft ? 'sm:order-2' : 'sm:order-1'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-white/80">
                {art.taglinePrefix} — {copy.tag}
              </span>
              <div className="flex items-center gap-2">
                <CornerHolidayStamp label={cornerHoliday} archetype={art.archetype} titleFontClass={titleFontClass} />
                <BannerRiddleControl hasRiddle={Boolean(riddle)} riddleOpen={riddleOpen} onToggle={handleToggleRiddle} />
              </div>
            </div>
            <h3 className={`text-lg sm:text-xl lg:text-2xl font-bold leading-snug ${titleFontClass} ${theme.titleClass}`}>
              {mainHeadline}
            </h3>
            <p
              key={`${themeKey}:${quoteIdx}`}
              className={`text-xs sm:text-[12.5px] leading-relaxed max-w-2xl ${quoteAnimClass} ${theme.subtitleClass}`}
            >
              {activeSubtitle}
            </p>
          </div>

          <div
            className={`sm:w-44 lg:w-52 px-4 py-3 sm:py-0 flex items-end justify-center border-t sm:border-t-0 ${
              flipMascotLeft ? 'sm:order-1 sm:border-r' : 'sm:order-2 sm:border-l'
            } border-white/15 bg-black/15 relative`}
          >
            <svg viewBox="0 0 24 24" className="absolute top-3 left-3 w-4 h-4 pointer-events-none" aria-hidden="true">
              <Sparkle cx={12} cy={12} size={6} fill={theme.palette.primary} className="holiday-twinkle" />
            </svg>
            <MascotFigure
              route={route}
              theme={theme}
              art={art}
              size="lg"
              className="h-[88px] sm:h-[108px] max-w-[126px] pb-1"
            />
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // --- ARCHETYPE 6: FROST STAGE (Natal, Imlek, Paskah, Jumat Agung, Kenaikan) ---
  // Layered crystalline glass facets + floating DUO mascots
  if (art.archetype === 'frost-stage') {
    return (
      <div
        className={`${copy.bgClass} ${copy.borderClass} border rounded-2xl px-5 sm:px-6 py-4 mb-5 overflow-hidden relative shadow-md no-print`}
        role="status"
        aria-label={copy.title}
      >
        {sharedOverlays}
        <ThemeOrnamentWatermark kind={art.ornamentKind} color={theme.palette.primary} accent={theme.palette.secondary} />
        {/* Crystalline diamond facets */}
        <svg viewBox="0 0 260 110" className="pointer-events-none absolute right-0 top-0 w-72 h-full opacity-20" aria-hidden="true">
          <polygon points="140,0 260,0 210,110 90,110" fill={theme.palette.light} opacity="0.25" />
          <polygon points="190,10 250,55 180,105" fill="none" stroke={theme.palette.primary} strokeWidth="1.2" />
          <Sparkle cx={152} cy={26} size={6} fill={theme.palette.light} className="holiday-twinkle" />
          <Sparkle cx={228} cy={78} size={5} fill={theme.palette.secondary} className="holiday-twinkle-fast" />
        </svg>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-white/85">
              <div className="flex items-center gap-2">
                <span>{copy.tag}</span>
                <span aria-hidden="true" className="opacity-50">·</span>
                <span>{theme.yearLabel}</span>
              </div>
              <CornerHolidayStamp label={cornerHoliday} archetype={art.archetype} titleFontClass={titleFontClass} />
            </div>
            <h3 className={`text-lg sm:text-2xl font-bold tracking-tight ${titleFontClass} ${theme.titleClass}`}>
              {mainHeadline}
            </h3>
            <p
              key={`${themeKey}:${quoteIdx}`}
              className={`text-xs sm:text-[12.5px] leading-snug max-w-xl ${quoteAnimClass} ${theme.subtitleClass}`}
            >
              {activeSubtitle}
            </p>
            <div className="pt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <BannerRiddleControl hasRiddle={Boolean(riddle)} riddleOpen={riddleOpen} onToggle={handleToggleRiddle} />
            </div>
          </div>

          <div className="flex items-end justify-end gap-1 shrink-0">
            {art.secondaryMascotSrc && (
              <img
                src={art.secondaryMascotSrc}
                alt=""
                referrerPolicy="no-referrer"
                className="hidden md:block h-14 w-auto object-contain opacity-85 -mr-3 mb-4 tiki-plane-arc drop-shadow-md"
              />
            )}
            <MascotFigure
              route={route}
              theme={theme}
              art={art}
              size="lg"
              className="h-[92px] sm:h-[108px] max-w-[120px]"
            />
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // --- ARCHETYPE 7: MARITIME HORIZON (Darma Samudra, Juli Maritim, TNI, Veteran, Kejaksaan, Aug Archipelago) ---
  // Wave horizon divider + compass linework + bottom-left sailing mascot
  if (art.archetype === 'maritime-horizon') {
    return (
      <div
        className={`${copy.bgClass} ${copy.borderClass} border rounded-2xl px-4 sm:px-6 pt-4 pb-5 mb-5 overflow-hidden relative shadow-sm no-print`}
        role="status"
        aria-label={copy.title}
      >
        {sharedOverlays}
        <ThemeOrnamentWatermark kind={art.ornamentKind} color={theme.palette.primary} accent={theme.palette.secondary} />
        {/* Panoramic wave curve */}
        <svg viewBox="0 0 800 44" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-9 w-full opacity-25" aria-hidden="true">
          <path d="M0 24 Q120 4 240 24 T480 24 T720 24 T800 20 L800 44 L0 44 Z" fill={theme.palette.light} />
          <path d="M0 32 Q160 14 320 32 T640 32 T800 28 L800 44 L0 44 Z" fill={theme.palette.primary} opacity="0.5" />
        </svg>

        <div className="relative z-10 flex items-end justify-between gap-4">
          <div className="shrink-0 hidden sm:block -mb-2">
            <MascotFigure
              route={route}
              theme={theme}
              art={art}
              size="lg"
              className="h-[88px] sm:h-[102px] max-w-[116px]"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-white/85">
              <div className="flex items-center gap-2">
                <Compass className="w-3.5 h-3.5" />
                <span>{copy.tag}</span>
                <span aria-hidden="true" className="opacity-50">·</span>
                <span>{art.taglinePrefix}</span>
              </div>
              <CornerHolidayStamp label={cornerHoliday} archetype={art.archetype} titleFontClass={titleFontClass} />
            </div>
            <h3 className={`text-lg sm:text-2xl font-extrabold tracking-tight ${titleFontClass} ${theme.titleClass}`}>
              {mainHeadline}
            </h3>
            <p
              key={`${themeKey}:${quoteIdx}`}
              className={`text-xs sm:text-[12.5px] leading-snug max-w-2xl ${quoteAnimClass} ${theme.subtitleClass}`}
            >
              {activeSubtitle}
            </p>
            <div className="pt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <BannerRiddleControl hasRiddle={Boolean(riddle)} riddleOpen={riddleOpen} onToggle={handleToggleRiddle} />
            </div>
          </div>

          <div className="sm:hidden shrink-0">
            <MascotFigure route={route} theme={theme} art={art} size="sm" />
          </div>
        </div>
        {riddleDrawer}
      </div>
    );
  }

  // --- ARCHETYPE 8: MINIMAL STUDIO (Normal monthly themes with ROTATING mascot position!) ---
  const isLeftAnchor = art.mascotAnchor === 'left-peek' || art.mascotAnchor === 'bottom-left-anchor' || art.mascotAnchor === 'horizon-sail';

  return (
    <div
      className={`${copy.bgClass} ${copy.borderClass} border rounded-2xl px-4 sm:px-5 py-3.5 mb-4 overflow-hidden relative shadow-sm no-print`}
      role="status"
      aria-label={copy.title}
    >
      {sharedOverlays}
      <ThemeOrnamentWatermark kind={art.ornamentKind} color={theme.palette.primary} accent={theme.palette.secondary} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] opacity-60" style={{ background: theme.accentGradientStyle }} aria-hidden="true" />

      <div className="relative z-10 flex items-center justify-between gap-3.5">
        {isLeftAnchor && (
          <div className="shrink-0">
            <MascotFigure
              route={route}
              theme={theme}
              art={art}
              size="md"
              className="hidden sm:block h-[76px] max-w-[96px]"
            />
            <MascotFigure route={route} theme={theme} art={art} size="sm" className="sm:hidden" />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-bold uppercase tracking-[0.14em] text-white/85">{copy.tag}</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span className="text-white/75">{art.conceptName}</span>
            </div>
            <CornerHolidayStamp label={cornerHoliday} archetype={art.archetype} titleFontClass={titleFontClass} />
          </div>
          <h3 className={`text-sm sm:text-base lg:text-[18px] font-extrabold tracking-tight ${titleFontClass} ${theme.titleClass}`}>
            {mainHeadline}
          </h3>
          <p
            key={`${themeKey}:${quoteIdx}`}
            className={`text-[11.5px] sm:text-xs leading-snug max-w-2xl ${quoteAnimClass} ${theme.subtitleClass}`}
          >
            {activeSubtitle}
          </p>
          {riddle && (
            <div className="pt-0.5">
              <BannerRiddleControl hasRiddle={Boolean(riddle)} riddleOpen={riddleOpen} onToggle={handleToggleRiddle} />
            </div>
          )}
        </div>

        {!isLeftAnchor && (
          <div className="shrink-0">
            <MascotFigure
              route={route}
              theme={theme}
              art={art}
              size="md"
              className="hidden sm:block h-[78px] max-w-[98px]"
            />
            <MascotFigure route={route} theme={theme} art={art} size="sm" className="sm:hidden" />
          </div>
        )}
      </div>
      {riddleDrawer}
    </div>
  );
}

export function HolidaySidebarBackdrop({ theme }: { theme: HolidayTheme | null }) {
  if (!theme) return null;
  const { primary, secondary, tertiary, light } = theme.palette;
  const isHoliday = theme.isHoliday !== false;
  const art = resolveThemeArtDirection(theme);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute -top-12 -right-10 w-44 h-44 rounded-full opacity-18 blur-3xl"
        style={{ background: primary }}
      />
      <div
        className="absolute bottom-16 -left-12 w-40 h-40 rounded-full opacity-14 blur-3xl"
        style={{ background: secondary }}
      />

      {isHoliday && (
        <svg viewBox="0 0 120 120" className="absolute top-12 -right-3 w-24 h-24 opacity-50">
          {art.archetype === 'archway-zen' ? (
            <>
              <HangingLantern x={78} height={14} bodyColor={primary} trimColor={light} />
              <HangingLantern x={102} height={6} bodyColor={secondary} trimColor={primary} />
            </>
          ) : art.archetype === 'floral-tribute' ? (
            <>
              <circle cx={88} cy={38} r={18} fill="none" stroke={primary} strokeWidth="1.2" opacity="0.6" />
              <circle cx={88} cy={38} r={7} fill={secondary} opacity="0.5" />
              <Sparkle cx={56} cy={22} size={4.5} fill={light} className="holiday-twinkle-slow" />
            </>
          ) : theme.motif === 'imlek' ? (
            <HangingLantern x={88} height={10} bodyColor="#EF4444" trimColor={primary} />
          ) : theme.motif === 'hutri' ? (
            <>
              <path d="M20 4 Q70 28 120 6" fill="none" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.7" />
              <polygon points="48,14 68,17 56,34" fill="#FFFFFF" opacity="0.9" />
              <polygon points="78,17 98,14 88,33" fill="#EF4444" stroke="#FFFFFF" strokeWidth="0.9" />
            </>
          ) : (
            <>
              <FireworkBurst cx={80} cy={40} r={20} color={primary} coreColor={light} />
              <Sparkle cx={44} cy={24} size={4.5} fill={light} className="holiday-twinkle" />
              <Sparkle cx={102} cy={72} size={5} fill={secondary} className="holiday-twinkle-fast" />
            </>
          )}
        </svg>
      )}

      <svg viewBox="0 0 248 90" className={`absolute bottom-24 left-0 w-full h-24 ${isHoliday ? 'opacity-40' : 'opacity-20'}`}>
        {isHoliday && (
          <>
            <Sparkle cx={28} cy={42} size={5} fill={primary} className="holiday-twinkle-slow" />
            <Sparkle cx={216} cy={28} size={6} fill={light} className="holiday-twinkle" />
            <circle cx={68} cy={70} r={2.2} fill={tertiary} className="holiday-drift" />
          </>
        )}
        <path d="M12 78 Q124 52 236 78" fill="none" stroke={primary} strokeWidth="1" opacity="0.4" strokeDasharray="4 4" />
      </svg>
    </div>
  );
}

export function HolidaySidebarBadge({ theme }: { theme: HolidayTheme | null }) {
  if (!theme) return null;
  const titleFontClass = getHolidayTitleFontClass(theme);
  const art = resolveThemeArtDirection(theme);

  const shapeClass =
    art.archetype === 'bold-ticker-zine'
      ? 'rounded-sm border-2 shadow-[2px_2px_0_rgba(0,0,0,0.3)] font-mono uppercase'
      : art.archetype === 'floral-tribute' || art.archetype === 'archway-zen'
        ? 'rounded-lg px-2.5 tracking-[0.14em] uppercase'
        : art.archetype === 'kinetic-countdown'
          ? 'rounded-none -skew-x-6 px-3 tracking-widest uppercase'
          : art.archetype === 'editorial-poster'
            ? 'rounded-sm border-l-2 pl-2 pr-2.5 font-mono uppercase'
            : art.archetype === 'frost-stage'
              ? 'rounded-xl backdrop-blur-sm border-white/35'
              : 'rounded-md';

  return (
    <div
      className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold tracking-wide shadow-xs ${shapeClass} ${theme.badgeClass}`}
    >
      <svg viewBox="0 0 16 16" className="w-3 h-3 shrink-0" aria-hidden="true">
        <Sparkle cx={8} cy={8} size={6.5} fill={theme.palette.primary} className="holiday-twinkle" />
      </svg>
      <span className={titleFontClass}>{theme.sidebarChip}</span>
    </div>
  );
}

export function HolidayLoginHeroOverlay({ theme }: { theme: HolidayTheme | null }) {
  if (!theme) return null;
  const isHoliday = theme.isHoliday !== false;

  return (
    <div className="pointer-events-none absolute inset-0 z-[5] overflow-hidden" aria-hidden="true">
      <div
        className={`tiki-ad-sheen absolute inset-y-0 left-0 w-1/3 ${isHoliday ? 'opacity-18' : 'opacity-10'}`}
        style={{
          background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.45) 50%, transparent 100%)',
        }}
      />
    </div>
  );
}

export function HolidayLoginBadge({
  theme,
  mode = 'login',
}: {
  theme: HolidayTheme | null;
  mode?: 'login' | 'register';
}) {
  if (!theme) return null;

  const titleFontClass = getHolidayTitleFontClass(theme);
  const art = resolveThemeArtDirection(theme);
  const headline = mode === 'register' ? `Daftar Akun · ${theme.badgeText}` : theme.title;
  const sub =
    mode === 'register'
      ? `Selamat bergabung pada ${theme.badgeText} bersama tim TIKI PLW.`
      : theme.subtitle;

  const mascotLeft = art.mascotAnchor === 'left-peek' || art.mascotAnchor === 'bottom-left-anchor';

  return (
    <div
      className={`${theme.bannerBgClass} ${theme.bannerBorderClass} ${
        theme.isHoliday !== false ? 'tiki-gradient-flow' : ''
      } border rounded-xl px-4 py-2.5 mb-5 flex items-center justify-between gap-3 overflow-hidden relative shadow-xs`}
    >
      {mascotLeft && (
        <div className="relative z-10 shrink-0">
          <TikiMascotSvg route="dashboard" theme={theme} slot="login" size="md" className={art.mascotAnimClass} />
        </div>
      )}
      <div className="relative z-10 min-w-0 flex-1">
        <p className={`text-[10px] font-extrabold uppercase tracking-wider ${theme.titleClass}`}>
          {theme.badgeText}
        </p>
        <p className={`text-xs sm:text-[13.5px] font-extrabold text-white ${titleFontClass}`}>
          <MarqueeText>{headline}</MarqueeText>
        </p>
        <p className={`text-[10.5px] leading-snug ${theme.subtitleClass}`}>
          <MarqueeText>{sub}</MarqueeText>
        </p>
      </div>
      {!mascotLeft && (
        <div className="relative z-10 shrink-0">
          <TikiMascotSvg route="dashboard" theme={theme} slot="login" size="md" className={art.mascotAnimClass} />
        </div>
      )}
    </div>
  );
}

export type { HolidayMotif };
