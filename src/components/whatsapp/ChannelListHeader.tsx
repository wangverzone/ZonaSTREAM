import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Camera, MessageSquarePlus } from 'lucide-react';
import { toast } from 'sonner';
import { useWhatsApp } from './context/WhatsAppContext';
import { ChatAvatar } from './ChatAvatar';
import { AvatarEditorModal } from './AvatarEditorModal';
import LogoutButton from './LogoutButton';

export default function ChannelListHeader({
  onNewChatClick,
}: {
  onNewChatClick: () => void;
}) {
  const { me, updateMyAvatar, updateMyUsername } = useWhatsApp();
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  return (
    <>
      <div className="flex items-center justify-between border-b border-white/10 bg-[#121216] px-3.5 py-2.5">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-semibold text-zinc-300 no-underline transition hover:bg-white/[0.06] hover:text-white"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>Kembali ke Beranda</span>
        </Link>
      </div>

      <div className="profile-row">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            title="Ubah foto profil"
            className="group relative shrink-0 rounded-full focus:outline-none cursor-pointer"
          >
            <ChatAvatar
              src={me?.image}
              name={me?.name || 'Pengguna'}
              sizeClass="h-10 w-10"
              textClass="text-sm"
            />
            <span
              title="Online"
              className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[#121216]"
            />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100">
              <Camera className="h-3.5 w-3.5" />
            </span>
          </button>

          <div className="min-w-0">
            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="truncate text-left text-sm font-semibold text-zinc-100 hover:text-white cursor-pointer"
              title="Ubah foto atau info profil"
            >
              {me?.name || 'Pengguna'}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onNewChatClick}
            aria-label="Obrolan baru"
            title="Mulai obrolan pribadi atau grup baru"
            className="wa-action-btn inline-flex h-9 w-9 rounded-xl text-zinc-200 hover:border-indigo-500/50 hover:bg-indigo-500/15 hover:text-indigo-300"
          >
            <MessageSquarePlus className="h-4 w-4" />
          </button>

          <LogoutButton />
        </div>
      </div>

      {profileModalOpen && me ? (
        <AvatarEditorModal
          open={profileModalOpen}
          title="Profil & Foto Avatar"
          subtitle="Ubah foto avatar atau username akun Anda."
          currentImage={me.image || ''}
          fallbackName={me.name}
          publicId={me.publicId}
          currentUsername={me.username}
          onClose={() => setProfileModalOpen(false)}
          onSave={(newImg, newUsername) => {
            updateMyAvatar(newImg);
            if (typeof newUsername === 'string' && newUsername.trim()) {
              updateMyUsername(newUsername);
            }
            toast.success('Profil berhasil diperbarui.');
          }}
        />
      ) : null}
    </>
  );
}
