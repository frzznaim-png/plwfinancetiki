import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Download, Printer, ArrowRight, Clock, Loader2 } from 'lucide-react';
import {
  DEFAULT_BRANCH,
  MONTH_NAMES_ID,
  normalizeDisplayCategory,
  type FinancialTransaction,
} from '../types/finance';
import {
  formatDateID,
  formatDateTimeID,
  formatRupiah,
  formatRupiahCompact,
} from '../lib/formatters';
import { computeFinancialTotals, countsInSummaryIncome } from '../lib/tikikuBreakdown';
import { downloadSummaryReportAsJpg } from '../lib/summaryReportJpg';
import { ExpenseDonutChart } from './ExpenseDonutChart';
import { RupiahCell } from './RupiahCell';

interface MonthlyReportViewProps {
  selectedYear: number;
  selectedMonth: number; // 1..12
  onChangeMonth: (month: number) => void;
  transactions: FinancialTransaction[];
  onOpenDate: (isoDate: string) => void;
}

export function MonthlyReportView({
  selectedYear,
  selectedMonth,
  onChangeMonth,
  transactions,
  onOpenDate,
}: MonthlyReportViewProps) {
  const [exportingJpg, setExportingJpg] = useState(false);

  const monthTxs = useMemo(
    () =>
      transactions.filter(
        (tx) => tx.year === selectedYear && tx.month === selectedMonth
      ),
    [transactions, selectedYear, selectedMonth]
  );

  const totals = useMemo(() => {
    const fin = computeFinancialTotals(monthTxs, { includePaidCorporate: true });
    let latestTx: FinancialTransaction | null = null;
    let latestMs = 0;

    for (const tx of monthTxs) {
      const ms = tx.updatedAt?.toMillis?.() ?? tx.createdAt?.toMillis?.() ?? 0;
      if (ms >= latestMs) {
        latestMs = ms;
        latestTx = tx;
      }
    }

    return {
      pemasukan: fin.pemasukanDiterima,
      pengeluaran: fin.pengeluaran,
      saldo: fin.saldoKas,
      saldoTunai: fin.saldoTunai,
      saldoNonTunai: fin.saldoNonTunai,
      tikikuTransfer: fin.tikikuTransfer,
      tikikuQris: fin.tikikuQris,
      corporateTotal: fin.corporateTotal,
      corporatePaid: fin.corporatePaid,
      corporateUnpaid: fin.corporateUnpaid,
      count: monthTxs.length,
      latestTx,
    };
  }, [monthTxs]);

  const byCategory = useMemo(() => {
    const map = new Map<
      string,
      { category: string; pemasukan: number; pengeluaran: number; count: number }
    >();
    for (const tx of monthTxs) {
      const cat = normalizeDisplayCategory(tx.category);
      const entry = map.get(cat) || {
        category: cat,
        pemasukan: 0,
        pengeluaran: 0,
        count: 0,
      };
      if (tx.type === 'pemasukan') {
        if (countsInSummaryIncome(tx)) {
          entry.pemasukan += tx.amount;
        }
      } else {
        entry.pengeluaran += tx.amount;
      }
      entry.count += 1;
      map.set(cat, entry);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.pemasukan + b.pengeluaran - (a.pemasukan + a.pengeluaran)
    );
  }, [monthTxs]);

  const expenseSlices = useMemo(() => {
    const map = new Map<string, { name: string; value: number; count: number }>();
    for (const tx of monthTxs) {
      if (tx.type !== 'pengeluaran') continue;
      const cat = normalizeDisplayCategory(tx.category);
      const existing = map.get(cat) || { name: cat, value: 0, count: 0 };
      existing.value += tx.amount;
      existing.count += 1;
      map.set(cat, existing);
    }
    return Array.from(map.values());
  }, [monthTxs]);

  const byDay = useMemo(() => {
    const map = new Map<
      string,
      {
        date: string;
        pemasukan: number;
        pengeluaran: number;
        count: number;
        latestTx: FinancialTransaction;
      }
    >();
    for (const tx of monthTxs) {
      const cashIn = countsInSummaryIncome(tx) ? tx.amount : 0;
      const cashOut = tx.type === 'pengeluaran' ? tx.amount : 0;
      const existing = map.get(tx.date);
      if (!existing) {
        map.set(tx.date, {
          date: tx.date,
          pemasukan: cashIn,
          pengeluaran: cashOut,
          count: 1,
          latestTx: tx,
        });
      } else {
        existing.pemasukan += cashIn;
        existing.pengeluaran += cashOut;
        existing.count += 1;
        const currMs = existing.latestTx.updatedAt?.toMillis?.() ?? 0;
        const nextMs = tx.updatedAt?.toMillis?.() ?? 0;
        if (nextMs >= currMs) existing.latestTx = tx;
      }
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [monthTxs]);

  const chartData = useMemo(
    () =>
      byDay.map((d) => ({
        dayLabel: d.date.slice(8, 10),
        pemasukan: d.pemasukan,
        pengeluaran: d.pengeluaran,
      })),
    [byDay]
  );

  const monthName = MONTH_NAMES_ID[selectedMonth - 1] || '';

  const handleExportJPG = async () => {
    setExportingJpg(true);
    try {
      await downloadSummaryReportAsJpg({
        fileName: `REKAP_BULANAN_${monthName.toUpperCase()}_${selectedYear}.jpg`,
        docBadge: 'REKAPITULASI BULANAN',
        titleText: `${monthName} ${selectedYear}`,
        periodTableTitle: `RINCIAN HARIAN (${monthName.toUpperCase()} ${selectedYear})`,
        periodColHeader: 'Tanggal',
        periodRows: byDay.map((d) => ({
          label: formatDateID(d.date),
          count: d.count,
          pemasukan: d.pemasukan,
          pengeluaran: d.pengeluaran,
          saldo: d.pemasukan - d.pengeluaran,
        })),
        categoryRows: byCategory,
        totalPemasukan: totals.pemasukan,
        totalPengeluaran: totals.pengeluaran,
        saldoBersih: totals.saldo,
        saldoTunai: totals.saldoTunai,
        saldoNonTunai: totals.saldoNonTunai,
        tikikuTransfer: totals.tikikuTransfer,
        tikikuQris: totals.tikikuQris,
        corporateTotal: totals.corporateTotal,
        corporatePaid: totals.corporatePaid,
        corporateUnpaid: totals.corporateUnpaid,
        totalEntries: totals.count,
        latestUpdateLabel: totals.latestTx
          ? formatDateTimeID(totals.latestTx.updatedAt || totals.latestTx.createdAt)
          : '',
        latestUpdatedBy: totals.latestTx
          ? totals.latestTx.updatedByName || totals.latestTx.createdByName
          : '',
      });
    } finally {
      setExportingJpg(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Month Selector (matching Laporan Keuangan Harian) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-[#0040C0]">Sinkronisasi Langsung</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-700">{DEFAULT_BRANCH}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {totals.latestTx ? (
                <>
                  Update terakhir{' '}
                  <strong className="font-semibold text-slate-800">
                    {formatDateTimeID(totals.latestTx.updatedAt || totals.latestTx.createdAt)} WIB
                  </strong>{' '}
                  oleh{' '}
                  <strong className="font-semibold text-slate-800">
                    {totals.latestTx.updatedByName || totals.latestTx.createdByName}
                  </strong>
                </>
              ) : (
                'Belum ada input pada bulan ini'
              )}
            </span>
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            Rekapitulasi Bulanan — {monthName} {selectedYear}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <select
            value={selectedMonth}
            onChange={(e) => onChangeMonth(Number(e.target.value))}
            aria-label="Pilih bulan"
            className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 focus:border-[#0040C0] focus:outline-none cursor-pointer"
          >
            {MONTH_NAMES_ID.map((m, i) => (
              <option key={m} value={i + 1}>
                {m} {selectedYear}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={exportingJpg}
            onClick={() => void handleExportJPG()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {exportingJpg ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            {exportingJpg ? 'Mengunduh...' : 'Unduh JPG'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </button>
        </div>
      </div>

      {/* 5 KPI Summary Cards (with Tagihan Corporate separated from cash & non-cash balances) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
          <p className="text-[11px] font-medium text-slate-500">Pemasukan Diterima</p>
          <p className="text-base xl:text-lg font-bold font-mono tabular-nums text-[#0040C0] mt-1">
            {formatRupiah(totals.pemasukan)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums truncate">
            {totals.corporatePaid > 0
              ? `Termasuk Corp Lunas: ${formatRupiah(totals.corporatePaid)}`
              : `${byDay.length} hari · ${totals.count} baris`}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
          <p className="text-[11px] font-medium text-slate-500">Total Pengeluaran</p>
          <p className="text-base xl:text-lg font-bold font-mono tabular-nums text-[#DC2626] mt-1">
            {formatRupiah(totals.pengeluaran)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums truncate">
            Saldo Kas: {formatRupiah(totals.saldo)}
          </p>
        </div>
        <div className="bg-white border border-emerald-200/80 rounded-xl px-4 py-3.5">
          <p className="text-[11px] font-medium text-emerald-800">Saldo Tunai</p>
          <p
            className={`text-base xl:text-lg font-bold font-mono tabular-nums mt-1 ${
              totals.saldoTunai >= 0 ? 'text-emerald-700' : 'text-[#DC2626]'
            }`}
          >
            {formatRupiah(totals.saldoTunai)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            Kas fisik di tangan
          </p>
        </div>
        <div className="bg-white border border-indigo-200/80 rounded-xl px-4 py-3.5">
          <p className="text-[11px] font-medium text-indigo-800">Saldo Non-Tunai</p>
          <p className="text-base xl:text-lg font-bold font-mono tabular-nums text-indigo-900 mt-1">
            {formatRupiah(totals.saldoNonTunai)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums truncate">
            {totals.corporatePaid > 0
              ? `Tf + QRIS + Corp Lunas`
              : `Tf: ${formatRupiah(totals.tikikuTransfer)} · QRIS: ${formatRupiah(totals.tikikuQris)}`}
          </p>
        </div>
        <div className="bg-amber-50/60 border border-amber-200 rounded-xl px-4 py-3.5">
          <p className="text-[11px] font-semibold text-amber-800">Tagihan Corporate</p>
          <p className="text-base xl:text-lg font-bold font-mono tabular-nums text-amber-700 mt-1">
            {formatRupiah(totals.corporateTotal)}
          </p>
          <p className="text-[11px] text-amber-800/80 mt-0.5 tabular-nums truncate">
            Lunas: {formatRupiah(totals.corporatePaid)} · Piutang: {formatRupiah(totals.corporateUnpaid)}
          </p>
        </div>
      </div>

      {/* Charts Row: Daily Trend Bar + Expense Category Donut */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <h3 className="text-sm font-bold text-slate-900 mb-0.5">
            Grafik Harian {monthName} {selectedYear}
          </h3>
          <p className="text-[11px] text-slate-500 mb-4">
            Perbandingan pemasukan dan pengeluaran berdasarkan tanggal input
          </p>
          {chartData.length > 0 ? (
            <div className="h-[260px] w-full flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="dayLabel" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} />
                  <YAxis
                    tickFormatter={(v) => formatRupiahCompact(Number(v)).replace('Rp ', '')}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    width={62}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      formatRupiah(Number(value)),
                      name === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran',
                    ]}
                    labelFormatter={(label) => `Tgl ${label} ${monthName} ${selectedYear}`}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    formatter={(v) => (v === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran')}
                    wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }}
                  />
                  <Bar dataKey="pemasukan" fill="#0040C0" radius={[4, 4, 0, 0]} maxBarSize={24} />
                  <Bar dataKey="pengeluaran" fill="#DC2626" radius={[4, 4, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center py-12 text-center text-xs text-slate-500">
              Belum ada data transaksi pada bulan {monthName} {selectedYear}.
            </div>
          )}
        </div>

        <div className="xl:col-span-5">
          <ExpenseDonutChart
            title={`Proporsi Pengeluaran per Kategori (${monthName})`}
            subtitle="Diagram bulat porsi masing-masing kategori pengeluaran bulan ini"
            data={expenseSlices}
            emptyMessage={`Belum ada pengeluaran tercatat di bulan ${monthName} ${selectedYear}.`}
          />
        </div>
      </div>

      {/* Category Summary + Daily Recap Tables (matching Laporan Keuangan Harian format) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Rekapitulasi per Kategori</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Akumulasi tiap kategori pada bulan {monthName} {selectedYear}
            </p>
          </div>
          <div className="overflow-x-auto lg:overflow-x-visible flex-1">
            <table className="w-full min-w-[380px] lg:min-w-0 lg:table-fixed text-xs border-collapse">
              <thead>
                <tr className="bg-[#002B7F] text-white font-semibold">
                  <th className="text-left px-3 py-2.5 w-[38%] border-r border-white/15">
                    Kategori
                  </th>
                  <th className="text-right px-2 py-2.5 w-[31%] border-r border-white/15">
                    Pemasukan (Rp)
                  </th>
                  <th className="text-right px-2 py-2.5 w-[31%]">
                    Pengeluaran (Rp)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {byCategory.map((c) => {
                  const isCorp = c.category.toLowerCase().includes('pengiriman corporate');
                  return (
                    <tr
                      key={c.category}
                      className={
                        isCorp
                          ? c.pemasukan > 0
                            ? 'bg-emerald-50/40 hover:bg-emerald-50/70'
                            : 'bg-amber-50/40 hover:bg-amber-50/70'
                          : 'hover:bg-slate-50/70'
                      }
                    >
                      <td
                        className={`px-3 py-2 font-medium border-r border-slate-100 truncate ${
                          isCorp
                            ? c.pemasukan > 0
                              ? 'text-emerald-900'
                              : 'text-amber-900'
                            : 'text-slate-900'
                        }`}
                      >
                        {c.category}
                        <span className="text-[10px] text-slate-400 ml-1">({c.count})</span>
                        {isCorp && (
                          <span
                            className={`text-[10px] font-semibold ml-1 ${
                              c.pemasukan > 0 ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {c.pemasukan > 0 ? '· Lunas' : '· Belum Lunas'}
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-2 py-2 border-r border-slate-100 text-[11px] font-semibold ${
                          isCorp
                            ? c.pemasukan > 0
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                            : 'text-[#0040C0]'
                        }`}
                      >
                        <RupiahCell value={c.pemasukan} showZeroDash />
                      </td>
                      <td className="px-2 py-2 text-[11px] font-semibold text-[#DC2626]">
                        <RupiahCell value={c.pengeluaran} showZeroDash />
                      </td>
                    </tr>
                  );
                })}
                {byCategory.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-slate-500">
                      Tidak ada kategori tercatat.
                    </td>
                  </tr>
                )}
              </tbody>
              {byCategory.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900 text-[11px]">
                    <td className="px-3 py-2.5 uppercase tracking-wide text-slate-700 border-r border-slate-200">
                      Total
                    </td>
                    <td className="px-2 py-2.5 border-r border-slate-200 text-[#0040C0]">
                      <RupiahCell value={totals.pemasukan} />
                    </td>
                    <td className="px-2 py-2.5 text-[#DC2626]">
                      <RupiahCell value={totals.pengeluaran} />
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Rincian Harian</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Klik tanggal untuk membuka Laporan Keuangan Harian tanggal tersebut
            </p>
          </div>
          <div className="overflow-x-auto lg:overflow-x-visible flex-1">
            <table className="w-full min-w-[620px] lg:min-w-0 lg:table-fixed text-xs border-collapse">
              <thead>
                <tr className="bg-[#002B7F] text-white font-semibold">
                  <th className="text-left px-3 py-2.5 w-[22%] border-r border-white/15">
                    Tanggal
                  </th>
                  <th className="text-right px-2 py-2.5 w-[18%] border-r border-white/15">
                    Pemasukan (Rp)
                  </th>
                  <th className="text-right px-2 py-2.5 w-[18%] border-r border-white/15">
                    Pengeluaran (Rp)
                  </th>
                  <th className="text-right px-2 py-2.5 w-[18%] border-r border-white/15">
                    Saldo (Rp)
                  </th>
                  <th className="text-left px-2.5 py-2.5 w-[19%] border-r border-white/15">
                    Update Terakhir
                  </th>
                  <th className="text-center px-1 py-2.5 w-[5%] no-print"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {byDay.map((d) => {
                  const net = d.pemasukan - d.pengeluaran;
                  return (
                    <tr
                      key={d.date}
                      onClick={() => onOpenDate(d.date)}
                      className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                    >
                      <td className="px-3 py-2 font-semibold text-slate-900 border-r border-slate-100 truncate">
                        {formatDateID(d.date)}
                        <span className="text-[10px] font-normal text-slate-500 ml-1">
                          ({d.count})
                        </span>
                      </td>
                      <td className="px-2 py-2 border-r border-slate-100 text-[11px] font-semibold text-[#0040C0]">
                        <RupiahCell value={d.pemasukan} showZeroDash />
                      </td>
                      <td className="px-2 py-2 border-r border-slate-100 text-[11px] font-semibold text-[#DC2626]">
                        <RupiahCell value={d.pengeluaran} showZeroDash />
                      </td>
                      <td
                        className={`px-2 py-2 border-r border-slate-100 text-[11px] font-semibold ${
                          net >= 0 ? 'text-emerald-700' : 'text-[#DC2626]'
                        }`}
                      >
                        <RupiahCell value={net} />
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-100 text-[11px] text-slate-500 truncate">
                        {formatDateTimeID(d.latestTx.updatedAt || d.latestTx.createdAt)} ·{' '}
                        {d.latestTx.updatedByName || d.latestTx.createdByName}
                      </td>
                      <td className="px-1 py-2 text-center no-print">
                        <ArrowRight className="w-3.5 h-3.5 text-[#0040C0] inline" />
                      </td>
                    </tr>
                  );
                })}
                {byDay.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Belum ada laporan harian di bulan {monthName} {selectedYear}.
                    </td>
                  </tr>
                )}
              </tbody>
              {byDay.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900 text-[11px]">
                    <td className="px-3 py-2.5 uppercase tracking-wide text-slate-700 border-r border-slate-200">
                      Total {monthName}
                    </td>
                    <td className="px-2 py-2.5 border-r border-slate-200 text-[#0040C0]">
                      <RupiahCell value={totals.pemasukan} />
                    </td>
                    <td className="px-2 py-2.5 border-r border-slate-200 text-[#DC2626]">
                      <RupiahCell value={totals.pengeluaran} />
                    </td>
                    <td
                      className={`px-2 py-2.5 border-r border-slate-200 ${
                        totals.saldo >= 0 ? 'text-emerald-700' : 'text-[#DC2626]'
                      }`}
                    >
                      <RupiahCell value={totals.saldo} />
                    </td>
                    <td colSpan={2} className="px-2.5 py-2.5 text-[10px] text-slate-500 font-medium">
                      {totals.count} baris transaksi
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      {/* TIKI Tagline Strip */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-extrabold tracking-tight text-[#002B7F]">#PaketmuDuniaku</span>
        <span className="font-medium text-slate-600">TIKI Lebih Mudah Kirim Paket</span>
      </div>
    </div>
  );
}
