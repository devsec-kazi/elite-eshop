import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminModuleKey, AdminProvider, useAdmin } from './context/AdminContext';
import { AdminLayout } from './components/AdminLayout';
import { AdminLoginPage } from './pages/AdminLoginPage';

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const OrdersAdminPage = lazy(() =>
  import('./pages/OrdersAdminPage').then((m) => ({ default: m.OrdersAdminPage }))
);
const RentalsAdminPage = lazy(() =>
  import('./pages/RentalsAdminPage').then((m) => ({ default: m.RentalsAdminPage }))
);
const ProductsAdminPage = lazy(() =>
  import('./pages/ProductsAdminPage').then((m) => ({ default: m.ProductsAdminPage }))
);
const ProductImagesAdminPage = lazy(() =>
  import('./pages/ProductImagesAdminPage').then((m) => ({ default: m.ProductImagesAdminPage }))
);
const ProductFormPage = lazy(() =>
  import('./pages/ProductFormPage').then((m) => ({ default: m.ProductFormPage }))
);
const CategoriesUniversitiesPage = lazy(() =>
  import('./pages/CategoriesUniversitiesPage').then((m) => ({
    default: m.CategoriesUniversitiesPage,
  }))
);
const BannersAdminPage = lazy(() =>
  import('./pages/BannersAdminPage').then((m) => ({ default: m.BannersAdminPage }))
);
const InventoryAdminPage = lazy(() =>
  import('./pages/InventoryAdminPage').then((m) => ({ default: m.InventoryAdminPage }))
);
const CustomersAdminPage = lazy(() =>
  import('./pages/CustomersAdminPage').then((m) => ({ default: m.CustomersAdminPage }))
);
const BulkQuotesAdminPage = lazy(() =>
  import('./pages/BulkQuotesAdminPage').then((m) => ({ default: m.BulkQuotesAdminPage }))
);
const CouponsAdminPage = lazy(() =>
  import('./pages/CouponsAdminPage').then((m) => ({ default: m.CouponsAdminPage }))
);
const ReviewsAdminPage = lazy(() =>
  import('./pages/ReviewsAdminPage').then((m) => ({ default: m.ReviewsAdminPage }))
);
const ReportsAdminPage = lazy(() =>
  import('./pages/ReportsAdminPage').then((m) => ({ default: m.ReportsAdminPage }))
);
const SettingsAdminPage = lazy(() =>
  import('./pages/SettingsAdminPage').then((m) => ({ default: m.SettingsAdminPage }))
);

const AdminPageSkeleton: React.FC = () => (
  <div className="space-y-6 animate-pulse">
    <div className="h-8 w-56 rounded-xl bg-slate-200 dark:bg-white/10" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="h-32 rounded-[20px] bg-white dark:bg-white/5 border border-black/5 dark:border-white/10"
        />
      ))}
    </div>
    <div className="h-72 rounded-[20px] bg-white dark:bg-white/5 border border-black/5 dark:border-white/10" />
  </div>
);

const RoleGuard: React.FC<{ module: AdminModuleKey; children: React.ReactNode }> = ({
  module,
  children,
}) => {
  const { canAccess } = useAdmin();
  if (!canAccess(module)) {
    return <Navigate to="/admin" replace />;
  }
  return <>{children}</>;
};

const AdminGate: React.FC = () => {
  const { adminUser, authChecking, isDark } = useAdmin();

  if (authChecking) {
    return (
      <div
        className={`${
          isDark ? 'dark bg-[#05070f]' : 'bg-[#f7f8fc]'
        } min-h-screen flex items-center justify-center p-6`}
      >
        <div className="w-full max-w-sm rounded-[20px] bg-white dark:bg-[#0b1630] p-8 border border-slate-200/80 dark:border-white/10 shadow-xl text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-[#d4af37] to-[#f5d77a] animate-pulse" />
          <p className="font-serif text-lg font-bold text-[#0b1630] dark:text-white">
            Elite Convocation Admin
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Verifying credentials...</p>
        </div>
      </div>
    );
  }

  if (!adminUser) {
    return <AdminLoginPage />;
  }

  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <Routes>
        <Route element={<AdminLayout />}>
          <Route
            index
            element={
              <RoleGuard module="dashboard">
                <DashboardPage />
              </RoleGuard>
            }
          />
          <Route
            path="orders"
            element={
              <RoleGuard module="orders">
                <OrdersAdminPage />
              </RoleGuard>
            }
          />
          <Route
            path="rentals"
            element={
              <RoleGuard module="rentals">
                <RentalsAdminPage />
              </RoleGuard>
            }
          />
          <Route
            path="products"
            element={
              <RoleGuard module="products">
                <ProductImagesAdminPage />
              </RoleGuard>
            }
          />
          <Route
            path="products/list"
            element={
              <RoleGuard module="products">
                <ProductsAdminPage />
              </RoleGuard>
            }
          />
          <Route
            path="products/new"
            element={
              <RoleGuard module="products">
                <ProductFormPage />
              </RoleGuard>
            }
          />
          <Route
            path="products/:id"
            element={
              <RoleGuard module="products">
                <ProductFormPage />
              </RoleGuard>
            }
          />
          <Route
            path="categories"
            element={
              <RoleGuard module="categories">
                <CategoriesUniversitiesPage />
              </RoleGuard>
            }
          />
          <Route
            path="banners"
            element={
              <RoleGuard module="banners">
                <BannersAdminPage />
              </RoleGuard>
            }
          />
          <Route
            path="inventory"
            element={
              <RoleGuard module="inventory">
                <InventoryAdminPage />
              </RoleGuard>
            }
          />
          <Route
            path="customers"
            element={
              <RoleGuard module="customers">
                <CustomersAdminPage />
              </RoleGuard>
            }
          />
          <Route
            path="quotes"
            element={
              <RoleGuard module="quotes">
                <BulkQuotesAdminPage />
              </RoleGuard>
            }
          />
          <Route
            path="coupons"
            element={
              <RoleGuard module="coupons">
                <CouponsAdminPage />
              </RoleGuard>
            }
          />
          <Route
            path="reviews"
            element={
              <RoleGuard module="reviews">
                <ReviewsAdminPage />
              </RoleGuard>
            }
          />
          <Route
            path="reports"
            element={
              <RoleGuard module="reports">
                <ReportsAdminPage />
              </RoleGuard>
            }
          />
          <Route
            path="settings"
            element={
              <RoleGuard module="settings">
                <SettingsAdminPage />
              </RoleGuard>
            }
          />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
};

export const AdminRouter: React.FC = () => (
  <AdminProvider>
    <AdminGate />
  </AdminProvider>
);

export default AdminRouter;
