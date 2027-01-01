import type { ReactNode } from 'react';
import type { HolidayTheme, HolidayRouteKey } from '../lib/holidayTheme';
import { resolveWelcomeDirectorSpec, type WelcomeSceneId } from '../lib/welcomeThemeDirector';
import { getTheme3dAsset, getTheme3dAssetForRoute } from '../lib/theme3dAssets';

export type ThemeVisualStage = WelcomeSceneId | 'maritime' | 'generic';

/**
 * Resolves the exact per-theme visual stage without collapsing distinct holidays
 * or monthly themes into shared template buckets.
 */
export function getThemeVisualStage(theme: HolidayTheme | null): ThemeVisualStage {
  if (!theme) return 'generic';
  return resolveWelcomeDirectorSpec(theme).sceneId;
}

/* ---------- Reusable crisp vector illustrations ---------- */

/** Decorated Christmas tree with star, garland, ornaments, and gift boxes */
function ChristmasTreeSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 140" className={className} fill="none" aria-hidden="true">
      {/* Trunk */}
      <rect x="52" y="112" width="16" height="20" rx="2" fill="#78350F" />
      {/* Layered pine boughs */}
      <path d="M60 18 L92 60 H28 Z" fill="#166534" />
      <path d="M60 36 L98 84 H22 Z" fill="#15803D" />
      <path d="M60 56 L108 114 H12 Z" fill="#14532D" />
      {/* Warm golden garlands */}
      <path d="M40 52 Q60 66 80 52" stroke="#FDE047" strokeWidth="2.5" strokeLinecap="round" opacity="0.9" />
      <path d="M28 78 Q60 96 92 78" stroke="#FDE047" strokeWidth="2.5" strokeLinecap="round" opacity="0.9" />
      <path d="M20 104 Q60 120 100 104" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
      {/* Ornaments */}
      <circle cx="52" cy="48" r="4" fill="#EF4444" />
      <circle cx="70" cy="54" r="3.5" fill="#FBBF24" />
      <circle cx="42" cy="76" r="4.5" fill="#FCA5A5" />
      <circle cx="62" cy="74" r="4" fill="#EF4444" />
      <circle cx="78" cy="82" r="3.8" fill="#60A5FA" />
      <circle cx="34" cy="102" r="4.2" fill="#FBBF24" />
      <circle cx="58" cy="100" r="4.5" fill="#EF4444" />
      <circle cx="84" cy="104" r="4.2" fill="#FDE68A" />
      {/* Star topper */}
      <path d="M60 4 L64 14 L75 14 L66 20 L69 30 L60 24 L51 30 L54 20 L45 14 L56 14 Z" fill="#FDE047" />
      {/* Gift boxes */}
      <rect x="20" y="114" width="20" height="18" rx="2" fill="#DC2626" />
      <rect x="28" y="114" width="4" height="18" fill="#FDE047" />
      <rect x="20" y="121" width="20" height="4" fill="#FDE047" />
      <rect x="78" y="117" width="22" height="15" rx="2" fill="#2563EB" />
      <rect x="87" y="117" width="4" height="15" fill="#FEF08A" />
      <rect x="78" y="123" width="22" height="3.5" fill="#FEF08A" />
    </svg>
  );
}

/** Flying Santa sleigh & two reindeer silhouette */
function SantaSleighSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 80" className={className} fill="none" aria-hidden="true">
      {/* Reins */}
      <path d="M84 44 Q122 36 164 42" stroke="#FDE68A" strokeWidth="1.4" opacity="0.85" />
      <path d="M82 48 Q138 42 206 40" stroke="#FDE68A" strokeWidth="1.2" opacity="0.7" />
      {/* Sleigh & Santa */}
      <g fill="#FEF3C7">
        <path d="M18 52 C24 58, 72 58, 86 48 L88 42 C72 48, 34 48, 22 44 C18 42, 16 48, 18 52 Z" />
        <path d="M14 60 H84 C92 60 96 54 94 49" stroke="#FDE68A" strokeWidth="2.8" fill="none" strokeLinecap="round" />
        {/* Sack */}
        <circle cx="38" cy="36" r="10" fill="#DC2626" />
        {/* Santa body & hat */}
        <circle cx="58" cy="36" r="9" fill="#EF4444" />
        <circle cx="58" cy="24" r="5.5" fill="#FEF3C7" />
        <path d="M52 21 L60 12 L68 22 Z" fill="#DC2626" />
        <circle cx="60" cy="11" r="2.2" fill="#FFFFFF" />
      </g>
      {/* Reindeer 1 */}
      <g transform="translate(148, 22)" fill="#FDE68A">
        <ellipse cx="20" cy="24" rx="14" ry="7" />
        <rect x="10" y="29" width="2.8" height="14" rx="1.4" transform="rotate(14 10 29)" />
        <rect x="27" y="29" width="2.8" height="14" rx="1.4" transform="rotate(-18 27 29)" />
        <path d="M29 20 L38 8 L45 11 L38 22 Z" />
        <path d="M39 8 L36 1 M39 8 L43 1 M42 10 L46 5" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="46" cy="11" r="2" fill="#EF4444" />
      </g>
      {/* Reindeer 2 (lead) */}
      <g transform="translate(198, 16)" fill="#FEF3C7">
        <ellipse cx="20" cy="24" rx="14" ry="7" />
        <rect x="10" y="29" width="2.8" height="14" rx="1.4" transform="rotate(16 10 29)" />
        <rect x="27" y="29" width="2.8" height="14" rx="1.4" transform="rotate(-22 27 29)" />
        <path d="M29 20 L38 8 L45 11 L38 22 Z" />
        <path d="M39 8 L36 1 M39 8 L43 1 M42 10 L46 5" stroke="#FEF3C7" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="46" cy="11" r="2.6" fill="#EF4444" />
      </g>
    </svg>
  );
}

