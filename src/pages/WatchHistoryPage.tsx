import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  CheckSquare,
  Clock,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Search,
  Square,
  Trash2,
} from 'lucide-react';
import { cn } from '@/src/components/ui/nextui';
import { HistoryItem } from '@/src/components/media/CardItem';
import { useWatchHistory } from '@/src/store/history/useWatchHistory';
import type { IHistoryItem } from '@/src/types/media';

const FILTER_TABS: { id: 'all' | 'movie' | 'tv' | 'anime' | 'donghua'; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'movie', label: 'Film' },
  { id: 'tv', label: 'Serial TV' },
  { id: 'anime', label: 'Anime' },
  { id: 'donghua', label: 'Donghua' },
];

function getDateGroupLabel(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Sebelumnya';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfItem = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfItem) / 86_400_000);

  if (diffDays <= 0) return 'Hari Ini';
  if (diffDays === 1) return 'Kemarin';

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export const WatchHistoryPage = () => {
  const { t } = useTranslation();
  const items = useWatchHistory((s) => s.items);
  const historyPaused = useWatchHistory((s) => s.historyPaused);
  const setHistoryPaused = useWatchHistory((s) => s.setHistoryPaused);
  const removeHistory = useWatchHistory((s) => s.removeHistory);
  const removeMany = useWatchHistory((s) => s.removeMany);
  const clearHistory = useWatchHistory((s) => s.clearHistory);
  const restoreItems = useWatchHistory((s) => s.restoreItems);

  const [filterType, setFilterType] = useState<'all' | 'movie' | 'tv' | 'anime' | 'donghua'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'az'>('recent');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [confirmRemoveSelected, setConfirmRemoveSelected] = useState(false);
  const [undoState, setUndoState] = useState<{ label: string; snapshot: IHistoryItem[] } | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  const triggerUndoBar = (label: string, snapshot: IHistoryItem[]) => {
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setUndoState({ label, snapshot });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoState(null);
    }, 8000);
  };

  const handleUndo = () => {
    if (!undoState) return;
    restoreItems(undoState.snapshot);
    setUndoState(null);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    toast.success('Riwayat tontonan berhasil dipulihkan.');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (filterType !== 'all' && item.media_type !== filterType) return false;
      if (q && !item.title.toLowerCase().includes(q)) return false;
      return true;
    });
    if (sortBy === 'az') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title, 'id'));
    }
    return [...list].sort(
      (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
    );
  }, [items, filterType, search, sortBy]);

  const groupedByDate = useMemo(() => {
    if (sortBy === 'az') {
      return [{ label: 'Urutan A–Z', entries: filtered }];
    }
    const groups: { label: string; entries: IHistoryItem[] }[] = [];
    const indexMap = new Map<string, number>();
    for (const item of filtered) {
      const label = getDateGroupLabel(item.updated_at);
      const existingIdx = indexMap.get(label);
      if (existingIdx !== undefined) {
        groups[existingIdx].entries.push(item);
      } else {
        indexMap.set(label, groups.length);
        groups.push({ label, entries: [item] });
      }
    }
    return groups;
  }, [filtered, sortBy]);

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((item) => selectedIds.includes(item.id));

  const toggleSelect = (id: string) => {
    setConfirmRemoveSelected(false);
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAllVisible = () => {
    setConfirmRemoveSelected(false);
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((x) => x.id));
    }
  };

  const handleRemoveSingle = (id: string) => {
    const snapshot = [...items];
    removeHistory(id);
    setSelectedIds((prev) => prev.filter((x) => x !== id));
    triggerUndoBar('1 tayangan dihapus dari riwayat.', snapshot);
  };

  const handleRemoveSelected = () => {
    if (selectedIds.length === 0) return;
    if (!confirmRemoveSelected) {
      setConfirmRemoveSelected(true);
      return;
    }
    const snapshot = [...items];
    const count = selectedIds.length;
    removeMany(selectedIds);
    setSelectedIds([]);
    setConfirmRemoveSelected(false);
    triggerUndoBar(`${count} tayangan dihapus dari riwayat.`, snapshot);
  };

  const handleClearAll = () => {
    if (items.length === 0) return;
    if (!confirmClearAll) {
      setConfirmClearAll(true);
      return;
    }
    const snapshot = [...items];
    clearHistory();
    setSelectedIds([]);
    setConfirmClearAll(false);
    triggerUndoBar('Semua riwayat tontonan dihapus.', snapshot);
  };

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 px-4 py-8 sm:px-6 xl:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
            {t('watch-history') || 'Riwayat Tontonan'}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Klik tayangan mana saja untuk langsung melanjutkan dari posisi terakhir Anda menonton.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Sakelar Jeda Riwayat */}
          <button
            type="button"
            onClick={() => {
              const next = !historyPaused;
              setHistoryPaused(next);
              toast.info(
                next
                  ? 'Pencatatan riwayat tontonan dijeda sementara.'
                  : 'Pencatatan riwayat tontonan kembali aktif.',
              );
            }}
            aria-pressed={historyPaused}
            className={cn(
              'inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition',
              historyPaused
                ? 'border-amber-400/50 bg-amber-400/15 text-amber-200'
                : 'border-white/15 bg-white/[0.05] text-zinc-200 hover:bg-white/10',
            )}
          >
            {historyPaused ? (
              <PlayCircle className="h-4 w-4" />
            ) : (
              <PauseCircle className="h-4 w-4" />
            )}
            <span>{historyPaused ? 'Lanjutkan Riwayat' : 'Jeda Riwayat'}</span>
          </button>

          {items.length > 0 ? (
            <button
              type="button"
              onClick={handleClearAll}
              onBlur={() => setConfirmClearAll(false)}
              className={cn(
                'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition',
                confirmClearAll
                  ? 'border-rose-500 bg-rose-600 text-white'
                  : 'border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20',
              )}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{confirmClearAll ? 'Konfirmasi Hapus Semua' : 'Hapus Semua'}</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Peringatan Saat Riwayat Dijeda */}
      {historyPaused ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-xs text-amber-200">
          <span>
            Riwayat tontonan sedang dijeda. Tayangan baru yang Anda putar tidak akan dicatat sampai
            Anda mengaktifkannya kembali.
          </span>
          <button
            type="button"
            onClick={() => setHistoryPaused(false)}
            className="cursor-pointer rounded-lg bg-amber-400/20 px-3 py-1 font-semibold text-amber-100 hover:bg-amber-400/30"
          >
            Aktifkan Kembali
          </button>
        </div>
      ) : null}

      {/* Bar Batalkan (Undo) 8 Detik */}
      {undoState ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-100">
          <span>{undoState.label}</span>
          <button
            type="button"
            onClick={handleUndo}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 font-semibold text-black transition hover:brightness-110"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Batalkan</span>
          </button>
        </div>
      ) : null}

      {/* Filter Kategori, Urutkan, Pilih Semua & Pencarian */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0d0d13] p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id)}
              className={cn(
                'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition',
                filterType === tab.id
                  ? 'bg-gradient-to-r from-[#E11D48] to-[#F97316] text-white'
                  : 'text-zinc-400 hover:bg-white/[0.06] hover:text-white',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {filtered.length > 0 ? (
            <>
              <button
                type="button"
                onClick={toggleSelectAllVisible}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
              >
                {allVisibleSelected ? (
                  <CheckSquare className="h-3.5 w-3.5 text-rose-400" />
                ) : (
                  <Square className="h-3.5 w-3.5 text-zinc-400" />
                )}
                <span>{allVisibleSelected ? 'Batal Pilih' : 'Pilih Semua'}</span>
              </button>

              {selectedIds.length > 0 ? (
                <button
                  type="button"
                  onClick={handleRemoveSelected}
                  onBlur={() => setConfirmRemoveSelected(false)}
                  className={cn(
                    'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition',
                    confirmRemoveSelected
                      ? 'border-rose-500 bg-rose-600 text-white'
                      : 'border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25',
                  )}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                    {confirmRemoveSelected
                      ? `Konfirmasi Hapus (${selectedIds.length})`
                      : `Hapus Terpilih (${selectedIds.length})`}
                  </span>
                </button>
              ) : null}
            </>
          ) : null}

          <select
            aria-label="Urutkan riwayat"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'recent' | 'az')}
            className="h-9 cursor-pointer rounded-xl border border-white/10 bg-[#14141c] px-3 text-xs font-medium text-zinc-200 outline-none focus:border-rose-500/60"
          >
            <option value="recent" className="bg-[#14141c]">
              Terakhir Ditonton
            </option>
            <option value="az" className="bg-[#14141c]">
              Judul A–Z
            </option>
          </select>

          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari di riwayat..."
              className="h-9 w-full rounded-xl border border-white/10 bg-[#14141c] pl-9 pr-3 text-xs text-white placeholder-zinc-500 outline-none transition focus:border-rose-500/60"
            />
          </div>
        </div>
      </div>

      {/* Daftar Riwayat Dikelompokkan Berdasarkan Tanggal */}
      {filtered.length === 0 ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-white/[0.08] bg-[#0d0d13] p-8 text-center">
          <Clock className="h-9 w-9 text-zinc-500" />
          <p className="text-lg font-bold text-white">Belum ada riwayat tontonan</p>
          <p className="max-w-md text-sm text-zinc-400">
            Mulai putar Film, Serial TV, Anime, atau Donghua untuk mencatat progres tontonan Anda
            secara otomatis.
          </p>
          <Link
            to="/"
            className="mt-2 inline-flex items-center rounded-xl bg-gradient-to-r from-[#E11D48] to-[#F97316] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rose-600/25 transition hover:brightness-110"
          >
            Jelajahi ZonaSTREAM
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByDate.map((group) => (
            <section key={group.label} className="space-y-4">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-bold tracking-wide text-zinc-200">{group.label}</h2>
                <span className="text-xs tabular-nums text-zinc-500">
                  {group.entries.length} tayangan
                </span>
                <div className="h-px flex-1 bg-white/[0.07]" />
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {group.entries.map((item) => {
                  const checked = selectedIds.includes(item.id);
                  return (
                    <div key={item.id} className="relative">
                      <button
                        type="button"
                        onClick={() => toggleSelect(item.id)}
                        aria-label={`Pilih ${item.title}`}
                        className={cn(
                          'absolute left-3 top-3 z-20 flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border backdrop-blur-md transition',
                          checked
                            ? 'border-rose-500 bg-rose-500 text-white'
                            : 'border-white/25 bg-black/65 text-zinc-200 hover:border-white/60',
                        )}
                      >
                        {checked ? (
                          <CheckSquare className="h-4 w-4" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                      <HistoryItem item={item} onRemove={handleRemoveSingle} />
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};

export default WatchHistoryPage;
