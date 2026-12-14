import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';
import { SHORTCUT_EVENTS } from '@/src/hooks/useGlobalShortcuts';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Navigasi Cepat',
    items: [
      { keys: ['/'], desc: 'Fokus langsung ke kotak pencarian' },
      { keys: ['Shift', 'R'], desc: 'Buka tayangan acak pilihan' },
      { keys: ['Shift', '?'], desc: 'Tampilkan atau tutup daftar pintasan ini' },
      { keys: ['Esc'], desc: 'Tutup jendela pop-up atau kembalikan lampu' },
    ],
  },
  {
    title: 'Pemutar Video',
    items: [
      { keys: ['T'], desc: 'Aktifkan atau nonaktifkan Mode Teater layar lebar' },
      { keys: ['L'], desc: 'Redupkan pencahayaan sekitar pemutar video' },
      { keys: ['Shift', 'N'], desc: 'Lanjut ke episode berikutnya' },
      { keys: ['Shift', 'P'], desc: 'Kembali ke episode sebelumnya' },
    ],
  },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleClose = () => onClose();
    window.addEventListener(SHORTCUT_EVENTS.CLOSE_OVERLAYS, handleClose);
    return () => window.removeEventListener(SHORTCUT_EVENTS.CLOSE_OVERLAYS, handleClose);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Pintasan Keyboard ZonaSTREAM"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#0d0d11]/95 p-6 text-white shadow-2xl shadow-black/70"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#E11D48] to-[#F97316] text-white shadow-lg shadow-rose-600/25">
              <Keyboard className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-white">Pintasan Keyboard</h2>
              <p className="text-xs text-zinc-400">Kendalikan pencarian dan pemutar video lebih cepat</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pintasan keyboard"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="space-y-3">
              <h3 className="text-xs font-semibold tracking-wide text-zinc-400">{group.title}</h3>
              <ul className="space-y-2.5">
                {group.items.map((item) => (
                  <li
                    key={item.desc}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2.5"
                  >
                    <span className="text-xs leading-relaxed text-zinc-200">{item.desc}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      {item.keys.map((k, idx) => (
                        <span key={`${k}-${idx}`} className="flex items-center gap-1">
                          {idx > 0 ? <span className="text-[10px] text-zinc-500">+</span> : null}
                          <kbd className="inline-flex min-w-[24px] items-center justify-center rounded-md border border-white/15 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-100">
                            {k}
                          </kbd>
                        </span>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-zinc-400">
          <span>Pintasan tidak aktif saat Anda sedang mengetik di kolom teks.</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 px-3.5 py-1.5 font-semibold text-white transition hover:bg-white/15"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