/** Graceful mosque skyline with crescent domes & minarets */
function MosqueSkylineSvg({
  className = '',
  color = '#FDE68A',
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg viewBox="0 0 280 120" className={className} fill="none" aria-hidden="true">
      {/* Left minaret */}
      <rect x="24" y="42" width="12" height="78" fill={color} opacity="0.28" />
      <path d="M22 42 L30 22 L38 42 Z" fill={color} opacity="0.35" />
      <circle cx="30" cy="19" r="2.5" fill={color} opacity="0.8" />
      {/* Side dome left */}
      <path d="M46 120 V82 C46 58, 94 58, 94 82 V120 Z" fill={color} opacity="0.24" />
      {/* Main grand dome */}
      <path d="M96 120 V68 C96 28, 184 28, 184 68 V120 Z" fill={color} opacity="0.3" />
      <line x1="140" y1="22" x2="140" y2="38" stroke={color} strokeWidth="2" opacity="0.85" />
      <path d="M140 12 A6 6 0 1 0 144 22 A4.5 4.5 0 1 1 140 12 Z" fill={color} opacity="0.9" />
      {/* Arched doorway */}
      <path d="M126 120 V94 C126 82, 154 82, 154 94 V120 Z" fill={color} opacity="0.45" />
      {/* Side dome right */}
      <path d="M186 120 V82 C186 58, 234 58, 234 82 V120 Z" fill={color} opacity="0.24" />
      {/* Right minaret */}
      <rect x="244" y="42" width="12" height="78" fill={color} opacity="0.28" />
      <path d="M242 42 L250 22 L258 42 Z" fill={color} opacity="0.35" />
      <circle cx="250" cy="19" r="2.5" fill={color} opacity="0.8" />
    </svg>
  );
}

/** Desert camel caravan silhouette crossing twilight dunes */
function CamelCaravanSvg({
  className = '',
  color = '#FDE68A',
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg viewBox="0 0 280 90" className={className} fill="none" aria-hidden="true">
      {/* Dunes */}
      <path d="M0 72 Q70 50 140 68 T280 62 L280 90 L0 90 Z" fill={color} opacity="0.18" />
      {/* Camel 1 */}
      <g transform="translate(46, 30)" fill={color} opacity="0.72">
        <path d="M8 22 C12 10, 22 10, 26 20 C30 12, 38 12, 42 22 L48 18 L54 12 L58 14 L54 20 L48 26 V40 H44 V29 L38 29 V40 H34 V28 L22 28 V40 H18 V29 L12 29 V40 H8 Z" />
      </g>
      {/* Camel 2 */}
      <g transform="translate(116, 26) scale(0.85)" fill={color} opacity="0.65">
        <path d="M8 22 C12 10, 22 10, 26 20 C30 12, 38 12, 42 22 L48 18 L54 12 L58 14 L54 20 L48 26 V40 H44 V29 L38 29 V40 H34 V28 L22 28 V40 H18 V29 L12 29 V40 H8 Z" />
      </g>
      {/* Camel 3 */}
      <g transform="translate(174, 34) scale(0.75)" fill={color} opacity="0.58">
        <path d="M8 22 C12 10, 22 10, 26 20 C30 12, 38 12, 42 22 L48 18 L54 12 L58 14 L54 20 L48 26 V40 H44 V29 L38 29 V40 H34 V28 L22 28 V40 H18 V29 L12 29 V40 H8 Z" />
      </g>
      {/* Palm tree edge */}
      <g transform="translate(238, 12)" fill={color} opacity="0.38">
        <rect x="12" y="24" width="4" height="44" rx="2" />
        <path d="M14 24 Q0 14 -6 26 Q4 22 14 24 Z" />
        <path d="M14 24 Q28 12 34 26 Q24 22 14 24 Z" />
        <path d="M14 24 Q14 4 2 10 Q10 16 14 24 Z" />
        <path d="M14 24 Q18 6 30 10 Q20 16 14 24 Z" />
      </g>
    </svg>
  );
}

/** Radiant Open Al-Qur'an resting on a wooden rehal stand (Nuzulul Qur'an) */
function OpenQuranSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 125" className={className} fill="none" aria-hidden="true">
      {/* Golden heavenly light rays */}
      <g opacity="0.35">
        <path d="M90 60 L20 0 H45 Z" fill="#FDE68A" />
        <path d="M90 60 L78 0 H102 Z" fill="#FEF08A" />
        <path d="M90 60 L135 0 H160 Z" fill="#FDE68A" />
      </g>
      {/* Wooden rehal (X-stand) */}
      <path d="M40 118 L90 78 L140 118" stroke="#D97706" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M52 118 L90 88 L128 118" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      {/* Open Al-Qur'an pages */}
      <path d="M90 82 Q60 66 28 74 L22 44 Q58 34 90 52 Z" fill="#FEFCE8" stroke="#D97706" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M90 82 Q120 66 152 74 L158 44 Q122 34 90 52 Z" fill="#FEF9C3" stroke="#D97706" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Illuminated page lines */}
      {[0, 1, 2, 3].map((i) => (
        <g key={i} stroke="#B45309" strokeWidth="1.6" strokeLinecap="round" opacity="0.55">
          <line x1={38} y1={52 + i * 6} x2={76} y2={58 + i * 5} />
          <line x1={142} y1={52 + i * 6} x2={104} y2={58 + i * 5} />
        </g>
      ))}
      {/* Glowing golden star above the Mushaf */}
      <path d="M90 12 L94 22 L105 22 L96 28 L99 38 L90 32 L81 38 L84 28 L75 22 L86 22 Z" fill="#FDE047" />
      {/* Bookmark ribbon */}
      <path d="M90 52 V98 L85 93 L80 98 V78" fill="#059669" />
    </svg>
  );
}

/** Braided Lebaran Ketupat Trio hanging on woven palm ribbons */
function KetupatTrioSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 120" className={className} fill="none" aria-hidden="true">
      {/* Strings */}
      <line x1="48" y1="0" x2="48" y2="34" stroke="#FDE68A" strokeWidth="1.8" />
      <line x1="94" y1="0" x2="94" y2="20" stroke="#FDE68A" strokeWidth="2" />
      <line x1="140" y1="0" x2="140" y2="42" stroke="#FDE68A" strokeWidth="1.8" />
      {/* Ketupat Left */}
      <g transform="translate(24, 34)">
        <polygon points="24,0 48,24 24,48 0,24" fill="#FACC15" stroke="#065F46" strokeWidth="2" />
        <path d="M12 12 L36 36 M36 12 L12 36 M24 0 V48 M0 24 H48" stroke="#059669" strokeWidth="2.2" />
        <path d="M18 48 L12 66 M30 48 L36 64" stroke="#FACC15" strokeWidth="3.5" strokeLinecap="round" />
      </g>
      {/* Ketupat Center (larger) */}
      <g transform="translate(66, 20)">
        <polygon points="28,0 56,28 28,56 0,28" fill="#84CC16" stroke="#064E3B" strokeWidth="2.4" />
        <path d="M14 14 L42 42 M42 14 L14 42 M28 0 V56 M0 28 H56" stroke="#FEF08A" strokeWidth="2.6" />
        <path d="M22 56 L14 82 M34 56 L42 78" stroke="#84CC16" strokeWidth="4" strokeLinecap="round" />
      </g>
      {/* Ketupat Right */}
      <g transform="translate(116, 42)">
        <polygon points="24,0 48,24 24,48 0,24" fill="#4ADE80" stroke="#065F46" strokeWidth="2" />
        <path d="M12 12 L36 36 M36 12 L12 36 M24 0 V48 M0 24 H48" stroke="#FDE68A" strokeWidth="2.2" />
        <path d="M18 48 L12 64 M30 48 L36 62" stroke="#4ADE80" strokeWidth="3.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Traditional Chinese Red Lanterns & Plum Blossom branch (Imlek) */
function ImlekLanternsSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-14 -6 218 136" className={`${className} overflow-visible`} fill="none" aria-hidden="true">
      {/* Blossom branch */}
      <path d="M-8 16 Q60 28 130 12 Q162 8 196 22" stroke="#451A03" strokeWidth="3.2" fill="none" />
      <circle cx="42" cy="18" r="5" fill="#FBCFE8" />
      <circle cx="116" cy="12" r="5.5" fill="#F9A8D4" />
      <circle cx="152" cy="16" r="4.5" fill="#FCE7F3" />
      {/* Lantern 1: outer group translates, inner group sways so CSS animation never overwrites translate */}
      <g transform="translate(48, 20)">
        <g className="holiday-sway">
          <line x1="20" y1="0" x2="20" y2="14" stroke="#FBBF24" strokeWidth="2" />
          <rect x="12" y="14" width="16" height="5" rx="1" fill="#F59E0B" />
          <ellipse cx="20" cy="40" rx="22" ry="22" fill="#DC2626" stroke="#FBBF24" strokeWidth="2" />
          <ellipse cx="20" cy="40" rx="10" ry="22" stroke="#FDE047" strokeWidth="1.2" opacity="0.7" />
          <rect x="12" y="61" width="16" height="5" rx="1" fill="#F59E0B" />
          <line x1="20" y1="66" x2="20" y2="86" stroke="#FBBF24" strokeWidth="2.5" />
          <line x1="15" y1="66" x2="13" y2="82" stroke="#FDE047" strokeWidth="1.5" />
          <line x1="25" y1="66" x2="27" y2="82" stroke="#FDE047" strokeWidth="1.5" />
        </g>
      </g>
      {/* Lantern 2 */}
      <g transform="translate(118, 14) scale(0.78)">
        <g className="holiday-sway">
          <line x1="20" y1="0" x2="20" y2="14" stroke="#FBBF24" strokeWidth="2" />
          <rect x="12" y="14" width="16" height="5" rx="1" fill="#F59E0B" />
          <ellipse cx="20" cy="40" rx="22" ry="22" fill="#B91C1C" stroke="#FDE047" strokeWidth="2" />
          <ellipse cx="20" cy="40" rx="10" ry="22" stroke="#FDE047" strokeWidth="1.2" opacity="0.7" />
          <rect x="12" y="61" width="16" height="5" rx="1" fill="#F59E0B" />
          <line x1="20" y1="66" x2="20" y2="84" stroke="#FBBF24" strokeWidth="2.5" />
        </g>
      </g>
    </svg>
  );
}

/** Waving Merah-Putih flags & festive bunting (HUT RI) */
function HutRiFlagsSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 110" className={className} fill="none" aria-hidden="true">
      {/* Flagpole */}
      <line x1="36" y1="12" x2="36" y2="108" stroke="#FEF3C7" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="36" cy="10" r="4" fill="#FDE047" />
      {/* Waving Merah-Putih flag */}
      <path d="M38 18 Q74 8 110 20 T172 16 V44 Q138 48 110 42 T38 44 Z" fill="#DC2626" />
      <path d="M38 44 Q74 34 110 46 T172 42 V68 Q138 72 110 66 T38 68 Z" fill="#FFFFFF" />
      {/* Bunting diagonal */}
      <path d="M100 96 Q160 66 220 82" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.7" />
      <polygon points="122,86 140,78 134,102" fill="#EF4444" />
      <polygon points="150,75 168,72 160,95" fill="#FFFFFF" />
      <polygon points="178,72 196,74 186,96" fill="#EF4444" />
    </svg>
  );
}

/** Serene Balinese Candi Bentar split gate + lotus (Nyepi) */
function NyepiTempleSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 120" className={className} fill="none" aria-hidden="true">
      {/* Left tower */}
      <path d="M36 116 V64 L52 54 V42 L64 34 V20 L74 12 V116 Z" fill="#FDE68A" opacity="0.34" />
      {/* Right tower */}
      <path d="M144 116 V64 L128 54 V42 L116 34 V20 L106 12 V116 Z" fill="#FDE68A" opacity="0.34" />
      {/* Calm lotus */}
      <g transform="translate(90, 92)">
        <ellipse cx="0" cy="-10" rx="7" ry="16" fill="#E0E7FF" opacity="0.7" />
        <ellipse cx="-10" cy="-6" rx="6" ry="14" transform="rotate(-34 -10 -6)" fill="#C7D2FE" opacity="0.6" />
        <ellipse cx="10" cy="-6" rx="6" ry="14" transform="rotate(34 10 -6)" fill="#C7D2FE" opacity="0.6" />
      </g>
    </svg>
  );
}

/** Floating Waisak sky lanterns & glowing lotus */
function WaisakLanternsSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 120" className={className} fill="none" aria-hidden="true">
      <g opacity="0.9">
        <rect x="34" y="18" width="22" height="28" rx="6" fill="#FDE047" opacity="0.7" />
        <rect x="40" y="42" width="10" height="4" rx="1" fill="#F59E0B" />
        <rect x="116" y="10" width="26" height="34" rx="7" fill="#FEF08A" opacity="0.82" />
        <rect x="123" y="40" width="12" height="4" rx="1" fill="#D97706" />
        <rect x="78" y="46" width="18" height="22" rx="5" fill="#FDBA74" opacity="0.75" />
      </g>
      <g transform="translate(90, 102)">
        <ellipse cx="0" cy="-8" rx="9" ry="18" fill="#FBCFE8" opacity="0.8" />
        <ellipse cx="-14" cy="-4" rx="8" ry="16" transform="rotate(-36 -14 -4)" fill="#F9A8D4" opacity="0.7" />
        <ellipse cx="14" cy="-4" rx="8" ry="16" transform="rotate(36 14 -4)" fill="#F9A8D4" opacity="0.7" />
        <circle cx="0" cy="-2" r="5" fill="#FDE047" />
      </g>
    </svg>
  );
}

