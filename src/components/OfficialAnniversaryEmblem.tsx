import { useEffect, useState } from 'react';
import {
  getAnniversaryRecord,
  resolveYearFromThemeLabel,
  useOfficialAnniversary,
  type OfficialLogoMotif,
} from '../lib/officialAnniversaryLogos';

interface OfficialAnniversaryEmblemProps {
  motif: OfficialLogoMotif;
  year?: number;
  yearLabel?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  surface?: 'dark' | 'light';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<OfficialAnniversaryEmblemProps['size']>, string> = {
  xs: 'h-7 px-1.5',
  sm: 'h-9 px-2',
  md: 'h-12 px-2.5',
  lg: 'h-16 px-3.5',
};

const IMG_HEIGHT: Record<NonNullable<OfficialAnniversaryEmblemProps['size']>, string> = {
  xs: 'h-5 max-w-[68px]',
  sm: 'h-7 max-w-[92px]',
  md: 'h-9 max-w-[120px]',
  lg: 'h-12 max-w-[160px]',
};

/**
 * Fully automatic year-specific HUT TIKI Nasional & HUT RI emblem (zero user upload).
 * - Automatically displays the verified official logo image served via /api/anniversary/logo-image
 *   when released and discovered by the server.
 * - Otherwise renders a year-specific crafted vector emblem using the verified official palette
 *   and tagline (2024 ke-54/ke-79, 2025 ke-55/ke-80, 2026 ke-56/ke-81, 2027+ dynamic).
 */
export function OfficialAnniversaryEmblem({
  motif,
  year,
  yearLabel,
  size = 'sm',
  surface = 'dark',
  className = '',
}: OfficialAnniversaryEmblemProps) {
  const resolvedYear = year ?? resolveYearFromThemeLabel(motif, yearLabel);
  const { record: fetchedRecord, logoImageUrl } = useOfficialAnniversary(motif, resolvedYear);
  const record = fetchedRecord ?? getAnniversaryRecord(motif, resolvedYear);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoImageUrl]);

  const wrapperTone =
    surface === 'light'
      ? 'bg-white border border-slate-200/90 shadow-xs'
      : 'bg-white/95 border border-white/80 shadow-md';

  // Priority 1: Verified official image fetched automatically by server proxy
  if (logoImageUrl && !imgFailed) {
    return (
      <span
        className={`inline-flex items-center gap-2 rounded-lg ${wrapperTone} ${SIZE_CLASSES[size]} ${className}`}
        title={`${record.officialTagline} (${record.year}) · ${record.officialSourceLabel}`}
      >
        <img
          src={logoImageUrl}
          alt={`Logo resmi ${record.officialTheme} (${record.year})`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${IMG_HEIGHT[size]} w-auto object-contain`}
        />
        {size === 'lg' && (
          <div className="hidden sm:flex flex-col leading-tight border-l border-slate-200 pl-2 pr-0.5 text-left">
            <span
              className="text-[9px] font-extrabold uppercase tracking-[0.14em]"
              style={{ color: motif === 'hut_tiki' ? '#DC2626' : '#C8102E' }}
            >
              {motif === 'hut_tiki' ? `HUT TIKI KE-${record.age}` : `DIRGAHAYU RI KE-${record.age}`}
            </span>
            <span className="text-[10.5px] font-bold text-slate-900 max-w-[165px] truncate">
              {record.officialTagline}
            </span>
          </div>
        )}
      </span>
    );
  }

  // Priority 2: Year-specific crafted vector emblem following official palette & design spec
  const ageStr = String(record.age);
  const palette = record.officialPalette || [];
  const primaryHex = palette[0] || (motif === 'hut_tiki' ? '#002B7F' : '#C8102E');
  const secondaryHex = palette[1] || (motif === 'hut_tiki' ? '#0040C0' : '#991B1B');
  const accentHex = palette[2] || (motif === 'hut_tiki' ? '#DC2626' : '#DC2626');
  const sparkHex = palette[3] || '#FBBF24';

  const isTiki54 = motif === 'hut_tiki' && record.age === 54;
  const isTiki55 = motif === 'hut_tiki' && record.age === 55;
  const isTiki56 = motif === 'hut_tiki' && record.age === 56;
  const isRi79 = motif === 'hutri' && record.age === 79;
  const isRi80 = motif === 'hutri' && record.age === 80;
  const isRi81 = motif === 'hutri' && record.age === 81;

  const svgHeight = size === 'xs' ? 22 : size === 'sm' ? 28 : size === 'md' ? 38 : 50;

  if (motif === 'hut_tiki') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-lg ${wrapperTone} ${SIZE_CLASSES[size]} ${className}`}
        title={`${record.officialTagline} (${record.year}) · ${record.officialSourceLabel}`}
      >
        {isTiki54 ? (
          // 2024 HUT ke-54 "Menyala Sobatku!" — bold flame-accent spark
          <svg
            viewBox="0 0 96 42"
            style={{ height: svgHeight }}
            className="w-auto shrink-0"
            role="img"
            aria-label="HUT ke-54 TIKI Menyala Sobatku"
          >
            <path d="M12 10 L20 2 L24 12 Z" fill="#FBBF24" />
            <path d="M8 33 L88 33 L84 38 L4 38 Z" fill="#DC2626" />
            <text
              x="46"
              y="30"
              textAnchor="middle"
              fontFamily="Barlow Condensed, Bricolage Grotesque, sans-serif"
              fontWeight="900"
              fontSize="30"
              fill="#002B7F"
              letterSpacing="-0.5"
            >
              54
            </text>
            <circle cx="77" cy="14" r="4" fill="#DC2626" />
            <circle cx="84" cy="21" r="2.5" fill="#FBBF24" />
          </svg>
        ) : isTiki55 ? (
          // 2025 HUT ke-55 "Ngirim Tanpa Skip" — colorful pixel-art spirit
          <svg
            viewBox="0 0 92 40"
            style={{ height: svgHeight }}
            className="w-auto shrink-0"
            role="img"
            aria-label="HUT ke-55 TIKI Ngirim Tanpa Skip"
          >
            <rect x="2" y="4" width="6" height="6" fill="#FBBF24" />
            <rect x="9" y="10" width="4" height="4" fill="#10B981" />
            <rect x="78" y="4" width="5" height="5" fill="#DC2626" />
            <rect x="84" y="10" width="6" height="6" fill="#0040C0" />
            <rect x="76" y="30" width="4" height="4" fill="#FBBF24" />
            <text
              x="44"
              y="30"
              textAnchor="middle"
              fontFamily="JetBrains Mono, IBM Plex Mono, monospace"
              fontWeight="900"
              fontSize="29"
              fill="#002B7F"
              letterSpacing="-1"
            >
              55
            </text>
            <rect x="18" y="33" width="14" height="4" fill="#0040C0" />
            <rect x="32" y="33" width="14" height="4" fill="#DC2626" />
            <rect x="46" y="33" width="14" height="4" fill="#FBBF24" />
            <rect x="60" y="33" width="12" height="4" fill="#10B981" />
          </svg>
        ) : isTiki56 ? (
          // 2026 HUT ke-56 "#TERU56ASSS" — expressive kinetic speed numeral
          <svg
            viewBox="0 0 108 42"
            style={{ height: svgHeight }}
            className="w-auto shrink-0"
            role="img"
            aria-label="HUT ke-56 TIKI TERU56ASSS"
          >
            <path d="M4 32 L100 32 L104 37 L2 37 Z" fill="#DC2626" />
            <path d="M8 7 L96 7 L92 10 L4 10 Z" fill="#0040C0" opacity="0.22" />
            <text
              x="50"
              y="30"
              textAnchor="middle"
              fontFamily="Barlow Condensed, Bricolage Grotesque, sans-serif"
              fontWeight="900"
              fontSize="30"
              fontStyle="italic"
              fill="#002B7F"
              letterSpacing="0.5"
            >
              56
            </text>
            <text
              x="82"
              y="22"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="800"
              fontSize="10"
              fill="#DC2626"
            >
              TH
            </text>
            <path d="M12 18 L24 18" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M8 23 L20 23" stroke="#0040C0" strokeWidth="2" strokeLinecap="round" />
          </svg>
        ) : (
          // 2027+ HUT TIKI Nasional — compliant globe-orbit + dynamic official palette & age
          <svg
            viewBox="0 0 112 42"
            style={{ height: svgHeight }}
            className="w-auto shrink-0"
            role="img"
            aria-label={`HUT ke-${ageStr} TIKI Nasional`}
          >
            <circle cx="20" cy="21" r="13" fill="none" stroke={primaryHex} strokeWidth="2" />
            <ellipse cx="20" cy="21" rx="6.5" ry="13" fill="none" stroke={secondaryHex} strokeWidth="1.4" />
            <line x1="7" y1="21" x2="33" y2="21" stroke={secondaryHex} strokeWidth="1.4" />
            <path
              d="M6 27 Q20 11 36 14"
              fill="none"
              stroke={accentHex === '#FFFFFF' ? '#DC2626' : accentHex}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <polygon
              points="37,13.5 31,11.5 33,17.2"
              fill={accentHex === '#FFFFFF' ? '#DC2626' : accentHex}
            />
            <text
              x="66"
              y="29"
              textAnchor="middle"
              fontFamily="Barlow Condensed, Bricolage Grotesque, sans-serif"
              fontWeight="900"
              fontSize="30"
              fill={primaryHex}
              letterSpacing="-0.5"
            >
              {ageStr}
            </text>
            <text
              x="92"
              y="21"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="800"
              fontSize="10"
              fill={accentHex === '#FFFFFF' ? '#DC2626' : accentHex}
            >
              TH
            </text>
            <rect
              x="44"
              y="33"
              width="58"
              height="3.5"
              rx="1.5"
              fill={accentHex === '#FFFFFF' ? '#DC2626' : accentHex}
            />
            <rect x="44" y="33" width="32" height="3.5" rx="1.5" fill={secondaryHex} />
            {record.officialStatus === 'verified' && (
              <circle cx="96" cy="10" r="2.2" fill={sparkHex} />
            )}
          </svg>
        )}
        {size === 'lg' && (
          <div className="hidden sm:flex flex-col leading-tight border-l border-slate-200 pl-2 pr-0.5 text-left">
            <span className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#DC2626]">
              HUT TIKI ke-{record.age}
            </span>
            <span className="text-[10.5px] font-bold text-[#002B7F] max-w-[165px] truncate">
              {record.officialTagline}
            </span>
          </div>
        )}
      </span>
    );
  }

  // HUT RI (Kemensetneg Merah-Putih visual system)
  const riPrimary = primaryHex === '#FFFFFF' ? '#C8102E' : primaryHex;
  const riSecondary = secondaryHex === '#FFFFFF' ? '#991B1B' : secondaryHex;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg ${wrapperTone} ${SIZE_CLASSES[size]} ${className}`}
      title={`${record.officialTagline} (${record.year}) · ${record.officialSourceLabel}`}
    >
      {isRi79 ? (
        // 2024 HUT RI ke-79 — rounded continuous "Nusantara Baru Indonesia Maju"
        <svg
          viewBox="0 0 92 42"
          style={{ height: svgHeight }}
          className="w-auto shrink-0"
          role="img"
          aria-label="HUT RI ke-79 Nusantara Baru Indonesia Maju"
        >
          <path d="M6 34 C24 28, 62 38, 86 30" fill="none" stroke="#C8102E" strokeWidth="3.2" strokeLinecap="round" />
          <text
            x="45"
            y="29"
            textAnchor="middle"
            fontFamily="Bricolage Grotesque, sans-serif"
            fontWeight="900"
            fontSize="31"
            fill="#C8102E"
            letterSpacing="-0.8"
          >
            79
          </text>
        </svg>
      ) : isRi81 ? (
        // 2026 HUT RI ke-81 — interlocking Nusantara-woven 8 & 1 (inspired by Fajar Novario)
        <svg
          viewBox="0 0 92 42"
          style={{ height: svgHeight }}
          className="w-auto shrink-0"
          role="img"
          aria-label="HUT RI ke-81 Indonesia Berdaulat, Adil, dan Makmur"
        >
          <path
            d="M14 14 C14 7, 34 7, 34 14 C34 21, 14 21, 14 28 C14 35, 34 35, 34 28 C34 21, 14 21, 14 14 Z"
            fill="none"
            stroke="#C8102E"
            strokeWidth="6.5"
            strokeLinejoin="round"
          />
          <path
            d="M24 21 C34 21, 46 21, 56 12 L56 34"
            fill="none"
            stroke="#991B1B"
            strokeWidth="6.5"
            strokeLinecap="square"
            strokeLinejoin="round"
          />
          <rect x="64" y="8" width="4" height="26" fill="#C8102E" />
          <polygon points="78,15 84,21 78,27 72,21" fill="#C8102E" />
          <polygon points="78,18.5 80.5,21 78,23.5 75.5,21" fill="#FFFFFF" />
        </svg>
      ) : isRi80 ? (
        // 2025 HUT RI ke-80 — bold architectural Merah-Putih 80 (Bram Patria Yoshugi)
        <svg
          viewBox="0 0 92 42"
          style={{ height: svgHeight }}
          className="w-auto shrink-0"
          role="img"
          aria-label="HUT RI ke-80 Bersatu Berdaulat Rakyat Sejahtera Indonesia Maju"
        >
          <rect x="2" y="34" width="88" height="3.5" fill="#C8102E" />
          <text
            x="44"
            y="30"
            textAnchor="middle"
            fontFamily="Bricolage Grotesque, Barlow Condensed, sans-serif"
            fontWeight="900"
            fontSize="32"
            fill="#C8102E"
            letterSpacing="-1"
          >
            80
          </text>
          <rect x="74" y="9" width="12" height="4.5" fill="#C8102E" />
          <rect x="74" y="13.5" width="12" height="4.5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
        </svg>
      ) : (
        // 2027+ HUT RI — dignified Kemensetneg Merah-Putih emblem with dynamic official palette & age
        <svg
          viewBox="0 0 96 42"
          style={{ height: svgHeight }}
          className="w-auto shrink-0"
          role="img"
          aria-label={`HUT RI ke-${ageStr}`}
        >
          <path d="M4 10 L18 10 L18 16 L4 16 Z" fill={riPrimary} />
          <path d="M4 16 L18 16 L18 22 L4 22 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.6" />
          <text
            x="56"
            y="31"
            textAnchor="middle"
            fontFamily="Bricolage Grotesque, Barlow Condensed, sans-serif"
            fontWeight="900"
            fontSize="32"
            fill={riPrimary}
            letterSpacing="-1"
          >
            {ageStr}
          </text>
          <path
            d="M24 35 Q56 31 90 36"
            fill="none"
            stroke={riSecondary}
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      )}
      {size === 'lg' && (
        <div className="hidden sm:flex flex-col leading-tight border-l border-slate-200 pl-2 pr-0.5 text-left">
          <span className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#C8102E]">
            Dirgahayu RI ke-{record.age}
          </span>
          <span className="text-[10.5px] font-bold text-slate-900 max-w-[165px] truncate">
            {record.officialTagline}
          </span>
        </div>
      )}
    </span>
  );
}
