import { useEffect } from 'react';
import { getRedirectResult, onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/src/lib/firebase';
import { useAuthStore } from '@/src/store/layoutStore';
import { changeLanguage } from '@/src/i18n';
import {
  isSupportedLanguage,
  readStoredProfileAvatar,
  writeStoredProfileAvatar,
  writeStoredProfileUsername,
} from '@/src/utils/profilePreferences';

export function FirebaseAuthSync() {
  const setUser = useAuthStore((s) => s.setUser);
  const setAuthReady = useAuthStore((s) => s.setAuthReady);

  useEffect(() => {
    let resolved = false;
    const safetyTimer = window.setTimeout(() => {
      if (!resolved) {
        resolved = true;
        setAuthReady(true);
      }
    }, 2500);

    void getRedirectResult(auth).catch(() => {});

    const unsubscribe = onAuthStateChanged(
      auth,
      (fbUser) => {
        resolved = true;
        window.clearTimeout(safetyTimer);
        if (fbUser) {
          const isGoogle = fbUser.providerData.some((p) => p.providerId === 'google.com');
          const storedAvatar = readStoredProfileAvatar(fbUser.uid);
          const resolvedPhoto =
            storedAvatar !== null ? storedAvatar || null : fbUser.photoURL || null;

          const baseUser = {
            id: fbUser.uid,
            email: fbUser.email || '',
            name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Penonton ZonaSTREAM',
            photoURL: resolvedPhoto,
            emailVerified: fbUser.emailVerified,
            provider: (isGoogle ? 'google' : 'password') as 'google' | 'password',
            createdAt: fbUser.metadata.creationTime,
          };

          setUser(baseUser);

          // Sinkronkan profil & preferensi bahasa lintas perangkat dari Firestore bila tersedia
          void getDoc(doc(db, 'chat_users', fbUser.uid))
            .then((snap) => {
              if (!snap.exists()) return;
              const data = snap.data() as {
                name?: string;
                image?: string;
                username?: string;
                preferredLanguage?: string;
              };
              const latestState = useAuthStore.getState();
              if (!latestState.user || latestState.user.id !== fbUser.uid) return;

              const nextName =
                typeof data.name === 'string' && data.name.trim().length >= 2
                  ? data.name.trim()
                  : latestState.user.name;

              const nextPhoto =
                typeof data.image === 'string' && data.image.trim()
                  ? data.image.trim()
                  : latestState.user.photoURL;

              if (typeof data.image === 'string' && data.image.trim() && storedAvatar === null) {
                writeStoredProfileAvatar(fbUser.uid, data.image.trim());
              }
              if (typeof data.username === 'string' && data.username.trim()) {
                writeStoredProfileUsername(fbUser.uid, data.username.trim());
              }

              if (
                nextName !== latestState.user.name ||
                nextPhoto !== latestState.user.photoURL
              ) {
                setUser({
                  ...latestState.user,
                  name: nextName,
                  photoURL: nextPhoto,
                });
              }

              const hasLocalLang =
                typeof window !== 'undefined' && Boolean(localStorage.getItem('zonastream-lang'));
              if (
                !hasLocalLang &&
                typeof data.preferredLanguage === 'string' &&
                isSupportedLanguage(data.preferredLanguage)
              ) {
                changeLanguage(data.preferredLanguage);
              }
            })
            .catch(() => {});
        } else {
          setUser(null);
        }
        setAuthReady(true);
      },
      () => {
        resolved = true;
        window.clearTimeout(safetyTimer);
        setAuthReady(true);
      },
    );
    return () => {
      window.clearTimeout(safetyTimer);
      unsubscribe();
    };
  }, [setUser, setAuthReady]);

  return null;
}

export default FirebaseAuthSync;
