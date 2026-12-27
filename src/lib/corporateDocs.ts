import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import ExcelJS from 'exceljs';
import {
  MONTH_NAMES_ID,
  type CorporateCompany,
  type FinancialTransaction,
} from '../types/finance';
import { terbilangRupiah } from './terbilang';

function createWorkbook(): ExcelJS.Workbook {
  const mod = ExcelJS as unknown as {
    Workbook?: typeof ExcelJS.Workbook;
    default?: { Workbook?: typeof ExcelJS.Workbook };
  };
  const Ctor = mod.Workbook ?? mod.default?.Workbook;
  if (!Ctor) {
    throw new Error('ExcelJS Workbook constructor unavailable');
  }
  return new Ctor();
}

const LOGO_SRC = '/assets/aistudio/image_b0f2eab0.png';

const ISSUER_COMPANY = 'PT. TIKI IRHANA BERKAH';
const ISSUER_ADDRESS = 'JL. DIPONEGORO NO. 166 LERE PALU BARAT';
const ISSUER_CITY = 'PALU - SULAWESI TENGAH';
const ISSUER_NPWP = '02.218.762.9.831.000';
const ISSUER_EMAIL = 'csrtikiplw@gmail.com';
const ISSUER_SIGNER = 'Indriani Naim Hakim';
const ISSUER_SIGNER_UPPER = 'INDRIANI NAIM HAKIM';
const ISSUER_BANK_ACCOUNT = '1510004877236 (Bank Mandiri)';

export interface CorporateBillingBundleInput {
  company: CorporateCompany | {
    name: string;
    customerId?: string;
    address?: string;
    province?: string;
    phone?: string;
    contractNo?: string;
  };
  year: number;
  month: number; // 1..12
  transactions: FinancialTransaction[];
  letterDate?: Date;
}

interface CroppedLogoData {
  bytes: Uint8Array;
  base64: string;
  width: number;
  height: number;
}

async function loadCroppedLogo(): Promise<CroppedLogoData | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const srcW = img.naturalWidth;
        const srcH = img.naturalHeight;
        const cropY = Math.round(srcH * 0.36);
        const cropH = Math.round(srcH * 0.28);

        const canvas = document.createElement('canvas');
        canvas.width = srcW;
        canvas.height = cropH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, cropY, srcW, cropH, 0, 0, srcW, cropH);
        const dataUrl = canvas.toDataURL('image/png');
        const base64 = dataUrl.split(',')[1] || '';
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        resolve({ bytes, base64, width: srcW, height: cropH });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = LOGO_SRC;
  });
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function sanitizeFileSegment(text: string): string {
  return (
    text
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'CORPORATE'
  );
}

function formatLongDateID(date: Date, padDay = false): string {
  const d = padDay ? String(date.getDate()).padStart(2, '0') : String(date.getDate());
  const m = MONTH_NAMES_ID[date.getMonth()] || '';
  const y = date.getFullYear();
  return `${d} ${m} ${y}`;
}