/** Maritime ship, anchor & rolling waves (Darma Samudra / TNI) */
function MaritimeSceneSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 110" className={className} fill="none" aria-hidden="true">
      {/* Ship */}
      <path d="M52 68 H168 L152 86 H68 Z" fill="#E0F2FE" opacity="0.55" />
      <rect x="86" y="46" width="44" height="22" rx="2" fill="#BAE6FD" opacity="0.5" />
      <rect x="102" y="28" width="6" height="18" fill="#FDE68A" opacity="0.75" />
      <polygon points="108,28 134,38 108,42" fill="#FFFFFF" opacity="0.85" />
      {/* Waves */}
      <path d="M0 84 Q55 72 110 84 T220 84 V110 H0 Z" fill="#38BDF8" opacity="0.28" />
      <path d="M0 94 Q55 82 110 94 T220 94 V110 H0 Z" fill="#E0F2FE" opacity="0.32" />
    </svg>
  );
}

/** Open Book & Quill (Hari Guru / Buku / Pers) */
function BookQuillSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 110" className={className} fill="none" aria-hidden="true">
      <path d="M90 88 Q62 72 30 78 V34 Q62 28 90 46 Z" fill="#FEFCE8" opacity="0.72" stroke="#FDE68A" strokeWidth="2" />
      <path d="M90 88 Q118 72 150 78 V34 Q118 28 90 46 Z" fill="#FEF3C7" opacity="0.72" stroke="#FDE68A" strokeWidth="2" />
      {/* Quill feather */}
      <path d="M108 68 C118 40, 138 16, 158 8 C154 28, 138 52, 114 68 Z" fill="#FDE047" opacity="0.85" />
      <line x1="104" y1="74" x2="152" y2="14" stroke="#78350F" strokeWidth="2" />
    </svg>
  );
}

/** Floral Heart Bouquet (Hari Ibu / Valentine) */
function FloralHeartSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 115" className={className} fill="none" aria-hidden="true">
      <g transform="translate(90, 62)" opacity="0.8">
        <path d="M0 24 C-32 4, -40 -22, -20 -34 C-8 -40, 0 -28, 0 -22 C0 -28, 8 -40, 20 -34 C40 -22, 32 4, 0 24 Z" fill="#FDA4AF" opacity="0.35" stroke="#FCE7F3" strokeWidth="2" />
        {/* Blossoms */}
        <circle cx="-26" cy="-12" r="9" fill="#F472B6" opacity="0.7" />
        <circle cx="-26" cy="-12" r="3.5" fill="#FEF08A" />
        <circle cx="28" cy="-10" r="10" fill="#FB7185" opacity="0.72" />
        <circle cx="28" cy="-10" r="4" fill="#FEF08A" />
        <circle cx="0" cy="-34" r="8" fill="#FBCFE8" opacity="0.85" />
        <circle cx="0" cy="-34" r="3" fill="#F59E0B" />
      </g>
    </svg>
  );
}

/** Fireworks Celebration (Tahun Baru / HUT TIKI) */
function FireworksSceneSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 110" className={className} fill="none" aria-hidden="true">
      {[
        { cx: 52, cy: 40, r: 26, c: '#FDE047' },
        { cx: 148, cy: 34, r: 30, c: '#60A5FA' },
        { cx: 108, cy: 70, r: 18, c: '#F472B6' },
      ].map((fw, idx) => (
        <g key={idx} className={idx % 2 === 0 ? 'holiday-burst' : 'holiday-twinkle'}>
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1={fw.cx + Math.cos(rad) * (fw.r * 0.28)}
                y1={fw.cy + Math.sin(rad) * (fw.r * 0.28)}
                x2={fw.cx + Math.cos(rad) * fw.r}
                y2={fw.cy + Math.sin(rad) * fw.r}
                stroke={fw.c}
                strokeWidth={deg % 60 === 0 ? 2.4 : 1.5}
                strokeLinecap="round"
                opacity="0.85"
              />
            );
          })}
          <circle cx={fw.cx} cy={fw.cy} r={3.5} fill="#FFFFFF" />
        </g>
      ))}
    </svg>
  );
}

/* ---------- Additional crisp 2D sticker vignettes (overflow-visible, zero clipping) ---------- */

function GiftBoxStackSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-6 -6 132 112" className={`${className} overflow-visible`} fill="none" aria-hidden="true">
      <rect x="14" y="48" width="54" height="46" rx="5" fill="#DC2626" stroke="#FEF08A" strokeWidth="2" />
      <rect x="37" y="48" width="8" height="46" fill="#FDE047" />
      <rect x="14" y="66" width="54" height="8" fill="#FDE047" />
      <path d="M41 48 C28 32, 18 40, 32 48 M41 48 C54 32, 64 40, 50 48" stroke="#FDE047" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <rect x="64" y="34" width="44" height="60" rx="5" fill="#1D4ED8" stroke="#BAE6FD" strokeWidth="2" />
      <rect x="82" y="34" width="8" height="60" fill="#FBBF24" />
      <rect x="64" y="56" width="44" height="7" fill="#FBBF24" />
      <path d="M86 34 C74 18, 66 26, 78 34 M86 34 C98 18, 106 26, 94 34" stroke="#FDE047" strokeWidth="3.2" strokeLinecap="round" fill="none" />
      <circle cx="24" cy="24" r="3.5" fill="#FDE047" className="holiday-twinkle" />
      <circle cx="104" cy="18" r="2.5" fill="#FFFFFF" className="holiday-twinkle-slow" />
    </svg>
  );
}

function HollyWreathSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-8 -8 136 136" className={`${className} overflow-visible`} fill="none" aria-hidden="true">
      <circle cx="60" cy="60" r="38" stroke="#15803D" strokeWidth="14" strokeDasharray="12 6" />
      <circle cx="60" cy="60" r="38" stroke="#22C55E" strokeWidth="8" strokeDasharray="6 12" opacity="0.85" />
      {[0, 60, 120, 180, 240, 300].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const cx = 60 + Math.cos(rad) * 38;
        const cy = 60 + Math.sin(rad) * 38;
        return <circle key={deg} cx={cx} cy={cy} r="5" fill={deg % 120 === 0 ? '#EF4444' : '#FDE047'} />;
      })}
      <path d="M60 18 L42 6 L48 24 Z M60 18 L78 6 L72 24 Z" fill="#DC2626" stroke="#FEF08A" strokeWidth="1.5" />
      <circle cx="60" cy="20" r="5" fill="#EF4444" />
    </svg>
  );
}

function GoldenCrescentStarSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-8 -8 136 136" className={`${className} overflow-visible`} fill="none" aria-hidden="true">
      <path d="M64 14 A42 42 0 1 0 98 84 A32 32 0 1 1 64 14 Z" fill="#FDE047" stroke="#F59E0B" strokeWidth="2" />
      <path d="M84 30 L88 42 L100 42 L90 49 L94 61 L84 54 L74 61 L78 49 L68 42 L80 42 Z" fill="#FEF9C3" className="holiday-twinkle" />
      <circle cx="42" cy="104" r="3" fill="#FDE68A" />
      <circle cx="104" cy="70" r="2.5" fill="#FFFFFF" />
      <circle cx="24" cy="40" r="2" fill="#FEF08A" />
    </svg>
  );
}

function BrassCompassSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-8 -8 136 136" className={`${className} overflow-visible`} fill="none" aria-hidden="true">
      <circle cx="60" cy="60" r="44" fill="#0F172A" fillOpacity="0.45" stroke="#FCD34D" strokeWidth="4" />
      <circle cx="60" cy="60" r="34" stroke="#FDE68A" strokeWidth="1.5" strokeDasharray="4 4" />
      <polygon points="60,18 68,60 60,102 52,60" fill="#EF4444" opacity="0.9" />
      <polygon points="60,18 68,60 60,60" fill="#FDE047" />
      <polygon points="18,60 60,52 102,60 60,68" fill="#BAE6FD" opacity="0.85" />
      <circle cx="60" cy="60" r="6" fill="#FDE047" stroke="#78350F" strokeWidth="2" />
    </svg>
  );
}

function ExpressParcelPlaneSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-8 -8 176 106" className={`${className} overflow-visible`} fill="none" aria-hidden="true">
      <path d="M8 70 Q58 26 116 32" stroke="#FDE047" strokeWidth="2.5" strokeDasharray="6 6" strokeLinecap="round" opacity="0.8" />
      <g transform="translate(88, 12) rotate(-14)">
        <polygon points="0,24 58,4 22,38" fill="#FFFFFF" opacity="0.95" />
        <polygon points="22,38 58,4 32,46" fill="#BAE6FD" />
        <polygon points="22,38 32,46 18,48" fill="#2563EB" />
      </g>
      <rect x="14" y="42" width="38" height="32" rx="4" fill="#F59E0B" stroke="#FEF08A" strokeWidth="2" />
      <line x1="33" y1="42" x2="33" y2="74" stroke="#FEF08A" strokeWidth="4" />
      <line x1="14" y1="56" x2="52" y2="56" stroke="#78350F" strokeWidth="2" opacity="0.45" />
    </svg>
  );
}

function BatikKawungSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-8 -8 136 136" className={`${className} overflow-visible`} fill="none" aria-hidden="true">
      <polygon points="60,6 114,60 60,114 6,60" fill="#78350F" fillOpacity="0.42" stroke="#FCD34D" strokeWidth="3" />
      {[0, 90, 180, 270].map((deg) => (
        <ellipse
          key={deg}
          cx="60"
          cy="34"
          rx="14"
          ry="22"
          transform={`rotate(${deg} 60 60)`}
          fill="#FDE68A"
          fillOpacity="0.72"
          stroke="#B45309"
          strokeWidth="2"
        />
      ))}
      <circle cx="60" cy="60" r="10" fill="#F59E0B" stroke="#FEF9C3" strokeWidth="2" />
    </svg>
  );
}

function GoldenTrophySvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-8 -8 136 136" className={`${className} overflow-visible`} fill="none" aria-hidden="true">
      <path d="M36 22 H84 V56 C84 74, 72 82, 60 82 C48 82, 36 74, 36 56 Z" fill="#FBBF24" stroke="#FEF9C3" strokeWidth="2.5" />
      <path d="M36 30 H20 C20 50, 28 58, 38 58" stroke="#FDE047" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M84 30 H100 C100 50, 92 58, 82 58" stroke="#FDE047" strokeWidth="4" fill="none" strokeLinecap="round" />
      <rect x="54" y="82" width="12" height="16" fill="#D97706" />
      <rect x="38" y="98" width="44" height="12" rx="3" fill="#B45309" stroke="#FDE68A" strokeWidth="1.5" />
      <path d="M60 36 L64 46 L74 46 L66 52 L69 62 L60 56 L51 62 L54 52 L46 46 L56 46 Z" fill="#FEF9C3" />
    </svg>
  );
}

function SakuraSprigSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-8 -8 156 126" className={`${className} overflow-visible`} fill="none" aria-hidden="true">
      <path d="M0 92 Q52 60 108 38 Q128 30 144 16" stroke="#78350F" strokeWidth="4" strokeLinecap="round" />
      {[
        { x: 46, y: 66, r: 10 },
        { x: 86, y: 46, r: 12 },
        { x: 124, y: 28, r: 11 },
        { x: 64, y: 34, r: 8 },
      ].map((b, i) => (
        <g key={i} transform={`translate(${b.x}, ${b.y})`}>
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy={-b.r * 0.55}
              rx={b.r * 0.48}
              ry={b.r * 0.65}
              transform={`rotate(${deg})`}
              fill={i % 2 === 0 ? '#FBCFE8' : '#F9A8D4'}
            />
          ))}
          <circle cx="0" cy="0" r={b.r * 0.25} fill="#FDE047" />
        </g>
      ))}
    </svg>
  );
}

function GarudaStarBurstSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-8 -8 136 136" className={`${className} overflow-visible`} fill="none" aria-hidden="true">
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i * Math.PI) / 6;
        return (
          <line
            key={i}
            x1={60 + Math.cos(a) * 24}
            y1={60 + Math.sin(a) * 24}
            x2={60 + Math.cos(a) * 48}
            y2={60 + Math.sin(a) * 48}
            stroke="#FDE047"
            strokeWidth={i % 2 === 0 ? 3.5 : 1.8}
            strokeLinecap="round"
            opacity="0.88"
          />
        );
      })}
      <path d="M40 34 H80 V64 C80 82, 60 96, 60 96 C60 96, 40 82, 40 64 Z" fill="#991B1B" stroke="#FCD34D" strokeWidth="3" />
      <path d="M60 48 L64 58 L74 58 L66 65 L69 75 L60 69 L51 75 L54 65 L46 58 L56 58 Z" fill="#FDE047" />
    </svg>
  );
}

