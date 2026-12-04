import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, logoutUser } from '../../lib/firebase';
import { AdminOrder, AdminRole, AdminUser } from '../../types/store';
import { BUSINESS_CONFIG } from '../../config/business';
import { logActivity } from '../services/adminFirestore';

export type AdminModuleKey =
  | 'dashboard'
  | 'orders'
  | 'rentals'
  | 'products'
  | 'categories'
  | 'banners'
  | 'inventory'
  | 'customers'
  | 'quotes'
  | 'coupons'
  | 'reviews'
  | 'reports'
  | 'settings';

interface AdminContextValue {
  firebaseUser: User | null;
  adminUser: AdminUser | null;
  adminRole: AdminRole | null;
  authChecking: boolean;
  needsOwnerBootstrap: boolean;
  refreshBootstrapStatus: () => Promise<void>;
  recheckAuthUser: () => Promise<boolean>;
  authErrorNotice: string | null;
  clearAuthErrorNotice: () => void;
  inactivityNotice: string | null;
  clearInactivityNotice: () => void;
  isDark: boolean;
  toggleTheme: () => void;
  canAccess: (module: AdminModuleKey) => boolean;
  livePendingOrders: AdminOrder[];
  toast: { id: number; message: string; type: 'success' | 'error' } | null;
  notify: (message: string, type?: 'success' | 'error') => void;
  recordAudit: (action: string, targetType: string, targetId: string, summary: string) => void;
  signOutAdmin: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | undefined>(undefined);

const THEME_KEY = 'elite_admin_theme_v1';
const INACTIVITY_LIMIT_MS = 2 * 60 * 60 * 1000; // 2 hours

export const AdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [needsOwnerBootstrap, setNeedsOwnerBootstrap] = useState(false);
  const [authErrorNotice, setAuthErrorNotice] = useState<string | null>(null);
  const [inactivityNotice, setInactivityNotice] = useState<string | null>(null);
  const [livePendingOrders, setLivePendingOrders] = useState<AdminOrder[]>([]);
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    type: 'success' | 'error';
  } | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3400);
  }, []);

  const refreshBootstrapStatus = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'settings', 'adminBootstrap'));
      setNeedsOwnerBootstrap(!snap.exists());
    } catch {
      setNeedsOwnerBootstrap(false);
    }
  }, []);

  useEffect(() => {
    void refreshBootstrapStatus();
  }, [refreshBootstrapStatus]);

  const evaluateUser = useCallback(
    async (user: User | null): Promise<boolean> => {
      setFirebaseUser(user);
      if (!user) {
        setAdminUser(null);
        setAuthChecking(false);
        return false;
      }

      const emailLower = (user.email || '').toLowerCase();
      const isOwnerEmail = emailLower === BUSINESS_CONFIG.adminEmail.toLowerCase();

      try {
        if (isOwnerEmail) {
          // Owner Firestore rules require email_verified == true
          if (!user.emailVerified) {
            setAdminUser(null);
            setAuthChecking(false);
            return false;
          }

          const [adminSnap, bootstrapSnap] = await Promise.all([
            getDoc(doc(db, 'admins', user.uid)),
            getDoc(doc(db, 'settings', 'adminBootstrap')),
          ]);

          const ownerRecord: AdminUser = {
            uid: user.uid,
            email: emailLower,
            name: user.displayName || 'Store Owner',
            role: 'owner',
            active: true,
          };

          if (!bootstrapSnap.exists()) {
            const batch = writeBatch(db);
            batch.set(doc(db, 'admins', user.uid), {
              ...ownerRecord,
              createdAt: serverTimestamp(),
            });
            batch.set(doc(db, 'settings', 'adminBootstrap'), {
              initialized: true,
              ownerUid: user.uid,
              createdAt: serverTimestamp(),
            });
            await batch.commit();
            setNeedsOwnerBootstrap(false);
            setAdminUser(ownerRecord);
            return true;
          }

          if (adminSnap.exists()) {
            const data = adminSnap.data() as AdminUser;
            if (data.active !== false) {
              setAdminUser(data);
              return true;
            }
          } else {
            await setDoc(doc(db, 'admins', user.uid), {
              ...ownerRecord,
              createdAt: serverTimestamp(),
            });
          }

          setAdminUser(ownerRecord);
          return true;
        }

        // Non-owner user: check admins collection or pending invite
        const snap = await getDoc(doc(db, 'admins', user.uid));
        if (snap.exists()) {
          const data = snap.data() as AdminUser;
          if (data.active !== false) {
            if (!user.emailVerified) {
              setAdminUser(null);
              return false;
            }
            setAdminUser(data);
            return true;
          }
        }

        // Check if invited via adminInvites/{email}
        if (emailLower) {
          try {
            const inviteSnap = await getDoc(doc(db, 'adminInvites', emailLower));
            if (inviteSnap.exists()) {
              // Stay signed in on AdminLoginPage so they can verify/claim invite
              setAdminUser(null);
              return false;
            }
          } catch {
            // Fall through to unauthorized sign-out
          }
        }

        // Not in admins collection and not the owner email -> sign out
        setAdminUser(null);
        setAuthErrorNotice('This account has no admin access');
        await logoutUser();
        return false;
      } catch {
        setAdminUser(null);
        return false;
      } finally {
        setAuthChecking(false);
      }
    },
    []
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      void evaluateUser(user);
    });
    return () => unsub();
  }, [evaluateUser]);

  const recheckAuthUser = useCallback(async (): Promise<boolean> => {
    const curr = auth.currentUser;
    if (!curr) {
      setFirebaseUser(null);
      setAdminUser(null);
      return false;
    }
    await curr.reload();
    await curr.getIdToken(true);
    const refreshed = auth.currentUser;
    return evaluateUser(refreshed);
  }, [evaluateUser]);

  // 2-hour inactivity auto logout
  useEffect(() => {
    if (!adminUser) return;
    let timerId: number;

    const resetTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(async () => {
        await logoutUser();
        setInactivityNotice('You were signed out automatically after 2 hours of inactivity.');
      }, INACTIVITY_LIMIT_MS);
    };

    const events = ['mousemove', 'keydown', 'pointerdown', 'scroll', 'touchstart'];
    let lastTick = 0;
    const onActivity = () => {
      const now = Date.now();
      if (now - lastTick > 10000) {
        lastTick = now;
        resetTimer();
      }
    };

    resetTimer();
    events.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));
    return () => {
      window.clearTimeout(timerId);
      events.forEach((ev) => window.removeEventListener(ev, onActivity));
    };
  }, [adminUser]);

  // Real-time listener ONLY for pending orders / notifications
  useEffect(() => {
    if (!adminUser) {
      setLivePendingOrders([]);
      return;
    }
    const q = query(
      collection(db, 'orders'),
      where('status', '==', 'pending'),
      orderBy('createdAt', 'desc'),
      limit(15)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setLivePendingOrders(snap.docs.map((d) => d.data() as AdminOrder));
      },
      () => {
        setLivePendingOrders([]);
      }
    );
    return () => unsub();
  }, [adminUser]);

  const adminRole = adminUser?.role ?? null;

  const canAccess = useCallback(
    (module: AdminModuleKey): boolean => {
      if (!adminRole) return false;
      if (adminRole === 'owner') return true;
      if (adminRole === 'manager') return module !== 'settings';
      if (adminRole === 'staff') {
        return module === 'dashboard' || module === 'orders' || module === 'rentals';
      }
      return false;
    },
    [adminRole]
  );

  const recordAudit = useCallback(
    (action: string, targetType: string, targetId: string, summary: string) => {
      if (!adminUser) return;
      void logActivity({
        actorUid: adminUser.uid,
        actorEmail: adminUser.email,
        actorRole: adminUser.role,
        action,
        targetType,
        targetId,
        summary,
      });
    },
    [adminUser]
  );

  const signOutAdmin = async () => {
    await logoutUser();
  };

  return (
    <AdminContext.Provider
      value={{
        firebaseUser,
        adminUser,
        adminRole,
        authChecking,
        needsOwnerBootstrap,
        refreshBootstrapStatus,
        recheckAuthUser,
        authErrorNotice,
        clearAuthErrorNotice: () => setAuthErrorNotice(null),
        inactivityNotice,
        clearInactivityNotice: () => setInactivityNotice(null),
        isDark,
        toggleTheme,
        canAccess,
        livePendingOrders,
        toast,
        notify,
        recordAudit,
        signOutAdmin,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
};

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used inside AdminProvider');
  return ctx;
}
