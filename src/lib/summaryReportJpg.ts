import { DEFAULT_BRANCH, EXPENSE_PIE_COLORS, getCategorySortRank } from '../types/finance';
import { formatRupiah } from './formatters';

export interface SummaryPeriodRow {
  label: string;
  count: number;
  pemasukan: number;
  pengeluaran: number;
  saldo: number;
}

export interface SummaryCategoryRow {
  category: string;
  count: number;
  pemasukan: number;
  pengeluaran: number;
}

export interface SummaryReportJpgPayload {
  fileName: string; // e.g., REKAP_BULANAN_DESEMBER_2026.jpg
  docBadge: string; // e.g., REKAPITULASI BULANAN
  titleText: string; // e.g., Desember 2026
  periodTableTitle: string; // e.g., RINCIAN HARIAN
  periodColHeader: string; // e.g., Tanggal / Bulan
  periodRows: SummaryPeriodRow[];
  categoryRows: SummaryCategoryRow[];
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
  totalEntries: number;
  latestUpdateLabel: string;
  latestUpdatedBy: string;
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

function clipText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  const clean = text.trim();
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let clipped = clean;
  while (clipped.length > 0 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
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

export async function downloadSummaryReportAsJpg(
  payload: SummaryReportJpgPayload
): Promise<string> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Fallback system fonts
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

  // Subtle header wash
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
    ctx.save();
    drawRoundedRect(ctx, logoX, logoY, logoFrameW + 16, logoFrameH + 14, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.clip();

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

  // Header Right
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0040C0';
  ctx.font = `700 18px ${SANS}`;
  ctx.fillText(payload.docBadge, PAGE_W - PAD_X, 62);

  ctx.fillStyle = '#0F172A';
  ctx.font = `800 42px ${SANS}`;
  ctx.fillText(payload.titleText, PAGE_W - PAD_X, 94);

  ctx.fillStyle = '#475569';
  ctx.font = `500 20px ${SANS}`;
  const updateText = payload.latestUpdateLabel
    ? `Update terakhir: ${payload.latestUpdateLabel} WIB · oleh ${payload.latestUpdatedBy}`
    : 'Belum ada pembaruan tersimpan pada periode ini';
  ctx.fillText(updateText, PAGE_W - PAD_X, 154);

  ctx.fillStyle = '#94A3B8';
  ctx.font = `500 17px ${SANS}`;
  ctx.fillText(
    `Dokumen Keuangan Resmi · ${payload.totalEntries} entri laporan`,
    PAGE_W - PAD_X,
    188
  );

  // Header Divider
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD_X, 250);
  ctx.lineTo(PAGE_W - PAD_X, 250);
  ctx.stroke();

  // 5 Colored KPI Cards (with Tagihan Corporate separated from cash & non-cash balances)
  const kpiY = 282;
  const kpiH = 128;
  const kpiGap = 18;
  const kpiW = (CONTENT_W - kpiGap * 4) / 5;

  const kpiCards = [
    {
      label: 'PEMASUKAN DITERIMA',
      value: formatRupiah(payload.totalPemasukan),
      sub:
        (payload.corporatePaid ?? 0) > 0
          ? `Termasuk Corp Lunas: ${formatRupiah(payload.corporatePaid ?? 0)}`
          : 'Tanpa piutang belum lunas',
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
      sub: 'Akumulasi kas fisik di tangan',
      bg: payload.saldoTunai >= 0 ? '#ECFDF5' : '#FEF2F2',
      border: payload.saldoTunai >= 0 ? '#A7F3D0' : '#FECACA',
      accent: payload.saldoTunai >= 0 ? '#059669' : '#DC2626',
      valueColor: payload.saldoTunai >= 0 ? '#047857' : '#DC2626',
    },
    {
      label: 'SALDO NON-TUNAI',
      value: formatRupiah(payload.saldoNonTunai),
      sub:
        (payload.corporatePaid ?? 0) > 0
          ? 'Tf + QRIS + Corp Lunas'
          : `Tf: ${formatRupiah(payload.tikikuTransfer)} · QRIS: ${formatRupiah(payload.tikikuQris)}`,
      bg: '#EEF2FF',
      border: '#C7D2FE',
      accent: '#3730A3',
      valueColor: '#1E3A8A',
    },
    {
      label: 'TAGIHAN CORPORATE',
      value: formatRupiah(payload.corporateTotal),
      sub:
        payload.corporateUnpaid !== undefined && payload.corporatePaid !== undefined
          ? `Lunas: ${formatRupiah(payload.corporatePaid)} · Piutang: ${formatRupiah(payload.corporateUnpaid)}`
          : payload.corporateUnpaid !== undefined
            ? `Piutang: ${formatRupiah(payload.corporateUnpaid)}`
            : 'Tempo · masuk pemasukan saat lunas',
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
    ctx.fillText(clipText(ctx, card.sub, kpiW - 36), cx + 22, kpiY + 94);
  });

  // Two-Column Executive Layout below KPI Cards
  const areaTop = 446;
  const bottomFooterReserve = 90;
  const maxAreaH = PAGE_H - areaTop - bottomFooterReserve;
  const colGap = 32;
  const leftW = Math.round(CONTENT_W * 0.56);
  const rightW = CONTENT_W - leftW - colGap;
  const rightX = PAD_X + leftW + colGap;

  // Section titles
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#0F172A';
  ctx.font = `800 19px ${SANS}`;
  ctx.fillText(payload.periodTableTitle, PAD_X, areaTop);
  ctx.fillText('REKAPITULASI PER KATEGORI (TERURUT)', rightX, areaTop);

  const tableTop = areaTop + 34;
  const tableHeaderH = 54;
  const tableFooterH = 58;
  const maxTableH = maxAreaH - 34;

  // Helper to draw accounting Rp cell (Rp left, number right)
  const drawRpCell = (
    x: number,
    w: number,
    midY: number,
    value: number,
    color: string,
    font: string,
    showZeroDash = false
  ) => {
    ctx.font = font;
    if (showZeroDash && value === 0) {
      ctx.fillStyle = '#CBD5E1';
      ctx.textAlign = 'right';
      ctx.fillText('—', x + w - 16, midY);
      return;
    }
    const isNeg = value < 0;
    const text = isNeg
      ? `-${Math.abs(Math.round(value)).toLocaleString('id-ID')}`
      : Math.round(value).toLocaleString('id-ID');
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText('Rp', x + 16, midY);
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 16, midY);
  };

