import { useState } from 'react';
import { Loader2, Trash2, X, Tag } from 'lucide-react';
import { AppModal } from './AppModal';

interface ManageCategoriesModalProps {
  title: string;
  customCategories: string[];
  usageCounts: Map<string, number>;
  onDeleteCategory: (name: string) => Promise<void>;
  onClose: () => void;
}

export function ManageCategoriesModal({
  title,
  customCategories,
  usageCounts,
  onDeleteCategory,
  onClose,
}: ManageCategoriesModalProps) {
  const [deletingName, setDeletingName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async (name: string) => {
    setError(null);
    setDeletingName(name);
    try {
      await onDeleteCategory(name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus kategori.');
    } finally {
      setDeletingName(null);
    }
  };

  return (
    <AppModal onClose={onClose} ariaLabel={title} className="no-print">
      <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto">
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#0040C0] flex items-center justify-center shrink-0">
              <Tag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 leading-snug break-words">{title}</h3>
              <p className="text-[11px] text-slate-500">
                Hapus kategori tambahan dari daftar dropdown
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 max-h-[60vh] overflow-y-auto">
          {error && (
            <div className="mb-3 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          {customCategories.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Belum ada kategori tambahan yang bisa dihapus.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {customCategories.map((cat) => {
                const count = usageCounts.get(cat.toLowerCase()) || 0;
                const busy = deletingName === cat;
                return (
                  <li
                    key={cat}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 bg-white hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-900 leading-snug break-words">
                        {cat}
                      </div>
                      {count > 0 && (
                        <div className="text-[10.5px] text-slate-500">
                          Digunakan pada {count} transaksi
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={deletingName !== null}
                      onClick={() => void handleDelete(cat)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold cursor-pointer disabled:opacity-50 transition-colors shrink-0"
                      title={`Hapus kategori ${cat}`}
                    >
                      {busy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      <span>Hapus</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="mt-3 text-[11px] text-slate-500 leading-relaxed">
            Menghapus kategori hanya menghilangkan pilihannya dari dropdown. Transaksi lama yang sudah tercatat tetap aman.
          </p>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-[#0040C0] hover:bg-[#002B7F] text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            Selesai
          </button>
        </div>
      </div>
    </AppModal>
  );
}
