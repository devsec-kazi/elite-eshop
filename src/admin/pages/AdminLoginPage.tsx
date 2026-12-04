import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  Timer,
  User as UserIcon,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  db,
  logoutUser,
  resetPasswordForEmail,
  sendVerificationEmailToUser,
  signInWithEmail,
  signInWithGoogle,
} from '../../lib/firebase';
import { useAdmin } from '../context/AdminContext';
import { BUSINESS_CONFIG } from '../../config/business';
import { IMG_HERO } from '../../data/seedCatalog';
import { AdminRole } from '../../types/store';

const LOCK_STORAGE_KEY = 'elite_admin_login_lock_v1';
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 60;

function resolveIdentifierToEmail(input: string): string {
  const normalized = input.trim().toLowerCase();
  if (normalized === 'elite') {
    return BUSINESS_CONFIG.adminEmail.toLowerCase();
  }
  return normalized;
}

function getFirebaseErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code || '');
  }
  if (err instanceof Error) return err.message;
  return '';
}

export const AdminLoginPage: React.FC = () => {
  const {
    firebaseUser,
    adminUser,
    authErrorNotice,
    clearAuthErrorNotice,
    recheckAuthUser,
    inactivityNotice,
    clearInactivityNotice,
    isDark,
  } = useAdmin();

  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Lockout tracking (5 failed attempts -> 60s countdown)
  const [failedAttempts, setFailedAttempts] = useState<number>(() => {
    try {
      const raw = sessionStorage.getItem(LOCK_STORAGE_KEY);
      if (!raw) return 0;
      const parsed = JSON.parse(raw) as { failedAttempts?: number };
      return Number(parsed.failedAttempts) || 0;
    } catch {
      return 0;
    }
  });
  const [lockUntilMs, setLockUntilMs] = useState<number>(() => {
    try {
      const raw = sessionStorage.getItem(LOCK_STORAGE_KEY);
      if (!raw) return 0;
      const parsed = JSON.parse(raw) as { lockUntilMs?: number };
      return Number(parsed.lockUntilMs) || 0;
    } catch {
      return 0;
    }
  });
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Email verification state
  const [sendingVerify, setSendingVerify] = useState(false);
  const [checkingVerify, setCheckingVerify] = useState(false);

  // Pending team invite state
  const [pendingInvite, setPendingInvite] = useState<{
    email: string;
    name: string;
    role: AdminRole;
  } | null>(null);

  const lockSecondsLeft =
    lockUntilMs > nowMs ? Math.ceil((lockUntilMs - nowMs) / 1000) : 0;

  useEffect(() => {
    if (lockUntilMs <= Date.now()) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= lockUntilMs) {
        setLockUntilMs(0);
        setFailedAttempts(0);
        try {
          sessionStorage.removeItem(LOCK_STORAGE_KEY);
        } catch {
          // Ignore
        }
        window.clearInterval(id);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [lockUntilMs]);

  useEffect(() => {
    try {
      if (failedAttempts === 0 && lockUntilMs === 0) {
        sessionStorage.removeItem(LOCK_STORAGE_KEY);
      } else {
        sessionStorage.setItem(
          LOCK_STORAGE_KEY,
          JSON.stringify({ failedAttempts, lockUntilMs })
        );
      }
    } catch {
      // Ignore storage error
    }
  }, [failedAttempts, lockUntilMs]);

  // Check if a signed-in non-admin user has an owner-issued invite waiting
  useEffect(() => {
    async function checkInvite() {
      if (!firebaseUser?.email || adminUser) {
        setPendingInvite(null);
        return;
      }
      try {
        const emailKey = firebaseUser.email.toLowerCase();
        const snap = await getDoc(doc(db, 'adminInvites', emailKey));
        if (snap.exists()) {
          const d = snap.data();
          setPendingInvite({
            email: d.email as string,
            name: d.name as string,
            role: d.role as AdminRole,
          });
        } else {
          setPendingInvite(null);
        }
      } catch {
        setPendingInvite(null);
      }
    }
    void checkInvite();
  }, [firebaseUser, adminUser]);

  const clearFeedback = () => {
    setErrorMsg(null);
    setInfoMsg(null);
    clearInactivityNotice();
    clearAuthErrorNotice();
  };

  const recordFailedAttempt = () => {
    const nextCount = failedAttempts + 1;
    if (nextCount >= MAX_FAILED_ATTEMPTS) {
      const until = Date.now() + LOCKOUT_SECONDS * 1000;
      setFailedAttempts(0);
      setLockUntilMs(until);
      setNowMs(Date.now());
    } else {
      setFailedAttempts(nextCount);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || lockSecondsLeft > 0) return;

    clearFeedback();
    const resolvedEmail = resolveIdentifierToEmail(identifier);
    if (!resolvedEmail || !password) {
      setErrorMsg('Wrong username or password');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmail(resolvedEmail, password);
      setFailedAttempts(0);
      setLockUntilMs(0);
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      if (code.includes('auth/too-many-requests')) {
        setErrorMsg('Too many attempts, try again in a few minutes');
      } else if (code.includes('auth/operation-not-allowed')) {
        setErrorMsg(
          'Email/Password sign-in must be enabled in Firebase Console -> Authentication -> Sign-in method.'
        );
      } else {
        recordFailedAttempt();
        setErrorMsg('Wrong username or password');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    clearFeedback();

    const resolvedEmail = resolveIdentifierToEmail(identifier);
    if (!resolvedEmail || !resolvedEmail.includes('@')) {
      setErrorMsg('Enter your username or email address first.');
      return;
    }

    setSubmitting(true);
    try {
      await resetPasswordForEmail(resolvedEmail);
      setInfoMsg(
        `Password reset link sent to ${resolvedEmail}. Check your inbox and spam folder.`
      );
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      if (code.includes('auth/too-many-requests')) {
        setErrorMsg('Too many attempts, try again in a few minutes');
      } else {
        // Keep generic privacy-preserving feedback
        setInfoMsg(
          'If an administrator account matches that address, a password reset email has been sent.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (submitting) return;
    clearFeedback();
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      if (code.includes('auth/popup-closed-by-user')) {
        setErrorMsg('Google sign-in popup was closed before completing.');
      } else if (code.includes('auth/too-many-requests')) {
        setErrorMsg('Too many attempts, try again in a few minutes');
      } else {
        setErrorMsg('Google sign-in failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendVerification = async () => {
    if (!firebaseUser || sendingVerify) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setSendingVerify(true);
    try {
      await sendVerificationEmailToUser(firebaseUser);
      setInfoMsg(
        `Verification email sent to ${firebaseUser.email}. Open the link in your inbox, then click "I have verified, continue".`
      );
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      if (code.includes('auth/too-many-requests')) {
        setErrorMsg('Too many attempts, try again in a few minutes');
      } else {
        setErrorMsg('Could not send verification email right now. Try again shortly.');
      }
    } finally {
      setSendingVerify(false);
    }
  };

  const handleCheckVerified = async () => {
    if (checkingVerify) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setCheckingVerify(true);
    try {
      const ok = await recheckAuthUser();
      if (!ok) {
        setErrorMsg(
          'Your email is not verified yet. Please click the verification link in your inbox first.'
        );
      }
    } catch {
      setErrorMsg('Could not verify your status. Please try again.');
    } finally {
      setCheckingVerify(false);
    }
  };

  const handleClaimInvite = async () => {
    if (!firebaseUser || !pendingInvite) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'admins', firebaseUser.uid), {
        uid: firebaseUser.uid,
        email: pendingInvite.email,
        name: firebaseUser.displayName || pendingInvite.name,
        role: pendingInvite.role,
        active: true,
        createdAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'adminInvites', pendingInvite.email.toLowerCase()));
      await batch.commit();
      await recheckAuthUser();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not activate invited role.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const displayedError = errorMsg || authErrorNotice;
  const needsEmailVerification = Boolean(
    firebaseUser && !adminUser && !firebaseUser.emailVerified && !pendingInvite
  );

  return (
    <div className={isDark ? 'dark' : ''}>
      <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#f7f8fc] dark:bg-[#05070f] text-[#0b1630] dark:text-slate-100">
        {/* Left Brand Showcase */}
        <div className="relative hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-[#0b1630] via-[#081024] to-[#05070f] text-white overflow-hidden">
          <img
            src={IMG_HERO}
            alt="Elite Convocation Regalia"
            className="absolute inset-0 w-full h-full object-cover opacity-30 mix-blend-luminosity"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#05070f] via-[#0b1630]/80 to-[#0b1630]/60" />

          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#d4af37] to-[#f5d77a] text-[#0b1630] flex items-center justify-center shadow-lg">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <div className="font-serif text-xl font-semibold tracking-tight">
                  Elite Convocation
                </div>
                <div className="text-xs text-[#f5d77a]/90">Executive Store Console</div>
              </div>
            </div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Storefront</span>
            </Link>
          </div>

          <div className="relative z-10 max-w-md space-y-5">
            <h1 className="font-serif text-4xl leading-tight font-semibold [text-wrap:balance]">
              Tailored operations for Bangladesh’s graduation ceremonies.
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Manage gowns, mortarboard rentals, refundable deposits, bKash and Nagad verification,
              and university bulk quotes from a unified command center.
            </p>
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/10 text-xs">
              <div>
                <div className="font-serif text-xl text-[#f5d77a] tabular-nums">64</div>
                <div className="text-slate-400">Districts covered</div>
              </div>
              <div>
                <div className="font-serif text-xl text-[#f5d77a] tabular-nums">Buy & Rent</div>
                <div className="text-slate-400">Dual inventory</div>
              </div>
              <div>
                <div className="font-serif text-xl text-[#f5d77a] tabular-nums">RBAC</div>
                <div className="text-slate-400">Owner · Manager · Staff</div>
              </div>
            </div>
          </div>

          <div className="relative z-10 text-xs text-slate-400">
            Elite Business Group · Founded by Kazi Ashrafuzzaman
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="flex items-center justify-center p-5 sm:p-10">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="w-full max-w-md bg-white/85 dark:bg-[#0b1630]/85 backdrop-blur-xl border border-black/10 dark:border-white/10 rounded-[20px] p-6 sm:p-9 shadow-xl space-y-6"
          >
            {/* Mobile Brand Header */}
            <div className="flex items-center justify-between lg:hidden">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#d4af37] to-[#f5d77a] text-[#0b1630] flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <span className="font-serif text-lg font-semibold">Elite Convocation</span>
              </div>
              <Link
                to="/"
                className="text-xs text-slate-500 hover:text-[#0b1630] dark:hover:text-white"
              >
                Storefront
              </Link>
            </div>

            {inactivityNotice && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{inactivityNotice}</span>
              </div>
            )}

            {/* Case 1: Invited Team Member Activation */}
            {firebaseUser && !adminUser && pendingInvite ? (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <h2 className="font-serif text-2xl font-semibold">Accept Team Invitation</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Signed in as <span className="font-medium">{firebaseUser.email}</span>.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-[#d4af37]/40 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <ShieldCheck className="w-4 h-4 text-[#d4af37]" />
                    <span className="capitalize">{pendingInvite.role} access ready</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    You have been invited as {pendingInvite.role}. Activate your access to enter
                    the admin console.
                  </p>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleClaimInvite()}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#0b1630] text-sm font-semibold hover:opacity-95 disabled:opacity-50"
                  >
                    {submitting ? 'Activating...' : 'Activate Admin Access'}
                  </button>
                </div>

                {displayedError && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                    {displayedError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void logoutUser()}
                  className="w-full py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5"
                >
                  Sign out and switch account
                </button>
              </div>
            ) : needsEmailVerification && firebaseUser ? (
              /* Case 2: Email Verification Required Screen */
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-[#9e7822] dark:text-[#f5d77a] flex items-center justify-center mb-3">
                    <Mail className="w-5 h-5" />
                  </div>
                  <h2 className="font-serif text-2xl font-semibold">Verify your email</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Security rules require a verified email before opening the store console. Verify{' '}
                    <span className="font-semibold text-[#0b1630] dark:text-white">
                      {firebaseUser.email}
                    </span>{' '}
                    to continue.
                  </p>
                </div>

                {displayedError && (
                  <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{displayedError}</span>
                  </div>
                )}

                {infoMsg && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={sendingVerify}
                    onClick={() => void handleSendVerification()}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#0b1630] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {sendingVerify ? 'Sending verification email...' : 'Send verification email'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={checkingVerify}
                    onClick={() => void handleCheckVerified()}
                    className="w-full py-3 rounded-xl bg-[#0b1630] dark:bg-white/10 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-4 h-4 ${checkingVerify ? 'animate-spin' : ''}`} />
                    <span>{checkingVerify ? 'Checking status...' : 'I have verified, continue'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    clearFeedback();
                    void logoutUser();
                  }}
                  className="w-full py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5"
                >
                  Sign out and use a different account
                </button>
              </div>
            ) : (
              /* Case 3: Username / Email & Password Login + Forgot Password */
              <>
                <div className="space-y-1.5">
                  <h2 className="font-serif text-2xl font-semibold">
                    {mode === 'forgot' ? 'Reset password' : 'Admin Sign in'}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {mode === 'forgot'
                      ? 'Enter your username or email to receive a reset link.'
                      : 'Sign in with your administrator username or email.'}
                  </p>
                </div>

                {displayedError && (
                  <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{displayedError}</span>
                  </div>
                )}

                {lockSecondsLeft > 0 && (
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2.5">
                    <Timer className="w-4 h-4 shrink-0" />
                    <span className="tabular-nums font-medium">
                      Sign-in paused after 5 failed attempts. Try again in {lockSecondsLeft}s.
                    </span>
                  </div>
                )}

                {infoMsg && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                {mode === 'login' ? (
                  <form onSubmit={handleSignIn} className="space-y-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="admin-identifier"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        Username or email
                      </label>
                      <div className="relative">
                        <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="admin-identifier"
                          name="username"
                          type="text"
                          inputMode="email"
                          autoComplete="username"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          required
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="elite or staff@email.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#d4af37]/50"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="admin-password"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            clearFeedback();
                            setMode('forgot');
                          }}
                          className="text-xs font-medium text-[#9e7822] dark:text-[#f5d77a] hover:underline"
                        >
                          Forgot password
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="admin-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#d4af37]/50"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || lockSecondsLeft > 0}
                      className="w-full py-3 rounded-xl bg-[#0b1630] dark:bg-gradient-to-r dark:from-[#d4af37] dark:to-[#f5d77a] text-white dark:text-[#0b1630] text-sm font-semibold hover:opacity-95 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed tabular-nums"
                    >
                      {lockSecondsLeft > 0
                        ? `Locked (${lockSecondsLeft}s)`
                        : submitting
                        ? 'Signing in...'
                        : 'Sign in'}
                    </button>

                    <div className="relative py-1">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-black/10 dark:border-white/10" />
                      </div>
                      <div className="relative flex justify-center text-xs">
                        <span className="px-3 bg-white dark:bg-[#0b1630] text-slate-400">or</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleGoogleLogin()}
                      className="w-full py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-sm font-medium hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors disabled:opacity-50"
                    >
                      Sign in with Google
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleResetPassword} className="space-y-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="reset-identifier"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        Username or email
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="reset-identifier"
                          name="username"
                          type="text"
                          inputMode="email"
                          autoComplete="username"
                          autoCapitalize="none"
                          required
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="elite or staff@email.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#d4af37]/50"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 rounded-xl bg-[#0b1630] dark:bg-gradient-to-r dark:from-[#d4af37] dark:to-[#f5d77a] text-white dark:text-[#0b1630] text-sm font-semibold disabled:opacity-50"
                    >
                      {submitting ? 'Sending reset link...' : 'Send password reset link'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        clearFeedback();
                        setMode('login');
                      }}
                      className="w-full text-xs text-slate-500 hover:text-[#0b1630] dark:hover:text-white"
                    >
                      Back to sign in
                    </button>
                  </form>
                )}
              </>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
};
