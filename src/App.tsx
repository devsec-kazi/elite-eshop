import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { StoreProvider, useStore } from './context/StoreContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Footer } from './components/Footer';
import { WhatsAppButton } from './components/WhatsAppButton';
import { CartDrawerPreview } from './components/CartDrawerPreview';
import { FlyToCartOverlay } from './components/FlyToCartOverlay';
import { HomePage } from './pages/HomePage';

const ShopPage = lazy(() => import('./pages/ShopPage').then((m) => ({ default: m.ShopPage })));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const BulkOrdersPage = lazy(() => import('./pages/BulkOrdersPage').then((m) => ({ default: m.BulkOrdersPage })));
const OrderTrackingPage = lazy(() => import('./pages/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage })));
const AccountPage = lazy(() => import('./pages/AccountPage').then((m) => ({ default: m.AccountPage })));
const AdminRouter = lazy(() => import('./admin/AdminRouter').then((m) => ({ default: m.AdminRouter })));
const AboutPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.ContactPage })));
const FaqPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.FaqPage })));
const PoliciesPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.PoliciesPage })));

const RouteSkeleton: React.FC = () => <div className="mx-auto max-w-7xl space-y-6 px-4 py-10"><div className="h-7 w-48 animate-pulse rounded bg-[#E4E4E7]" /><div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <div key={index} className="aspect-square animate-pulse rounded-lg bg-[#F4F4F5]" />)}</div></div>;

const ToastBanner: React.FC = () => {
  const { toastMessage } = useStore();
  return <AnimatePresence>{toastMessage && <motion.div initial={{ y: -24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -24, opacity: 0 }} transition={{ duration: 0.2 }} role="status" className="fixed left-1/2 top-16 z-[65] -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#15803D] px-5 py-2.5 text-xs font-semibold text-white shadow-lg sm:text-sm">{toastMessage}</motion.div>}</AnimatePresence>;
};

const AnimatedRoutes: React.FC = () => {
  const location = useLocation();
  return <Suspense fallback={<RouteSkeleton />}><motion.div key={location.pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}><Routes location={location}>
    <Route path="/" element={<HomePage />} /><Route path="/shop" element={<ShopPage />} /><Route path="/product/:slug" element={<ProductDetailPage />} /><Route path="/checkout" element={<CheckoutPage />} /><Route path="/bulk-orders" element={<BulkOrdersPage />} /><Route path="/track" element={<OrderTrackingPage />} /><Route path="/account" element={<AccountPage />} /><Route path="/about" element={<AboutPage />} /><Route path="/contact" element={<ContactPage />} /><Route path="/faq" element={<FaqPage />} /><Route path="/policies" element={<PoliciesPage />} /><Route path="*" element={<Navigate to="/" replace />} />
  </Routes></motion.div></Suspense>;
};

const AppShell: React.FC = () => {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  if (isAdminRoute) return <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[#f7f8fc] p-6"><div className="h-10 w-10 animate-pulse rounded-2xl bg-gradient-to-br from-[#d4af37] to-[#f5d77a]" /></div>}><Routes><Route path="/admin/*" element={<AdminRouter />} /></Routes></Suspense>;
  return <><FlyToCartOverlay /><ToastBanner /><div className="flex min-h-screen flex-col bg-white text-[#111827]"><div className="print:hidden"><Navbar /><CartDrawerPreview /></div><main className="flex-1"><AnimatedRoutes /></main><div className="print:hidden"><Footer /><MobileBottomNav /><WhatsAppButton /></div></div></>;
};

export default function App() {
  return <ErrorBoundary><MotionConfig reducedMotion="user"><StoreProvider><BrowserRouter><AppShell /></BrowserRouter></StoreProvider></MotionConfig></ErrorBoundary>;
}
