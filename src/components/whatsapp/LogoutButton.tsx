import { signOut as firebaseSignOut } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { auth } from '@/src/lib/firebase';
import { useAuthStore } from '@/src/store/layoutStore';

export default function LogoutButton() {
  const signOut = useAuthStore((s) => s.signOut);

  const handleLogout = async () => {
    try {
      await firebaseSignOut(auth);
    } catch {
      // abaikan jika sesi sudah berakhir
    }
    signOut();
    toast.success('Anda telah keluar dari akun ZonaSTREAM.');
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      aria-label="Keluar dari akun"
      title="Keluar dari akun"
      className="wa-action-btn inline-flex h-9 w-9 shrink-0 rounded-lg hover:!border-rose-500/60 hover:!text-rose-500"
    >
      <LogOut className="h-4 w-4" />
    </button>
  );
}
