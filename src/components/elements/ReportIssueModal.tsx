import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Flag, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/src/store/layoutStore';
import { collectDeviceTelemetry, getCookieConsent } from '@/src/utils/consentAndDevice';
import {
  getOrCreateCsSessionId,
  loadCachedCsMessages,
  notifyCsMessagesUpdated,
  saveCachedCsMessages,
  type CsChatMessage,
} from '@/src/utils/csSession';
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
  const user = useAuthStore((s) => s.user);
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) {
      setSubmitted(false);
      setSubmitting(false);
    }
  }, [open]);

  if (!open) return null;

  const cooldownKey = `zonastream_report_cd_${mediaKey}`;

  const toggleIssue = (id: string) => {
    setSelectedIssues((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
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
    } catch {
      // abaikan kendala pembacaan penyimpanan lokal
    }

    const issueLabels = selectedIssues
      .map((id) => ISSUE_OPTIONS.find((opt) => opt.id === id)?.label || id)
      .join(', ');
    const safeNote = sanitizePlainText(note, 300);
    const reportMessage = sanitizePlainText(
      `[Laporan Tayangan] ${title}${episodeLabel ? ` (${episodeLabel})` : ''} • Server: ${serverLabel} • Kendala: ${issueLabels}${safeNote ? ` • Catatan: ${safeNote}` : ''}`,
      950,
    );

    const sessionId = getOrCreateCsSessionId();
    const rawLabel = user
      ? user.name && user.email
        ? `${user.name} (${user.email})`
        : user.email || user.name
      : 'Tamu ZonaSTREAM';
    const safeUserLabel = sanitizePlainText(rawLabel, 120) || 'Tamu ZonaSTREAM';

    setSubmitting(true);
    try {
      const consentChoice = getCookieConsent();
      const deviceInfo = consentChoice === 'all' ? collectDeviceTelemetry() : null;

      const res = await fetch('/api/cs/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          category: 'Video Rusak / Error',
          message: reportMessage,
          userLabel: safeUserLabel,
          pageUrl: window.location.href,
          consent: consentChoice || 'essential',
          deviceInfo,
        }),
      });

      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;

      if (!res.ok || !data?.ok) {
        toast.error(data?.error || 'Gagal mengirim laporan ke Admin. Silakan coba lagi.');
        setSubmitting(false);
        return;
      }

      if (Array.isArray(data.messages)) {
        saveCachedCsMessages(data.messages as CsChatMessage[]);
      } else {
        const prev = loadCachedCsMessages();
        saveCachedCsMessages([
          ...prev,
          {
            id: `rep-${Date.now()}`,
            sender: 'user',
            senderName: safeUserLabel,
            category: 'Video Rusak / Error',
            text: reportMessage,
            createdAt: new Date().toISOString(),
          },
        ]);
      }
      notifyCsMessagesUpdated();

      try {
        const reportsRaw = window.localStorage.getItem('zonastream_reports_log_v1');
        const prevReports = reportsRaw ? JSON.parse(reportsRaw) : [];
        const nextReports = [
          {
            id: `${mediaKey}-${Date.now()}`,
            title,
            episodeLabel: episodeLabel || null,
            serverLabel,
            issues: selectedIssues,
            note: safeNote,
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
      toast.success('Laporan berhasil dikirim ke Bot Admin ZonaSTREAM!');
    } catch {
      toast.error('Koneksi ke server laporan terputus. Silakan coba lagi sebentar.');
    } finally {
      setSubmitting(false);
    }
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
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-white">Laporan Terkirim ke Admin</h3>
            <p className="max-w-sm text-xs leading-relaxed text-zinc-400">
              Laporan Anda sudah masuk ke Bot Admin ZonaSTREAM. Pantau balasan Admin secara langsung
              melalui ikon Live Chat di pojok kanan bawah.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 cursor-pointer rounded-xl bg-gradient-to-r from-[#E11D48] to-[#F97316] px-5 py-2 text-xs font-semibold text-white shadow-lg shadow-rose-600/25 transition hover:brightness-110"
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
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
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
                Gunakan ArtPlayer HD atau Server 1–4 jika mendesak.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-pointer rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/5 hover:text-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#F97316] px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-rose-600/25 transition hover:brightness-110 disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  <span>{submitting ? 'Mengirim...' : 'Kirim Laporan'}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
