import { useEffect, useState } from 'react';

export type OfficialLogoMotif = 'hut_tiki' | 'hutri';

export interface OfficialAnniversaryRecord {
  motif: OfficialLogoMotif;
  year: number;
  age: number;
  officialStatus: 'verified' | 'awaiting_release';
  officialTheme: string;
  officialTagline: string;
  designerNote?: string;
  visualSpec: string;
  officialPalette: string[];
  officialLogoUrl?: string;
  officialSourceUrl: string;
  officialSourceLabel: string;
  guidelinesNote: string;
  isLive?: boolean;
  fetchedAt?: string;
  expiresAt?: number;
}

export const OFFICIAL_LOGO_EVENT = 'tiki:official-logo-auto-updated';
const AUTO_CACHE_KEY = 'tiki:anniversary-auto:v2';
const VERIFIED_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const PENDING_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours auto re-check

const BUILTIN_VERIFIED_RECORDS: Record<string, OfficialAnniversaryRecord> = {
  'hut_tiki:2024': {
    motif: 'hut_tiki',
    year: 2024,
    age: 54,
    officialStatus: 'verified',
    officialTheme: 'Menyala Sobatku!',
    officialTagline: 'Menyala Sobatku!',
    visualSpec:
      'Angka 54 ekspresif penuh semangat dalam palet biru-merah-kuning khas TIKI Nasional.',
    officialPalette: ['#002B7F', '#0040C0', '#DC2626', '#FBBF24'],
    officialSourceUrl: 'https://www.tiki.id/',
    officialSourceLabel: 'tiki.id · HUT ke-54 TIKI',
    guidelinesNote:
      'Mengikuti ketentuan korporat TIKI Nasional dengan zona aman kontras bersih.',
  },
  'hut_tiki:2025': {
    motif: 'hut_tiki',
    year: 2025,
    age: 55,
    officialStatus: 'verified',
    officialTheme: 'Ngirim Tanpa Skip',
    officialTagline: 'Ngirim Tanpa Skip, Berbagi Tanpa Skip',
    visualSpec:
      'Angka 55 bergaya pixel-art warna-warni dinamis yang merepresentasikan transformasi digital & ragam layanan TIKI.',
    officialPalette: ['#0040C0', '#DC2626', '#FBBF24', '#10B981'],
    officialSourceUrl: 'https://www.tiki.id/',
    officialSourceLabel: 'tiki.id · HUT ke-55 TIKI',
    guidelinesNote:
      'Gunakan zona aman kontras bersih di sekitar logo TIKI & angka perayaan tanpa mengubah proporsi.',
  },
  'hut_tiki:2026': {
    motif: 'hut_tiki',
    year: 2026,
    age: 56,
    officialStatus: 'verified',
    officialTheme: '#TERU56ASSS',
    officialTagline: '#TERU56ASSS — Terus Melaju Tanpa Batas',
    visualSpec:
      'Angka 56 menyatu ekspresif dengan akselerasi garis dinamis dalam palet biru-merah korporat TIKI Nasional.',
    officialPalette: ['#002B7F', '#0040C0', '#DC2626', '#F59E0B'],
    officialSourceUrl: 'https://www.tiki.id/',
    officialSourceLabel: 'tiki.id · HUT ke-56 TIKI',
    guidelinesNote:
      'Pertahankan identitas biru tua (#002B7F) & merah (#DC2626) TIKI Nasional dengan kontras teks tinggi.',
  },
  'hutri:2024': {
    motif: 'hutri',
    year: 2024,
    age: 79,
    officialStatus: 'verified',
    officialTheme: 'Nusantara Baru Indonesia Maju',
    officialTagline: 'Nusantara Baru, Indonesia Maju',
    visualSpec:
      'Angka 79 berujung tumpul melambangkan kesinambungan dan kemajuan bersama sesuai pedoman Kemensetneg.',
    officialPalette: ['#C8102E', '#DC2626', '#FFFFFF', '#7F1D1D'],
    officialSourceUrl: 'https://www.setneg.go.id/',
    officialSourceLabel: 'Kemensetneg · HUT RI ke-79',
    guidelinesNote:
      'Sesuai pedoman Kemensetneg: jaga proporsi dan warna Merah-Putih resmi tanpa distorsi.',
  },
  'hutri:2025': {
    motif: 'hutri',
    year: 2025,
    age: 80,
    officialStatus: 'verified',
    officialTheme: 'Bersatu, Berdaulat, Rakyat Sejahtera, Indonesia Maju',
    officialTagline: 'Bersatu Berdaulat, Rakyat Sejahtera, Indonesia Maju',
    designerNote: 'Karya Bram Patria Yoshugi.',
    visualSpec:
      'Angka 80 tegas, lugas, dan dinamis bernuansa Merah-Putih sesuai pedoman identitas visual Kemensetneg.',
    officialPalette: ['#C8102E', '#DC2626', '#FFFFFF', '#7F1D1D'],
    officialSourceUrl: 'https://www.setneg.go.id/',
    officialSourceLabel: 'Kemensetneg · HUT RI ke-80',
    guidelinesNote:
      'Sesuai pedoman Kemensetneg: dilarang mengubah proporsi, warna pokok Merah-Putih, atau menumpuk bayangan berlebih.',
  },
  'hutri:2026': {
    motif: 'hutri',
    year: 2026,
    age: 81,
    officialStatus: 'verified',
    officialTheme: 'Indonesia Berdaulat, Adil, dan Makmur',
    officialTagline: 'Indonesia Berdaulat, Adil, dan Makmur',
    designerNote: 'Karya Fajar Novario (polling publik Kemensetneg 44,73%).',
    visualSpec:
      'Angka 8 bersilang/terhubung ke angka 1 terinspirasi eksplorasi motif tradisional Nusantara sebagai simbol gotong royong.',
    officialPalette: ['#C8102E', '#991B1B', '#FFFFFF', '#FDE68A'],
    officialSourceUrl: 'https://logohutri.istanapresiden.go.id/81',
    officialSourceLabel: 'logohutri.istanapresiden.go.id/81',
    guidelinesNote:
      'Gunakan file resmi Kemensetneg pada zona aman bersih tanpa distorsi maupun perubahan warna resmi.',
  },
};

