import React, { useState } from 'react';
import { Camera, ChevronLeft, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { toast } from 'sonner';
import { useWhatsApp } from '../context/WhatsAppContext';
import { ChatAvatar } from '../ChatAvatar';
import { AvatarEditorModal } from '../AvatarEditorModal';
import { CreateCallButton } from '../CreateCallButton/CreateCallButton';

export type ChannelHeaderProps = {
  image?: string;
  live?: boolean;
  title?: string;
};

const UnMemoizedChannelHeader = (props: ChannelHeaderProps) => {
  const { image: overrideImage, live, title: overrideTitle } = props;
  const {
    me,
    isAdmin,
    activeChannel,
    openChannel,
    updateChannelAvatar,
    sidebarCollapsed,
    setSidebarCollapsed,
  } = useWhatsApp();
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);

  if (!activeChannel) return null;

  const displayTitle = overrideTitle || activeChannel.name;
  const displayImage = overrideImage || activeChannel.image;
  const memberCount = activeChannel.memberCount;
  const watcherCount = activeChannel.watcherCount;

  const canEditChannelAvatar =
    !activeChannel.isDirect && (isAdmin || activeChannel.createdBy === me?.id);
  const dmPartner = activeChannel.isDirect
    ? activeChannel.members.find((m) => m.id !== me?.id) || null
    : null;

  return (
    <>
      <div className="str-chat__channel-header">
        <div className="str-chat__channel-header__start">
          <button
            type="button"
            onClick={() => openChannel(null)}
            aria-label="Kembali ke daftar percakapan"
            className="wa-action-btn inline-flex md:hidden h-9 w-9 rounded-xl"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? 'Tampilkan daftar obrolan' : 'Perlebar area obrolan'}
            title={sidebarCollapsed ? 'Kecilkan (tampilkan daftar)' : 'Lebarkan area obrolan'}
            className="wa-action-btn hidden md:inline-flex h-9 w-9 rounded-xl text-zinc-300"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>

          {canEditChannelAvatar ? (
            <button
              type="button"
              onClick={() => setAvatarModalOpen(true)}
              title="Ubah foto ruang obrolan"
              className="group relative shrink-0 rounded-full focus:outline-none cursor-pointer"
            >
              <ChatAvatar
                src={displayImage}
                name={displayTitle}
                isGlobal={activeChannel.isGlobal}
                isGroup={!activeChannel.isDirect}
                sizeClass="h-10 w-10"
                textClass="text-sm"
              />
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100">
                <Camera className="h-4 w-4" />
              </span>
            </button>
          ) : (
            <div className="relative shrink-0">
              <ChatAvatar
                src={displayImage}
                name={displayTitle}
                isGlobal={activeChannel.isGlobal}
                isGroup={!activeChannel.isDirect}
                sizeClass="h-10 w-10"
                textClass="text-sm"
              />
              {activeChannel.isDirect && dmPartner?.online ? (
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[#121216]" />
              ) : null}
            </div>
          )}
        </div>

        <div className="str-chat__channel-header__data">
          <div className="str-chat__channel-header__data__title">
            <span className="truncate text-zinc-100">{displayTitle}</span>
            {live ? (
              <span className="text-[11px] font-semibold uppercase text-indigo-400">Live</span>
            ) : null}
          </div>

          {activeChannel.isDirect && dmPartner ? (
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  dmPartner.online ? 'bg-emerald-500' : 'bg-zinc-600'
                }`}
              />
              <span className={dmPartner.online ? 'text-emerald-400 font-medium' : ''}>
                {dmPartner.online ? 'Online' : 'Offline'}
              </span>
            </div>
          ) : (
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400 truncate tabular-nums">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span className="text-emerald-400 font-medium shrink-0">{watcherCount} online</span>
              {!live && !!memberCount && memberCount > 0 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="shrink-0">{memberCount} anggota</span>
                </>
              ) : null}
            </div>
          )}
        </div>

        <div className="str-chat__channel-header__end">
          <CreateCallButton />
        </div>
      </div>

      {avatarModalOpen && canEditChannelAvatar ? (
        <AvatarEditorModal
          open={avatarModalOpen}
          title={`Ubah Foto "${displayTitle}"`}
          subtitle="Pilih gambar baru untuk ikon ruang obrolan ini."
          currentImage={displayImage || ''}
          fallbackName={displayTitle}
          isGlobal={activeChannel.isGlobal}
          onClose={() => setAvatarModalOpen(false)}
          onSave={(newImg) => {
            updateChannelAvatar(activeChannel.id, newImg);
            toast.success(`Foto ruang "${displayTitle}" diperbarui.`);
          }}
        />
      ) : null}
    </>
  );
};

export const ChannelHeader = React.memo(UnMemoizedChannelHeader) as typeof UnMemoizedChannelHeader;
