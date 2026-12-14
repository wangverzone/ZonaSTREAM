import { useEffect, useRef, useState } from 'react';
import { Bookmark, Check, ChevronDown, Trash2 } from 'lucide-react';
import { cn } from '@/src/components/ui/nextui';
import {
  LIST_STATUSES,
  getListStatusMeta,
  useWatchlistStore,
  type ListStatus,
} from '@/src/store/watchlistStore';
import type { IMedia } from '@/src/types/media';

interface ListStatusPickerProps {
  media: IMedia;
  type: 'movie' | 'tv' | 'anime' | 'donghua';
  size?: 'sm' | 'md';
}

export function ListStatusPicker({ media, type, size = 'md' }: ListStatusPickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const items = useWatchlistStore((s) => s.items);
  const setItemStatus = useWatchlistStore((s) => s.setItemStatus);
  const removeWatchlist = useWatchlistStore((s) => s.removeWatchlist);

  const key = `${type}-${media.id}`;
  const existing = items.find((i) => `${i.mediaType || 'movie'}-${i.id}` === key);
  const currentStatus: ListStatus | null = existing ? existing.listStatus : null;
  const meta = currentStatus ? getListStatusMeta(currentStatus) : null;

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleSelect = (status: ListStatus) => {
    setItemStatus({ ...media, mediaType: type }, status);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={cn(
          'inline-flex cursor-pointer items-center gap-2 rounded-xl border font-semibold whitespace-nowrap transition-all',
          size === 'sm' ? 'h-9 px-3 text-xs' : 'h-12 px-4 text-sm',
          currentStatus && meta
            ? `${meta.accentClass} hover:brightness-110`
            : 'border-white/15 bg-white/[0.06] text-white backdrop-blur-md hover:border-white/30 hover:bg-white/[0.12]',
        )}
      >
        {currentStatus ? (
          <Check className="h-4 w-4 shrink-0" />
        ) : (
          <Bookmark className="h-4 w-4 shrink-0" />
        )}
        <span>{meta ? meta.label : 'Tambah ke Daftar Saya'}</span>
        <ChevronDown
          className={cn('h-3.5 w-3.5 shrink-0 transition-transform duration-200', open && 'rotate-180')}
        />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-xl border border-white/15 bg-[#0e0e14]/95 p-1.5 text-left shadow-2xl shadow-black/80 backdrop-blur-xl sm:left-0 sm:right-auto"
        >
          <div className="px-2.5 py-1.5 text-[11px] font-semibold text-zinc-400">
            Status Daftar Saya
          </div>
          {LIST_STATUSES.map((opt) => {
            const active = currentStatus === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="menuitem"
                onClick={() => handleSelect(opt.value)}
                className={cn(
                  'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors',
                  active
                    ? 'bg-white/10 text-white'
                    : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white',
                )}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: opt.dotColor }}
                    aria-hidden="true"
                  />
                  <span>{opt.label}</span>
                </span>
                {active ? <Check className="h-3.5 w-3.5 text-rose-400" /> : null}
              </button>
            );
          })}

          {currentStatus ? (
            <div className="mt-1 border-t border-white/10 pt-1">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  removeWatchlist(media.id, type);
                  setOpen(false);
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-400 transition-colors hover:bg-rose-500/15"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus dari Daftar Saya</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