function formatSlashDate(iso: string): string {
  if (!iso || iso.length < 10) return iso;
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

function formatRupiahNumber(amount: number): string {
  return Math.round(amount).toLocaleString('id-ID');
}

function getRowFinancials(tx: FinancialTransaction) {
  const grossCost =
    tx.grossCost !== undefined && tx.grossCost > 0
      ? Math.round(tx.grossCost)
      : Math.round(tx.amount + (tx.disc5 || 0) + (tx.disc10 || 0));
  const disc5 = Math.round(tx.disc5 || 0);
  const disc10 = Math.round(tx.disc10 || 0);
  const net = Math.max(0, Math.round(tx.amount));
  const weightKg = tx.weightKg !== undefined && tx.weightKg > 0 ? tx.weightKg : 1;
  const pcs = tx.pcs !== undefined && tx.pcs > 0 ? tx.pcs : 1;
  return { grossCost, disc5, disc10, net, weightKg, pcs };
}

function computeTotalAmount(txs: FinancialTransaction[]): number {
  return txs.reduce((sum, tx) => sum + Math.round(tx.amount), 0);
}

const NO_BORDER = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

/**
 * 1. Surat Tagihan Corporate (Word .docx, A4 Portrait)
 */
export async function downloadSuratTagihanDocx(
  input: CorporateBillingBundleInput
): Promise<string> {
  const { company, year, month, transactions } = input;
  const letterDate = input.letterDate || new Date();
  const monthName = MONTH_NAMES_ID[month - 1] || '';
  const totalAmount = computeTotalAmount(transactions);
  const terbilang = terbilangRupiah(totalAmount);
  const logo = await loadCroppedLogo();

  const noBorderTableBorders = {
    top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  };

  const makeMetaRow = (label: string, value: string, italicLabel = false) =>
    new TableRow({
      children: [
        new TableCell({
          borders: NO_BORDER,
          width: { size: 2200, type: WidthType.DXA },
          children: [
            new Paragraph({
              spacing: { after: 60 },
              children: [
                new TextRun({
                  text: label,
                  font: 'Calibri',
                  size: 22,
                  italics: italicLabel,
                }),
              ],
            }),
          ],
        }),
        new TableCell({
          borders: NO_BORDER,
          width: { size: 300, type: WidthType.DXA },
          children: [
            new Paragraph({
              spacing: { after: 60 },
              children: [new TextRun({ text: ':', font: 'Calibri', size: 22 })],
            }),
          ],
        }),
        new TableCell({
          borders: NO_BORDER,
          width: { size: 6500, type: WidthType.DXA },
          children: [
            new Paragraph({
              spacing: { after: 60 },
              children: [new TextRun({ text: value, font: 'Calibri', size: 22 })],
            }),
          ],
        }),
      ],
    });

  const children: Array<Paragraph | Table> = [];

  if (logo) {
    const targetW = 190;
    const targetH = Math.round((logo.height / logo.width) * targetW);
    children.push(
      new Paragraph({
        spacing: { after: 360 },
        children: [
          new ImageRun({
            type: 'png',
            data: logo.bytes,
            transformation: { width: targetW, height: targetH },
          }),
        ],
      })
    );
  } else {
    children.push(
      new Paragraph({
        spacing: { after: 360 },
        children: [
          new TextRun({
            text: 'TiKi',
            font: 'Calibri',
            size: 48,
            bold: true,
            color: '002B7F',
          }),
        ],
      })
    );
  }

  // Date line
  children.push(
    new Paragraph({
      spacing: { after: 280 },
      children: [
        new TextRun({
          text: `Palu, ${formatLongDateID(letterDate, false)}`,
          font: 'Calibri',
          size: 22,
        }),
      ],
    })
  );

  // No / Lamp / Perihal
  children.push(
    new Table({
      width: { size: 9000, type: WidthType.DXA },
      borders: noBorderTableBorders,
      rows: [
        makeMetaRow('No.', '...'),
        makeMetaRow('Lamp.', '-'),
        makeMetaRow('Perihal', 'Tagihan Pengiriman'),
      ],
    })
  );

  // Recipient block
  children.push(
    new Paragraph({ spacing: { before: 320, after: 40 }, children: [new TextRun({ text: 'Kepada Yth,', font: 'Calibri', size: 22 })] }),
    new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: company.name.toUpperCase(), font: 'Calibri', size: 22 })] }),
    new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: 'Bagian Bendahara', font: 'Calibri', size: 22 })] }),
    new Paragraph({ spacing: { after: 360 }, children: [new TextRun({ text: 'Di - Tempat', font: 'Calibri', size: 22 })] })
  );

  // Body paragraphs
  children.push(
    new Paragraph({
      spacing: { after: 80 },
      children: [new TextRun({ text: 'Dengan Hormat,', font: 'Calibri', size: 22 })],
    }),
    new Paragraph({
      spacing: { after: 60, line: 300 },
      children: [
        new TextRun({
          text: `Bersama ini kami kirimkan tagihan pengiriman dari kami untuk periode ${monthName} ${year},`,
          font: 'Calibri',
          size: 22,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 280, line: 300 },
      children: [
        new TextRun({
          text: `dengan tagihan sebesar Rp. ${formatRupiahNumber(totalAmount)} -`,
          font: 'Calibri',
          size: 22,
        }),
      ],
    })
  );

  // Terbilang / Bank Account / Account Name
  children.push(
    new Table({
      width: { size: 9000, type: WidthType.DXA },
      borders: noBorderTableBorders,
      rows: [
        makeMetaRow('Terbilang', terbilang, true),
        makeMetaRow('No. Rekening', ISSUER_BANK_ACCOUNT, true),
        makeMetaRow('Atas nama', ISSUER_SIGNER, true),
      ],
    })
  );

  // Closing
  children.push(
    new Paragraph({
      spacing: { before: 280, after: 40, line: 300 },
      children: [
        new TextRun({
          text: 'Demikian penyampaian kami, apabila masih ada yang keliru mohon dikonfirmasi kembali,',
          font: 'Calibri',
          size: 22,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 480, line: 300 },
      children: [
        new TextRun({
          text: 'atas kerjasamanya kami ucapkan terima kasih.',
          font: 'Calibri',
          size: 22,
        }),
      ],
    })
  );

  // Signature block
  children.push(
    new Paragraph({
      spacing: { after: 40 },
      children: [new TextRun({ text: 'Hormati Kami,', font: 'Calibri', size: 22 })],
    }),
    new Paragraph({
      spacing: { after: 960 },
      children: [new TextRun({ text: ISSUER_COMPANY, font: 'Calibri', size: 22 })],
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: ISSUER_SIGNER_UPPER,
          font: 'Calibri',
          size: 22,
          bold: true,
          underline: {},
        }),
      ],
    })
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              // A4 Portrait in twips (210mm x 297mm)
              width: 11906,
              height: 16838,
            },
            margin: {
              top: 1134, // 20mm
              bottom: 1134,
              left: 1417, // 25mm
              right: 1134,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const fileName = `Surat_Tagihan_Corporate_${sanitizeFileSegment(company.name)}_${monthName}_${year}.docx`;
  triggerDownload(blob, fileName);
  return fileName;
}

const THIN_BLACK: Partial<ExcelJS.Border> = { style: 'thin', color: { argb: 'FF000000' } };
const MED_BLACK: Partial<ExcelJS.Border> = { style: 'medium', color: { argb: 'FF000000' } };

function applyBoxBorder(
  ws: ExcelJS.Worksheet,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  outerStyle: Partial<ExcelJS.Border> = MED_BLACK
) {
  for (let r = r1; r <= r2; r += 1) {
    for (let c = c1; c <= c2; c += 1) {
      const cell = ws.getCell(r, c);
      const existing = cell.border || {};
      cell.border = {
        ...existing,
        top: r === r1 ? outerStyle : existing.top,
        bottom: r === r2 ? outerStyle : existing.bottom,
        left: c === c1 ? outerStyle : existing.left,
        right: c === c2 ? outerStyle : existing.right,
      };
    }
  }
}

/**
 * 2. INVOICE CORPORATE (Excel .xlsx, A4 Landscape)
 */
export async function downloadInvoiceCorporateXlsx(
  input: CorporateBillingBundleInput
): Promise<string> {
  const { company, year, month, transactions } = input;
  const letterDate = input.letterDate || new Date();
  const dueDate = new Date(letterDate);
  dueDate.setDate(dueDate.getDate() + 6);

  const monthName = MONTH_NAMES_ID[month - 1] || '';
  const totalAmount = computeTotalAmount(transactions);
  const terbilang = terbilangRupiah(totalAmount);
  const dateStr = formatLongDateID(letterDate, true);
  const dueStr = formatLongDateID(dueDate, true);
  const logo = await loadCroppedLogo();

  const wb = createWorkbook();
  wb.creator = ISSUER_COMPANY;
  wb.created = new Date();

  const ws = wb.addWorksheet('INVOICE CORPORATE', {
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      horizontalCentered: true,
      margins: {
        left: 0.35,
        right: 0.35,
        top: 0.35,
        bottom: 0.35,
        header: 0.2,
        footer: 0.2,
      },
    },
    views: [{ showGridLines: false }],
  });

  // 10 columns totaling nicely for A4 Landscape
  const colWidths = [22, 16, 18, 18, 8, 22, 12, 14, 14, 18];
  colWidths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });

  const addLogoAt = (topRow: number, heightPx = 38) => {
    if (!logo) return;
    const imgId = wb.addImage({ base64: logo.base64, extension: 'png' });
    const wPx = Math.round((logo.width / logo.height) * heightPx);
    ws.addImage(imgId, {
      tl: { col: 0.12, row: topRow - 1 + 0.12 },
      ext: { width: wPx, height: heightPx },
    });
  };

  // ================= SECTION 1: FAKTUR / INVOICE =================
  ws.getRow(1).height = 24;
  ws.getRow(2).height = 20;
  ws.getRow(3).height = 17;
  ws.getRow(4).height = 17;
  ws.getRow(5).height = 17;
  ws.getRow(6).height = 17;

  addLogoAt(1, 36);
  ws.mergeCells(1, 8, 1, 10);
  const invTitle = ws.getCell(1, 8);
  invTitle.value = 'FAKTUR / INVOICE';
  invTitle.font = { name: 'Calibri', size: 11, bold: true };
  invTitle.alignment = { horizontal: 'center', vertical: 'middle' };

  ws.mergeCells(2, 8, 2, 10);
  const invNo = ws.getCell(2, 8);
  invNo.value = 'NO. ...';
  invNo.font = { name: 'Calibri', size: 10.5, bold: true };
  invNo.alignment = { horizontal: 'center', vertical: 'middle' };
  applyBoxBorder(ws, 1, 8, 1, 10, MED_BLACK);
  applyBoxBorder(ws, 2, 8, 2, 10, MED_BLACK);

  ws.mergeCells(3, 1, 3, 6);
  ws.getCell(3, 1).value = ISSUER_COMPANY;
  ws.getCell(3, 1).font = { name: 'Calibri', size: 10, bold: true };
  ws.mergeCells(4, 1, 4, 6);
  ws.getCell(4, 1).value = ISSUER_ADDRESS;
  ws.getCell(4, 1).font = { name: 'Calibri', size: 9.5 };
  ws.mergeCells(5, 1, 5, 6);
  ws.getCell(5, 1).value = ISSUER_CITY;
  ws.getCell(5, 1).font = { name: 'Calibri', size: 9.5 };
  ws.mergeCells(6, 1, 6, 3);
  ws.getCell(6, 1).value = ISSUER_NPWP;
  ws.getCell(6, 1).font = { name: 'Calibri', size: 9.5 };
  ws.mergeCells(6, 4, 6, 6);
  ws.getCell(6, 4).value = ISSUER_EMAIL;
  ws.getCell(6, 4).font = { name: 'Calibri', size: 9.5 };

  // Row 7-11: Bill To (left) & Date/ID metadata (right)
  for (let r = 7; r <= 11; r += 1) ws.getRow(r).height = 17;
  ws.mergeCells(7, 1, 7, 5);
  ws.getCell(7, 1).value = 'Kepada / Bill To :';
  ws.getCell(7, 1).font = { name: 'Calibri', size: 9.5 };
  ws.mergeCells(8, 1, 8, 5);
  ws.getCell(8, 1).value = company.name.toUpperCase();
  ws.getCell(8, 1).font = { name: 'Calibri', size: 9.5, bold: true };
  ws.mergeCells(9, 1, 9, 5);
  ws.getCell(9, 1).value = (company.address || '-').toUpperCase();
  ws.getCell(9, 1).font = { name: 'Calibri', size: 9.5 };
  ws.mergeCells(10, 1, 10, 5);
  ws.getCell(10, 1).value = (company.province || 'SULAWESI TENGAH').toUpperCase();
  ws.getCell(10, 1).font = { name: 'Calibri', size: 9.5 };
  ws.mergeCells(11, 1, 11, 5);
  ws.getCell(11, 1).value = `TELP. ${company.phone || '-'}`;
  ws.getCell(11, 1).font = { name: 'Calibri', size: 9.5 };

  const metaPairs: Array<[string, string]> = [
    ['TGL/DATE', dateStr],
    ['TGL. JATUH TEMPO', dueStr],
    ['NO.PELANGGAN/CUSTOMER ID', `: ${company.customerId || '-'}`],
    ['NO. KONTRAK/CONTRACT NO', `: ${company.contractNo || '-'}`],
    ['TANGGAL TRANS / TRANS. DATE', dateStr],
  ];
  metaPairs.forEach(([k, v], i) => {
    const r = 7 + i;
    ws.mergeCells(r, 6, r, 7);
    ws.getCell(r, 6).value = k;
    ws.getCell(r, 6).font = { name: 'Calibri', size: 9 };
    ws.mergeCells(r, 8, r, 10);
    ws.getCell(r, 8).value = v;
    ws.getCell(r, 8).font = { name: 'Calibri', size: 9.5 };
  });

  // Row 12-16: Cost Summary
  const costRows: Array<[string, number | null]> = [
    ['Biaya Kirim', totalAmount],
    ['Biaya Asuransi', null],
    ['Biaya Tagih Tujuan', totalAmount],
    ['Materai', null],
  ];
  costRows.forEach(([label, val], i) => {
    const r = 12 + i;
    ws.getRow(r).height = 17;
    ws.mergeCells(r, 1, r, 5);
    ws.getCell(r, 1).value = label;
    ws.getCell(r, 1).font = { name: 'Calibri', size: 9.5 };
    ws.getCell(r, 6).value = 'Rp';
    ws.getCell(r, 6).font = { name: 'Calibri', size: 9.5 };
    ws.getCell(r, 6).alignment = { horizontal: 'left', vertical: 'middle' };
    ws.mergeCells(r, 7, r, 10);
    const vc = ws.getCell(r, 7);
    if (val !== null) {
      vc.value = val;
      vc.numFmt = '#,##0';
    } else {
      vc.value = '-';
    }
    vc.font = { name: 'Calibri', size: 9.5 };
    vc.alignment = { horizontal: 'right', vertical: 'middle' };
  });

  ws.getRow(16).height = 20;
  ws.mergeCells(16, 1, 16, 5);
  ws.getCell(16, 1).value = 'TOTAL';
  ws.getCell(16, 1).font = { name: 'Calibri', size: 10, bold: true };
  ws.getCell(16, 1).alignment = { horizontal: 'left', vertical: 'middle' };
  ws.getCell(16, 6).value = 'Rp';
  ws.getCell(16, 6).font = { name: 'Calibri', size: 10, bold: true };
  ws.getCell(16, 6).alignment = { horizontal: 'left', vertical: 'middle' };
  ws.mergeCells(16, 7, 16, 10);
  const totCell = ws.getCell(16, 7);
  totCell.value = { formula: 'G14' };
  totCell.numFmt = '#,##0';
  totCell.font = { name: 'Calibri', size: 10, bold: true };
  totCell.alignment = { horizontal: 'right', vertical: 'middle' };

  applyBoxBorder(ws, 1, 1, 6, 10, MED_BLACK);
  applyBoxBorder(ws, 7, 1, 11, 5, THIN_BLACK);
  applyBoxBorder(ws, 7, 6, 11, 10, THIN_BLACK);
  applyBoxBorder(ws, 12, 1, 15, 5, THIN_BLACK);
  applyBoxBorder(ws, 12, 6, 15, 10, THIN_BLACK);
  applyBoxBorder(ws, 16, 1, 16, 10, MED_BLACK);
  applyBoxBorder(ws, 1, 1, 16, 10, MED_BLACK);

  // Small spacer row
  ws.getRow(17).height = 8;

  // ================= SECTION 2: TANDA TERIMA / ACCEPTANCE NOTE =================
  ws.getRow(18).height = 22;
  ws.getRow(19).height = 20;
  for (let r = 20; r <= 25; r += 1) ws.getRow(r).height = 16;
  ws.getRow(26).height = 20;

  addLogoAt(18, 32);
  ws.mergeCells(18, 8, 18, 10);
  const tt1Title = ws.getCell(18, 8);
  tt1Title.value = 'TANDA TERIMA / ACCEPTANCE NOTE';
  tt1Title.font = { name: 'Calibri', size: 9.5, bold: true };
  tt1Title.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.mergeCells(19, 8, 19, 10);
  const tt1No = ws.getCell(19, 8);
  tt1No.value = 'NO. ...';
  tt1No.font = { name: 'Calibri', size: 10, bold: true };
  tt1No.alignment = { horizontal: 'center', vertical: 'middle' };
  applyBoxBorder(ws, 18, 8, 18, 10, MED_BLACK);
  applyBoxBorder(ws, 19, 8, 19, 10, MED_BLACK);

  ws.getCell(20, 1).value = 'Sudah terima dari';
  ws.getCell(20, 1).font = { name: 'Calibri', size: 9.5 };
  ws.mergeCells(20, 2, 20, 7);
  ws.getCell(20, 2).value = `: ${company.name.toUpperCase()}`;
  ws.getCell(20, 2).font = { name: 'Calibri', size: 9.5, bold: true };

  ws.getCell(21, 1).value = 'Received From';
  ws.getCell(21, 1).font = { name: 'Calibri', size: 8.5, italic: true };

  ws.mergeCells(20, 8, 20, 10);
  ws.getCell(20, 8).value = 'Hormat kami / Regards';
  ws.getCell(20, 8).font = { name: 'Calibri', size: 9.5 };
  ws.getCell(20, 8).alignment = { horizontal: 'center', vertical: 'middle' };

  ws.getCell(22, 1).value = 'Banyaknya Uang';
  ws.getCell(22, 1).font = { name: 'Calibri', size: 9.5 };
  ws.mergeCells(22, 2, 22, 7);
  ws.getCell(22, 2).value = `: ${terbilang}`;
  ws.getCell(22, 2).font = { name: 'Calibri', size: 9.5, italic: true };
  ws.getCell(22, 2).alignment = { wrapText: true, vertical: 'middle' };

  ws.getCell(23, 1).value = 'Amount Received';
  ws.getCell(23, 1).font = { name: 'Calibri', size: 8.5, italic: true };

  ws.getCell(24, 1).value = 'Untuk Pembayaran';
  ws.getCell(24, 1).font = { name: 'Calibri', size: 9.5 };
  ws.mergeCells(24, 2, 24, 7);
  ws.getCell(24, 2).value = ': Biaya Pengiriman Barang';
  ws.getCell(24, 2).font = { name: 'Calibri', size: 9.5 };

  ws.getCell(25, 1).value = 'In Payment Of';
  ws.getCell(25, 1).font = { name: 'Calibri', size: 8.5, italic: true };

  ws.getCell(26, 1).value = 'Rp';
  ws.getCell(26, 1).font = { name: 'Calibri', size: 10, bold: true };
  ws.mergeCells(26, 2, 26, 4);
  const ttAmt = ws.getCell(26, 2);
  ttAmt.value = { formula: 'G16' };
  ttAmt.numFmt = '#,##0';
  ttAmt.font = { name: 'Calibri', size: 10, bold: true };
  ttAmt.alignment = { horizontal: 'right', vertical: 'middle' };

  ws.mergeCells(26, 8, 26, 10);
  ws.getCell(26, 8).value = ISSUER_SIGNER;
  ws.getCell(26, 8).font = { name: 'Calibri', size: 9.5, bold: true };
  ws.getCell(26, 8).alignment = { horizontal: 'center', vertical: 'middle' };

  applyBoxBorder(ws, 26, 1, 26, 4, MED_BLACK);
  applyBoxBorder(ws, 18, 1, 26, 10, MED_BLACK);

  // Small spacer row
  ws.getRow(27).height = 8;

  // ================= SECTION 3: COLLECTOR ACCEPTANCE SLIP =================
  ws.getRow(28).height = 22;
  ws.getRow(29).height = 19;
  for (let r = 30; r <= 33; r += 1) ws.getRow(r).height = 16;
  addLogoAt(28, 32);

  ws.mergeCells(28, 8, 28, 10);
  const tt2Title = ws.getCell(28, 8);
  tt2Title.value = 'TANDA TERIMA / ACCEPTANCE NOTE';
  tt2Title.font = { name: 'Calibri', size: 9.5, bold: true };
  tt2Title.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.mergeCells(29, 8, 29, 10);
  const tt2No = ws.getCell(29, 8);
  tt2No.value = 'NO. ...';
  tt2No.font = { name: 'Calibri', size: 10, bold: true };
  tt2No.alignment = { horizontal: 'center', vertical: 'middle' };
  applyBoxBorder(ws, 28, 8, 28, 10, MED_BLACK);
  applyBoxBorder(ws, 29, 8, 29, 10, MED_BLACK);

  ws.mergeCells(30, 1, 30, 6);
  ws.getCell(30, 1).value = ISSUER_COMPANY;
  ws.getCell(30, 1).font = { name: 'Calibri', size: 9.5, bold: true };
  ws.mergeCells(31, 1, 31, 6);
  ws.getCell(31, 1).value = ISSUER_ADDRESS;
  ws.getCell(31, 1).font = { name: 'Calibri', size: 9 };
  ws.mergeCells(32, 1, 32, 6);
  ws.getCell(32, 1).value = ISSUER_CITY;
  ws.getCell(32, 1).font = { name: 'Calibri', size: 9 };
  ws.mergeCells(33, 1, 33, 3);
  ws.getCell(33, 1).value = ISSUER_NPWP;
  ws.getCell(33, 1).font = { name: 'Calibri', size: 9 };
  ws.mergeCells(33, 4, 33, 6);
  ws.getCell(33, 4).value = ISSUER_EMAIL;
  ws.getCell(33, 4).font = { name: 'Calibri', size: 9 };

  // Row 34-38: Bill To (left) + Collector mini-table (right)
  for (let r = 34; r <= 38; r += 1) ws.getRow(r).height = 16;
  ws.mergeCells(34, 1, 34, 5);
  ws.getCell(34, 1).value = 'Kepada / Bill To :';
  ws.getCell(34, 1).font = { name: 'Calibri', size: 9 };
  ws.mergeCells(35, 1, 35, 5);
  ws.getCell(35, 1).value = company.name.toUpperCase();
  ws.getCell(35, 1).font = { name: 'Calibri', size: 9.5, bold: true };
  ws.mergeCells(36, 1, 36, 5);
  ws.getCell(36, 1).value = (company.address || '-').toUpperCase();
  ws.getCell(36, 1).font = { name: 'Calibri', size: 9 };
  ws.mergeCells(37, 1, 37, 5);
  ws.getCell(37, 1).value = (company.province || 'SULAWESI TENGAH').toUpperCase();
  ws.getCell(37, 1).font = { name: 'Calibri', size: 9 };
  ws.mergeCells(38, 1, 38, 5);
  ws.getCell(38, 1).value = `TELP. ${company.phone || '-'}`;
  ws.getCell(38, 1).font = { name: 'Calibri', size: 9 };

  const slipMeta: Array<[string, string]> = [
    ['Tiki Sales Exc', ':'],
    ['Kolektor / TIKI Collector', ':'],
    ['No. Pelanggan / Customer ID', `: ${company.customerId || '-'}`],
    ['Kontak / Contact Person', ':'],
    ['Kontrak / Contract No.', `: ${company.contractNo || '-'}`],
  ];
  slipMeta.forEach(([k, v], i) => {
    const r = 34 + i;
    ws.mergeCells(r, 6, r, 7);
    ws.getCell(r, 6).value = k;
    ws.getCell(r, 6).font = { name: 'Calibri', size: 8.5 };
    ws.mergeCells(r, 8, r, 10);
    ws.getCell(r, 8).value = v;
    ws.getCell(r, 8).font = { name: 'Calibri', size: 8.5 };
    applyBoxBorder(ws, r, 6, r, 7, THIN_BLACK);
    applyBoxBorder(ws, r, 8, r, 10, THIN_BLACK);
  });

  // Row 39: KETERANGAN / DESCRIPTION banner
  ws.getRow(39).height = 18;
  ws.mergeCells(39, 1, 39, 10);
  const descBar = ws.getCell(39, 1);
  descBar.value = 'KETERANGAN / DESCRIPTION';
  descBar.font = { name: 'Calibri', size: 9.5, bold: true };
  descBar.alignment = { horizontal: 'center', vertical: 'middle' };
  applyBoxBorder(ws, 39, 1, 39, 10, THIN_BLACK);

  // Rows 40-45: 3-column summary (Faktur | Lampiran | Diterima Oleh)
  for (let r = 40; r <= 45; r += 1) ws.getRow(r).height = 16;
  ws.mergeCells(40, 1, 40, 5);
  ws.getCell(40, 1).value = 'FAKTUR / INVOICE';
  ws.getCell(40, 1).font = { name: 'Calibri', size: 9, bold: true };

  ws.getCell(41, 1).value = 'Nomor / Number';
  ws.mergeCells(41, 2, 41, 5);
  ws.getCell(41, 2).value = 'NO. ...';
  ws.getCell(42, 1).value = 'Tanggal / Date';
  ws.mergeCells(42, 2, 42, 5);
  ws.getCell(42, 2).value = dateStr;
  ws.getCell(43, 1).value = 'Tempo / Due Date';
  ws.mergeCells(43, 2, 43, 5);
  ws.getCell(43, 2).value = dueStr;
  ws.getCell(44, 1).value = 'Jumlah Total';
  ws.getCell(44, 2).value = 'Rp';
  ws.getCell(44, 2).font = { name: 'Calibri', size: 9, bold: true };
  ws.mergeCells(44, 3, 44, 5);
  const slipTot = ws.getCell(44, 3);
  slipTot.value = { formula: 'G16' };
  slipTot.numFmt = '#,##0';
  slipTot.font = { name: 'Calibri', size: 9, bold: true };
  slipTot.alignment = { horizontal: 'right', vertical: 'middle' };
  ws.getCell(45, 1).value = 'Tanggal/Trans. Date';
  ws.mergeCells(45, 2, 45, 5);
  ws.getCell(45, 2).value = dateStr;
  for (let r = 41; r <= 45; r += 1) {
    ws.getCell(r, 1).font = { name: 'Calibri', size: 8.5 };
    if (r !== 44) ws.getCell(r, 2).font = { name: 'Calibri', size: 8.5 };
  }

  ws.mergeCells(40, 6, 40, 7);
  ws.getCell(40, 6).value = 'LAMPIRAN / ATTACHMENT';
  ws.getCell(40, 6).font = { name: 'Calibri', size: 9, bold: true };
  ws.mergeCells(41, 6, 41, 7);
  ws.getCell(41, 6).value = '- Faktur / Invoice';
  ws.getCell(41, 6).font = { name: 'Calibri', size: 8.5 };
  ws.mergeCells(42, 6, 42, 7);
  ws.getCell(42, 6).value = '- Tanda Terima / Acceptance Note';
  ws.getCell(42, 6).font = { name: 'Calibri', size: 8.5 };

  ws.mergeCells(40, 8, 40, 10);
  ws.getCell(40, 8).value = 'DITERIMA OLEH / RECEIVED BY';
  ws.getCell(40, 8).font = { name: 'Calibri', size: 9, bold: true };
  ['Nama / Name', 'Jabatan / Title', 'Departemen / Dept', 'Tanggal / Date'].forEach(
    (label, idx) => {
      const r = 41 + idx;
      ws.getCell(r, 8).value = label;
      ws.getCell(r, 8).font = { name: 'Calibri', size: 8.5 };
      ws.mergeCells(r, 9, r, 10);
      ws.getCell(r, 9).value = ':';
      ws.getCell(r, 9).font = { name: 'Calibri', size: 8.5 };
    }
  );

  applyBoxBorder(ws, 40, 1, 45, 5, THIN_BLACK);
  applyBoxBorder(ws, 40, 6, 45, 7, THIN_BLACK);
  applyBoxBorder(ws, 40, 8, 45, 10, THIN_BLACK);
  applyBoxBorder(ws, 28, 1, 45, 10, MED_BLACK);

  const buffer = await wb.xlsx.writeBuffer();
  const fileName = `INVOICE_CORPORATE_${sanitizeFileSegment(company.name)}_${monthName}_${year}.xlsx`;
  triggerDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    fileName
  );
  return fileName;
}

