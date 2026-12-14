import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, initializeFirestore, type Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyAp-YxQ5HyC-7O-nSRi7Mno_ujEpq0YBwI',
  authDomain: 'zonastream-e78cc.firebaseapp.com',
  projectId: 'zonastream-e78cc',
  storageBucket: 'zonastream-e78cc.firebasestorage.app',
  messagingSenderId: '35345891763',
  appId: '1:35345891763:web:696d0bdbdebba3701dcbc6',
  measurementId: 'G-YYWWD9BZGS',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);

let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(app, {
    experimentalAutoDetectLongPolling: true,
  });
} catch {
  firestoreInstance = getFirestore(app);
}
export const db = firestoreInstance;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export default app;
