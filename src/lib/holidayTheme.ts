import {
  CALENDAR_HOLIDAY_SPECS,
  buildHolidayThemeFromSpec,
  getYearlyVariantIndex,
} from './holidayCatalog';

export type HolidayMotif =
  | 'newyear'
  | 'natal'
  | 'lebaran'
  | 'ramadhan'
  | 'hutri'
  | 'imlek'
  | 'nyepi'
  | 'waisak'
  | 'iduladha'
  | 'pahlawan'
  | 'sumpahpemuda'
  | 'hariibu'
  | 'paskah'
  | 'islami'
  | 'jan_newstart'
  | 'feb_connect'
  | 'mar_nusantara'
  | 'apr_pelosok'
  | 'may_express'
  | 'jun_midyear'
  | 'jul_maritime'
  | 'aug_archipelago'
  | 'sep_harvest'
  | 'oct_global'
  | 'nov_mountain'
  | 'dec_yearend'
  | 'tritura'
  | 'darmasamudra'
  | 'gizi'
  | 'pers'
  | 'valentine'
  | 'pekerja'
  | 'kartini'
  | 'buruh'
  | 'buku'
  | 'kebangkitan'
  | 'lansia'
  | 'pancasila'
  | 'pasarmodal'
  | 'bidan'
  | 'keluarga'
  | 'kejaksaan'
  | 'veteran'
  | 'pramuka'
  | 'pmi'
  | 'tani'
  | 'kesaktian'
  | 'batik'
  | 'tni'
  | 'dokter'
  | 'guru'
  | 'maulid'
  | 'isramikraj'
  | 'jumatagung'
  | 'kenaikan'
  | 'hut_tiki';

export type HolidayRouteKey =
  | 'dashboard'
  | 'daily'
  | 'utang'
  | 'brankas'
  | 'corporate'
  | 'cod'
  | 'sub_agen'
  | 'khusus'
  | 'monthly'
  | 'annual'
  | 'settings'
  | 'guide'
  | 'trash';

export interface CourierRiddle {
  question: string;
  answer: string;
  hint?: string;
}

export function getRouteMotionClass(route: HolidayRouteKey): string {
  if (route === 'settings' || route === 'guide' || route === 'trash' || route === 'brankas') {
    return 'tiki-enter-dashboard';
  }
  return `tiki-enter-${route}`;
}

export interface HolidayRouteVariant {
  tag: string;
  title: string;
  subtitle: string;
  bgClass: string;
  borderClass: string;
}

export interface HolidayPalette {
  primary: string;
  secondary: string;
  tertiary: string;
  light: string;
  accent: string;
}

export interface HolidayTheme {
  id: string;
  motif: HolidayMotif;
  yearLabel: string;
  title: string;
  subtitle: string;
  badgeText: string;
  sidebarChip: string;
  bannerBgClass: string;
  bannerBorderClass: string;
  titleClass: string;
  subtitleClass: string;
  badgeClass: string;
  accentGradientStyle: string;
  // Sidebar theming
  sidebarBgClass: string;
  sidebarActiveClass: string;
  sidebarActiveIconClass: string;
  sidebarFooterClass: string;
  sidebarSubtextClass: string;
  // Login theming
  loginHeroOverlayClass: string;
  loginCardBorderClass: string;
  loginTabActiveClass: string;
  palette: HolidayPalette;
  isHoliday?: boolean;
  variantIndex?: number;
  editionTag?: string;
  fontStyle?: string;
  riddle?: CourierRiddle;
  routeCopy: Partial<Record<HolidayRouteKey, { tag: string; title: string; subtitle: string; bgClass: string; borderClass: string }>> &
    Record<'dashboard' | 'daily' | 'utang' | 'corporate' | 'cod' | 'sub_agen' | 'khusus' | 'monthly' | 'annual', { tag: string; title: string; subtitle: string; bgClass: string; borderClass: string }>;
}

function addDaysYMD(
  base: [number, number, number],
  deltaDays: number
): [number, number, number] {
  const dt = new Date(Date.UTC(base[0], base[1] - 1, base[2] + deltaDays));
  return [dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()];
}

const HUT_TIKI_YEARLY_THEMES: Record<number, string> = {
  2024: 'Menyala Sobatku!',
  2025: 'Ngirim Tanpa Skip, Berbagi Tanpa Skip',
  2026: 'TERU56ASSS',
};

function toDayIndex(year: number, month: number, day: number): number {
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

function diffDays(targetYMD: [number, number, number], nowYMD: [number, number, number]): number {
  return (
    toDayIndex(nowYMD[0], nowYMD[1], nowYMD[2]) -
    toDayIndex(targetYMD[0], targetYMD[1], targetYMD[2])
  );
}

function isWithin(
  target: [number, number, number] | undefined,
  now: [number, number, number],
  daysBefore: number,
  daysAfter: number
): boolean {
  if (!target) return false;
  const d = diffDays(target, now);
  return d >= -daysBefore && d <= daysAfter;
}

const IMLEK_DATES: Record<number, [number, number, number]> = {
  2025: [2025, 1, 29],
  2026: [2026, 2, 17],
  2027: [2027, 2, 6],
  2028: [2028, 1, 26],
  2029: [2029, 2, 13],
  2030: [2030, 2, 3],
};

const NYEPI_DATES: Record<number, [number, number, number]> = {
  2025: [2025, 3, 29],
  2026: [2026, 3, 19],
  2027: [2027, 3, 9],
  2028: [2028, 3, 26],
  2029: [2029, 3, 15],
  2030: [2030, 3, 5],
};

const WAISAK_DATES: Record<number, [number, number, number]> = {
  2025: [2025, 5, 12],
  2026: [2026, 5, 31],
  2027: [2027, 5, 20],
  2028: [2028, 5, 9],
  2029: [2029, 5, 27],
  2030: [2030, 5, 17],
};

const PASKAH_DATES: Record<number, [number, number, number]> = {
  2025: [2025, 4, 20],
  2026: [2026, 4, 5],
  2027: [2027, 3, 28],
  2028: [2028, 4, 16],
  2029: [2029, 4, 1],
  2030: [2030, 4, 21],
};

const IDUL_FITRI_DATES: Record<number, [number, number, number]> = {
  2025: [2025, 3, 31],
  2026: [2026, 3, 21],
  2027: [2027, 3, 10],
  2028: [2028, 2, 27],
  2029: [2029, 2, 15],
  2030: [2030, 2, 5],
};

const IDUL_ADHA_DATES: Record<number, [number, number, number]> = {
  2025: [2025, 6, 6],
  2026: [2026, 5, 27],
  2027: [2027, 5, 17],
  2028: [2028, 5, 5],
  2029: [2029, 4, 24],
  2030: [2030, 4, 14],
};

function getHijriParts(date: Date): { month: number; day: number } | null {
  try {
    const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      month: 'numeric',
      day: 'numeric',
    });
    const parts = fmt.formatToParts(date);
    const month = Number(parts.find((p) => p.type === 'month')?.value || 0);
    const day = Number(parts.find((p) => p.type === 'day')?.value || 0);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 30) {
      return { month, day };
    }
  } catch {
    // ignore unsupported locale
  }
  return null;
}

function buildGenericRouteCopy(
  eventName: string,
  shortBadge: string,
  gradients: [string, string, string, string, string, string, string],
  borderClass: string,
  subLine: string
): HolidayTheme['routeCopy'] {
  return {
    dashboard: {
      tag: `${shortBadge} · Ikhtisar`,
      title: eventName,
      subtitle: subLine,
      bgClass: gradients[0],
      borderClass,
    },
    daily: {
      tag: `${shortBadge} · Harian`,
      title: `Catatan Harian — ${eventName}`,
      subtitle: 'Tetap rapi, akurat, dan penuh semangat melayani di setiap transaksi hari ini.',
      bgClass: gradients[1],
      borderClass,
    },
    utang: {
      tag: `${shortBadge} · Utang`,
      title: `Kendali Utang & Cicilan — ${eventName}`,
      subtitle: 'Pantau pinjaman dan pelunasan secara transparan agar arus kas tetap sehat.',
      bgClass: gradients[4],
      borderClass,
    },
    corporate: {
      tag: `${shortBadge} · Corporate`,
      title: `Kemitraan Corporate — ${eventName}`,
      subtitle: 'Menjaga kepercayaan & layanan terbaik untuk seluruh mitra perusahaan.',
      bgClass: gradients[2],
      borderClass,
    },
    cod: {
      tag: `${shortBadge} · COD`,
      title: `Pengiriman COD — ${eventName}`,
      subtitle: 'Pantau piutang bayar di tujuan dan pelunasan saat paket tiba dengan rapi.',
      bgClass: gradients[2],
      borderClass,
    },
    sub_agen: {
      tag: `${shortBadge} · Jaringan`,
      title: `Jaringan Sub Agen — ${eventName}`,
      subtitle: 'Semangat kebersamaan menjangkau seluruh cabang dan kota hingga pelosok negeri.',
      bgClass: gradients[3],
      borderClass,
    },
    khusus: {
      tag: `${shortBadge} · Khusus`,
      title: `Pos Keuangan Khusus — ${eventName}`,
      subtitle: 'Transparansi dan amanah menjadi fondasi pengelolaan cabang utama.',
      bgClass: gradients[4],
      borderClass,
    },
    monthly: {
      tag: `${shortBadge} · Bulanan`,
      title: `Refleksi Bulanan — ${eventName}`,
      subtitle: 'Merangkai pencapaian setiap hari menuju performa bulanan yang gemilang.',
      bgClass: gradients[5],
      borderClass,
    },
    annual: {
      tag: `${shortBadge} · Tahunan`,
      title: `Pencapaian Tahunan — ${eventName}`,
      subtitle: 'Bersama melangkah lebih jauh untuk kesuksesan PT. TIKI IRHANA BERKAH.',
      bgClass: gradients[6],
      borderClass,
    },
    settings: {
      tag: `${shortBadge} · Pengaturan`,
      title: `Pengaturan Akun & Preferensi — ${eventName}`,
      subtitle: 'Kelola profil, keamanan akun, verifikasi Gmail, dan preferensi kerja dengan mudah.',
      bgClass: gradients[0],
      borderClass,
    },
    guide: {
      tag: `${shortBadge} · Panduan`,
      title: `Panduan Penggunaan — ${eventName}`,
      subtitle: 'Pelajari seluruh fitur aplikasi secara terstruktur dari fitur dasar hingga lanjutan.',
      bgClass: gradients[1],
      borderClass,
    },
  };
}

