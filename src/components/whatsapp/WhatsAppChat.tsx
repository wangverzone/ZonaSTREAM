import type { SoraUser } from '@/src/store/layoutStore';
import { WhatsAppProvider, useWhatsApp } from './context/WhatsAppContext';
import { ChannelList } from './ChannelList';
import { Channel } from './Channel/Channel';
import { Video } from './Video/Video';
import './whatsapp.css';

const WhatsAppWorkspaceInner = () => {
  const { isLoading } = useWhatsApp();

  if (isLoading) {
    return (
      <div className="flex w-full flex-1 flex-col items-center justify-center gap-3 bg-[#09090B]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-indigo-500" />
        <p className="text-sm font-medium text-zinc-400">Memuat percakapan…</p>
      </div>
    );
  }

  return (
    <div className="wa-root">
      <main className="main-container">
        <ChannelList />
        <Channel />
        <Video />
      </main>
    </div>
  );
};

export default function WhatsAppChat({ user }: { user: SoraUser }) {
  return (
    <WhatsAppProvider user={user}>
      <WhatsAppWorkspaceInner />
    </WhatsAppProvider>
  );
}
