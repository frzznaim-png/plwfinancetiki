import { useEffect, useMemo } from 'react';
import { X } from 'lucide-react';
import {
  isDebtBorrowTransaction,
  type FinancialTransaction,
} from '../types/finance';
import {
  formatDateID,
  formatRestoredBadgeID,
  formatTimeWithTzID,
} from '../lib/formatters';
import { countsInSummaryIncome } from '../lib/tikikuBreakdown';
import { RupiahCell } from './RupiahCell';
import { UserAvatarChip } from './UserAvatarChip';

interface CategoryDetailModalProps {
  categoryName: string;
  periodLabel: string;
  transactions: FinancialTransaction[];
  onClose: () => void;
  onOpenDate?: (isoDate: string, onlyKhusus?: boolean) => void;
}

export function CategoryDetailModal({
  categoryName,
  periodLabel,
  transactions,
  onClose,
  onOpenDate,
}: CategoryDetailModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const sortedTxs = useMemo(() => {
    return [...transactions].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      const am = a.updatedAt?.toMillis?.() ?? a.createdAt?.toMillis?.() ?? 0;
      const bm = b.updatedAt?.toMillis?.() ?? b.createdAt?.toMillis?.() ?? 0;
      return bm - am;
    });
  }, [transactions]);

  const totals = useMemo(() => {
    let pemasukan = 0;
    let pinjamanMasuk = 0;
    let pengeluaran = 0;
    for (const tx of sortedTxs) {
      if (tx.type === 'pemasukan') {
        if (isDebtBorrowTransaction(tx)) {
          pinjamanMasuk += tx.amount;
        } else if (countsInSummaryIncome(tx)) {
          pemasukan += tx.amount;
        } else {
          pemasukan += tx.amount;
        }
      } else {
        pengeluaran += tx.amount;
      }
    }
    return { pemasukan, pinjamanMasuk, pengeluaran };
  }, [sortedTxs]);

  const isCorp = categoryName.toLowerCase().includes('pengiriman corporate');
  const isLoanCat = totals.pinjamanMasuk > 0 && totals.pemasukan === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/55 backdrop-blur-[2px] no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Rincian kategori ${categoryName}`}
    >
      <div className="bg-white w-full max-w-4xl max-h-[82vh] rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden tiki-enter-daily">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/80 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
              {categoryName}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {periodLabel} · {sortedTxs.length} transaksi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
            aria-label="Tutup rincian kategori"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Table Content */}
        <div className="overflow-auto flex-1">
          <table className="w-full min-w-[680px] text-xs border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#002B7F] text-white font-semibold">
                <th className="text-center px-2 py-2.5 w-[38px] border-r border-white/15">No</th>
                <th className="text-left px-2.5 py-2.5 w-[112px] border-r border-white/15">
                  Tanggal
                </th>
                <th className="text-left px-2.5 py-2.5 border-r border-white/15">
                  Nama Pengeluaran / Pemasukan
                </th>
                <th className="text-right px-2.5 py-2.5 w-[124px] border-r border-white/15">
                  Pemasukan
                </th>
                <th className="text-right px-2.5 py-2.5 w-[124px] border-r border-white/15">
                  Pengeluaran
                </th>
                <th className="text-left px-2.5 py-2.5 w-[160px] border-r border-white/15">
                  Keterangan
                </th>
                <th className="text-left px-2.5 py-2.5 w-[136px]">
                  Jam &amp; Pengupdate
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {sortedTxs.map((tx, idx) => {
                const isBorrow = isDebtBorrowTransaction(tx);
                const isKhusus = tx.id.startsWith('monthly_dir_');
                const restoredLabel = formatRestoredBadgeID(tx);
                return (
                  <tr
                    key={tx.id}
                    onClick={
                      onOpenDate
                        ? () => {
                            onClose();
                            onOpenDate(tx.date, isKhusus);
                          }
                        : undefined
                    }
                    className={`transition-colors ${
                      onOpenDate ? 'cursor-pointer hover:bg-blue-50/60' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="px-2 py-2 text-center font-mono text-[11px] text-slate-500 border-r border-slate-100 tabular-nums align-top">
                      {idx + 1}
                    </td>
                    <td className="px-2.5 py-2 text-[11px] font-semibold text-slate-800 border-r border-slate-100 whitespace-nowrap align-top">
                      {formatDateID(tx.date)}
                    </td>
                    <td className="px-2.5 py-2 text-slate-900 font-medium border-r border-slate-100 align-top">
                      <div className="leading-snug">{tx.description}</div>
                      {tx.paymentMethod && (
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {tx.paymentMethod}
                        </div>
                      )}
                    </td>
                    <td
                      className={`px-2.5 py-2 border-r border-slate-100 text-[11px] font-semibold align-top ${
                        isBorrow
                          ? 'text-[#BE123C]'
                          : isCorp
                            ? tx.status === 'terverifikasi'
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                            : 'text-[#0040C0]'
                      }`}
                    >
                      {tx.type === 'pemasukan' ? (
                        <RupiahCell value={tx.amount} />
                      ) : (
                        <div className="text-right text-slate-300">—</div>
                      )}
                    </td>
                    <td className="px-2.5 py-2 border-r border-slate-100 text-[11px] font-semibold text-[#DC2626] align-top">
                      {tx.type === 'pengeluaran' ? (
                        <RupiahCell value={tx.amount} />
                      ) : (
                        <div className="text-right text-slate-300">—</div>
                      )}
                    </td>
                    <td className="px-2.5 py-2 text-[11px] text-slate-600 border-r border-slate-100 align-top break-words">
                      {tx.notes || '—'}
                    </td>
                    <td className="px-2.5 py-2 align-top">
                      <div className="leading-tight min-w-0">
                        <div className="font-mono text-[10.5px] font-semibold text-slate-800 tabular-nums">
                          {formatTimeWithTzID(
                            tx.updatedAt || tx.createdAt,
                            tx.updatedTzId,
                            tx.updatedTz
                          )}
                        </div>
                        <UserAvatarChip
                          uid={tx.updatedBy || tx.createdBy}
                          name={tx.updatedByName || tx.createdByName}
                          size="xs"
                          nameClassName="text-[10.5px] text-slate-600 font-medium"
                        />
                        {restoredLabel && (
                          <div
                            className="mt-0.5 text-[9.5px] font-medium text-emerald-700 leading-tight"
                            title={restoredLabel}
                          >
                            {restoredLabel}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {sortedTxs.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada rincian transaksi pada kategori ini.
                  </td>
                </tr>
              )}
            </tbody>
            {sortedTxs.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-[11px]">
                  <td
                    colSpan={3}
                    className="px-3 py-2.5 text-right uppercase tracking-wide text-slate-700 border-r border-slate-200"
                  >
                    Total {categoryName}
                  </td>
                  <td
                    className={`px-2.5 py-2.5 border-r border-slate-200 ${
                      isLoanCat ? 'text-[#BE123C]' : 'text-[#0040C0]'
                    }`}
                  >
                    <RupiahCell
                      value={isLoanCat ? totals.pinjamanMasuk : totals.pemasukan}
                      showZeroDash
                    />
                  </td>
                  <td className="px-2.5 py-2.5 border-r border-slate-200 text-[#DC2626]">
                    <RupiahCell value={totals.pengeluaran} showZeroDash />
                  </td>
                  <td colSpan={2} className="px-2.5 py-2.5 text-[10px] font-medium text-slate-500">
                    {onOpenDate ? 'Klik baris untuk membuka tanggal tersebut' : ''}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
