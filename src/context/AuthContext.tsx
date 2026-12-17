import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, signOut } from '../lib/firebase';
import { updateOnlinePresence } from '../lib/firestoreService';
import { syncUserDecorations } from '../lib/storeCatalog';
import type { PublicProfile, UserPrivate } from '../types/yari';

const BOOTSTRAP_ADMIN_EMAIL = 'pujans305@gmail.com';

interface AuthContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  profileReady: boolean;
  publicProfile: PublicProfile | null;
  userPrivate: UserPrivate | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);
  const [userPrivate, setUserPrivate] = useState<UserPrivate | null>(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setPublicProfile(null);
        setUserPrivate(null);
        setIsAdminDoc(false);
        setProfileReady(true);
      }
    });
    return unsub;
  }, []);

  const uid = firebaseUser?.uid || null;

  useEffect(() => {
    if (!authReady || !uid) return;
    setProfileReady(false);

    let gotPublic = false;
    let gotPrivate = false;
    const checkReady = () => {
      if (gotPublic && gotPrivate) {
        setProfileReady(true);
      }
    };

    const unsubPublic = onSnapshot(
      doc(db, 'public_profiles', uid),
      (snap) => {
        const prof = snap.exists() ? (snap.data() as PublicProfile) : null;
        if (prof) syncUserDecorations(prof);
        setPublicProfile(prof);
        gotPublic = true;
        checkReady();
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `public_profiles/${uid}`);
      }
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'user_private', uid),
      (snap) => {
        setUserPrivate(snap.exists() ? (snap.data() as UserPrivate) : null);
        gotPrivate = true;
        checkReady();
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `user_private/${uid}`);
      }
    );

    void getDoc(doc(db, 'admins', uid))
      .then((snap) => setIsAdminDoc(snap.exists()))
      .catch(() => setIsAdminDoc(false));

    return () => {
      unsubPublic();
      unsubPrivate();
    };
  }, [authReady, uid]);

  const isBootstrappedAdmin = Boolean(
    firebaseUser?.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && firebaseUser?.emailVerified
  );

  const isSuperAdmin = isBootstrappedAdmin;

  const isAdmin =
    isBootstrappedAdmin ||
    isAdminDoc ||
    publicProfile?.globalRole === 'admin' ||
    publicProfile?.globalRole === 'moderator';

  const logout = async () => {
    if (uid && publicProfile) {
      if (publicProfile.currentRoomId) {
        try {
          const { leaveVoiceRoom } = await import('../lib/firestoreService');
          await leaveVoiceRoom(publicProfile.currentRoomId, uid, null, false, true);
        } catch {
          // Best-effort cleanup
        }
      }
      await updateOnlinePresence(uid, false, '');
    }
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        authReady,
        profileReady,
        publicProfile,
        userPrivate,
        isAdmin,
        isSuperAdmin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
