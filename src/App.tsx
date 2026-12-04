/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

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
const ProductDetailPage = lazy(() =>
  import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const CheckoutPage = lazy(() =>
  import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const BulkOrdersPage = lazy(() =>
  import('./pages/BulkOrdersPage').then((m) => ({ default: m.BulkOrdersPage }))
);
const OrderTrackingPage = lazy(() =>
  import('./pages/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage }))
);
const AccountPage = lazy(() =>
  import('./pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const AdminRouter = lazy(() =>
  import('./admin/AdminRouter').then((m) => ({ default: m.AdminRouter }))
);
const AboutPage = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.ContactPage }))
);
const FaqPage = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.FaqPage }))
);
const PoliciesPage = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.PoliciesPage }))
);

const RouteSkeleton: React.FC = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6 animate-pulse">
    <div className="h-7 bg-[#E4E4E7] rounded w-48" />
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="aspect-square bg-[#F4F4F5] rounded-lg" />
      ))}
    </div>
  </div>
);

const ToastBanner: React.FC = () => {
  const { toastMessage } = useStore();
  return (
    <AnimatePresence>
      {toastMessage && (
        <motion.div
          initial={{ y: -24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -24, opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="status"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-[65] px-5 py-2.5 rounded-lg bg-[#15803D] text-white text-xs sm:text-sm font-semibold shadow-lg whitespace-nowrap"
        >
          {toastMessage}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const AnimatedRoutes: React.FC = () => {
  const location = useLocation();
  return (
    <Suspense fallback={<RouteSkeleton />}>
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      >
        <Routes location={location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/product/:slug" element={<ProductDetailPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/bulk-orders" element={<BulkOrdersPage />} />
          <Route path="/track" element={<OrderTrackingPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/policies" element={<PoliciesPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </motion.div>
    </Suspense>
  );
};

const AppShell: React.FC = () => {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  if (isAdminRoute) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#f7f8fc] flex items-center justify-center p-6">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#d4af37] to-[#f5d77a] animate-pulse" />
          </div>
        }
      >
        <Routes>
          <Route path="/admin/*" element={<AdminRouter />} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <>
      <FlyToCartOverlay />
      <ToastBanner />
      <div className="min-h-screen flex flex-col bg-white text-[#111827]">
        <div className="print:hidden">
          <Navbar />
          <CartDrawerPreview />
        </div>
        <main className="flex-1">
          <AnimatedRoutes />
        </main>
        <div className="print:hidden">
          <Footer />
          <MobileBottomNav />
          <WhatsAppButton />
        </div>
      </div>
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <StoreProvider>
          <BrowserRouter>
            <AppShell />
          </BrowserRouter>
        </StoreProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