const memCache = new Map<string, OfficialAnniversaryRecord>();
const inflightRequests = new Map<string, Promise<OfficialAnniversaryRecord>>();

function readCacheMap(): Record<string, OfficialAnniversaryRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(AUTO_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, OfficialAnniversaryRecord>)
      : {};
  } catch {
    return {};
  }
}

function writeCacheEntry(key: string, record: OfficialAnniversaryRecord): void {
  memCache.set(key, record);
  if (typeof window === 'undefined') return;
  try {
    const map = readCacheMap();
    map[key] = record;
    window.localStorage.setItem(AUTO_CACHE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(OFFICIAL_LOGO_EVENT, { detail: { key } }));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function isAnniversaryLogoMotif(motif: string | undefined): motif is OfficialLogoMotif {
  return motif === 'hut_tiki' || motif === 'hutri';
}

export function resolveYearFromThemeLabel(motif: OfficialLogoMotif, yearLabel?: string): number {
  const digits = (yearLabel || '').match(/\d+/);
  if (digits) {
    const n = Number(digits[0]);
    if (n >= 1970 && n <= 2200) return n;
    if (motif === 'hut_tiki' && n >= 1 && n <= 200) return 1970 + n;
    if (motif === 'hutri' && n >= 1 && n <= 250) return 1945 + n;
  }
  return new Date().getFullYear();
}

export function getAnniversaryRecord(
  motif: OfficialLogoMotif,
  year: number
): OfficialAnniversaryRecord {
  const safeYear = Number.isFinite(year) && year >= 1970 ? Math.floor(year) : new Date().getFullYear();
  const key = `${motif}:${safeYear}`;

  const builtin = BUILTIN_VERIFIED_RECORDS[key];
  if (builtin) return builtin;

  const inMem = memCache.get(key);
  if (inMem) return inMem;

  const stored = readCacheMap()[key];
  if (stored && stored.motif === motif && stored.year === safeYear) {
    memCache.set(key, stored);
    return stored;
  }

  if (motif === 'hut_tiki') {
    const age = Math.max(1, safeYear - 1970);
    return {
      motif: 'hut_tiki',
      year: safeYear,
      age,
      officialStatus: 'awaiting_release',
      officialTheme: `HUT ke-${age} TIKI Nasional`,
      officialTagline: `Melayani Nusantara ${age} Tahun`,
      visualSpec: `Lencana angka ${age} mengikuti ketentuan korporat TIKI Nasional (biru #002B7F, biru terang #0040C0, merah #DC2626, dan zona aman putih bersih).`,
      officialPalette: ['#002B7F', '#0040C0', '#DC2626', '#FFFFFF'],
      officialSourceUrl: 'https://www.tiki.id/',
      officialSourceLabel: 'Portal Resmi TIKI (tiki.id)',
      guidelinesNote: `Sistem memeriksa rilis resmi HUT ke-${age} TIKI secara otomatis setiap hari dan langsung memasangnya begitu terbit.`,
    };
  }

  const age = Math.max(1, safeYear - 1945);
  return {
    motif: 'hutri',
    year: safeYear,
    age,
    officialStatus: 'awaiting_release',
    officialTheme: `HUT RI ke-${age}`,
    officialTagline: `Dirgahayu Republik Indonesia ke-${age}`,
    visualSpec: `Lencana angka ${age} bernuansa Merah-Putih berpedoman pada identitas kenegaraan Kemensetneg RI.`,
    officialPalette: ['#C8102E', '#991B1B', '#FFFFFF', '#FDE68A'],
    officialSourceUrl: 'https://www.setneg.go.id/',
    officialSourceLabel: 'Portal Resmi Kemensetneg (setneg.go.id)',
    guidelinesNote: `Sistem memeriksa rilis resmi HUT RI ke-${age} Kemensetneg secara otomatis setiap hari dan langsung memasangnya begitu terbit.`,
  };
}

export function getOfficialLogoImageUrl(record: OfficialAnniversaryRecord): string | null {
  if (!record.officialLogoUrl) return null;
  return `/api/anniversary/logo-image?motif=${encodeURIComponent(record.motif)}&year=${encodeURIComponent(String(record.year))}`;
}

export async function fetchOfficialAnniversary(
  motif: OfficialLogoMotif,
  year: number
): Promise<OfficialAnniversaryRecord> {
  const safeYear = Number.isFinite(year) && year >= 1970 ? Math.floor(year) : new Date().getFullYear();
  const key = `${motif}:${safeYear}`;

  const builtin = BUILTIN_VERIFIED_RECORDS[key];
  if (builtin) return builtin;

  const current = memCache.get(key) ?? readCacheMap()[key];
  if (current && typeof current.expiresAt === 'number' && current.expiresAt > Date.now()) {
    memCache.set(key, current);
    return current;
  }

  const existing = inflightRequests.get(key);
  if (existing) return existing;

  const reqPromise = (async (): Promise<OfficialAnniversaryRecord> => {
    const fallback = getAnniversaryRecord(motif, safeYear);
    try {
      const resp = await fetch(
        `/api/anniversary/official?motif=${encodeURIComponent(motif)}&year=${encodeURIComponent(String(safeYear))}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!resp.ok) return fallback;
      const data = (await resp.json()) as Partial<OfficialAnniversaryRecord> & { ok?: boolean };
      if (!data || data.ok === false || !data.officialTheme) return fallback;

      const merged: OfficialAnniversaryRecord = {
        motif,
        year: safeYear,
        age: typeof data.age === 'number' ? data.age : fallback.age,
        officialStatus:
          data.officialStatus === 'verified' ? 'verified' : 'awaiting_release',
        officialTheme: data.officialTheme,
        officialTagline: data.officialTagline || data.officialTheme,
        designerNote: data.designerNote,
        visualSpec: data.visualSpec || fallback.visualSpec,
        officialPalette:
          Array.isArray(data.officialPalette) && data.officialPalette.length >= 2
            ? data.officialPalette
            : fallback.officialPalette,
        officialLogoUrl:
          typeof data.officialLogoUrl === 'string' && data.officialLogoUrl.startsWith('https://')
            ? data.officialLogoUrl
            : undefined,
        officialSourceUrl: data.officialSourceUrl || fallback.officialSourceUrl,
        officialSourceLabel: data.officialSourceLabel || fallback.officialSourceLabel,
        guidelinesNote: data.guidelinesNote || fallback.guidelinesNote,
        isLive: Boolean(data.isLive),
        fetchedAt: data.fetchedAt || new Date().toISOString(),
        expiresAt:
          typeof data.expiresAt === 'number' && data.expiresAt > Date.now()
            ? data.expiresAt
            : Date.now() +
              (data.officialStatus === 'verified' ? VERIFIED_TTL_MS : PENDING_TTL_MS),
      };
      writeCacheEntry(key, merged);
      return merged;
    } catch {
      return fallback;
    } finally {
      inflightRequests.delete(key);
    }
  })();

  inflightRequests.set(key, reqPromise);
  return reqPromise;
}

export function useOfficialAnniversary(
  motif: OfficialLogoMotif | null | undefined,
  year: number
): {
  record: OfficialAnniversaryRecord | null;
  logoImageUrl: string | null;
  loading: boolean;
} {
  const safeMotif: OfficialLogoMotif | null = motif && isAnniversaryLogoMotif(motif) ? motif : null;
  const safeYear = Number.isFinite(year) && year >= 1970 ? Math.floor(year) : new Date().getFullYear();

  const [record, setRecord] = useState<OfficialAnniversaryRecord | null>(() =>
    safeMotif ? getAnniversaryRecord(safeMotif, safeYear) : null
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!safeMotif) {
      setRecord(null);
      setLoading(false);
      return;
    }

    const key = `${safeMotif}:${safeYear}`;
    const initial = getAnniversaryRecord(safeMotif, safeYear);
    setRecord(initial);

    let cancelled = false;
    const isBuiltin = Boolean(BUILTIN_VERIFIED_RECORDS[key]);
    const isFresh =
      isBuiltin ||
      (typeof initial.expiresAt === 'number' && initial.expiresAt > Date.now());

    if (!isFresh) {
      setLoading(true);
      void fetchOfficialAnniversary(safeMotif, safeYear).then((next) => {
        if (!cancelled) {
          setRecord(next);
          setLoading(false);
        }
      });
    } else {
      setLoading(false);
    }

    const handleUpdate = (ev: Event) => {
      const detailKey = (ev as CustomEvent<{ key?: string }>).detail?.key;
      if (!detailKey || detailKey === key) {
        setRecord(getAnniversaryRecord(safeMotif, safeYear));
      }
    };
    window.addEventListener(OFFICIAL_LOGO_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);

    return () => {
      cancelled = true;
      window.removeEventListener(OFFICIAL_LOGO_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [safeMotif, safeYear]);

  return {
    record,
    logoImageUrl: record ? getOfficialLogoImageUrl(record) : null,
    loading,
  };
}
