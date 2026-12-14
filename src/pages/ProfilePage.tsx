import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { signOut as firebaseSignOut, updateProfile } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import {
  AtSign,
  Camera,
  Check,
  Clock,
  Film,
  Globe,
  Link2,
  LogOut,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCircle2,
} from 'lucide-react';
import { Avatar, Button, Card, CardBody, Chip, Divider, Input, cn } from '@/src/components/ui/nextui';
import { HistoryItem } from '@/src/components/media/CardItem';
import { auth, db } from '@/src/lib/firebase';
import { changeLanguage } from '@/src/i18n';
import { useAuthStore } from '@/src/store/layoutStore';
import { useWatchHistory } from '@/src/store/history/useWatchHistory';
import {
  PROFILE_PRESET_AVATARS,
  SUPPORTED_LANGUAGES,
  compressAvatarFile,
  isSupportedLanguage,
  normalizeUsernameInput,
  readStoredProfileUsername,
  validateAvatarUrl,
  writeStoredProfileAvatar,
  writeStoredProfileUsername,
  type SupportedLanguageCode,
} from '@/src/utils/profilePreferences';

export const ProfilePage = () => {
  const { i18n } = useTranslation();
  const { user, setUser, openAuthModal, signOut } = useAuthStore();
  const { items, removeHistory } = useWatchHistory();

  const [displayName, setDisplayName] = useState(user?.name || '');
  const [username, setUsername] = useState('');
  const [avatarPreview, setAvatarPreview] = useState<string>(user?.photoURL || '');
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorSectionRef = useRef<HTMLDivElement>(null);

  const activeLanguage: SupportedLanguageCode = isSupportedLanguage(i18n.language)
    ? i18n.language
    : 'id';

  // Sinkronkan state form ketika user berhasil dimuat atau diperbarui
  useEffect(() => {
    if (!user) {
      setDisplayName('');
      setUsername('');
      setAvatarPreview('');
      setAvatarUrlInput('');
      return;
    }

    setDisplayName(user.name || '');
    const nextAvatar = user.photoURL || '';
    setAvatarPreview(nextAvatar);
    setAvatarUrlInput(
      nextAvatar.startsWith('http://') || nextAvatar.startsWith('https://') ? nextAvatar : '',
    );

    const storedUsername = readStoredProfileUsername(user.id);
    if (storedUsername) {
      setUsername(storedUsername);
    } else {
      setUsername(normalizeUsernameInput(user.name || user.email.split('@')[0] || 'user', user.id));
    }

    let cancelled = false;
    void getDoc(doc(db, 'chat_users', user.id))
      .then((snap) => {
        if (cancelled || !snap.exists()) return;
        const data = snap.data() as { username?: string };
        if (typeof data.username === 'string' && data.username.trim()) {
          const clean = normalizeUsernameInput(data.username, user.id);
          setUsername(clean);
          writeStoredProfileUsername(user.id, clean);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.name, user?.photoURL, user?.email]);

  const totalMinutes = Math.round(
    items.reduce((acc, item) => acc + (item.watched || 0), 0) / 60,
  );

  const handleSelectPhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessingPhoto(true);
    try {
      const compressed = await compressAvatarFile(file);
      setAvatarPreview(compressed);
      setAvatarUrlInput('');
      toast.success('Foto profil siap disimpan. Klik "Simpan Perubahan" untuk menerapkan.');
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'INVALID_MIME') {
        toast.error('Pilih file gambar yang valid (JPG, PNG, atau WebP).');
      } else if (code === 'FILE_TOO_LARGE') {
        toast.error('Ukuran file foto maksimal 6 MB.');
      } else {
        toast.error('Gagal memproses foto profil. Coba pilih file lain.');
      }
    } finally {
      setProcessingPhoto(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleApplyAvatarUrl = () => {
    const trimmed = avatarUrlInput.trim();
    if (!trimmed) {
      toast.error('Masukkan tautan gambar terlebih dahulu.');
      return;
    }
    const validated = validateAvatarUrl(trimmed);
    if (!validated) {
      toast.error('Tautan foto harus berupa URL http:// atau https:// yang valid.');
      return;
    }
    setAvatarPreview(validated);
    toast.success('Pratinjau foto diperbarui. Klik "Simpan Perubahan" untuk menyimpan.');
  };

  const handleResetAvatar = () => {
    setAvatarPreview('');
    setAvatarUrlInput('');
    toast.info('Foto profil diatur ulang ke inisial nama. Klik "Simpan Perubahan".');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const cleanedName = displayName.trim();
    if (cleanedName.length < 2 || cleanedName.length > 50) {
      toast.error('Nama tampilan harus terdiri dari 2 hingga 50 karakter.');
      return;
    }

    const rawUsername = username.trim().replace(/^@+/, '');
    if (rawUsername && !/^[a-zA-Z0-9._]{3,24}$/.test(rawUsername)) {
      toast.error('Username hanya boleh berisi huruf, angka, titik, atau garis bawah (3–24 karakter).');
      return;
    }
    const finalUsername = normalizeUsernameInput(rawUsername || cleanedName, user.id);

    const validatedAvatar = validateAvatarUrl(avatarPreview);
    if (validatedAvatar === null) {
      toast.error('Format foto profil tidak valid.');
      return;
    }

    setSavingProfile(true);
    try {
      if (auth.currentUser) {
        const authPayload: { displayName: string; photoURL?: string | null } = {
          displayName: cleanedName,
        };
        if (validatedAvatar === '' || validatedAvatar.startsWith('https://')) {
          authPayload.photoURL = validatedAvatar || '';
        }
        await updateProfile(auth.currentUser, authPayload);
      }

      writeStoredProfileAvatar(user.id, validatedAvatar);
      writeStoredProfileUsername(user.id, finalUsername);
      setUsername(finalUsername);

      setUser({
        ...user,
        name: cleanedName,
        photoURL: validatedAvatar || null,
      });

      void setDoc(
        doc(db, 'chat_users', user.id),
        {
          id: user.id,
          name: cleanedName,
          username: finalUsername,
          image: validatedAvatar,
          preferredLanguage: activeLanguage,
          lastSeen: Date.now(),
        },
        { merge: true },
      ).catch(() => {});

      toast.success('Foto profil dan nama pengguna berhasil disimpan.');
    } catch {
      toast.error('Gagal menyimpan perubahan profil. Silakan coba lagi.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSelectLanguage = (langCode: SupportedLanguageCode) => {
    if (langCode === activeLanguage) return;
    changeLanguage(langCode);
    const selectedLang = SUPPORTED_LANGUAGES.find((l) => l.code === langCode);
    toast.success(`Bahasa aplikasi diubah ke ${selectedLang?.nativeName || langCode}.`);

    if (user) {
      void setDoc(
        doc(db, 'chat_users', user.id),
        {
          preferredLanguage: langCode,
          lastSeen: Date.now(),
        },
        { merge: true },
      ).catch(() => {});
    }
  };

  const handleSignOut = async () => {
    try {
      await firebaseSignOut(auth);
    } catch {
      // Tetap lanjut bersihkan state lokal
    }
    signOut();
    toast.info('Anda telah keluar dari akun ZonaSTREAM.');
  };

  const languageSelectorCard = (
    <Card className="border border-white/[0.08] bg-[#111116]">
      <CardBody className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
              <Globe className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white sm:text-lg">Preferensi Bahasa</h2>
              <p className="text-xs text-white/60">
                Pilih bahasa antarmuka ZonaSTREAM yang paling nyaman untuk Anda.
              </p>
            </div>
          </div>
          <Chip size="sm" variant="flat" color="primary" className="font-semibold">
            {SUPPORTED_LANGUAGES.find((l) => l.code === activeLanguage)?.nativeName || 'Bahasa Indonesia'}
          </Chip>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const selected = activeLanguage === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleSelectLanguage(lang.code)}
                aria-pressed={selected}
                className={cn(
                  'group flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-200',
                  selected
                    ? 'border-[#F97316]/80 bg-gradient-to-br from-[#E11D48]/20 via-[#191119] to-[#F97316]/15 shadow-[0_8px_24px_rgba(225,29,72,0.2)]'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.07]',
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tracking-wider',
                      selected
                        ? 'bg-gradient-to-br from-[#E11D48] to-[#F97316] text-white'
                        : 'bg-white/10 text-white/75',
                    )}
                  >
                    {lang.shortTag}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">{lang.nativeName}</p>
                    <p className="truncate text-[11px] text-white/55">{lang.region}</p>
                  </div>
                </div>
                {selected ? (
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E11D48] text-white">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </CardBody>
    </Card>
  );

  if (!user) {
    return (
      <div className="mx-auto flex min-h-[70vh] w-full max-w-3xl flex-col justify-center gap-6 px-4 py-10">
        <Card className="w-full border border-white/10 bg-[#111116]/90 p-2 backdrop-blur-xl">
          <CardBody className="flex flex-col items-center gap-5 p-6 text-center sm:p-8">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#E11D48] to-[#F97316] text-white shadow-[0_12px_32px_rgba(225,29,72,0.4)]">
              <UserCircle2 className="h-9 w-9" />
            </div>
            <div className="flex flex-col gap-1.5">
              <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
                Masuk ke Profil ZonaSTREAM
              </h1>
              <p className="max-w-md text-sm text-white/65">
                Kelola foto profil, nama pengguna, riwayat tontonan Anime, Donghua, Film, dan Serial TV,
                serta sinkronkan daftar tonton favorit Anda di semua perangkat.
              </p>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              <Button
                size="lg"
                onPress={() => openAuthModal('sign-in')}
                className="bg-gradient-to-r from-[#E11D48] to-[#F97316] px-7 font-bold text-white shadow-[0_10px_28px_rgba(225,29,72,0.38)]"
              >
                Masuk Sekarang
              </Button>
              <Button
                size="lg"
                variant="bordered"
                onPress={() => openAuthModal('sign-up')}
                className="border-white/20 bg-white/[0.04] font-semibold text-white"
              >
                Daftar Akun Baru
              </Button>
            </div>
          </CardBody>
        </Card>

        {languageSelectorCard}
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-screen-xl flex-col gap-7 px-3 py-6 sm:px-6 xl:px-8">
      {/* Header Profil */}
      <Card className="overflow-hidden border border-white/10 bg-[#111116]">
        <div className="h-24 w-full bg-gradient-to-r from-[#E11D48]/35 via-[#F97316]/25 to-[#09090B] sm:h-28" />
        <CardBody className="-mt-12 flex flex-col gap-5 px-5 pb-6 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-end">
            <div className="relative shrink-0">
              <Avatar
                src={avatarPreview || user.photoURL || undefined}
                name={user.name}
                className="h-20 w-20 border-4 border-[#111116] bg-gradient-to-br from-[#E11D48] to-[#F97316] text-2xl font-extrabold text-white shadow-xl sm:h-24 sm:w-24"
              />
              <button
                type="button"
                onClick={() =>
                  editorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                aria-label="Ubah foto profil"
                title="Ubah foto profil"
                className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-[#111116] bg-gradient-to-br from-[#E11D48] to-[#F97316] text-white shadow-md transition hover:scale-105"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold text-white sm:text-3xl">{user.name}</h1>
                <Chip
                  size="sm"
                  color="success"
                  variant="flat"
                  startContent={<ShieldCheck className="h-3.5 w-3.5" />}
                >
                  Terverifikasi
                </Chip>
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-white/65">
                {username ? (
                  <span className="font-semibold text-[#FDA4AF]">@{username}</span>
                ) : null}
                {username && user.email ? <span aria-hidden="true">·</span> : null}
                <span className="truncate">{user.email}</span>
              </div>
              <span className="text-xs text-white/45">
                Metode masuk: {user.provider === 'google' ? 'Akun Google' : 'Email & OTP 6 Angka'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              as={Link}
              to="/settings"
              variant="flat"
              size="sm"
              startContent={<Settings className="h-4 w-4" />}
            >
              Pengaturan
            </Button>
            <Button
              color="danger"
              variant="flat"
              size="sm"
              onPress={handleSignOut}
              startContent={<LogOut className="h-4 w-4" />}
            >
              Keluar Akun
            </Button>
          </div>
        </CardBody>
      </Card>

      {/* Statistik Singkat */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="border border-white/[0.08] bg-[#111116]">
          <CardBody className="flex flex-row items-center gap-4 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-large bg-[#E11D48]/15 text-[#FB7185]">
              <Film className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-white/55">Tayangan Ditonton</p>
              <p className="text-2xl font-extrabold text-white">{items.length}</p>
            </div>
          </CardBody>
        </Card>

        <Card className="border border-white/[0.08] bg-[#111116]">
          <CardBody className="flex flex-row items-center gap-4 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-large bg-[#F97316]/15 text-[#FDBA74]">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-white/55">Total Durasi Tontonan</p>
              <p className="text-2xl font-extrabold text-white">{totalMinutes} mnt</p>
            </div>
          </CardBody>
        </Card>

        <Card className="border border-white/[0.08] bg-[#111116]">
          <CardBody className="flex flex-row items-center gap-4 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-large bg-emerald-500/15 text-emerald-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-white/55">Status Keanggotaan</p>
              <p className="text-xl font-extrabold text-white">Sinema HD Aktif</p>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Edit Foto Profil & Nama Pengguna */}
      <div ref={editorSectionRef} id="profil-editor">
        <Card className="border border-white/[0.08] bg-[#111116]">
          <CardBody className="flex flex-col gap-5 p-5 sm:p-6">
            <div>
              <h2 className="text-lg font-bold text-white">Ubah Foto Profil & Nama Pengguna</h2>
              <p className="text-xs text-white/60">
                Sesuaikan foto profil, nama tampilan, dan username unik Anda di seluruh ZonaSTREAM.
              </p>
            </div>
            <Divider />

            <form onSubmit={handleSaveProfile} className="flex flex-col gap-6">
              {/* Editor Foto Profil */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[auto_1fr] lg:items-center">
                <div className="flex flex-col items-center gap-3 sm:flex-row lg:flex-col">
                  <div className="relative">
                    <Avatar
                      src={avatarPreview || undefined}
                      name={displayName || user.name}
                      className="h-24 w-24 border-2 border-white/15 bg-gradient-to-br from-[#E11D48] to-[#F97316] text-2xl font-extrabold text-white shadow-lg"
                    />
                    <button
                      type="button"
                      disabled={processingPhoto}
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Pilih file foto profil"
                      className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#E11D48] to-[#F97316] text-white shadow-md transition hover:scale-105 disabled:opacity-50"
                    >
                      <Camera className="h-4 w-4" />
                    </button>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleSelectPhotoFile}
                    className="hidden"
                  />

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      isDisabled={processingPhoto}
                      onPress={() => fileInputRef.current?.click()}
                      startContent={<Upload className="h-3.5 w-3.5" />}
                      className="bg-white/10 font-semibold text-white hover:bg-white/15"
                    >
                      {processingPhoto ? 'Memproses...' : 'Unggah Foto'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="flat"
                      onPress={handleResetAvatar}
                      startContent={<RotateCcw className="h-3.5 w-3.5" />}
                    >
                      Reset
                    </Button>
                  </div>
                </div>

                <div className="flex flex-col gap-4">
                  {/* Tautan URL Foto */}
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="profile-avatar-url"
                      className="text-xs font-semibold text-white/75"
                    >
                      Atau tempel tautan foto profil (URL)
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <div className="relative flex-1">
                        <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                        <input
                          id="profile-avatar-url"
                          type="url"
                          value={avatarUrlInput}
                          onChange={(e) => setAvatarUrlInput(e.target.value)}
                          placeholder="https://contoh.com/foto-profil.jpg"
                          className="h-10 w-full rounded-xl border border-white/15 bg-white/[0.04] pl-9 pr-3 text-sm text-white placeholder:text-white/35 focus:border-[#E11D48] focus:outline-none"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="flat"
                        onPress={handleApplyAvatarUrl}
                        className="h-10 shrink-0 font-semibold"
                      >
                        Terapkan URL
                      </Button>
                    </div>
                  </div>

                  {/* Preset Avatar Cepat */}
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-semibold text-white/75">
                      Pilih avatar preset cepat
                    </span>
                    <div className="grid grid-cols-6 gap-2.5 sm:max-w-sm">
                      {PROFILE_PRESET_AVATARS.map((preset) => {
                        const selected = avatarPreview === preset.url;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            title={preset.label}
                            aria-label={`Pilih avatar ${preset.label}`}
                            onClick={() => {
                              setAvatarPreview(preset.url);
                              setAvatarUrlInput('');
                            }}
                            className={cn(
                              'relative aspect-square cursor-pointer overflow-hidden rounded-full p-0.5 transition hover:scale-105',
                              selected
                                ? 'ring-2 ring-[#F97316] ring-offset-2 ring-offset-[#111116]'
                                : 'ring-1 ring-white/15 hover:ring-white/40',
                            )}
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
              </div>

              <Divider />

              {/* Editor Nama Tampilan & Username */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Nama Tampilan"
                  placeholder="Masukkan nama tampilan Anda"
                  value={displayName}
                  onValueChange={setDisplayName}
                  variant="bordered"
                />

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="profile-username-input"
                    className="text-xs font-medium text-default-600"
                  >
                    Nama Pengguna (@username)
                  </label>
                  <div className="relative">
                    <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FB7185]" />
                    <input
                      id="profile-username-input"
                      type="text"
                      value={username}
                      onChange={(e) =>
                        setUsername(
                          e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9._]/g, '')
                            .slice(0, 24),
                        )
                      }
                      placeholder="nama_pengguna"
                      className="h-10 w-full rounded-medium border border-divider bg-transparent pl-9 pr-3 text-sm text-foreground placeholder:text-default-400 focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  isDisabled={savingProfile || processingPhoto}
                  className="w-full bg-gradient-to-r from-[#E11D48] to-[#F97316] px-6 font-bold text-white shadow-[0_8px_24px_rgba(225,29,72,0.3)] sm:w-auto"
                >
                  {savingProfile ? 'Menyimpan Perubahan...' : 'Simpan Perubahan'}
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      </div>

      {/* Preferensi Bahasa */}
      {languageSelectorCard}

      {/* Riwayat Tontonan Terbaru */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Lanjutkan Menonton</h2>
          <Button as={Link} to="/watch-history" size="sm" variant="flat">
            Lihat Semua Riwayat
          </Button>
        </div>
        {items.length === 0 ? (
          <Card className="border border-white/[0.08] bg-[#111116]">
            <CardBody className="flex flex-col items-center gap-2 p-8 text-center">
              <p className="text-sm font-medium text-white/75">
                Belum ada riwayat tontonan terbaru.
              </p>
              <Button as={Link} to="/" size="sm" color="primary" className="mt-1">
                Mulai Menonton
              </Button>
            </CardBody>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {items.slice(0, 4).map((item) => (
              <HistoryItem
                key={item.id}
                item={item}
                onRemove={(id) => {
                  removeHistory(id);
                  toast.info('Dihapus dari riwayat tontonan');
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfilePage;
