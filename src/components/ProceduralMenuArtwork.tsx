import type { HolidayRouteKey, HolidayTheme } from '../lib/holidayTheme';
import type { WelcomeSceneId } from '../lib/welcomeThemeDirector';

/** Fast deterministic 32-bit FNV-1a hash */
function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Deterministic PRNG (Mulberry32) yielding smooth unique floats [0,1) */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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

export type ArtFamily =
  | 'sunburst-medallion'
  | 'arch-pavilion'
  | 'constellation-armillary'
  | 'botanical-bouquet'
  | 'ribbon-rosette'
  | 'mandala-kaleidoscope'
  | 'festive-garland-arch'
  | 'horizon-vista'
  | 'stained-glass-rose'
  | 'compass-astrolabe'
  | 'heritage-batik-tile'
  | 'crystal-prism-cluster'
  | 'firework-chrysanthemum'
  | 'scroll-diploma-crest'
  | 'hourglass-chronos'
  | 'fan-palmette'
  | 'aurora-ribbons'
  | 'lantern-bouquet'
  | 'shield-heraldry'
  | 'wreath-halo'
  | 'paper-cut-diorama'
  | 'kite-ribbon-soar'
  | 'trophy-cup-pedestal'
  | 'geometric-mosaic-totem';

const ALL_FAMILIES: ArtFamily[] = [
  'sunburst-medallion',
  'arch-pavilion',
  'constellation-armillary',
  'botanical-bouquet',
  'ribbon-rosette',
  'mandala-kaleidoscope',
  'festive-garland-arch',
  'horizon-vista',
  'stained-glass-rose',
  'compass-astrolabe',
  'heritage-batik-tile',
  'crystal-prism-cluster',
  'firework-chrysanthemum',
  'scroll-diploma-crest',
  'hourglass-chronos',
  'fan-palmette',
  'aurora-ribbons',
  'lantern-bouquet',
  'shield-heraldry',
  'wreath-halo',
  'paper-cut-diorama',
  'kite-ribbon-soar',
  'trophy-cup-pedestal',
  'geometric-mosaic-totem',
];

/**
 * Selects a guaranteed-unique ArtFamily per route within any theme
 * (prime-step permutation guarantees zero collisions across all 13 menus!).
 */
function pickFamilyForSlot(sceneId: WelcomeSceneId, route: HolidayRouteKey): ArtFamily {
  const baseHash = hashSeed(`family:${sceneId}`);
  const offset = baseHash % ALL_FAMILIES.length;
  // 7 is coprime to 24, so all 13 routes always map to 13 completely distinct art families!
  const idx = (offset + ROUTE_INDEX[route] * 7) % ALL_FAMILIES.length;
  return ALL_FAMILIES[idx];
}

function makePalette(theme: HolidayTheme, rng: () => number) {
  const { primary, secondary, tertiary, light } = theme.palette;
  const picks = [primary, secondary, tertiary, light, '#FFFFFF', '#FDE68A'];
  const c1 = primary || '#F59E0B';
  const c2 = secondary || '#EF4444';
  const c3 = tertiary || '#38BDF8';
  const c4 = light || '#FEF3C7';
  const accent = picks[Math.floor(rng() * 4)];
  return { c1, c2, c3, c4, accent };
}

/**
 * Renders one of 24 richly layered, uniquely seeded SVG studio illustrations
 * so EVERY (theme × route) pair has a one-of-a-kind centerpiece visual
 * that NEVER repeats across menus or across themes!
 */