function LanternPair2dSvg({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-10 -6 160 130" className={`${className} overflow-visible`} fill="none" aria-hidden="true">
      <line x1="42" y1="0" x2="42" y2="22" stroke="#FDE68A" strokeWidth="2" />
      <g transform="translate(22, 22)">
        <g className="holiday-sway">
          <polygon points="10,0 30,0 38,16 32,48 8,48 2,16" fill="#059669" stroke="#FDE047" strokeWidth="2.2" />
          <ellipse cx="20" cy="24" rx="7" ry="12" fill="#FEF08A" opacity="0.92" />
          <line x1="20" y1="48" x2="20" y2="66" stroke="#FDE047" strokeWidth="2.2" />
        </g>
      </g>
      <line x1="106" y1="0" x2="106" y2="34" stroke="#FDE68A" strokeWidth="2" />
      <g transform="translate(86, 34) scale(0.86)">
        <g className="holiday-sway">
          <polygon points="10,0 30,0 38,16 32,48 8,48 2,16" fill="#D97706" stroke="#FEF08A" strokeWidth="2.2" />
          <ellipse cx="20" cy="24" rx="7" ry="12" fill="#FEF9C3" opacity="0.95" />
          <line x1="20" y1="48" x2="20" y2="64" stroke="#FDE047" strokeWidth="2.2" />
        </g>
      </g>
    </svg>
  );
}

type Scene2dKind =
  | 'christmasTree'
  | 'santaSleigh'
  | 'giftStack'
  | 'hollyWreath'
  | 'mosqueSkyline'
  | 'camelCaravan'
  | 'openQuran'
  | 'ketupatTrio'
  | 'lanternPair'
  | 'crescentStar'
  | 'imlekLanterns'
  | 'sakuraSprig'
  | 'hutRiFlags'
  | 'garudaBurst'
  | 'nyepiTemple'
  | 'waisakLanterns'
  | 'maritimeScene'
  | 'brassCompass'
  | 'bookQuill'
  | 'floralHeart'
  | 'fireworks'
  | 'expressPlane'
  | 'batikKawung'
  | 'goldenTrophy';

function renderScene2d(kind: Scene2dKind, className: string) {
  const cls = `tiki-3d-svg-depth overflow-visible select-none pointer-events-none ${className}`;
  switch (kind) {
    case 'christmasTree': return <ChristmasTreeSvg className={cls} />;
    case 'santaSleigh': return <SantaSleighSvg className={cls} />;
    case 'giftStack': return <GiftBoxStackSvg className={cls} />;
    case 'hollyWreath': return <HollyWreathSvg className={cls} />;
    case 'mosqueSkyline': return <MosqueSkylineSvg className={cls} />;
    case 'camelCaravan': return <CamelCaravanSvg className={cls} />;
    case 'openQuran': return <OpenQuranSvg className={cls} />;
    case 'ketupatTrio': return <KetupatTrioSvg className={cls} />;
    case 'lanternPair': return <LanternPair2dSvg className={cls} />;
    case 'crescentStar': return <GoldenCrescentStarSvg className={cls} />;
    case 'imlekLanterns': return <ImlekLanternsSvg className={cls} />;
    case 'sakuraSprig': return <SakuraSprigSvg className={cls} />;
    case 'hutRiFlags': return <HutRiFlagsSvg className={cls} />;
    case 'garudaBurst': return <GarudaStarBurstSvg className={cls} />;
    case 'nyepiTemple': return <NyepiTempleSvg className={cls} />;
    case 'waisakLanterns': return <WaisakLanternsSvg className={cls} />;
    case 'maritimeScene': return <MaritimeSceneSvg className={cls} />;
    case 'brassCompass': return <BrassCompassSvg className={cls} />;
    case 'bookQuill': return <BookQuillSvg className={cls} />;
    case 'floralHeart': return <FloralHeartSvg className={cls} />;
    case 'fireworks': return <FireworksSceneSvg className={cls} />;
    case 'expressPlane': return <ExpressParcelPlaneSvg className={cls} />;
    case 'batikKawung': return <BatikKawungSvg className={cls} />;
    case 'goldenTrophy': return <GoldenTrophySvg className={cls} />;
  }
}

