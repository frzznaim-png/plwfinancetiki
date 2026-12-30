import { getCategorySortRank } from '../types/finance';
import { formatDateID, formatRupiah, getLocalTimeZoneId, getLocalTimezoneLabel } from './formatters';
import {
  drawThemedReportFooter,
  drawThemedReportHeader,
  loadReportAssets,
  REPORT_MONO,
  REPORT_SANS,
  resolveReportCanvasPalette,
} from './reportCanvasTheme';
import { parseCorporateNoteLine } from './corporateNoteFormat';

export interface DailyReportJpgRow {
  no: number;
  name: string;
  category: string;
  pemasukan: number;
  pengeluaran: number;
  notes: string;
  updatedTimeLabel: string;
  updatedByLabel: string;
  isPinned: boolean;
  isVerified: boolean;
  isCorporate?: boolean;
  isDebt?: boolean;
  debtKind?: 'borrow' | 'repay';
  restoredLabel?: string;
}

export interface DailyReportJpgPayload {
  dateISO: string;
  rows: DailyReportJpgRow[];
  totalPemasukan: number;
  totalPengeluaran: number;
  saldoBersih: number;
  saldoTunai: number;
  saldoNonTunai: number;
  tikikuTransfer: number;
  tikikuQris: number;
  corporateTotal: number;
  corporatePaid?: number;
  corporateUnpaid?: number;
  pinjamanMasuk?: number;
  pembayaranUtang?: number;
  saldoUtang?: number;
  unpaidDebtCount?: number;
  latestUpdateLabel: string;
  latestUpdatedBy: string;
  dailyNote?: string;
  downloadedByName?: string;
}

// A4 Landscape proportions (297mm x 210mm) at ~200 DPI
const PAGE_W = 2338;
const BASE_PAGE_H = 1654;
const PAD_X = 88;
const CONTENT_W = PAGE_W - PAD_X * 2;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Wraps text strictly inside maxWidth with ZERO ellipsis truncation.
 * Breaks single extra-long tokens cleanly by character so nothing overflows.
 */
function wrapTextFull(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const safeMaxW = Math.max(24, maxWidth);
  const rawParagraphs = text.split(/\r?\n/);
  const result: string[] = [];

  for (const raw of rawParagraphs) {
    const clean = raw.trim();
    if (!clean) {
      if (rawParagraphs.length === 1) return [''];
      continue;
    }
    const words = clean.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= safeMaxW) {
        current = candidate;
        continue;
      }
      if (current) {
        result.push(current);
        current = '';
      }
      if (ctx.measureText(word).width <= safeMaxW) {
        current = word;
      } else {
        // Hard-break single overlong word character-by-character
        let chunk = '';
        for (const ch of word) {
          const next = chunk + ch;
          if (chunk && ctx.measureText(next).width > safeMaxW) {
            result.push(chunk);
            chunk = ch;
          } else {
            chunk = next;
          }
        }
        if (chunk) current = chunk;
      }
    }
    if (current) result.push(current);
  }

  return result.length > 0 ? result : [''];
}

function wrapNoteCellLines(
  ctx: CanvasRenderingContext2D,
  noteText: string,
  maxWidth: number
): string[] {
  const clean = noteText.trim();
  if (!clean) return ['—'];
  if (clean.includes(' | ')) {
    const parts = clean
      .split(' | ')
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    if (parts.length > 0) {
      const out: string[] = [];
      for (const part of parts) {
        out.push(...wrapTextFull(ctx, part, maxWidth));
      }
      return out.length > 0 ? out : ['—'];
    }
  }
  return wrapTextFull(ctx, clean, maxWidth);
}

function wrapMultilineNotes(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const rawLines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (rawLines.length === 0) return [];

  const result: string[] = [];
  for (const rawLine of rawLines) {
    result.push(...wrapTextFull(ctx, rawLine, maxWidth));
  }
  return result;
}

/** Shrinks font size only if needed so single-line currency KPIs never clip. */
function fitSingleLineFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  fontWeight: string,
  fontFamily: string,
  preferredSize: number,
  minSize = 12
): number {
  let size = preferredSize;
  while (size > minSize) {
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 1;
  }
  return minSize;
}

function formatFilenameDate(dateISO: string): string {
  const parts = dateISO.split('-');
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateISO;
}

function formatNowLocalTz(): string {
  const tzId = getLocalTimeZoneId();
  const tzLabel = getLocalTimezoneLabel();
  try {
    const formatted = new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: tzId,
    })
      .format(new Date())
      .replace('.', ':');
    return `${formatted} ${tzLabel}`;
  } catch {
    return `${new Date().toLocaleString('id-ID')} ${tzLabel}`;
  }
}