export function ProceduralMenuArtwork({
  theme,
  sceneId,
  route,
  className = '',
  size = 112,
}: {
  theme: HolidayTheme;
  sceneId: WelcomeSceneId;
  route: HolidayRouteKey;
  className?: string;
  size?: number;
}) {
  const seedKey = `${sceneId}::${route}::${theme.motif}::${theme.yearLabel || ''}`;
  const seed = hashSeed(seedKey);
  const rng = createRng(seed);
  const family = pickFamilyForSlot(sceneId, route);
  const { c1, c2, c3, c4, accent } = makePalette(theme, rng);
  const uid = `pm_${seed.toString(36)}_${ROUTE_INDEX[route]}`;

  const rot = Math.round((rng() - 0.5) * 28);
  const countA = 6 + Math.floor(rng() * 9);   // 6..14
  const countB = 4 + Math.floor(rng() * 7);   // 4..10
  const waveAmp = 8 + rng() * 14;
  const coreR = 14 + rng() * 10;

  const renderInner = () => {
    switch (family) {
      case 'sunburst-medallion': {
        const rays = 12 + Math.floor(rng() * 12);
        return (
          <g transform={`rotate(${rot} 60 60)`}>
            {Array.from({ length: rays }).map((_, i) => {
              const ang = (i * 360) / rays;
              const len = i % 2 === 0 ? 50 : 37;
              return (
                <polygon
                  key={i}
                  points={`60,60 ${58},${60 - len} ${62},${60 - len}`}
                  fill={i % 2 === 0 ? `url(#${uid}_g1)` : c4}
                  opacity={i % 2 === 0 ? 0.92 : 0.6}
                  transform={`rotate(${ang} 60 60)`}
                />
              );
            })}
            <circle cx="60" cy="60" r={coreR + 10} fill="none" stroke={c4} strokeWidth="1.5" strokeDasharray="3 4" opacity="0.8" />
            <circle cx="60" cy="60" r={coreR + 4} fill={`url(#${uid}_rad)`} stroke="#FFFFFF" strokeWidth="1.4" />
            <circle cx="60" cy="60" r={coreR * 0.52} fill="#FFFFFF" opacity="0.9" />
            <circle cx="60" cy="60" r={coreR * 0.25} fill={c2} />
          </g>
        );
      }

      case 'arch-pavilion': {
        const tiers = 2 + Math.floor(rng() * 2);
        return (
          <g>
            <ellipse cx="60" cy="100" rx="46" ry="7" fill={c4} opacity="0.22" />
            <path d="M18 98 V56 Q60 6 102 56 V98 Z" fill={`url(#${uid}_g1)`} opacity="0.32" stroke={c4} strokeWidth="1.5" />
            <path d="M28 98 V60 Q60 22 92 60 V98 Z" fill={`url(#${uid}_g2)`} opacity="0.65" stroke="#FFFFFF" strokeWidth="1" />
            {Array.from({ length: tiers }).map((_, t) => (
              <path
                key={t}
                d={`M${34 + t * 8} ${44 - t * 14} Q60 ${24 - t * 16} ${86 - t * 8} ${44 - t * 14}`}
                fill="none"
                stroke={t % 2 === 0 ? c4 : '#FFFFFF'}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            ))}
            <line x1="60" y1="14" x2="60" y2="34" stroke={c4} strokeWidth="2" />
            <circle cx="60" cy="14" r="4.5" fill="#FFFFFF" />
            <circle cx="60" cy="66" r={10 + rng() * 5} fill={`url(#${uid}_rad)`} stroke="#FFFFFF" strokeWidth="1.2" />
            {Array.from({ length: 5 }).map((_, i) => (
              <circle key={i} cx={28 + i * 16} cy={88 + (i % 2) * 3} r="2.2" fill={c4} opacity="0.85" />
            ))}
          </g>
        );
      }

      case 'constellation-armillary': {
        const pts = Array.from({ length: countB }).map((_, i) => {
          const a = (i * Math.PI * 2) / countB + rng() * 0.4;
          const rr = 18 + rng() * 28;
          return { x: 60 + Math.cos(a) * rr, y: 60 + Math.sin(a) * rr };
        });
        return (
          <g>
            <ellipse cx="60" cy="60" rx="48" ry="20" transform={`rotate(${rot - 22} 60 60)`} fill="none" stroke={`url(#${uid}_g1)`} strokeWidth="2" opacity="0.85" />
            <ellipse cx="60" cy="60" rx="44" ry="18" transform={`rotate(${rot + 38} 60 60)`} fill="none" stroke={c4} strokeWidth="1.4" opacity="0.7" />
            <ellipse cx="60" cy="60" rx="34" ry="34" fill="none" stroke="#FFFFFF" strokeWidth="0.9" strokeDasharray="3 5" opacity="0.6" />
            {pts.map((p, i) => {
              const n = pts[(i + 1) % pts.length];
              return <line key={i} x1={p.x} y1={p.y} x2={n.x} y2={n.y} stroke={c4} strokeWidth="1" opacity="0.65" />;
            })}
            {pts.map((p, i) => (
              <circle key={`n${i}`} cx={p.x} cy={p.y} r={i % 2 === 0 ? 3.5 : 2.3} fill={i % 3 === 0 ? '#FFFFFF' : c1} />
            ))}
            <circle cx="60" cy="60" r="10" fill={`url(#${uid}_rad)`} stroke="#FFFFFF" strokeWidth="1.2" />
          </g>
        );
      }

      case 'botanical-bouquet': {
        const petals = 6 + Math.floor(rng() * 6);
        const blossoms = [
          { x: 60, y: 50, s: 1 },
          { x: 38 + rng() * 6, y: 62 + rng() * 6, s: 0.68 },
          { x: 82 - rng() * 6, y: 60 + rng() * 8, s: 0.72 },
        ];
        return (
          <g>
            {/* Stems */}
            <path d="M60 106 Q56 80 60 52 M60 106 Q44 84 40 66 M60 106 Q76 84 80 64" fill="none" stroke={c3} strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
            {/* Ribbon tie */}
            <path d="M46 88 Q60 98 74 88 Q64 96 76 108 M44 108 Q56 96 46 88" fill="none" stroke={c4} strokeWidth="2.5" strokeLinecap="round" />
            {blossoms.map((b, bi) => (
              <g key={bi} transform={`translate(${b.x} ${b.y}) scale(${b.s})`}>
                {Array.from({ length: petals }).map((_, pi) => (
                  <ellipse
                    key={pi}
                    cx="0"
                    cy="-14"
                    rx="7.5"
                    ry="15"
                    fill={bi === 0 ? `url(#${uid}_g1)` : `url(#${uid}_g2)`}
                    stroke="#FFFFFF"
                    strokeWidth="0.6"
                    opacity="0.9"
                    transform={`rotate(${(pi * 360) / petals + bi * 19})`}
                  />
                ))}
                <circle cx="0" cy="0" r="6.5" fill={c4} stroke="#FFFFFF" strokeWidth="1" />
              </g>
            ))}
          </g>
        );
      }

      case 'ribbon-rosette': {
        const scallops = 10 + Math.floor(rng() * 8);
        return (
          <g>
            {/* Pleated tails */}
            <polygon points="44,72 32,112 48,104 56,114 58,76" fill={`url(#${uid}_g2)`} opacity="0.92" stroke="#FFFFFF" strokeWidth="0.8" />
            <polygon points="76,72 88,112 72,104 64,114 62,76" fill={`url(#${uid}_g1)`} opacity="0.92" stroke="#FFFFFF" strokeWidth="0.8" />
            {/* Scallop wheel */}
            {Array.from({ length: scallops }).map((_, i) => (
              <ellipse
                key={i}
                cx="60"
                cy="24"
                rx="8"
                ry="16"
                fill={i % 2 === 0 ? c1 : c2}
                stroke={c4}
                strokeWidth="0.6"
                transform={`rotate(${(i * 360) / scallops} 60 52)`}
              />
            ))}
            <circle cx="60" cy="52" r="22" fill={`url(#${uid}_rad)`} stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="60" cy="52" r="14" fill="none" stroke={c4} strokeWidth="1.2" strokeDasharray="2 3" />
            <path d="M60 40 L63 49 L72 49 L65 55 L67 64 L60 59 L53 64 L55 55 L48 49 L57 49 Z" fill="#FFFFFF" />
          </g>
        );
      }

      case 'mandala-kaleidoscope': {
        const folds = [8, 10, 12, 16][Math.floor(rng() * 4)];
        return (
          <g transform={`rotate(${rot} 60 60)`}>
            {Array.from({ length: folds }).map((_, i) => (
              <path
                key={`o${i}`}
                d="M60 12 Q72 34 60 52 Q48 34 60 12 Z"
                fill={`url(#${uid}_g1)`}
                stroke={c4}
                strokeWidth="0.7"
                opacity="0.85"
                transform={`rotate(${(i * 360) / folds} 60 60)`}
              />
            ))}
            {Array.from({ length: folds }).map((_, i) => (
              <path
                key={`i${i}`}
                d="M60 28 Q67 42 60 56 Q53 42 60 28 Z"
                fill={i % 2 === 0 ? c4 : c2}
                opacity="0.92"
                transform={`rotate(${(i * 360) / folds + 180 / folds} 60 60)`}
              />
            ))}
            <circle cx="60" cy="60" r="12" fill={`url(#${uid}_rad)`} stroke="#FFFFFF" strokeWidth="1.6" />
            <circle cx="60" cy="60" r="4.5" fill="#FFFFFF" />
          </g>
        );
      }

      case 'festive-garland-arch': {
        const beads = 7 + Math.floor(rng() * 5);
        return (
          <g>
            <path d="M8 22 Q60 92 112 22" fill="none" stroke={c4} strokeWidth="2.4" />
            <path d="M14 14 Q60 64 106 14" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeDasharray="4 4" opacity="0.75" />
            {Array.from({ length: beads }).map((_, i) => {
              const t = (i + 1) / (beads + 1);
              const x = 10 + t * 100;
              const y = 20 + Math.sin(t * Math.PI) * 38;
              const drop = 14 + (i % 3) * 10;
              return (
                <g key={i}>
                  <line x1={x} y1={y} x2={x} y2={y + drop} stroke={c4} strokeWidth="1.2" opacity="0.85" />
                  <polygon
                    points={`${x},${y + drop - 4} ${x + 6},${y + drop + 5} ${x},${y + drop + 14} ${x - 6},${y + drop + 5}`}
                    fill={i % 2 === 0 ? `url(#${uid}_g1)` : `url(#${uid}_g2)`}
                    stroke="#FFFFFF"
                    strokeWidth="0.9"
                  />
                </g>
              );
            })}
            <circle cx="14" cy="22" r="4" fill="#FFFFFF" />
            <circle cx="106" cy="22" r="4" fill="#FFFFFF" />
          </g>
        );
      }

      case 'horizon-vista': {
        return (
          <g>
            <clipPath id={`${uid}_clip`}>
              <circle cx="60" cy="60" r="48" />
            </clipPath>
            <circle cx="60" cy="60" r="50" fill="none" stroke={c4} strokeWidth="2" opacity="0.85" />
            <g clipPath={`url(#${uid}_clip)`}>
              <rect x="10" y="10" width="100" height="100" fill={`url(#${uid}_g2)`} opacity="0.55" />
              <circle cx={42 + rng() * 36} cy={34 + rng() * 14} r={14 + rng() * 6} fill={`url(#${uid}_rad)`} />
              <path d={`M8 76 Q32 ${56 - waveAmp * 0.4} 58 72 T112 68 V114 H8 Z`} fill={c2} opacity="0.8" />
              <path d={`M8 88 Q38 ${74 + waveAmp * 0.2} 66 84 T112 82 V114 H8 Z`} fill={c1} opacity="0.92" />
              <path d="M24 98 Q60 88 96 98" fill="none" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.65" />
            </g>
          </g>
        );
      }

      case 'stained-glass-rose': {
        const segs = [8, 10, 12][Math.floor(rng() * 3)];
        return (
          <g transform={`rotate(${rot} 60 60)`}>
            <circle cx="60" cy="60" r="48" fill={c2} opacity="0.45" stroke="#FFFFFF" strokeWidth="2.4" />
            {Array.from({ length: segs }).map((_, i) => {
              const a1 = ((i * 360) / segs * Math.PI) / 180;
              const a2 = (((i + 1) * 360) / segs * Math.PI) / 180;
              const x1 = 60 + Math.cos(a1) * 44;
              const y1 = 60 + Math.sin(a1) * 44;
              const x2 = 60 + Math.cos(a2) * 44;
              const y2 = 60 + Math.sin(a2) * 44;
              return (
                <path
                  key={i}
                  d={`M60 60 L${x1} ${y1} A44 44 0 0 1 ${x2} ${y2} Z`}
                  fill={i % 3 === 0 ? c1 : i % 3 === 1 ? c3 : c4}
                  opacity="0.78"
                  stroke="#FFFFFF"
                  strokeWidth="1.4"
                />
              );
            })}
            <circle cx="60" cy="60" r="24" fill={`url(#${uid}_rad)`} stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="60" cy="60" r="9" fill={c2} stroke="#FFFFFF" strokeWidth="1.4" />
          </g>
        );
      }

      case 'compass-astrolabe': {
        return (
          <g transform={`rotate(${rot * 0.6} 60 60)`}>
            <circle cx="60" cy="60" r="47" fill="none" stroke={`url(#${uid}_g1)`} strokeWidth="2.5" />
            <circle cx="60" cy="60" r="39" fill="none" stroke={c4} strokeWidth="1" strokeDasharray="2 4" />
            {Array.from({ length: 16 }).map((_, i) => {
              const ang = (i * 360) / 16;
              return <line key={i} x1="60" y1="15" x2="60" y2={i % 4 === 0 ? 24 : 20} stroke="#FFFFFF" strokeWidth={i % 4 === 0 ? 2 : 1} transform={`rotate(${ang} 60 60)`} />;
            })}
            {/* 4 cardinal spikes */}
            {[0, 90, 180, 270].map((a) => (
              <polygon key={a} points="60,18 68,60 60,102 52,60" fill={a === 0 || a === 180 ? `url(#${uid}_g1)` : c4} stroke="#FFFFFF" strokeWidth="0.9" transform={`rotate(${a} 60 60)`} opacity={a === 90 ? 0.85 : 0.96} />
            ))}
            {[45, 135].map((a) => (
              <polygon key={a} points="60,34 65,60 60,86 55,60" fill={c2} stroke={c4} strokeWidth="0.8" transform={`rotate(${a} 60 60)`} />
            ))}
            <circle cx="60" cy="60" r="8" fill="#FFFFFF" stroke={c1} strokeWidth="2.5" />
          </g>
        );
      }

      case 'heritage-batik-tile': {
        return (
          <g transform={`rotate(45 60 60)`}>
            <rect x="24" y="24" width="72" height="72" rx="8" fill={`url(#${uid}_g2)`} opacity="0.55" stroke={c4} strokeWidth="2.4" />
            <rect x="34" y="34" width="52" height="52" rx="6" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeDasharray="4 3" />
            {/* Kawung 4-petal woven motif */}
            {[[46, 46], [74, 46], [46, 74], [74, 74]].map(([cx, cy], i) => (
              <ellipse key={i} cx={cx} cy={cy} rx="14" ry="14" fill={`url(#${uid}_g1)`} stroke="#FFFFFF" strokeWidth="1" opacity="0.9" />
            ))}
            <circle cx="60" cy="60" r="14" fill={c4} stroke={c2} strokeWidth="2" />
            <circle cx="60" cy="60" r="6" fill="#FFFFFF" />
          </g>
        );
      }

      case 'crystal-prism-cluster': {
        const shards = [
          { pts: '60,12 76,56 60,104 44,56', fill: `url(#${uid}_g1)`, op: 0.96 },
          { pts: '30,36 52,58 40,102 22,68', fill: `url(#${uid}_g2)`, op: 0.82 },
          { pts: '90,34 98,66 78,100 68,58', fill: c3, op: 0.84 },
        ];
        return (
          <g transform={`rotate(${rot * 0.5} 60 60)`}>
            <circle cx="60" cy="60" r="46" fill={`url(#${uid}_rad)`} opacity="0.28" />
            {shards.map((s, i) => (
              <polygon key={i} points={s.pts} fill={s.fill} opacity={s.op} stroke="#FFFFFF" strokeWidth="1.2" strokeLinejoin="round" />
            ))}
            <line x1="60" y1="12" x2="60" y2="104" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.7" />
            <circle cx="60" cy="30" r="3" fill="#FFFFFF" />
            <circle cx="28" cy="48" r="2.2" fill={c4} />
            <circle cx="94" cy="46" r="2.6" fill="#FFFFFF" />
          </g>
        );
      }

      case 'firework-chrysanthemum': {
        const bursts = countA;
        return (
          <g>
            {Array.from({ length: bursts }).map((_, i) => {
              const a = (i * 360) / bursts;
              return (
                <g key={i} transform={`rotate(${a} 60 60)`}>
                  <path d={`M60 52 Q${62 + rng() * 6} 28 60 ${10 + (i % 2) * 12}`} fill="none" stroke={i % 2 === 0 ? c4 : c1} strokeWidth="2.2" strokeLinecap="round" />
                  <circle cx="60" cy={10 + (i % 2) * 12} r={i % 2 === 0 ? 3.2 : 2.2} fill="#FFFFFF" />
                </g>
              );
            })}
            <circle cx="60" cy="60" r="14" fill={`url(#${uid}_rad)`} />
            <circle cx="60" cy="60" r="6" fill="#FFFFFF" />
          </g>
        );
      }

      case 'scroll-diploma-crest': {
        return (
          <g transform={`rotate(${rot * 0.4} 60 60)`}>
            <rect x="20" y="26" width="80" height="68" rx="8" fill={c4} opacity="0.92" stroke={c1} strokeWidth="2.2" />
            <rect x="14" y="20" width="92" height="10" rx="5" fill={`url(#${uid}_g1)`} stroke="#FFFFFF" strokeWidth="1" />
            <rect x="14" y="90" width="92" height="10" rx="5" fill={`url(#${uid}_g1)`} stroke="#FFFFFF" strokeWidth="1" />
            <line x1="32" y1="46" x2="88" y2="46" stroke={c2} strokeWidth="2" strokeLinecap="round" opacity="0.65" />
            <line x1="32" y1="56" x2="78" y2="56" stroke={c2} strokeWidth="1.6" strokeLinecap="round" opacity="0.5" />
            <line x1="32" y1="66" x2="68" y2="66" stroke={c2} strokeWidth="1.6" strokeLinecap="round" opacity="0.4" />
            {/* Wax seal */}
            <circle cx="78" cy="74" r="11" fill={c2} stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx="78" cy="74" r="5" fill={c1} />
          </g>
        );
      }

      case 'hourglass-chronos': {
        return (
          <g>
            <circle cx="60" cy="60" r="46" fill="none" stroke={`url(#${uid}_g1)`} strokeWidth="3" />
            <circle cx="60" cy="60" r="38" fill="none" stroke="#FFFFFF" strokeWidth="1" strokeDasharray="3 5" opacity="0.7" />
            {Array.from({ length: 12 }).map((_, i) => (
              <line key={i} x1="60" y1="18" x2="60" y2={i % 3 === 0 ? 28 : 23} stroke={i % 3 === 0 ? c4 : '#FFFFFF'} strokeWidth={i % 3 === 0 ? 2.4 : 1.2} transform={`rotate(${i * 30} 60 60)`} />
            ))}
            <line x1="60" y1="60" x2={60 + Math.cos(rot) * 20} y2={60 + Math.sin(rot) * 20} stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
            <line x1="60" y1="60" x2="60" y2="34" stroke={c4} strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="60" cy="60" r="6" fill={c2} stroke="#FFFFFF" strokeWidth="1.6" />
          </g>
        );
      }

      case 'fan-palmette': {
        const ribs = 9 + Math.floor(rng() * 4);
        return (
          <g transform={`translate(0 8)`}>
            {Array.from({ length: ribs }).map((_, i) => {
              const a = -68 + (i * 136) / (ribs - 1);
              return (
                <path
                  key={i}
                  d="M60 92 L52 24 Q60 16 68 24 Z"
                  fill={i % 2 === 0 ? `url(#${uid}_g1)` : `url(#${uid}_g2)`}
                  stroke={c4}
                  strokeWidth="0.9"
                  opacity="0.94"
                  transform={`rotate(${a} 60 92)`}
                />
              );
            })}
            <path d="M18 46 Q60 14 102 46" fill="none" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.85" />
            <circle cx="60" cy="92" r="7" fill={c4} stroke="#FFFFFF" strokeWidth="1.4" />
            <line x1="60" y1="99" x2="60" y2="112" stroke={c4} strokeWidth="2" />
          </g>
        );
      }

      case 'aurora-ribbons': {
        return (
          <g>
            {[0, 1, 2].map((r) => (
              <path
                key={r}
                d={`M6 ${42 + r * 18} Q36 ${16 + r * 12 + waveAmp * 0.4} 62 ${54 + r * 12} T114 ${34 + r * 14}`}
                fill="none"
                stroke={r === 0 ? c1 : r === 1 ? c4 : c3}
                strokeWidth={11 - r * 2.5}
                strokeLinecap="round"
                opacity={0.78 - r * 0.14}
              />
            ))}
            {[[28, 30], [72, 24], [94, 58], [46, 86], [84, 88]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={i % 2 === 0 ? 3.5 : 2.2} fill="#FFFFFF" opacity="0.9" />
            ))}
          </g>
        );
      }

      case 'lantern-bouquet': {
        const lanterns = [
          { x: 34, y: 54, w: 18, h: 28 },
          { x: 60, y: 40, w: 24, h: 36 },
          { x: 86, y: 58, w: 18, h: 26 },
        ];
        return (
          <g>
            {lanterns.map((l, i) => (
              <g key={i}>
                <line x1={l.x} y1="6" x2={l.x} y2={l.y - l.h / 2} stroke={c4} strokeWidth="1.4" />
                <rect x={l.x - l.w * 0.36} y={l.y - l.h / 2 - 4} width={l.w * 0.72} height="5" rx="2" fill={c4} />
                <ellipse cx={l.x} cy={l.y} rx={l.w / 2} ry={l.h / 2} fill={i === 1 ? `url(#${uid}_g1)` : `url(#${uid}_g2)`} stroke={c4} strokeWidth="1.3" />
                <ellipse cx={l.x} cy={l.y} rx={l.w * 0.24} ry={l.h * 0.36} fill="#FFFFFF" opacity="0.65" />
                <rect x={l.x - l.w * 0.32} y={l.y + l.h / 2 - 1} width={l.w * 0.64} height="4.5" rx="2" fill={c4} />
                <line x1={l.x} y1={l.y + l.h / 2 + 3} x2={l.x} y2={l.y + l.h / 2 + 16} stroke={c4} strokeWidth="1.8" strokeLinecap="round" />
              </g>
            ))}
          </g>
        );
      }

      case 'shield-heraldry': {
        return (
          <g>
            <path d="M22 24 L60 12 L98 24 V58 Q98 92 60 108 Q22 92 22 58 Z" fill={`url(#${uid}_g2)`} stroke={c4} strokeWidth="3" />
            <path d="M30 30 L60 20 L90 30 V57 Q90 84 60 98 Q30 84 30 57 Z" fill={`url(#${uid}_g1)`} opacity="0.65" stroke="#FFFFFF" strokeWidth="1.1" />
            <path d="M30 58 L60 44 L90 58 L60 72 Z" fill={c4} opacity="0.88" />
            <path d="M60 36 L64 47 L76 47 L66 54 L70 65 L60 58 L50 65 L54 54 L44 47 L56 47 Z" fill="#FFFFFF" />
          </g>
        );
      }

      case 'wreath-halo': {
        const leaves = 14 + Math.floor(rng() * 6);
        return (
          <g>
            <circle cx="60" cy="60" r="38" fill="none" stroke={c4} strokeWidth="1.5" opacity="0.65" />
            {Array.from({ length: leaves }).map((_, i) => {
              const a = (i * 360) / leaves;
              return (
                <g key={i} transform={`rotate(${a} 60 60)`}>
                  <ellipse cx="60" cy="20" rx="5.5" ry="11" fill={i % 2 === 0 ? c1 : c3} stroke="#FFFFFF" strokeWidth="0.6" transform="rotate(28 60 20)" />
                  <circle cx="68" cy="22" r="2.6" fill={i % 3 === 0 ? '#FFFFFF' : c4} />
                </g>
              );
            })}
            <circle cx="60" cy="60" r="20" fill={`url(#${uid}_rad)`} opacity="0.4" />
            <path d="M60 44 L63 56 L75 60 L63 64 L60 76 L57 64 L45 60 L57 56 Z" fill="#FFFFFF" />
          </g>
        );
      }

      case 'paper-cut-diorama': {
        return (
          <g>
            {[48, 38, 28, 18].map((r, i) => (
              <rect
                key={r}
                x={60 - r}
                y={60 - r}
                width={r * 2}
                height={r * 2}
                rx={12 + i * 2}
                fill={i % 2 === 0 ? c2 : c1}
                opacity={0.35 + i * 0.16}
                stroke="#FFFFFF"
                strokeWidth={i === 3 ? 1.8 : 0.9}
                transform={`rotate(${rot * 0.3 + i * 11} 60 60)`}
              />
            ))}
            <circle cx="60" cy="60" r="10" fill={c4} />
            <circle cx="60" cy="60" r="5" fill="#FFFFFF" />
          </g>
        );
      }

      case 'kite-ribbon-soar': {
        return (
          <g>
            <path d="M22 104 Q48 80 56 64 T82 26" fill="none" stroke={c4} strokeWidth="2" strokeDasharray="4 4" />
            <polygon points="82,12 104,36 78,56 58,34" fill={`url(#${uid}_g1)`} stroke="#FFFFFF" strokeWidth="1.6" />
            <line x1="82" y1="12" x2="78" y2="56" stroke="#FFFFFF" strokeWidth="1" opacity="0.8" />
            <line x1="58" y1="34" x2="104" y2="36" stroke="#FFFFFF" strokeWidth="1" opacity="0.8" />
            <polygon points="34,54 50,68 32,84 18,68" fill={`url(#${uid}_g2)`} stroke={c4} strokeWidth="1.3" opacity="0.92" />
            <circle cx="88" cy="78" r="4" fill={c4} />
            <circle cx="24" cy="28" r="3" fill="#FFFFFF" />
          </g>
        );
      }

      case 'trophy-cup-pedestal': {
        return (
          <g>
            <path d="M36 22 H84 V48 Q84 74 60 76 Q36 74 36 48 Z" fill={`url(#${uid}_g1)`} stroke="#FFFFFF" strokeWidth="1.6" />
            <path d="M36 30 Q18 30 22 48 Q26 60 38 56" fill="none" stroke={c4} strokeWidth="3.5" strokeLinecap="round" />
            <path d="M84 30 Q102 30 98 48 Q94 60 82 56" fill="none" stroke={c4} strokeWidth="3.5" strokeLinecap="round" />
            <rect x="53" y="74" width="14" height="16" rx="2" fill={c4} />
            <rect x="38" y="90" width="44" height="10" rx="4" fill={`url(#${uid}_g2)`} stroke="#FFFFFF" strokeWidth="1.2" />
            <path d="M60 34 L63 43 L72 43 L65 49 L67 57 L60 52 L53 57 L55 49 L48 43 L57 43 Z" fill="#FFFFFF" />
          </g>
        );
      }

      case 'geometric-mosaic-totem':
      default: {
        return (
          <g>
            {[0, 1, 2, 3].map((row) => (
              <polygon
                key={row}
                points={`${26 + row * 6},${96 - row * 20} 60,${76 - row * 20} ${94 - row * 6},${96 - row * 20} 60,${104 - row * 20}`}
                fill={row % 2 === 0 ? `url(#${uid}_g1)` : `url(#${uid}_g2)`}
                stroke="#FFFFFF"
                strokeWidth="1.1"
                opacity={0.94 - row * 0.08}
              />
            ))}
            <circle cx="60" cy="18" r="8" fill={accent} stroke="#FFFFFF" strokeWidth="1.8" />
          </g>
        );
      }
    }
  };

  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={`pointer-events-none select-none shrink-0 drop-shadow-[0_10px_22px_rgba(0,0,0,0.28)] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}_g1`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c4} />
          <stop offset="55%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
        <linearGradient id={`${uid}_g2`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c3} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
        <radialGradient id={`${uid}_rad`} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor={c4} />
          <stop offset="100%" stopColor={c1} />
        </radialGradient>
      </defs>
      {renderInner()}
    </svg>
  );
}