/** Curated multi-element 2D pools so every theme AND every menu showcases distinct artwork */
const THEME_2D_POOLS: Record<WelcomeSceneId, readonly Scene2dKind[]> = {
  // Christian
  natal:         ['santaSleigh', 'christmasTree', 'giftStack', 'hollyWreath', 'fireworks'],
  paskah:        ['floralHeart', 'sakuraSprig', 'giftStack', 'waisakLanterns', 'goldenTrophy'],
  jumatagung:    ['crescentStar', 'waisakLanterns', 'floralHeart', 'bookQuill'],
  kenaikan:      ['waisakLanterns', 'fireworks', 'expressPlane', 'brassCompass'],

  // Islamic (4 distinct Ramadhan phases!)
  ramadhan_awal: ['crescentStar', 'mosqueSkyline', 'lanternPair', 'camelCaravan', 'openQuran'],
  ramadhan_mid:  ['camelCaravan', 'lanternPair', 'mosqueSkyline', 'crescentStar', 'openQuran'],
  nuzulul_quran: ['openQuran', 'crescentStar', 'mosqueSkyline', 'lanternPair', 'bookQuill'],
  lebaran:       ['ketupatTrio', 'mosqueSkyline', 'lanternPair', 'giftStack', 'fireworks'],
  iduladha:      ['mosqueSkyline', 'camelCaravan', 'crescentStar', 'lanternPair', 'ketupatTrio'],
  maulid:        ['lanternPair', 'crescentStar', 'mosqueSkyline', 'openQuran', 'floralHeart'],
  isramikraj:    ['crescentStar', 'mosqueSkyline', 'lanternPair', 'openQuran', 'fireworks'],
  islami:        ['mosqueSkyline', 'lanternPair', 'crescentStar', 'camelCaravan', 'openQuran'],

  // Cultural & religious
  imlek:         ['imlekLanterns', 'sakuraSprig', 'fireworks', 'giftStack', 'goldenTrophy'],
  nyepi:         ['nyepiTemple', 'batikKawung', 'waisakLanterns', 'crescentStar'],
  waisak:        ['waisakLanterns', 'nyepiTemple', 'sakuraSprig', 'crescentStar', 'batikKawung'],

  // National & patriotic
  hutri:         ['hutRiFlags', 'garudaBurst', 'fireworks', 'goldenTrophy', 'expressPlane'],
  pancasila:     ['garudaBurst', 'hutRiFlags', 'goldenTrophy', 'bookQuill', 'batikKawung'],
  kebangkitan:   ['hutRiFlags', 'garudaBurst', 'brassCompass', 'fireworks'],
  kesaktian:     ['garudaBurst', 'hutRiFlags', 'goldenTrophy', 'lanternPair'],
  sumpahpemuda:  ['hutRiFlags', 'garudaBurst', 'fireworks', 'expressPlane'],
  pahlawan:      ['garudaBurst', 'hutRiFlags', 'goldenTrophy', 'fireworks'],
  tni:           ['garudaBurst', 'maritimeScene', 'brassCompass', 'hutRiFlags'],
  veteran:       ['garudaBurst', 'hutRiFlags', 'goldenTrophy', 'brassCompass'],
  kejaksaan:     ['bookQuill', 'garudaBurst', 'goldenTrophy', 'batikKawung'],
  tritura:       ['hutRiFlags', 'garudaBurst', 'fireworks', 'brassCompass'],
  hut_tiki:      ['fireworks', 'expressPlane', 'goldenTrophy', 'giftStack', 'hutRiFlags'],
  newyear:       ['fireworks', 'goldenTrophy', 'giftStack', 'expressPlane', 'crescentStar'],

  // Family, floral & culture
  hariibu:       ['floralHeart', 'sakuraSprig', 'giftStack', 'waisakLanterns', 'batikKawung'],
  valentine:     ['floralHeart', 'giftStack', 'sakuraSprig', 'fireworks'],
  bidan:         ['floralHeart', 'sakuraSprig', 'giftStack', 'brassCompass'],
  keluarga:      ['floralHeart', 'giftStack', 'sakuraSprig', 'lanternPair'],
  kartini:       ['sakuraSprig', 'bookQuill', 'batikKawung', 'floralHeart'],
  batik:         ['batikKawung', 'sakuraSprig', 'garudaBurst', 'ketupatTrio'],
  lansia:        ['waisakLanterns', 'floralHeart', 'sakuraSprig', 'lanternPair'],

  // Education, press & professions
  guru:          ['bookQuill', 'goldenTrophy', 'giftStack', 'sakuraSprig', 'garudaBurst'],
  buku:          ['bookQuill', 'openQuran', 'lanternPair', 'batikKawung'],
  pers:          ['bookQuill', 'expressPlane', 'brassCompass', 'garudaBurst'],
  pramuka:       ['brassCompass', 'christmasTree', 'hutRiFlags', 'maritimeScene'],
  dokter:        ['floralHeart', 'brassCompass', 'giftStack', 'sakuraSprig'],
  pmi:           ['floralHeart', 'hutRiFlags', 'giftStack', 'expressPlane'],
  gizi:          ['floralHeart', 'giftStack', 'sakuraSprig', 'goldenTrophy'],
  tani:          ['ketupatTrio', 'batikKawung', 'waisakLanterns', 'floralHeart'],
  buruh:         ['goldenTrophy', 'expressPlane', 'garudaBurst', 'hutRiFlags'],
  pekerja:       ['expressPlane', 'goldenTrophy', 'brassCompass', 'hutRiFlags'],
  pasarmodal:    ['goldenTrophy', 'brassCompass', 'fireworks', 'expressPlane'],
  darmasamudra:  ['maritimeScene', 'brassCompass', 'expressPlane', 'hutRiFlags'],

  // All 12 monthly themes — each rich & distinct across all menus
  jan_newstart:    ['fireworks', 'expressPlane', 'brassCompass', 'goldenTrophy'],
  feb_connect:     ['sakuraSprig', 'expressPlane', 'floralHeart', 'giftStack'],
  mar_nusantara:   ['maritimeScene', 'batikKawung', 'brassCompass', 'hutRiFlags'],
  apr_pelosok:     ['expressPlane', 'brassCompass', 'sakuraSprig', 'bookQuill'],
  may_express:     ['expressPlane', 'goldenTrophy', 'fireworks', 'giftStack'],
  jun_midyear:     ['brassCompass', 'goldenTrophy', 'garudaBurst', 'bookQuill'],
  jul_maritime:    ['maritimeScene', 'brassCompass', 'expressPlane', 'fireworks'],
  aug_archipelago: ['hutRiFlags', 'garudaBurst', 'fireworks', 'maritimeScene'],
  sep_harvest:     ['ketupatTrio', 'sakuraSprig', 'lanternPair', 'goldenTrophy'],
  oct_global:      ['brassCompass', 'expressPlane', 'batikKawung', 'goldenTrophy'],
  nov_mountain:    ['nyepiTemple', 'brassCompass', 'waisakLanterns', 'garudaBurst'],
  dec_yearend:     ['fireworks', 'giftStack', 'goldenTrophy', 'santaSleigh'],
};

const ROUTE_2D_OFFSET: Record<HolidayRouteKey, number> = {
  dashboard: 0,
  daily:     1,
  brankas:   2,
  utang:     3,
  corporate: 4,
  cod:       2,
  sub_agen:  3,
  khusus:    1,
  monthly:   0,
  annual:    4,
  settings:  3,
  guide:     2,
  trash:     1,
};

/**
 * Per-menu rotating 2D illustration companion rendered cleanly inside its own
 * flex slot (never overlapping text, never clipped).
 */
export function Theme2dCompanionSvg({
  theme,
  route,
  className = 'h-16 sm:h-20 w-auto',
  indexOverride,
}: {
  theme: HolidayTheme | null;
  route?: HolidayRouteKey;
  className?: string;
  indexOverride?: number;
}) {
  const stage = getThemeVisualStage(theme);
  if (stage === 'generic') return null;
  const resolved: WelcomeSceneId = stage === 'maritime' ? 'darmasamudra' : stage;
  const pool = THEME_2D_POOLS[resolved];
  if (!pool || pool.length === 0) return null;
  const offset = indexOverride ?? (route ? ROUTE_2D_OFFSET[route] ?? 0 : 0);
  const kind = pool[offset % pool.length];
  return renderScene2d(kind, className);
}

/**
 * Dedicated, non-overlapping transparent 3D PNG sticker prop.
 * Switches sticker per menu route when `route` is provided (so every menu is visually distinct!),
 * and uses the hero sticker on WelcomeSplashOverlay / Dashboard.
 */
export function Theme3dShowcaseProp({
  theme,
  route,
  className = '',
  slow = false,
}: {
  theme: HolidayTheme | null;
  route?: HolidayRouteKey;
  className?: string;
  slow?: boolean;
}) {
  const stage = getThemeVisualStage(theme);
  const asset3d = route ? getTheme3dAssetForRoute(stage, route) : getTheme3dAsset(stage);
  if (!asset3d) return null;

  const routeTilt =
    route === 'daily'
      ? 'rotate-[3deg]'
      : route === 'corporate' || route === 'cod'
        ? '-rotate-[3deg]'
        : route === 'monthly' || route === 'annual'
          ? 'scale-[1.04]'
          : route === 'brankas'
            ? '-rotate-[2deg]'
            : '';

  return (
    <img
      src={asset3d.src}
      alt={asset3d.alt}
      draggable={false}
      className={`tiki-3d-prop ${slow ? 'tiki-3d-float-slow' : 'tiki-3d-float'} pointer-events-none select-none object-contain shrink-0 w-auto ${routeTilt} ${className}`}
    />
  );
}

