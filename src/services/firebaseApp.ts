import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

export interface FirebaseHandles {
  auth: Auth;
  db: Firestore;
}

let cachedHandles: FirebaseHandles | null = null;

export function getOrInitFirebase(config: FirebaseOptions): FirebaseHandles {
  if (cachedHandles) return cachedHandles;

  const app = getApps().length > 0 ? getApp() : initializeApp(config);
  const auth = getAuth(app);

  let db: Firestore;
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    db = getFirestore(app);
  }

  cachedHandles = { auth, db };
  return cachedHandles;
}