const MONTH_THEMES_CONFIG: Array<{
  motif: HolidayMotif;
  monthName: string;
  title: string;
  subtitle: string;
  badgeText: string;
  sidebarChip: string;
  sidebarBgClass: string;
  sidebarActiveClass: string;
  sidebarActiveIconClass: string;
  sidebarFooterClass: string;
  sidebarSubtextClass: string;
  accentGradientStyle: string;
  titleClass: string;
  subtitleClass: string;
  badgeClass: string;
  loginHeroOverlayClass: string;
  loginCardBorderClass: string;
  loginTabActiveClass: string;
  borderClass: string;
  palette: HolidayPalette;
  gradients: [string, string, string, string, string, string, string, string];
  riddle?: CourierRiddle;
}> = [
  // 0: Januari
  {
    motif: 'jan_newstart',
    monthName: 'Januari',
    title: 'Langkah Awal Nusantara',
    subtitle: 'Mengawali tahun dengan rute pengiriman segar dari kota besar hingga pelosok daerah.',
    badgeText: 'Edisi Januari',
    sidebarChip: 'Januari · Awal Baru',
    sidebarBgClass: 'bg-gradient-to-b from-[#0C234B] via-[#103066] to-[#0A1935]',
    sidebarActiveClass: 'bg-gradient-to-r from-sky-300 to-cyan-200 text-[#0B1E3D] font-bold shadow-sm',
    sidebarActiveIconClass: 'text-[#0B1E3D]',
    sidebarFooterClass: 'bg-[#08152C]/80 border-sky-300/20',
    sidebarSubtextClass: 'text-sky-100/80',
    accentGradientStyle: 'linear-gradient(90deg, #0040C0 0%, #38BDF8 55%, #DC2626 100%)',
    titleClass: 'text-sky-200',
    subtitleClass: 'text-slate-100/90',
    badgeClass: 'bg-sky-300/20 text-sky-100 border border-sky-200/35',
    loginHeroOverlayClass: 'bg-gradient-to-t from-[#08152C]/95 via-[#0C234B]/76 to-[#103066]/45',
    loginCardBorderClass: 'ring-1 ring-sky-200/70',
    loginTabActiveClass: 'bg-[#0369A1] text-white',
    borderClass: 'border-sky-300/35',
    palette: { primary: '#38BDF8', secondary: '#FBBF24', tertiary: '#93C5FD', light: '#F0F9FF', accent: '#0EA5E9' },
    gradients: [
      'bg-gradient-to-r from-[#0C234B] via-[#164E63] to-[#0E7490]',
      'bg-gradient-to-r from-[#0F2A56] via-[#0040C0] to-[#0369A1]',
      'bg-gradient-to-r from-[#0F172A] via-[#1E3A5F] to-[#0F4C81]',
      'bg-gradient-to-r from-[#1E293B] via-[#1D4ED8] to-[#0F2A56]',
      'bg-gradient-to-r from-[#082F49] via-[#0C4A6E] to-[#1E3A8A]',
      'bg-gradient-to-r from-[#0F172A] via-[#164E63] to-[#1E293B]',
      'bg-gradient-to-r from-[#1E3A8A] via-[#0284C7] to-[#0F2A56]',
      'bg-gradient-to-r from-[#0A1935] via-[#1E3A8A] to-[#0E7490]',
    ],
    riddle: {
      question: 'Benda apa yang setiap hari pergi keliling Indonesia dari Sabang sampai Merauke, tapi tidak pernah lelah?',
      answer: 'Paket berlabel resi! Selama rutenya terhubung di jaringan TIKI, ia siap meluncur ke mana saja.',
      hint: 'Selalu menempel di atas dus cokelat.',
    },
  },
  // 1: Februari
  {
    motif: 'feb_connect',
    monthName: 'Februari',
    title: 'Jembatan Kiriman & Kepercayaan',
    subtitle: 'Menyambungkan cerita hangat antar keluarga, sahabat, dan mitra di seluruh penjuru negeri.',
    badgeText: 'Edisi Februari',
    sidebarChip: 'Februari · Terhubung',
    sidebarBgClass: 'bg-gradient-to-b from-[#1E1B4B] via-[#312E81] to-[#1B173D]',
    sidebarActiveClass: 'bg-gradient-to-r from-rose-200 to-amber-200 text-[#1E1B4B] font-bold shadow-sm',
    sidebarActiveIconClass: 'text-[#1E1B4B]',
    sidebarFooterClass: 'bg-[#141230]/80 border-rose-200/20',
    sidebarSubtextClass: 'text-indigo-100/80',
    accentGradientStyle: 'linear-gradient(90deg, #4F46E5 0%, #FB7185 55%, #FBBF24 100%)',
    titleClass: 'text-rose-200',
    subtitleClass: 'text-indigo-50/90',
    badgeClass: 'bg-rose-300/20 text-rose-100 border border-rose-200/35',
    loginHeroOverlayClass: 'bg-gradient-to-t from-[#141230]/95 via-[#1E1B4B]/76 to-[#4C1D95]/40',
    loginCardBorderClass: 'ring-1 ring-rose-200/65',
    loginTabActiveClass: 'bg-[#4338CA] text-white',
    borderClass: 'border-rose-200/30',
    palette: { primary: '#FDA4AF', secondary: '#A5B4FC', tertiary: '#FDE68A', light: '#FFF1F2', accent: '#6366F1' },
    gradients: [
      'bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#831843]',
      'bg-gradient-to-r from-[#2E1065] via-[#4338CA] to-[#312E81]',
      'bg-gradient-to-r from-[#312E81] via-[#4F46E5] to-[#701A75]',
      'bg-gradient-to-r from-[#1E293B] via-[#4338CA] to-[#881337]',
      'bg-gradient-to-r from-[#1E1B4B] via-[#4C1D95] to-[#1E293B]',
      'bg-gradient-to-r from-[#1F2937] via-[#312E81] to-[#4C1D95]',
      'bg-gradient-to-r from-[#312E81] via-[#6D28D9] to-[#831843]',
      'bg-gradient-to-r from-[#141230] via-[#3730A3] to-[#6B21A8]',
    ],
  },
  // 2: Maret
  {
    motif: 'mar_nusantara',
    monthName: 'Maret',
    title: 'Ekspedisi Langit Cerah',
    subtitle: 'Kiriman darat, laut, dan udara siap menjangkau kota besar maupun pulau terpencil.',
    badgeText: 'Edisi Maret',
    sidebarChip: 'Maret · Nusantara',
    sidebarBgClass: 'bg-gradient-to-b from-[#0F3D3E] via-[#115E59] to-[#082B2D]',
    sidebarActiveClass: 'bg-gradient-to-r from-amber-200 to-teal-100 text-[#082B2D] font-bold shadow-sm',
    sidebarActiveIconClass: 'text-[#082B2D]',
    sidebarFooterClass: 'bg-[#062122]/80 border-teal-300/20',
    sidebarSubtextClass: 'text-teal-100/80',
    accentGradientStyle: 'linear-gradient(90deg, #0D9488 0%, #38BDF8 55%, #FBBF24 100%)',
    titleClass: 'text-teal-200',
    subtitleClass: 'text-teal-50/90',
    badgeClass: 'bg-teal-300/20 text-teal-100 border border-teal-200/35',
    loginHeroOverlayClass: 'bg-gradient-to-t from-[#062122]/95 via-[#0F3D3E]/76 to-[#0E7490]/40',
    loginCardBorderClass: 'ring-1 ring-teal-200/70',
    loginTabActiveClass: 'bg-[#0F766E] text-white',
    borderClass: 'border-teal-300/35',
    palette: { primary: '#5EEAD4', secondary: '#FCD34D', tertiary: '#7DD3FC', light: '#F0FDFA', accent: '#14B8A6' },
    gradients: [
      'bg-gradient-to-r from-[#0F3D3E] via-[#0F766E] to-[#0369A1]',
      'bg-gradient-to-r from-[#083344] via-[#115E59] to-[#0E7490]',
      'bg-gradient-to-r from-[#134E4A] via-[#0D9488] to-[#155E75]',
      'bg-gradient-to-r from-[#0F172A] via-[#115E59] to-[#0C4A6E]',
      'bg-gradient-to-r from-[#062122] via-[#134E4A] to-[#0E7490]',
      'bg-gradient-to-r from-[#1E293B] via-[#0F766E] to-[#083344]',
      'bg-gradient-to-r from-[#0F766E] via-[#0284C7] to-[#134E4A]',
      'bg-gradient-to-r from-[#082B2D] via-[#0D9488] to-[#0369A1]',
    ],
    riddle: {
      question: 'Aku punya sayap tapi bukan burung, mengantar paket antar pulau dan negara dalam hitungan jam. Siapakah aku?',
      answer: 'Pesawat kargo! Andalan kiriman udara cepat ke seluruh Indonesia hingga luar negeri.',
    },
  },
  // 3: April
  {
    motif: 'apr_pelosok',
    monthName: 'April',
    title: 'Menjangkau Hingga Pelosok',
    subtitle: 'Tak ada jarak yang terlalu jauh saat semangat pelayanan selalu menyertai setiap kiriman.',
    badgeText: 'Edisi April',
    sidebarChip: 'April · Pelosok',
    sidebarBgClass: 'bg-gradient-to-b from-[#1A332A] via-[#1E4638] to-[#10231C]',
    sidebarActiveClass: 'bg-gradient-to-r from-lime-200 to-emerald-100 text-[#10231C] font-bold shadow-sm',
    sidebarActiveIconClass: 'text-[#10231C]',
    sidebarFooterClass: 'bg-[#0C1A15]/80 border-emerald-300/20',
    sidebarSubtextClass: 'text-emerald-100/80',
    accentGradientStyle: 'linear-gradient(90deg, #059669 0%, #84CC16 55%, #FBBF24 100%)',
    titleClass: 'text-lime-200',
    subtitleClass: 'text-emerald-50/90',
    badgeClass: 'bg-lime-300/20 text-lime-100 border border-lime-200/35',
    loginHeroOverlayClass: 'bg-gradient-to-t from-[#0C1A15]/95 via-[#1A332A]/76 to-[#065F46]/42',
    loginCardBorderClass: 'ring-1 ring-emerald-200/70',
    loginTabActiveClass: 'bg-[#047857] text-white',
    borderClass: 'border-emerald-300/30',
    palette: { primary: '#BEF264', secondary: '#6EE7B7', tertiary: '#FDE68A', light: '#F7FEE7', accent: '#10B981' },
    gradients: [
      'bg-gradient-to-r from-[#14532D] via-[#047857] to-[#115E59]',
      'bg-gradient-to-r from-[#1A332A] via-[#15803D] to-[#065F46]',
      'bg-gradient-to-r from-[#064E3B] via-[#0F766E] to-[#14532D]',
      'bg-gradient-to-r from-[#1E293B] via-[#047857] to-[#365314]',
      'bg-gradient-to-r from-[#0C1A15] via-[#166534] to-[#134E4A]',
      'bg-gradient-to-r from-[#1F2937] via-[#065F46] to-[#14532D]',
      'bg-gradient-to-r from-[#14532D] via-[#0D9488] to-[#064E3B]',
      'bg-gradient-to-r from-[#10231C] via-[#15803D] to-[#0F766E]',
    ],
  },
  // 4: Mei
  {
    motif: 'may_express',
    monthName: 'Mei',
    title: 'Gerak Cepat Satu Negeri',
    subtitle: 'Menjaga ketepatan waktu dan kerapian buku harian di tengah sibuknya arus kiriman.',
    badgeText: 'Edisi Mei',
    sidebarChip: 'Mei · Ekspres',
    sidebarBgClass: 'bg-gradient-to-b from-[#0A2540] via-[#133A63] to-[#07192C]',
    sidebarActiveClass: 'bg-gradient-to-r from-amber-300 to-yellow-200 text-[#0A2540] font-bold shadow-sm',
    sidebarActiveIconClass: 'text-[#0A2540]',
    sidebarFooterClass: 'bg-[#061423]/80 border-amber-300/20',
    sidebarSubtextClass: 'text-blue-100/80',
    accentGradientStyle: 'linear-gradient(90deg, #0040C0 0%, #FBBF24 55%, #0EA5E9 100%)',
    titleClass: 'text-amber-200',
    subtitleClass: 'text-blue-50/90',
    badgeClass: 'bg-amber-300/20 text-amber-100 border border-amber-200/35',
    loginHeroOverlayClass: 'bg-gradient-to-t from-[#061423]/95 via-[#0A2540]/76 to-[#1D4ED8]/42',
    loginCardBorderClass: 'ring-1 ring-amber-200/70',
    loginTabActiveClass: 'bg-[#0040C0] text-white',
    borderClass: 'border-amber-200/35',
    palette: { primary: '#FBBF24', secondary: '#38BDF8', tertiary: '#FDE68A', light: '#FFFBEB', accent: '#0040C0' },
    gradients: [
      'bg-gradient-to-r from-[#0A2540] via-[#0040C0] to-[#0369A1]',
      'bg-gradient-to-r from-[#0F172A] via-[#1D4ED8] to-[#0C4A6E]',
      'bg-gradient-to-r from-[#172554] via-[#1E40AF] to-[#334155]',
      'bg-gradient-to-r from-[#0A2540] via-[#0369A1] to-[#1E3A8A]',
      'bg-gradient-to-r from-[#07192C] via-[#1E3A8A] to-[#0F766E]',
      'bg-gradient-to-r from-[#1E293B] via-[#0040C0] to-[#0A2540]',
      'bg-gradient-to-r from-[#002B7F] via-[#0284C7] to-[#1E3A8A]',
      'bg-gradient-to-r from-[#07192C] via-[#1D4ED8] to-[#92400E]',
    ],
    riddle: {
      question: 'Makin banyak dikirim, makin senang penerimanya; meski ringan, kadang membawa rasa rindu. Apa itu?',
      answer: 'Oleh-oleh dan kiriman dari orang tercinta di kampung halaman!',
    },
  },
  // 5: Juni
  {
    motif: 'jun_midyear',
    monthName: 'Juni',
    title: 'Menapak Tengah Tahun',
    subtitle: 'Evaluasi rapi, langkah mantap — membangun ritme finansial yang solid hingga akhir tahun.',
    badgeText: 'Edisi Juni',
    sidebarChip: 'Juni · Evaluasi',
    sidebarBgClass: 'bg-gradient-to-b from-[#172554] via-[#1E293B] to-[#0F172A]',
    sidebarActiveClass: 'bg-gradient-to-r from-sky-200 to-indigo-200 text-[#0F172A] font-bold shadow-sm',
    sidebarActiveIconClass: 'text-[#0F172A]',
    sidebarFooterClass: 'bg-[#0B1120]/80 border-sky-200/20',
    sidebarSubtextClass: 'text-slate-200/80',
    accentGradientStyle: 'linear-gradient(90deg, #3B82F6 0%, #6366F1 55%, #14B8A6 100%)',
    titleClass: 'text-sky-200',
    subtitleClass: 'text-slate-100/90',
    badgeClass: 'bg-indigo-300/20 text-indigo-100 border border-indigo-200/35',
    loginHeroOverlayClass: 'bg-gradient-to-t from-[#0B1120]/95 via-[#172554]/78 to-[#312E81]/42',
    loginCardBorderClass: 'ring-1 ring-indigo-200/70',
    loginTabActiveClass: 'bg-[#1D4ED8] text-white',
    borderClass: 'border-indigo-200/35',
    palette: { primary: '#93C5FD', secondary: '#5EEAD4', tertiary: '#C7D2FE', light: '#F8FAFC', accent: '#6366F1' },
    gradients: [
      'bg-gradient-to-r from-[#172554] via-[#1E3A8A] to-[#312E81]',
      'bg-gradient-to-r from-[#0F172A] via-[#1E40AF] to-[#0F766E]',
      'bg-gradient-to-r from-[#1E293B] via-[#3730A3] to-[#172554]',
      'bg-gradient-to-r from-[#0F172A] via-[#334155] to-[#1E3A8A]',
      'bg-gradient-to-r from-[#0C4A6E] via-[#1E293B] to-[#312E81]',
      'bg-gradient-to-r from-[#111827] via-[#1E3A8A] to-[#1E293B]',
      'bg-gradient-to-r from-[#172554] via-[#0F766E] to-[#312E81]',
      'bg-gradient-to-r from-[#0F172A] via-[#4338CA] to-[#1E293B]',
    ],
  },
  // 6: Juli
  {
    motif: 'jul_maritime',
    monthName: 'Juli',
    title: 'Armada Laut Nusantara',
    subtitle: 'Menyeberangi selat dan samudra agar paket tetap tiba aman di ribuan pulau Indonesia.',
    badgeText: 'Edisi Juli',
    sidebarChip: 'Juli · Maritim',
    sidebarBgClass: 'bg-gradient-to-b from-[#082F49] via-[#0C4A6E] to-[#041E30]',
    sidebarActiveClass: 'bg-gradient-to-r from-cyan-200 to-sky-100 text-[#082F49] font-bold shadow-sm',
    sidebarActiveIconClass: 'text-[#082F49]',
    sidebarFooterClass: 'bg-[#041826]/80 border-cyan-300/20',
    sidebarSubtextClass: 'text-cyan-100/80',
    accentGradientStyle: 'linear-gradient(90deg, #0284C7 0%, #22D3EE 55%, #FBBF24 100%)',
    titleClass: 'text-cyan-200',
    subtitleClass: 'text-sky-50/90',
    badgeClass: 'bg-cyan-300/20 text-cyan-100 border border-cyan-200/35',
    loginHeroOverlayClass: 'bg-gradient-to-t from-[#041826]/95 via-[#082F49]/76 to-[#0E7490]/45',
    loginCardBorderClass: 'ring-1 ring-cyan-200/70',
    loginTabActiveClass: 'bg-[#0284C7] text-white',
    borderClass: 'border-cyan-300/35',
    palette: { primary: '#67E8F9', secondary: '#FBBF24', tertiary: '#BAE6FD', light: '#ECFEFF', accent: '#06B6D4' },
    gradients: [
      'bg-gradient-to-r from-[#082F49] via-[#0369A1] to-[#155E75]',
      'bg-gradient-to-r from-[#0C4A6E] via-[#0284C7] to-[#0E7490]',
      'bg-gradient-to-r from-[#083344] via-[#155E75] to-[#1E3A8A]',
      'bg-gradient-to-r from-[#0F172A] via-[#0C4A6E] to-[#0284C7]',
      'bg-gradient-to-r from-[#041E30] via-[#0E7490] to-[#1E3A8A]',
      'bg-gradient-to-r from-[#082F49] via-[#164E63] to-[#0C4A6E]',
      'bg-gradient-to-r from-[#0C4A6E] via-[#0891B2] to-[#1E3A8A]',
      'bg-gradient-to-r from-[#041826] via-[#0369A1] to-[#0F766E]',
    ],
    riddle: {
      question: 'Berapakah kurang lebih jumlah pulau yang membentuk Indonesia dan menjadi tantangan seru bagi para kurir?',
      answer: 'Lebih dari 17.000 pulau! Dari pulau besar hingga pelosok pesisir, jaringan pengiriman selalu berupaya menjangkau.',
    },
  },
  // 7: Agustus
  {
    motif: 'aug_archipelago',
    monthName: 'Agustus',
    title: 'Rute Semangat Merah Putih',
    subtitle: 'Bangga menjadi bagian dari penghubung ekonomi antar kota dan daerah di seluruh Indonesia.',
    badgeText: 'Edisi Agustus',
    sidebarChip: 'Agustus · Merdeka',
    sidebarBgClass: 'bg-gradient-to-b from-[#7F1D1D] via-[#450A0A] to-[#1E293B]',
    sidebarActiveClass: 'bg-white text-[#991B1B] font-bold shadow-sm',
    sidebarActiveIconClass: 'text-[#DC2626]',
    sidebarFooterClass: 'bg-[#171219]/80 border-red-300/20',
    sidebarSubtextClass: 'text-red-100/80',
    accentGradientStyle: 'linear-gradient(90deg, #DC2626 0%, #FFFFFF 50%, #DC2626 100%)',
    titleClass: 'text-red-100',
    subtitleClass: 'text-white/90',
    badgeClass: 'bg-white/20 text-white border border-white/40',
    loginHeroOverlayClass: 'bg-gradient-to-t from-[#1E1014]/95 via-[#7F1D1D]/74 to-[#991B1B]/42',
    loginCardBorderClass: 'ring-1 ring-red-200/70',
    loginTabActiveClass: 'bg-[#B91C1C] text-white',
    borderClass: 'border-red-200/35',
    palette: { primary: '#FCA5A5', secondary: '#FFFFFF', tertiary: '#FDE68A', light: '#FFFFFF', accent: '#DC2626' },
    gradients: [
      'bg-gradient-to-r from-[#7F1D1D] via-[#B91C1C] to-[#1E293B]',
      'bg-gradient-to-r from-[#991B1B] via-[#DC2626] to-[#450A0A]',
      'bg-gradient-to-r from-[#1E293B] via-[#991B1B] to-[#7F1D1D]',
      'bg-gradient-to-r from-[#7F1D1D] via-[#991B1B] to-[#334155]',
      'bg-gradient-to-r from-[#450A0A] via-[#7F1D1D] to-[#1E293B]',
      'bg-gradient-to-r from-[#1E293B] via-[#7F1D1D] to-[#991B1B]',
      'bg-gradient-to-r from-[#991B1B] via-[#B91C1C] to-[#1E293B]',
      'bg-gradient-to-r from-[#450A0A] via-[#B91C1C] to-[#1E3A8A]',
    ],
  },
  // 8: September
  {
    motif: 'sep_harvest',
    monthName: 'September',
    title: 'Panen Kemitraan & Karya',
    subtitle: 'Merawat kepercayaan pelanggan dan mencatat setiap transaksi dengan rapi serta jujur.',
    badgeText: 'Edisi September',
    sidebarChip: 'September · Hangat',
    sidebarBgClass: 'bg-gradient-to-b from-[#451A03] via-[#78350F] to-[#1C1917]',
    sidebarActiveClass: 'bg-gradient-to-r from-amber-200 to-orange-100 text-[#451A03] font-bold shadow-sm',
    sidebarActiveIconClass: 'text-[#451A03]',
    sidebarFooterClass: 'bg-[#1C140D]/80 border-amber-300/20',
    sidebarSubtextClass: 'text-amber-100/80',
    accentGradientStyle: 'linear-gradient(90deg, #B45309 0%, #FBBF24 55%, #EA580C 100%)',
    titleClass: 'text-amber-200',
    subtitleClass: 'text-amber-50/90',
    badgeClass: 'bg-amber-300/20 text-amber-100 border border-amber-200/35',
    loginHeroOverlayClass: 'bg-gradient-to-t from-[#1C140D]/95 via-[#451A03]/76 to-[#92400E]/42',
    loginCardBorderClass: 'ring-1 ring-amber-200/70',
    loginTabActiveClass: 'bg-[#B45309] text-white',
    borderClass: 'border-amber-300/35',
    palette: { primary: '#FCD34D', secondary: '#FDBA74', tertiary: '#FEF3C7', light: '#FFFBEB', accent: '#D97706' },
    gradients: [
      'bg-gradient-to-r from-[#451A03] via-[#92400E] to-[#1E293B]',
      'bg-gradient-to-r from-[#78350F] via-[#B45309] to-[#451A03]',
      'bg-gradient-to-r from-[#1C1917] via-[#78350F] to-[#9A3412]',
      'bg-gradient-to-r from-[#451A03] via-[#B45309] to-[#334155]',
      'bg-gradient-to-r from-[#292524] via-[#92400E] to-[#451A03]',
      'bg-gradient-to-r from-[#1C1917] via-[#78350F] to-[#B45309]',
      'bg-gradient-to-r from-[#78350F] via-[#9A3412] to-[#1C1917]',
      'bg-gradient-to-r from-[#451A03] via-[#D97706] to-[#1E293B]',
    ],
    riddle: {
      question: 'Apa yang harus dijaga baik oleh kurir maupun bagian keuangan supaya tidak pernah hilang di jalan?',
      answer: 'Amanah dan tanda terima! Paket sampai utuh, pembukuan pun selalu klop.',
    },
  },
  // 9: Oktober
  {
    motif: 'oct_global',
    monthName: 'Oktober',
    title: 'Jangkauan Lintas Negara',
    subtitle: 'Dari Palu ke seluruh provinsi hingga mancanegara — kolaborasi rapi tanpa batas.',
    badgeText: 'Edisi Oktober',
    sidebarChip: 'Oktober · Global',
    sidebarBgClass: 'bg-gradient-to-b from-[#1E1B4B] via-[#1E3A8A] to-[#0F172A]',
    sidebarActiveClass: 'bg-gradient-to-r from-amber-300 to-sky-200 text-[#0F172A] font-bold shadow-sm',
    sidebarActiveIconClass: 'text-[#0F172A]',
    sidebarFooterClass: 'bg-[#0C1226]/80 border-indigo-300/20',
    sidebarSubtextClass: 'text-indigo-100/80',
    accentGradientStyle: 'linear-gradient(90deg, #4F46E5 0%, #38BDF8 52%, #FBBF24 100%)',
    titleClass: 'text-indigo-200',
    subtitleClass: 'text-blue-50/90',
    badgeClass: 'bg-indigo-300/20 text-indigo-100 border border-indigo-200/35',
    loginHeroOverlayClass: 'bg-gradient-to-t from-[#0C1226]/95 via-[#1E1B4B]/78 to-[#1D4ED8]/42',
    loginCardBorderClass: 'ring-1 ring-indigo-200/70',
    loginTabActiveClass: 'bg-[#3730A3] text-white',
    borderClass: 'border-indigo-300/35',
    palette: { primary: '#818CF8', secondary: '#38BDF8', tertiary: '#FDE68A', light: '#EEF2FF', accent: '#4F46E5' },
    gradients: [
      'bg-gradient-to-r from-[#1E1B4B] via-[#1E40AF] to-[#0C4A6E]',
      'bg-gradient-to-r from-[#0F172A] via-[#3730A3] to-[#1E3A8A]',
      'bg-gradient-to-r from-[#172554] via-[#4338CA] to-[#0F172A]',
      'bg-gradient-to-r from-[#1E1B4B] via-[#0369A1] to-[#312E81]',
      'bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#4C1D95]',
      'bg-gradient-to-r from-[#1E293B] via-[#3730A3] to-[#0C4A6E]',
      'bg-gradient-to-r from-[#312E81] via-[#1D4ED8] to-[#0F172A]',
      'bg-gradient-to-r from-[#0C1226] via-[#4F46E5] to-[#0284C7]',
    ],
  },
  // 10: November
  {
    motif: 'nov_mountain',
    monthName: 'November',
    title: 'Tangguh Menembus Bukit & Lembah',
    subtitle: 'Tak gentar tanjakan maupun cuaca — setiap laporan dan kiriman selalu tuntas tepat waktu.',
    badgeText: 'Edisi November',
    sidebarChip: 'November · Tangguh',
    sidebarBgClass: 'bg-gradient-to-b from-[#1E293B] via-[#334155] to-[#0F172A]',
    sidebarActiveClass: 'bg-gradient-to-r from-amber-300 to-yellow-200 text-[#0F172A] font-bold shadow-sm',
    sidebarActiveIconClass: 'text-[#0F172A]',
    sidebarFooterClass: 'bg-[#0B1120]/80 border-slate-400/20',
    sidebarSubtextClass: 'text-slate-200/80',
    accentGradientStyle: 'linear-gradient(90deg, #475569 0%, #FBBF24 55%, #0D9488 100%)',
    titleClass: 'text-amber-200',
    subtitleClass: 'text-slate-100/90',
    badgeClass: 'bg-amber-300/20 text-amber-100 border border-amber-200/35',
    loginHeroOverlayClass: 'bg-gradient-to-t from-[#0B1120]/95 via-[#1E293B]/78 to-[#334155]/45',
    loginCardBorderClass: 'ring-1 ring-slate-300/70',
    loginTabActiveClass: 'bg-[#334155] text-white',
    borderClass: 'border-slate-300/35',
    palette: { primary: '#FBBF24', secondary: '#5EEAD4', tertiary: '#CBD5E1', light: '#F8FAFC', accent: '#64748B' },
    gradients: [
      'bg-gradient-to-r from-[#0F172A] via-[#334155] to-[#115E59]',
      'bg-gradient-to-r from-[#1E293B] via-[#475569] to-[#0F172A]',
      'bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#78350F]',
      'bg-gradient-to-r from-[#1E293B] via-[#0F766E] to-[#334155]',
      'bg-gradient-to-r from-[#0B1120] via-[#334155] to-[#1E3A8A]',
      'bg-gradient-to-r from-[#111827] via-[#475569] to-[#1E293B]',
      'bg-gradient-to-r from-[#1E293B] via-[#334155] to-[#065F46]',
      'bg-gradient-to-r from-[#0F172A] via-[#475569] to-[#92400E]',
    ],
    riddle: {
      question: 'Makin tinggi aku berada, makin sejuk udaranya; meski berkelok-kelok jalannya, paket tetap bisa sampai di puncak. Di mana itu?',
      answer: 'Pegunungan dan daerah dataran tinggi pelosok! Justru di sana kehadiran kurir paling dinanti.',
    },
  },
  // 11: Desember
  {
    motif: 'dec_yearend',
    monthName: 'Desember',
    title: 'Kilas Akhir Tahun Nusantara',
    subtitle: 'Merapikan perjalanan sepanjang tahun dengan syukur, siap mengantar resolusi tahun baru.',
    badgeText: 'Edisi Desember',
    sidebarChip: 'Desember · Kilas Balik',
    sidebarBgClass: 'bg-gradient-to-b from-[#0C1D4A] via-[#1E293B] to-[#2E1036]',
    sidebarActiveClass: 'bg-gradient-to-r from-amber-300 to-yellow-200 text-[#0B193D] font-bold shadow-sm',
    sidebarActiveIconClass: 'text-[#0B193D]',
    sidebarFooterClass: 'bg-[#090F24]/80 border-amber-300/20',
    sidebarSubtextClass: 'text-amber-100/80',
    accentGradientStyle: 'linear-gradient(90deg, #0040C0 0%, #FBBF24 52%, #BE123C 100%)',
    titleClass: 'text-amber-200',
    subtitleClass: 'text-slate-100/90',
    badgeClass: 'bg-amber-300/20 text-amber-100 border border-amber-200/35',
    loginHeroOverlayClass: 'bg-gradient-to-t from-[#090F24]/95 via-[#0C1D4A]/76 to-[#4C1D95]/42',
    loginCardBorderClass: 'ring-1 ring-amber-200/70',
    loginTabActiveClass: 'bg-[#0040C0] text-white',
    borderClass: 'border-amber-300/35',
    palette: { primary: '#FBBF24', secondary: '#93C5FD', tertiary: '#FDA4AF', light: '#FEF3C7', accent: '#BE123C' },
    gradients: [
      'bg-gradient-to-r from-[#0C1D4A] via-[#1E3A8A] to-[#4C1D95]',
      'bg-gradient-to-r from-[#0F244F] via-[#0369A1] to-[#1E1B4B]',
      'bg-gradient-to-r from-[#172554] via-[#312E81] to-[#831843]',
      'bg-gradient-to-r from-[#0F172A] via-[#0C4A6E] to-[#1E1B4B]',
      'bg-gradient-to-r from-[#111827] via-[#1E293B] to-[#78350F]',
      'bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#0C4A6E]',
      'bg-gradient-to-r from-[#090F2B] via-[#1E3A8A] to-[#881337]',
      'bg-gradient-to-r from-[#090F24] via-[#312E81] to-[#78350F]',
    ],
    riddle: {
      question: 'Bulan terakhir dalam setahun, tapi di sinilah paket kado dan kiriman justru paling ramai melintas. Mengapa?',
      answer: 'Karena musim liburan akhir tahun! Saatnya berbagi kebahagiaan lintas kota hingga luar negeri.',
    },
  },
];