export type BackdropKind =
  | 'bunting-festoon'
  | 'sunburst-rays'
  | 'arch-wireframe'
  | 'dotted-constellation'
  | 'diagonal-sash'
  | 'express-tracks'
  | 'scallop-canopy'
  | 'diamond-lattice'
  | 'layered-waves'
  | 'spotlight-beams'
  | 'blueprint-grid'
  | 'open-book-gutter'
  | 'chevron-confetti'
  | 'floating-petals-sky';

/**
 * Generates one of 14 distinct celebratory background surface textures
 * selected dynamically by (sceneId × route) hash — NEVER locked 1-to-1 to a menu!
 */
export function DynamicBackdropTexture({
  theme,
  sceneId,
  route,
  kind,
}: {
  theme: HolidayTheme;
  sceneId: WelcomeSceneId;
  route: HolidayRouteKey;
  kind: BackdropKind;
}) {
  const { primary, secondary, light } = theme.palette;
  const seed = hashSeed(`bg:${sceneId}:${route}:${kind}`);
  const uid = `bg_${seed.toString(36)}`;

  switch (kind) {
    case 'bunting-festoon':
      return (
        <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full opacity-55" aria-hidden="true">
          {/* Delicate edge-margin garland — leaves right/center hero peak clean! */}
          <path d="M0 6 Q200 22 400 8" fill="none" stroke={light} strokeWidth="1.2" opacity="0.65" />
          {[36, 98, 160, 222, 284, 346].map((cx, i) => (
            <polygon key={cx} points={`${cx},9 ${cx + 22},9 ${cx + 11},21`} fill={i % 2 === 0 ? '#FFFFFF' : primary} opacity="0.72" />
          ))}
          <path d="M0 154 Q600 142 1200 154" fill="none" stroke={light} strokeWidth="1" opacity="0.35" />
        </svg>
      );
    case 'sunburst-rays':
      return (
        <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full opacity-22" aria-hidden="true">
          <g transform="translate(220 -20)">
            {Array.from({ length: 14 }).map((_, i) => (
              <polygon key={i} points="0,80 1200,0 1200,26" fill={i % 2 === 0 ? light : primary} transform={`rotate(${i * 12} 0 80)`} opacity="0.18" />
            ))}
          </g>
        </svg>
      );
    case 'arch-wireframe':
      return (
        <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full opacity-35" aria-hidden="true">
          <path d="M90 160 V82 Q600 -36 1110 82 V160" fill="none" stroke={light} strokeWidth="2.2" />
          <path d="M135 160 V94 Q600 -10 1065 94 V160" fill="none" stroke="#FFFFFF" strokeWidth="1" strokeDasharray="8 8" />
          {[120, 320, 600, 880, 1080].map((x) => (
            <circle key={x} cx={x} cy="16" r="2.6" fill={light} className="holiday-twinkle" />
          ))}
        </svg>
      );
    case 'dotted-constellation':
      return (
        <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full opacity-20" aria-hidden="true">
          <defs>
            <pattern id={`${uid}_dots`} width="28" height="28" patternUnits="userSpaceOnUse">
              <circle cx="4" cy="4" r="1.6" fill={light} />
              <circle cx="18" cy="18" r="1.2" fill="#FFFFFF" />
            </pattern>
          </defs>
          <rect width="1200" height="160" fill={`url(#${uid}_dots)`} />
        </svg>
      );
    case 'diagonal-sash':
      return (
        <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full opacity-26" aria-hidden="true">
          <polygon points="780,0 1200,0 1200,160 680,160" fill="#FFFFFF" opacity="0.22" />
          <polygon points="840,0 870,0 770,160 740,160" fill={primary} opacity="0.6" />
          <line x1="0" y1="22" x2="720" y2="22" stroke={light} strokeWidth="1" opacity="0.5" />
        </svg>
      );
    case 'express-tracks':
      return (
        <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full opacity-28" aria-hidden="true">
          {[36, 72, 108, 136].map((y, i) => (
            <path key={y} d={`M0 ${y} H${880 - i * 40}`} stroke={i % 2 === 0 ? light : '#FFFFFF'} strokeWidth={i === 3 ? 2.4 : 1.1} strokeDasharray={i === 3 ? '16 10' : '6 14'} />
          ))}
          {[140, 220, 300, 380].map((x) => (
            <polyline key={x} points={`${x},126 ${x + 12},136 ${x},146`} fill="none" stroke={primary} strokeWidth="2.4" opacity="0.7" />
          ))}
        </svg>
      );
    case 'scallop-canopy':
      return (
        <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full opacity-26" aria-hidden="true">
          {Array.from({ length: 16 }).map((_, i) => (
            <circle key={i} cx={37.5 + i * 75} cy="0" r="34" fill="none" stroke={i % 2 === 0 ? light : '#FFFFFF'} strokeWidth="1.5" />
          ))}
          <path d="M0 144 Q300 124 600 144 T1200 144" fill="none" stroke={light} strokeWidth="1.5" />
        </svg>
      );
    case 'diamond-lattice':
      return (
        <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full opacity-35" aria-hidden="true">
          <defs>
            <pattern id={`${uid}_dia`} width="36" height="36" patternUnits="userSpaceOnUse">
              <path d="M18 0 L36 18 L18 36 L0 18 Z" fill="none" stroke={light} strokeWidth="0.9" opacity="0.38" />
            </pattern>
          </defs>
          <rect width="1200" height="160" fill={`url(#${uid}_dia)`} />
        </svg>
      );
    case 'layered-waves':
      return (
        <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full opacity-34" aria-hidden="true">
          <path d="M0 118 Q240 82 520 122 T1020 104 Q1120 96 1200 114 V160 H0 Z" fill={secondary} opacity="0.35" />
          <path d="M0 136 Q320 114 680 136 T1200 128 V160 H0 Z" fill="#FFFFFF" opacity="0.22" />
        </svg>
      );
    case 'spotlight-beams':
      return (
        <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full opacity-26" aria-hidden="true">
          <polygon points="80,0 440,160 220,160" fill={light} opacity="0.45" />
          <polygon points="1120,0 760,160 980,160" fill={light} opacity="0.45" />
          <path d="M0 12 Q600 44 1200 12" fill="none" stroke={light} strokeWidth="1.2" strokeDasharray="6 8" />
        </svg>
      );
    case 'blueprint-grid':
      return (
        <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full opacity-18" aria-hidden="true">
          <defs>
            <pattern id={`${uid}_grid`} width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#FFFFFF" strokeWidth="0.9" />
            </pattern>
          </defs>
          <rect width="1200" height="160" fill={`url(#${uid}_grid)`} />
        </svg>
      );
    case 'open-book-gutter':
      return (
        <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full opacity-24" aria-hidden="true">
          <path d="M600 0 V160" stroke="#FFFFFF" strokeWidth="1.8" strokeDasharray="6 6" />
          <path d="M0 128 Q300 144 600 128 Q900 144 1200 128" fill="none" stroke={light} strokeWidth="1.8" />
        </svg>
      );
    case 'chevron-confetti':
      return (
        <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full opacity-28" aria-hidden="true">
          <defs>
            <pattern id={`${uid}_chev`} width="48" height="32" patternUnits="userSpaceOnUse">
              <polyline points="0,24 24,8 48,24" fill="none" stroke={light} strokeWidth="1.2" opacity="0.45" />
            </pattern>
          </defs>
          <rect width="1200" height="160" fill={`url(#${uid}_chev)`} />
        </svg>
      );
    case 'floating-petals-sky':
    default:
      return (
        <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full opacity-30" aria-hidden="true">
          {[60, 140, 260, 410, 580, 740, 890, 1040, 1140].map((x, i) => (
            <ellipse key={x} cx={x} cy={22 + (i % 4) * 32} rx="8" ry="4" fill={i % 2 === 0 ? light : '#FFFFFF'} opacity="0.45" transform={`rotate(${i * 27 - 30} ${x} ${22 + (i % 4) * 32})`} />
          ))}
        </svg>
      );
  }
}

export function RouteBackdropTexture({
  theme,
  sceneId,
  route,
}: {
  theme: HolidayTheme;
  sceneId: WelcomeSceneId;
  route: HolidayRouteKey;
}) {
  const kinds: BackdropKind[] = [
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
  const idx = hashSeed(`bk:${sceneId}:${route}`) % kinds.length;
  return <DynamicBackdropTexture theme={theme} sceneId={sceneId} route={route} kind={kinds[idx]} />;
}