  // --- LEFT TABLE: Period Breakdown (Daily or 12 Months) ---
  const pRows = payload.periodRows;
  const pCount = Math.max(1, pRows.length);
  const pRowH = Math.max(
    28,
    Math.min(58, Math.floor((maxTableH - tableHeaderH - tableFooterH) / pCount))
  );
  const pFontSize = pRowH < 38 ? 14 : 17;
  const pTableH = tableHeaderH + pCount * pRowH + tableFooterH;
  const pCols = [
    Math.round(leftW * 0.28),
    Math.round(leftW * 0.24),
    Math.round(leftW * 0.24),
    leftW - Math.round(leftW * 0.28) - Math.round(leftW * 0.24) * 2,
  ];
  const pHeaders = [
    payload.periodColHeader,
    'Pemasukan (Rp)',
    'Pengeluaran (Rp)',
    'Saldo (Rp)',
  ];

  ctx.save();
  drawRoundedRect(ctx, PAD_X, tableTop, leftW, pTableH, 12);
  ctx.clip();

  ctx.fillStyle = '#002B7F';
  ctx.fillRect(PAD_X, tableTop, leftW, tableHeaderH);

  let px = PAD_X;
  pHeaders.forEach((h, i) => {
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, tableTop);
      ctx.lineTo(px, tableTop + tableHeaderH);
      ctx.stroke();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 16px ${SANS}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = i === 0 ? 'left' : 'right';
    ctx.fillText(h, i === 0 ? px + 18 : px + pCols[i] - 16, tableTop + tableHeaderH / 2);
    px += pCols[i];
  });

  if (pRows.length === 0) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(PAD_X, tableTop + tableHeaderH, leftW, pRowH);
    ctx.fillStyle = '#94A3B8';
    ctx.font = `500 16px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Belum ada data pada periode ini', PAD_X + leftW / 2, tableTop + tableHeaderH + pRowH / 2);
  } else {
    pRows.forEach((r, rIdx) => {
      const ry = tableTop + tableHeaderH + rIdx * pRowH;
      ctx.fillStyle = rIdx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      ctx.fillRect(PAD_X, ry, leftW, pRowH);

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(PAD_X, ry + pRowH);
      ctx.lineTo(PAD_X + leftW, ry + pRowH);
      ctx.stroke();

      let cx = PAD_X;
      const midY = ry + pRowH / 2;
      ctx.textBaseline = 'middle';

      ctx.fillStyle = '#0F172A';
      ctx.font = `600 ${pFontSize}px ${SANS}`;
      ctx.textAlign = 'left';
      const labelTxt = r.count > 0 ? `${r.label} (${r.count})` : r.label;
      ctx.fillText(clipText(ctx, labelTxt, pCols[0] - 28), cx + 18, midY);
      cx += pCols[0];

      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(cx, ry);
      ctx.lineTo(cx, ry + pRowH);
      ctx.stroke();
      drawRpCell(cx, pCols[1], midY, r.pemasukan, '#0040C0', `700 ${pFontSize}px ${MONO}`, true);
      cx += pCols[1];

      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(cx, ry);
      ctx.lineTo(cx, ry + pRowH);
      ctx.stroke();
      drawRpCell(cx, pCols[2], midY, r.pengeluaran, '#DC2626', `700 ${pFontSize}px ${MONO}`, true);
      cx += pCols[2];

      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(cx, ry);
      ctx.lineTo(cx, ry + pRowH);
      ctx.stroke();
      const sColor = r.saldo > 0 ? '#047857' : r.saldo < 0 ? '#DC2626' : '#94A3B8';
      drawRpCell(cx, pCols[3], midY, r.saldo, sColor, `700 ${pFontSize}px ${MONO}`, true);
    });
  }

  // Left Footer Total
  const pfy = tableTop + tableHeaderH + pCount * pRowH;
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(PAD_X, pfy, leftW, tableFooterH);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD_X, pfy);
  ctx.lineTo(PAD_X + leftW, pfy);
  ctx.stroke();

  let pfx = PAD_X;
  const pfmY = pfy + tableFooterH / 2;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = `800 16px ${SANS}`;
  ctx.fillText('TOTAL', pfx + 18, pfmY);
  pfx += pCols[0];

  drawRpCell(pfx, pCols[1], pfmY, payload.totalPemasukan, '#0040C0', `800 17px ${MONO}`);
  pfx += pCols[1];
  drawRpCell(pfx, pCols[2], pfmY, payload.totalPengeluaran, '#DC2626', `800 17px ${MONO}`);
  pfx += pCols[2];
  drawRpCell(
    pfx,
    pCols[3],
    pfmY,
    payload.saldoBersih,
    payload.saldoBersih >= 0 ? '#047857' : '#DC2626',
    `800 17px ${MONO}`
  );
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, PAD_X, tableTop, leftW, pTableH, 12);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // --- RIGHT TABLE: Sorted Category Breakdown ---
  const sortedCategories = [...payload.categoryRows].sort((a, b) => {
    const ra = getCategorySortRank(a.category);
    const rb = getCategorySortRank(b.category);
    if (ra !== rb) return ra - rb;
    return a.category.localeCompare(b.category, 'id');
  });

  const expenseCats = sortedCategories
    .filter((c) => c.pengeluaran > 0)
    .sort((a, b) => b.pengeluaran - a.pengeluaran);
  const expenseChartReserve = expenseCats.length > 0 ? Math.min(340, 88 + expenseCats.length * 36) : 0;

  const cCount = Math.max(1, sortedCategories.length);
  const maxCatTableH = maxTableH - (expenseChartReserve > 0 ? expenseChartReserve + 28 : 0);
  const cRowH = Math.max(
    30,
    Math.min(54, Math.floor((maxCatTableH - tableHeaderH - tableFooterH) / cCount))
  );
  const cFontSize = cRowH < 38 ? 14 : 16;
  const cTableH = tableHeaderH + cCount * cRowH + tableFooterH;
  const cCols = [
    Math.round(rightW * 0.4),
    Math.round(rightW * 0.3),
    rightW - Math.round(rightW * 0.4) - Math.round(rightW * 0.3),
  ];
  const cHeaders = ['Kategori', 'Pemasukan (Rp)', 'Pengeluaran (Rp)'];

  ctx.save();
  drawRoundedRect(ctx, rightX, tableTop, rightW, cTableH, 12);
  ctx.clip();

  ctx.fillStyle = '#002B7F';
  ctx.fillRect(rightX, tableTop, rightW, tableHeaderH);

  let cx = rightX;
  cHeaders.forEach((h, i) => {
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, tableTop);
      ctx.lineTo(cx, tableTop + tableHeaderH);
      ctx.stroke();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 16px ${SANS}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = i === 0 ? 'left' : 'right';
    ctx.fillText(h, i === 0 ? cx + 18 : cx + cCols[i] - 16, tableTop + tableHeaderH / 2);
    cx += cCols[i];
  });

  if (sortedCategories.length === 0) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(rightX, tableTop + tableHeaderH, rightW, cRowH);
    ctx.fillStyle = '#94A3B8';
    ctx.font = `500 16px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Belum ada kategori tercatat', rightX + rightW / 2, tableTop + tableHeaderH + cRowH / 2);
  } else {
    sortedCategories.forEach((cat, idx) => {
      const ry = tableTop + tableHeaderH + idx * cRowH;
      const isCorpCat = cat.category.toLowerCase().includes('pengiriman corporate');
      const isCorpHasPaid = isCorpCat && cat.pemasukan > 0;
      ctx.fillStyle = isCorpCat
        ? isCorpHasPaid
          ? '#ECFDF5'
          : '#FFFBEB'
        : idx % 2 === 0
          ? '#FFFFFF'
          : '#F8FAFC';
      ctx.fillRect(rightX, ry, rightW, cRowH);

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rightX, ry + cRowH);
      ctx.lineTo(rightX + rightW, ry + cRowH);
      ctx.stroke();

      let rx = rightX;
      const midY = ry + cRowH / 2;
      ctx.textBaseline = 'middle';

      ctx.fillStyle = isCorpCat ? (isCorpHasPaid ? '#065F46' : '#92400E') : '#0F172A';
      ctx.font = `600 ${cFontSize}px ${SANS}`;
      ctx.textAlign = 'left';
      const catLabel = isCorpCat
        ? `${cat.category} (${cat.count}) · ${isCorpHasPaid ? 'Lunas' : 'Belum Lunas'}`
        : `${cat.category} (${cat.count})`;
      ctx.fillText(clipText(ctx, catLabel, cCols[0] - 28), rx + 18, midY);
      rx += cCols[0];

      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx, ry + cRowH);
      ctx.stroke();
      drawRpCell(
        rx,
        cCols[1],
        midY,
        cat.pemasukan,
        isCorpCat ? (isCorpHasPaid ? '#047857' : '#B45309') : '#0040C0',
        `700 ${cFontSize}px ${MONO}`,
        true
      );
      rx += cCols[1];

      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx, ry + cRowH);
      ctx.stroke();
      drawRpCell(rx, cCols[2], midY, cat.pengeluaran, '#DC2626', `700 ${cFontSize}px ${MONO}`, true);
    });
  }

  // Right Table Footer
  const cfy = tableTop + tableHeaderH + cCount * cRowH;
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(rightX, cfy, rightW, tableFooterH);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rightX, cfy);
  ctx.lineTo(rightX + rightW, cfy);
  ctx.stroke();

  let cfx = rightX;
  const cfmY = cfy + tableFooterH / 2;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = `800 16px ${SANS}`;
  ctx.fillText('TOTAL', cfx + 18, cfmY);
  cfx += cCols[0];

  drawRpCell(cfx, cCols[1], cfmY, payload.totalPemasukan, '#0040C0', `800 17px ${MONO}`);
  cfx += cCols[1];
  drawRpCell(cfx, cCols[2], cfmY, payload.totalPengeluaran, '#DC2626', `800 17px ${MONO}`);
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, rightX, tableTop, rightW, cTableH, 12);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // --- RIGHT BOTTOM: Visual Expense Proportion Card ---
  if (expenseCats.length > 0 && payload.totalPengeluaran > 0) {
    const barBoxY = tableTop + cTableH + 28;
    const barBoxH = Math.min(PAGE_H - bottomFooterReserve - barBoxY, 82 + expenseCats.length * 36);
    if (barBoxH >= 100) {
      ctx.save();
      drawRoundedRect(ctx, rightX, barBoxY, rightW, barBoxH, 12);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#0F172A';
      ctx.font = `800 16px ${SANS}`;
      ctx.fillText('PROPORSI PENGELUARAN PER KATEGORI', rightX + 24, barBoxY + 20);

      const maxBars = Math.max(1, Math.floor((barBoxH - 64) / 36));
      expenseCats.slice(0, maxBars).forEach((cat, idx) => {
        const pct = (cat.pengeluaran / payload.totalPengeluaran) * 100;
        const color = EXPENSE_PIE_COLORS[idx % EXPENSE_PIE_COLORS.length];
        const by = barBoxY + 56 + idx * 36;

        ctx.fillStyle = color;
        ctx.fillRect(rightX + 24, by + 5, 12, 12);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#1E293B';
        ctx.font = `600 15px ${SANS}`;
        ctx.fillText(clipText(ctx, cat.category, 210), rightX + 46, by + 11);

        // Progress bar track
        const trackX = rightX + 266;
        const trackW = rightW - 266 - 190;
        ctx.fillStyle = '#E2E8F0';
        drawRoundedRect(ctx, trackX, by + 4, trackW, 14, 7);
        ctx.fill();

        const fillW = Math.max(6, Math.round((pct / 100) * trackW));
        ctx.fillStyle = color;
        drawRoundedRect(ctx, trackX, by + 4, fillW, 14, 7);
        ctx.fill();

        ctx.textAlign = 'right';
        ctx.fillStyle = '#0F172A';
        ctx.font = `700 14px ${MONO}`;
        ctx.fillText(`${pct.toFixed(1)}%`, rightX + rightW - 115, by + 11);

        ctx.fillStyle = '#DC2626';
        ctx.font = `600 13px ${MONO}`;
        ctx.fillText(formatRupiah(cat.pengeluaran), rightX + rightW - 22, by + 11);
      });
    }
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

  // Auto-download JPG
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.94)
  );
  if (!blob) {
    throw new Error('Gagal membuat file JPG');
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = payload.fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return payload.fileName;
}

