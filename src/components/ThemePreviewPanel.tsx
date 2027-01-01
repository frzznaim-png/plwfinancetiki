import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Palette,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  CalendarDays,
  Eye,
  Sparkles,
  Table2,
  LayoutGrid,
  Info,
  Globe,
  RefreshCw,
  ExternalLink,
  Heart,
  BadgeCheck,
  Clock,
} from 'lucide-react';
import {
  THEME_PREVIEW_EVENT,
  formatIsoShortId,
  getActiveHolidayTheme,
  getThemePreviewDateISO,
  getThemePreviewPresets,
  getThemeScheduleForYear,
  setThemePreviewDateISO,
  type HolidayMotif,
  type ThemePreviewCategory,
} from '../lib/holidayTheme';
import { resolveThemeArtDirection } from '../lib/themeArtDirection';
import { getThemeConcept } from '../lib/themeConcepts';
import { useLiveThemeTrend } from '../lib/liveThemeTrends';
import { HolidayBannerStrip } from './HolidayDecorations';
import { OfficialAnniversaryEmblem } from './OfficialAnniversaryEmblem';
import {
  getAnniversaryRecord,
  useOfficialAnniversary,
  type OfficialLogoMotif,
} from '../lib/officialAnniversaryLogos';

function OfficialAnniversaryStatusCard({
  motif,
  year,
}: {
  motif: OfficialLogoMotif;
  year: number;
}) {
  const { record: fetched, loading } = useOfficialAnniversary(motif, year);
  const rec = fetched ?? getAnniversaryRecord(motif, year);
  const isVerified = rec.officialStatus === 'verified';

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex flex-col gap-2.5">
      <div className="flex items-start justify-between gap-2.5">
        <OfficialAnniversaryEmblem motif={motif} year={year} size="md" surface="light" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-900">
              {motif === 'hut_tiki' ? `HUT ke-${rec.age} TIKI` : `HUT RI ke-${rec.age}`}
            </span>
            <span
              className={`text-[10px] font-semibold inline-flex items-center gap-1 ${
                isVerified ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {isVerified ? (
                <BadgeCheck className="w-3 h-3 shrink-0" />
              ) : (
                <Clock className="w-3 h-3 shrink-0" />
              )}
              {loading
                ? 'Memeriksa...'
                : isVerified
                  ? 'Terverifikasi Otomatis'
                  : 'Cek Otomatis Saat Rilis'}
            </span>
          </div>
          <p className="text-[11px] font-semibold text-slate-800 mt-0.5 leading-snug">
            {rec.officialTagline}
          </p>
          {rec.officialTheme && rec.officialTheme !== rec.officialTagline && (
            <p className="text-[10.5px] font-medium text-slate-600 mt-0.5 leading-snug">
              Tema: {rec.officialTheme}
            </p>
          )}
          <p className="text-[10.5px] text-slate-500 mt-0.5 leading-snug">
            {rec.visualSpec}
            {rec.designerNote ? ` ${rec.designerNote}` : ''}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80">
        <a
          href={rec.officialSourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#0040C0] hover:underline"
        >
          <span className="truncate max-w-[200px]">{rec.officialSourceLabel}</span>
          <ExternalLink className="w-3 h-3 shrink-0" />
        </a>
        <span className="text-[10px] font-medium text-slate-500">
          Otomatis aktif pada hari perayaan
        </span>
      </div>
    </div>
  );
}

const AVAILABLE_YEARS = [2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035];

type PanelMode = 'preset' | 'jadwal';
type ScheduleSubTab = 'hari_besar' | 'bulanan' | 'timeline';

interface ThemePreviewPanelProps {
  onToast: (message: string, tone?: 'success' | 'error') => void;
}

export function ThemePreviewPanel({ onToast }: ThemePreviewPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem('tiki:open-theme-review') === '1';
    } catch {
      return false;
    }
  });
  const [previewDateISO, setPreviewDateISOState] = useState<string | null>(() =>
    getThemePreviewDateISO()
  );
  const [selectedYear, setSelectedYear] = useState<number>(() => {
    const active = getThemePreviewDateISO();
    const parsedYear = active ? Number(active.slice(0, 4)) : new Date().getFullYear();
    return AVAILABLE_YEARS.includes(parsedYear) ? parsedYear : 2027;
  });
  const [customDate, setCustomDate] = useState<string>(() => {
    return getThemePreviewDateISO() || '2027-03-28';
  });
  const [panelMode, setPanelMode] = useState<PanelMode>('jadwal');
  const [categoryFilter, setCategoryFilter] = useState<'semua' | ThemePreviewCategory>('semua');
  const [scheduleTab, setScheduleTab] = useState<ScheduleSubTab>('hari_besar');
  const [priorityFilter, setPriorityFilter] = useState<'semua' | 1 | 2 | 3>('semua');

  useEffect(() => {
    const sync = () => {
      const latest = getThemePreviewDateISO();
      setPreviewDateISOState(latest);
      if (latest) {
        setCustomDate(latest);
      }
    };
    window.addEventListener(THEME_PREVIEW_EVENT, sync);
    window.addEventListener('storage', sync);

    const handleOpenReview = () => {
      setExpanded(true);
      try {
        window.sessionStorage.removeItem('tiki:open-theme-review');
      } catch {
        // Ignore storage errors
      }
      window.setTimeout(() => {
        panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    };
    window.addEventListener('tiki:open-theme-review', handleOpenReview);
    try {
      if (window.sessionStorage.getItem('tiki:open-theme-review') === '1') {
        handleOpenReview();
      }
    } catch {
      // Ignore storage errors
    }

    return () => {
      window.removeEventListener(THEME_PREVIEW_EVENT, sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('tiki:open-theme-review', handleOpenReview);
    };
  }, []);

  const activeTheme = getActiveHolidayTheme();
  const { brief: trendBrief, loading: trendLoading, refresh: refreshTrend } = useLiveThemeTrend(activeTheme);
  const artDirection = useMemo(
    () => (activeTheme ? resolveThemeArtDirection(activeTheme, 'dashboard', trendBrief) : null),
    [activeTheme, trendBrief]
  );

  const presets = useMemo(() => getThemePreviewPresets(selectedYear), [selectedYear]);
  const filteredPresets = useMemo(() => {
    if (categoryFilter === 'semua') return presets;
    return presets.filter((p) => p.category === categoryFilter);
  }, [presets, categoryFilter]);

  const yearlySchedule = useMemo(
    () => (expanded ? getThemeScheduleForYear(selectedYear) : null),
    [expanded, selectedYear]
  );

  const filteredHolidayRows = useMemo(() => {
    if (!yearlySchedule) return [];
    if (priorityFilter === 'semua') return yearlySchedule.holidayEntries;
    return yearlySchedule.holidayEntries.filter((row) => row.priority === priorityFilter);
  }, [yearlySchedule, priorityFilter]);

  const applyPreview = (iso: string, label?: string) => {
    setThemePreviewDateISO(iso);
    setCustomDate(iso);
    onToast(
      label
        ? `Pratinjau lokal aktif: ${label} (${formatIsoShortId(iso)}).`
        : `Pratinjau lokal aktif untuk tanggal ${formatIsoShortId(iso)}.`
    );
  };

  const resetPreview = () => {
    setThemePreviewDateISO(null);
    onToast('Tema kembali mengikuti tanggal hari ini secara otomatis.');
  };

  const handleApplyCustomDate = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(customDate)) {
      onToast('Pilih tanggal pratinjau yang valid terlebih dahulu.', 'error');
      return;
    }
    applyPreview(customDate);
  };

  return (
    <div ref={panelRef} className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden scroll-mt-6">
      {/* Discreet collapsible header */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
      >
        <div className="flex items-start gap-3 min-w-0">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-100 text-slate-700 shrink-0">
            <Palette className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-slate-900 leading-snug break-words">
                Pratinjau &amp; Jadwal Tema Hari Besar &amp; Bulanan
              </p>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  previewDateISO
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {previewDateISO ? 'Pratinjau Aktif' : 'Mode Otomatis'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 leading-snug break-words">
              Khusus Direktur &amp; Admin. Lihat jadwal tanggal tayang per tahun dan coba tampilan tema serta maskot 3D Mas TIKI hanya di perangkat ini.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 shrink-0">
          <span>{expanded ? 'Tutup' : 'Buka Panel'}</span>
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-slate-100 p-5 sm:p-6 space-y-5 bg-slate-50/40">
          {/* Status + Reset bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <Sparkles className="w-4 h-4 text-[#0040C0] shrink-0 mt-0.5" />
              <div className="text-xs leading-snug break-words">
                {previewDateISO ? (
                  <>
                    <p className="font-bold text-slate-900">
                      Sedang Mempratinjau Tanggal {formatIsoShortId(previewDateISO)}
                    </p>
                    <p className="text-slate-600 mt-0.5">
                      Perubahan ini hanya tampil di browser Anda dan tidak mengubah data laporan atau tampilan pengguna lain.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-bold text-slate-900">
                      Berjalan dalam Mode Otomatis (Tanggal Hari Ini)
                    </p>
                    <p className="text-slate-600 mt-0.5">
                      Klik tombol Pratinjau pada daftar tema atau tabel jadwal di bawah untuk melihat penerapan desain ke seluruh halaman web.
                    </p>
                  </>
                )}
              </div>
            </div>
            {previewDateISO && (
              <button
                type="button"
                onClick={resetPreview}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Kembali ke Otomatis
              </button>
            )}
          </div>

          {/* Featured quick jump (every theme uses its own unique concept & Left/Top nav) */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold text-slate-700">
              Coba Cepat Berbagai Konsep Unik (Setiap Tema Berbeda Konsep)
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'hariibu', label: 'Hari Ibu (22 Des)', iso: `${selectedYear}-12-22`, isMother: true },
                  { id: 'newyear', label: 'Tahun Baru', iso: `${selectedYear}-01-01` },
                  { id: 'hut_tiki', label: 'HUT TIKI', iso: `${selectedYear}-09-01` },
                  { id: 'hutri', label: 'HUT RI', iso: `${selectedYear}-08-17` },
                  { id: 'ramadhan', label: 'Ramadhan', iso: `${selectedYear}-02-18` },
                  { id: 'sumpahpemuda', label: 'Sumpah Pemuda', iso: `${selectedYear}-10-28` },
                  { id: 'natal', label: 'Natal', iso: `${selectedYear}-12-25` },
                  { id: 'darmasamudra', label: 'Darma Samudra', iso: `${selectedYear}-01-15` },
                  { id: 'guru', label: 'Hari Guru', iso: `${selectedYear}-11-25` },
                ] as Array<{ id: HolidayMotif; label: string; iso: string; isMother?: boolean }>
              ).map((item) => {
                const isSelected = previewDateISO === item.iso;
                const concept = getThemeConcept(item.id);
                const navLabel = concept.navPosition === 'top' ? 'Atas' : 'Kiri';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => applyPreview(item.iso, item.label)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#0040C0] text-white border-[#002B7F]'
                        : item.isMother
                          ? 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100'
                          : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {item.isMother && <Heart className="w-3.5 h-3.5 text-rose-600" />}
                    <span>{item.label}</span>
                    <span className={`text-[10px] ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                      · {concept.conceptName} ({navLabel})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Real rendered unique concept banner preview */}
          <div className="space-y-2">
            <HolidayBannerStrip theme={activeTheme} route="dashboard" />
            {artDirection && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 px-1">
                <span>
                  Konsep Unik: <strong className="text-slate-900">{artDirection.conceptName}</strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>
                  Navigasi:{' '}
                  <strong className="text-slate-900">
                    {artDirection.navPosition === 'top' ? 'Atas' : 'Kiri'}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>
                  Posisi Maskot: <strong className="text-slate-900">{artDirection.mascotAnchorLabel}</strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>
                  Nuansa Gerak: <strong className="text-slate-900 capitalize">{artDirection.motionMood}</strong>
                </span>
              </div>
            )}
          </div>

          {/* Live Internet Trend Engine Card (TikTok / Instagram / Web via Google Search) */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Globe className="w-4 h-4 text-[#0040C0] shrink-0" />
                  <p className="text-xs font-bold text-slate-900">
                    Acuan Tren Internet (TikTok, Instagram &amp; Web)
                  </p>
                  <span className="text-[10px] font-semibold text-slate-500">
                    · {trendBrief?.isLive ? 'Live Google Search' : 'Referensi Terkurasi'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Menyesuaikan gaya visual, headline, dan hashtag dengan apa yang sedang ramai diperbincangkan saat ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void refreshTrend().then((res) => {
                    if (res?.isLive) {
                      onToast(`Tren internet terbaru berhasil dimuat: ${res.aestheticName}.`);
                    } else {
                      onToast(res?.errorNote || 'Menampilkan referensi tren terkurasi.', 'error');
                    }
                  });
                }}
                disabled={trendLoading}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0040C0] hover:bg-[#002B7F] disabled:opacity-60 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${trendLoading ? 'animate-spin' : ''}`} />
                <span>{trendLoading ? 'Mencari Tren...' : 'Perbarui Tren Internet'}</span>
              </button>
            </div>

            {trendBrief && (
              <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="font-bold text-slate-900">{trendBrief.aestheticName}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-slate-600">{trendBrief.headlineTwist}</span>
                </div>
                <p className="text-[11.5px] text-slate-700 leading-relaxed">
                  {trendBrief.trendSummary}
                </p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600">
                  <span className="font-semibold text-slate-800">Kata kunci:</span>
                  <span>{trendBrief.vibeKeywords.join(' · ')}</span>
                  {trendBrief.socialHashtags.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">|</span>
                      <span className="font-mono text-[10.5px] text-[#0040C0]">
                        {trendBrief.socialHashtags.join(' ')}
                      </span>
                    </>
                  )}
                </div>
                {trendBrief.errorNote && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    {trendBrief.errorNote}
                  </p>
                )}
                {trendBrief.sources.length > 0 && (
                  <div className="pt-1 space-y-1">
                    <p className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wide">
                      Sumber Web Terverifikasi
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {trendBrief.sources.map((src) => (
                        <a
                          key={src.url}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-[#0040C0] hover:underline"
                        >
                          <span className="truncate max-w-[200px]">{src.title || src.url}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Automatic Official HUT TIKI Nasional & HUT RI Identity (Zero Upload) */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div>
              <h4 className="text-xs font-extrabold text-slate-900">
                Identitas Otomatis HUT TIKI Nasional &amp; HUT RI ({selectedYear})
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                Logo, warna, dan tagline resmi terpasang otomatis sesuai tahun perayaan tanpa perlu unggah file apa pun. Untuk tahun yang belum dirilis pusat/pemerintah, sistem memeriksa pembaruan secara otomatis setiap hari.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(['hut_tiki', 'hutri'] as OfficialLogoMotif[]).map((motif) => (
                <OfficialAnniversaryStatusCard
                  key={`${motif}:${selectedYear}`}
                  motif={motif}
                  year={selectedYear}
                />
              ))}
            </div>
          </div>

          {/* Year selector & custom date control */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white border border-slate-200 rounded-xl p-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                Tahun Jadwal &amp; Preset
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="px-3 py-2 text-xs font-bold rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-[#0040C0] focus:ring-2 focus:ring-[#0040C0]/15 focus:outline-none cursor-pointer"
                >
                  {AVAILABLE_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      Tahun {yr}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-slate-500 leading-snug break-words">
                  Tanggal Hijriyah &amp; Paskah langsung dikonversi ke tanggal Masehi tahun {selectedYear}.
                </span>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                Uji Tanggal Spesifik
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-[#0040C0] focus:ring-2 focus:ring-[#0040C0]/15 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyCustomDate}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0040C0] hover:bg-[#002B7F] text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Terapkan Tanggal
                </button>
              </div>
            </div>
          </div>

          {/* Panel Mode Tabs: Tabel Jadwal Tahunan vs Pratinjau Cepat */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
            <button
              type="button"
              onClick={() => setPanelMode('jadwal')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                panelMode === 'jadwal'
                  ? 'bg-[#002B7F] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Tabel Jadwal Tahun {selectedYear}
            </button>
            <button
              type="button"
              onClick={() => setPanelMode('preset')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                panelMode === 'preset'
                  ? 'bg-[#002B7F] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Pratinjau Cepat (Grid Kartu)
            </button>
          </div>

          {/* MODE 1: DETAILED YEARLY SCHEDULE TABLE */}
          {panelMode === 'jadwal' && yearlySchedule && (
            <div className="space-y-4">
              {/* Lunar table notice for future years beyond 2030 */}
              {!yearlySchedule.hasFixedLunarTables && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="leading-snug break-words">
                    Untuk tahun <strong>{selectedYear}</strong>, tanggal hari besar Hijriyah (Ramadhan, Idulfitri, Iduladha, 1 Muharram, Maulid, Isra Mikraj) dan Paskah/Jumat Agung/Kenaikan dihitung menggunakan rumus kalender (perkiraan hingga SKB resmi terbit). Tanggal Imlek, Nyepi, dan Waisak akan ditambahkan setelah penetapan kalender resmi tersedia.
                  </p>
                </div>
              )}

              {/* Sub-tabs inside schedule */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'hari_besar', label: `Hari Besar & Prioritas (${yearlySchedule.holidayEntries.length})` },
                      { id: 'bulanan', label: 'Tema Bulanan (12 Bulan)' },
                      { id: 'timeline', label: `Urutan Kalender ${selectedYear}` },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setScheduleTab(t.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        scheduleTab === t.id
                          ? 'bg-[#0040C0] text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {scheduleTab === 'hari_besar' && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'semua', label: 'Semua Prioritas' },
                        { id: 1, label: 'Prioritas 1' },
                        { id: 2, label: 'Prioritas 2' },
                        { id: 3, label: 'Prioritas 3' },
                      ] as const
                    ).map((pf) => (
                      <button
                        key={String(pf.id)}
                        type="button"
                        onClick={() => setPriorityFilter(pf.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer border transition-colors ${
                          priorityFilter === pf.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {pf.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* SUB-TAB A: HARI BESAR & PRIORITAS */}
              {scheduleTab === 'hari_besar' && (
                <div className="space-y-3">
                  {/* Desktop full table (no horizontal scrolling needed) */}
                  <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full table-fixed text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-700">
                          <th className="py-2.5 px-3 w-[25%]">Tema / Hari Besar</th>
                          <th className="py-2.5 px-3 w-[16%]">Prioritas &amp; Kalender</th>
                          <th className="py-2.5 px-3 w-[16%]">Aturan Rentang</th>
                          <th className="py-2.5 px-3 w-[31%]">Periode Tayang {selectedYear}</th>
                          <th className="py-2.5 px-3 w-[12%] text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {filteredHolidayRows.map((row) => {
                          const isActiveSample = Boolean(row.sampleDateISO && previewDateISO === row.sampleDateISO);
                          return (
                            <tr
                              key={row.id}
                              className={`align-top transition-colors ${
                                isActiveSample ? 'bg-blue-50/70' : 'hover:bg-slate-50/70'
                              }`}
                            >
                              <td className="py-2.5 px-3">
                                <div className="flex items-start gap-2">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full mt-1 shrink-0 border border-black/10"
                                    style={{ backgroundColor: row.accentColor }}
                                  />
                                  <div className="min-w-0">
                                    <p className="font-bold text-slate-900 leading-snug break-words">
                                      {row.name}
                                    </p>
                                    {row.note && (
                                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug break-words">
                                        {row.note}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <p className="font-semibold text-slate-800 leading-snug break-words">
                                  {row.priorityLabel}
                                </p>
                                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug break-words">
                                  Kalender {row.calendarBasis}
                                </p>
                              </td>
                              <td className="py-2.5 px-3 text-slate-700 leading-snug break-words">
                                {row.ruleLabel}
                              </td>
                              <td className="py-2.5 px-3">
                                <p className="font-semibold text-slate-900 leading-snug break-words">
                                  {row.displayPeriod}
                                  {row.durationDays > 0 && (
                                    <span className="font-normal text-slate-500">
                                      {' '}({row.durationDays} hari)
                                    </span>
                                  )}
                                </p>
                                {row.isEstimated && row.durationDays > 0 && (
                                  <p className="text-[10px] font-semibold text-amber-700 mt-0.5 leading-snug break-words">
                                    Perkiraan kalender (menyesuaikan SKB resmi)
                                  </p>
                                )}
                                {row.statusNote && (
                                  <p className="text-[10px] text-indigo-700 mt-0.5 leading-snug break-words">
                                    {row.statusNote}
                                    {row.actualDays > 0 && row.actualDays < row.durationDays
                                      ? ` — Tayang efektif: ${row.actualPeriod} (${row.actualDays} hari)`
                                      : ''}
                                  </p>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                {row.sampleDateISO ? (
                                  <button
                                    type="button"
                                    onClick={() => applyPreview(row.sampleDateISO!, row.name)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                                      isActiveSample
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-[#0040C0]/10 hover:bg-[#0040C0] text-[#0040C0] hover:text-white'
                                    }`}
                                  >
                                    <Eye className="w-3 h-3" />
                                    {isActiveSample ? 'Aktif' : 'Lihat'}
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-slate-400">Belum tersedia</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile stacked cards */}
                  <div className="md:hidden space-y-2.5">
                    {filteredHolidayRows.map((row) => {
                      const isActiveSample = Boolean(row.sampleDateISO && previewDateISO === row.sampleDateISO);
                      return (
                        <div
                          key={row.id}
                          className={`rounded-xl border p-3.5 space-y-2 ${
                            isActiveSample ? 'bg-blue-50/70 border-blue-300' : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
                                style={{ backgroundColor: row.accentColor }}
                              />
                              <p className="text-xs font-bold text-slate-900 leading-snug break-words">
                                {row.name}
                              </p>
                            </div>
                            {row.sampleDateISO && (
                              <button
                                type="button"
                                onClick={() => applyPreview(row.sampleDateISO!, row.name)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer ${
                                  isActiveSample
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-[#0040C0] text-white'
                                }`}
                              >
                                <Eye className="w-3 h-3" />
                                {isActiveSample ? 'Aktif' : 'Lihat'}
                              </button>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-600 space-y-1 leading-snug break-words">
                            <p>
                              <strong className="text-slate-800">{row.priorityLabel}</strong> · Kalender {row.calendarBasis} · Aturan: {row.ruleLabel}
                            </p>
                            <p className="text-slate-900 font-semibold">
                              Tayang {selectedYear}: {row.displayPeriod}
                              {row.durationDays > 0 ? ` (${row.durationDays} hari)` : ''}
                            </p>
                            {row.isEstimated && row.durationDays > 0 && (
                              <p className="text-amber-700 font-semibold">
                                Perkiraan kalender (menyesuaikan SKB resmi)
                              </p>
                            )}
                            {row.statusNote && (
                              <p className="text-indigo-700">
                                {row.statusNote}
                                {row.actualDays > 0 && row.actualDays < row.durationDays
                                  ? ` — Tayang efektif: ${row.actualPeriod} (${row.actualDays} hari)`
                                  : ''}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SUB-TAB B: TEMA BULANAN (FALLBACK) */}
              {scheduleTab === 'bulanan' && (
                <div className="space-y-3">
                  <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full table-fixed text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-700">
                          <th className="py-2.5 px-3 w-[16%]">Bulan</th>
                          <th className="py-2.5 px-3 w-[28%]">Nama Tema Bulanan</th>
                          <th className="py-2.5 px-3 w-[34%]">Periode Tayang Aktif {selectedYear}</th>
                          <th className="py-2.5 px-3 w-[10%] text-right">Durasi</th>
                          <th className="py-2.5 px-3 w-[12%] text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {yearlySchedule.monthlyEntries.map((m) => {
                          const isActiveSample = Boolean(m.sampleDateISO && previewDateISO === m.sampleDateISO);
                          return (
                            <tr
                              key={m.month}
                              className={`align-top ${isActiveSample ? 'bg-blue-50/70' : 'hover:bg-slate-50/70'}`}
                            >
                              <td className="py-2.5 px-3 font-bold text-slate-900">
                                {m.monthName}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-start gap-2">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
                                    style={{ backgroundColor: m.accentColor }}
                                  />
                                  <span className="font-semibold text-slate-800 leading-snug break-words">
                                    {m.themeTitle}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-slate-700 leading-snug break-words">
                                {m.totalActiveDays > 0
                                  ? m.displayRanges
                                  : 'Seluruh bulan tertutup tema hari besar / Ramadhan'}
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold text-slate-800">
                                {m.totalActiveDays} hari
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                {m.sampleDateISO ? (
                                  <button
                                    type="button"
                                    onClick={() => applyPreview(m.sampleDateISO!, `${m.monthName} — ${m.themeTitle}`)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                                      isActiveSample
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-[#0040C0]/10 hover:bg-[#0040C0] text-[#0040C0] hover:text-white'
                                    }`}
                                  >
                                    <Eye className="w-3 h-3" />
                                    {isActiveSample ? 'Aktif' : 'Lihat'}
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-slate-400">Tertutup</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="md:hidden space-y-2.5">
                    {yearlySchedule.monthlyEntries.map((m) => (
                      <div key={m.month} className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-slate-900">{m.monthName}</p>
                            <p className="text-[11px] font-semibold text-slate-700 leading-snug break-words">
                              {m.themeTitle}
                            </p>
                          </div>
                          {m.sampleDateISO && (
                            <button
                              type="button"
                              onClick={() => applyPreview(m.sampleDateISO!, `${m.monthName} — ${m.themeTitle}`)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0040C0] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              Lihat
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 leading-snug break-words">
                          Aktif ({m.totalActiveDays} hari): {m.totalActiveDays > 0 ? m.displayRanges : 'Tertutup hari besar / Ramadhan'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SUB-TAB C: TIMELINE SETAHUN PENUH */}
              {scheduleTab === 'timeline' && (
                <div className="space-y-2.5">
                  <p className="text-[11px] text-slate-600 leading-snug break-words">
                    Urutan kronologis penuh dari 1 Januari sampai 31 Desember {selectedYear} sesuai prioritas yang benar-benar tampil di aplikasi.
                  </p>
                  <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden max-h-[460px] overflow-y-auto">
                    <table className="w-full table-fixed text-left border-collapse">
                      <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-700 z-10">
                        <tr>
                          <th className="py-2.5 px-3 w-[25%]">Periode Tanggal</th>
                          <th className="py-2.5 px-3 w-[10%] text-right">Durasi</th>
                          <th className="py-2.5 px-3 w-[16%]">Jenis Tema</th>
                          <th className="py-2.5 px-3 w-[37%]">Judul Tema Tayang</th>
                          <th className="py-2.5 px-3 w-[12%] text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {yearlySchedule.timelineRuns.map((run) => {
                          const isActiveSample = previewDateISO === run.startISO;
                          return (
                            <tr
                              key={run.id}
                              className={`align-top ${isActiveSample ? 'bg-blue-50/70' : 'hover:bg-slate-50/70'}`}
                            >
                              <td className="py-2 px-3 font-semibold text-slate-900 leading-snug break-words">
                                {run.displayPeriod}
                              </td>
                              <td className="py-2 px-3 text-right text-slate-700">
                                {run.days} hari
                              </td>
                              <td className="py-2 px-3">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                    run.isHoliday
                                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                                  }`}
                                >
                                  {run.isHoliday ? 'Hari Besar' : 'Bulanan'}
                                </span>
                              </td>
                              <td className="py-2 px-3">
                                <div className="flex items-start gap-2">
                                  <span
                                    className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                                    style={{ backgroundColor: run.accentColor }}
                                  />
                                  <span className="text-slate-800 font-medium leading-snug break-words">
                                    {run.title}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => applyPreview(run.startISO, run.title)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0040C0]/10 hover:bg-[#0040C0] text-[#0040C0] hover:text-white text-[11px] font-bold cursor-pointer transition-colors"
                                >
                                  <Eye className="w-3 h-3" />
                                  Lihat
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="md:hidden space-y-2 max-h-[420px] overflow-y-auto">
                    {yearlySchedule.timelineRuns.map((run) => (
                      <div key={run.id} className="bg-white border border-slate-200 rounded-xl p-3 flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-[11px] font-bold text-slate-900 leading-snug break-words">
                            {run.displayPeriod} ({run.days} hari)
                          </p>
                          <p className="text-xs text-slate-700 leading-snug break-words">{run.title}</p>
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              run.isHoliday
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            {run.isHoliday ? 'Hari Besar' : 'Bulanan'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => applyPreview(run.startISO, run.title)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0040C0] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          Lihat
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MODE 2: QUICK PREVIEW PRESET GRID */}
          {panelMode === 'preset' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'semua', label: 'Semua Tema' },
                    { id: 'keagamaan', label: 'Keagamaan & Tahun Baru' },
                    { id: 'nasional', label: 'Nasional & HUT TIKI' },
                    { id: 'bulanan', label: 'Tema Bulanan' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      categoryFilter === cat.id
                        ? 'bg-[#0040C0] text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredPresets.map((preset) => {
                  const isActive = previewDateISO === preset.dateISO;
                  return (
                    <button
                      key={`${selectedYear}-${preset.id}`}
                      type="button"
                      onClick={() => applyPreview(preset.dateISO, preset.label)}
                      className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#0040C0] text-white border-[#002B7F] shadow-sm'
                          : 'bg-white text-slate-900 border-slate-200 hover:border-[#0040C0]/50 hover:bg-blue-50/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold leading-snug break-words">
                          {preset.label}
                        </p>
                        <CalendarDays
                          className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                            isActive ? 'text-amber-300' : 'text-[#0040C0]'
                          }`}
                        />
                      </div>
                      <p
                        className={`text-[11px] mt-1 leading-snug break-words ${
                          isActive ? 'text-blue-100' : 'text-slate-600'
                        }`}
                      >
                        Tanggal uji: {formatIsoShortId(preset.dateISO)}
                        {preset.note ? ` · ${preset.note}` : ''}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
