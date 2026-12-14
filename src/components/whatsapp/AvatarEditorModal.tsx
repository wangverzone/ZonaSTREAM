import { useRef, useState } from 'react';
import { AtSign, Camera, Check, Copy, Hash, Link2, RotateCcw, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { ChatAvatar } from './ChatAvatar';

const PRESET_AVATARS = [
  {
    label: 'Global Emerald',
    url: 'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#10b981"/><stop offset="100%" stop-color="#0284c7"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><circle cx="64" cy="64" r="34" fill="none" stroke="#fff" stroke-width="5"/><ellipse cx="64" cy="64" rx="16" ry="34" fill="none" stroke="#fff" stroke-width="4.5"/><path d="M30 64h68M36 46h56M36 82h56" stroke="#fff" stroke-width="4.5"/></svg>`,
      ),
  },
  {
    label: 'Cinema Crimson',
    url: 'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e11d48"/><stop offset="100%" stop-color="#f97316"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><polygon points="52,40 94,64 52,88" fill="#fff"/></svg>`,
      ),
  },
  {
    label: 'Neon Indigo',
    url: 'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6366f1"/><stop offset="100%" stop-color="#a855f7"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><path d="M64 30l8 22 24 2-19 15 6 23-19-13-19 13 6-23-19-15 24-2z" fill="#fff"/></svg>`,
      ),
  },
  {
    label: 'Gold Crown',
    url: 'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#dc2626"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><path d="M32 82l8-34 24 18 24-18 8 34z" fill="#fff"/><rect x="32" y="86" width="64" height="8" rx="4" fill="#fff"/></svg>`,
      ),
  },
  {
    label: 'Obsidian Z',
    url: 'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#18181b"/><stop offset="100%" stop-color="#3f3f46"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><text x="64" y="82" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="56" fill="#f97316">Z</text></svg>`,
      ),
  },
  {
    label: 'Ocean Wave',
    url: 'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#06b6d4"/><stop offset="100%" stop-color="#2563eb"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><circle cx="64" cy="50" r="16" fill="#fff"/><path d="M36 92c4-16 14-24 28-24s24 8 28 24" fill="#fff"/></svg>`,
      ),
  },
];

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('READ_FAILED'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('IMAGE_INVALID'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('CANVAS_FAILED'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        try {
          const webp = canvas.toDataURL('image/webp', 0.82);
          if (webp.startsWith('data:image/webp') && webp.length < 180_000) {
            resolve(webp);
            return;
          }
        } catch {
          // fallback ke JPEG
        }
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function AvatarEditorModal({
  open,
  title,
  subtitle,
  currentImage,
  fallbackName,
  isGlobal = false,
  publicId,
  currentUsername,
  onClose,
  onSave,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  currentImage: string;
  fallbackName: string;
  isGlobal?: boolean;
  publicId?: string;
  currentUsername?: string;
  onClose: () => void;
  onSave: (newImage: string, newUsername?: string) => void;
}) {
  const [preview, setPreview] = useState(currentImage);
  const [usernameInput, setUsernameInput] = useState(currentUsername || '');
  const [urlInput, setUrlInput] = useState(
    currentImage.startsWith('http://') || currentImage.startsWith('https://') ? currentImage : '',
  );
  const [processing, setProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleCopyId = async () => {
    if (!publicId) return;
    try {
      await navigator.clipboard.writeText(publicId);
      toast.success(`ID ${publicId} berhasil disalin!`);
    } catch {
      toast.info(`ID Anda: ${publicId}`);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Pilih file gambar (JPG, PNG, atau WebP).');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      toast.error('Ukuran file maksimal 6 MB.');
      return;
    }
    setProcessing(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPreview(dataUrl);
      setUrlInput('');
      toast.success('Foto siap disimpan!');
    } catch {
      toast.error('Gagal memproses gambar. Coba file lain.');
    } finally {
      setProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        toast.error('Gunakan tautan gambar http:// atau https://');
        return;
      }
      setPreview(parsed.toString());
    } catch {
      toast.error('Format tautan gambar tidak valid.');
    }
  };

  const handleConfirm = () => {
    onSave(preview, currentUsername !== undefined ? usernameInput : undefined);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="wa-modal-card w-full max-w-md overflow-hidden rounded-2xl shadow-2xl"
      >
        <div className="wa-modal-header flex items-center justify-between px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold">{title}</h3>
            {subtitle ? <p className="text-xs wa-text-muted mt-0.5">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="wa-action-btn inline-flex h-8 w-8 rounded-full"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5">
          {/* Kartu ID 10 Angka Unik Pengguna */}
          {publicId ? (
            <div className="wa-surface-subtle flex items-center justify-between rounded-xl border wa-border px-3.5 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400">
                  <Hash className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider wa-text-muted">
                    ID Obrolan Pribadi (10 Angka)
                  </p>
                  <p className="font-mono text-sm font-bold tracking-wider">{publicId}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyId}
                className="wa-action-btn inline-flex rounded-lg px-2.5 py-1.5 text-xs font-semibold"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Salin</span>
              </button>
            </div>
          ) : null}

          {/* Pratinjau Avatar Besar */}
          <div className="flex flex-col items-center gap-3">
            <div className="relative">
              <ChatAvatar
                src={preview}
                name={fallbackName}
                isGlobal={isGlobal}
                sizeClass="h-24 w-24"
                textClass="text-2xl"
                className="ring-2 ring-indigo-500/60 shadow-lg"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-white shadow-md transition hover:scale-105 hover:bg-indigo-500 cursor-pointer"
                title="Unggah foto dari perangkat"
              >
                <Camera className="h-4 w-4" />
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={processing}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{processing ? 'Memproses...' : 'Unggah Foto'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPreview('');
                  setUrlInput('');
                }}
                className="wa-secondary-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Edit @username untuk pencarian chat pribadi */}
          {currentUsername !== undefined ? (
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold wa-text-muted">
                Username Pribadi (agar mudah dicari teman)
              </label>
              <div className="relative">
                <AtSign className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-indigo-400" />
                <input
                  type="text"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value.replace(/[^a-zA-Z0-9._]/g, '').slice(0, 24))}
                  placeholder="nama_pengguna"
                  className="wa-input w-full rounded-xl py-2 pl-8 pr-3 text-xs font-medium outline-none"
                />
              </div>
            </div>
          ) : null}

          {/* Input Tautan Foto */}
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold wa-text-muted">
              Atau tempel tautan foto (URL)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 wa-text-muted" />
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://contoh.com/avatar.jpg"
                  className="wa-input w-full rounded-xl py-2 pl-8 pr-3 text-xs outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleApplyUrl}
                className="wa-secondary-btn rounded-xl px-3 text-xs font-semibold cursor-pointer"
              >
                Pakai
              </button>
            </div>
          </div>

          {/* Pilihan Preset Cepat */}
          <div>
            <p className="mb-2 text-[11px] font-semibold wa-text-muted">Pilih avatar cepat</p>
            <div className="grid grid-cols-6 gap-2">
              {PRESET_AVATARS.map((preset) => {
                const selected = preview === preset.url;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    title={preset.label}
                    onClick={() => {
                      setPreview(preset.url);
                      setUrlInput('');
                    }}
                    className={`relative flex aspect-square items-center justify-center rounded-full p-0.5 transition hover:scale-105 cursor-pointer ${
                      selected ? 'ring-2 ring-indigo-500' : 'ring-1 ring-transparent'
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={preset.label}
                      className="h-full w-full rounded-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="wa-modal-footer flex items-center justify-end gap-2 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="wa-secondary-btn rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-bold text-white shadow-md transition hover:brightness-110 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Simpan Perubahan</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default AvatarEditorModal;