export interface CorporateReportJpgRow {
  no: number;
  dateLabel: string;
  description: string;
  amount: number;
  isPaid: boolean;
  notes: string;
  updatedLabel: string;
}

export interface CorporateReportJpgPayload {
  year: number;
  filterLabel: string;
  rows: CorporateReportJpgRow[];
  totalAmount: number;
  paidAmount: number;
  unpaidAmount: number;
  latestUpdateLabel: string;
  latestUpdatedBy: string;
}

export async function downloadCorporateReportAsJpg(
  payload: CorporateReportJpgPayload
): Promise<string> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Fallback system fonts
    }
  }

  const logoImg = await loadImage(LOGO_SRC);
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const SANS = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
  const MONO = '"JetBrains Mono", "Consolas", "Courier New", monospace';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, PAGE_W, 250);

  const accentGrad = ctx.createLinearGradient(0, 0, PAGE_W, 0);
  accentGrad.addColorStop(0, '#002B7F');
  accentGrad.addColorStop(0.72, '#0040C0');
  accentGrad.addColorStop(0.72, '#DC2626');
  accentGrad.addColorStop(1, '#DC2626');
  ctx.fillStyle = accentGrad;
  ctx.fillRect(0, 0, PAGE_W, 18);

  const logoFrameW = 240;
  const logoFrameH = 54;
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, PAD_X, 58, logoFrameW + 16, logoFrameH + 14, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.clip();
    const cropY = Math.round(logoImg.naturalHeight * 0.36);
    const cropH = Math.round(logoImg.naturalHeight * 0.28);
    ctx.drawImage(logoImg, 0, cropY, logoImg.naturalWidth, cropH, PAD_X + 8, 65, logoFrameW, logoFrameH);
    ctx.restore();
  } else {
    ctx.fillStyle = '#002B7F';
    ctx.font = `800 40px ${SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('TiKi', PAD_X, 86);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#002B7F';
  ctx.font = `800 28px ${SANS}`;
  ctx.fillText('PT. TIKI IRHANA BERKAH', PAD_X, 146);
  ctx.fillStyle = '#475569';
  ctx.font = `600 21px ${SANS}`;
  ctx.fillText(DEFAULT_BRANCH, PAD_X, 184);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#B45309';
  ctx.font = `700 18px ${SANS}`;
  ctx.fillText('REKAPITULASI PENGIRIMAN CORPORATE (TEMPO)', PAGE_W - PAD_X, 62);
  ctx.fillStyle = '#0F172A';
  ctx.font = `800 42px ${SANS}`;
  ctx.fillText(`Tahun ${payload.year}`, PAGE_W - PAD_X, 94);
  ctx.fillStyle = '#475569';
  ctx.font = `500 20px ${SANS}`;
  const updateText = payload.latestUpdateLabel
    ? `Update terakhir: ${payload.latestUpdateLabel} WIB · oleh ${payload.latestUpdatedBy}`
    : 'Belum ada tagihan corporate tersimpan';
  ctx.fillText(updateText, PAGE_W - PAD_X, 154);
  ctx.fillStyle = '#94A3B8';
  ctx.font = `500 17px ${SANS}`;
  ctx.fillText(`Filter: ${payload.filterLabel} · ${payload.rows.length} baris pengiriman`, PAGE_W - PAD_X, 188);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD_X, 250);
  ctx.lineTo(PAGE_W - PAD_X, 250);
  ctx.stroke();

  // 4 KPI Cards
  const kpiY = 282;
  const kpiH = 128;
  const kpiGap = 22;
  const kpiW = (CONTENT_W - kpiGap * 3) / 4;
  const kpiCards = [
    {
      label: 'TOTAL TAGIHAN CORPORATE',
      value: formatRupiah(payload.totalAmount),
      sub: 'Terpisah dari saldo kas harian',
      bg: '#FFFBEB',
      border: '#FDE68A',
      accent: '#D97706',
      valueColor: '#B45309',
    },
    {
      label: 'BELUM DIBAYAR (PIUTANG)',
      value: formatRupiah(payload.unpaidAmount),
      sub: 'Menunggu pelunasan invoice',
      bg: '#FEF2F2',
      border: '#FECACA',
      accent: '#DC2626',
      valueColor: '#DC2626',
    },
    {
      label: 'SUDAH DIBAYAR (LUNAS)',
      value: formatRupiah(payload.paidAmount),
      sub: 'Otomatis masuk Pemasukan Bln/Thn',
      bg: '#ECFDF5',
      border: '#A7F3D0',
      accent: '#059669',
      valueColor: '#047857',
    },
    {
      label: 'TOTAL PENGIRIMAN',
      value: `${payload.rows.length} baris`,
      sub: `Periode tahun ${payload.year}`,
      bg: '#EFF6FF',
      border: '#BFDBFE',
      accent: '#0040C0',
      valueColor: '#002B7F',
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
    ctx.clip();
    ctx.fillStyle = card.accent;
    ctx.fillRect(cx, kpiY, 8, kpiH);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#475569';
    ctx.font = `700 15px ${SANS}`;
    ctx.fillText(card.label, cx + 26, kpiY + 20);
    ctx.fillStyle = card.valueColor;
    ctx.font = `700 31px ${MONO}`;
    ctx.fillText(card.value, cx + 26, kpiY + 48);
    ctx.fillStyle = '#64748B';
    ctx.font = `500 14px ${SANS}`;
    ctx.fillText(clipText(ctx, card.sub, kpiW - 42), cx + 26, kpiY + 94);
  });

  // Table Geometry
  const tableTop = 446;
  const headerH = 62;
  const footerH = 72;
  const bottomReserve = 90;
  const rowCount = Math.max(1, payload.rows.length);
  const rowH = Math.max(30, Math.min(64, Math.floor((PAGE_H - tableTop - bottomReserve - headerH - footerH) / rowCount)));
  const tableH = headerH + rowCount * rowH + footerH;
  const colWidths = [74, 240, 500, 290, 250, 488, 320]; // sums to 2162
  const headers = ['No', 'Tanggal', 'Nama Perusahaan / Keterangan', 'Nominal Tagihan (Rp)', 'Status', 'Catatan', 'Update Terakhir'];

  ctx.save();
  drawRoundedRect(ctx, PAD_X, tableTop, CONTENT_W, tableH, 12);
  ctx.clip();

  ctx.fillStyle = '#002B7F';
  ctx.fillRect(PAD_X, tableTop, CONTENT_W, headerH);
  let hx = PAD_X;
  headers.forEach((h, i) => {
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(hx, tableTop);
      ctx.lineTo(hx, tableTop + headerH);
      ctx.stroke();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 17px ${SANS}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = i === 0 || i === 4 ? 'center' : i === 3 ? 'right' : 'left';
    const tx = i === 0 || i === 4 ? hx + colWidths[i] / 2 : i === 3 ? hx + colWidths[i] - 18 : hx + 18;
    ctx.fillText(h, tx, tableTop + headerH / 2);
    hx += colWidths[i];
  });

  if (payload.rows.length === 0) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(PAD_X, tableTop + headerH, CONTENT_W, rowH);
    ctx.fillStyle = '#94A3B8';
    ctx.font = `500 18px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Belum ada data pengiriman corporate untuk filter ini', PAD_X + CONTENT_W / 2, tableTop + headerH + rowH / 2);
  } else {
    const fSize = rowH < 44 ? 14 : 17.5;
    payload.rows.forEach((r, idx) => {
      const ry = tableTop + headerH + idx * rowH;
      ctx.fillStyle = r.isPaid ? '#ECFDF5' : idx % 2 === 0 ? '#FFFFFF' : '#FFFBEB';
      ctx.fillRect(PAD_X, ry, CONTENT_W, rowH);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(PAD_X, ry + rowH);
      ctx.lineTo(PAD_X + CONTENT_W, ry + rowH);
      ctx.stroke();

      let rx = PAD_X;
      const midY = ry + rowH / 2;
      ctx.textBaseline = 'middle';
      for (let c = 0; c < colWidths.length; c += 1) {
        if (c > 0) {
          ctx.strokeStyle = '#E2E8F0';
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx, ry + rowH);
          ctx.stroke();
        }
        if (c === 0) {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#475569';
          ctx.font = `700 ${fSize - 1}px ${MONO}`;
          ctx.fillText(String(r.no), rx + colWidths[c] / 2, midY);
        } else if (c === 1) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#334155';
          ctx.font = `600 ${fSize - 1}px ${SANS}`;
          ctx.fillText(clipText(ctx, r.dateLabel, colWidths[c] - 28), rx + 18, midY);
        } else if (c === 2) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#0F172A';
          ctx.font = `700 ${fSize}px ${SANS}`;
          ctx.fillText(clipText(ctx, r.description, colWidths[c] - 28), rx + 18, midY);
        } else if (c === 3) {
          ctx.fillStyle = r.isPaid ? '#047857' : '#B45309';
          ctx.font = `700 ${fSize}px ${MONO}`;
          ctx.textAlign = 'left';
          ctx.fillText('Rp', rx + 18, midY);
          ctx.textAlign = 'right';
          ctx.fillText(r.amount.toLocaleString('id-ID'), rx + colWidths[c] - 18, midY);
        } else if (c === 4) {
          ctx.textAlign = 'center';
          ctx.fillStyle = r.isPaid ? '#047857' : '#B45309';
          ctx.font = `700 ${fSize - 2}px ${SANS}`;
          ctx.fillText(r.isPaid ? 'Sudah Dibayar' : 'Belum Dibayar', rx + colWidths[c] / 2, midY);
        } else if (c === 5) {
          ctx.textAlign = 'left';
          ctx.fillStyle = r.notes ? '#334155' : '#94A3B8';
          ctx.font = `500 ${fSize - 1.5}px ${SANS}`;
          ctx.fillText(clipText(ctx, r.notes || '—', colWidths[c] - 28), rx + 18, midY);
        } else if (c === 6) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#475569';
          ctx.font = `500 ${fSize - 2}px ${SANS}`;
          ctx.fillText(clipText(ctx, r.updatedLabel, colWidths[c] - 28), rx + 18, midY);
        }
        rx += colWidths[c];
      }
    });
  }

  // Footer
  const fy = tableTop + headerH + rowCount * rowH;
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(PAD_X, fy, CONTENT_W, footerH);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD_X, fy);
  ctx.lineTo(PAD_X + CONTENT_W, fy);
  ctx.stroke();

  const labelSpanW = colWidths[0] + colWidths[1] + colWidths[2];
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#334155';
  ctx.font = `800 18px ${SANS}`;
  ctx.fillText(`TOTAL TAGIHAN CORPORATE (${payload.year})`, PAD_X + labelSpanW - 20, fy + footerH / 2);

  const amtX = PAD_X + labelSpanW;
  ctx.fillStyle = '#B45309';
  ctx.font = `800 21px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('Rp', amtX + 18, fy + footerH / 2);
  ctx.textAlign = 'right';
  ctx.fillText(payload.totalAmount.toLocaleString('id-ID'), amtX + colWidths[3] - 18, fy + footerH / 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#047857';
  ctx.font = `700 16px ${SANS}`;
  ctx.fillText(`Lunas: ${formatRupiah(payload.paidAmount)}`, amtX + colWidths[3] + 24, fy + footerH * 0.36);
  ctx.fillStyle = '#DC2626';
  ctx.fillText(`Belum Dibayar: ${formatRupiah(payload.unpaidAmount)}`, amtX + colWidths[3] + 24, fy + footerH * 0.68);
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, PAD_X, tableTop, CONTENT_W, tableH, 12);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Bottom Document Footer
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
  ctx.font = `500 16px ${SANS}`;
  ctx.fillText(`Diunduh pada: ${formatNowWIB()} WIB`, PAGE_W - PAD_X, footerLineY + 28);

  const fileName = `PENGIRIMAN_CORPORATE_${payload.year}.jpg`;
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.94));
  if (!blob) throw new Error('Gagal membuat file JPG');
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

