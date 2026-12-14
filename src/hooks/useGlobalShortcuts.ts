import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { pickRandomTitle } from '@/src/services/randomTitle';

export const SHORTCUT_EVENTS = {
  TOGGLE_SHORTCUTS_MODAL: 'zonastream:toggle-shortcuts',
  FOCUS_SEARCH: 'zonastream:focus-search',
  TOGGLE_THEATER: 'zonastream:toggle-theater',
  TOGGLE_LIGHTS: 'zonastream:toggle-lights',
  NEXT_EPISODE: 'zonastream:next-episode',
  PREV_EPISODE: 'zonastream:prev-episode',
  CLOSE_OVERLAYS: 'zonastream:close-overlays',
} as const;

export function dispatchShortcutEvent(name: string) {
  window.dispatchEvent(new CustomEvent(name));
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

export function useGlobalShortcuts(onToggleModal: () => void) {
  const navigate = useNavigate();

  useEffect(() => {
    let randomBusy = false;

    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Escape') {
        dispatchShortcutEvent(SHORTCUT_EVENTS.CLOSE_OVERLAYS);
        return;
      }

      if (isTypingTarget(e.target)) return;

      // Shift + ? -> Buka/tutup jendela Pintasan Keyboard
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        onToggleModal();
        return;
      }

      // / -> Fokus kotak pencarian
      if (e.key === '/' && !e.shiftKey) {
        e.preventDefault();
        dispatchShortcutEvent(SHORTCUT_EVENTS.FOCUS_SEARCH);
        return;
      }

      // Shift + N -> Episode berikutnya
      if (e.shiftKey && (e.key === 'N' || e.key === 'n')) {
        e.preventDefault();
        dispatchShortcutEvent(SHORTCUT_EVENTS.NEXT_EPISODE);
        return;
      }

      // Shift + P -> Episode sebelumnya
      if (e.shiftKey && (e.key === 'P' || e.key === 'p')) {
        e.preventDefault();
        dispatchShortcutEvent(SHORTCUT_EVENTS.PREV_EPISODE);
        return;
      }

      // Shift + R -> Pilih tayangan acak
      if (e.shiftKey && (e.key === 'R' || e.key === 'r')) {
        e.preventDefault();
        if (randomBusy) return;
        randomBusy = true;
        try {
          const picked = await pickRandomTitle();
          if (picked) {
            navigate(picked.route);
          } else {
            toast.error('Gagal memilih tayangan acak. Coba lagi sebentar.');
          }
        } finally {
          randomBusy = false;
        }
        return;
      }

      // T -> Mode Teater
      if (!e.shiftKey && (e.key === 't' || e.key === 'T')) {
        dispatchShortcutEvent(SHORTCUT_EVENTS.TOGGLE_THEATER);
        return;
      }

      // L -> Lampu Redup
      if (!e.shiftKey && (e.key === 'l' || e.key === 'L')) {
        dispatchShortcutEvent(SHORTCUT_EVENTS.TOGGLE_LIGHTS);
      }
    };

    const handleCustomToggle = () => onToggleModal();

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener(SHORTCUT_EVENTS.TOGGLE_SHORTCUTS_MODAL, handleCustomToggle);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener(SHORTCUT_EVENTS.TOGGLE_SHORTCUTS_MODAL, handleCustomToggle);
    };
  }, [navigate, onToggleModal]);
}