export async function downloadDailyReportAsJpg(
  payload: DailyReportJpgPayload
): Promise<string> {
  // Ensure web fonts (including holiday display fonts) are loaded when available
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback system fonts
    }
  }

  const palette = resolveReportCanvasPalette(payload.dateISO, 'daily');
  const { logoImg, mascotImg, isTransparentLogo } = await loadReportAssets(palette);

  const SANS = REPORT_SANS;
  const MONO = REPORT_MONO;

  // Prepare & group rows FIRST so we can accurately size A4 page layout & font scales
  const pinnedRows = payload.rows.filter((r) => r.isPinned);
  const sortedExtraRows = [...payload.rows.filter((r) => !r.isPinned)].sort((a, b) => {
    const ra = getCategorySortRank(a.category);
    const rb = getCategorySortRank(b.category);
    if (ra !== rb) return ra - rb;
    const catCmp = a.category.localeCompare(b.category, 'id');
    if (catCmp !== 0) return catCmp;
    return a.name.localeCompare(b.name, 'id');
  });

  type RenderEntry =
    | { kind: 'row'; row: DailyReportJpgRow; zebraIdx: number }
    | {
        kind: 'group';
        category: string;
        count: number;
        totalIn: number;
        totalOut: number;
      };

  const renderEntries: RenderEntry[] = [];
  let seqNo = 1;
  pinnedRows.forEach((r, idx) => {
    renderEntries.push({
      kind: 'row',
      row: { ...r, no: seqNo++ },
      zebraIdx: idx,
    });
  });

  const groupMap = new Map<string, DailyReportJpgRow[]>();
  for (const r of sortedExtraRows) {
    const key = r.category.trim() || 'Lain-lain';
    const arr = groupMap.get(key) || [];
    arr.push(r);
    groupMap.set(key, arr);
  }
  const groupCount = groupMap.size;
  for (const [category, items] of groupMap.entries()) {
    const totalIn = items.reduce((sum, item) => sum + item.pemasukan, 0);
    const totalOut = items.reduce((sum, item) => sum + item.pengeluaran, 0);
    renderEntries.push({
      kind: 'group',
      category,
      count: items.length,
      totalIn,
      totalOut,
    });
    items.forEach((item, idx) => {
      renderEntries.push({
        kind: 'row',
        row: { ...item, no: seqNo++ },
        zebraIdx: idx,
      });
    });
  }

  const dataRowCount = Math.max(1, pinnedRows.length + sortedExtraRows.length);
  const groupScale = 0.68;
  const totalUnits = dataRowCount + groupCount * groupScale;

  // 7 Columns summing exactly to CONTENT_W (2162px)
  const colWidths = [74, 410, 270, 270, 270, 568, 300];
  const colAligns: CanvasTextAlign[] = [
    'center',
    'left',
    'left',
    'right',
    'right',
    'left',
    'left',
  ];
  const headers = [
    'No',
    'Nama Pengeluaran / Pemasukan',
    'Kategori',
    'Pemasukan',
    'Pengeluaran',
    'Keterangan',
    'Jam & Pengupdate',
  ];

  // Prepare saldo breakdown grid items matching DailyReportView.tsx tfoot 100%
  const loanIn = payload.pinjamanMasuk || 0;
  const debtRepay = payload.pembayaranUtang || 0;
  const debtBalance = payload.saldoUtang || 0;
  const debtCount = payload.unpaidDebtCount || 0;
  const corpUnpaidVal = payload.corporateUnpaid ?? payload.corporateTotal;
  const corpPaidVal = payload.corporatePaid ?? 0;

  interface FooterSaldoItem {
    label: string;
    value: string;
    note?: string;
    labelColor: string;
    valueColor: string;
  }
  const footerSaldoItems: FooterSaldoItem[] = [
    {
      label: 'Saldo Tunai',
      value: formatRupiah(payload.saldoTunai),
      labelColor: '#475569',
      valueColor: payload.saldoTunai >= 0 ? '#047857' : '#DC2626',
    },
    {
      label: 'Non-Tunai',
      value: formatRupiah(payload.saldoNonTunai),
      note: corpPaidVal > 0 ? '(Tf + QRIS + Corp Lunas)' : '(Tf + QRIS)',
      labelColor: '#475569',
      valueColor: '#1E3A8A',
    },
    {
      label: 'Piutang Corp',
      value: formatRupiah(corpUnpaidVal),
      note: corpPaidVal > 0 ? `(Lunas ${formatRupiah(corpPaidVal)})` : undefined,
      labelColor: '#92400E',
      valueColor: '#B45309',
    },
  ];
  if (loanIn > 0) {
    footerSaldoItems.push({
      label: 'Pinjaman',
      value: formatRupiah(loanIn),
      note: '(Bukan omzet)',
      labelColor: '#BE123C',
      valueColor: '#BE123C',
    });
  }
  if (debtRepay > 0) {
    footerSaldoItems.push({
      label: 'Bayar Utang',
      value: formatRupiah(debtRepay),
      labelColor: '#047857',
      valueColor: '#047857',
    });
  }

  // Adaptive chrome density so light days fit comfortably on 1 A4 page and heavy/wrapped days expand cleanly
  const isDense = totalUnits > 16;
  const isUltraDense = totalUnits > 30;
  const headerStripH = isUltraDense ? 190 : isDense ? 208 : 226;
  const kpiGapY = isUltraDense ? 14 : 20;
  const kpiH = isUltraDense ? 84 : isDense ? 92 : 100;
  const tableGapY = isUltraDense ? 14 : 20;
  const tableHeaderH = isUltraDense ? 48 : isDense ? 56 : 64;

  const saldoGridRows = Math.ceil(footerSaldoItems.length / 2);
  const footerLineStep = 34;
  const footerRowH = Math.max(92, saldoGridRows * footerLineStep + 34);

  // Measure daily notes early — wrap ALL lines without clipping
  const cleanDailyNote = (payload.dailyNote || '').trim();
  const scratchCanvas = document.createElement('canvas');
  const scratchCtx = scratchCanvas.getContext('2d');
  if (!scratchCtx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const noteFontSize = isUltraDense ? 14 : isDense ? 15.5 : 17;
  let noteLines: string[] = [];
  if (cleanDailyNote) {
    scratchCtx.font = `500 ${noteFontSize}px ${SANS}`;
    noteLines = wrapMultilineNotes(scratchCtx, cleanDailyNote, CONTENT_W - 56);
  }
  const noteLineH = Math.round(noteFontSize * 1.48);
  const notesGap = noteLines.length > 0 ? (isUltraDense ? 14 : 18) : 0;
  const notesBoxH =
    noteLines.length > 0
      ? (isUltraDense ? 36 : 44) + noteLines.length * noteLineH + 18
      : 0;
  const bottomFooterReserve = 74 + notesGap + notesBoxH;

  const kpiY = headerStripH + kpiGapY;
  const tableTop = kpiY + kpiH + tableGapY;
  const availableRowsHBase =
    BASE_PAGE_H - tableTop - bottomFooterReserve - tableHeaderH - footerRowH;

  const idealBaseRowH = 62;
  const baseRowH = Math.max(
    40,
    Math.min(idealBaseRowH, Math.floor(availableRowsHBase / Math.max(1, totalUnits)))
  );
  const compact = baseRowH < 48;
  const fontBodySize = compact ? 15 : 18.5;
  const fontMoneySize = fontBodySize;
  const fontSmallSize = compact ? 13.5 : 15.5;
  const headerFontSize = compact ? 16 : 18;
  const bodyLineH = Math.round(fontBodySize * 1.32);
  const smallLineH = Math.round(fontSmallSize * 1.32);
  const rowPadY = compact ? 11 : 14;
  const groupH = groupCount > 0 ? Math.max(36, Math.round(baseRowH * groupScale)) : 0;

  // Pre-wrap EVERY cell of EVERY row and compute exact dynamic row heights so NOTHING is truncated!
  interface MeasuredRow {
    nameLines: string[];
    catLines: string[];
    noteLines: string[];
    timeText: string;
    byLines: string[];
    restoredLines: string[];
    height: number;
    isSplitNote: boolean;
  }
  const measuredRows = new Map<number, MeasuredRow>();
  let totalBodyH = 0;

  renderEntries.forEach((entry, entryIdx) => {
    if (entry.kind === 'group') {
      totalBodyH += groupH;
      return;
    }
    const row = entry.row;
    const padLeft = 20;

    // Name column
    scratchCtx.font = `${row.isPinned ? '700' : '600'} ${fontBodySize}px ${SANS}`;
    const nameLines = wrapTextFull(scratchCtx, row.name, colWidths[1] - padLeft - 18);

    // Category column
    const catLabel = row.isCorporate
      ? 'Tagihan Tempo'
      : row.isDebt && row.debtKind === 'borrow'
        ? row.category
        : row.isPinned && row.category === 'Default Harian'
          ? ''
          : row.category;
    scratchCtx.font = `${row.isPinned ? '500' : '600'} ${fontSmallSize + 1}px ${SANS}`;
    const catLines = catLabel ? wrapTextFull(scratchCtx, catLabel, colWidths[2] - 36) : [''];

    // Notes / Keterangan column
    const rawNote = row.notes || '—';
    const isSplitNote = rawNote.includes(' | ');
    const noteFontSz = isSplitNote ? Math.max(13.5, fontSmallSize) : fontSmallSize + 1;
    scratchCtx.font = `${isSplitNote ? '600' : '500'} ${noteFontSz}px ${SANS}`;
    const noteColLines = wrapNoteCellLines(scratchCtx, rawNote, colWidths[5] - 36);

    // Updated time + author + restored audit column
    let byLines: string[] = [];
    if (row.updatedTimeLabel && row.updatedByLabel) {
      scratchCtx.font = `500 ${Math.max(12.5, fontSmallSize - 1)}px ${SANS}`;
      byLines = wrapTextFull(scratchCtx, row.updatedByLabel, colWidths[6] - 36);
    }
    let restoredLines: string[] = [];
    if (row.restoredLabel) {
      scratchCtx.font = `600 ${Math.max(11, fontSmallSize - 2.5)}px ${SANS}`;
      restoredLines = wrapTextFull(scratchCtx, row.restoredLabel, colWidths[6] - 36);
    }

    const nameH = nameLines.length * bodyLineH;
    const catH = catLines.length * Math.round((fontSmallSize + 1) * 1.32);
    const noteH = noteColLines.length * Math.round(noteFontSz * 1.35);
    const restoredH =
      restoredLines.length > 0 ? 4 + restoredLines.length * Math.round(Math.max(11, fontSmallSize - 2.5) * 1.28) : 0;
    const metaH =
      (row.updatedTimeLabel
        ? Math.round(fontSmallSize * 1.35) +
          (byLines.length > 0 ? 4 + byLines.length * Math.round(Math.max(12.5, fontSmallSize - 1) * 1.3) : 0)
        : smallLineH) + restoredH;

    const neededContentH = Math.max(nameH, catH, noteH, metaH);
    const rowHeight = Math.max(baseRowH, neededContentH + rowPadY * 2);

    measuredRows.set(entryIdx, {
      nameLines,
      catLines,
      noteLines: noteColLines,
      timeText: row.updatedTimeLabel,
      byLines,
      restoredLines,
      height: rowHeight,
      isSplitNote,
    });
    totalBodyH += rowHeight;
  });

  const tableTotalH = tableHeaderH + totalBodyH + footerRowH;
  const neededPageH = tableTop + tableTotalH + bottomFooterReserve;
  const PAGE_H = neededPageH > BASE_PAGE_H ? neededPageH : BASE_PAGE_H;

  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  // White A4 background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Subtle themed A4 Header (transparent logo, holiday font when holiday, compact 3D mascot)
  const updateText = payload.latestUpdateLabel
    ? `Update terakhir: ${payload.latestUpdateLabel} · oleh ${payload.latestUpdatedBy}`
    : 'Belum ada pembaruan tersimpan pada tanggal ini';
  drawThemedReportHeader({
    ctx,
    pageW: PAGE_W,
    padX: PAD_X,
    headerH: headerStripH,
    palette,
    logoImg,
    mascotImg,
    isTransparentLogo,
    docBadge: 'LAPORAN KEUANGAN HARIAN',
    titleText: formatDateID(payload.dateISO),
    updateText,
    metaText: 'Dokumen Keuangan Resmi',
  });

  // 6 KPI Summary Cards matching the exact web reference model
  const kpiGap = 14;
  const kpiW = (CONTENT_W - kpiGap * 5) / 6;

  const kpiCards = [
    {
      label: 'Pemasukan Usaha',
      value: formatRupiah(payload.totalPemasukan),
      sub: loanIn > 0 ? `+ Pinjaman: ${formatRupiah(loanIn)}` : '',
      bg: '#FFFFFF',
      border: '#E2E8F0',
      labelColor: '#64748B',
      labelWeight: '500',
      valueColor: '#0040C0',
      subColor: '#94A3B8',
    },
    {
      label: 'Total Pengeluaran',
      value: formatRupiah(payload.totalPengeluaran),
      sub:
        debtRepay > 0
          ? `Bayar utang: ${formatRupiah(debtRepay)}`
          : `Saldo Kas: ${formatRupiah(payload.saldoBersih)}`,
      bg: '#FFFFFF',
      border: '#E2E8F0',
      labelColor: '#64748B',
      labelWeight: '500',
      valueColor: '#DC2626',
      subColor: '#94A3B8',
    },
    {
      label: 'Saldo Tunai',
      value: formatRupiah(payload.saldoTunai),
      sub: '',
      bg: '#FFFFFF',
      border: payload.saldoTunai >= 0 ? '#A7F3D0' : '#FECACA',
      labelColor: payload.saldoTunai >= 0 ? '#065F46' : '#991B1B',
      labelWeight: '500',
      valueColor: payload.saldoTunai >= 0 ? '#047857' : '#DC2626',
      subColor: '#64748B',
    },
    {
      label: 'Saldo Non-Tunai',
      value: formatRupiah(payload.saldoNonTunai),
      sub:
        (payload.corporatePaid ?? 0) > 0
          ? 'Tf + QRIS + Corp Lunas'
          : `Tf: ${formatRupiah(payload.tikikuTransfer)} · QRIS: ${formatRupiah(payload.tikikuQris)}`,
      bg: '#FFFFFF',
      border: '#C7D2FE',
      labelColor: '#3730A3',
      labelWeight: '500',
      valueColor: '#312E81',
      subColor: '#64748B',
    },
    {
      label: 'Tagihan Corporate',
      value: formatRupiah(payload.corporateUnpaid ?? payload.corporateTotal),
      sub:
        (payload.corporatePaid ?? 0) > 0
          ? `Lunas: ${formatRupiah(payload.corporatePaid!)}`
          : '',
      bg: '#FFFDF2',
      border: '#FDE68A',
      labelColor: '#92400E',
      labelWeight: '600',
      valueColor: '#B45309',
      subColor: '#A16207',
    },
    {
      label: 'Saldo Utang Harian',
      value: formatRupiah(debtBalance),
      sub: debtCount > 0 ? `${debtCount} belum lunas` : '',
      bg: debtBalance > 0 ? '#FFF6F7' : '#FFFFFF',
      border: debtBalance > 0 ? '#FECDD3' : '#E2E8F0',
      labelColor: debtBalance > 0 ? '#9F1239' : '#64748B',
      labelWeight: debtBalance > 0 ? '600' : '500',
      valueColor: debtBalance > 0 ? '#BE123C' : '#475569',
      subColor: debtBalance > 0 ? '#B03A52' : '#94A3B8',
    },
  ];

  kpiCards.forEach((card, idx) => {
    const cx = PAD_X + idx * (kpiW + kpiGap);
    ctx.save();
    drawRoundedRect(ctx, cx, kpiY, kpiW, kpiH, 14);
    ctx.fillStyle = card.bg;
    ctx.fill();
    ctx.strokeStyle = card.border;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    const kpiScale = kpiH / 102;
    const padL = 16;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = card.labelColor;
    ctx.font = `${card.labelWeight} ${Math.max(11, Math.round(13 * kpiScale))}px ${SANS}`;
    ctx.fillText(card.label, cx + padL, kpiY + Math.round(13 * kpiScale));

    const valSize = fitSingleLineFontSize(
      ctx,
      card.value,
      kpiW - padL * 2,
      '700',
      MONO,
      Math.max(18, Math.round(23 * kpiScale)),
      13
    );
    ctx.fillStyle = card.valueColor;
    ctx.font = `700 ${valSize}px ${MONO}`;
    ctx.fillText(card.value, cx + padL, kpiY + Math.round(36 * kpiScale));

    if (card.sub) {
      const subFontSz = Math.max(10.5, Math.round(11.5 * kpiScale));
      ctx.fillStyle = card.subColor;
      ctx.font = `400 ${subFontSz}px ${SANS}`;
      const subLines = wrapTextFull(ctx, card.sub, kpiW - padL * 2);
      subLines.forEach((sl, sIdx) => {
        ctx.fillText(sl, cx + padL, kpiY + Math.round(68 * kpiScale) + sIdx * Math.round(subFontSz * 1.24));
      });
    }
  });

  const headerH = tableHeaderH;

  // Outer table container rounded border clip
  ctx.save();
  drawRoundedRect(ctx, PAD_X, tableTop, CONTENT_W, tableTotalH, 12);
  ctx.clip();

  // Table Header Background (subtle themed dark header)
  ctx.fillStyle = palette.headerBg;
  ctx.fillRect(PAD_X, tableTop, CONTENT_W, headerH);

  // Thin themed accent underline under table header
  ctx.fillStyle = palette.accentSoft;
  ctx.fillRect(PAD_X, tableTop + headerH - 3, CONTENT_W, 3);

  // Header Labels & Vertical Borders
  let hx = PAD_X;
  headers.forEach((title, i) => {
    const cw = colWidths[i];
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(hx, tableTop);
      ctx.lineTo(hx, tableTop + headerH);
      ctx.stroke();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${headerFontSize}px ${SANS}`;
    ctx.textAlign = colAligns[i];
    ctx.textBaseline = 'middle';
    const tx =
      colAligns[i] === 'center'
        ? hx + cw / 2
        : colAligns[i] === 'right'
          ? hx + cw - 18
          : hx + 18;
    ctx.fillText(title, tx, tableTop + headerH / 2);
    hx += cw;
  });

  // Table Body Rows & Category Group Headers
  let cursorY = tableTop + headerH;
  const groupSpanLeftW = colWidths[0] + colWidths[1] + colWidths[2];
  const moneyInX = PAD_X + groupSpanLeftW;
  const moneyOutX = moneyInX + colWidths[3];

  renderEntries.forEach((entry, idx) => {
    if (entry.kind === 'group') {
      const gy = cursorY;
      ctx.fillStyle = palette.groupBg;
      ctx.fillRect(PAD_X, gy, CONTENT_W, groupH);

      // Top & bottom subtle borders
      ctx.strokeStyle = palette.groupBorder;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(PAD_X, gy);
      ctx.lineTo(PAD_X + CONTENT_W, gy);
      ctx.moveTo(PAD_X, gy + groupH);
      ctx.lineTo(PAD_X + CONTENT_W, gy + groupH);
      ctx.stroke();

      const midY = gy + groupH / 2;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';

      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(PAD_X, gy, CONTENT_W, groupH);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(PAD_X, gy);
      ctx.lineTo(PAD_X + CONTENT_W, gy);
      ctx.moveTo(PAD_X, gy + groupH);
      ctx.lineTo(PAD_X + CONTENT_W, gy + groupH);
      ctx.stroke();

      const labelFontSize = Math.max(9.5, Math.min(15, Math.round(groupH * 0.5)));
      const categoryLabel = `KATEGORI: ${entry.category.toUpperCase()}`;
      ctx.fillStyle = '#0F172A';
      ctx.font = `800 ${labelFontSize}px ${SANS}`;
      ctx.fillText(categoryLabel, PAD_X + 20, midY);

      cursorY += groupH;
      return;
    }

    const row = entry.row;
    const measured = measuredRows.get(idx)!;
    const ry = cursorY;
    const rH = measured.height;

    // Row fill color
    if (row.isCorporate && !row.isVerified) {
      ctx.fillStyle = '#FFFBEB';
    } else if (row.isDebt && row.debtKind === 'borrow') {
      ctx.fillStyle = '#FFF1F2';
    } else if (row.isDebt && row.debtKind === 'repay') {
      ctx.fillStyle = '#F0FDF4';
    } else if (row.isVerified) {
      ctx.fillStyle = '#ECFDF5';
    } else if (row.isPinned) {
      ctx.fillStyle = entry.zebraIdx % 2 === 0 ? '#F8FAFC' : '#F1F5F9';
    } else {
      ctx.fillStyle = entry.zebraIdx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    }
    ctx.fillRect(PAD_X, ry, CONTENT_W, rH);

    // Subtle bottom divider
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(PAD_X, ry + rH);
    ctx.lineTo(PAD_X + CONTENT_W, ry + rH);
    ctx.stroke();

    // Subtle separator line after 6 pinned rows if there are extra rows
    if (
      row.isPinned &&
      idx < renderEntries.length - 1 &&
      renderEntries[idx + 1].kind !== 'row'
    ) {
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(PAD_X, ry + rH);
      ctx.lineTo(PAD_X + CONTENT_W, ry + rH);
      ctx.stroke();
    }

    let rx = PAD_X;
    for (let c = 0; c < colWidths.length; c += 1) {
      const cw = colWidths[c];
      if (c > 0) {
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx, ry + rH);
        ctx.stroke();
      }

      const midY = ry + rH / 2;
      ctx.textBaseline = 'middle';

      if (c === 0) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#475569';
        ctx.font = `700 ${fontSmallSize}px ${MONO}`;
        ctx.fillText(String(row.no), rx + cw / 2, midY);
      } else if (c === 1) {
        ctx.textAlign = 'left';
        const padLeft = 20;
        ctx.fillStyle = '#0F172A';
        ctx.font = `${row.isPinned ? '700' : '600'} ${fontBodySize}px ${SANS}`;
        const lines = measured.nameLines;
        const startY = midY - ((lines.length - 1) * bodyLineH) / 2;
        lines.forEach((line, lIdx) => {
          ctx.fillText(line, rx + padLeft, startY + lIdx * bodyLineH);
        });
      } else if (c === 2) {
        ctx.textAlign = 'left';
        ctx.fillStyle = row.isCorporate
          ? '#B45309'
          : row.isDebt && row.debtKind === 'borrow'
            ? '#BE123C'
            : row.isDebt && row.debtKind === 'repay'
              ? '#047857'
              : row.isPinned
                ? '#64748B'
                : '#334155';
        const catFontSz = fontSmallSize + 1;
        const catLH = Math.round(catFontSz * 1.32);
        ctx.font = `${row.isPinned ? '500' : '600'} ${catFontSz}px ${SANS}`;
        const lines = measured.catLines;
        const startY = midY - ((lines.length - 1) * catLH) / 2;
        lines.forEach((line, lIdx) => {
          ctx.fillText(line, rx + 18, startY + lIdx * catLH);
        });
      } else if (c === 3) {
        if (row.pemasukan > 0) {
          ctx.fillStyle = row.isCorporate
            ? '#B45309'
            : row.isDebt && row.debtKind === 'borrow'
              ? '#BE123C'
              : '#0040C0';
          ctx.font = `700 ${fontMoneySize}px ${MONO}`;
          ctx.textAlign = 'left';
          ctx.fillText('Rp', rx + 18, midY);
          ctx.textAlign = 'right';
          ctx.fillText(row.pemasukan.toLocaleString('id-ID'), rx + cw - 18, midY);
        } else {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#CBD5E1';
          ctx.font = `500 ${fontMoneySize}px ${MONO}`;
          ctx.fillText('—', rx + cw - 18, midY);
        }
      } else if (c === 4) {
        if (row.pengeluaran > 0) {
          ctx.fillStyle = '#DC2626';
          ctx.font = `700 ${fontMoneySize}px ${MONO}`;
          ctx.textAlign = 'left';
          ctx.fillText('Rp', rx + 18, midY);
          ctx.textAlign = 'right';
          ctx.fillText(row.pengeluaran.toLocaleString('id-ID'), rx + cw - 18, midY);
        } else {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#CBD5E1';
          ctx.font = `500 ${fontMoneySize}px ${MONO}`;
          ctx.fillText('—', rx + cw - 18, midY);
        }
      } else if (c === 5) {
        ctx.textAlign = 'left';
        ctx.fillStyle = row.notes ? '#334155' : '#94A3B8';
        const noteFontSz = measured.isSplitNote ? Math.max(13.5, fontSmallSize) : fontSmallSize + 1;
        const noteLH = Math.round(noteFontSz * 1.35);
        ctx.font = `${measured.isSplitNote ? '600' : '500'} ${noteFontSz}px ${SANS}`;
        const lines = measured.noteLines;
        const startY = midY - ((lines.length - 1) * noteLH) / 2;
        lines.forEach((line, lIdx) => {
          ctx.fillText(line, rx + 18, startY + lIdx * noteLH);
        });
      } else if (c === 6) {
        ctx.textAlign = 'left';
        if (measured.timeText) {
          const timeLH = Math.round(fontSmallSize * 1.35);
          const byFontSz = Math.max(12.5, fontSmallSize - 1);
          const byLH = Math.round(byFontSz * 1.3);
          const resFontSz = Math.max(11, fontSmallSize - 2.5);
          const resLH = Math.round(resFontSz * 1.28);
          const totalMetaH =
            timeLH +
            (measured.byLines.length > 0 ? 4 + measured.byLines.length * byLH : 0) +
            (measured.restoredLines.length > 0 ? 4 + measured.restoredLines.length * resLH : 0);
          let my = midY - totalMetaH / 2 + timeLH / 2;

          ctx.fillStyle = '#1E293B';
          ctx.font = `700 ${fontSmallSize}px ${MONO}`;
          ctx.fillText(measured.timeText, rx + 18, my);
          my += timeLH / 2 + 4 + byLH / 2;

          if (measured.byLines.length > 0) {
            ctx.fillStyle = '#64748B';
            ctx.font = `500 ${byFontSz}px ${SANS}`;
            measured.byLines.forEach((bl, bIdx) => {
              ctx.fillText(bl, rx + 18, my + bIdx * byLH);
            });
            my += (measured.byLines.length - 1) * byLH + byLH / 2 + 4 + resLH / 2;
          }

          if (measured.restoredLines.length > 0) {
            ctx.fillStyle = '#047857';
            ctx.font = `600 ${resFontSz}px ${SANS}`;
            measured.restoredLines.forEach((rl, rIdx) => {
              ctx.fillText(rl, rx + 18, my + rIdx * resLH);
            });
          }
        } else {
          ctx.fillStyle = '#94A3B8';
          ctx.font = `500 ${fontSmallSize}px ${SANS}`;
          ctx.fillText('Belum diisi', rx + 18, midY);
        }
      }

      rx += cw;
    }

    cursorY += rH;
  });

  // Table Footer Total Row
  const fy = cursorY;
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(PAD_X, fy, CONTENT_W, footerRowH);

  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(PAD_X, fy);
  ctx.lineTo(PAD_X + CONTENT_W, fy);
  ctx.stroke();

  const labelSpanW = colWidths[0] + colWidths[1] + colWidths[2];
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#334155';
  ctx.font = `800 19px ${SANS}`;
  ctx.fillText(
    `TOTAL HARIAN (${formatDateID(payload.dateISO).toUpperCase()})`,
    PAD_X + labelSpanW - 22,
    fy + footerRowH / 2
  );

  // Vertical dividers in footer
  let fx = PAD_X + labelSpanW;
  const drawVLine = (xPos: number) => {
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xPos, fy);
    ctx.lineTo(xPos, fy + footerRowH);
    ctx.stroke();
  };

  drawVLine(fx);
  ctx.fillStyle = '#0040C0';
  ctx.font = `700 22px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('Rp', fx + 18, fy + footerRowH / 2);
  ctx.textAlign = 'right';
  ctx.fillText(payload.totalPemasukan.toLocaleString('id-ID'), fx + colWidths[3] - 18, fy + footerRowH / 2);

  fx += colWidths[3];
  drawVLine(fx);
  ctx.fillStyle = '#DC2626';
  ctx.font = `700 22px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('Rp', fx + 18, fy + footerRowH / 2);
  ctx.textAlign = 'right';
  ctx.fillText(payload.totalPengeluaran.toLocaleString('id-ID'), fx + colWidths[4] - 18, fy + footerRowH / 2);

  fx += colWidths[4];
  drawVLine(fx);

  // Synced 2-column Rincian Saldo grid matching DailyReportView.tsx tfoot 100%
  const gridPadX = 24;
  const gridW = colWidths[5] + colWidths[6] - gridPadX * 2;
  const colGapX = 36;
  const cellW = (gridW - colGapX) / 2;
  const totalGridH = saldoGridRows * footerLineStep;
  const gridStartY = fy + (footerRowH - totalGridH) / 2 + footerLineStep / 2;

  footerSaldoItems.forEach((item, i) => {
    const colIdx = i % 2;
    const rowIdx = Math.floor(i / 2);
    const cellX = fx + gridPadX + colIdx * (cellW + colGapX);
    const cy = gridStartY + rowIdx * footerLineStep;

    ctx.textBaseline = 'middle';
    ctx.font = `800 17px ${MONO}`;
    const valueW = ctx.measureText(item.value).width;

    ctx.textAlign = 'left';
    ctx.fillStyle = item.labelColor;
    ctx.font = `700 15.5px ${SANS}`;
    const labelW = ctx.measureText(item.label).width;

    if (item.note) {
      ctx.font = `500 11.5px ${SANS}`;
      const noteW = ctx.measureText(item.note).width;
      const fitsInline = labelW + 8 + noteW + 14 + valueW <= cellW;
      if (fitsInline) {
        ctx.fillStyle = item.labelColor;
        ctx.font = `700 15.5px ${SANS}`;
        ctx.fillText(item.label, cellX, cy);
        ctx.fillStyle = '#64748B';
        ctx.font = `500 11.5px ${SANS}`;
        ctx.fillText(item.note, cellX + labelW + 8, cy);
      } else {
        ctx.fillStyle = item.labelColor;
        ctx.font = `700 14.5px ${SANS}`;
        ctx.fillText(item.label, cellX, cy - 7);
        ctx.fillStyle = '#64748B';
        ctx.font = `500 11px ${SANS}`;
        ctx.fillText(item.note, cellX, cy + 9);
      }
    } else {
      ctx.fillStyle = item.labelColor;
      ctx.font = `700 15.5px ${SANS}`;
      ctx.fillText(item.label, cellX, cy);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = item.valueColor;
    ctx.font = `800 17px ${MONO}`;
    ctx.fillText(item.value, cellX + cellW, cy);
  });

  ctx.restore();

  // Crisp outer border around the rounded table
  ctx.save();
  drawRoundedRect(ctx, PAD_X, tableTop, CONTENT_W, tableTotalH, 12);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Optional Catatan / Notes Harian Box (excluded from totals, matching reference box model)
  if (noteLines.length > 0) {
    const noteY = tableTop + tableTotalH + notesGap;
    ctx.save();
    drawRoundedRect(ctx, PAD_X, noteY, CONTENT_W, notesBoxH, 16);
    ctx.fillStyle = '#FFFDF2';
    ctx.fill();
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#92400E';
    ctx.font = `600 15px ${SANS}`;
    ctx.fillText('Catatan / Notes Harian', PAD_X + 24, noteY + 16);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#78350F';
    noteLines.forEach((line, idx) => {
      const ly = noteY + (isUltraDense ? 36 : 44) + idx * noteLineH;
      const parsed = parseCorporateNoteLine(line);
      if (!parsed) {
        ctx.font = `400 ${noteFontSize}px ${SANS}`;
        ctx.fillText(line, PAD_X + 24, ly);
        return;
      }
      let lx = PAD_X + 24;
      const segments: Array<{ text: string; bold: boolean }> = [
        { text: 'Pengiriman Corporate ', bold: false },
        { text: parsed.companyPart, bold: true },
        { text: ' Resi ', bold: false },
        { text: parsed.resiPart, bold: true },
        { text: ' ', bold: false },
        { text: parsed.amountPart, bold: true },
      ];
      for (const seg of segments) {
        ctx.font = `${seg.bold ? 700 : 400} ${noteFontSize}px ${SANS}`;
        ctx.fillText(seg.text, lx, ly);
        lx += ctx.measureText(seg.text).width;
      }
    });
  }

  // Bottom Document Footer Metadata + subtle themed bottom bar
  drawThemedReportFooter({
    ctx,
    pageW: PAGE_W,
    pageH: PAGE_H,
    padX: PAD_X,
    palette,
    downloadedAtLabel: formatNowLocalTz(),
    downloadedByName: payload.downloadedByName,
  });

  // Convert to JPG & trigger automatic download
  const fileName = `KEUANGAN_${formatFilenameDate(payload.dateISO)}.jpg`;
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.94)
  );
  if (!blob) {
    throw new Error('Gagal membuat file JPG');
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return fileName;
}
