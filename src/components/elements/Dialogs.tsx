import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Chip, Input } from '@/src/components/ui/nextui';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/elements/Dialog';
import { AspectRatio } from '@/src/components/elements/Primitives';
import { DEMO_SUBTITLES } from '@/src/data/catalog';
import { STREAM_SERVERS, type StreamServerId } from '@/src/services/tmdb';
import { sanitizePlainText } from '@/src/utils/sanitize';
import PlayIcon from '@/src/assets/icons/PlayIcon';

/* ─── WatchTrailerDialog ───────────────────────────────────────────────────── */
export const WatchTrailerDialog = ({
  visible,
  closeHandler,
  trailerKey,
  title,
}: {
  visible: boolean;
  closeHandler: () => void;
  trailerKey?: string;
  title?: string;
}) => {
  return (
    <Dialog open={visible} onOpenChange={(open) => !open && closeHandler()}>
      <DialogContent className="max-w-4xl border border-white/10 bg-[#111116]/95 p-4 backdrop-blur-2xl">
        <DialogHeader>
          <DialogTitle>{title ? `${title} — Trailer Resmi` : 'Tonton Trailer'}</DialogTitle>
        </DialogHeader>
        <AspectRatio ratio={16 / 9} className="w-full overflow-hidden rounded-medium bg-black">
          {trailerKey ? (
            <iframe
              title={title || 'Trailer'}
              src={`https://www.youtube.com/embed/${encodeURIComponent(trailerKey)}?autoplay=1&rel=0`}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-foreground/60">
              Trailer belum tersedia untuk tayangan ini.
            </div>
          )}
        </AspectRatio>
      </DialogContent>
    </Dialog>
  );
};

/* ─── SelectProviderDialog (3 Server Multi-Embed TMDB) ─────────────────────── */
export const SelectProviderDialog = ({
  visible,
  closeHandler,
  type,
  id,
  title,
  season = 1,
  episode = 1,
}: {
  visible: boolean;
  closeHandler: () => void;
  type: 'movie' | 'tv' | 'anime' | 'donghua';
  id: number | string;
  title: string;
  season?: number;
  episode?: number;
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleSelect = (serverId: StreamServerId) => {
    closeHandler();
    if (type === 'movie') {
      navigate(`/movies/${id}/watch?server=${serverId}`);
    } else if (type === 'tv') {
      navigate(`/tv-shows/${id}/season/${season}/episode/${episode}/watch?server=${serverId}`);
    } else if (type === 'donghua') {
      navigate(`/donghua/${id}/season/${season}/episode/${episode}/watch?server=${serverId}`);
    } else {
      navigate(`/anime/${id}/season/${season}/episode/${episode}/watch?server=${serverId}`);
    }
  };

  return (
    <Dialog open={visible} onOpenChange={(open) => !open && closeHandler()}>
      <DialogContent className="max-w-md border border-white/10 bg-[#111116]/95 backdrop-blur-2xl">
        <DialogHeader>
          <DialogTitle>{t('select-provider') || 'Pilih Server Pemutar'}</DialogTitle>
          <DialogDescription>
            Pilih sumber streaming untuk <span className="font-semibold text-foreground">{title}</span>
          </DialogDescription>
        </DialogHeader>
        <div className="mt-2 flex flex-col gap-2.5">
          {STREAM_SERVERS.map((srv) => (
            <button
              key={srv.id}
              type="button"
              onClick={() => handleSelect(srv.id)}
              className="flex w-full cursor-pointer items-center justify-between rounded-large border border-white/10 bg-white/[0.03] px-4 py-3 text-left transition-all hover:border-[#E11D48] hover:bg-white/[0.07]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#E11D48] to-[#F97316] text-white shadow-md">
                  <PlayIcon filled width={16} height={16} />
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">{srv.label}</p>
                  <p className="text-xs text-foreground/60">{srv.description}</p>
                </div>
              </div>
              <Chip
                size="sm"
                color={srv.id === 'server1' ? 'primary' : 'default'}
                variant="flat"
              >
                {srv.providerName}
              </Chip>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};

/* ─── AddSubtitleDialog ────────────────────────────────────────────────────── */
const ALLOWED_SUB_EXTENSIONS = new Set(['vtt', 'srt', 'ass']);
const MAX_SUBTITLE_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export const AddSubtitleDialog = ({
  visible,
  closeHandler,
  onAddSubtitle,
}: {
  visible: boolean;
  closeHandler: () => void;
  onAddSubtitle: (sub: { html: string; url: string; type?: string }) => void;
}) => {
  const [label, setLabel] = useState('Subtitle Kustom');
  const [url, setUrl] = useState('');
  const createdBlobsRef = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      for (const blobUrl of createdBlobsRef.current) {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {
          // abaikan jika sudah dibersihkan
        }
      }
      createdBlobsRef.current = [];
    };
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_SUBTITLE_FILE_BYTES) {
      toast.error('Ukuran berkas subtitle maksimal 5 MB.');
      return;
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_SUB_EXTENSIONS.has(ext)) {
      toast.error('Format subtitle harus .vtt, .srt, atau .ass');
      return;
    }

    const safeLabel = sanitizePlainText(label, 60) || sanitizePlainText(file.name, 60) || 'Subtitle Kustom';
    const blobUrl = URL.createObjectURL(file);
    createdBlobsRef.current.push(blobUrl);
    onAddSubtitle({ html: safeLabel, url: blobUrl, type: ext });
    toast.success(`Subtitle ditambahkan: ${safeLabel}`);
    closeHandler();
  };

  const handleSubmitUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = url.trim();
    if (!cleaned) return;
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        toast.error('URL subtitle harus diawali https:// atau http://');
        return;
      }
    } catch {
      toast.error('Format URL subtitle tidak valid.');
      return;
    }
    const safeLabel = sanitizePlainText(label, 60) || 'Subtitle Eksternal';
    onAddSubtitle({ html: safeLabel, url: cleaned });
    toast.success('Trek subtitle berhasil dimuat.');
    setUrl('');
    closeHandler();
  };

  return (
    <Dialog open={visible} onOpenChange={(open) => !open && closeHandler()}>
      <DialogContent className="max-w-md border border-white/10 bg-[#111116]/95 backdrop-blur-2xl">
        <DialogHeader>
          <DialogTitle>Tambah Subtitle Kustom</DialogTitle>
          <DialogDescription>
            Unggah berkas .vtt / .srt dari perangkat atau tempel tautan subtitle.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmitUrl} className="mt-2 flex flex-col gap-4">
          <Input
            label="Nama Label Subtitle"
            value={label}
            onValueChange={setLabel}
            variant="bordered"
          />
          <Input
            label="URL Subtitle (.vtt / .srt)"
            placeholder="https://contoh.com/subtitle-id.vtt"
            value={url}
            onValueChange={setUrl}
            variant="bordered"
          />
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-foreground/80">
              Atau unggah dari perangkat Anda
            </span>
            <input
              type="file"
              accept=".vtt,.srt,.ass"
              onChange={handleFileChange}
              className="block w-full cursor-pointer rounded-medium border border-divider bg-default-100 px-3 py-2 text-xs text-foreground file:mr-3 file:rounded-small file:border-0 file:bg-primary file:px-3 file:py-1 file:text-xs file:font-semibold file:text-primary-foreground"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="flat" onPress={closeHandler}>
              Batal
            </Button>
            <Button color="primary" type="submit" isDisabled={!url.trim()}>
              Tambahkan Subtitle
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