export function getMonthlyTheme(dateInput: Date = new Date()): HolidayTheme {
  const year = dateInput.getFullYear();
  const monthIdx = Math.max(0, Math.min(11, dateInput.getMonth()));
  const cfg = MONTH_THEMES_CONFIG[monthIdx];
  const g = cfg.gradients;

  return {
    id: `month-${year}-${monthIdx + 1}`,
    motif: cfg.motif,
    yearLabel: String(year),
    title: `${cfg.title} · ${cfg.monthName} ${year}`,
    subtitle: cfg.subtitle,
    badgeText: cfg.badgeText,
    sidebarChip: cfg.sidebarChip,
    bannerBgClass: g[0],
    bannerBorderClass: cfg.borderClass,
    titleClass: cfg.titleClass,
    subtitleClass: cfg.subtitleClass,
    badgeClass: cfg.badgeClass,
    accentGradientStyle: cfg.accentGradientStyle,
    sidebarBgClass: cfg.sidebarBgClass,
    sidebarActiveClass: cfg.sidebarActiveClass,
    sidebarActiveIconClass: cfg.sidebarActiveIconClass,
    sidebarFooterClass: cfg.sidebarFooterClass,
    sidebarSubtextClass: cfg.sidebarSubtextClass,
    loginHeroOverlayClass: cfg.loginHeroOverlayClass,
    loginCardBorderClass: cfg.loginCardBorderClass,
    loginTabActiveClass: cfg.loginTabActiveClass,
    palette: cfg.palette,
    isHoliday: false,
    riddle: cfg.riddle,
    routeCopy: {
      dashboard: {
        tag: `${cfg.monthName} · Ikhtisar`,
        title: cfg.title,
        subtitle: cfg.subtitle,
        bgClass: g[0],
        borderClass: cfg.borderClass,
      },
      daily: {
        tag: `${cfg.monthName} · Harian`,
        title: `Operasional Harian ${cfg.monthName}`,
        subtitle: 'Catat pemasukan, pengeluaran, dan kanal pembayaran dengan cepat & rapi.',
        bgClass: g[1],
        borderClass: cfg.borderClass,
      },
      utang: {
        tag: `${cfg.monthName} · Utang`,
        title: `Pantau Utang & Cicilan`,
        subtitle: 'Kelola sisa pinjaman lintas hari secara tertib agar arus kas selalu seimbang.',
        bgClass: g[2],
        borderClass: cfg.borderClass,
      },
      corporate: {
        tag: `${cfg.monthName} · Corporate`,
        title: `Mitra & Piutang Corporate`,
        subtitle: 'Invoice, surat tagihan, dan piutang perusahaan terpantau rapi setiap hari.',
        bgClass: g[3],
        borderClass: cfg.borderClass,
      },
      cod: {
        tag: `${cfg.monthName} · COD`,
        title: `Pengiriman COD (Bayar di Tujuan)`,
        subtitle: 'Catat tujuan, biaya COD, dan pelunasan otomatis saat paket sampai.',
        bgClass: g[3],
        borderClass: cfg.borderClass,
      },
      sub_agen: {
        tag: `${cfg.monthName} · Jaringan`,
        title: `Jaringan Sub Agen Pelosok`,
        subtitle: 'Menghubungkan cabang utama ke seluruh sub agen antar kota dan daerah.',
        bgClass: g[4],
        borderClass: cfg.borderClass,
      },
      khusus: {
        tag: `${cfg.monthName} · Khusus`,
        title: `Pos Keuangan Khusus`,
        subtitle: 'Pengawasan ekstra untuk anggaran khusus, operasional besar, dan amanah cabang.',
        bgClass: g[5],
        borderClass: cfg.borderClass,
      },
      monthly: {
        tag: `${cfg.monthName} · Bulanan`,
        title: `Rekapitulasi ${cfg.monthName} ${year}`,
        subtitle: 'Menyatukan catatan harian menjadi peta performa bulanan yang mudah dibaca.',
        bgClass: g[6],
        borderClass: cfg.borderClass,
      },
      annual: {
        tag: `Rekap ${year} · Tahunan`,
        title: `Perjalanan Tahunan ${year}`,
        subtitle: 'Melihat pertumbuhan PT. TIKI IRHANA BERKAH dari bulan ke bulan.',
        bgClass: g[7],
        borderClass: cfg.borderClass,
      },
    },
  };
}

export const THEME_PREVIEW_STORAGE_KEY = 'tiki_theme_preview_date_v1';
export const THEME_PREVIEW_EVENT = 'tiki-theme-preview-change';

export type ThemePreviewCategory = 'keagamaan' | 'nasional' | 'bulanan';

export interface ThemePreviewPreset {
  id: string;
  label: string;
  dateISO: string;
  category: ThemePreviewCategory;
  note?: string;
}

export type ThemeCalendarBasis =
  | 'Masehi'
  | 'Hijriyah'
  | 'Imlek'
  | 'Saka (Nyepi)'
  | 'Paskah'
  | 'Waisak';

export interface ThemeScheduleEntry {
  id: string;
  name: string;
  motif: HolidayMotif | 'nuzul';
  priority: 1 | 2 | 3;
  priorityLabel: string;
  category: ThemePreviewCategory;
  calendarBasis: ThemeCalendarBasis;
  ruleLabel: string;
  startISO: string | null;
  endISO: string | null;
  displayPeriod: string;
  actualPeriod: string;
  durationDays: number;
  actualDays: number;
  peakDateISO: string | null;
  note?: string;
  statusNote?: string;
  sampleDateISO: string | null;
  isEstimated?: boolean;
  accentColor: string;
}

