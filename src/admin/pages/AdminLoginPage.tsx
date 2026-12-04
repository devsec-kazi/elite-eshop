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
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import {
  db,
  logoutUser,
  registerAdminWithEmail,
  resetPasswordForEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../../lib/firebase';
import { useAdmin } from '../context/AdminContext';
import { IMG_HERO } from '../../data/seedCatalog';
import { AdminRole } from '../../types/store';

export const AdminLoginPage: React.FC = () => {
  const {
    firebaseUser,
    adminUser,
    needsOwnerBootstrap,
    refreshBootstrapStatus,
    inactivityNotice,
    clearInactivityNotice,
    isDark,
  } = useAdmin();

  const [mode, setMode] = useState<'login' | 'bootstrap' | 'forgot'>(
    needsOwnerBootstrap ? 'bootstrap' : 'login'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [pendingInvite, setPendingInvite] = useState<{
    email: string;
    name: string;
    role: AdminRole;
  } | null>(null);

  useEffect(() => {
    if (needsOwnerBootstrap) setMode('bootstrap');
    else if (mode === 'bootstrap') setMode('login');
  }, [needsOwnerBootstrap]);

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
        }
      } catch {
        setPendingInvite(null);
      }
    }
    void checkInvite();
  }, [firebaseUser, adminUser]);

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
      window.location.reload();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not activate invited role.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    clearInactivityNotice();

    if (name.trim().length < 2) {
      setErrorMsg('Please enter the owner full name.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Use a strong password of at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const cred = await registerAdminWithEmail(email.trim().toLowerCase(), password, name.trim());
      const batch = writeBatch(db);
      batch.set(doc(db, 'admins', cred.user.uid), {
        uid: cred.user.uid,
        email: cred.user.email || email.trim().toLowerCase(),
        name: name.trim(),
        role: 'owner',
        active: true,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'settings', 'adminBootstrap'), {
        initialized: true,
        ownerUid: cred.user.uid,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      await refreshBootstrapStatus();
      window.location.reload();
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Could not create owner account.';
      if (raw.includes('auth/operation-not-allowed')) {
        setErrorMsg(
          'Email/Password sign-in is not enabled yet in Firebase Authentication. Enable it in Firebase Console -> Authentication -> Sign-in method, or sign in with Google below.'
        );
      } else if (raw.includes('auth/email-already-in-use')) {
        setErrorMsg('An account with this email already exists. Switch to Sign in instead.');
      } else {
        setErrorMsg(raw);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    clearInactivityNotice();
    setSubmitting(true);
    try {
      await signInWithEmail(email.trim().toLowerCase(), password);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Sign-in failed.';
      if (raw.includes('auth/operation-not-allowed')) {
        setErrorMsg(
          'Email/Password sign-in must be enabled in Firebase Console -> Authentication -> Sign-in method.'
        );
      } else if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
        setErrorMsg('Incorrect email or password. Please check and try again.');
      } else {
        setErrorMsg(raw);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg('Enter your administrator email address first.');
      return;
    }
    setSubmitting(true);
    try {
      await resetPasswordForEmail(email.trim().toLowerCase());
      setInfoMsg('Password reset link sent. Check your inbox and spam folder.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    clearInactivityNotice();
    setSubmitting(true);
    try {
      const cred = await signInWithGoogle();
      // If first run bootstrap via Google
      if (needsOwnerBootstrap && cred.user.email) {
        const bootstrapSnap = await getDoc(doc(db, 'settings', 'adminBootstrap'));
        if (!bootstrapSnap.exists()) {
          const batch = writeBatch(db);
          batch.set(doc(db, 'admins', cred.user.uid), {
            uid: cred.user.uid,
            email: cred.user.email.toLowerCase(),
            name: cred.user.displayName || 'Store Owner',
            role: 'owner',
            active: true,
            createdAt: serverTimestamp(),
          });
          batch.set(doc(db, 'settings', 'adminBootstrap'), {
            initialized: true,
            ownerUid: cred.user.uid,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
          await refreshBootstrapStatus();
          window.location.reload();
        }
      } else if (cred.user.email) {
        // Also ensure eliteconvocation@gmail.com can self-create if needed
        const existingAdmin = await getDoc(doc(db, 'admins', cred.user.uid));
        if (!existingAdmin.exists()) {
          const inviteSnap = await getDoc(doc(db, 'adminInvites', cred.user.email.toLowerCase()));
          if (inviteSnap.exists()) {
            const d = inviteSnap.data();
            const batch = writeBatch(db);
            batch.set(doc(db, 'admins', cred.user.uid), {
              uid: cred.user.uid,
              email: cred.user.email.toLowerCase(),
              name: cred.user.displayName || (d.name as string) || 'Team Member',
              role: d.role,
              active: true,
              createdAt: serverTimestamp(),
            });
            batch.delete(doc(db, 'adminInvites', cred.user.email.toLowerCase()));
            await batch.commit();
            window.location.reload();
          } else {
            // Check fallback setDoc if allowed
            try {
              await setDoc(doc(db, 'admins', cred.user.uid), {
                uid: cred.user.uid,
                email: cred.user.email.toLowerCase(),
                name: cred.user.displayName || 'Owner',
                role: 'owner',
                active: true,
                createdAt: serverTimestamp(),
              });
              window.location.reload();
            } catch {
              // Ignored for non-owner users
            }
          }
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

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
        <div className="flex items-center justify-center p-6 sm:p-10">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="w-full max-w-md bg-white/85 dark:bg-[#0b1630]/85 backdrop-blur-xl border border-black/10 dark:border-white/10 rounded-[20px] p-7 sm:p-9 shadow-xl space-y-6"
          >
            <div className="flex items-center justify-between lg:hidden">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#d4af37] to-[#f5d77a] text-[#0b1630] flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <span className="font-serif text-lg font-semibold">Elite Convocation</span>
              </div>
              <Link to="/" className="text-xs text-slate-500 hover:text-[#0b1630] dark:hover:text-white">
                Storefront
              </Link>
            </div>

            {inactivityNotice && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{inactivityNotice}</span>
              </div>
            )}

            {/* Authenticated non-admin notice */}
            {firebaseUser && !adminUser ? (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <h2 className="font-serif text-2xl font-semibold">
                    {pendingInvite ? 'Accept Team Invitation' : 'Access Restricted'}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Signed in as <span className="font-medium">{firebaseUser.email}</span>.
                  </p>
                </div>

                {pendingInvite ? (
                  <div className="p-4 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-[#d4af37]/40 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <ShieldCheck className="w-4 h-4 text-[#d4af37]" />
                      <span className="capitalize">{pendingInvite.role} access ready</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      You have been invited as {pendingInvite.role}. Activate your access to enter the console.
                    </p>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleClaimInvite()}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#0b1630] text-sm font-semibold hover:opacity-95"
                    >
                      {submitting ? 'Activating...' : 'Activate Admin Access'}
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    This account does not have an active role in the admin team. Sign out and log in with
                    an authorized Owner, Manager, or Staff account.
                  </p>
                )}

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                    {errorMsg}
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
            ) : (
              <>
                <div className="space-y-1.5">
                  <h2 className="font-serif text-2xl font-semibold">
                    {mode === 'bootstrap'
                      ? 'Create owner account'
                      : mode === 'forgot'
                      ? 'Reset admin password'
                      : 'Sign in to admin'}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {mode === 'bootstrap'
                      ? 'First-run setup: register the primary store owner.'
                      : mode === 'forgot'
                      ? 'We will send a password reset link to your email.'
                      : 'Enter your credentials to manage Elite Convocation.'}
                  </p>
                </div>

                {errorMsg && (
                  <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                {mode === 'bootstrap' && (
                  <form onSubmit={handleCreateOwner} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Owner name
                      </label>
                      <div className="relative">
                        <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Kazi Ashrafuzzaman"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Email address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="eliteconvocation@gmail.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Password (8+ characters)
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Create strong password"
                          className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          aria-label="Toggle password visibility"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#0b1630] text-sm font-semibold shadow-sm hover:opacity-95 transition-opacity disabled:opacity-50"
                    >
                      {submitting ? 'Creating owner account...' : 'Create owner account'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setMode('login')}
                      className="w-full text-xs text-slate-500 hover:text-[#0b1630] dark:hover:text-white"
                    >
                      Already created an account? Sign in
                    </button>
                  </form>
                )}

                {mode === 'login' && (
                  <form onSubmit={handleSignIn} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Email address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="eliteconvocation@gmail.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMsg(null);
                            setInfoMsg(null);
                            setMode('forgot');
                          }}
                          className="text-xs font-medium text-[#9e7822] dark:text-[#f5d77a] hover:underline"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter password"
                          className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          aria-label="Toggle password visibility"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 rounded-xl bg-[#0b1630] dark:bg-gradient-to-r dark:from-[#d4af37] dark:to-[#f5d77a] text-white dark:text-[#0b1630] text-sm font-semibold hover:opacity-95 transition-opacity disabled:opacity-50"
                    >
                      {submitting ? 'Signing in...' : 'Sign in'}
                    </button>
                  </form>
                )}

                {mode === 'forgot' && (
                  <form onSubmit={handleResetPassword} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Administrator email
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="eliteconvocation@gmail.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 rounded-xl bg-[#0b1630] dark:bg-gradient-to-r dark:from-[#d4af37] dark:to-[#f5d77a] text-white dark:text-[#0b1630] text-sm font-semibold"
                    >
                      {submitting ? 'Sending link...' : 'Send reset link'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setMode('login')}
                      className="w-full text-xs text-slate-500 hover:text-[#0b1630] dark:hover:text-white"
                    >
                      Back to sign in
                    </button>
                  </form>
                )}

                {mode !== 'forgot' && (
                  <>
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
                      className="w-full py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-sm font-medium hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors"
                    >
                      Continue with Google ({'eliteconvocation@gmail.com'})
                    </button>
                  </>
                )}
              </>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
};
