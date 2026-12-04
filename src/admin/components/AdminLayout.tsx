import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Bell,
  Boxes,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  GraduationCap,
  Image as ImageIcon,
  Inbox,
  KeyRound,
  Languages,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquareQuote,
  Moon,
  MoreHorizontal,
  Package,
  Search,
  Settings,
  ShoppingBag,
  Sun,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { changeCurrentUserPassword, db } from '../../lib/firebase';
import { useStore } from '../../context/StoreContext';
import { AdminModuleKey, useAdmin } from '../context/AdminContext';
import { AdminOrder, CustomerRecord } from '../../types/store';
import { formatBDT } from '../../config/business';

interface NavItem {
  key: AdminModuleKey;
  to: string;
  labelEn: string;
  labelBn: string;
  icon: React.FC<{ className?: string }>;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', to: '/admin', labelEn: 'Dashboard', labelBn: 'ড্যাশবোর্ড', icon: LayoutDashboard, end: true },
  { key: 'orders', to: '/admin/orders', labelEn: 'Orders', labelBn: 'অর্ডার', icon: ShoppingBag },
  { key: 'rentals', to: '/admin/rentals', labelEn: 'Rentals', labelBn: 'ভাড়া', icon: CalendarClock },
  { key: 'products', to: '/admin/products', labelEn: 'Products', labelBn: 'পণ্য', icon: Package },
  { key: 'categories', to: '/admin/categories', labelEn: 'Categories & Unis', labelBn: 'ক্যাটাগরি', icon: FolderKanban },
  { key: 'banners', to: '/admin/banners', labelEn: 'Banners', labelBn: 'ব্যানার', icon: ImageIcon },
  { key: 'inventory', to: '/admin/inventory', labelEn: 'Inventory', labelBn: 'স্টক', icon: Boxes },
  { key: 'customers', to: '/admin/customers', labelEn: 'Customers', labelBn: 'ক্রেতা', icon: Users },
  { key: 'quotes', to: '/admin/quotes', labelEn: 'Bulk Quotes', labelBn: 'বাল্ক কোট', icon: Inbox },
  { key: 'coupons', to: '/admin/coupons', labelEn: 'Coupons', labelBn: 'কুপন', icon: Tag },
  { key: 'reviews', to: '/admin/reviews', labelEn: 'Reviews', labelBn: 'রিভিউ', icon: MessageSquareQuote },
  { key: 'reports', to: '/admin/reports', labelEn: 'Reports', labelBn: 'রিপোর্ট', icon: BarChart3 },
  { key: 'settings', to: '/admin/settings', labelEn: 'Settings', labelBn: 'সেটিংস', icon: Settings },
];