/**
 * 3. INVOICE ATTACHMENT CORPORATE (Excel .xlsx, A4 Landscape)
 */
export async function downloadInvoiceAttachmentXlsx(
  input: CorporateBillingBundleInput
): Promise<string> {
  const { company, year, month } = input;
  const monthName = MONTH_NAMES_ID[month - 1] || '';
  const sortedTxs = [...input.transactions].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.resi || a.referenceNo || '').localeCompare(b.resi || b.referenceNo || '')
  );
  const logo = await loadCroppedLogo();

  const wb = createWorkbook();
  wb.creator = ISSUER_COMPANY;
  wb.created = new Date();

  const ws = wb.addWorksheet('INVOICE ATTACHMENT', {
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      printTitlesRow: '7:7',
      margins: {
        left: 0.35,
        right: 0.35,
        top: 0.4,
        bottom: 0.4,
        header: 0.2,
        footer: 0.2,
      },
    },
    views: [{ showGridLines: true }],
  });

  const colWidths = [5.5, 16.5, 12.5, 29, 11.5, 9, 8.5, 6.5, 12.5, 10, 11, 13.5];
  colWidths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });

  // Logo top-left
  ws.getRow(1).height = 22;
  ws.getRow(2).height = 22;
  ws.getRow(3).height = 18;
  ws.getRow(4).height = 18;
  ws.getRow(5).height = 18;
  ws.getRow(6).height = 10;

  if (logo) {
    const imgId = wb.addImage({ base64: logo.base64, extension: 'png' });
    const hPx = 42;
    const wPx = Math.round((logo.width / logo.height) * hPx);
    ws.addImage(imgId, {
      tl: { col: 0.1, row: 0.1 },
      ext: { width: wPx, height: hPx },
    });
  }

  ws.mergeCells(2, 1, 2, 12);
  const titleCell = ws.getCell(2, 1);
  titleCell.value = 'INVOICE ATTACHMENT';
  titleCell.font = { name: 'Calibri', size: 13, bold: true };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };

  const metaRows: Array<[number, string, string]> = [
    [3, 'CUSTOMER ID', `: ${company.customerId || '-'}`],
    [4, 'CUSTOMER NAME', `: ${company.name.toUpperCase()}`],
    [5, 'PERIODE', `: ${monthName.toUpperCase()} ${year}`],
  ];
  for (const [r, label, value] of metaRows) {
    ws.mergeCells(r, 1, r, 2);
    ws.getCell(r, 1).value = label;
    ws.getCell(r, 1).font = { name: 'Calibri', size: 10, bold: true };
    ws.mergeCells(r, 3, r, 8);
    ws.getCell(r, 3).value = value;
    ws.getCell(r, 3).font = { name: 'Calibri', size: 10, bold: true };
  }

  // Header Row 7
  const headers = [
    'NO',
    'RESI',
    'TANGGAL',
    'PENERIMA',
    'TUJUAN',
    'SERVICE',
    'BERAT\n(KG)',
    'PCS',
    'BIAYA',
    '5%',
    '10%',
    'JUMLAH',
  ];
  const headerRow = ws.getRow(7);
  headerRow.height = 30;
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF000000' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFB4C6E7' },
    };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = {
      top: MED_BLACK,
      bottom: MED_BLACK,
      left: i === 0 ? MED_BLACK : THIN_BLACK,
      right: i === headers.length - 1 ? MED_BLACK : THIN_BLACK,
    };
  });

  // Data Rows
  const startRow = 8;
  sortedTxs.forEach((tx, idx) => {
    const rNum = startRow + idx;
    const row = ws.getRow(rNum);
    row.height = 19;
    const fin = getRowFinancials(tx);

    const values: Array<ExcelJS.CellValue> = [
      idx + 1,
      tx.resi || tx.referenceNo || '-',
      formatSlashDate(tx.date),
      (tx.recipient || tx.notes || '-').toUpperCase(),
      (tx.destination || '-').toUpperCase(),
      (tx.serviceType || 'REG').toUpperCase(),
      fin.weightKg,
      fin.pcs,
      fin.grossCost,
      fin.disc5 > 0 ? fin.disc5 : null,
      fin.disc10 > 0 ? fin.disc10 : null,
      { formula: `I${rNum}-IF(ISNUMBER(J${rNum}),J${rNum},0)-IF(ISNUMBER(K${rNum}),K${rNum},0)`, result: fin.net },
    ];

    values.forEach((val, colIdx) => {
      const cell = row.getCell(colIdx + 1);
      cell.value = val;
      cell.font = { name: 'Calibri', size: 9.5 };
      cell.border = {
        top: THIN_BLACK,
        bottom: THIN_BLACK,
        left: colIdx === 0 ? MED_BLACK : THIN_BLACK,
        right: colIdx === 11 ? MED_BLACK : THIN_BLACK,
      };
      if (colIdx === 0 || colIdx === 2 || colIdx === 4 || colIdx === 5) {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      } else if (colIdx === 1 || colIdx === 3) {
        cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: colIdx === 3 };
      } else if (colIdx === 6 || colIdx === 7) {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.numFmt = colIdx === 6 ? '0.##' : '0';
      } else {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        if (val === null) {
          cell.value = '-';
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        } else {
          cell.numFmt = '#,##0';
        }
      }
    });
  });

  if (sortedTxs.length === 0) {
    const emptyRow = ws.getRow(startRow);
    emptyRow.height = 24;
    ws.mergeCells(startRow, 1, startRow, 12);
    const ec = emptyRow.getCell(1);
    ec.value = 'Belum ada rincian pengiriman pada periode ini.';
    ec.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF64748B' } };
    ec.alignment = { horizontal: 'center', vertical: 'middle' };
    applyBoxBorder(ws, startRow, 1, startRow, 12, THIN_BLACK);
  }

  // Footer TOTAL row
  const endRow = Math.max(startRow, startRow + sortedTxs.length - 1);
  const totalRowNum = endRow + 1;
  const totalRow = ws.getRow(totalRowNum);
  totalRow.height = 23;

  ws.mergeCells(totalRowNum, 1, totalRowNum, 6);
  const tLabel = totalRow.getCell(1);
  tLabel.value = 'TOTAL';
  tLabel.font = { name: 'Calibri', size: 10, bold: true };
  tLabel.alignment = { horizontal: 'center', vertical: 'middle' };

  const sumCols: Array<{ col: number; letter: string; fmt: string; yellow?: boolean }> = [
    { col: 7, letter: 'G', fmt: '0.##' },
    { col: 8, letter: 'H', fmt: '0' },
    { col: 9, letter: 'I', fmt: '"Rp" #,##0' },
    { col: 10, letter: 'J', fmt: '"Rp" #,##0' },
    { col: 11, letter: 'K', fmt: '"Rp" #,##0' },
    { col: 12, letter: 'L', fmt: '"Rp" #,##0', yellow: true },
  ];

  sumCols.forEach(({ col, letter, fmt, yellow }) => {
    const cell = totalRow.getCell(col);
    cell.value =
      sortedTxs.length > 0
        ? { formula: `SUM(${letter}${startRow}:${letter}${endRow})` }
        : 0;
    cell.font = { name: 'Calibri', size: 10, bold: true };
    cell.numFmt = fmt;
    cell.alignment = {
      horizontal: col <= 8 ? 'center' : 'right',
      vertical: 'middle',
    };
    if (yellow) {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFFF00' },
      };
    }
  });

  applyBoxBorder(ws, totalRowNum, 1, totalRowNum, 12, MED_BLACK);
  for (let c = 1; c <= 12; c += 1) {
    const cell = totalRow.getCell(c);
    cell.border = {
      top: MED_BLACK,
      bottom: MED_BLACK,
      left: c === 1 ? MED_BLACK : THIN_BLACK,
      right: c === 12 ? MED_BLACK : THIN_BLACK,
    };
  }

  const buffer = await wb.xlsx.writeBuffer();
  const fileName = `INVOICE_ATTACHMENT_CORPORATE_${sanitizeFileSegment(company.name)}_${monthName}_${year}.xlsx`;
  triggerDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    fileName
  );
  return fileName;
}

/**
 * Download all 3 monthly billing documents for a company sequentially.
 */
export async function downloadAllCorporateBillingDocs(
  input: CorporateBillingBundleInput
): Promise<string[]> {
  const f1 = await downloadSuratTagihanDocx(input);
  await new Promise((r) => window.setTimeout(r, 350));
  const f2 = await downloadInvoiceCorporateXlsx(input);
  await new Promise((r) => window.setTimeout(r, 350));
  const f3 = await downloadInvoiceAttachmentXlsx(input);
  return [f1, f2, f3];
}
