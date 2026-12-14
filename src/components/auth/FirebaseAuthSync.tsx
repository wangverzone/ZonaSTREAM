import { useEffect } from 'react';
import { getRedirectResult, onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/src/lib/firebase';
import { useAuthStore } from '@/src/store/layoutStore';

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
          setUser({
            id: fbUser.uid,
            email: fbUser.email || '',
            name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Penonton ZonaSTREAM',
            photoURL: fbUser.photoURL,
            emailVerified: fbUser.emailVerified,
            provider: isGoogle ? 'google' : 'password',
            createdAt: fbUser.metadata.creationTime,
          });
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