export interface ThemeMonthlyScheduleEntry {
  month: number; // 1..12
  monthName: string;
  themeTitle: string;
  motif: HolidayMotif;
  ranges: Array<{ startISO: string; endISO: string; days: number }>;
  displayRanges: string;
  totalActiveDays: number;
  sampleDateISO: string | null;
  accentColor: string;
}

export interface ThemeTimelineRun {
  id: string;
  startISO: string;
  endISO: string;
  displayPeriod: string;
  days: number;
  title: string;
  badgeText: string;
  motif: HolidayMotif;
  isHoliday: boolean;
  accentColor: string;
}

export interface YearlyThemeSchedule {
  year: number;
  hasFixedLunarTables: boolean;
  holidayEntries: ThemeScheduleEntry[];
  monthlyEntries: ThemeMonthlyScheduleEntry[];
  timelineRuns: ThemeTimelineRun[];
}

const MONTH_NAMES_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const MONTH_NAMES_FULL_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

/**
 * Pure Meeus/Jones/Butcher Gregorian Easter calculation (valid for any year).
 */
function computeEasterDate(year: number): [number, number, number] {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return [year, month, day];
}

function getResolvedPaskahDate(year: number): [number, number, number] {
  return PASKAH_DATES[year] || computeEasterDate(year);
}

