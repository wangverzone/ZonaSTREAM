import { useState } from 'react';
import { Link } from 'react-router-dom';
import { signOut as firebaseSignOut, updateProfile } from 'firebase/auth';
import { toast } from 'sonner';
import { ShieldCheck, Clock, Film, LogOut, Settings, UserCircle2, Sparkles } from 'lucide-react';
import { Avatar, Button, Card, CardBody, Chip, Divider, Input } from '@/src/components/ui/nextui';
import { HistoryItem } from '@/src/components/media/CardItem';
import { auth } from '@/src/lib/firebase';
import { useAuthStore } from '@/src/store/layoutStore';
import { useWatchHistory } from '@/src/store/history/useWatchHistory';

export const ProfilePage = () => {
  const { user, setUser, openAuthModal, signOut } = useAuthStore();
  const { items, removeHistory } = useWatchHistory();
  const [displayName, setDisplayName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);

  const totalMinutes = Math.round(
    items.reduce((acc, item) => acc + (item.watched || 0), 0) / 60,
  );

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = displayName.trim();
    if (cleaned.length < 2) {
      toast.error('Nama tampilan minimal 2 karakter.');
      return;
    }
    setSaving(true);
    try {
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: cleaned });
      }
      if (user) {
        setUser({ ...user, name: cleaned });
      }
      toast.success('Nama tampilan berhasil diperbarui.');
    } catch {
      toast.error('Gagal memperbarui nama tampilan.');
    } finally {
      setSaving(false);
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

  if (!user) {
    return (
      <div className="mx-auto flex min-h-[70vh] w-full max-w-2xl flex-col items-center justify-center px-4 py-12 text-center">
        <Card className="w-full border border-white/10 bg-[#111116]/90 p-2 backdrop-blur-xl">
          <CardBody className="flex flex-col items-center gap-5 p-8">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#E11D48] to-[#F97316] text-white shadow-[0_12px_32px_rgba(225,29,72,0.4)]">
              <UserCircle2 className="h-9 w-9" />
            </div>
            <div className="flex flex-col gap-1.5">
              <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
                Masuk ke Profil ZonaSTREAM
              </h1>
              <p className="max-w-md text-sm text-white/65">
                Kelola profil akun, pantau riwayat tontonan Anime, Donghua, Film, dan Serial TV,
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
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-screen-xl flex-col gap-8 px-3 py-6 sm:px-6 xl:px-8">
      {/* Header Profil */}
      <Card className="overflow-hidden border border-white/10 bg-[#111116]">
        <div className="h-28 w-full bg-gradient-to-r from-[#E11D48]/35 via-[#F97316]/25 to-[#09090B]" />
        <CardBody className="-mt-12 flex flex-col gap-6 px-6 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-end">
            <Avatar
              src={user.photoURL || undefined}
              name={user.name}
              className="h-20 w-20 border-4 border-[#111116] bg-gradient-to-br from-[#E11D48] to-[#F97316] text-2xl font-extrabold text-white shadow-xl"
            />
            <div className="flex flex-col gap-1">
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
              <p className="text-sm text-white/65">{user.email}</p>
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

      {/* Edit Nama Tampilan */}
      <Card className="border border-white/[0.08] bg-[#111116]">
        <CardBody className="flex flex-col gap-4 p-6">
          <div>
            <h2 className="text-lg font-bold text-white">Pengaturan Profil</h2>
            <p className="text-xs text-white/60">
              Perbarui nama tampilan yang terlihat di akun ZonaSTREAM Anda.
            </p>
          </div>
          <Divider />
          <form onSubmit={handleSaveName} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Input
                label="Nama Tampilan"
                value={displayName}
                onValueChange={setDisplayName}
                variant="bordered"
              />
            </div>
            <Button
              type="submit"
              isDisabled={saving}
              className="bg-gradient-to-r from-[#E11D48] to-[#F97316] font-semibold text-white sm:h-11"
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </form>
        </CardBody>
      </Card>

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
