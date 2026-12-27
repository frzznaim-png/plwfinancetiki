import { DEFAULT_BRANCH, getCategorySortRank } from '../types/finance';
import { formatDateID, formatRupiah } from './formatters';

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
  latestUpdateLabel: string;
  latestUpdatedBy: string;
  dailyNote?: string;
}

// A4 Landscape proportions (297mm x 210mm) at ~200 DPI
const PAGE_W = 2338;
const PAGE_H = 1654;
const PAD_X = 88;
const CONTENT_W = PAGE_W - PAD_X * 2;
const LOGO_SRC = '/assets/aistudio/image_b0f2eab0.png';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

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

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const clean = text.trim();
  if (!clean) return [''];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines) {
        const lastIdx = lines.length - 1;
        let clipped = lines[lastIdx];
        while (clipped.length > 0 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1);
        }
        lines[lastIdx] = `${clipped}…`;
        return lines;
      }
      // Handle single very long word
      if (ctx.measureText(word).width > maxWidth) {
        let part = word;
        while (part.length > 0 && ctx.measureText(`${part}…`).width > maxWidth) {
          part = part.slice(0, -1);
        }
        current = `${part}…`;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function wrapMultilineNotes(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 6
): string[] {
  const rawLines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (rawLines.length === 0) return [];

  const result: string[] = [];
  for (const rawLine of rawLines) {
    if (result.length >= maxLines) break;
    const remaining = maxLines - result.length;
    const wrapped = wrapTextLines(ctx, rawLine, maxWidth, remaining);
    result.push(...wrapped);
  }
  return result.slice(0, maxLines);
}

function formatFilenameDate(dateISO: string): string {
  const parts = dateISO.split('-');
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateISO;
}

function formatNowWIB(): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta',
    })
      .format(new Date())
      .replace('.', ':');
  } catch {
    return new Date().toLocaleString('id-ID');
  }
}