export function formatIsoShortId(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTH_NAMES_SHORT_ID[m - 1] || m} ${y}`;
}

function formatDateSpanId(startISO: string, endISO: string): string {
  if (startISO === endISO) return formatIsoShortId(startISO);
  const [y1, m1, d1] = startISO.split('-').map(Number);
  const [y2, m2, d2] = endISO.split('-').map(Number);
  if (y1 === y2 && m1 === m2) {
    return `${d1}–${d2} ${MONTH_NAMES_SHORT_ID[m1 - 1]} ${y1}`;
  }
  if (y1 === y2) {
    return `${d1} ${MONTH_NAMES_SHORT_ID[m1 - 1]} – ${d2} ${MONTH_NAMES_SHORT_ID[m2 - 1]} ${y1}`;
  }
  return `${formatIsoShortId(startISO)} – ${formatIsoShortId(endISO)}`;
}

function compressIsoDaysToRanges(
  isoList: string[]
): Array<{ startISO: string; endISO: string; days: number }> {
  if (isoList.length === 0) return [];
  const sorted = [...new Set(isoList)].sort();
  const ranges: Array<{ startISO: string; endISO: string; days: number }> = [];
  let start = sorted[0];
  let prev = sorted[0];
  let count = 1;
  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    const [py, pm, pd] = prev.split('-').map(Number);
    const [cy, cm, cd] = curr.split('-').map(Number);
    const gap = toDayIndex(cy, cm, cd) - toDayIndex(py, pm, pd);
    if (gap === 1) {
      prev = curr;
      count += 1;
    } else {
      ranges.push({ startISO: start, endISO: prev, days: count });
      start = curr;
      prev = curr;
      count = 1;
    }
  }
  ranges.push({ startISO: start, endISO: prev, days: count });
  return ranges;
}

function formatRangesCompact(
  ranges: Array<{ startISO: string; endISO: string; days: number }>
): string {
  if (ranges.length === 0) return 'Tidak tayang';
  return ranges.map((r) => formatDateSpanId(r.startISO, r.endISO)).join('; ');
}

function findDatesForHijri(
  year: number,
  targetMonth: number,
  minDay: number,
  maxDay: number
): string[] {
  const results: string[] = [];
  const daysInYear =
    toDayIndex(year + 1, 1, 1) - toDayIndex(year, 1, 1);
  for (let i = 0; i < daysInYear; i++) {
    const dt = new Date(year, 0, 1 + i, 12, 0, 0);
    const h = getHijriParts(dt);
    if (h && h.month === targetMonth && h.day >= minDay && h.day <= maxDay) {
      results.push(formatYmdIso(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()));
    }
  }
  return results;
}

function getAllDaysInYear(year: number): Array<{ iso: string; date: Date; month: number; day: number; hijri: { month: number; day: number } | null }> {
  const totalDays = toDayIndex(year + 1, 1, 1) - toDayIndex(year, 1, 1);
  const days: Array<{ iso: string; date: Date; month: number; day: number; hijri: { month: number; day: number } | null }> = [];
  for (let i = 0; i < totalDays; i++) {
    const dt = new Date(year, 0, 1 + i, 12, 0, 0);
    const m = dt.getMonth() + 1;
    const d = dt.getDate();
    days.push({
      iso: formatYmdIso(year, m, d),
      date: dt,
      month: m,
      day: d,
      hijri: getHijriParts(dt),
    });
  }
  return days;
}

function buildRangeAround(
  peak: [number, number, number],
  daysBefore: number,
  daysAfter: number,
  clipYear: number
): string[] {
  const out: string[] = [];
  for (let offset = -daysBefore; offset <= daysAfter; offset++) {
    const [y, m, d] = addDaysYMD(peak, offset);
    if (y === clipYear) {
      out.push(formatYmdIso(y, m, d));
    }
  }
  return out;
}

export function getThemePreviewDateISO(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(THEME_PREVIEW_STORAGE_KEY);
    if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
    return raw;
  } catch {
    return null;
  }
}

export function setThemePreviewDateISO(isoDate: string | null): void {
  try {
    if (typeof window === 'undefined') return;
    if (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
      window.localStorage.setItem(THEME_PREVIEW_STORAGE_KEY, isoDate);
    } else {
      window.localStorage.removeItem(THEME_PREVIEW_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent(THEME_PREVIEW_EVENT, { detail: isoDate }));
  } catch {
    // ignore storage errors
  }
}

function parseIsoLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

function formatYmdIso(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function findDateForHijri(year: number, targetMonth: number, targetDay: number): string | null {
  // Scan current year (and Jan of next year if needed) to find exact Gregorian date for Hijri target
  for (let dayOffset = 0; dayOffset < 370; dayOffset++) {
    const dt = new Date(year, 0, 1 + dayOffset, 12, 0, 0);
    const h = getHijriParts(dt);
    if (h && h.month === targetMonth && h.day === targetDay) {
      return formatYmdIso(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    }
  }
  return null;
}

export function getThemePreviewPresets(baseYear: number = 2027): ThemePreviewPreset[] {
  const y = baseYear >= 2025 && baseYear <= 2035 ? baseYear : 2027;
  const pickTable = (tbl: Record<number, [number, number, number]>, fallback: string): string => {
    const tuple = tbl[y];
    return tuple ? formatYmdIso(tuple[0], tuple[1], tuple[2]) : fallback;
  };
  const paskahTuple = getResolvedPaskahDate(y);
  const jumatAgungTuple = addDaysYMD(paskahTuple, -2);
  const kenaikanTuple = addDaysYMD(paskahTuple, 39);

  const ramadhan10 = findDateForHijri(y, 9, 10) || `${y}-02-18`;
  const nuzul17 = findDateForHijri(y, 9, 17) || `${y}-02-25`;
  const muharram1 = findDateForHijri(y, 1, 1) || `${y}-06-06`;
  const maulid12 = findDateForHijri(y, 3, 12) || `${y}-08-15`;
  const isra27 = findDateForHijri(y, 7, 27) || `${y}-01-06`;
  const idulfitriFallback = findDateForHijri(y, 10, 1) || `${y}-03-10`;
  const iduladhaFallback = findDateForHijri(y, 12, 10) || `${y}-05-17`;

  // Pick a clean non-holiday fallback date per month for monthly themes
  const monthlySampleDates: Array<[string, string, string]> = [
    ['jan', 'Januari — Langkah Awal Nusantara', `${y}-01-20`],
    ['feb', 'Februari — Jembatan Kiriman', `${y}-02-24`],
    ['mar', 'Maret — Ekspedisi Langit Cerah', `${y}-03-20`],
    ['apr', 'April — Menjangkau Pelosok', `${y}-04-15`],
    ['may', 'Mei — Gerak Cepat Satu Negeri', `${y}-05-10`],
    ['jun', 'Juni — Menapak Tengah Tahun', `${y}-06-15`],
    ['jul', 'Juli — Armada Laut Nusantara', `${y}-07-10`],
    ['aug', 'Agustus — Semangat Merah Putih', `${y}-08-05`],
    ['sep', 'September — Panen Kemitraan', `${y}-09-10`],
    ['oct', 'Oktober — Jangkauan Lintas Negara', `${y}-10-15`],
    ['nov', 'November — Bukit & Lembah', `${y}-11-18`],
    ['dec', 'Desember — Kilas Akhir Tahun', `${y}-12-10`],
  ];

  // Ensure each monthly preset truly resolves to its monthly theme (skip Ramadhan/holidays if colliding)
  const monthlyPresets: ThemePreviewPreset[] = monthlySampleDates.map(([key, label, fallbackIso]) => {
    const monthNum = Number(fallbackIso.slice(5, 7));
    let chosenIso = fallbackIso;
    for (let day = 4; day <= 27; day++) {
      const candidate = formatYmdIso(y, monthNum, day);
      const t = evaluateHolidayTheme(parseIsoLocalDate(candidate));
      if (t.isHoliday === false) {
        chosenIso = candidate;
        break;
      }
    }
    return {
      id: `month-${key}`,
      label,
      dateISO: chosenIso,
      category: 'bulanan',
    };
  });

  const presets: ThemePreviewPreset[] = [
    // Keagamaan & Tahun Baru
    { id: 'newyear', label: `Tahun Baru ${y}`, dateISO: `${y}-01-01`, category: 'keagamaan', note: '27 Des – 3 Jan' },
    ...(IMLEK_DATES[y]
      ? [{ id: 'imlek', label: 'Tahun Baru Imlek', dateISO: pickTable(IMLEK_DATES, `${y}-02-06`), category: 'keagamaan' as const, note: 'H-3 s.d. H+2' }]
      : []),
    { id: 'ramadhan', label: 'Ramadhan (Hari ke-10)', dateISO: ramadhan10, category: 'keagamaan', note: '1–30 Ramadhan' },
    { id: 'nuzul', label: "Nuzulul Qur'an", dateISO: nuzul17, category: 'keagamaan', note: '17 Ramadhan' },
    { id: 'idulfitri', label: 'Idulfitri', dateISO: pickTable(IDUL_FITRI_DATES, idulfitriFallback), category: 'keagamaan', note: 'H-2 s.d. H+4' },
    ...(NYEPI_DATES[y]
      ? [{ id: 'nyepi', label: 'Hari Suci Nyepi', dateISO: pickTable(NYEPI_DATES, `${y}-03-09`), category: 'keagamaan' as const, note: 'H-1 s.d. H+1' }]
      : []),
    { id: 'jumatagung', label: 'Jumat Agung', dateISO: formatYmdIso(...jumatAgungTuple), category: 'keagamaan', note: 'Paskah - 2' },
    { id: 'paskah', label: 'Hari Raya Paskah', dateISO: formatYmdIso(...paskahTuple), category: 'keagamaan', note: 'H-1 s.d. H+1' },
    { id: 'kenaikan', label: 'Kenaikan Yesus Kristus', dateISO: formatYmdIso(...kenaikanTuple), category: 'keagamaan', note: 'Paskah + 39' },
    { id: 'iduladha', label: 'Iduladha', dateISO: pickTable(IDUL_ADHA_DATES, iduladhaFallback), category: 'keagamaan', note: 'H-1 s.d. H+2' },
    ...(WAISAK_DATES[y]
      ? [{ id: 'waisak', label: 'Hari Raya Waisak', dateISO: pickTable(WAISAK_DATES, `${y}-05-20`), category: 'keagamaan' as const, note: 'H-1 s.d. H+1' }]
      : []),
    { id: 'muharram', label: 'Tahun Baru Islam', dateISO: muharram1, category: 'keagamaan', note: '1–2 Muharram' },
    { id: 'maulid', label: 'Maulid Nabi', dateISO: maulid12, category: 'keagamaan', note: '11–13 Rabiulawal' },
    { id: 'isramikraj', label: 'Isra Mikraj', dateISO: isra27, category: 'keagamaan', note: '26–28 Rajab' },
    { id: 'natal', label: 'Hari Raya Natal', dateISO: `${y}-12-25`, category: 'keagamaan', note: '23–26 Des' },
    // Nasional & HUT TIKI
    { id: 'hutri', label: 'HUT RI (17 Agustus)', dateISO: `${y}-08-17`, category: 'nasional', note: 'H-10 s/d H+10 (7–27 Agu)' },
    { id: 'hut_tiki', label: 'HUT TIKI Nasional (1 Sep)', dateISO: `${y}-09-01`, category: 'nasional', note: 'H-10 s/d H+10 (22 Agu – 11 Sep)' },
    { id: 'sumpahpemuda', label: 'Sumpah Pemuda', dateISO: `${y}-10-28`, category: 'nasional', note: '27–29 Okt' },
    { id: 'pahlawan', label: 'Hari Pahlawan', dateISO: `${y}-11-10`, category: 'nasional', note: '9–11 Nov' },
    { id: 'hariibu', label: 'Hari Ibu (22 Des)', dateISO: `${y}-12-22`, category: 'nasional', note: '20–22 Des · Edisi Floral Tribute' },
    { id: 'kartini', label: 'Hari Kartini', dateISO: `${y}-04-21`, category: 'nasional', note: '20–22 Apr' },
    { id: 'buruh', label: 'Hari Buruh', dateISO: `${y}-05-01`, category: 'nasional', note: '30 Apr – 2 Mei' },
    { id: 'pancasila', label: 'Hari Lahir Pancasila', dateISO: `${y}-06-01`, category: 'nasional', note: '31 Mei – 2 Jun' },
    { id: 'pramuka', label: 'Hari Pramuka', dateISO: `${y}-08-14`, category: 'nasional', note: '13–15 Agu' },
    { id: 'batik', label: 'Hari Batik Nasional', dateISO: `${y}-10-02`, category: 'nasional', note: '2–3 Okt' },
    { id: 'tni', label: 'Dirgahayu TNI', dateISO: `${y}-10-05`, category: 'nasional', note: '4–6 Okt' },
    { id: 'dokter', label: 'Hari Dokter Indonesia', dateISO: `${y}-10-24`, category: 'nasional', note: '23–25 Okt' },
    { id: 'guru', label: 'Hari Guru Nasional', dateISO: `${y}-11-25`, category: 'nasional', note: '24–26 Nov' },
    { id: 'pmi', label: 'Hari PMI', dateISO: `${y}-09-17`, category: 'nasional', note: '16–18 Sep' },
    { id: 'tani', label: 'Hari Tani Nasional', dateISO: `${y}-09-24`, category: 'nasional', note: '23–25 Sep' },
    { id: 'valentine', label: 'Hari Valentine', dateISO: `${y}-02-14`, category: 'nasional', note: '13–15 Feb' },
    { id: 'pers', label: 'Hari Pers Nasional', dateISO: `${y}-02-09`, category: 'nasional', note: '8–10 Feb' },
    ...monthlyPresets,
  ];
  return presets;
}

/**
 * Generates the exact resolved theme schedule for any given Gregorian year,
 * combining holiday priority rules, fixed SKB/calendar tables, Hijri/Easter calculations,
 * monthly fallback windows, and the actual contiguous day-by-day timeline.
 */
export function getThemeScheduleForYear(year: number): YearlyThemeSchedule {
  const days = getAllDaysInYear(year);
  const resolvedByIso = new Map<string, HolidayTheme>();
  const actualDaysByMotif = new Map<string, string[]>();
  const monthActiveDays = new Map<number, string[]>();

  for (const d of days) {
    const t = evaluateHolidayTheme(d.date);
    resolvedByIso.set(d.iso, t);

    let bucketKey: string = t.motif;
    if (t.motif === 'ramadhan' && d.hijri?.month === 9 && d.hijri.day === 17) {
      bucketKey = 'nuzul';
    }
    // Split Feb 27–28 Hari Gizi from Jan 24–26 Hari Gizi
    if (t.motif === 'gizi' && d.month === 2) {
      bucketKey = 'gizi_feb';
    }
    const existing = actualDaysByMotif.get(bucketKey) || [];
    existing.push(d.iso);
    actualDaysByMotif.set(bucketKey, existing);

    if (t.isHoliday === false) {
      const mList = monthActiveDays.get(d.month) || [];
      mList.push(d.iso);
      monthActiveDays.set(d.month, mList);
    }
  }

  // Contiguous day-by-day timeline runs
  const timelineRuns: ThemeTimelineRun[] = [];
  for (const d of days) {
    const t = resolvedByIso.get(d.iso)!;
    const isNuzul = t.motif === 'ramadhan' && d.hijri?.month === 9 && d.hijri.day === 17;
    const runTitle = isNuzul ? "Nuzulul Qur'an (17 Ramadhan)" : t.title;
    const last = timelineRuns[timelineRuns.length - 1];
    if (last && last.motif === t.motif && last.isHoliday === (t.isHoliday !== false) && last.title === runTitle) {
      last.endISO = d.iso;
      last.days += 1;
      last.displayPeriod = formatDateSpanId(last.startISO, last.endISO);
    } else {
      timelineRuns.push({
        id: `${d.iso}-${t.motif}`,
        startISO: d.iso,
        endISO: d.iso,
        displayPeriod: formatIsoShortId(d.iso),
        days: 1,
        title: runTitle,
        badgeText: isNuzul ? "17 Ramadhan · Nuzulul Qur'an" : t.badgeText,
        motif: t.motif,
        isHoliday: t.isHoliday !== false,
        accentColor: t.palette.accent || t.palette.primary,
      });
    }
  }

  const makeEntry = (cfg: {
    id: string;
    name: string;
    motif: HolidayMotif | 'nuzul';
    bucketKey?: string;
    priority: 1 | 2 | 3;
    category: ThemePreviewCategory;
    calendarBasis: ThemeCalendarBasis;
    ruleLabel: string;
    windowDays: string[];
    peakDateISO?: string | null;
    note?: string;
    isEstimated?: boolean;
    accentColor?: string;
  }): ThemeScheduleEntry => {
    const priorityLabel =
      cfg.priority === 1
        ? 'Prioritas 1 · Utama'
        : cfg.priority === 2
          ? 'Prioritas 2 · Nasional'
          : 'Prioritas 3 · Ramadhan';

    const winRanges = compressIsoDaysToRanges(cfg.windowDays);
    const actualList = actualDaysByMotif.get(cfg.bucketKey || cfg.motif) || [];
    const actualRanges = compressIsoDaysToRanges(actualList);

    const sampleDateISO =
      (cfg.peakDateISO && actualList.includes(cfg.peakDateISO) ? cfg.peakDateISO : null) ||
      actualList[Math.floor(actualList.length / 2)] ||
      cfg.peakDateISO ||
      cfg.windowDays[0] ||
      null;

    const sampleTheme = sampleDateISO ? resolvedByIso.get(sampleDateISO) : null;
    const accentColor = cfg.accentColor || sampleTheme?.palette?.accent || '#0040C0';

    let statusNote: string | undefined;
    if (cfg.windowDays.length === 0) {
      statusNote =
        cfg.calendarBasis === 'Imlek' || cfg.calendarBasis === 'Saka (Nyepi)' || cfg.calendarBasis === 'Waisak'
          ? `Menunggu penetapan kalender resmi ${year}`
          : `Tidak jatuh di tahun ${year}`;
    } else if (actualList.length === 0) {
      const firstHit = resolvedByIso.get(cfg.windowDays[0]);
      statusNote = firstHit
        ? `Tertutup oleh ${firstHit.sidebarChip || firstHit.badgeText}`
        : 'Tertutup oleh tema prioritas lebih tinggi';
    } else if (actualList.length < cfg.windowDays.length) {
      const overriddenCount = cfg.windowDays.length - actualList.length;
      statusNote = `${overriddenCount} hari tertutup tema prioritas lebih tinggi`;
    }

    return {
      id: cfg.id,
      name: cfg.name,
      motif: cfg.motif,
      priority: cfg.priority,
      priorityLabel,
      category: cfg.category,
      calendarBasis: cfg.calendarBasis,
      ruleLabel: cfg.ruleLabel,
      startISO: winRanges[0]?.startISO || null,
      endISO: winRanges[winRanges.length - 1]?.endISO || null,
      displayPeriod: formatRangesCompact(winRanges),
      actualPeriod: formatRangesCompact(actualRanges),
      durationDays: cfg.windowDays.length,
      actualDays: actualList.length,
      peakDateISO: cfg.peakDateISO || null,
      note: cfg.note,
      statusNote,
      sampleDateISO,
      isEstimated: cfg.isEstimated,
      accentColor,
    };
  };

  const paskahTuple = getResolvedPaskahDate(year);
  const jumatAgungTuple = addDaysYMD(paskahTuple, -2);
  const kenaikanTuple = addDaysYMD(paskahTuple, 39);
  const paskahEstimated = !PASKAH_DATES[year];

  const lebaranTuple = IDUL_FITRI_DATES[year];
  const lebaranHijriDays = lebaranTuple
    ? buildRangeAround(lebaranTuple, 2, 4, year)
    : [
        ...findDatesForHijri(year, 9, 29, 30),
        ...findDatesForHijri(year, 10, 1, 4),
      ];
  const lebaranPeak = lebaranTuple
    ? formatYmdIso(...lebaranTuple)
    : findDateForHijri(year, 10, 1);

  const adhaTuple = IDUL_ADHA_DATES[year];
  const adhaDays = adhaTuple
    ? buildRangeAround(adhaTuple, 1, 2, year)
    : findDatesForHijri(year, 12, 9, 12);
  const adhaPeak = adhaTuple
    ? formatYmdIso(...adhaTuple)
    : findDateForHijri(year, 12, 10);

  const imlekTuple = IMLEK_DATES[year];
  const nyepiTuple = NYEPI_DATES[year];
  const waisakTuple = WAISAK_DATES[year];

  const muharramCoreDays = findDatesForHijri(year, 1, 1, 1);
  const muharramDays = muharramCoreDays.length > 0
    ? (() => {
        const [my, mm, md] = muharramCoreDays[0].split('-').map(Number);
        return buildRangeAround([my, mm, md], 1, 1, year);
      })()
    : findDatesForHijri(year, 1, 1, 2);
  const maulidDays = findDatesForHijri(year, 3, 11, 13);
  const israDays = findDatesForHijri(year, 7, 26, 28);
  const ramadhanAllDays = findDatesForHijri(year, 9, 1, 30);
  const nuzulDays = findDatesForHijri(year, 9, 17, 17);
  const ramadhanWithoutNuzul = ramadhanAllDays.filter((iso) => !nuzulDays.includes(iso));

  const newYearDays = [
    ...buildRangeAround([year, 1, 1], 0, 2, year),
    ...buildRangeAround([year, 12, 27], 0, 4, year),
  ];

  const ymdRange = (m1: number, d1: number, m2: number, d2: number): string[] => {
    const out: string[] = [];
    for (const d of days) {
      const k = d.month * 100 + d.day;
      if (k >= m1 * 100 + d1 && k <= m2 * 100 + d2) out.push(d.iso);
    }
    return out;
  };

  const tikiAge = Math.max(1, year - 1970);
  const tikiTagline = HUT_TIKI_YEARLY_THEMES[year];
  const riAge = Math.max(1, year - 1945);

  const holidayEntries: ThemeScheduleEntry[] = [
    // PRIORITY 1: Major Religious & New Year
    makeEntry({
      id: 'idulfitri',
      name: 'Hari Raya Idulfitri',
      motif: 'lebaran',
      priority: 1,
      category: 'keagamaan',
      calendarBasis: 'Hijriyah',
      ruleLabel: 'H-2 s.d. H+4 (1 Syawal)',
      windowDays: lebaranHijriDays,
      peakDateISO: lebaranPeak,
      isEstimated: !lebaranTuple,
      accentColor: '#059669',
    }),
    makeEntry({
      id: 'iduladha',
      name: 'Hari Raya Iduladha',
      motif: 'iduladha',
      priority: 1,
      category: 'keagamaan',
      calendarBasis: 'Hijriyah',
      ruleLabel: 'H-1 s.d. H+2 (10 Zulhijah)',
      windowDays: adhaDays,
      peakDateISO: adhaPeak,
      isEstimated: !adhaTuple,
      accentColor: '#047857',
    }),
    makeEntry({
      id: 'natal',
      name: 'Hari Raya Natal',
      motif: 'natal',
      priority: 1,
      category: 'keagamaan',
      calendarBasis: 'Masehi',
      ruleLabel: '23–26 Desember',
      windowDays: ymdRange(12, 23, 12, 26),
      peakDateISO: `${year}-12-25`,
      accentColor: '#B91C1C',
    }),
    makeEntry({
      id: 'newyear',
      name: `Tahun Baru Masehi (${year} & ${year + 1})`,
      motif: 'newyear',
      priority: 1,
      category: 'keagamaan',
      calendarBasis: 'Masehi',
      ruleLabel: '27 Des – 3 Jan',
      windowDays: newYearDays,
      peakDateISO: `${year}-01-01`,
      note: 'Menampilkan edisi tahun yang sedang disambut di akhir Desember.',
      accentColor: '#1E3A8A',
    }),
    makeEntry({
      id: 'imlek',
      name: 'Tahun Baru Imlek',
      motif: 'imlek',
      priority: 1,
      category: 'keagamaan',
      calendarBasis: 'Imlek',
      ruleLabel: 'H-3 s.d. H+2',
      windowDays: imlekTuple ? buildRangeAround(imlekTuple, 3, 2, year) : [],
      peakDateISO: imlekTuple ? formatYmdIso(...imlekTuple) : null,
      accentColor: '#DC2626',
    }),
    makeEntry({
      id: 'nyepi',
      name: 'Hari Suci Nyepi',
      motif: 'nyepi',
      priority: 1,
      category: 'keagamaan',
      calendarBasis: 'Saka (Nyepi)',
      ruleLabel: 'H-1 s.d. H+1',
      windowDays: nyepiTuple ? buildRangeAround(nyepiTuple, 1, 1, year) : [],
      peakDateISO: nyepiTuple ? formatYmdIso(...nyepiTuple) : null,
      accentColor: '#4338CA',
    }),
    makeEntry({
      id: 'jumatagung',
      name: 'Wafat Yesus Kristus (Jumat Agung)',
      motif: 'jumatagung',
      priority: 1,
      category: 'keagamaan',
      calendarBasis: 'Paskah',
      ruleLabel: 'H-1 s.d. H+1 (Paskah − 2)',
      windowDays: buildRangeAround(jumatAgungTuple, 1, 1, year),
      peakDateISO: formatYmdIso(...jumatAgungTuple),
      isEstimated: paskahEstimated,
      accentColor: '#475569',
    }),
    makeEntry({
      id: 'paskah',
      name: 'Hari Raya Paskah',
      motif: 'paskah',
      priority: 1,
      category: 'keagamaan',
      calendarBasis: 'Paskah',
      ruleLabel: 'H-1 s.d. H+1',
      windowDays: buildRangeAround(paskahTuple, 1, 1, year),
      peakDateISO: formatYmdIso(...paskahTuple),
      isEstimated: paskahEstimated,
      accentColor: '#7C3AED',
    }),
    makeEntry({
      id: 'kenaikan',
      name: 'Kenaikan Yesus Kristus',
      motif: 'kenaikan',
      priority: 1,
      category: 'keagamaan',
      calendarBasis: 'Paskah',
      ruleLabel: 'H-1 s.d. H+1 (Paskah + 39)',
      windowDays: buildRangeAround(kenaikanTuple, 1, 1, year),
      peakDateISO: formatYmdIso(...kenaikanTuple),
      isEstimated: paskahEstimated,
      accentColor: '#0284C7',
    }),
    makeEntry({
      id: 'waisak',
      name: 'Hari Raya Waisak',
      motif: 'waisak',
      priority: 1,
      category: 'keagamaan',
      calendarBasis: 'Waisak',
      ruleLabel: 'H-1 s.d. H+1',
      windowDays: waisakTuple ? buildRangeAround(waisakTuple, 1, 1, year) : [],
      peakDateISO: waisakTuple ? formatYmdIso(...waisakTuple) : null,
      accentColor: '#B45309',
    }),
    makeEntry({
      id: 'muharram',
      name: 'Tahun Baru Islam (1 Muharram)',
      motif: 'islami',
      priority: 1,
      category: 'keagamaan',
      calendarBasis: 'Hijriyah',
      ruleLabel: 'H-1 s.d. H+1 (1 Muharram)',
      windowDays: muharramDays,
      peakDateISO: muharramCoreDays[0] || muharramDays[0] || null,
      isEstimated: true,
      accentColor: '#0F766E',
    }),
    makeEntry({
      id: 'maulid',
      name: 'Maulid Nabi Muhammad SAW',
      motif: 'maulid',
      priority: 1,
      category: 'keagamaan',
      calendarBasis: 'Hijriyah',
      ruleLabel: '11–13 Rabiulawal',
      windowDays: maulidDays,
      peakDateISO: maulidDays[1] || maulidDays[0] || null,
      isEstimated: true,
      accentColor: '#047857',
    }),
    makeEntry({
      id: 'isramikraj',
      name: 'Isra Mikraj Nabi Muhammad SAW',
      motif: 'isramikraj',
      priority: 1,
      category: 'keagamaan',
      calendarBasis: 'Hijriyah',
      ruleLabel: '26–28 Rajab',
      windowDays: israDays,
      peakDateISO: israDays[1] || israDays[0] || null,
      isEstimated: true,
      accentColor: '#1D4ED8',
    }),

    // PRIORITY 2: Fixed National / International & HUT TIKI
    makeEntry({
      id: 'tritura',
      name: 'Hari Tritura',
      motif: 'tritura',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '9–11 Januari',
      windowDays: ymdRange(1, 9, 1, 11),
      peakDateISO: `${year}-01-10`,
    }),
    makeEntry({
      id: 'darmasamudra',
      name: 'Hari Dharma Samudera',
      motif: 'darmasamudra',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '14–16 Januari',
      windowDays: ymdRange(1, 14, 1, 16),
      peakDateISO: `${year}-01-15`,
    }),
    makeEntry({
      id: 'gizi_jan',
      name: 'Hari Gizi Nasional (Januari)',
      motif: 'gizi',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '24–26 Januari',
      windowDays: ymdRange(1, 24, 1, 26),
      peakDateISO: `${year}-01-25`,
    }),
    makeEntry({
      id: 'pers',
      name: 'Hari Pers Nasional',
      motif: 'pers',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '8–10 Februari',
      windowDays: ymdRange(2, 8, 2, 10),
      peakDateISO: `${year}-02-09`,
    }),
    makeEntry({
      id: 'valentine',
      name: 'Hari Kasih Sayang (Valentine)',
      motif: 'valentine',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '13–15 Februari',
      windowDays: ymdRange(2, 13, 2, 15),
      peakDateISO: `${year}-02-14`,
    }),
    makeEntry({
      id: 'pekerja',
      name: 'Hari Pekerja Indonesia',
      motif: 'pekerja',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '19–21 Februari',
      windowDays: ymdRange(2, 19, 2, 21),
      peakDateISO: `${year}-02-20`,
    }),
    makeEntry({
      id: 'gizi_feb',
      name: 'Hari Gizi (28 Februari)',
      motif: 'gizi',
      bucketKey: 'gizi_feb',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '27–28/29 Februari',
      windowDays: ymdRange(2, 27, 2, 29),
      peakDateISO: `${year}-02-28`,
    }),
    makeEntry({
      id: 'kartini',
      name: 'Hari Kartini',
      motif: 'kartini',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '20–22 April',
      windowDays: ymdRange(4, 20, 4, 22),
      peakDateISO: `${year}-04-21`,
    }),
    makeEntry({
      id: 'buruh',
      name: 'Hari Buruh Internasional',
      motif: 'buruh',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '30 April – 2 Mei',
      windowDays: ymdRange(4, 30, 5, 2),
      peakDateISO: `${year}-05-01`,
    }),
    makeEntry({
      id: 'buku',
      name: 'Hari Buku Nasional',
      motif: 'buku',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '16–18 Mei',
      windowDays: ymdRange(5, 16, 5, 18),
      peakDateISO: `${year}-05-17`,
    }),
    makeEntry({
      id: 'kebangkitan',
      name: 'Hari Kebangkitan Nasional',
      motif: 'kebangkitan',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '19–21 Mei',
      windowDays: ymdRange(5, 19, 5, 21),
      peakDateISO: `${year}-05-20`,
    }),
    makeEntry({
      id: 'lansia',
      name: 'Hari Lanjut Usia Nasional',
      motif: 'lansia',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '28–30 Mei',
      windowDays: ymdRange(5, 28, 5, 30),
      peakDateISO: `${year}-05-29`,
    }),
    makeEntry({
      id: 'pancasila',
      name: 'Hari Lahir Pancasila',
      motif: 'pancasila',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '31 Mei – 2 Juni',
      windowDays: ymdRange(5, 31, 6, 2),
      peakDateISO: `${year}-06-01`,
    }),
    makeEntry({
      id: 'pasarmodal',
      name: 'Hari Pasar Modal Indonesia',
      motif: 'pasarmodal',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '3–4 Juni',
      windowDays: ymdRange(6, 3, 6, 4),
      peakDateISO: `${year}-06-03`,
    }),
    makeEntry({
      id: 'bidan',
      name: 'Hari Bidan Nasional',
      motif: 'bidan',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '23–25 Juni',
      windowDays: ymdRange(6, 23, 6, 25),
      peakDateISO: `${year}-06-24`,
    }),
    makeEntry({
      id: 'keluarga',
      name: 'Hari Keluarga Nasional',
      motif: 'keluarga',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '28–30 Juni',
      windowDays: ymdRange(6, 28, 6, 30),
      peakDateISO: `${year}-06-29`,
    }),
    makeEntry({
      id: 'kejaksaan',
      name: 'Hari Bhakti Adhyaksa (Kejaksaan)',
      motif: 'kejaksaan',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '21–23 Juli',
      windowDays: ymdRange(7, 21, 7, 23),
      peakDateISO: `${year}-07-22`,
    }),
    makeEntry({
      id: 'veteran',
      name: 'Hari Veteran Nasional',
      motif: 'veteran',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '9–11 Agustus',
      windowDays: ymdRange(8, 9, 8, 11),
      peakDateISO: `${year}-08-10`,
    }),
    makeEntry({
      id: 'pramuka',
      name: 'Hari Pramuka',
      motif: 'pramuka',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '13–15 Agustus',
      windowDays: ymdRange(8, 13, 8, 15),
      peakDateISO: `${year}-08-14`,
    }),
    makeEntry({
      id: 'hutri',
      name: `HUT Kemerdekaan RI ke-${riAge}`,
      motif: 'hutri',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: 'H-10 s/d H+10 (7–27 Agu)',
      windowDays: ymdRange(8, 7, 8, 27),
      peakDateISO: `${year}-08-17`,
      accentColor: '#DC2626',
    }),
    makeEntry({
      id: 'hut_tiki',
      name: tikiTagline ? `HUT TIKI ke-${tikiAge} ("${tikiTagline}")` : `HUT TIKI Nasional ke-${tikiAge}`,
      motif: 'hut_tiki',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: 'H-10 s/d H+10 (22 Agu – 11 Sep)',
      windowDays: ymdRange(8, 22, 9, 11),
      peakDateISO: `${year}-09-01`,
      accentColor: '#0040C0',
    }),
    makeEntry({
      id: 'pmi',
      name: 'Hari Palang Merah Indonesia (PMI)',
      motif: 'pmi',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '16–18 September',
      windowDays: ymdRange(9, 16, 9, 18),
      peakDateISO: `${year}-09-17`,
    }),
    makeEntry({
      id: 'tani',
      name: 'Hari Tani Nasional',
      motif: 'tani',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '23–25 September',
      windowDays: ymdRange(9, 23, 9, 25),
      peakDateISO: `${year}-09-24`,
    }),
    makeEntry({
      id: 'kesaktian',
      name: 'Hari Kesaktian Pancasila',
      motif: 'kesaktian',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '30 Sep – 1 Okt',
      windowDays: ymdRange(9, 30, 10, 1),
      peakDateISO: `${year}-10-01`,
    }),
    makeEntry({
      id: 'batik',
      name: 'Hari Batik Nasional',
      motif: 'batik',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '2–3 Oktober',
      windowDays: ymdRange(10, 2, 10, 3),
      peakDateISO: `${year}-10-02`,
    }),
    makeEntry({
      id: 'tni',
      name: 'Dirgahayu TNI',
      motif: 'tni',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '4–6 Oktober',
      windowDays: ymdRange(10, 4, 10, 6),
      peakDateISO: `${year}-10-05`,
    }),
    makeEntry({
      id: 'dokter',
      name: 'Hari Dokter Indonesia',
      motif: 'dokter',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '23–25 Oktober',
      windowDays: ymdRange(10, 23, 10, 25),
      peakDateISO: `${year}-10-24`,
    }),
    makeEntry({
      id: 'sumpahpemuda',
      name: 'Hari Sumpah Pemuda',
      motif: 'sumpahpemuda',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '27–29 Oktober',
      windowDays: ymdRange(10, 27, 10, 29),
      peakDateISO: `${year}-10-28`,
      accentColor: '#B91C1C',
    }),
    makeEntry({
      id: 'pahlawan',
      name: 'Hari Pahlawan',
      motif: 'pahlawan',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '9–11 November',
      windowDays: ymdRange(11, 9, 11, 11),
      peakDateISO: `${year}-11-10`,
      accentColor: '#9A3412',
    }),
    makeEntry({
      id: 'guru',
      name: 'Hari Guru Nasional',
      motif: 'guru',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '24–26 November',
      windowDays: ymdRange(11, 24, 11, 26),
      peakDateISO: `${year}-11-25`,
    }),
    makeEntry({
      id: 'hariibu',
      name: 'Hari Ibu Nasional',
      motif: 'hariibu',
      priority: 2,
      category: 'nasional',
      calendarBasis: 'Masehi',
      ruleLabel: '20–22 Desember',
      windowDays: ymdRange(12, 20, 12, 22),
      peakDateISO: `${year}-12-22`,
      accentColor: '#BE185D',
      note: 'Edisi khusus Floral Tribute dengan kartu ucapan interaktif.',
    }),

    // PRIORITY 3: Ramadhan & Nuzulul Qur'an
    makeEntry({
      id: 'ramadhan',
      name: 'Bulan Suci Ramadhan',
      motif: 'ramadhan',
      priority: 3,
      category: 'keagamaan',
      calendarBasis: 'Hijriyah',
      ruleLabel: '1–30 Ramadhan (selain 17 Ramadhan)',
      windowDays: ramadhanWithoutNuzul,
      peakDateISO: findDateForHijri(year, 9, 10),
      isEstimated: true,
      note: 'Hari yang bertabrakan dengan Imlek, Nyepi, atau Idulfitri mengikuti tema Prioritas 1.',
      accentColor: '#065F46',
    }),
    makeEntry({
      id: 'nuzul',
      name: "Nuzulul Qur'an",
      motif: 'nuzul',
      bucketKey: 'nuzul',
      priority: 3,
      category: 'keagamaan',
      calendarBasis: 'Hijriyah',
      ruleLabel: '17 Ramadhan',
      windowDays: nuzulDays,
      peakDateISO: nuzulDays[0] || null,
      isEstimated: true,
      accentColor: '#047857',
    }),
  ];

  const monthlyEntries: ThemeMonthlyScheduleEntry[] = MONTH_THEMES_CONFIG.map((cfg, idx) => {
    const month = idx + 1;
    const activeDays = monthActiveDays.get(month) || [];
    const ranges = compressIsoDaysToRanges(activeDays);
    return {
      month,
      monthName: MONTH_NAMES_FULL_ID[idx],
      themeTitle: cfg.title,
      motif: cfg.motif,
      ranges,
      displayRanges: formatRangesCompact(ranges),
      totalActiveDays: activeDays.length,
      sampleDateISO: activeDays[0] || null,
      accentColor: cfg.palette.accent,
    };
  });

  return {
    year,
    hasFixedLunarTables: Boolean(IMLEK_DATES[year] && NYEPI_DATES[year] && WAISAK_DATES[year]),
    holidayEntries,
    monthlyEntries,
    timelineRuns,
  };
}

/**
 * Returns the active major holiday theme during holiday windows.
 * Outside holiday windows, automatically returns the distinct monthly theme (Januari–Desember).
 * When called with no argument and a local theme preview date is active, uses that preview date.
 */
export function getActiveHolidayTheme(dateInput?: Date): HolidayTheme {
  if (dateInput === undefined) {
    const previewIso = getThemePreviewDateISO();
    if (previewIso) {
      return evaluateHolidayTheme(parseIsoLocalDate(previewIso));
    }
    return evaluateHolidayTheme(new Date());
  }
  return evaluateHolidayTheme(dateInput);
}

function evaluateHolidayTheme(dateInput: Date): HolidayTheme {
  const year = dateInput.getFullYear();
  const month = dateInput.getMonth() + 1;
  const day = dateInput.getDate();
  const now: [number, number, number] = [year, month, day];
  const hijri = getHijriParts(dateInput);
  const paskah = getResolvedPaskahDate(year);
  const jumatAgung = paskah ? addDaysYMD(paskah, -2) : undefined;
  const kenaikanYesus = paskah ? addDaysYMD(paskah, 39) : undefined;

  const fromSpec = (
    key: keyof typeof CALENDAR_HOLIDAY_SPECS,
    options?: Parameters<typeof buildHolidayThemeFromSpec>[2]
  ): HolidayTheme | null => {
    const spec = CALENDAR_HOLIDAY_SPECS[key];
    return spec ? buildHolidayThemeFromSpec(spec, year, options) : null;
  };

  // --- PRIORITY 1: Exact Major Religious Holidays ---
  // 1. Idulfitri (2 days before – 4 days after)
  const lebaran = IDUL_FITRI_DATES[year];
  const isLebaranHijri =
    (hijri?.month === 10 && hijri.day <= 4) || (hijri?.month === 9 && hijri.day >= 29);
  if (isWithin(lebaran, now, 2, 4) || (!lebaran && isLebaranHijri)) {
    return fromSpec('idulfitri') ?? getMonthlyTheme(dateInput);
  }

  // 2. Iduladha
  const idulAdha = IDUL_ADHA_DATES[year];
  const isAdhaHijri = hijri?.month === 12 && hijri.day >= 9 && hijri.day <= 12;
  if (isWithin(idulAdha, now, 1, 2) || (!idulAdha && isAdhaHijri)) {
    return fromSpec('iduladha') ?? getMonthlyTheme(dateInput);
  }

  // 3. Hari Raya Natal (23–26 Des)
  if (month === 12 && day >= 23 && day <= 26) {
    return fromSpec('natal', { badgeOverride: `Natal ${year}` }) ?? getMonthlyTheme(dateInput);
  }

  // 4. Tahun Baru Masehi (27 Des – 3 Jan) — Dark mode biru malam + aksen emas + kembang api, variasi tiap tahun
  if ((month === 12 && day >= 27) || (month === 1 && day <= 3)) {
    const newYear = month === 12 ? year + 1 : year;
    const isEve = month === 12;
    const vIdx = getYearlyVariantIndex(newYear, 'newyear');
    const nyBgs = [
      'bg-gradient-to-r from-[#070E26] via-[#10215A] to-[#23104F]',
      'bg-gradient-to-r from-[#050814] via-[#111C42] to-[#3B2606]',
      'bg-gradient-to-r from-[#0A1128] via-[#1C2541] to-[#4A1C40]',
      'bg-gradient-to-r from-[#030712] via-[#172554] to-[#1E1B4B]',
    ];
    const nySidebars = [
      'bg-gradient-to-b from-[#070E26] via-[#131F52] to-[#1E103E]',
      'bg-gradient-to-b from-[#050814] via-[#111C42] to-[#261804]',
      'bg-gradient-to-b from-[#0A1128] via-[#1C2541] to-[#2C1026]',
      'bg-gradient-to-b from-[#030712] via-[#0F172A] to-[#1E1B4B]',
    ];
    const nyFonts = ['cinzel', 'playfair', 'cinzel', 'righteous'];
    return {
      id: `tahun-baru-${newYear}-v${vIdx}`,
      motif: 'newyear',
      yearLabel: String(newYear),
      title: isEve ? `Menyambut Tahun Baru ${newYear}` : `Selamat Tahun Baru ${newYear}`,
      subtitle: 'Semoga tahun yang baru penuh semangat, kelancaran rezeki, dan pencapaian terbaik.',
      badgeText: `Tahun Baru ${newYear}`,
      sidebarChip: `Tahun Baru ${newYear}`,
      bannerBgClass: nyBgs[vIdx],
      bannerBorderClass: 'border-amber-300/45',
      titleClass: 'text-amber-200',
      subtitleClass: 'text-blue-100/95',
      badgeClass: 'bg-amber-300/20 text-amber-100 border border-amber-300/45',
      accentGradientStyle:
        'linear-gradient(90deg, #0040C0 0%, #FBBF24 45%, #FDE68A 65%, #DC2626 100%)',
      sidebarBgClass: nySidebars[vIdx],
      sidebarActiveClass:
        'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-[#0B193D] font-bold shadow-md shadow-amber-900/30',
      sidebarActiveIconClass: 'text-[#0B193D]',
      sidebarFooterClass: 'bg-[#050814]/85 border-amber-300/20',
      sidebarSubtextClass: 'text-amber-100/80',
      loginHeroOverlayClass:
        'bg-gradient-to-t from-[#030712]/94 via-[#0A1A44]/74 to-[#1E103E]/48',
      loginCardBorderClass: 'ring-1 ring-amber-200/75',
      loginTabActiveClass: 'bg-[#0040C0] text-white',
      palette: {
        primary: '#FBBF24',
        secondary: '#60A5FA',
        tertiary: '#FDE68A',
        light: '#FEF3C7',
        accent: '#D97706',
      },
      isHoliday: true,
      variantIndex: vIdx,
      editionTag: `Edisi ${newYear}`,
      fontStyle: nyFonts[vIdx],
      riddle: {
        question: 'Apa yang punya ribuan kota, pulau, dan negara, tapi tak punya satu pun jalan raya?',
        answer: 'Peta! Seperti jaringan pengiriman TIKI yang siap menjangkau setiap titik hingga pelosok.',
        hint: 'Biasanya dibuka sebelum kirim paket jauh.',
      },
      routeCopy: buildGenericRouteCopy(
        isEve ? `Menyambut Tahun Baru ${newYear}` : `Selamat Tahun Baru ${newYear}`,
        `Edisi ${newYear}`,
        [
          nyBgs[vIdx],
          nyBgs[(vIdx + 1) % 4],
          'bg-gradient-to-r from-[#172554] via-[#312E81] to-[#4C1D95]',
          'bg-gradient-to-r from-[#082F49] via-[#0F4C81] to-[#1E1B4B]',
          'bg-gradient-to-r from-[#111827] via-[#1E293B] to-[#451A03]',
          'bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#0C4A6E]',
          'bg-gradient-to-r from-[#090F2B] via-[#312E81] to-[#78350F]',
        ],
        'border-amber-300/45',
        'Langkah baru, semangat baru, dan capaian finansial terbaik untuk PT. TIKI IRHANA BERKAH.'
      ),
    };
  }

  // 5. Tahun Baru Imlek
  if (isWithin(IMLEK_DATES[year], now, 3, 2)) {
    const vIdx = getYearlyVariantIndex(year, 'imlek');
    return {
      id: `imlek-${year}-v${vIdx}`,
      motif: 'imlek',
      yearLabel: String(year),
      title: 'Gong Xi Fa Cai — Tahun Baru Imlek',
      subtitle: 'Semoga tahun baru membawa kesehatan, keberuntungan, dan kesuksesan berlimpah.',
      badgeText: `Imlek ${year}`,
      sidebarChip: 'Imlek',
      bannerBgClass: vIdx % 2 === 0
        ? 'bg-gradient-to-r from-[#7F1D1D] via-[#B91C1C] to-[#991B1B]'
        : 'bg-gradient-to-r from-[#450A0A] via-[#991B1B] to-[#78350F]',
      bannerBorderClass: 'border-amber-300/45',
      titleClass: 'text-amber-200',
      subtitleClass: 'text-red-50/95',
      badgeClass: 'bg-amber-300/20 text-amber-100 border border-amber-200/45',
      accentGradientStyle: 'linear-gradient(90deg, #DC2626 0%, #FBBF24 50%, #DC2626 100%)',
      sidebarBgClass: 'bg-gradient-to-b from-[#991B1B] via-[#7F1D1D] to-[#450A0A]',
      sidebarActiveClass:
        'bg-gradient-to-r from-amber-400 to-yellow-300 text-red-950 font-bold shadow-md',
      sidebarActiveIconClass: 'text-red-950',
      sidebarFooterClass: 'bg-[#450A0A]/80 border-amber-300/25',
      sidebarSubtextClass: 'text-amber-100/85',
      loginHeroOverlayClass:
        'bg-gradient-to-t from-[#450A0A]/92 via-[#991B1B]/72 to-[#7F1D1D]/45',
      loginCardBorderClass: 'ring-1 ring-amber-300/60',
      loginTabActiveClass: 'bg-[#B91C1C] text-white',
      palette: {
        primary: '#FBBF24',
        secondary: '#FCA5A5',
        tertiary: '#FEF3C7',
        light: '#FFFFFF',
        accent: '#DC2626',
      },
      isHoliday: true,
      variantIndex: vIdx,
      editionTag: `Edisi ${year}`,
      routeCopy: buildGenericRouteCopy(
        'Gong Xi Fa Cai — Tahun Baru Imlek',
        'Imlek',
        [
          'bg-gradient-to-r from-[#7F1D1D] via-[#B91C1C] to-[#991B1B]',
          'bg-gradient-to-r from-[#991B1B] via-[#DC2626] to-[#7F1D1D]',
          'bg-gradient-to-r from-[#450A0A] via-[#991B1B] to-[#78350F]',
          'bg-gradient-to-r from-[#B91C1C] via-[#991B1B] to-[#450A0A]',
          'bg-gradient-to-r from-[#450A0A] via-[#7F1D1D] to-[#991B1B]',
          'bg-gradient-to-r from-[#991B1B] via-[#B91C1C] to-[#92400E]',
          'bg-gradient-to-r from-[#7F1D1D] via-[#92400E] to-[#450A0A]',
        ],
        'border-amber-300/45',
        'Keberuntungan, kesehatan, dan kemakmuran berlimpah untuk kita semua.'
      ),
    };
  }

  // 6. Hari Suci Nyepi
  if (isWithin(NYEPI_DATES[year], now, 1, 1)) {
    return fromSpec('nyepi') ?? getMonthlyTheme(dateInput);
  }

  // 7. Wafat Yesus Kristus (Jumat Agung = Paskah - 2, H-1 s.d. H+1)
  if (isWithin(jumatAgung, now, 1, 1)) {
    return fromSpec('jumatagung') ?? getMonthlyTheme(dateInput);
  }

  // 8. Hari Raya Paskah (H-1 s.d. H+1)
  if (isWithin(paskah, now, 1, 1)) {
    return fromSpec('paskah') ?? getMonthlyTheme(dateInput);
  }

  // 9. Kenaikan Yesus Kristus (Paskah + 39, H-1 s.d. H+1)
  if (isWithin(kenaikanYesus, now, 1, 1)) {
    return fromSpec('kenaikan') ?? getMonthlyTheme(dateInput);
  }

  // 10. Hari Raya Waisak
  if (isWithin(WAISAK_DATES[year], now, 1, 1)) {
    const vIdx = getYearlyVariantIndex(year, 'waisak');
    return {
      id: `waisak-${year}-v${vIdx}`,
      motif: 'waisak',
      yearLabel: String(year),
      title: 'Selamat Hari Raya Waisak',
      subtitle: 'Semoga kebijaksanaan, cinta kasih, dan kedamaian senantiasa menyinari langkah kita.',
      badgeText: `Waisak ${year}`,
      sidebarChip: 'Waisak',
      bannerBgClass: vIdx % 2 === 0
        ? 'bg-gradient-to-r from-[#78350F] via-[#B45309] to-[#92400E]'
        : 'bg-gradient-to-r from-[#451A03] via-[#92400E] to-[#B45309]',
      bannerBorderClass: 'border-amber-200/45',
      titleClass: 'text-amber-100',
      subtitleClass: 'text-amber-50/95',
      badgeClass: 'bg-white/15 text-amber-50 border border-amber-100/35',
      accentGradientStyle: 'linear-gradient(90deg, #D97706 0%, #FDE68A 50%, #D97706 100%)',
      sidebarBgClass: 'bg-gradient-to-b from-[#92400E] via-[#78350F] to-[#451A03]',
      sidebarActiveClass:
        'bg-gradient-to-r from-amber-200 to-yellow-100 text-amber-950 font-bold shadow-md',
      sidebarActiveIconClass: 'text-amber-950',
      sidebarFooterClass: 'bg-[#451A03]/80 border-amber-200/20',
      sidebarSubtextClass: 'text-amber-100/85',
      loginHeroOverlayClass:
        'bg-gradient-to-t from-[#451A03]/92 via-[#78350F]/72 to-[#B45309]/45',
      loginCardBorderClass: 'ring-1 ring-amber-200/70',
      loginTabActiveClass: 'bg-[#B45309] text-white',
      palette: {
        primary: '#FDE68A',
        secondary: '#FBBF24',
        tertiary: '#FEF3C7',
        light: '#FFFFFF',
        accent: '#B45309',
      },
      isHoliday: true,
      variantIndex: vIdx,
      editionTag: `Edisi ${year}`,
      routeCopy: buildGenericRouteCopy(
        'Selamat Hari Raya Waisak',
        'Waisak',
        [
          'bg-gradient-to-r from-[#78350F] via-[#B45309] to-[#92400E]',
          'bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#78350F]',
          'bg-gradient-to-r from-[#451A03] via-[#92400E] to-[#78350F]',
          'bg-gradient-to-r from-[#B45309] via-[#92400E] to-[#451A03]',
          'bg-gradient-to-r from-[#451A03] via-[#78350F] to-[#92400E]',
          'bg-gradient-to-r from-[#92400E] via-[#B45309] to-[#78350F]',
          'bg-gradient-to-r from-[#451A03] via-[#B45309] to-[#78350F]',
        ],
        'border-amber-200/40',
        'Cahaya kebijaksanaan dan kedamaian untuk seluruh makhluk.'
      ),
    };
  }

  // 11. Hari Besar Islam lainnya (Tahun Baru Islam H-1 s.d. H+1, Maulid, Isra Mikraj)
  const tomorrowHijri = getHijriParts(new Date(year, month - 1, day + 1));
  if ((hijri?.month === 1 && hijri.day <= 2) || (tomorrowHijri?.month === 1 && tomorrowHijri.day === 1)) {
    return fromSpec('muharram') ?? getMonthlyTheme(dateInput);
  }
  if (hijri?.month === 3 && hijri.day >= 11 && hijri.day <= 13) {
    return fromSpec('maulid') ?? getMonthlyTheme(dateInput);
  }
  if (hijri?.month === 7 && hijri.day >= 26 && hijri.day <= 28) {
    return fromSpec('isramikraj') ?? getMonthlyTheme(dateInput);
  }

  // --- PRIORITY 2: Fixed National & International Holidays (incl. 1 September HUT TIKI!) ---
  // Januari
  if (month === 1 && day >= 9 && day <= 11) return fromSpec('tritura') ?? getMonthlyTheme(dateInput);
  if (month === 1 && day >= 14 && day <= 16) return fromSpec('darmasamudra') ?? getMonthlyTheme(dateInput);
  if (month === 1 && day >= 24 && day <= 26) return fromSpec('gizi') ?? getMonthlyTheme(dateInput);

  // Februari
  if (month === 2 && day >= 8 && day <= 10) return fromSpec('pers') ?? getMonthlyTheme(dateInput);
  if (month === 2 && day >= 13 && day <= 15) return fromSpec('valentine') ?? getMonthlyTheme(dateInput);
  if (month === 2 && day >= 19 && day <= 21) return fromSpec('pekerja') ?? getMonthlyTheme(dateInput);
  if (month === 2 && day >= 27) return fromSpec('gizi', { badgeOverride: '28 Februari · Hari Gizi', chipOverride: 'Hari Gizi Nasional' }) ?? getMonthlyTheme(dateInput);

  // April
  if (month === 4 && day >= 20 && day <= 22) return fromSpec('kartini') ?? getMonthlyTheme(dateInput);

  // Mei
  if ((month === 4 && day === 30) || (month === 5 && day <= 2)) return fromSpec('buruh') ?? getMonthlyTheme(dateInput);
  if (month === 5 && day >= 16 && day <= 18) return fromSpec('buku') ?? getMonthlyTheme(dateInput);
  if (month === 5 && day >= 19 && day <= 21) return fromSpec('kebangkitan') ?? getMonthlyTheme(dateInput);
  if (month === 5 && day >= 28 && day <= 30) return fromSpec('lansia') ?? getMonthlyTheme(dateInput);

  // Juni
  if ((month === 5 && day === 31) || (month === 6 && day <= 2)) return fromSpec('pancasila') ?? getMonthlyTheme(dateInput);
  if (month === 6 && day >= 3 && day <= 4) return fromSpec('pasarmodal') ?? getMonthlyTheme(dateInput);
  if (month === 6 && day >= 23 && day <= 25) return fromSpec('bidan') ?? getMonthlyTheme(dateInput);
  if (month === 6 && day >= 28 && day <= 30) return fromSpec('keluarga') ?? getMonthlyTheme(dateInput);

  // Juli
  if (month === 7 && day >= 21 && day <= 23) return fromSpec('kejaksaan') ?? getMonthlyTheme(dateInput);

  // Agustus (HUT TIKI Nasional H-10 s/d H+10: 22 Agu – 11 Sep; HUT RI H-10 s/d H+10: 7–27 Agu)
  if ((month === 8 && day >= 22) || (month === 9 && day <= 11)) {
    const tikiAge = Math.max(1, year - 1970);
    const officialTagline = HUT_TIKI_YEARLY_THEMES[year];
    return (
      fromSpec('hut_tiki', {
        titleOverride: officialTagline
          ? `HUT TIKI ke-${tikiAge} — "${officialTagline}"`
          : `Dirgahayu TIKI ke-${tikiAge}`,
        badgeOverride: `1 Sep · HUT TIKI ke-${tikiAge}`,
        chipOverride: `HUT TIKI ke-${tikiAge}`,
        yearLabelOverride: `${tikiAge}th`,
      }) ?? getMonthlyTheme(dateInput)
    );
  }
  if (month === 8 && day >= 9 && day <= 11) return fromSpec('veteran') ?? getMonthlyTheme(dateInput);
  if (month === 8 && day >= 13 && day <= 15) return fromSpec('pramuka') ?? getMonthlyTheme(dateInput);
  if (month === 8 && day >= 7 && day <= 27) {
    const riAge = year - 1945;
    const vIdx = getYearlyVariantIndex(year, 'hutri');
    const hutBgs = [
      'bg-gradient-to-r from-[#B91C1C] via-[#991B1B] to-[#7F1D1D]',
      'bg-gradient-to-r from-[#991B1B] via-[#DC2626] to-[#450A0A]',
      'bg-gradient-to-r from-[#DC2626] via-[#B91C1C] to-[#7F1D1D]',
      'bg-gradient-to-r from-[#7F1D1D] via-[#B91C1C] to-[#991B1B]',
    ];
    return {
      id: `hut-ri-${year}-v${vIdx}`,
      motif: 'hutri',
      yearLabel: `ke-${riAge}`,
      title: `Dirgahayu Republik Indonesia ke-${riAge}`,
      subtitle: 'Merdeka! Mari terus berkarya dan melayani sepenuh hati untuk kemajuan bersama.',
      badgeText: `17 Agustus · RI ke-${riAge}`,
      sidebarChip: `HUT RI ke-${riAge}`,
      bannerBgClass: hutBgs[vIdx],
      bannerBorderClass: 'border-white/35',
      titleClass: 'text-white',
      subtitleClass: 'text-red-50/95',
      badgeClass: 'bg-white/20 text-white border border-white/40',
      accentGradientStyle:
        'linear-gradient(90deg, #DC2626 0%, #DC2626 49%, #FFFFFF 50%, #FFFFFF 100%)',
      sidebarBgClass: 'bg-gradient-to-b from-[#991B1B] via-[#7F1D1D] to-[#450A0A]',
      sidebarActiveClass: 'bg-white text-[#991B1B] font-bold shadow-md',
      sidebarActiveIconClass: 'text-[#DC2626]',
      sidebarFooterClass: 'bg-[#450A0A]/80 border-white/20',
      sidebarSubtextClass: 'text-red-100/85',
      loginHeroOverlayClass:
        'bg-gradient-to-t from-[#450A0A]/92 via-[#991B1B]/70 to-[#DC2626]/42',
      loginCardBorderClass: 'ring-1 ring-red-200/80',
      loginTabActiveClass: 'bg-[#DC2626] text-white',
      palette: {
        primary: '#FFFFFF',
        secondary: '#FDE68A',
        tertiary: '#FCA5A5',
        light: '#FFFFFF',
        accent: '#DC2626',
      },
      isHoliday: true,
      variantIndex: vIdx,
      editionTag: `ke-${riAge}`,
      routeCopy: buildGenericRouteCopy(
        `Dirgahayu RI ke-${riAge}`,
        `17 Agustus`,
        [
          hutBgs[vIdx],
          'bg-gradient-to-r from-[#991B1B] via-[#B91C1C] to-[#450A0A]',
          'bg-gradient-to-r from-[#7F1D1D] via-[#991B1B] to-[#1E3A8A]',
          'bg-gradient-to-r from-[#DC2626] via-[#991B1B] to-[#7F1D1D]',
          'bg-gradient-to-r from-[#450A0A] via-[#7F1D1D] to-[#991B1B]',
          'bg-gradient-to-r from-[#991B1B] via-[#DC2626] to-[#991B1B]',
          'bg-gradient-to-r from-[#7F1D1D] via-[#B91C1C] to-[#450A0A]',
        ],
        'border-white/35',
        'Merdeka! Bersatu, melayani sepenuh hati, dan terus melangkah maju.'
      ),
    };
  }

  // September — HUT TIKI Nasional (berdiri 1 Sep 1970) sudah ditangani di atas (22 Agu – 11 Sep, H-10 s/d H+10).
  if (month === 9 && day >= 16 && day <= 18) return fromSpec('pmi') ?? getMonthlyTheme(dateInput);
  if (month === 9 && day >= 23 && day <= 25) return fromSpec('tani') ?? getMonthlyTheme(dateInput);

  // Oktober
  if ((month === 9 && day === 30) || (month === 10 && day === 1)) return fromSpec('kesaktian') ?? getMonthlyTheme(dateInput);
  if (month === 10 && day >= 2 && day <= 3) return fromSpec('batik') ?? getMonthlyTheme(dateInput);
  if (month === 10 && day >= 4 && day <= 6) return fromSpec('tni') ?? getMonthlyTheme(dateInput);
  if (month === 10 && day >= 23 && day <= 25) return fromSpec('dokter') ?? getMonthlyTheme(dateInput);
  if (month === 10 && day >= 27 && day <= 29) {
    const vIdx = getYearlyVariantIndex(year, 'sumpahpemuda');
    return {
      id: `sumpah-pemuda-${year}-v${vIdx}`,
      motif: 'sumpahpemuda',
      yearLabel: String(year),
      title: 'Selamat Hari Sumpah Pemuda',
      subtitle: 'Satu Nusa, Satu Bangsa, Satu Bahasa — semangat bersatu untuk terus maju.',
      badgeText: `28 Oktober ${year}`,
      sidebarChip: 'Sumpah Pemuda',
      bannerBgClass: vIdx % 2 === 0
        ? 'bg-gradient-to-r from-[#7F1D1D] via-[#991B1B] to-[#1E3A8A]'
        : 'bg-gradient-to-r from-[#1E3A8A] via-[#7F1D1D] to-[#B45309]',
      bannerBorderClass: 'border-amber-300/40',
      titleClass: 'text-amber-200',
      subtitleClass: 'text-red-50/95',
      badgeClass: 'bg-white/15 text-white border border-white/30',
      accentGradientStyle: 'linear-gradient(90deg, #DC2626 0%, #FBBF24 50%, #1D4ED8 100%)',
      sidebarBgClass: 'bg-gradient-to-b from-[#7F1D1D] via-[#450A0A] to-[#1E1B4B]',
      sidebarActiveClass: 'bg-amber-300 text-slate-950 font-bold shadow-md',
      sidebarActiveIconClass: 'text-slate-950',
      sidebarFooterClass: 'bg-[#0F172A]/80 border-amber-200/20',
      sidebarSubtextClass: 'text-red-100/85',
      loginHeroOverlayClass:
        'bg-gradient-to-t from-[#1E1B4B]/92 via-[#7F1D1D]/70 to-[#1E3A8A]/45',
      loginCardBorderClass: 'ring-1 ring-amber-200/70',
      loginTabActiveClass: 'bg-[#991B1B] text-white',
      palette: {
        primary: '#FDE68A',
        secondary: '#FCA5A5',
        tertiary: '#93C5FD',
        light: '#FFFFFF',
        accent: '#DC2626',
      },
      isHoliday: true,
      variantIndex: vIdx,
      editionTag: `Edisi ${year}`,
      routeCopy: buildGenericRouteCopy(
        'Selamat Hari Sumpah Pemuda',
        '28 Oktober',
        [
          'bg-gradient-to-r from-[#7F1D1D] via-[#991B1B] to-[#1E3A8A]',
          'bg-gradient-to-r from-[#991B1B] via-[#7F1D1D] to-[#1E1B4B]',
          'bg-gradient-to-r from-[#1E3A8A] via-[#7F1D1D] to-[#450A0A]',
          'bg-gradient-to-r from-[#7F1D1D] via-[#1E3A8A] to-[#0F172A]',
          'bg-gradient-to-r from-[#450A0A] via-[#7F1D1D] to-[#1E1B4B]',
          'bg-gradient-to-r from-[#991B1B] via-[#1E3A8A] to-[#312E81]',
          'bg-gradient-to-r from-[#450A0A] via-[#991B1B] to-[#1E3A8A]',
        ],
        'border-amber-300/35',
        'Satu semangat, satu karya, melangkah bersama memajukan bangsa.'
      ),
    };
  }

  // November
  if (month === 11 && day >= 9 && day <= 11) {
    const vIdx = getYearlyVariantIndex(year, 'pahlawan');
    return {
      id: `hari-pahlawan-${year}-v${vIdx}`,
      motif: 'pahlawan',
      yearLabel: String(year),
      title: 'Selamat Hari Pahlawan',
      subtitle: 'Mengenang jasa para pahlawan dan meneruskan semangat pengabdian dalam berkarya.',
      badgeText: `10 November ${year}`,
      sidebarChip: 'Hari Pahlawan',
      bannerBgClass: vIdx % 2 === 0
        ? 'bg-gradient-to-r from-[#451A03] via-[#9A3412] to-[#7F1D1D]'
        : 'bg-gradient-to-r from-[#1C1917] via-[#7C2D12] to-[#991B1B]',
      bannerBorderClass: 'border-amber-300/40',
      titleClass: 'text-amber-200',
      subtitleClass: 'text-amber-50/95',
      badgeClass: 'bg-amber-300/20 text-amber-100 border border-amber-200/35',
      accentGradientStyle: 'linear-gradient(90deg, #B45309 0%, #FBBF24 50%, #DC2626 100%)',
      sidebarBgClass: 'bg-gradient-to-b from-[#7C2D12] via-[#451A03] to-[#1C1917]',
      sidebarActiveClass: 'bg-amber-300 text-amber-950 font-bold shadow-md',
      sidebarActiveIconClass: 'text-amber-950',
      sidebarFooterClass: 'bg-[#1C1917]/80 border-amber-300/20',
      sidebarSubtextClass: 'text-amber-100/85',
      loginHeroOverlayClass:
        'bg-gradient-to-t from-[#1C1917]/92 via-[#7C2D12]/70 to-[#9A3412]/40',
      loginCardBorderClass: 'ring-1 ring-amber-200/70',
      loginTabActiveClass: 'bg-[#9A3412] text-white',
      palette: {
        primary: '#FBBF24',
        secondary: '#FB923C',
        tertiary: '#FCA5A5',
        light: '#FEF3C7',
        accent: '#DC2626',
      },
      isHoliday: true,
      variantIndex: vIdx,
      editionTag: `Edisi ${year}`,
      routeCopy: buildGenericRouteCopy(
        'Selamat Hari Pahlawan',
        '10 November',
        [
          'bg-gradient-to-r from-[#451A03] via-[#9A3412] to-[#7F1D1D]',
          'bg-gradient-to-r from-[#7C2D12] via-[#B45309] to-[#451A03]',
          'bg-gradient-to-r from-[#1C1917] via-[#7F1D1D] to-[#9A3412]',
          'bg-gradient-to-r from-[#9A3412] via-[#7C2D12] to-[#1C1917]',
          'bg-gradient-to-r from-[#1C1917] via-[#451A03] to-[#7F1D1D]',
          'bg-gradient-to-r from-[#7C2D12] via-[#9A3412] to-[#451A03]',
          'bg-gradient-to-r from-[#451A03] via-[#7F1D1D] to-[#1C1917]',
        ],
        'border-amber-300/40',
        'Meneruskan semangat juang dan dedikasi terbaik dalam berkarya.'
      ),
    };
  }
  if (month === 11 && day >= 24 && day <= 26) return fromSpec('guru') ?? getMonthlyTheme(dateInput);

  // Desember — Hari Ibu Nasional (20–22 Des)
  if (month === 12 && day >= 20 && day <= 22) {
    const vIdx = getYearlyVariantIndex(year, 'hariibu');
    return {
      id: `hari-ibu-${year}-v${vIdx}`,
      motif: 'hariibu',
      yearLabel: String(year),
      title: 'Selamat Hari Ibu',
      subtitle: 'Untuk doa yang tak pernah putus, langkah kuat, dan kasih tulus tanpa batas dari setiap ibu hebat.',
      badgeText: `Hari Ibu Nasional ${year}`,
      sidebarChip: 'Hari Ibu · 22 Des',
      bannerBgClass: vIdx % 2 === 0
        ? 'bg-gradient-to-br from-[#4C0519] via-[#9D174D] to-[#701A75]'
        : 'bg-gradient-to-br from-[#500724] via-[#BE123C] to-[#831843]',
      bannerBorderClass: 'border-rose-200/45',
      titleClass: 'text-rose-100',
      subtitleClass: 'text-rose-50/95',
      badgeClass: 'bg-white/15 text-rose-50 border border-rose-200/45',
      accentGradientStyle: 'linear-gradient(90deg, #F9A8D4 0%, #FDE68A 50%, #F472B6 100%)',
      sidebarBgClass: 'bg-gradient-to-b from-[#831843] via-[#6D1339] to-[#4C0519]',
      sidebarActiveClass:
        'bg-gradient-to-r from-rose-100 to-amber-50 text-rose-950 font-bold shadow-md',
      sidebarActiveIconClass: 'text-rose-900',
      sidebarFooterClass: 'bg-[#4C0519]/85 border-rose-200/20',
      sidebarSubtextClass: 'text-rose-100/85',
      loginHeroOverlayClass:
        'bg-gradient-to-t from-[#4C0519]/92 via-[#831843]/72 to-[#9D174D]/42',
      loginCardBorderClass: 'ring-1 ring-rose-200/70',
      loginTabActiveClass: 'bg-[#9D174D] text-white',
      palette: {
        primary: '#FBCFE8',
        secondary: '#FDE68A',
        tertiary: '#F472B6',
        light: '#FFFBEB',
        accent: '#BE185D',
      },
      isHoliday: true,
      variantIndex: vIdx,
      editionTag: `Floral Tribute ${year}`,
      routeCopy: buildGenericRouteCopy(
        'Selamat Hari Ibu',
        'Hari Ibu Nasional',
        [
          'bg-gradient-to-br from-[#4C0519] via-[#9D174D] to-[#701A75]',
          'bg-gradient-to-br from-[#500724] via-[#BE185D] to-[#831843]',
          'bg-gradient-to-br from-[#701A75] via-[#9D174D] to-[#4C0519]',
          'bg-gradient-to-br from-[#831843] via-[#BE123C] to-[#500724]',
          'bg-gradient-to-br from-[#4C0519] via-[#831843] to-[#9D174D]',
          'bg-gradient-to-br from-[#9D174D] via-[#701A75] to-[#4C0519]',
          'bg-gradient-to-br from-[#500724] via-[#9D174D] to-[#BE185D]',
        ],
        'border-rose-200/45',
        'Apresiasi setinggi-tingginya untuk cinta, ketangguhan, dan doa para ibu.'
      ),
    };
  }

  // --- PRIORITY 3: Full 1-Month Ramadhan split into Awal Ramadhan, Selama Ramadhan, and Nuzulul Qur'an ---
  if (hijri?.month === 9 && hijri.day >= 1 && hijri.day <= 30) {
    const isAwal = hijri.day <= 3;
    const isNuzul = hijri.day === 17;
    const base = fromSpec('ramadhan', {
      titleOverride: isNuzul
        ? "Memperingati Nuzulul Qur'an — Cahaya Petunjuk"
        : isAwal
          ? 'Selamat Menunaikan Ibadah Puasa — Awal Ramadhan'
          : `Marhaban ya Ramadhan (${hijri.day} Ramadhan)`,
      badgeOverride: isNuzul
        ? "17 Ramadhan · Nuzulul Qur'an"
        : isAwal
          ? `Awal Ramadhan · Hari ke-${hijri.day}`
          : `Ramadhan Hari ke-${hijri.day}`,
      chipOverride: isNuzul ? "Nuzulul Qur'an" : isAwal ? 'Awal Ramadhan' : 'Ramadhan',
    });

    if (!base) return getMonthlyTheme(dateInput);

    if (isNuzul) {
      return {
        ...base,
        id: 'nuzulul_quran',
        editionTag: `Nuzulul Qur'an ${year}`,
        subtitle: "Malam turunnya Al-Qur'an sebagai cahaya petunjuk, keberkahan, dan kedamaian bagi seluruh alam.",
        sidebarBgClass: 'bg-gradient-to-b from-[#0A1931] via-[#1E3A8A] to-[#312E81]',
        sidebarFooterClass: 'border-amber-200/25 bg-[#071124]/85',
        sidebarActiveClass: 'bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 font-bold',
        sidebarActiveIconClass: 'text-slate-950',
        bannerBgClass: 'bg-gradient-to-r from-[#0A1931] via-[#1E3A8A] to-[#312E81]',
        bannerBorderClass: 'border-amber-300/50',
        accentGradientStyle: 'linear-gradient(90deg, #FDE047, #F59E0B, #60A5FA)',
        palette: {
          primary: '#FDE047',
          secondary: '#93C5FD',
          tertiary: '#F59E0B',
          light: '#FEFCE8',
          accent: '#1E3A8A',
        },
        routeCopy: buildGenericRouteCopy(
          "Memperingati Nuzulul Qur'an",
          "17 Ramadhan · Nuzulul Qur'an",
          [
            'bg-gradient-to-r from-[#0A1931] via-[#1E3A8A] to-[#312E81]',
            'bg-gradient-to-r from-[#0B1D3A] via-[#1D4ED8] to-[#1E1B4B]',
            'bg-gradient-to-r from-[#1E1B4B] via-[#1E3A8A] to-[#0A1931]',
            'bg-gradient-to-r from-[#0A1931] via-[#312E81] to-[#1E40AF]',
            'bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#3730A3]',
            'bg-gradient-to-r from-[#1E3A8A] via-[#0A1931] to-[#312E81]',
            'bg-gradient-to-r from-[#0C1D42] via-[#1E40AF] to-[#1E1B4B]',
          ],
          'border-amber-300/50',
          "Memaknai malam turunnya Al-Qur'an dengan ketenangan, keikhlasan, dan integritas."
        ),
      };
    }

    if (isAwal) {
      return {
        ...base,
        id: 'ramadhan_awal',
        editionTag: `Awal Ramadhan ${year}`,
        subtitle: 'Menyambut fajar bulan suci dengan hati bersih, niat tulus, dan semangat berbagi.',
        sidebarBgClass: 'bg-gradient-to-b from-[#0F3D3E] via-[#115E59] to-[#78350F]',
        sidebarFooterClass: 'border-amber-200/25 bg-[#092829]/85',
        sidebarActiveClass: 'bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 text-slate-950 font-bold',
        sidebarActiveIconClass: 'text-slate-950',
        bannerBgClass: 'bg-gradient-to-r from-[#0F3D3E] via-[#115E59] to-[#92400E]',
        bannerBorderClass: 'border-amber-200/45',
        accentGradientStyle: 'linear-gradient(90deg, #FCD34D, #F59E0B, #2DD4BF)',
        palette: {
          primary: '#FCD34D',
          secondary: '#5EEAD4',
          tertiary: '#FB923C',
          light: '#FFFBEB',
          accent: '#0F766E',
        },
        routeCopy: buildGenericRouteCopy(
          'Selamat Datang Ramadhan Kareem',
          `Awal Ramadhan · Hari ke-${hijri.day}`,
          [
            'bg-gradient-to-r from-[#0F3D3E] via-[#115E59] to-[#92400E]',
            'bg-gradient-to-r from-[#134E4A] via-[#0F766E] to-[#78350F]',
            'bg-gradient-to-r from-[#0F3D3E] via-[#0D9488] to-[#92400E]',
            'bg-gradient-to-r from-[#78350F] via-[#0F766E] to-[#0F3D3E]',
            'bg-gradient-to-r from-[#0D3B3E] via-[#115E59] to-[#B45309]',
            'bg-gradient-to-r from-[#115E59] via-[#0F3D3E] to-[#78350F]',
            'bg-gradient-to-r from-[#0F3D3E] via-[#0F766E] to-[#9A3412]',
          ],
          'border-amber-200/45',
          'Menyambut bulan penuh ampunan dan berkah dari Kota Palu.'
        ),
      };
    }

    return {
      ...base,
      id: 'ramadhan_mid',
      editionTag: `Ramadhan ${year}`,
      sidebarBgClass: 'bg-gradient-to-b from-[#062C30] via-[#0B4F4A] to-[#1E1B4B]',
      sidebarFooterClass: 'border-amber-200/20 bg-[#041D20]/85',
      sidebarActiveClass: 'bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-bold',
      sidebarActiveIconClass: 'text-slate-950',
      bannerBgClass: 'bg-gradient-to-r from-[#062C30] via-[#0B4F4A] to-[#1E1B4B]',
      bannerBorderClass: 'border-emerald-300/40',
    };
  }

  return getMonthlyTheme(dateInput);
}