/**
 * Rich, festive, ZERO-COLLISION multi-element showcase cluster placed inside
 * each banner's dedicated visual column.
 * Combines: 2D thematic illustration + TRUE transparent 3D PNG sticker + Mascot,
 * rearranging their order & balance automatically per menu (`route`) so every
 * menu feels custom-designed rather than templated!
 */
export function ThemeShowcaseCluster({
  theme,
  route,
  mascot,
  compact = false,
}: {
  theme: HolidayTheme | null;
  route?: HolidayRouteKey;
  mascot: ReactNode;
  compact?: boolean;
}) {
  // Rotate visual arrangement per menu so consecutive pages NEVER feel templated!
  const variant = (() => {
    switch (route) {
      case 'daily':
      case 'cod':
        return 'mascot-3d-2d';
      case 'brankas':
      case 'khusus':
        return '3d-2d-mascot';
      case 'corporate':
      case 'monthly':
      case 'annual':
        return '2d-3d-mascot';
      case 'sub_agen':
      case 'guide':
        return '3d-mascot-2d';
      default:
        return '2d-3d-mascot';
    }
  })();

  const size3d = compact ? 'h-[62px] sm:h-[72px]' : 'h-[72px] sm:h-[86px]';
  const size2d = compact ? 'h-[50px] sm:h-[60px] w-auto' : 'h-[58px] sm:h-[74px] w-auto';

  const prop2d = (
    <div className="hidden md:flex items-center justify-center shrink-0 overflow-visible px-1" aria-hidden="true">
      <Theme2dCompanionSvg theme={theme} route={route} className={size2d} />
    </div>
  );

  const prop3d = (
    <div className="hidden sm:flex items-center justify-center shrink-0 overflow-visible px-1">
      <Theme3dShowcaseProp theme={theme} route={route} className={size3d} />
    </div>
  );

  const mascotSlot = (
    <div className="flex items-end justify-center shrink-0 overflow-visible">
      {mascot}
    </div>
  );

  return (
    <div className="flex items-center justify-end gap-2.5 sm:gap-3.5 shrink-0 overflow-visible py-0.5">
      {variant === 'mascot-3d-2d' && (
        <>
          {mascotSlot}
          {prop3d}
          {prop2d}
        </>
      )}
      {variant === '3d-2d-mascot' && (
        <>
          {prop3d}
          {prop2d}
          {mascotSlot}
        </>
      )}
      {variant === '3d-mascot-2d' && (
        <>
          {prop3d}
          {mascotSlot}
          {prop2d}
        </>
      )}
      {variant === '2d-3d-mascot' && (
        <>
          {prop2d}
          {prop3d}
          {mascotSlot}
        </>
      )}
    </div>
  );
}

/**
 * Festive ambient atmospheric particles inside banners (snow, soft sparkles,
 * drifting petals) — tucked delicately at outer edges so text stays razor-sharp.
 */
export function ThemeBannerScene({
  theme,
}: {
  theme: HolidayTheme | null;
  route?: HolidayRouteKey;
}) {
  const stage = getThemeVisualStage(theme);
  if (stage === 'generic') return null;

  if (stage === 'natal') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {[8, 22, 38, 52, 66, 79, 92].map((l, i) => (
          <span
            key={l}
            className="tiki-petal-drift absolute top-0 w-1.5 h-1.5 rounded-full bg-white/75"
            style={{ left: `${l}%`, animationDelay: `${-i * 0.85}s`, animationDuration: `${5.2 + (i % 3)}s` }}
          />
        ))}
      </div>
    );
  }

  if (stage === 'hariibu' || stage === 'valentine' || stage === 'kartini' || stage === 'imlek') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {[10, 28, 48, 68, 86].map((l, i) => (
          <span
            key={l}
            className="tiki-petal-drift absolute top-0 w-2 h-1.5 rounded-full bg-rose-200/60"
            style={{ left: `${l}%`, animationDelay: `${-i * 1.05}s`, animationDuration: `${5.8 + (i % 3)}s` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {[12, 34, 58, 76, 90].map((l, i) => (
        <span
          key={l}
          className="holiday-twinkle absolute w-1.5 h-1.5 rounded-full bg-amber-100/55"
          style={{ left: `${l}%`, top: `${14 + (i % 3) * 26}%`, animationDelay: `${-i * 0.75}s` }}
        />
      ))}
    </div>
  );
}

/**
 * Clean ambient atmosphere for WelcomeSplashOverlay (snow, petals, subtle stars).
 * The 2D + 3D sticker showcase itself lives inside its OWN dedicated flex column in
 * WelcomeSplashOverlay so it NEVER overlaps text, dividers, or the mascot.
 */
export function WelcomeThemeScene({ theme }: { theme: HolidayTheme }) {
  const stage = getThemeVisualStage(theme);

  if (stage === 'natal') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {[6, 15, 25, 36, 48, 60, 71, 82, 91].map((l, i) => (
          <span
            key={l}
            className="tiki-petal-drift absolute top-0 w-2 h-2 rounded-full bg-white/80 shadow-[0_0_8px_rgba(255,255,255,0.7)]"
            style={{ left: `${l}%`, animationDelay: `${-i * 0.85}s`, animationDuration: `${5.5 + (i % 4)}s` }}
          />
        ))}
      </div>
    );
  }

  if (stage === 'hariibu' || stage === 'valentine' || stage === 'kartini' || stage === 'imlek') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {[8, 22, 38, 54, 70, 84, 94].map((l, i) => (
          <span
            key={l}
            className="tiki-petal-drift absolute top-0 w-2.5 h-1.5 rounded-full bg-rose-300/70"
            style={{ left: `${l}%`, animationDelay: `${-i * 0.95}s`, animationDuration: `${6.0 + (i % 3)}s` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {[8, 20, 35, 50, 64, 78, 92].map((l, i) => (
        <span
          key={l}
          className="holiday-twinkle absolute w-1.5 h-1.5 rounded-full bg-amber-100/55"
          style={{ left: `${l}%`, top: `${10 + (i % 4) * 20}%`, animationDelay: `${-i * 0.7}s` }}
        />
      ))}
    </div>
  );
}
