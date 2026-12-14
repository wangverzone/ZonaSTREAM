import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Flag, X } from 'lucide-react';
import { toast } from 'sonner';
import { sanitizePlainText } from '@/src/utils/sanitize';

interface ReportIssueModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  mediaKey: string;
  serverLabel: string;
  episodeLabel?: string;
}

const ISSUE_OPTIONS = [
  { id: 'playback', label: 'Video tidak bisa diputar atau layar hitam' },
  { id: 'buffering', label: 'Video sering berhenti / lambat dimuat' },
  { id: 'subtitle', label: 'Subtitle tidak muncul atau tidak sinkron' },
  { id: 'mismatch', label: 'Judul atau episode tidak sesuai tayangan' },
  { id: 'audio', label: 'Suara hilang atau audio bermasalah' },
];

const COOLDOWN_MS = 60_000;

export function ReportIssueModal({
  open,
  onClose,
  title,
  mediaKey,
  serverLabel,
  episodeLabel,
}: ReportIssueModalProps) {
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) {
      setSubmitted(false);
    }
  }, [open]);

  if (!open) return null;

  const cooldownKey = `zonastream_report_cd_${mediaKey}`;

  const toggleIssue = (id: string) => {
    setSelectedIssues((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIssues.length === 0) {
      toast.error('Pilih minimal satu kendala terlebih dahulu.');
      return;
    }

    try {
      const lastSent = Number(window.localStorage.getItem(cooldownKey) || '0');
      const remaining = COOLDOWN_MS - (Date.now() - lastSent);
      if (remaining > 0) {
        const secs = Math.ceil(remaining / 1000);
        toast.info(`Laporan untuk tayangan ini baru saja dikirim. Coba lagi dalam ${secs} detik.`);
        return;
      }

      const reportsRaw = window.localStorage.getItem('zonastream_reports_log_v1');
      const prevReports = reportsRaw ? JSON.parse(reportsRaw) : [];
      const nextReports = [
        {
          id: `${mediaKey}-${Date.now()}`,
          title,
          episodeLabel: episodeLabel || null,
          serverLabel,
          issues: selectedIssues,
          note: sanitizePlainText(note, 300),
          createdAt: new Date().toISOString(),
        },
        ...(Array.isArray(prevReports) ? prevReports : []),
      ].slice(0, 30);

      window.localStorage.setItem('zonastream_reports_log_v1', JSON.stringify(nextReports));
      window.localStorage.setItem(cooldownKey, String(Date.now()));
    } catch {
      // abaikan kendala penyimpanan lokal
    }

    setSubmitted(true);
    setSelectedIssues([]);
    setNote('');
    toast.success('Laporan Anda diterima. Terima kasih sudah membantu kami!');
  };

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Laporkan Kendala Pemutaran"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0d0d11]/95 p-6 text-white shadow-2xl shadow-black/70"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <Flag className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white">Laporkan Kendala Tayangan</h2>
              <p className="truncate text-xs text-zinc-400">
                {title}
                {episodeLabel ? ` · ${episodeLabel}` : ''} · {serverLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal laporan"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-white">Laporan Berhasil Dikirim</h3>
            <p className="max-w-sm text-xs leading-relaxed text-zinc-400">
              Tim pemeliharaan kami akan segera memeriksa jalur pemutaran ini. Sementara itu, Anda
              dapat mencoba beralih ke pilihan server lain di atas pemutar.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#F97316] px-5 py-2 text-xs font-semibold text-white shadow-lg shadow-rose-600/25 transition hover:brightness-110"
            >
              Selesai
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-zinc-300">Kendala apa yang Anda alami?</p>
              <div className="space-y-2">
                {ISSUE_OPTIONS.map((opt) => {
                  const checked = selectedIssues.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleIssue(opt.id)}
                      className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                        checked
                          ? 'border-rose-500/50 bg-rose-500/10 text-white'
                          : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/20 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] ${
                          checked
                            ? 'border-rose-500 bg-rose-500 text-white'
                            : 'border-zinc-600 bg-zinc-900'
                        }`}
                      >
                        {checked ? '✓' : ''}
                      </span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="report-note" className="text-xs font-semibold text-zinc-300">
                Catatan tambahan (opsional)
              </label>
              <textarea
                id="report-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={300}
                rows={3}
                placeholder="Contoh: suara terputus mulai menit ke-12..."
                className="w-full rounded-xl border border-white/10 bg-zinc-950/80 px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 outline-none transition focus:border-rose-500/60"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                Coba ganti Server 1–3 untuk solusi cepat.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/5 hover:text-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-[#E11D48] to-[#F97316] px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-rose-600/25 transition hover:brightness-110"
                >
                  Kirim Laporan
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
