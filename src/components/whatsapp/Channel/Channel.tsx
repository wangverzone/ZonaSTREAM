import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  CheckCheck,
  Headphones,
  MessageSquare,
  MessageSquareReply,
  Reply,
  Send,
  Smile,
  X,
} from 'lucide-react';
import { useWhatsApp } from '../context/WhatsAppContext';
import { ChannelHeader } from '../ChannelHeader/ChannelHeader';
import { ChatAvatar } from '../ChatAvatar';
import { CustomEventComponent } from '../CustomEventComponent/CustomEventComponent';
import type { WaMessage } from '../types';

const QUICK_EMOJIS = [
  '😀', '😂', '🔥', '❤️', '👍', '👏',
  '😍', '🤯', '😭', '🙏', '✨', '🎬',
  '🍿', '⚡', '🎉', '😎', '🤝', '💯',
];

function formatClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' }).format(d);
}

function isSameMessageCluster(a?: WaMessage, b?: WaMessage): boolean {
  if (!a || !b) return false;
  if (a.type === 'system' || b.type === 'system') return false;
  if (a.user.id !== b.user.id) return false;
  const tA = new Date(a.createdAt).getTime();
  const tB = new Date(b.createdAt).getTime();
  if (Number.isNaN(tA) || Number.isNaN(tB)) return false;
  return Math.abs(tB - tA) < 3 * 60 * 1000;
}

function formatTypersLabel(typers: Array<{ id: string; name: string }>): string {
  if (typers.length === 0) return '';
  if (typers.length === 1) return `${typers[0].name} sedang mengetik`;
  if (typers.length === 2) return `${typers[0].name} & ${typers[1].name} sedang mengetik`;
  return `${typers[0].name}, ${typers[1].name}, dan ${typers.length - 2} lainnya sedang mengetik`;
}

const TypingIndicatorRow = ({
  typers,
}: {
  typers: Array<{ id: string; name: string; image?: string }>;
}) => {
  if (typers.length === 0) return null;
  const visibleAvatars = typers.slice(0, 2);

  return (
    <div
      className="wa-typing-row flex w-full items-end gap-2.5 pt-1"
      role="status"
      aria-live="polite"
      aria-label={formatTypersLabel(typers)}
    >
      <div className="flex shrink-0 items-center -space-x-2">
        {visibleAvatars.map((t) => (
          <div key={t.id} className="rounded-full ring-2 ring-[#09090B]">
            <ChatAvatar
              src={t.image || ''}
              name={t.name}
              sizeClass="h-8 w-8"
              textClass="text-xs"
            />
          </div>
        ))}
      </div>

      <div className="wa-typing-bubble">
        <span className="wa-typing-dots" aria-hidden="true">
          <span className="wa-typing-dot" />
          <span className="wa-typing-dot" />
          <span className="wa-typing-dot" />
        </span>
        <span className="text-xs font-medium text-zinc-300">
          {formatTypersLabel(typers)}
        </span>
      </div>
    </div>
  );
};