/* ─── SearchSubtitleDialog ─────────────────────────────────────────────────── */
export const SearchSubtitleDialog = ({
  visible,
  closeHandler,
  onSelectSubtitle,
}: {
  visible: boolean;
  closeHandler: () => void;
  onSelectSubtitle: (sub: { html: string; url: string }) => void;
}) => {
  const [query, setQuery] = useState('');
  const filtered = DEMO_SUBTITLES.filter((s) =>
    s.lang.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <Dialog open={visible} onOpenChange={(open) => !open && closeHandler()}>
      <DialogContent className="max-w-md border border-white/10 bg-[#111116]/95 backdrop-blur-2xl">
        <DialogHeader>
          <DialogTitle>Cari Subtitle</DialogTitle>
          <DialogDescription>
            Pilih bahasa subtitle yang tersedia untuk langsung dimuat ke pemutar.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-2 flex flex-col gap-3">
          <Input
            placeholder="Cari bahasa (Indonesia, English, Français)..."
            value={query}
            onValueChange={setQuery}
            variant="bordered"
            isClearable
          />
          <div className="flex flex-col gap-2">
            {filtered.map((sub) => (
              <button
                key={sub.lang}
                type="button"
                onClick={() => {
                  onSelectSubtitle({ html: sub.lang, url: sub.url });
                  toast.success(`Subtitle ${sub.lang} berhasil diaktifkan`);
                  closeHandler();
                }}
                className="flex cursor-pointer items-center justify-between rounded-medium border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm font-medium hover:border-[#E11D48] hover:bg-white/[0.07]"
              >
                <span>{sub.lang}</span>
                <Chip size="sm" color="primary" variant="flat">
                  Aktifkan
                </Chip>
              </button>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
