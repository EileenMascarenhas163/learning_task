import React from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext.jsx';
import { Sidebar } from './components/Sidebar.jsx';
import { TopBar } from './components/TopBar.jsx';
import { LoginScreen } from './components/LoginScreen.jsx';
import { SupportChatWidget } from './components/SupportChatWidget.jsx';
import { AdminDashboard } from './views/admin/AdminDashboard.jsx';
import { AdminInventoryView } from './views/admin/AdminInventoryView.jsx';
import { AdminProductsView } from './views/admin/AdminProductsView.jsx';
import { AdminOrdersView } from './views/admin/AdminOrdersView.jsx';
import { AdminShipmentsView } from './views/admin/AdminShipmentsView.jsx';
import { AdminCentresView } from './views/admin/AdminCentresView.jsx';
import { CustomerDashboard } from './views/customer/CustomerDashboard.jsx';
import { CustomerProfileView } from './views/customer/CustomerProfileView.jsx';
import { CustomerPlaceOrderView } from './views/customer/CustomerPlaceOrderView.jsx';
import { CustomerCartView } from './views/customer/CustomerCartView.jsx';
import { CustomerOrdersView } from './views/customer/CustomerOrdersView.jsx';
//import { CustomerTrackView } from './views/customer/CustomerTrackView.jsx';
import { SupportTicketsView } from './views/support/SupportTicketsView.jsx';

function PortalLayout({ isCustomer = false }) {
  return (
    <div className="shell flex flex-col md:flex-row min-h-screen">
      <Sidebar />
      <main className="main-content flex-1 p-3.5 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full min-w-0">
        <TopBar />
        <div id="view-content" className="w-full min-w-0">
          <Outlet />
        </div>
      </main>
      {isCustomer && <SupportChatWidget />}
    </div>
  );
}

function getRoleHome(role) {
  if (role === 'admin') return '/admin';
  if (role === 'support') return '/support/ticket';
  return '/customer';
}

function getLoginPath(role) {
  if (role === 'admin') return '/admin/login';
  if (role === 'support') return '/support/login';
  return '/customer/login';
}

function RequireRole({ allowedRole }) {
  const { appState } = useApp();

  if (!appState.token || !appState.user) {
    return <Navigate to={getLoginPath(allowedRole)} replace />;
  }

  const userRole = appState.user.role || 'customer';
  if (userRole !== allowedRole) {
    return <Navigate to={getRoleHome(userRole)} replace />;
  }

  return <PortalLayout isCustomer={allowedRole === 'customer'} />;
}

function HomeRedirect() {
  const { appState } = useApp();
  if (!appState.token || !appState.user) {
    return <Navigate to="/customer/login" replace />;
  }
  return <Navigate to={getRoleHome(appState.user.role)} replace />;
}

function LoginRoute({ portal = 'customer' }) {
  const { appState } = useApp();
  if (appState.token && appState.user) {
    return <Navigate to={getRoleHome(appState.user.role)} replace />;
  }
  return <LoginScreen portal={portal} />;
}

function AppRoutes() {
  const { authChecking } = useApp();

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm font-medium">
        Restoring session...
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/admin/login" element={<LoginRoute portal="admin" />} />
      <Route path="/support/login" element={<LoginRoute portal="support" />} />
      <Route path="/customer/login" element={<LoginRoute portal="customer" />} />
      <Route path="/login" element={<Navigate to="/customer/login" replace />} />

      {/* Admin Portal Routes */}
      <Route path="/admin" element={<RequireRole allowedRole="admin" />}>
        <Route index element={<AdminDashboard />} />
        <Route path="inventory" element={<AdminInventoryView />} />
        <Route path="products" element={<AdminProductsView />} />
        <Route path="orders" element={<AdminOrdersView />} />
        <Route path="shipments" element={<AdminShipmentsView />} />
        <Route path="centers" element={<AdminCentresView />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>

      {/* Customer Portal Routes */}
      <Route path="/customer" element={<RequireRole allowedRole="customer" />}>
        <Route index element={<CustomerDashboard />} />
        <Route path="profile" element={<CustomerProfileView />} />
        <Route path="order-new" element={<CustomerPlaceOrderView />} />
        <Route path="cart" element={<CustomerCartView />} />
        <Route path="orders" element={<CustomerOrdersView />} />
        {/* <Route path="track" element={<CustomerTrackView />} /> */}
        <Route path="*" element={<Navigate to="/customer" replace />} />
      </Route>

      {/* Support Portal Routes */}
      <Route path="/support" element={<RequireRole allowedRole="support" />}>
        <Route index element={<Navigate to="/support/ticket" replace />} />
        <Route path="ticket" element={<SupportTicketsView />} />
        <Route path="*" element={<Navigate to="/support/ticket" replace />} />
      </Route>

      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}

export function App() {
  return (
    <AppProvider>
      <AppRoutes />
    </AppProvider>
  );
}
