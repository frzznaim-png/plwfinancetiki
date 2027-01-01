import { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { DEFAULT_BRANCH } from '../types/finance';
import type { HolidayTheme } from '../lib/holidayTheme';
import { selectNextWelcomeAnimation } from '../lib/welcomeAnimations';
import { resolveWelcomeDirectorSpec, type WelcomeDividerStyle } from '../lib/welcomeThemeDirector';
import { getTheme3dPairForRoute } from '../lib/theme3dAssets';
import { WelcomeThemeScene } from './ThemeIllustrations';
import { ProceduralMenuArtwork } from './ProceduralMenuArtwork';

interface WelcomeSplashOverlayProps {
  theme: HolidayTheme;
  onComplete: () => void;
}

type WelcomeAct = 'logo' | 'corp' | 'title';

const ACT_CORP_MS = 1_800;
const ACT_TITLE_MS = 3_550;
const FADE_OUT_MS = 5_400;
const TOTAL_DURATION_MS = 6_350;

function WelcomeDivider({
  style,
  primary,
  secondary,
}: {
  style: WelcomeDividerStyle;
  primary: string;
  secondary: string;
}) {
  if (style === 'none') return null;

  if (style === 'diamond') {
    return (
      <div className="flex items-center justify-center gap-3 my-1" aria-hidden="true">
        <span className="h-px w-12 sm:w-20" style={{ background: `linear-gradient(90deg, transparent, ${primary})` }} />
        <span className="w-2.5 h-2.5 rotate-45" style={{ background: primary }} />
        <span className="h-px w-12 sm:w-20" style={{ background: `linear-gradient(90deg, ${primary}, transparent)` }} />
      </div>
    );
  }
  if (style === 'wave') {
    return (
      <svg viewBox="0 0 180 18" className="w-36 sm:w-44 h-4 my-0.5 opacity-90" fill="none" aria-hidden="true">
        <path d="M4 9 Q28 2 52 9 T100 9 T148 9 T176 9" stroke={primary} strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (style === 'dots') {
    return (
      <div className="flex items-center gap-2.5 my-1" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className="rounded-full"
            style={{
              width: i === 2 ? '8px' : '4px',
              height: i === 2 ? '8px' : '4px',
              backgroundColor: i % 2 === 0 ? primary : secondary,
            }}
          />
        ))}
      </div>
    );
  }
  if (style === 'chevron') {
    return (
      <svg viewBox="0 0 140 16" className="w-28 sm:w-36 h-3.5 my-0.5" fill="none" aria-hidden="true">
        <polyline points="20,4 32,8 20,12" stroke={primary} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="56,4 70,8 56,12" stroke={secondary} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="94,4 106,8 94,12" stroke={primary} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (style === 'double-line') {
    return (
      <div className="space-y-1 my-1 w-32 sm:w-44" aria-hidden="true">
        <div className="h-[1.5px] w-full" style={{ background: primary, opacity: 0.9 }} />
        <div className="h-px w-3/4 opacity-60" style={{ background: secondary }} />
      </div>
    );
  }
  if (style === 'pulse-ecg') {
    return (
      <svg viewBox="0 0 180 24" className="w-36 sm:w-48 h-5 my-0.5" fill="none" aria-hidden="true">
        <polyline points="0,12 52,12 64,12 72,4 82,20 92,2 102,16 112,12 180,12" stroke={primary} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (style === 'dash-track') {
    return (
      <div className="flex items-center gap-2 my-1" aria-hidden="true">
        <span className="h-1 w-8 rounded-full" style={{ background: primary }} />
        <span className="h-1 w-4 rounded-full opacity-75" style={{ background: secondary }} />
        <span className="h-1 w-2 rounded-full opacity-60" style={{ background: primary }} />
      </div>
    );
  }
  if (style === 'star-rule') {
    return (
      <div className="flex items-center justify-center gap-2 my-1" aria-hidden="true">
        <span className="w-1.5 h-1.5 rotate-45 opacity-70" style={{ background: secondary }} />
        <span className="text-xs leading-none" style={{ color: primary }}>✦</span>
        <span className="w-1.5 h-1.5 rotate-45 opacity-70" style={{ background: secondary }} />
      </div>
    );
  }
  if (style === 'glow-arc') {
    return (
      <svg viewBox="0 0 180 18" className="w-36 sm:w-48 h-4 my-0.5" fill="none" aria-hidden="true">
        <path d="M12 14 Q90 -2 168 14" stroke={primary} strokeWidth="2" strokeLinecap="round" opacity="0.85" />
      </svg>
    );
  }
  if (style === 'brackets') {
    return (
      <span className="text-xs font-mono tracking-[0.3em] opacity-80" style={{ color: primary }} aria-hidden="true">
        [ ── ]
      </span>
    );
  }
  if (style === 'vertical-spine') {
    return null;
  }
  return null;
}

const MOTION_CLASS: Record<string, string> = {
  'curtain-open': 'tiki-wl-unfold',
  'rise-horizon': 'tiki-wl-rise',
  'zoom-burst': 'tiki-wl-zoom',
  'slide-left': 'tiki-wl-slide-l',
  'slide-right': 'tiki-wl-slide-r',
  'unfold-arch': 'tiki-wl-unfold',
  'float-zen': 'tiki-wl-float',
  'drop-lantern': 'tiki-wl-drop',
  'pulse-beat': 'tiki-wl-pulse',
  'wave-glide': 'tiki-wl-wave',
  'diagonal-cut': 'tiki-wl-diagonal',
  'editorial-wipe': 'tiki-wl-wipe',
};

/**
 * Bespoke per-theme Welcome Opening — zero shared dashed curve, zero shared gold divider bars,
 * zero grouped template layouts. Every single holiday and monthly theme renders its own
 * distinct composition, motion, typography rhythm, color story, and illustrated scene.
 */
export function WelcomeSplashOverlay({ theme, onComplete }: WelcomeSplashOverlayProps) {
  const [act, setAct] = useState<WelcomeAct>('logo');
  const [leaving, setLeaving] = useState(false);

  const selection = useMemo(() => selectNextWelcomeAnimation(theme, new Date()), [theme]);
  const spec = useMemo(() => resolveWelcomeDirectorSpec(theme), [theme]);
  const pair3d = useMemo(() => getTheme3dPairForRoute(spec.sceneId, 'dashboard'), [spec.sceneId]);

  useEffect(() => {
    const tCorp = window.setTimeout(() => setAct('corp'), ACT_CORP_MS);
    const tTitle = window.setTimeout(() => setAct('title'), ACT_TITLE_MS);
    const tLeave = window.setTimeout(() => setLeaving(true), FADE_OUT_MS);
    const tDone = window.setTimeout(() => onComplete(), TOTAL_DURATION_MS);

    return () => {
      window.clearTimeout(tCorp);
      window.clearTimeout(tTitle);
      window.clearTimeout(tLeave);
      window.clearTimeout(tDone);
    };
  }, [onComplete]);

  const handleSkip = () => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(onComplete, 600);
  };

  const { headlineFontClass, periodLabel, mascotSrc } = selection;
  const motionClass = MOTION_CLASS[spec.motionVariant] || 'tiki-wl-rise';

  // Decide whether 3D visual sits on the LEFT or RIGHT column (never behind text or mascot!)
  const visualOnLeft = spec.layoutMode === 'split-right' || spec.mascotSide === 'left';

  const brandPosClass = (() => {
    switch (spec.brandPos) {
      case 'top-center':
        return 'top-5 left-1/2 -translate-x-1/2';
      case 'bottom-left':
        return 'bottom-5 left-6';
      default:
        return 'top-5 left-6';
    }
  })();

  const alignItemsClass = visualOnLeft
    ? 'items-center md:items-end text-center md:text-right'
    : 'items-center md:items-start text-center md:text-left';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pembukaan Finance TIKI PLW"
      className={`fixed inset-0 z-[9999] flex flex-col overflow-hidden text-white select-none transition-all duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        leaving
          ? 'opacity-0 scale-[1.03] blur-[5px] pointer-events-none'
          : 'opacity-100 scale-100 blur-0'
      }`}
      style={{ background: spec.bgCss }}
    >
      {/* Unique Per-Theme Full-Screen Illustrated Scene */}
      <WelcomeThemeScene theme={theme} />

      {/* Structural Composition Layers unique to specific themes */}
      {spec.showCurtain && (
        <div className="pointer-events-none absolute inset-0 z-[2]" aria-hidden="true">
          <div
            className="absolute inset-y-0 left-0 w-1/2 tiki-wl-curtain-l"
            style={{ background: 'linear-gradient(90deg, rgba(0,0,0,0.45) 0%, transparent 100%)' }}
          />
          <div
            className="absolute inset-y-0 right-0 w-1/2 tiki-wl-curtain-r"
            style={{ background: 'linear-gradient(270deg, rgba(0,0,0,0.45) 0%, transparent 100%)' }}
          />
        </div>
      )}

      {spec.showDiagonal && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 bottom-0 w-[55vw] -skew-x-12 opacity-22 border-l-2"
          style={{
            background: `linear-gradient(135deg, ${spec.accentPrimary}, transparent 75%)`,
            borderColor: spec.accentPrimary,
          }}
        />
      )}

      {spec.showArch && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-0 w-[min(86vw,740px)] h-[86vh] rounded-t-full border-t-2 border-x-2 opacity-30"
          style={{ borderColor: spec.accentPrimary }}
        />
      )}

      {spec.showEditorialBorder && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-5 sm:inset-8 border opacity-30"
          style={{ borderColor: spec.accentPrimary }}
        />
      )}

      {spec.layoutMode === 'twin-pillar' && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-y-10 left-5 sm:left-10 w-[3px] opacity-40"
            style={{ background: `linear-gradient(180deg, transparent, ${spec.accentPrimary}, transparent)` }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-y-10 right-5 sm:right-10 w-[3px] opacity-40"
            style={{ background: `linear-gradient(180deg, transparent, ${spec.accentSecondary}, transparent)` }}
          />
        </>
      )}

      {spec.layoutMode === 'radial-burst' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[26rem] h-[26rem] sm:w-[34rem] sm:h-[34rem] rounded-full opacity-22 blur-3xl"
          style={{ background: `radial-gradient(circle, ${spec.accentPrimary} 0%, transparent 70%)` }}
        />
      )}

      {/* Soft readable vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(circle at 50% 50%, transparent 40%, rgba(0,0,0,0.38) 100%)' }}
        aria-hidden="true"
      />

      {/* Skip button */}
      <button
        type="button"
        onClick={handleSkip}
        className="absolute top-5 right-5 z-30 inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold tracking-wide text-white/80 hover:text-white transition-colors cursor-pointer"
      >
        <span>Lewati</span>
        <ArrowRight className="w-3 h-3" />
      </button>

      {/* Positioned Brand Mark (varies by theme!) */}
      {act !== 'logo' && (
        <div className={`absolute ${brandPosClass} z-20 flex items-center gap-2.5 opacity-85 transition-opacity duration-500`}>
          <img
            src="/assets/tiki-logo-white.png"
            alt="Logo TIKI"
            draggable={false}
            className="h-4 sm:h-5 w-auto object-contain select-none pointer-events-none"
          />
          <span className="hidden sm:inline-block text-[10px] font-semibold tracking-[0.14em] text-white/70">
            {DEFAULT_BRANCH}
          </span>
        </div>
      )}

      {/* Main Zero-Collision Stage: strict separated columns for Text, 3D Visual, and Mascot */}
      {act === 'logo' ? (
        <div className="relative z-20 flex-1 flex items-center justify-center px-6 py-16">
          <div key="act-logo" className={`flex flex-col items-center text-center gap-4 ${motionClass}`}>
            <img
              src="/assets/tiki-logo-white.png"
              alt="Logo TIKI"
              draggable={false}
              className="h-12 sm:h-16 w-auto object-contain select-none pointer-events-none drop-shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
            />
            <p
              className="text-xs sm:text-sm font-semibold tracking-[0.16em]"
              style={{ color: spec.accentPrimary }}
            >
              {spec.openingBadge}
            </p>
          </div>
        </div>
      ) : (
        <div className="relative z-20 flex-1 flex flex-col justify-center w-full max-w-6xl mx-auto px-6 sm:px-12 lg:px-16 pt-16 pb-8">
          <div
            className={`flex flex-col-reverse md:flex-row items-center justify-between gap-6 md:gap-12 lg:gap-16 ${
              visualOnLeft ? 'md:flex-row-reverse' : ''
            }`}
          >
            {/* COLUMN 1: Pure Unobstructed Text + Optional Mascot Underneath (zero overlap!) */}
            <div className={`flex-1 min-w-0 flex flex-col ${alignItemsClass} gap-5`}>
              {act === 'corp' && (
                <div
                  key="act-corp"
                  className={`flex flex-col ${alignItemsClass} gap-2.5 ${
                    spec.dividerStyle === 'vertical-spine' ? 'border-l-4 pl-5' : ''
                  } ${motionClass}`}
                  style={spec.dividerStyle === 'vertical-spine' ? { borderColor: spec.accentPrimary } : undefined}
                >
                  <p
                    className="text-xs sm:text-sm font-bold tracking-[0.14em]"
                    style={{ color: spec.accentPrimary }}
                  >
                    {spec.openingBadge}
                  </p>
                  <p
                    className={`text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-[0.05em] leading-tight text-white drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)] ${headlineFontClass}`}
                  >
                    PT. TIKI IRHANA BERKAH
                  </p>
                  <WelcomeDivider
                    style={spec.dividerStyle}
                    primary={spec.accentPrimary}
                    secondary={spec.accentSecondary}
                  />
                  <p className="text-xs sm:text-sm font-medium tracking-[0.2em] text-white/85">
                    {DEFAULT_BRANCH}
                  </p>
                </div>
              )}

              {act === 'title' && (
                <div
                  key="act-title"
                  className={`flex flex-col ${alignItemsClass} gap-2.5 ${
                    spec.dividerStyle === 'vertical-spine' ? 'border-l-4 pl-5' : ''
                  } ${motionClass}`}
                  style={spec.dividerStyle === 'vertical-spine' ? { borderColor: spec.accentPrimary } : undefined}
                >
                  <p
                    className="text-xs font-bold tracking-[0.18em]"
                    style={{ color: spec.accentSecondary }}
                  >
                    Selamat Datang di
                  </p>
                  <h1
                    className={`text-3xl sm:text-5xl font-extrabold tracking-[0.02em] leading-tight drop-shadow-[0_6px_18px_rgba(0,0,0,0.5)] ${headlineFontClass}`}
                    style={{ color: spec.textPrimary }}
                  >
                    Finance TIKI PLW
                  </h1>
                  <WelcomeDivider
                    style={spec.dividerStyle}
                    primary={spec.accentPrimary}
                    secondary={spec.accentSecondary}
                  />
                  <p className="text-xs sm:text-sm font-medium text-white/90 max-w-lg leading-relaxed drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]">
                    {spec.subtitleLine}
                  </p>
                  <p
                    className="text-[11px] font-bold tracking-[0.14em] pt-0.5"
                    style={{ color: spec.accentPrimary }}
                  >
                    {periodLabel}
                  </p>
                </div>
              )}

              {/* Mascot placed in its OWN clean slot directly below the text (far from the 3D prop!) */}
              {spec.mascotSide !== 'hidden' && (
                <div className="pt-1 hidden sm:flex items-end" aria-hidden="true">
                  <img
                    src={mascotSrc}
                    alt="Maskot 3D Mas TIKI"
                    draggable={false}
                    className="h-24 md:h-28 lg:h-32 w-auto object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.45)] tiki-gala-mascot-float opacity-95"
                  />
                </div>
              )}
            </div>

            {/* COLUMN 2: Dedicated Exclusive 3D Sticker OR Unique Procedural Studio Crest (zero duplicates!) */}
            <div className="shrink-0 flex flex-col items-center justify-center gap-3 p-2 overflow-visible">
              {pair3d ? (
                <img
                  src={pair3d.primary.src}
                  alt={pair3d.primary.alt}
                  draggable={false}
                  className="tiki-3d-prop tiki-3d-float-slow pointer-events-none select-none object-contain h-44 sm:h-52 md:h-60 lg:h-68 w-auto max-w-[80vw] md:max-w-[38vw]"
                />
              ) : (
                <ProceduralMenuArtwork
                  theme={theme}
                  sceneId={spec.sceneId}
                  route="dashboard"
                  size={220}
                  className="tiki-3d-float-slow h-44 sm:h-52 md:h-60 w-auto"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
