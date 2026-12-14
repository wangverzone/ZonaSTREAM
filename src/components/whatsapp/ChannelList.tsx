import { useEffect, useMemo, useState } from 'react';
import {
  Loader2,
  MessageCircle,
  Phone,
  PhoneOff,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useWhatsApp } from './context/WhatsAppContext';
import { ChatAvatar } from './ChatAvatar';
import ChannelListHeader from './ChannelListHeader';
import type { WaUser } from './types';

function formatShortTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' }).format(d);
  }
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(d);
}

export const ChannelList = () => {
  const {
    me,
    channels,
    users,
    activeChannelCid,
    sidebarCollapsed,
    openChannel,
    createChannel,
    searchUsersRealtime,
    calls,
    joinCall,
    leaveCall,
    typingUsersByChannel,
  } = useWhatsApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarUserResults, setSidebarUserResults] = useState<WaUser[]>([]);
  const [sidebarSearching, setSidebarSearching] = useState(false);

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [mode, setMode] = useState<'dm' | 'group'>('dm');
  const [dmSearchQuery, setDmSearchQuery] = useState('');
  const [dmResults, setDmResults] = useState<WaUser[]>([]);
  const [dmSearching, setDmSearching] = useState(false);

  const [groupName, setGroupName] = useState('');
  const [groupSubtitle, setGroupSubtitle] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  const otherUsers = useMemo(
    () => users.filter((u) => u.id !== me?.id),
    [users, me?.id],
  );

  // Pencarian real-time pengguna (nama / username / ID) langsung dari bilah cari sidebar
  useEffect(() => {
    const q = searchTerm.trim();
    if (q.length < 2) {
      setSidebarUserResults([]);
      setSidebarSearching(false);
      return;
    }
    let active = true;
    setSidebarSearching(true);
    const timer = window.setTimeout(() => {
      void searchUsersRealtime(q)
        .then((res) => {
          if (!active) return;
          setSidebarUserResults(res);
        })
        .catch(() => {
          if (active) setSidebarUserResults([]);
        })
        .finally(() => {
          if (active) setSidebarSearching(false);
        });
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchTerm, searchUsersRealtime]);

  // Pencarian real-time khusus di panel "Chat Pribadi"
  useEffect(() => {
    if (!newChatOpen || mode !== 'dm') return;
    const q = dmSearchQuery.trim();
    if (!q) {
      setDmResults(otherUsers);
      setDmSearching(false);
      return;
    }
    let active = true;
    setDmSearching(true);
    const timer = window.setTimeout(() => {
      void searchUsersRealtime(q)
        .then((res) => {
          if (!active) return;
          setDmResults(res);
        })
        .catch(() => {
          if (active) setDmResults([]);
        })
        .finally(() => {
          if (active) setDmSearching(false);
        });
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [dmSearchQuery, newChatOpen, mode, otherUsers, searchUsersRealtime]);

  const filteredChannels = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return channels;
    const cleanQ = q.replace(/^@+/, '');
    return channels.filter((c) => {
      if (c.name.toLowerCase().includes(cleanQ)) return true;
      if ((c.lastMessage?.text || '').toLowerCase().includes(cleanQ)) return true;
      return c.members.some(
        (m) =>
          (m.username || '').toLowerCase().includes(cleanQ) ||
          (m.publicId || '').includes(cleanQ),
      );
    });
  }, [channels, searchTerm]);

  const handleStartDm = (target: WaUser) => {
    createChannel({
      name: target.name,
      memberIds: [target.id],
      isDirect: true,
    });
    setNewChatOpen(false);
    setDmSearchQuery('');
    setSearchTerm('');
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    createChannel({
      name: groupName.trim(),
      subtitle: groupSubtitle.trim(),
      memberIds: selectedUserIds,
      isDirect: false,
    });
    setGroupName('');
    setGroupSubtitle('');
    setSelectedUserIds([]);
    setNewChatOpen(false);
    toast.success('Grup obrolan baru dibuat.');
  };

  const toggleGroupMember = (uid: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  return (
    <div
      className={`channel-list-container ${
        activeChannelCid ? (sidebarCollapsed ? 'hidden' : 'hidden md:flex') : 'flex'
      }`}
    >
      <ChannelListHeader onNewChatClick={() => setNewChatOpen((v) => !v)} />

      {/* Bilah Pencarian Real-Time */}
      <div className="border-b border-white/10 bg-[#121216] px-3 py-2.5">
        <div className="wa-input flex items-center gap-2 rounded-xl px-3 py-2">
          <Search className="h-4 w-4 text-zinc-400 shrink-0" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari obrolan atau pengguna..."
            aria-label="Cari obrolan atau pengguna"
            className="w-full bg-transparent text-xs sm:text-[13px] text-zinc-100 placeholder:text-zinc-500 outline-none"
          />
          {sidebarSearching ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400 shrink-0" />
          ) : searchTerm ? (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="text-zinc-400 hover:text-zinc-200 cursor-pointer"
              aria-label="Hapus pencarian"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Panel Obrolan Baru (Chat Pribadi & Grup) */}
      {newChatOpen ? (
        <div className="border-b border-white/10 bg-[#141419] p-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="grid grid-cols-2 gap-1 flex-1 rounded-xl border border-white/10 bg-[#09090B] p-1">
              <button
                type="button"
                onClick={() => setMode('dm')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  mode === 'dm'
                    ? 'bg-indigo-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Chat Pribadi</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('group')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  mode === 'group'
                    ? 'bg-indigo-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Buat Grup</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setNewChatOpen(false)}
              className="wa-action-btn inline-flex h-8 w-8 rounded-xl shrink-0"
              aria-label="Tutup panel obrolan baru"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {mode === 'dm' ? (
            <div className="space-y-2.5">
              <div className="wa-input flex items-center gap-2 rounded-xl px-3 py-1.5">
                <Search className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                <input
                  type="text"
                  value={dmSearchQuery}
                  onChange={(e) => setDmSearchQuery(e.target.value)}
                  placeholder="Cari nama atau @username..."
                  className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 outline-none"
                />
                {dmSearching ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400 shrink-0" />
                ) : dmSearchQuery ? (
                  <button
                    type="button"
                    onClick={() => setDmSearchQuery('')}
                    className="text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              <div className="max-h-56 space-y-1.5 overflow-y-auto">
                {dmResults.length === 0 ? (
                  <p className="rounded-xl border border-white/[0.06] bg-[#09090B] px-3 py-4 text-center text-xs text-zinc-400">
                    {dmSearchQuery.trim()
                      ? 'Pengguna tidak ditemukan.'
                      : 'Belum ada pengguna lain yang online.'}
                  </p>
                ) : (
                  dmResults.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-[#18181D] px-2.5 py-2 transition hover:border-indigo-500/40"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <ChatAvatar src={u.image} name={u.name} sizeClass="h-9 w-9" textClass="text-xs" />
                          {u.online ? (
                            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[#18181D]" />
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-zinc-100">{u.name}</p>
                          <p className="truncate text-[11px] text-zinc-400">
                            {u.online ? 'Online' : 'Offline'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleStartDm(u)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-indigo-500 cursor-pointer"
                      >
                        <MessageCircle className="h-3 w-3" />
                        <span>Chat</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateGroup} className="space-y-2">
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Nama grup baru..."
                maxLength={64}
                required
                className="wa-input w-full rounded-xl px-3 py-2 text-xs outline-none"
              />
              <input
                type="text"
                value={groupSubtitle}
                onChange={(e) => setGroupSubtitle(e.target.value)}
                placeholder="Deskripsi singkat (opsional)"
                maxLength={120}
                className="wa-input w-full rounded-xl px-3 py-2 text-xs outline-none"
              />
              {otherUsers.length > 0 ? (
                <div className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-[#09090B] p-2">
                  <p className="mb-1 text-[11px] font-medium text-zinc-400">
                    Undang Anggota ({selectedUserIds.length} dipilih)
                  </p>
                  {otherUsers.map((u) => {
                    const checked = selectedUserIds.includes(u.id);
                    return (
                      <label
                        key={u.id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-zinc-100 hover:bg-white/[0.06]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleGroupMember(u.id)}
                          className="accent-indigo-500"
                        />
                        <ChatAvatar src={u.image} name={u.name} sizeClass="h-6 w-6" textClass="text-[10px]" />
                        <span className="truncate font-medium">{u.name}</span>
                      </label>
                    );
                  })}
                </div>
              ) : null}
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 cursor-pointer"
              >
                <Users className="h-3.5 w-3.5" />
                <span>Buat Grup Obrolan</span>
              </button>
            </form>
          )}
        </div>
      ) : null}

      {/* Daftar Pencarian Pengguna & Ruang Obrolan */}
      <div className="str-chat__channel-list">
        {searchTerm.trim().length >= 2 && sidebarUserResults.length > 0 ? (
          <div className="border-b border-white/10 pb-2">
            <div className="flex items-center justify-between px-3.5 pt-2.5 pb-1.5 text-[11px] font-semibold text-zinc-400">
              <span>Pengguna Ditemukan</span>
              <span>{sidebarUserResults.length} akun</span>
            </div>
            <div className="space-y-1 px-2">
              {sidebarUserResults.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 transition hover:bg-white/[0.05]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <ChatAvatar src={u.image} name={u.name} sizeClass="h-9 w-9" textClass="text-xs" />
                      {u.online ? (
                        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[#121216]" />
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-zinc-100">{u.name}</p>
                      <p className="truncate text-[11px] text-zinc-400">
                        {u.online ? 'Online' : 'Offline'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStartDm(u)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-indigo-500 cursor-pointer"
                  >
                    <MessageCircle className="h-3 w-3" />
                    <span>Chat</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {filteredChannels.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-medium text-zinc-400">Tidak ada percakapan ditemukan.</p>
          </div>
        ) : (
          filteredChannels.map((ch) => {
            const isActive = ch.cid === activeChannelCid;
            const activeCall = calls.find((c) => c.channelCid === ch.cid);
            const dmPartner = ch.isDirect ? ch.members.find((m) => m.id !== me?.id) : null;
            const channelTypers = typingUsersByChannel[ch.cid] || [];

            return (
              <div
                key={ch.cid}
                role="button"
                tabIndex={0}
                onClick={() => openChannel(ch.cid)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openChannel(ch.cid);
                  }
                }}
                className={`wa-channel-preview ${isActive ? 'wa-channel-preview--active' : ''}`}
              >
                <div className="relative shrink-0">
                  <ChatAvatar
                    src={ch.image}
                    name={ch.name}
                    isGlobal={ch.isGlobal}
                    isGroup={!ch.isDirect}
                    sizeClass="h-11 w-11"
                    textClass="text-sm"
                  />
                  {ch.isDirect && dmPartner?.online ? (
                    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[#121216]" />
                  ) : null}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[14px] font-semibold text-zinc-100">{ch.name}</p>
                    <span className="shrink-0 text-[11px] tabular-nums text-zinc-500">
                      {ch.lastMessage ? formatShortTime(ch.lastMessage.createdAt) : ''}
                    </span>
                  </div>

                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    {channelTypers.length > 0 ? (
                      <p className="flex min-w-0 items-center gap-1.5 truncate text-[12.5px] font-medium text-indigo-400">
                        <span className="wa-typing-dots shrink-0" aria-hidden="true">
                          <span className="wa-typing-dot wa-typing-dot--mini" />
                          <span className="wa-typing-dot wa-typing-dot--mini" />
                          <span className="wa-typing-dot wa-typing-dot--mini" />
                        </span>
                        <span className="truncate">
                          {ch.isDirect
                            ? 'sedang mengetik...'
                            : channelTypers.length === 1
                              ? `${channelTypers[0].name} sedang mengetik...`
                              : `${channelTypers.length} orang sedang mengetik...`}
                        </span>
                      </p>
                    ) : (
                      <p className="truncate text-[12.5px] text-zinc-400">
                        {ch.lastMessage
                          ? ch.lastMessage.type === 'system'
                            ? ch.lastMessage.text
                            : `${ch.lastMessage.user.id === me?.id ? 'Anda: ' : `${ch.lastMessage.user.name}: `}${ch.lastMessage.text}`
                          : ch.isDirect
                            ? dmPartner?.online
                              ? 'Online'
                              : 'Ketuk untuk mulai berkirim pesan'
                            : 'Belum ada pesan'}
                      </p>
                    )}

                    {activeCall ? (
                      <div
                        className="rmc__channel-preview__call-controls"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => joinCall(activeCall.callId)}
                          title="Gabung panggilan"
                          className="str-video__call-controls__button bg-emerald-600 text-white"
                        >
                          <Phone className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => leaveCall(activeCall.callId)}
                          title="Akhiri / tolak"
                          className="str-video__call-controls__button bg-rose-600 text-white"
                        >
                          <PhoneOff className="h-3 w-3" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
