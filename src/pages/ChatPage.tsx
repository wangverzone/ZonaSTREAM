import { Link } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ArrowLeft, MessageSquare } from 'lucide-react';
import { useAuthStore } from '@/src/store/layoutStore';
import { useVisitorHeartbeat } from '@/src/components/layouts/SiteStatusAndAnalytics';
import AuthModal from '@/src/components/auth/AuthModal';
import WhatsAppChat from '@/src/components/whatsapp/WhatsAppChat';
import '@/src/components/whatsapp/whatsapp.css';

export const ChatPage = () => {
  const user = useAuthStore((s) => s.user);
  const authReady = useAuthStore((s) => s.authReady);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);
  useVisitorHeartbeat();

  return (
    <div className="wa-clone-scope">
      <div className="wa-app-shell">
        {!authReady ? (
          <div className="flex flex-1 w-full flex-col items-center justify-center gap-4 bg-[#09090B] px-4">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-indigo-500" />
            <p className="text-sm font-medium text-zinc-400">Menghubungkan ke ruang obrolan…</p>
          </div>
        ) : !user ? (
          <div className="flex flex-1 w-full flex-col items-center justify-center bg-[#09090B] px-4">
            <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#121216] p-8 text-center shadow-2xl">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-400">
                <MessageSquare className="h-6 w-6" />
              </div>
              <h1 className="text-xl font-bold text-white">Masuk untuk Membuka Obrolan</h1>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Gunakan akun ZonaSTREAM Anda untuk bergabung di Obrolan Global, berkirim pesan pribadi, maupun panggilan suara dan video.
              </p>
              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => openAuthModal('sign-in')}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 cursor-pointer"
                >
                  Masuk Sekarang
                </button>
                <Link
                  to="/"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-zinc-200 no-underline transition hover:bg-white/[0.08]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Beranda</span>
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <WhatsAppChat user={user} />
        )}
      </div>

      <AuthModal />
      <Toaster theme="dark" position="bottom-right" richColors closeButton />
    </div>
  );
};

export default ChatPage;