const MessageBubbleRow = ({
  msg,
  isMine,
  entranceMode,
  showSenderHeader = true,
  showAvatar = true,
  allowQuickDm,
  showReplyActions,
  onQuoteReply,
  onOpenThread,
  onStartDmFromMessage,
}: {
  msg: WaMessage;
  isMine: boolean;
  entranceMode: 'initial' | 'live-in' | 'live-out';
  showSenderHeader?: boolean;
  showAvatar?: boolean;
  allowQuickDm?: boolean;
  showReplyActions: boolean;
  onQuoteReply?: (m: WaMessage) => void;
  onOpenThread?: (m: WaMessage) => void;
  onStartDmFromMessage?: (userId: string, userName: string) => void;
}) => {
  const rowAnimClass =
    entranceMode === 'live-in'
      ? 'wa-msg-row wa-msg-row--live-in'
      : entranceMode === 'live-out'
        ? 'wa-msg-row wa-msg-row--live-out'
        : 'wa-msg-row';

  if (msg.type === 'system') {
    return (
      <div className={rowAnimClass}>
        <CustomEventComponent message={msg} />
      </div>
    );
  }

  return (
    <div
      className={`${rowAnimClass} group flex w-full items-end gap-2.5 ${
        isMine ? 'justify-end' : 'justify-start'
      } ${!showSenderHeader ? '-mt-0.5' : ''}`}
    >
      {!isMine ? (
        showAvatar ? (
          allowQuickDm && onStartDmFromMessage ? (
            <button
              type="button"
              onClick={() => onStartDmFromMessage(msg.user.id, msg.user.name)}
              title={`Mulai obrolan pribadi dengan ${msg.user.name}`}
              className="wa-msg-avatar shrink-0 rounded-full transition hover:opacity-85 cursor-pointer"
            >
              <ChatAvatar
                src={msg.user.image}
                name={msg.user.name}
                sizeClass="h-8 w-8"
                textClass="text-xs"
              />
            </button>
          ) : (
            <div className="wa-msg-avatar shrink-0">
              <ChatAvatar
                src={msg.user.image}
                name={msg.user.name}
                sizeClass="h-8 w-8"
                textClass="text-xs"
              />
            </div>
          )
        ) : (
          <div className="w-8 shrink-0" aria-hidden="true" />
        )
      ) : null}

      <div className={`wa-bubble ${isMine ? 'wa-bubble--outgoing' : 'wa-bubble--incoming'}`}>
        {!isMine && showSenderHeader ? (
          <div className="mb-1 flex items-center gap-1.5">
            {allowQuickDm && onStartDmFromMessage ? (
              <button
                type="button"
                onClick={() => onStartDmFromMessage(msg.user.id, msg.user.name)}
                title={`Klik untuk chat pribadi dengan ${msg.user.name}`}
                className="text-left text-xs font-semibold text-indigo-400 hover:underline cursor-pointer"
              >
                {msg.user.name}
              </button>
            ) : (
              <span className="text-xs font-semibold text-indigo-400">{msg.user.name}</span>
            )}
          </div>
        ) : null}

        {msg.replyTo ? (
          <div className="wa-quote-box">
            <p className="text-[11px] font-semibold text-indigo-300 truncate">
              {msg.replyTo.userName}
            </p>
            <p className="line-clamp-2 text-[11.5px] opacity-85">{msg.replyTo.text}</p>
          </div>
        ) : null}

        <p className="whitespace-pre-wrap text-[14px] leading-relaxed">{msg.text}</p>

        <div className="mt-1.5 flex items-center justify-end gap-2 text-[10.5px]">
          {showReplyActions ? (
            <div className="mr-auto flex items-center gap-2.5 opacity-80 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100">
              {onQuoteReply ? (
                <button
                  type="button"
                  onClick={() => onQuoteReply(msg)}
                  title="Balas pesan ini"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-white/75 transition hover:text-white cursor-pointer"
                >
                  <Reply className="h-3 w-3" />
                  <span>Balas</span>
                </button>
              ) : null}

              {onOpenThread ? (
                <button
                  type="button"
                  onClick={() => onOpenThread(msg)}
                  title="Buka utas balasan"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-white/75 transition hover:text-white cursor-pointer"
                >
                  <MessageSquareReply className="h-3 w-3" />
                  <span>{msg.replyCount && msg.replyCount > 0 ? `${msg.replyCount} utas` : 'Utas'}</span>
                </button>
              ) : null}
            </div>
          ) : null}

          <span className="tabular-nums opacity-70">{formatClock(msg.createdAt)}</span>
          {isMine ? <CheckCheck className="h-3.5 w-3.5 text-indigo-200" /> : null}
        </div>
      </div>
    </div>
  );
};

