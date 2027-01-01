import type { WelcomeSceneId } from '../lib/welcomeThemeDirector';

/**
 * Distinct, instantly recognizable vector scenes for every holiday & monthly theme
 * that previously lacked its own artwork or shared another holiday's illustration.
 */
export function ExtraThemeSceneSvg({
  sceneId,
  variant = 'banner',
}: {
  sceneId: WelcomeSceneId;
  variant?: 'banner' | 'welcome';
}) {
  const isWelcome = variant === 'welcome';
  const wrap = isWelcome
    ? 'pointer-events-none absolute inset-0 overflow-hidden [filter:drop-shadow(0_10px_20px_rgba(0,0,0,0.34))]'
    : 'pointer-events-none absolute inset-0 overflow-hidden [filter:drop-shadow(0_6px_12px_rgba(0,0,0,0.28))]';

  switch (sceneId) {
    /* --- 1. HARI LAHIR PANCASILA: Radiant Garuda sun rays + golden shield + 5 stars --- */
    case 'pancasila':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 260 180"
            className={isWelcome ? 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] sm:w-[540px] opacity-30' : 'absolute right-20 top-1/2 -translate-y-1/2 h-28 w-auto opacity-45'}
            fill="none">
            {/* Sunburst rays */}
            {Array.from({ length: 16 }).map((_, i) => {
              const a = (i * Math.PI) / 8;
              return (
                <line
                  key={i}
                  x1={130 + Math.cos(a) * 44}
                  y1={90 + Math.sin(a) * 44}
                  x2={130 + Math.cos(a) * 84}
                  y2={90 + Math.sin(a) * 84}
                  stroke="#FCD34D"
                  strokeWidth={i % 2 === 0 ? 3 : 1.5}
                  strokeLinecap="round"
                />
              );
            })}
            {/* Heraldic shield */}
            <path d="M98 46 H162 V96 C162 122, 130 140, 130 140 C130 140, 98 122, 98 96 Z" fill="#7F1D1D" stroke="#FCD34D" strokeWidth="3.5" />
            <line x1="98" y1="92" x2="162" y2="92" stroke="#FCD34D" strokeWidth="2.5" />
            <line x1="130" y1="46" x2="130" y2="140" stroke="#FCD34D" strokeWidth="2.5" />
            {/* Center 5-point star */}
            <path d="M130 74 L134 86 L146 86 L136 93 L140 104 L130 97 L120 104 L124 93 L114 86 L126 86 Z" fill="#FDE047" />
          </svg>
        </div>
      );

    /* --- 2. HARI KEBANGKITAN NASIONAL: Rising dawn sun over Nusantara archipelago --- */
    case 'kebangkitan':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 360 140"
            className={isWelcome ? 'absolute bottom-0 inset-x-0 mx-auto w-[460px] sm:w-[760px] opacity-80' : 'absolute right-12 bottom-0 h-24 w-auto opacity-75'}
            fill="none">
            {/* Dawn sun */}
            <circle cx="180" cy="112" r="52" fill="#F59E0B" opacity="0.55" />
            <circle cx="180" cy="112" r="34" fill="#FDE047" opacity="0.78" />
            {[15, 35, 55, 75, 105, 125, 145, 165].map((deg) => {
              const rad = (-deg * Math.PI) / 180;
              return (
                <line
                  key={deg}
                  x1={180 + Math.cos(rad) * 58}
                  y1={112 + Math.sin(rad) * 58}
                  x2={180 + Math.cos(rad) * 110}
                  y2={112 + Math.sin(rad) * 110}
                  stroke="#FDE68A"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  opacity="0.55"
                />
              );
            })}
            {/* Archipelago silhouette */}
            <path d="M0 120 Q50 104 100 116 Q160 100 220 114 Q290 96 360 116 V140 H0 Z" fill="#431407" />
          </svg>
        </div>
      );

    /* --- 3. HARI KESAKTIAN PANCASILA: Stone obelisk + eternal flame --- */
    case 'kesaktian':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 220 160"
            className={isWelcome ? 'absolute bottom-0 right-10 sm:right-24 h-56 sm:h-72 w-auto opacity-80' : 'absolute right-24 bottom-0 h-24 w-auto opacity-75'}
            fill="none">
            <polygon points="94,160 104,44 116,44 126,160" fill="#D6D3D1" opacity="0.75" />
            <rect x="76" y="138" width="68" height="22" fill="#78716C" opacity="0.85" />
            <path d="M110 10 C122 24, 122 38, 110 46 C98 38, 98 24, 110 10 Z" fill="#F59E0B" />
            <path d="M110 20 C116 28, 116 36, 110 42 C104 36, 104 28, 110 20 Z" fill="#FEF08A" />
          </svg>
        </div>
      );

    /* --- 4. HUT TIKI: Checkered speed finish flag + delivery arc --- */
    case 'hut_tiki':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 320 140"
            className={isWelcome ? 'absolute bottom-0 right-4 sm:right-14 w-[320px] sm:w-[460px] opacity-85' : 'absolute right-16 bottom-0 h-24 w-auto opacity-75'}
            fill="none">
            {/* Dynamic speed arc */}
            <path d="M10 120 Q130 16 300 42" stroke="#FDE047" strokeWidth="4" strokeDasharray="10 8" strokeLinecap="round" opacity="0.85" />
            <path d="M20 132 Q140 38 308 62" stroke="#FFFFFF" strokeWidth="2" opacity="0.55" />
            {/* Checkered pennant */}
            <g transform="translate(198, 16) rotate(-8)">
              <rect x="0" y="0" width="84" height="52" rx="4" fill="#FFFFFF" opacity="0.92" />
              {[0, 1, 2, 3].map((r) =>
                [0, 1, 2, 3, 4, 5].map((c) =>
                  (r + c) % 2 === 0 ? (
                    <rect key={`${r}-${c}`} x={c * 14} y={r * 13} width="14" height="13" fill="#0F172A" />
                  ) : null
                )
              )}
              <line x1="0" y1="0" x2="0" y2="112" stroke="#FDE047" strokeWidth="4" strokeLinecap="round" />
            </g>
          </svg>
        </div>
      );

    /* --- 5. IDULADHA: Ka'bah silhouette + golden lantern + rolling hills --- */
    case 'iduladha':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 280 150"
            className={isWelcome ? 'absolute bottom-0 right-8 sm:right-20 w-[300px] sm:w-[440px] opacity-85' : 'absolute right-20 bottom-0 h-24 w-auto opacity-80'}
            fill="none">
            {/* Rolling Mina hills */}
            <path d="M0 116 Q70 86 140 112 T280 104 V150 H0 Z" fill="#134E4A" opacity="0.7" />
            {/* Stylized Ka'bah */}
            <rect x="108" y="54" width="66" height="72" rx="3" fill="#0F172A" stroke="#FDE68A" strokeWidth="1.8" />
            <rect x="108" y="70" width="66" height="8" fill="#F59E0B" />
            <rect x="148" y="92" width="12" height="18" fill="#FCD34D" opacity="0.85" />
            {/* Glowing crescent above */}
            <path d="M140 16 A14 14 0 1 0 148 40 A10.5 10.5 0 1 1 140 16 Z" fill="#FEF08A" />
          </svg>
        </div>
      );

    /* --- 6. TAHUN BARU HIJRIAH: Golden astrolabe compass + rising crescent --- */
    case 'islami':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 240 160"
            className={isWelcome ? 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[360px] sm:w-[480px] opacity-28' : 'absolute right-20 top-1/2 -translate-y-1/2 h-24 w-auto opacity-55'}
            fill="none">
            <circle cx="120" cy="80" r="64" stroke="#FDE68A" strokeWidth="1.8" strokeDasharray="6 6" />
            <circle cx="120" cy="80" r="46" stroke="#34D399" strokeWidth="1.5" />
            <rect x="86" y="46" width="68" height="68" transform="rotate(45 120 80)" stroke="#FDE68A" strokeWidth="1.8" />
            <path d="M122 52 A28 28 0 1 0 138 100 A21 21 0 1 1 122 52 Z" fill="#FEF08A" />
          </svg>
        </div>
      );

    /* --- 7. MAULID NABI: Ornate Moroccan fanous lantern + 8-point star --- */
    case 'maulid':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 200 160"
            className={isWelcome ? 'absolute top-0 right-12 sm:right-24 h-52 sm:h-68 w-auto opacity-90' : 'absolute right-24 top-0 h-24 w-auto opacity-85'}
            fill="none">
            <g className="holiday-sway">
              <line x1="100" y1="0" x2="100" y2="30" stroke="#FDE68A" strokeWidth="2.5" />
              <path d="M84 44 L100 28 L116 44 Z" fill="#F59E0B" />
              <path d="M72 44 H128 L138 92 L120 124 H80 L62 92 Z" fill="#065F46" stroke="#FDE68A" strokeWidth="2.8" />
              <path d="M88 64 Q100 50 112 64 V108 H88 Z" fill="#FEF08A" opacity="0.85" />
              <path d="M84 124 L100 144 L116 124 Z" fill="#F59E0B" />
            </g>
            {/* Jasmine star accents */}
            <circle cx="48" cy="70" r="5" fill="#ECFDF5" opacity="0.85" />
            <circle cx="156" cy="54" r="4" fill="#FEF08A" opacity="0.9" />
          </svg>
        </div>
      );

    /* --- 8. ISRA MI'RAJ: Starry Milky Way ascending arc + portal moon --- */
    case 'isramikraj':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 360 180"
            className={isWelcome ? 'absolute inset-0 w-full h-full opacity-75' : 'absolute right-8 top-0 h-28 w-auto opacity-70'}
            fill="none">
            <path d="M20 170 Q120 30 290 18" stroke="#7DD3FC" strokeWidth="2.5" strokeDasharray="5 8" opacity="0.7" />
            <circle cx="290" cy="44" r="24" fill="#FEF08A" opacity="0.9" />
            <circle cx="290" cy="44" r="38" stroke="#7DD3FC" strokeWidth="1.2" opacity="0.5" />
            {[[60, 120], [110, 74], [156, 118], [190, 48], [236, 76], [326, 98]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={i % 2 === 0 ? 3 : 2} fill="#FFFFFF" className="holiday-twinkle" />
            ))}
          </svg>
        </div>
      );

    /* --- 9. NEW YEAR: Luxury countdown clock dial + sparkling ribbon bursts --- */
    case 'newyear':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 260 180"
            className={isWelcome ? 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] sm:w-[540px] opacity-30' : 'absolute right-20 top-1/2 -translate-y-1/2 h-24 w-auto opacity-55'}
            fill="none">
            <circle cx="130" cy="90" r="68" stroke="#FDE047" strokeWidth="2.5" strokeDasharray="4 6" />
            <circle cx="130" cy="90" r="54" stroke="#38BDF8" strokeWidth="1.4" />
            {/* Hands near midnight */}
            <line x1="130" y1="90" x2="130" y2="42" stroke="#FEF08A" strokeWidth="4" strokeLinecap="round" />
            <line x1="130" y1="90" x2="108" y2="54" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="130" cy="90" r="5" fill="#FDE047" />
          </svg>
        </div>
      );

    /* --- 10. VALENTINE: Layered floating origami hearts + sparkle ribbon --- */
    case 'valentine':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 260 150"
            className={isWelcome ? 'absolute top-12 right-12 sm:right-24 w-[280px] sm:w-[400px] opacity-80' : 'absolute right-20 bottom-0 h-24 w-auto opacity-75'}
            fill="none">
            <path d="M90 120 C52 88, 40 52, 66 36 C82 28, 90 44, 90 52 C90 44, 98 28, 114 36 C140 52, 128 88, 90 120 Z" fill="#FB7185" opacity="0.6" />
            <path d="M170 96 C144 74, 136 48, 154 36 C166 28, 170 40, 170 46 C170 40, 174 28, 186 36 C204 48, 196 74, 170 96 Z" fill="#FECDD3" opacity="0.72" />
            <path d="M30 98 Q120 140 240 60" stroke="#FDE68A" strokeWidth="1.8" strokeDasharray="5 6" opacity="0.6" />
          </svg>
        </div>
      );

    /* --- 11. PASKAH: Pastel decorated Easter eggs + spring lilies --- */
    case 'paskah':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 240 130"
            className={isWelcome ? 'absolute bottom-0 right-10 sm:right-20 w-[280px] sm:w-[400px] opacity-85' : 'absolute right-20 bottom-0 h-24 w-auto opacity-80'}
            fill="none">
            <ellipse cx="80" cy="84" rx="26" ry="36" fill="#DDD6FE" stroke="#FFFFFF" strokeWidth="2" />
            <path d="M56 76 Q80 64 104 76" stroke="#7C3AED" strokeWidth="3.5" fill="none" />
            <path d="M56 94 Q80 106 104 94" stroke="#FDE047" strokeWidth="3.5" fill="none" />
            <ellipse cx="148" cy="78" rx="30" ry="42" fill="#FEF08A" stroke="#FFFFFF" strokeWidth="2" />
            <path d="M120 72 Q148 56 176 72" stroke="#EC4899" strokeWidth="4" fill="none" />
            <circle cx="148" cy="92" r="5" fill="#8B5CF6" />
            <circle cx="132" cy="92" r="4" fill="#38BDF8" />
            <circle cx="164" cy="92" r="4" fill="#38BDF8" />
          </svg>
        </div>
      );

    /* --- 12. JUMAT AGUNG: Calm glowing cross light beam --- */
    case 'jumatagung':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 220 180"
            className={isWelcome ? 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-64 sm:h-80 w-auto opacity-40' : 'absolute right-24 top-1/2 -translate-y-1/2 h-24 w-auto opacity-55'}
            fill="none">
            <rect x="104" y="18" width="12" height="144" rx="3" fill="#E9D5FF" />
            <rect x="64" y="54" width="92" height="12" rx="3" fill="#E9D5FF" />
            <circle cx="110" cy="60" r="34" fill="#FDE68A" opacity="0.2" />
          </svg>
        </div>
      );

    /* --- 13. KENAIKAN: Ascending golden clouds + soaring doves --- */
    case 'kenaikan':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 320 140"
            className={isWelcome ? 'absolute bottom-0 inset-x-0 mx-auto w-[440px] sm:w-[700px] opacity-75' : 'absolute right-12 bottom-0 h-24 w-auto opacity-75'}
            fill="none">
            <path d="M160 0 L100 140 H220 Z" fill="#FEF08A" opacity="0.22" />
            <path d="M0 112 Q40 84 82 106 Q130 74 186 102 Q238 78 286 106 Q306 94 320 108 V140 H0 Z" fill="#E0F2FE" opacity="0.6" />
            <path d="M90 48 Q102 36 112 46 Q122 36 134 48" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" fill="none" />
            <path d="M196 34 Q206 24 214 32 Q222 24 232 34" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </svg>
        </div>
      );

    /* --- 14. TNI: Tactical compass rose + chevron wings --- */
    case 'tni':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 260 140"
            className={isWelcome ? 'absolute right-10 top-1/2 -translate-y-1/2 w-[280px] sm:w-[400px] opacity-55' : 'absolute right-20 top-1/2 -translate-y-1/2 h-24 w-auto opacity-65'}
            fill="none">
            <polyline points="50,48 130,96 210,48" stroke="#FDE047" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="68,26 130,64 192,26" stroke="#4ADE80" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="130" cy="110" r="14" stroke="#FDE047" strokeWidth="3" />
          </svg>
        </div>
      );

    /* --- 15. VETERAN: Laurel wreath + commemorative brass medal --- */
    case 'veteran':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 220 150"
            className={isWelcome ? 'absolute top-1/2 right-12 -translate-y-1/2 h-52 sm:h-64 w-auto opacity-65' : 'absolute right-20 top-1/2 -translate-y-1/2 h-24 w-auto opacity-65'}
            fill="none">
            <path d="M84 36 C46 58, 46 108, 92 128" stroke="#FCD34D" strokeWidth="5" strokeLinecap="round" strokeDasharray="8 8" />
            <path d="M136 36 C174 58, 174 108, 128 128" stroke="#FCD34D" strokeWidth="5" strokeLinecap="round" strokeDasharray="8 8" />
            <circle cx="110" cy="82" r="26" fill="#78350F" stroke="#FCD34D" strokeWidth="4" />
            <path d="M110 66 L114 77 L126 77 L116 84 L120 95 L110 88 L100 95 L104 84 L94 77 L106 77 Z" fill="#FDE047" />
          </svg>
        </div>
      );

    /* --- 16. KEJAKSAAN: Scales of justice + classical pillars --- */
    case 'kejaksaan':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 220 160"
            className={isWelcome ? 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-60 sm:h-72 w-auto opacity-38' : 'absolute right-20 top-1/2 -translate-y-1/2 h-24 w-auto opacity-60'}
            fill="none">
            <line x1="110" y1="22" x2="110" y2="140" stroke="#FDE047" strokeWidth="5" />
            <line x1="48" y1="46" x2="172" y2="46" stroke="#FDE047" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M48 46 L30 92 H66 Z" fill="#86EFAC" opacity="0.55" stroke="#FDE047" strokeWidth="2" />
            <path d="M172 46 L154 92 H190 Z" fill="#86EFAC" opacity="0.55" stroke="#FDE047" strokeWidth="2" />
            <rect x="84" y="138" width="52" height="10" rx="2" fill="#FDE047" />
          </svg>
        </div>
      );

    /* --- 17. PAHLAWAN: Heroic waving banner + monument spire + embers --- */
    case 'pahlawan':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 260 160"
            className={isWelcome ? 'absolute bottom-0 left-8 sm:left-20 h-52 sm:h-72 w-auto opacity-85' : 'absolute right-20 bottom-0 h-24 w-auto opacity-75'}
            fill="none">
            <polygon points="104,160 124,20 144,160" fill="#FDE047" opacity="0.65" />
            <path d="M126 30 Q180 12 238 42 V72 Q180 46 126 62 Z" fill="#DC2626" />
            <circle cx="62" cy="54" r="4" fill="#FB923C" />
            <circle cx="204" cy="112" r="5" fill="#FDE047" />
            <circle cx="84" cy="96" r="3" fill="#FEF08A" />
          </svg>
        </div>
      );

    /* --- 18. SUMPAH PEMUDA: Interlocking youth ribbons + torch --- */
    case 'sumpahpemuda':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 260 150"
            className={isWelcome ? 'absolute bottom-0 right-10 sm:right-20 w-[280px] sm:w-[420px] opacity-80' : 'absolute right-20 bottom-0 h-24 w-auto opacity-75'}
            fill="none">
            <path d="M20 130 L120 30 L150 60 L50 160 Z" fill="#EF4444" opacity="0.7" />
            <path d="M80 140 L180 40 L210 70 L110 170 Z" fill="#FDE047" opacity="0.55" />
            <path d="M210 140 L218 68 L232 68 L240 140 Z" fill="#E2E8F0" opacity="0.8" />
            <path d="M225 26 C240 42, 238 60, 225 68 C212 60, 210 42, 225 26 Z" fill="#F97316" />
          </svg>
        </div>
      );

    /* --- 19. PRAMUKA: Stylized coconut sprout (tunas) + pines + campfire --- */
    case 'pramuka':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 260 150"
            className={isWelcome ? 'absolute bottom-0 right-12 sm:right-24 h-48 sm:h-64 w-auto opacity-80' : 'absolute right-20 bottom-0 h-24 w-auto opacity-75'}
            fill="none">
            <path d="M40 150 L68 78 L96 150 Z" fill="#14532D" opacity="0.75" />
            <path d="M168 150 L196 66 L224 150 Z" fill="#166534" opacity="0.75" />
            {/* Campfire glow */}
            <path d="M130 92 C148 112, 148 134, 130 142 C112 134, 112 112, 130 92 Z" fill="#F97316" />
            <path d="M130 108 C138 118, 138 130, 130 136 C122 130, 122 118, 130 108 Z" fill="#FDE047" />
            <line x1="106" y1="146" x2="154" y2="140" stroke="#78350F" strokeWidth="6" strokeLinecap="round" />
          </svg>
        </div>
      );

    /* --- 20. BUKU: Stacked colorful library books + reading lamp --- */
    case 'buku':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 220 150"
            className={isWelcome ? 'absolute bottom-0 left-10 sm:left-20 h-44 sm:h-60 w-auto opacity-80' : 'absolute right-20 bottom-0 h-24 w-auto opacity-75'}
            fill="none">
            <rect x="36" y="114" width="148" height="24" rx="4" fill="#F59E0B" />
            <rect x="52" y="88" width="118" height="24" rx="4" fill="#A78BFA" />
            <rect x="42" y="64" width="134" height="22" rx="4" fill="#38BDF8" />
            <rect x="86" y="64" width="8" height="74" fill="#FEF08A" opacity="0.9" />
          </svg>
        </div>
      );

    /* --- 21. PERS: Editorial broadsheet columns + fountain nib --- */
    case 'pers':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 240 150"
            className={isWelcome ? 'absolute right-10 bottom-10 h-44 sm:h-56 w-auto opacity-55' : 'absolute right-20 top-1/2 -translate-y-1/2 h-24 w-auto opacity-55'}
            fill="none">
            <rect x="28" y="20" width="184" height="114" rx="6" fill="#1E293B" stroke="#E2E8F0" strokeWidth="2.5" />
            <rect x="44" y="36" width="152" height="16" fill="#FBBF24" />
            <rect x="44" y="62" width="68" height="54" fill="#475569" />
            <line x1="126" y1="68" x2="196" y2="68" stroke="#CBD5E1" strokeWidth="4" />
            <line x1="126" y1="84" x2="196" y2="84" stroke="#CBD5E1" strokeWidth="4" />
            <line x1="126" y1="100" x2="178" y2="100" stroke="#CBD5E1" strokeWidth="4" />
          </svg>
        </div>
      );

    /* --- 22. TRITURA: Bold megaphone soundwaves --- */
    case 'tritura':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 240 140"
            className={isWelcome ? 'absolute right-8 top-1/2 -translate-y-1/2 w-[260px] sm:w-[380px] opacity-65' : 'absolute right-20 top-1/2 -translate-y-1/2 h-24 w-auto opacity-65'}
            fill="none">
            <polygon points="48,66 132,32 132,108 48,78" fill="#FDE047" />
            <path d="M150 48 Q174 70 150 92" stroke="#FCA5A5" strokeWidth="5" strokeLinecap="round" fill="none" />
            <path d="M170 30 Q210 70 170 110" stroke="#FDE047" strokeWidth="4" strokeLinecap="round" fill="none" />
          </svg>
        </div>
      );

    /* --- 23. BATIK: Flowing Mega Mendung cloud waves --- */
    case 'batik':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 360 120"
            className={isWelcome ? 'absolute bottom-0 inset-x-0 w-full h-36 sm:h-44 opacity-50' : 'absolute right-8 bottom-0 h-24 w-auto opacity-60'}
            fill="none">
            <path d="M0 90 C40 40, 90 40, 120 74 C150 32, 210 32, 240 70 C276 28, 326 42, 360 80 V120 H0 Z" fill="#D97706" opacity="0.45" />
            <path d="M0 100 C46 58, 92 58, 126 88 C160 50, 214 52, 248 84 C282 48, 324 62, 360 94" stroke="#FDE68A" strokeWidth="3.5" fill="none" />
          </svg>
        </div>
      );

    /* --- 24. KARTINI: Radiant pelita lamp & jasmine ("Habis Gelap Terbitlah Terang") --- */
    case 'kartini':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 220 150"
            className={isWelcome ? 'absolute top-1/2 right-12 -translate-y-1/2 h-52 sm:h-68 w-auto opacity-85' : 'absolute right-20 bottom-0 h-24 w-auto opacity-80'}
            fill="none">
            <circle cx="110" cy="60" r="46" fill="#FDE047" opacity="0.22" />
            <path d="M110 24 C124 44, 122 62, 110 68 C98 62, 96 44, 110 24 Z" fill="#FEF08A" />
            <path d="M76 82 H144 L132 118 H88 Z" fill="#78350F" stroke="#FDE68A" strokeWidth="2.5" />
            <rect x="96" y="118" width="28" height="12" rx="3" fill="#F59E0B" />
          </svg>
        </div>
      );

    /* --- 25. DOKTER: Glowing ECG heartbeat line + medical cross shield --- */
    case 'dokter':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 360 120"
            className={isWelcome ? 'absolute top-1/2 inset-x-0 -translate-y-1/2 w-full h-36 opacity-55' : 'absolute right-12 top-1/2 -translate-y-1/2 h-20 w-auto opacity-65'}
            fill="none">
            <polyline points="0,68 96,68 118,68 134,32 152,100 172,18 192,88 208,68 360,68" stroke="#67E8F9" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="272" y="28" width="14" height="44" rx="2" fill="#FFFFFF" opacity="0.55" />
            <rect x="257" y="43" width="44" height="14" rx="2" fill="#FFFFFF" opacity="0.55" />
          </svg>
        </div>
      );

    /* --- 26. BIDAN: Gentle cradling crescent + blooming sprout --- */
    case 'bidan':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 220 140"
            className={isWelcome ? 'absolute bottom-8 right-12 h-48 sm:h-60 w-auto opacity-80' : 'absolute right-20 bottom-0 h-24 w-auto opacity-80'}
            fill="none">
            <path d="M40 84 C60 126, 160 126, 180 84 C150 104, 70 104, 40 84 Z" fill="#FBCFE8" opacity="0.7" />
            <line x1="110" y1="96" x2="110" y2="54" stroke="#99F6E4" strokeWidth="4" strokeLinecap="round" />
            <ellipse cx="94" cy="56" rx="18" ry="10" transform="rotate(-24 94 56)" fill="#5EEAD4" />
            <ellipse cx="126" cy="56" rx="18" ry="10" transform="rotate(24 126 56)" fill="#99F6E4" />
          </svg>
        </div>
      );

    /* --- 27. PMI: Humanitarian red cross + pulsing life wave --- */
    case 'pmi':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 220 160"
            className={isWelcome ? 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-56 sm:h-72 w-auto opacity-30' : 'absolute right-20 top-1/2 -translate-y-1/2 h-24 w-auto opacity-55'}
            fill="none">
            <circle cx="110" cy="80" r="62" stroke="#FCA5A5" strokeWidth="3" strokeDasharray="8 6" />
            <rect x="94" y="38" width="32" height="84" rx="4" fill="#FFFFFF" />
            <rect x="68" y="64" width="84" height="32" rx="4" fill="#FFFFFF" />
          </svg>
        </div>
      );

    /* --- 28. GIZI: Fresh vitality leaf + citrus wheel --- */
    case 'gizi':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 220 140"
            className={isWelcome ? 'absolute bottom-8 left-12 h-44 sm:h-56 w-auto opacity-80' : 'absolute right-20 bottom-0 h-24 w-auto opacity-75'}
            fill="none">
            <circle cx="110" cy="76" r="40" fill="#BEF264" opacity="0.3" stroke="#FEF08A" strokeWidth="4" />
            <path d="M110 76 L110 38 M110 76 L142 56 M110 76 L142 96 M110 76 L78 96 M110 76 L78 56" stroke="#FEF08A" strokeWidth="2.5" />
            <ellipse cx="158" cy="40" rx="22" ry="11" transform="rotate(-30 158 40)" fill="#4ADE80" />
          </svg>
        </div>
      );

    /* --- 29. TANI: Golden waving rice stalks + terraced hills --- */
    case 'tani':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 320 140"
            className={isWelcome ? 'absolute bottom-0 inset-x-0 mx-auto w-[460px] sm:w-[740px] opacity-80' : 'absolute right-12 bottom-0 h-24 w-auto opacity-80'}
            fill="none">
            <path d="M0 100 Q80 68 160 98 T320 88 V140 H0 Z" fill="#65A30D" opacity="0.55" />
            {[64, 96, 132, 168, 204, 240].map((x, i) => (
              <path key={x} d={`M${x} 138 Q${x - 10} 86 ${x + (i % 2 === 0 ? 18 : -16)} 46`} stroke="#FDE047" strokeWidth="4" strokeLinecap="round" fill="none" />
            ))}
          </svg>
        </div>
      );

    /* --- 30. BURUH: Precision interlocking gears --- */
    case 'buruh':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 240 150"
            className={isWelcome ? 'absolute right-8 bottom-8 h-48 sm:h-64 w-auto opacity-55' : 'absolute right-20 top-1/2 -translate-y-1/2 h-24 w-auto opacity-60'}
            fill="none">
            <circle cx="96" cy="84" r="38" stroke="#FBBF24" strokeWidth="14" strokeDasharray="16 12" />
            <circle cx="96" cy="84" r="14" fill="#FBBF24" />
            <circle cx="164" cy="54" r="24" stroke="#94A3B8" strokeWidth="10" strokeDasharray="12 10" />
            <circle cx="164" cy="54" r="8" fill="#94A3B8" />
          </svg>
        </div>
      );

    /* --- 31. PEKERJA: Architectural progress bars + crane silhouette --- */
    case 'pekerja':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 260 140"
            className={isWelcome ? 'absolute bottom-0 left-10 sm:left-20 h-44 sm:h-60 w-auto opacity-75' : 'absolute right-20 bottom-0 h-24 w-auto opacity-70'}
            fill="none">
            <rect x="34" y="88" width="28" height="52" fill="#3B82F6" opacity="0.65" />
            <rect x="74" y="64" width="28" height="76" fill="#60A5FA" opacity="0.7" />
            <rect x="114" y="42" width="28" height="98" fill="#93C5FD" opacity="0.75" />
            <rect x="154" y="20" width="28" height="120" fill="#FCD34D" opacity="0.82" />
          </svg>
        </div>
      );

    /* --- 32. PASAR MODAL: Ascending candlestick stock chart --- */
    case 'pasarmodal':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 320 140"
            className={isWelcome ? 'absolute bottom-6 right-8 w-[340px] sm:w-[500px] opacity-65' : 'absolute right-14 bottom-0 h-24 w-auto opacity-70'}
            fill="none">
            <polyline points="20,118 74,94 128,104 184,56 238,68 296,22" stroke="#34D399" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            {[[74, 82, 26], [128, 86, 34], [184, 42, 32], [238, 52, 28], [296, 10, 30]].map(([x, y, h]) => (
              <rect key={x} x={x - 7} y={y} width="14" height={h} rx="2" fill="#FDE047" opacity="0.75" />
            ))}
          </svg>
        </div>
      );

    /* --- 33. KELUARGA: Cozy gabled home + warm glowing window --- */
    case 'keluarga':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 240 150"
            className={isWelcome ? 'absolute bottom-0 right-10 sm:right-20 h-44 sm:h-60 w-auto opacity-80' : 'absolute right-20 bottom-0 h-24 w-auto opacity-75'}
            fill="none">
            <polygon points="50,76 120,26 190,76" fill="#FDBA74" opacity="0.85" />
            <rect x="66" y="76" width="108" height="74" fill="#9A3412" />
            <rect x="104" y="102" width="32" height="48" rx="4" fill="#FDE68A" opacity="0.9" />
          </svg>
        </div>
      );

    /* --- 34. LANSIA: Golden autumn leaves + peaceful hills --- */
    case 'lansia':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 260 140"
            className={isWelcome ? 'absolute bottom-0 inset-x-0 mx-auto w-[420px] sm:w-[680px] opacity-65' : 'absolute right-16 bottom-0 h-24 w-auto opacity-70'}
            fill="none">
            <circle cx="130" cy="112" r="50" fill="#FDE68A" opacity="0.45" />
            <path d="M0 120 Q70 86 140 114 T260 100 V140 H0 Z" fill="#44403C" opacity="0.7" />
          </svg>
        </div>
      );

    /* --- 12 DISTINCT MONTHLY SCENES --- */
    case 'jan_newstart':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 320 140" className={isWelcome ? 'absolute bottom-0 inset-x-0 mx-auto w-[460px] sm:w-[740px] opacity-65' : 'absolute right-14 bottom-0 h-24 w-auto opacity-60'} fill="none">
            <circle cx="160" cy="120" r="64" stroke="#7DD3FC" strokeWidth="2.5" strokeDasharray="6 6" />
            <polygon points="160,18 176,84 160,68 144,84" fill="#FDE68A" />
          </svg>
        </div>
      );
    case 'feb_connect':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 320 140" className={isWelcome ? 'absolute inset-0 w-full h-full opacity-45' : 'absolute right-12 top-1/2 -translate-y-1/2 h-24 w-auto opacity-60'} fill="none">
            <line x1="60" y1="80" x2="140" y2="40" stroke="#C7D2FE" strokeWidth="2.5" />
            <line x1="140" y1="40" x2="220" y2="90" stroke="#F9A8D4" strokeWidth="2.5" />
            <line x1="220" y1="90" x2="280" y2="46" stroke="#C7D2FE" strokeWidth="2.5" />
            {[[60, 80], [140, 40], [220, 90], [280, 46]].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r={8} fill={i % 2 === 0 ? '#F9A8D4' : '#C7D2FE'} />
            ))}
          </svg>
        </div>
      );
    case 'mar_nusantara':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 360 120" className={isWelcome ? 'absolute bottom-0 inset-x-0 mx-auto w-[480px] sm:w-[780px] opacity-65' : 'absolute right-10 bottom-0 h-22 w-auto opacity-65'} fill="none">
            <path d="M24 88 Q70 58 118 82 Q178 46 238 80 Q296 58 340 88 V120 H24 Z" fill="#2DD4BF" opacity="0.45" />
            <path d="M50 62 Q150 18 270 58" stroke="#FDE68A" strokeWidth="2.2" strokeDasharray="6 6" />
          </svg>
        </div>
      );
    case 'apr_pelosok':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 300 130" className={isWelcome ? 'absolute bottom-0 right-10 h-44 sm:h-60 w-auto opacity-70' : 'absolute right-14 bottom-0 h-24 w-auto opacity-70'} fill="none">
            <path d="M20 130 L100 38 L170 130 Z" fill="#15803D" opacity="0.65" />
            <path d="M120 130 L210 24 L290 130 Z" fill="#22C55E" opacity="0.55" />
            <path d="M80 130 Q140 88 210 120" stroke="#FEF08A" strokeWidth="3.5" fill="none" />
          </svg>
        </div>
      );
    case 'may_express':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 360 140" className={isWelcome ? 'absolute inset-0 w-full h-full opacity-50' : 'absolute right-8 top-0 h-24 w-auto opacity-65'} fill="none">
            <line x1="0" y1="120" x2="220" y2="10" stroke="#FDE047" strokeWidth="5" opacity="0.7" />
            <line x1="60" y1="140" x2="290" y2="24" stroke="#7DD3FC" strokeWidth="3.5" opacity="0.6" />
            <polyline points="240,22 276,40 240,58" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      );
    case 'jun_midyear':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 320 140" className={isWelcome ? 'absolute inset-0 w-full h-full opacity-28' : 'absolute right-12 top-1/2 -translate-y-1/2 h-24 w-auto opacity-45'} fill="none">
            <path d="M40 100 A120 120 0 0 1 280 100" stroke="#93C5FD" strokeWidth="3" strokeDasharray="8 6" />
            <line x1="160" y1="20" x2="160" y2="120" stroke="#FDE68A" strokeWidth="2" />
          </svg>
        </div>
      );
    case 'jul_maritime':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 360 120" className={isWelcome ? 'absolute bottom-0 inset-x-0 w-full h-36 opacity-70' : 'absolute right-0 bottom-0 h-20 w-auto opacity-70'} fill="none">
            <path d="M0 64 Q45 36 90 64 T180 64 T270 64 T360 64 V120 H0 Z" fill="#38BDF8" opacity="0.45" />
            <path d="M0 84 Q45 58 90 84 T180 84 T270 84 T360 84 V120 H0 Z" fill="#BAE6FD" opacity="0.45" />
          </svg>
        </div>
      );
    case 'aug_archipelago':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 320 120" className={isWelcome ? 'absolute top-0 inset-x-0 w-full h-36 opacity-65' : 'absolute right-12 top-0 h-22 w-auto opacity-70'} fill="none">
            <path d="M0 16 L320 74 V96 L0 38 Z" fill="#FFFFFF" opacity="0.35" />
            <path d="M0 0 L320 58 V74 L0 16 Z" fill="#DC2626" opacity="0.65" />
          </svg>
        </div>
      );
    case 'sep_harvest':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 260 130" className={isWelcome ? 'absolute bottom-0 right-10 h-44 sm:h-56 w-auto opacity-75' : 'absolute right-16 bottom-0 h-22 w-auto opacity-75'} fill="none">
            <ellipse cx="92" cy="70" rx="22" ry="12" transform="rotate(-35 92 70)" fill="#FDBA74" />
            <ellipse cx="152" cy="52" rx="18" ry="10" transform="rotate(28 152 52)" fill="#FCD34D" />
            <ellipse cx="192" cy="86" rx="20" ry="11" transform="rotate(-18 192 86)" fill="#F97316" />
          </svg>
        </div>
      );
    case 'oct_global':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 260 180" className={isWelcome ? 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] sm:w-[540px] opacity-32' : 'absolute right-20 top-1/2 -translate-y-1/2 h-24 w-auto opacity-55'} fill="none">
            <circle cx="130" cy="90" r="64" stroke="#38BDF8" strokeWidth="2.5" />
            <ellipse cx="130" cy="90" rx="28" ry="64" stroke="#C4B5FD" strokeWidth="2" />
            <line x1="66" y1="90" x2="194" y2="90" stroke="#38BDF8" strokeWidth="2" />
          </svg>
        </div>
      );
    case 'nov_mountain':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 360 140" className={isWelcome ? 'absolute bottom-0 inset-x-0 mx-auto w-[480px] sm:w-[780px] opacity-75' : 'absolute right-10 bottom-0 h-24 w-auto opacity-70'} fill="none">
            <polygon points="20,140 120,30 220,140" fill="#1E293B" />
            <polygon points="150,140 250,18 350,140" fill="#334155" />
            <polygon points="250,18 228,46 250,38 272,46" fill="#5EEAD4" opacity="0.65" />
          </svg>
        </div>
      );
    case 'dec_yearend':
      return (
        <div className={wrap} aria-hidden="true">
          <svg style={{ overflow: "visible" }}viewBox="0 0 280 150" className={isWelcome ? 'absolute top-6 right-10 h-44 sm:h-60 w-auto opacity-65' : 'absolute right-14 top-0 h-24 w-auto opacity-65'} fill="none">
            <polygon points="140,14 166,64 140,114 114,64" fill="#93C5FD" opacity="0.45" stroke="#FDE047" strokeWidth="2" />
            <polygon points="74,40 90,70 74,100 58,70" fill="#FDE047" opacity="0.4" />
            <polygon points="210,48 224,74 210,100 196,74" fill="#C4B5FD" opacity="0.45" />
          </svg>
        </div>
      );
    default:
      return null;
  }
}