export async function downloadDailyReportAsJpg(
  payload: DailyReportJpgPayload
): Promise<string> {
  // Ensure web fonts are loaded when available
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback system fonts
    }
  }

  const logoImg = await loadImage(LOGO_SRC);

  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const SANS = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
  const MONO = '"JetBrains Mono", "Consolas", "Courier New", monospace';

  // White A4 background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Subtle paper background wash below header
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, PAGE_W, 250);

  // Top TIKI Corporate Blue -> Red Accent Bar
  const accentGrad = ctx.createLinearGradient(0, 0, PAGE_W, 0);
  accentGrad.addColorStop(0, '#002B7F');
  accentGrad.addColorStop(0.72, '#0040C0');
  accentGrad.addColorStop(0.72, '#DC2626');
  accentGrad.addColorStop(1, '#DC2626');
  ctx.fillStyle = accentGrad;
  ctx.fillRect(0, 0, PAGE_W, 18);

  // Header Left: TiKi Logo + Company Name + Branch
  const logoFrameW = 240;
  const logoFrameH = 54;
  const logoX = PAD_X;
  const logoY = 58;

  if (logoImg) {
    // Draw cropped landscape logo cleanly inside a white pill-less box
    ctx.save();
    drawRoundedRect(ctx, logoX, logoY, logoFrameW + 16, logoFrameH + 14, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.clip();

    // Source PNG is 1:1 with centered horizontal TiKi wordmark; crop vertical whitespace
    const srcW = logoImg.naturalWidth;
    const srcH = logoImg.naturalHeight;
    const cropY = Math.round(srcH * 0.36);
    const cropH = Math.round(srcH * 0.28);
    ctx.drawImage(
      logoImg,
      0,
      cropY,
      srcW,
      cropH,
      logoX + 8,
      logoY + 7,
      logoFrameW,
      logoFrameH
    );
    ctx.restore();
  } else {
    ctx.fillStyle = '#002B7F';
    ctx.font = `800 40px ${SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('TiKi', logoX, logoY + 28);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#002B7F';
  ctx.font = `800 28px ${SANS}`;
  ctx.fillText('PT. TIKI IRHANA BERKAH', PAD_X, 146);

  ctx.fillStyle = '#475569';
  ctx.font = `600 21px ${SANS}`;
  ctx.fillText(DEFAULT_BRANCH, PAD_X, 184);

  // Header Right: Report Title, Date, Last Update Meta
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0040C0';
  ctx.font = `700 18px ${SANS}`;
  ctx.fillText('LAPORAN KEUANGAN HARIAN', PAGE_W - PAD_X, 62);

  ctx.fillStyle = '#0F172A';
  ctx.font = `800 42px ${SANS}`;
  ctx.fillText(formatDateID(payload.dateISO), PAGE_W - PAD_X, 94);

  ctx.fillStyle = '#475569';
  ctx.font = `500 20px ${SANS}`;
  const updateText = payload.latestUpdateLabel
    ? `Update terakhir: ${payload.latestUpdateLabel} WIB · oleh ${payload.latestUpdatedBy}`
    : 'Belum ada pembaruan tersimpan pada tanggal ini';
  ctx.fillText(updateText, PAGE_W - PAD_X, 154);

  ctx.fillStyle = '#94A3B8';
  ctx.font = `500 17px ${SANS}`;
  ctx.fillText(`Dokumen Keuangan Resmi · ${payload.rows.length} baris laporan`, PAGE_W - PAD_X, 188);

  // Header Divider Line
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD_X, 250);
  ctx.lineTo(PAGE_W - PAD_X, 250);
  ctx.stroke();

  // 5 Colored KPI Summary Cards (with Tagihan Corporate separated from cash & non-cash balances)
  const kpiY = 282;
  const kpiH = 128;
  const kpiGap = 18;
  const kpiW = (CONTENT_W - kpiGap * 4) / 5;

  const kpiCards = [
    {
      label: 'PEMASUKAN DITERIMA',
      value: formatRupiah(payload.totalPemasukan),
      sub: 'Tanpa tagihan corporate',
      bg: '#EFF6FF',
      border: '#BFDBFE',
      accent: '#0040C0',
      valueColor: '#0040C0',
    },
    {
      label: 'TOTAL PENGELUARAN',
      value: formatRupiah(payload.totalPengeluaran),
      sub: `Saldo Kas: ${formatRupiah(payload.saldoBersih)}`,
      bg: '#FEF2F2',
      border: '#FECACA',
      accent: '#DC2626',
      valueColor: '#DC2626',
    },
    {
      label: 'SALDO TUNAI',
      value: formatRupiah(payload.saldoTunai),
      sub: 'Kas fisik di tangan',
      bg: payload.saldoTunai >= 0 ? '#ECFDF5' : '#FEF2F2',
      border: payload.saldoTunai >= 0 ? '#A7F3D0' : '#FECACA',
      accent: payload.saldoTunai >= 0 ? '#059669' : '#DC2626',
      valueColor: payload.saldoTunai >= 0 ? '#047857' : '#DC2626',
    },
    {
      label: 'SALDO NON-TUNAI',
      value: formatRupiah(payload.saldoNonTunai),
      sub: `Tf: ${formatRupiah(payload.tikikuTransfer)} · QRIS: ${formatRupiah(payload.tikikuQris)}`,
      bg: '#EEF2FF',
      border: '#C7D2FE',
      accent: '#3730A3',
      valueColor: '#1E3A8A',
    },
    {
      label: 'TAGIHAN CORPORATE',
      value: formatRupiah(payload.corporateTotal),
      sub: 'Tempo · terpisah dari saldo',
      bg: '#FFFBEB',
      border: '#FDE68A',
      accent: '#D97706',
      valueColor: '#B45309',
    },
  ];

  kpiCards.forEach((card, idx) => {
    const cx = PAD_X + idx * (kpiW + kpiGap);
    ctx.save();
    drawRoundedRect(ctx, cx, kpiY, kpiW, kpiH, 14);
    ctx.fillStyle = card.bg;
    ctx.fill();
    ctx.strokeStyle = card.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Left colored stripe
    ctx.clip();
    ctx.fillStyle = card.accent;
    ctx.fillRect(cx, kpiY, 8, kpiH);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#475569';
    ctx.font = `700 14px ${SANS}`;
    ctx.fillText(card.label, cx + 22, kpiY + 20);

    ctx.fillStyle = card.valueColor;
    ctx.font = `700 27px ${MONO}`;
    ctx.fillText(card.value, cx + 22, kpiY + 50);

    ctx.fillStyle = '#64748B';
    ctx.font = `500 13.5px ${SANS}`;
    const subLines = wrapTextLines(ctx, card.sub, kpiW - 36, 1);
    ctx.fillText(subLines[0], cx + 22, kpiY + 94);
  });

  // Optional Daily Notes box sizing (excluded from all totals)
  const cleanDailyNote = (payload.dailyNote || '').trim();
  ctx.font = `500 17px ${SANS}`;
  const noteLines = cleanDailyNote
    ? wrapMultilineNotes(ctx, cleanDailyNote, CONTENT_W - 56, 6)
    : [];
  const noteLineH = 26;
  const notesGap = noteLines.length > 0 ? 22 : 0;
  const notesBoxH = noteLines.length > 0 ? 50 + noteLines.length * noteLineH + 18 : 0;

  // Table Geometry
  const tableTop = 442;
  const headerH = 66;
  const footerRowH = 98;
  const bottomFooterReserve = 82 + notesGap + notesBoxH;
  const maxTableAreaH = PAGE_H - tableTop - bottomFooterReserve;
  const availableRowsH = maxTableAreaH - headerH - footerRowH;

  // Group and sort extra rows by canonical category order (Pengiriman Outgo -> Sub Agen -> Penerusan Langsung -> Bensin -> ATK -> Lain-lain)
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

  // Dynamic row height so all pinned rows, category group headers, and extra rows fit cleanly on 1 A4 Landscape page
  const dataRowCount = Math.max(1, pinnedRows.length + sortedExtraRows.length);
  const groupScale = 0.62;
  const totalUnits = dataRowCount + groupCount * groupScale;
  const idealRowH = 72;
  const rowH = Math.max(30, Math.min(idealRowH, Math.floor(availableRowsH / totalUnits)));
  const groupH = groupCount > 0 ? Math.max(24, Math.round(rowH * groupScale)) : 0;
  const compact = rowH < 50;
  const fontBodySize = compact ? 14.5 : 19.5;
  const fontMoneySize = compact ? 14.5 : 19.5;
  const fontSmallSize = compact ? 12.5 : 16;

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
    'Pemasukan (Rp)',
    'Pengeluaran (Rp)',
    'Keterangan',
    'Jam & Pengupdate',
  ];

  // Outer table container rounded border clip
  const tableTotalH = headerH + dataRowCount * rowH + groupCount * groupH + footerRowH;
  ctx.save();
  drawRoundedRect(ctx, PAD_X, tableTop, CONTENT_W, tableTotalH, 12);
  ctx.clip();

  // Table Header Background
  ctx.fillStyle = '#002B7F';
  ctx.fillRect(PAD_X, tableTop, CONTENT_W, headerH);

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
    ctx.font = `700 18px ${SANS}`;
    ctx.textAlign = colAligns[i];
    ctx.textBaseline = 'middle';
    const tx =
      colAligns[i] === 'center'
        ? hx + cw / 2
        : colAligns[i] === 'right'
          ? hx + cw - 20
          : hx + 20;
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
      ctx.fillStyle = '#EEF2FF';
      ctx.fillRect(PAD_X, gy, CONTENT_W, groupH);

      // Left navy accent tick
      ctx.fillStyle = '#0040C0';
      ctx.fillRect(PAD_X, gy, 6, groupH);

      // Top & bottom subtle borders
      ctx.strokeStyle = '#C7D2FE';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(PAD_X, gy);
      ctx.lineTo(PAD_X + CONTENT_W, gy);
      ctx.moveTo(PAD_X, gy + groupH);
      ctx.lineTo(PAD_X + CONTENT_W, gy + groupH);
      ctx.stroke();

      const midY = gy + groupH / 2;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#002B7F';
      ctx.font = `800 ${Math.max(12, Math.min(16, groupH - 12))}px ${SANS}`;
      ctx.fillText(
        `KATEGORI: ${entry.category.toUpperCase()}  (${entry.count} baris)`,
        PAD_X + 20,
        midY
      );

      // Category Subtotals aligned with Pemasukan & Pengeluaran columns
      ctx.font = `700 ${Math.max(12, Math.min(15, groupH - 13))}px ${MONO}`;
      if (entry.totalIn > 0) {
        ctx.fillStyle = '#0040C0';
        ctx.textAlign = 'left';
        ctx.fillText('Rp', moneyInX + 18, midY);
        ctx.textAlign = 'right';
        ctx.fillText(entry.totalIn.toLocaleString('id-ID'), moneyInX + colWidths[3] - 18, midY);
      }
      if (entry.totalOut > 0) {
        ctx.fillStyle = '#DC2626';
        ctx.textAlign = 'left';
        ctx.fillText('Rp', moneyOutX + 18, midY);
        ctx.textAlign = 'right';
        ctx.fillText(entry.totalOut.toLocaleString('id-ID'), moneyOutX + colWidths[4] - 18, midY);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748B';
      ctx.font = `600 ${Math.max(11, Math.min(13, groupH - 14))}px ${SANS}`;
      ctx.fillText('Subtotal kategori', moneyOutX + colWidths[4] + 20, midY);

      cursorY += groupH;
      return;
    }

    const row = entry.row;
    const ry = cursorY;

    // Row fill color
    if (row.isCorporate && !row.isVerified) {
      ctx.fillStyle = '#FFFBEB';
    } else if (row.isVerified) {
      ctx.fillStyle = '#ECFDF5';
    } else if (row.isPinned) {
      ctx.fillStyle = entry.zebraIdx % 2 === 0 ? '#F8FAFC' : '#F1F5F9';
    } else {
      ctx.fillStyle = entry.zebraIdx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    }
    ctx.fillRect(PAD_X, ry, CONTENT_W, rowH);

    // Subtle bottom divider
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(PAD_X, ry + rowH);
    ctx.lineTo(PAD_X + CONTENT_W, ry + rowH);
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
      ctx.moveTo(PAD_X, ry + rowH);
      ctx.lineTo(PAD_X + CONTENT_W, ry + rowH);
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
        ctx.lineTo(rx, ry + rowH);
        ctx.stroke();
      }

      const midY = ry + rowH / 2;
      ctx.textBaseline = 'middle';

      if (c === 0) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#475569';
        ctx.font = `700 ${fontSmallSize}px ${MONO}`;
        ctx.fillText(String(row.no), rx + cw / 2, midY);
      } else if (c === 1) {
        ctx.textAlign = 'left';
        const padLeft = row.isPinned ? 36 : 20;
        if (row.isPinned) {
          ctx.fillStyle = '#0040C0';
          ctx.beginPath();
          ctx.arc(rx + 20, midY, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#0F172A';
        ctx.font = `${row.isPinned ? '700' : '600'} ${fontBodySize}px ${SANS}`;
        const lines = wrapTextLines(ctx, row.name, cw - padLeft - 16, compact ? 1 : 2);
        if (lines.length === 1) {
          ctx.fillText(lines[0], rx + padLeft, midY);
        } else {
          ctx.fillText(lines[0], rx + padLeft, midY - fontBodySize * 0.62);
          ctx.fillText(lines[1], rx + padLeft, midY + fontBodySize * 0.62);
        }
      } else if (c === 2) {
        ctx.textAlign = 'left';
        ctx.fillStyle = row.isCorporate ? '#B45309' : row.isPinned ? '#64748B' : '#334155';
        ctx.font = `${row.isPinned ? 'italic 500' : '500'} ${fontSmallSize + 2}px ${SANS}`;
        const catLabel = row.isCorporate ? `${row.category} (Tempo)` : row.category;
        const lines = wrapTextLines(ctx, catLabel, cw - 34, 1);
        ctx.fillText(lines[0], rx + 20, midY);
      } else if (c === 3) {
        if (row.pemasukan > 0) {
          ctx.fillStyle = row.isCorporate ? '#B45309' : '#0040C0';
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
        const noteText = row.notes || '—';
        if (noteText.includes(' | ') && !compact) {
          const parts = noteText.split(' | ').slice(0, 3);
          const lineH = Math.min(20, Math.floor((rowH - 12) / parts.length));
          const startY = midY - ((parts.length - 1) * lineH) / 2;
          ctx.font = `600 ${Math.max(13, lineH - 4)}px ${SANS}`;
          parts.forEach((part, pIdx) => {
            const clipped = wrapTextLines(ctx, part, cw - 36, 1)[0];
            ctx.fillText(clipped, rx + 20, startY + pIdx * lineH);
          });
        } else {
          ctx.font = `500 ${fontSmallSize + 2}px ${SANS}`;
          const lines = wrapTextLines(ctx, noteText, cw - 36, compact ? 1 : 2);
          if (lines.length === 1) {
            ctx.fillText(lines[0], rx + 20, midY);
          } else {
            ctx.fillText(lines[0], rx + 20, midY - (fontSmallSize + 2) * 0.62);
            ctx.fillText(lines[1], rx + 20, midY + (fontSmallSize + 2) * 0.62);
          }
        }
      } else if (c === 6) {
        ctx.textAlign = 'left';
        if (row.updatedTimeLabel) {
          ctx.fillStyle = '#1E293B';
          ctx.font = `700 ${fontSmallSize}px ${MONO}`;
          ctx.fillText(`${row.updatedTimeLabel} WIB`, rx + 18, compact ? midY : midY - 11);
          if (!compact && row.updatedByLabel) {
            ctx.fillStyle = '#64748B';
            ctx.font = `500 ${fontSmallSize - 1}px ${SANS}`;
            const byLines = wrapTextLines(ctx, row.updatedByLabel, cw - 34, 1);
            ctx.fillText(byLines[0], rx + 18, midY + 13);
          }
        } else {
          ctx.fillStyle = '#94A3B8';
          ctx.font = `500 ${fontSmallSize}px ${SANS}`;
          ctx.fillText('Belum diisi', rx + 18, midY);
        }
      }

      rx += cw;
    }

    cursorY += rowH;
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
  ctx.textAlign = 'left';
  const line1Y = fy + footerRowH * 0.24;
  const line2Y = fy + footerRowH * 0.52;
  const line3Y = fy + footerRowH * 0.8;

  ctx.fillStyle = '#475569';
  ctx.font = `700 15.5px ${SANS}`;
  ctx.fillText('Saldo Tunai:', fx + 20, line1Y);
  ctx.fillStyle = payload.saldoTunai >= 0 ? '#047857' : '#DC2626';
  ctx.font = `800 18.5px ${MONO}`;
  ctx.fillText(formatRupiah(payload.saldoTunai), fx + 152, line1Y);

  ctx.fillStyle = '#475569';
  ctx.font = `700 15.5px ${SANS}`;
  ctx.fillText('Saldo Non-Tunai:', fx + 20, line2Y);
  const nonTunaiText = formatRupiah(payload.saldoNonTunai);
  ctx.fillStyle = '#1E3A8A';
  ctx.font = `800 18.5px ${MONO}`;
  ctx.fillText(nonTunaiText, fx + 178, line2Y);
  const nonTunaiWidth = ctx.measureText(nonTunaiText).width;
  ctx.fillStyle = '#64748B';
  ctx.font = `500 13.5px ${SANS}`;
  ctx.fillText('(Tf + QRIS)', fx + 178 + nonTunaiWidth + 10, line2Y);

  ctx.fillStyle = '#92400E';
  ctx.font = `700 15px ${SANS}`;
  ctx.fillText('Tagihan Corp:', fx + 20, line3Y);
  const corpText = formatRupiah(payload.corporateTotal);
  ctx.fillStyle = '#B45309';
  ctx.font = `800 17.5px ${MONO}`;
  ctx.fillText(corpText, fx + 152, line3Y);
  const corpWidth = ctx.measureText(corpText).width;
  ctx.fillStyle = '#B45309';
  ctx.font = `500 13px ${SANS}`;
  ctx.fillText('(Terpisah)', fx + 152 + corpWidth + 10, line3Y);

  ctx.restore();

  // Crisp outer border around the rounded table
  ctx.save();
  drawRoundedRect(ctx, PAD_X, tableTop, CONTENT_W, tableTotalH, 12);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Optional Catatan / Notes Harian Box (excluded from totals)
  if (noteLines.length > 0) {
    const noteY = tableTop + tableTotalH + notesGap;
    ctx.save();
    drawRoundedRect(ctx, PAD_X, noteY, CONTENT_W, notesBoxH, 12);
    ctx.fillStyle = '#FFFBEB';
    ctx.fill();
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.clip();
    ctx.fillStyle = '#D97706';
    ctx.fillRect(PAD_X, noteY, 8, notesBoxH);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#92400E';
    ctx.font = `800 15px ${SANS}`;
    ctx.fillText('CATATAN / NOTES HARIAN', PAD_X + 26, noteY + 16);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#B45309';
    ctx.font = `500 14px ${SANS}`;
    ctx.fillText(
      'Hanya sebagai catatan — tidak masuk perhitungan rekapitulasi',
      PAD_X + CONTENT_W - 24,
      noteY + 16
    );

    ctx.textAlign = 'left';
    ctx.fillStyle = '#451A03';
    ctx.font = `500 17px ${SANS}`;
    noteLines.forEach((line, idx) => {
      ctx.fillText(line, PAD_X + 26, noteY + 46 + idx * noteLineH);
    });
  }

  // Bottom Document Footer Metadata
  const footerLineY = PAGE_H - 64;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD_X, footerLineY);
  ctx.lineTo(PAGE_W - PAD_X, footerLineY);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = `600 16px ${SANS}`;
  ctx.fillText(
    `PT. TIKI IRHANA BERKAH · ${DEFAULT_BRANCH} · #PaketmuDuniaku · TIKI Lebih Mudah Kirim Paket`,
    PAD_X,
    footerLineY + 28
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = `500 16px ${SANS}`;
  ctx.fillText(`Diunduh pada: ${formatNowWIB()} WIB`, PAGE_W - PAD_X, footerLineY + 28);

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
