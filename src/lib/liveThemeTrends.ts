import { useCallback, useEffect, useState } from 'react';
import type { HolidayTheme } from './holidayTheme';
import { getThemePreviewDateISO } from './holidayTheme';
import {
  buildCuratedFallbackTrend,
  sanitizeLayoutArchetype,
  type LiveTrendBrief,
  type MotionMood,
} from './themeArtDirection';

const TREND_CACHE_PREFIX = 'tiki_theme_trend_v1:';
const TREND_UPDATE_EVENT = 'tiki-theme-trend-update';
const CLIENT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

interface StoredTrendEntry {
  brief: LiveTrendBrief;
  expiresAt: number;
}

const memoryCache = new Map<string, StoredTrendEntry>();

function getActiveDateISO(): string {
  const preview = getThemePreviewDateISO();
  if (preview && /^\d{4}-\d{2}-\d{2}$/.test(preview)) return preview;
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCacheKey(motif: string, dateISO: string): string {
  return `${dateISO}:${motif}`;
}

function readCachedTrend(key: string): LiveTrendBrief | null {
  const mem = memoryCache.get(key);
  if (mem && mem.expiresAt > Date.now()) {
    return mem.brief;
  }
  try {
    const raw = window.localStorage.getItem(TREND_CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredTrendEntry;
    if (parsed && parsed.brief && parsed.expiresAt > Date.now()) {
      memoryCache.set(key, parsed);
      return parsed.brief;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeCachedTrend(key: string, brief: LiveTrendBrief, ttlMs = CLIENT_CACHE_TTL_MS): void {
  const entry: StoredTrendEntry = { brief, expiresAt: Date.now() + ttlMs };
  memoryCache.set(key, entry);
  try {
    window.localStorage.setItem(TREND_CACHE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // Ignore quota issues
  }
}

function getMonthNameId(dateISO: string): string {
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const m = Number(dateISO.slice(5, 7));
  return months[(m - 1 + 12) % 12] || 'Januari';
}

function sanitizeMotionMood(value: unknown, fallback: MotionMood): MotionMood {
  if (
    value === 'energetic' ||
    value === 'serene' ||
    value === 'editorial' ||
    value === 'playful' ||
    value === 'bold'
  ) {
    return value;
  }
  return fallback;
}

function normalizeServerBrief(
  payload: Record<string, unknown>,
  theme: HolidayTheme,
  dateISO: string
): LiveTrendBrief {
  const fallback = buildCuratedFallbackTrend(theme, dateISO);
  const rawSources = Array.isArray(payload.sources) ? payload.sources : [];
  const sources: Array<{ url: string; title?: string }> = [];
  for (const s of rawSources) {
    if (!s || typeof s !== 'object') continue;
    const obj = s as Record<string, unknown>;
    const url = typeof obj.url === 'string' ? obj.url.trim() : '';
    if (!/^https?:\/\//i.test(url)) continue;
    const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : undefined;
    sources.push(title ? { url, title } : { url });
    if (sources.length >= 6) break;
  }

  const keywords = Array.isArray(payload.vibeKeywords)
    ? payload.vibeKeywords.map((v) => String(v).trim()).filter(Boolean).slice(0, 4)
    : fallback.vibeKeywords;

  const hashtags = Array.isArray(payload.socialHashtags)
    ? payload.socialHashtags
        .map((v) => {
          const clean = String(v).trim();
          if (!clean) return '';
          return clean.startsWith('#') ? clean : `#${clean}`;
        })
        .filter(Boolean)
        .slice(0, 4)
    : fallback.socialHashtags;

  const accentHex =
    typeof payload.accentHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(payload.accentHex.trim())
      ? payload.accentHex.trim()
      : fallback.accentHex;

  return {
    motif: theme.motif,
    dateISO,
    aestheticName:
      typeof payload.aestheticName === 'string' && payload.aestheticName.trim()
        ? payload.aestheticName.trim()
        : fallback.aestheticName,
    trendSummary:
      typeof payload.trendSummary === 'string' && payload.trendSummary.trim()
        ? payload.trendSummary.trim()
        : fallback.trendSummary,
    headlineTwist:
      typeof payload.headlineTwist === 'string' && payload.headlineTwist.trim()
        ? payload.headlineTwist.trim()
        : fallback.headlineTwist,
    vibeKeywords: keywords.length ? keywords : fallback.vibeKeywords,
    socialHashtags: hashtags.length ? hashtags : fallback.socialHashtags,
    motionMood: sanitizeMotionMood(payload.motionMood, fallback.motionMood),
    layoutHint: sanitizeLayoutArchetype(payload.layoutHint) ?? fallback.layoutHint,
    accentHex,
    sources,
    isLive: Boolean(payload.live),
    providerLabel: payload.live ? 'Live Google Search' : 'Referensi Terkurasi',
    fetchedAt:
      typeof payload.fetchedAt === 'string' && payload.fetchedAt
        ? payload.fetchedAt
        : new Date().toISOString(),
    errorNote: typeof payload.error === 'string' && payload.error.trim() ? payload.error.trim() : undefined,
  };
}

const inFlightRequests = new Map<string, Promise<LiveTrendBrief>>();

export async function fetchLiveThemeTrend(
  theme: HolidayTheme,
  options?: { forceRefresh?: boolean }
): Promise<LiveTrendBrief> {
  const dateISO = getActiveDateISO();
  const key = getCacheKey(theme.motif, dateISO);
  const forceRefresh = Boolean(options?.forceRefresh);

  if (!forceRefresh) {
    const cached = readCachedTrend(key);
    if (cached) return cached;
  }

  const existing = inFlightRequests.get(key);
  if (existing && !forceRefresh) return existing;

  const task = (async () => {
    try {
      const response = await fetch('/api/theme/live-trends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          motif: theme.motif,
          themeTitle: theme.title,
          badgeText: theme.badgeText,
          dateISO,
          monthName: getMonthNameId(dateISO),
          year: Number(dateISO.slice(0, 4)) || new Date().getFullYear(),
          isHoliday: theme.isHoliday !== false,
          forceRefresh,
        }),
      });

      if (!response.ok) {
        const errBody = (await response.json().catch(() => ({}))) as Record<string, unknown>;
        const fallback = buildCuratedFallbackTrend(theme, dateISO);
        fallback.errorNote =
          typeof errBody.error === 'string' && errBody.error.trim()
            ? errBody.error.trim()
            : 'Koneksi tren internet sementara belum tersedia.';
        // Cache offline fallback briefly so we don't spam server on every render
        writeCachedTrend(key, fallback, 15 * 60 * 1000);
        return fallback;
      }

      const data = (await response.json()) as Record<string, unknown>;
      const brief = normalizeServerBrief(data, theme, dateISO);
      // Only cache for full TTL if truly live; otherwise 15 minutes
      writeCachedTrend(key, brief, brief.isLive ? CLIENT_CACHE_TTL_MS : 15 * 60 * 1000);
      window.dispatchEvent(new CustomEvent(TREND_UPDATE_EVENT, { detail: { key, brief } }));
      return brief;
    } catch {
      const fallback = buildCuratedFallbackTrend(theme, dateISO);
      fallback.errorNote = 'Tidak dapat terhubung ke layanan tren internet saat ini.';
      writeCachedTrend(key, fallback, 10 * 60 * 1000);
      return fallback;
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, task);
  return task;
}

export function useLiveThemeTrend(theme: HolidayTheme | null) {
  const dateISO = getActiveDateISO();
  const key = theme ? getCacheKey(theme.motif, dateISO) : '';

  const [brief, setBrief] = useState<LiveTrendBrief | null>(() => {
    if (!theme) return null;
    return readCachedTrend(key) ?? buildCuratedFallbackTrend(theme, dateISO);
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!theme) {
      setBrief(null);
      return;
    }

    const cached = readCachedTrend(key);
    if (cached) {
      setBrief(cached);
    } else {
      setBrief(buildCuratedFallbackTrend(theme, dateISO));
      let active = true;
      setLoading(true);
      void fetchLiveThemeTrend(theme).then((result) => {
        if (!active) return;
        setBrief(result);
        setLoading(false);
      });
      return () => {
        active = false;
      };
    }

    const onUpdate = (evt: Event) => {
      const detail = (evt as CustomEvent<{ key?: string; brief?: LiveTrendBrief }>).detail;
      if (detail?.key === key && detail.brief) {
        setBrief(detail.brief);
      }
    };

    window.addEventListener(TREND_UPDATE_EVENT, onUpdate);
    return () => window.removeEventListener(TREND_UPDATE_EVENT, onUpdate);
  }, [theme, key, dateISO]);

  const refresh = useCallback(async () => {
    if (!theme) return null;
    setLoading(true);
    try {
      const updated = await fetchLiveThemeTrend(theme, { forceRefresh: true });
      setBrief(updated);
      return updated;
    } finally {
      setLoading(false);
    }
  }, [theme]);

  return { brief, loading, refresh };
}