export const AdminLayout: React.FC = () => {
  const { lang, toggleLang, products } = useStore();
  const {
    firebaseUser,
    adminUser,
    adminRole,
    isDark,
    toggleTheme,
    canAccess,
    livePendingOrders,
    toast,
    notify,
    recordAudit,
    signOutAdmin,
  } = useAdmin();

  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currPw, setCurrPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPwFields, setShowPwFields] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdOrders, setCmdOrders] = useState<AdminOrder[]>([]);
  const [cmdCustomers, setCmdCustomers] = useState<CustomerRecord[]>([]);

  const hasPasswordProvider = Boolean(
    firebaseUser?.providerData?.some((p) => p.providerId === 'password')
  );

  const handleOpenChangePassword = () => {
    setProfileOpen(false);
    setCurrPw('');
    setNewPw('');
    setConfirmPw('');
    setPwError(null);
    setShowPwFields(false);
    setPwModalOpen(true);
  };

  const handleSubmitChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwSaving) return;
    setPwError(null);

    if (!currPw) {
      setPwError('Enter your current password.');
      return;
    }
    if (newPw.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPw !== confirmPw) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwSaving(true);
    try {
      await changeCurrentUserPassword(currPw, newPw);
      recordAudit('password_change', 'admin', adminUser?.uid || 'self', 'Updated admin account password');
      setPwModalOpen(false);
      notify('Password updated successfully');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('wrong-password') || msg.includes('invalid-credential')) {
        setPwError('Current password is incorrect.');
      } else if (msg.includes('weak-password')) {
        setPwError('Choose a stronger password (at least 8 characters).');
      } else if (msg.includes('too-many-requests')) {
        setPwError('Too many attempts, try again in a few minutes.');
      } else {
        setPwError('Could not update password. Please verify your current password.');
      }
    } finally {
      setPwSaving(false);
    }
  };

  const visibleNav = useMemo(
    () => NAV_ITEMS.filter((item) => canAccess(item.key)),
    [canAccess]
  );

  useEffect(() => {
    setMobileMenuOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  // Ctrl+K / Cmd+K shortcut for global command palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Load recent orders & customers when command palette opens
  useEffect(() => {
    if (!cmdOpen) return;
    async function loadQuickSearch() {
      try {
        const [ordSnap, custSnap] = await Promise.all([
          getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(40))),
          getDocs(query(collection(db, 'customers'), limit(40))),
        ]);
        setCmdOrders(ordSnap.docs.map((d) => d.data() as AdminOrder));
        setCmdCustomers(custSnap.docs.map((d) => d.data() as CustomerRecord));
      } catch {
        // Ignore if staff cannot list customers
      }
    }
    void loadQuickSearch();
  }, [cmdOpen]);

  const cmdResults = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    const matchedProducts = products
      .filter((p) => !q || p.nameEn.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q))
      .slice(0, 5);
    const matchedOrders = cmdOrders
      .filter(
        (o) =>
          !q ||
          o.orderId.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.phone.includes(q)
      )
      .slice(0, 5);
    const matchedCustomers = cmdCustomers
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.phone.includes(q))
      .slice(0, 4);
    return { matchedProducts, matchedOrders, matchedCustomers };
  }, [cmdQuery, products, cmdOrders, cmdCustomers]);

  const activeNavLabel = useMemo(() => {
    const found = visibleNav.find((n) =>
      n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)
    );
    if (!found) return 'Admin';
    return lang === 'bn' ? found.labelBn : found.labelEn;
  }, [visibleNav, location.pathname, lang]);

  return (
    <div className={isDark ? 'dark' : ''}>
      <div className="min-h-screen flex bg-[#f7f8fc] dark:bg-[#05070f] text-[#0b1630] dark:text-slate-100 transition-colors">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`hidden lg:flex flex-col shrink-0 bg-gradient-to-b from-[#0b1630] to-[#05070f] text-white border-r border-white/10 transition-[width] duration-200 relative no-print ${
            collapsed ? 'w-[78px]' : 'w-[258px]'
          }`}
        >
          {/* Logo Top */}
          <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
            <Link to="/admin" className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#d4af37] to-[#f5d77a] text-[#0b1630] flex items-center justify-center shrink-0 shadow-sm">
                <GraduationCap className="w-5 h-5" />
              </div>
              {!collapsed && (
                <div className="truncate">
                  <div className="font-serif text-base font-semibold tracking-tight truncate">
                    Elite Convocation
                  </div>
                  <div className="text-[11px] text-[#f5d77a]/85 capitalize">{adminRole} Console</div>
                </div>
              )}
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="w-7 h-7 rounded-lg border border-white/15 flex items-center justify-center text-slate-300 hover:text-white hover:border-white/30"
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Nav Links */}
          <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-1" aria-label="Admin navigation">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const label = lang === 'bn' ? item.labelBn : item.labelEn;
              const isActive = item.end
                ? location.pathname === item.to
                : location.pathname.startsWith(item.to);

              return (
                <NavLink
                  key={item.key}
                  to={item.to}
                  end={item.end}
                  title={collapsed ? label : undefined}
                  className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'text-[#0b1630]'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="admin-active-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] shadow-sm"
                    />
                  )}
                  <Icon className="relative z-10 w-4 h-4 shrink-0" />
                  {!collapsed && <span className="relative z-10 truncate">{label}</span>}
                  {collapsed && (
                    <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-2.5 px-2.5 py-1 rounded-lg bg-[#0b1630] text-white text-xs border border-white/15 shadow-lg z-50 whitespace-nowrap">
                      {label}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Owner / Team Profile Card Bottom */}
          <div className="p-3 border-t border-white/10">
            <div className="rounded-xl bg-white/[0.06] border border-white/10 p-2.5 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#d4af37] to-[#f5d77a] text-[#0b1630] font-semibold text-xs flex items-center justify-center shrink-0">
                {(adminUser?.name || 'E').charAt(0).toUpperCase()}
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate">{adminUser?.name}</div>
                  <div className="text-[11px] text-slate-400 truncate capitalize">
                    {adminRole} · {adminUser?.email}
                  </div>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Frosted Glass Top Bar */}
          <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-white/80 dark:bg-[#0b1630]/80 backdrop-blur-xl border-b border-black/[0.07] dark:border-white/10 flex items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
                className="lg:hidden w-10 h-10 rounded-xl border border-black/10 dark:border-white/15 flex items-center justify-center"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="font-serif text-lg sm:text-xl font-semibold truncate">
                  {activeNavLabel}
                </div>
              </div>
            </div>

            {/* Global Ctrl+K Command Search */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden md:flex items-center justify-between gap-4 w-72 px-3.5 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400 hover:border-[#d4af37]/60 transition-colors"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span>Jump to order, product, customer...</span>
              </span>
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-white/10 border border-black/10 dark:border-white/15 text-[10px] font-mono shrink-0">
                Ctrl K
              </kbd>
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                aria-label="Global search"
                className="md:hidden w-10 h-10 rounded-xl border border-black/10 dark:border-white/15 flex items-center justify-center"
              >
                <Search className="w-4 h-4" />
              </button>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((n) => !n)}
                  aria-label="Pending order notifications"
                  className="relative w-10 h-10 rounded-xl border border-black/10 dark:border-white/15 flex items-center justify-center hover:border-[#d4af37]"
                >
                  <Bell className="w-4 h-4" />
                  {livePendingOrders.length > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#0b1630] text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {livePendingOrders.length}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#0b1630] border border-black/10 dark:border-white/15 rounded-2xl shadow-xl p-3 z-50 space-y-2">
                    <div className="flex items-center justify-between px-1 pb-2 border-b border-black/[0.06] dark:border-white/10">
                      <span className="text-xs font-semibold">Pending Orders</span>
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {livePendingOrders.length} unread
                      </span>
                    </div>
                    {livePendingOrders.length === 0 ? (
                      <div className="py-4 text-center text-xs text-slate-500">
                        All orders are processed.
                      </div>
                    ) : (
                      <div className="max-h-64 overflow-y-auto divide-y divide-black/[0.05] dark:divide-white/10">
                        {livePendingOrders.slice(0, 6).map((ord) => (
                          <button
                            key={ord.orderId}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              navigate(`/admin/orders?open=${ord.orderId}`);
                            }}
                            className="w-full text-left py-2.5 px-1.5 hover:bg-[#f7f8fc] dark:hover:bg-white/5 rounded-lg flex items-center justify-between text-xs"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="font-mono font-semibold">{ord.orderId}</div>
                              <div className="text-slate-500 truncate">{ord.customerName}</div>
                            </div>
                            <div className="font-semibold tabular-nums shrink-0">
                              {formatBDT(ord.totalAmount)}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Light / Dark Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle light or dark mode"
                className="w-10 h-10 rounded-xl border border-black/10 dark:border-white/15 flex items-center justify-center hover:border-[#d4af37]"
              >
                {isDark ? <Sun className="w-4 h-4 text-[#f5d77a]" /> : <Moon className="w-4 h-4" />}
              </button>

              {/* Language Toggle */}
              <button
                type="button"
                onClick={toggleLang}
                aria-label="Toggle English or Bangla"
                className="h-10 px-2.5 rounded-xl border border-black/10 dark:border-white/15 inline-flex items-center gap-1.5 text-xs font-semibold hover:border-[#d4af37]"
              >
                <Languages className="w-3.5 h-3.5" />
                <span>{lang.toUpperCase()}</span>
              </button>

              {/* Profile Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((p) => !p)}
                  aria-label="Admin profile menu"
                  className="h-10 px-2.5 rounded-xl bg-[#0b1630] dark:bg-white/10 text-white inline-flex items-center gap-2 text-xs font-medium"
                >
                  <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-[#d4af37] to-[#f5d77a] text-[#0b1630] font-bold flex items-center justify-center">
                    {(adminUser?.name || 'A').charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden sm:inline capitalize">{adminRole}</span>
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#0b1630] border border-black/10 dark:border-white/15 rounded-2xl shadow-xl p-2 z-50 text-xs space-y-1">
                    <div className="px-3 py-2 border-b border-black/[0.06] dark:border-white/10">
                      <div className="font-semibold truncate">{adminUser?.name}</div>
                      <div className="text-slate-500 truncate">{adminUser?.email}</div>
                    </div>
                    <Link
                      to="/"
                      className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#f7f8fc] dark:hover:bg-white/5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>View Storefront</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleOpenChangePassword}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#f7f8fc] dark:hover:bg-white/5"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Change password</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOutAdmin()}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Animated Toast */}
          <AnimatePresence>
            {toast && (
              <motion.div
                initial={{ opacity: 0, y: -16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.2 }}
                className={`fixed top-20 right-4 z-[60] px-4 py-3 rounded-2xl shadow-lg border backdrop-blur-md flex items-center gap-2.5 text-xs sm:text-sm font-medium no-print ${
                  toast.type === 'error'
                    ? 'bg-rose-600 text-white border-rose-500'
                    : 'bg-[#0b1630] text-white border-[#d4af37]/50'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 text-[#f5d77a] shrink-0" />
                <span>{toast.message}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Page Content */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-[1600px] w-full mx-auto">
            <Outlet />
          </main>
        </div>

        {/* Mobile Bottom Tab Bar */}
        <nav
          aria-label="Mobile quick tabs"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white/90 dark:bg-[#0b1630]/95 backdrop-blur-xl border-t border-black/10 dark:border-white/10 grid grid-cols-4 no-print"
        >
          <NavLink
            to="/admin"
            end
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                isActive ? 'text-[#9e7822] dark:text-[#f5d77a]' : 'text-slate-500 dark:text-slate-400'
              }`
            }
          >
            <LayoutDashboard className="w-4.5 h-4.5" />
            <span>Dashboard</span>
          </NavLink>
          <NavLink
            to="/admin/orders"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                isActive ? 'text-[#9e7822] dark:text-[#f5d77a]' : 'text-slate-500 dark:text-slate-400'
              }`
            }
          >
            <ShoppingBag className="w-4.5 h-4.5" />
            <span>Orders</span>
          </NavLink>
          {canAccess('products') ? (
            <NavLink
              to="/admin/products"
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  isActive ? 'text-[#9e7822] dark:text-[#f5d77a]' : 'text-slate-500 dark:text-slate-400'
                }`
              }
            >
              <Package className="w-4.5 h-4.5" />
              <span>Products</span>
            </NavLink>
          ) : (
            <NavLink
              to="/admin/rentals"
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  isActive ? 'text-[#9e7822] dark:text-[#f5d77a]' : 'text-slate-500 dark:text-slate-400'
                }`
              }
            >
              <CalendarClock className="w-4.5 h-4.5" />
              <span>Rentals</span>
            </NavLink>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400"
          >
            <MoreHorizontal className="w-4.5 h-4.5" />
            <span>More</span>
          </button>
        </nav>

        {/* Mobile Slide-In Sidebar Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex no-print">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileMenuOpen(false)}
                className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              />
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="relative w-72 max-w-[85vw] bg-gradient-to-b from-[#0b1630] to-[#05070f] text-white flex flex-col h-full shadow-2xl"
              >
                <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
                  <div className="flex items-center gap-2.5">
                    <GraduationCap className="w-5 h-5 text-[#f5d77a]" />
                    <span className="font-serif text-lg font-semibold">Elite Convocation</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close menu"
                    className="p-2 text-slate-300"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-1">
                  {visibleNav.map((item) => {
                    const Icon = item.icon;
                    const label = lang === 'bn' ? item.labelBn : item.labelEn;
                    return (
                      <NavLink
                        key={item.key}
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                            isActive
                              ? 'bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#0b1630]'
                              : 'text-slate-300 hover:bg-white/5'
                          }`
                        }
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Ctrl+K Command Palette Modal */}
        <AnimatePresence>
          {cmdOpen && (
            <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 no-print">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setCmdOpen(false)}
                className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.16 }}
                className="relative w-full max-w-xl bg-white dark:bg-[#0b1630] border border-black/10 dark:border-white/15 rounded-[20px] shadow-2xl overflow-hidden"
              >
                <div className="flex items-center gap-3 px-4 py-3.5 border-b border-black/10 dark:border-white/10">
                  <Search className="w-4 h-4 text-slate-400" />
                  <input
                    autoFocus
                    type="text"
                    value={cmdQuery}
                    onChange={(e) => setCmdQuery(e.target.value)}
                    placeholder="Search orders (#EC...), products, or customer phone..."
                    className="flex-1 bg-transparent outline-none text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setCmdOpen(false)}
                    className="text-xs text-slate-400 hover:text-slate-600"
                  >
                    Esc
                  </button>
                </div>

                <div className="max-h-96 overflow-y-auto p-3 space-y-4 text-xs">
                  {cmdResults.matchedOrders.length > 0 && (
                    <div className="space-y-1">
                      <div className="px-2 text-[11px] font-semibold text-slate-400">Orders</div>
                      {cmdResults.matchedOrders.map((o) => (
                        <button
                          key={o.orderId}
                          type="button"
                          onClick={() => {
                            setCmdOpen(false);
                            navigate(`/admin/orders?open=${o.orderId}`);
                          }}
                          className="w-full px-3 py-2 rounded-xl hover:bg-[#f7f8fc] dark:hover:bg-white/5 flex items-center justify-between text-left"
                        >
                          <div>
                            <span className="font-mono font-semibold">{o.orderId}</span>
                            <span className="ml-2 text-slate-500">
                              {o.customerName} · {o.phone}
                            </span>
                          </div>
                          <span className="font-semibold tabular-nums">{formatBDT(o.totalAmount)}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {canAccess('products') && cmdResults.matchedProducts.length > 0 && (
                    <div className="space-y-1">
                      <div className="px-2 text-[11px] font-semibold text-slate-400">Products</div>
                      {cmdResults.matchedProducts.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setCmdOpen(false);
                            navigate(`/admin/products/${p.id}`);
                          }}
                          className="w-full px-3 py-2 rounded-xl hover:bg-[#f7f8fc] dark:hover:bg-white/5 flex items-center justify-between text-left"
                        >
                          <span className="font-medium truncate">{p.nameEn}</span>
                          <span className="text-slate-500 tabular-nums shrink-0">
                            Stock: {p.stock}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {canAccess('customers') && cmdResults.matchedCustomers.length > 0 && (
                    <div className="space-y-1">
                      <div className="px-2 text-[11px] font-semibold text-slate-400">Customers</div>
                      {cmdResults.matchedCustomers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setCmdOpen(false);
                            navigate(`/admin/customers?q=${encodeURIComponent(c.phone)}`);
                          }}
                          className="w-full px-3 py-2 rounded-xl hover:bg-[#f7f8fc] dark:hover:bg-white/5 flex items-center justify-between text-left"
                        >
                          <span className="font-medium">{c.name}</span>
                          <span className="text-slate-500 tabular-nums">{c.phone}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Change Password Modal */}
        <AnimatePresence>
          {pwModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
              <div
                onClick={() => setPwModalOpen(false)}
                className="fixed inset-0 bg-black/50 backdrop-blur-sm"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.16 }}
                className="relative w-full max-w-md bg-white dark:bg-[#0b1630] border border-black/10 dark:border-white/15 rounded-[20px] shadow-2xl overflow-hidden"
              >
                <div className="flex items-center justify-between px-6 py-4 border-b border-black/10 dark:border-white/10">
                  <h2 className="font-serif text-lg font-bold text-[#0b1630] dark:text-white">
                    Change Password
                  </h2>
                  <button
                    type="button"
                    onClick={() => setPwModalOpen(false)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {!hasPasswordProvider ? (
                  <div className="p-6 space-y-4 text-sm text-slate-600 dark:text-slate-300">
                    <p>
                      This session uses Google Sign-In ({adminUser?.email}). Password changes for
                      Google-authenticated accounts are managed in your Google Account security
                      settings.
                    </p>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setPwModalOpen(false)}
                        className="px-4 py-2 rounded-xl bg-[#0b1630] text-white text-xs font-semibold"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitChangePassword} className="p-6 space-y-4">
                    {pwError && (
                      <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                        {pwError}
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Current password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPwFields ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          value={currPw}
                          onChange={(e) => setCurrPw(e.target.value)}
                          className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPwFields((s) => !s)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                          aria-label={showPwFields ? 'Hide passwords' : 'Show passwords'}
                        >
                          {showPwFields ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        New password (8+ characters)
                      </label>
                      <input
                        type={showPwFields ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={8}
                        required
                        value={newPw}
                        onChange={(e) => setNewPw(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Confirm new password
                      </label>
                      <input
                        type={showPwFields ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={8}
                        required
                        value={confirmPw}
                        onChange={(e) => setConfirmPw(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setPwModalOpen(false)}
                        className="px-4 py-2.5 rounded-xl border border-black/10 dark:border-white/15 text-xs font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={pwSaving}
                        className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#05070f] text-xs font-bold disabled:opacity-50"
                      >
                        {pwSaving ? 'Updating...' : 'Update password'}
                      </button>
                    </div>
                  </form>
                )}
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