const MessageComposer = ({
  cid,
  parentId,
  placeholder = 'Tulis pesan...',
  autoFocus = false,
}: {
  cid: string;
  parentId?: string;
  placeholder?: string;
  autoFocus?: boolean;
}) => {
  const { sendMessage, notifyTyping, replyingTo, setReplyingTo } = useWhatsApp();
  const [text, setText] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const typingTimerRef = useRef<number | null>(null);

  const activeReply = !parentId ? replyingTo : null;

  useEffect(() => {
    if (autoFocus || activeReply) {
      inputRef.current?.focus();
    }
  }, [cid, parentId, autoFocus, activeReply]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) {
        window.clearTimeout(typingTimerRef.current);
        typingTimerRef.current = null;
      }
      if (!parentId) {
        notifyTyping(cid, false);
      }
    };
  }, [cid, parentId, notifyTyping]);

  const handleChange = (val: string) => {
    setText(val);
    if (!parentId) {
      const hasText = val.trim().length > 0;
      notifyTyping(cid, hasText);
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      if (hasText) {
        typingTimerRef.current = window.setTimeout(() => {
          notifyTyping(cid, false);
          typingTimerRef.current = null;
        }, 2800);
      }
    }
  };

  const handleAppendEmoji = (emoji: string) => {
    setText((prev) => {
      const next = `${prev}${emoji}`;
      if (!parentId) notifyTyping(cid, next.trim().length > 0);
      return next;
    });
    inputRef.current?.focus();
  };

  const submitCurrentMessage = () => {
    if (!text.trim()) return;
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    sendMessage(
      cid,
      text,
      parentId,
      activeReply
        ? {
            id: activeReply.id,
            userId: activeReply.user.id,
            userName: activeReply.user.name,
            text: activeReply.text,
          }
        : null,
    );
    setText('');
    setEmojiOpen(false);
    if (!parentId) notifyTyping(cid, false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitCurrentMessage();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submitCurrentMessage();
    }
  };

  return (
    <div className="wa-composer-wrap relative">
      {activeReply ? (
        <div className="wa-msg-row flex items-center justify-between gap-2 border-b border-white/10 bg-[#18181D] px-4 py-2">
          <div className="min-w-0 border-l-2 border-indigo-500 pl-2.5">
            <p className="text-[11px] font-semibold text-indigo-400">
              Membalas {activeReply.user.name}
            </p>
            <p className="truncate text-xs text-zinc-400">{activeReply.text}</p>
          </div>
          <button
            type="button"
            onClick={() => setReplyingTo(null)}
            aria-label="Batalkan balasan"
            className="wa-action-btn inline-flex h-7 w-7 rounded-full shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {emojiOpen ? (
        <div className="wa-modal-card wa-msg-row absolute bottom-full left-4 mb-2 z-20 grid grid-cols-6 gap-1 rounded-xl p-2 shadow-2xl">
          {QUICK_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => handleAppendEmoji(em)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-lg transition hover:bg-indigo-500/20 cursor-pointer"
            >
              {em}
            </button>
          ))}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="wa-composer">
        <div className="wa-composer-box">
          <button
            type="button"
            onClick={() => setEmojiOpen((v) => !v)}
            aria-label="Pilih emoji"
            title="Sisipkan emoji"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition cursor-pointer ${
              emojiOpen ? 'text-indigo-400' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Smile className="h-4.5 w-4.5" />
          </button>

          <input
            ref={inputRef}
            type="text"
            value={text}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={() => {
              if (!parentId && !text.trim()) notifyTyping(cid, false);
            }}
            maxLength={2000}
            placeholder={placeholder}
            aria-label={placeholder}
            className="wa-composer-input"
          />
        </div>

        <button
          type="submit"
          disabled={!text.trim()}
          aria-label="Kirim pesan"
          title="Kirim pesan"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-500 disabled:opacity-40 cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};

export const Channel = () => {
  const {
    me,
    activeChannel,
    messagesByChannel,
    activeThreadParent,
    openThread,
    setReplyingTo,
    createChannel,
    typingUsersByChannel,
    calls,
    joinCall,
  } = useWhatsApp();

  const activeRoomCall = useMemo(
    () => (activeChannel ? calls.find((c) => c.channelCid === activeChannel.cid) || null : null),
    [calls, activeChannel],
  );
  const amInRoomCall = Boolean(activeRoomCall?.participants.some((p) => p.id === me?.id));

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const listEndRef = useRef<HTMLDivElement>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  // Lacak pesan lama vs pesan baru real-time per channel agar setiap gelembung pesan baru beranimasi halus
  const hydratedCidRef = useRef<string | null>(null);
  const channelOpenedAtRef = useRef<number>(Date.now());
  const hasInitialSnapshotRef = useRef(false);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  const liveAnimatedIdsRef = useRef<Set<string>>(new Set());

  const allMessages = useMemo(
    () => (activeChannel ? messagesByChannel[activeChannel.cid] || [] : []),
    [activeChannel, messagesByChannel],
  );

  const mainMessages = useMemo(
    () => allMessages.filter((m) => !m.parentId),
    [allMessages],
  );

  const threadMessages = useMemo(
    () =>
      activeThreadParent
        ? allMessages.filter((m) => m.parentId === activeThreadParent.id)
        : [],
    [allMessages, activeThreadParent],
  );

  const typers = activeChannel ? typingUsersByChannel[activeChannel.cid] || [] : [];

  // Sinkronkan pelacak ID pesan untuk membedakan riwayat awal vs pesan real-time baru
  const activeCid = activeChannel?.cid || null;
  if (activeCid !== hydratedCidRef.current) {
    hydratedCidRef.current = activeCid;
    channelOpenedAtRef.current = Date.now();
    hasInitialSnapshotRef.current = allMessages.length > 0;
    seenMessageIdsRef.current = new Set(allMessages.map((m) => m.id));
    liveAnimatedIdsRef.current = new Set();
  } else if (!hasInitialSnapshotRef.current && allMessages.length > 0) {
    hasInitialSnapshotRef.current = true;
    const cutoff = channelOpenedAtRef.current - 3000;
    seenMessageIdsRef.current = new Set(allMessages.map((m) => m.id));
    liveAnimatedIdsRef.current = new Set(
      allMessages
        .filter((m) => {
          const ts = new Date(m.createdAt).getTime();
          return !Number.isNaN(ts) && ts >= cutoff;
        })
        .map((m) => m.id),
    );
  } else {
    for (const m of allMessages) {
      if (!seenMessageIdsRef.current.has(m.id)) {
        seenMessageIdsRef.current.add(m.id);
        liveAnimatedIdsRef.current.add(m.id);
      }
    }
  }

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distanceFromBottom < 140;
    isNearBottomRef.current = near;
    setShowScrollBottom(distanceFromBottom > 220);
  }, []);

  const scrollToBottomSmooth = useCallback(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    isNearBottomRef.current = true;
    setShowScrollBottom(false);
  }, []);

  // Lompat langsung ke pesan terbaru saat berpindah ruang obrolan tanpa efek scroll lambat
  useEffect(() => {
    isNearBottomRef.current = true;
    setShowScrollBottom(false);
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'instant' as ScrollBehavior });
    }
  }, [activeChannel?.cid]);

  // Auto-scroll halus saat pesan baru masuk, pesan terkirim, atau ada indikator mengetik muncul
  useEffect(() => {
    const lastMsg = mainMessages[mainMessages.length - 1];
    const sentByMe = Boolean(lastMsg && lastMsg.user.id === me?.id);
    if (isNearBottomRef.current || sentByMe) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [mainMessages, typers.length, me?.id]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [threadMessages.length, activeThreadParent?.id]);

  const handleStartDmFromMessage = (userId: string, userName: string) => {
    if (!userId || userId === me?.id || userId === 'system') return;
    createChannel({
      name: userName,
      memberIds: [userId],
      isDirect: true,
    });
  };

  if (!activeChannel) {
    return (
      <div className="str-chat__channel hidden md:flex items-center justify-center">
        <div className="flex max-w-sm flex-col items-center gap-3 px-6 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-500/25 bg-indigo-500/15 text-indigo-400">
            <MessageSquare className="h-7 w-7" />
          </div>
          <h3 className="text-base font-bold text-zinc-100">Pilih Obrolan untuk Memulai</h3>
          <p className="text-xs leading-relaxed text-zinc-400">
            Pilih ruang obrolan di sisi kiri atau mulai percakapan pribadi baru.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="str-chat__channel relative flex">
        <ChannelHeader />

        {activeRoomCall && !amInRoomCall ? (
          <div className="flex items-center justify-between gap-3 border-b border-emerald-500/20 bg-emerald-500/[0.08] px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                <Headphones className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-zinc-100">
                  Obrolan Suara / Video Sedang Aktif ({activeRoomCall.participants.length} peserta)
                </p>
                <p className="truncate text-[11px] text-emerald-300/90">
                  {activeRoomCall.participants.map((p) => p.name).join(', ')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => joinCall(activeRoomCall.callId, { initialVideo: false })}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
            >
              <Headphones className="h-3.5 w-3.5" />
              <span>Gabung VC</span>
            </button>
          </div>
        ) : null}

        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="wa-message-list"
        >
          {mainMessages.length === 0 ? (
            <div className="m-auto flex max-w-xs flex-col items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#121216]/90 px-5 py-6 text-center">
              <MessageSquare className="h-6 w-6 text-indigo-400" />
              <p className="text-xs font-semibold text-zinc-200">Belum ada pesan di ruang ini</p>
              <p className="text-[11px] leading-relaxed text-zinc-400">
                Kirim pesan pertama Anda di bawah untuk memulai obrolan.
              </p>
            </div>
          ) : (
            mainMessages.map((msg, idx) => {
              const isMine = msg.user.id === me?.id;
              const prevMsg = idx > 0 ? mainMessages[idx - 1] : undefined;
              const nextMsg = idx < mainMessages.length - 1 ? mainMessages[idx + 1] : undefined;
              const clusteredWithPrev = isSameMessageCluster(prevMsg, msg);
              const clusteredWithNext = isSameMessageCluster(msg, nextMsg);
              const isLive = liveAnimatedIdsRef.current.has(msg.id);
              const entranceMode: 'initial' | 'live-in' | 'live-out' = isLive
                ? isMine
                  ? 'live-out'
                  : 'live-in'
                : 'initial';

              return (
                <MessageBubbleRow
                  key={msg.id}
                  msg={msg}
                  isMine={isMine}
                  entranceMode={entranceMode}
                  showSenderHeader={!clusteredWithPrev}
                  showAvatar={!clusteredWithNext}
                  allowQuickDm={!activeChannel.isDirect}
                  showReplyActions
                  onQuoteReply={setReplyingTo}
                  onOpenThread={openThread}
                  onStartDmFromMessage={handleStartDmFromMessage}
                />
              );
            })
          )}

          <TypingIndicatorRow typers={typers} />

          <div ref={listEndRef} className="h-0.5 shrink-0" />
        </div>

        {showScrollBottom ? (
          <button
            type="button"
            onClick={scrollToBottomSmooth}
            aria-label="Gulir ke pesan terbaru"
            className="wa-scroll-bottom-btn absolute bottom-20 right-5 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#18181D]/95 px-3 py-1.5 text-xs font-medium text-zinc-100 shadow-xl backdrop-blur-md transition hover:border-indigo-400/50 hover:bg-[#202028] cursor-pointer"
          >
            <ArrowDown className="h-3.5 w-3.5 text-indigo-400" />
            <span>Pesan terbaru</span>
          </button>
        ) : null}

        <MessageComposer
          cid={activeChannel.cid}
          placeholder={
            activeChannel.isGlobal
              ? 'Tulis pesan ke Obrolan Global...'
              : `Tulis pesan ke ${activeChannel.name}...`
          }
          autoFocus
        />
      </div>

      {activeThreadParent ? (
        <aside className="str-chat__thread" aria-label="Utas balasan">
          <div className="flex items-center justify-between border-b border-white/10 bg-[#121216] px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-zinc-100">Utas Balasan</h3>
              <p className="text-xs text-zinc-400">{activeChannel.name}</p>
            </div>
            <button
              type="button"
              onClick={() => openThread(null)}
              aria-label="Tutup utas"
              className="wa-action-btn inline-flex h-8 w-8 rounded-full"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="wa-message-list">
            <div className="mb-2 border-b border-white/10 pb-3">
              <MessageBubbleRow
                msg={activeThreadParent}
                isMine={activeThreadParent.user.id === me?.id}
                entranceMode="initial"
                showReplyActions={false}
              />
            </div>

            {threadMessages.map((reply) => {
              const isMine = reply.user.id === me?.id;
              const isLive = liveAnimatedIdsRef.current.has(reply.id);
              return (
                <MessageBubbleRow
                  key={reply.id}
                  msg={reply}
                  isMine={isMine}
                  entranceMode={isLive ? (isMine ? 'live-out' : 'live-in') : 'initial'}
                  showReplyActions={false}
                />
              );
            })}
            <div ref={threadEndRef} />
          </div>

          <MessageComposer
            cid={activeChannel.cid}
            parentId={activeThreadParent.id}
            placeholder="Tulis balasan di utas ini..."
            autoFocus
          />
        </aside>
      ) : null}
    </>
  );
};
