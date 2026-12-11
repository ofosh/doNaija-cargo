import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { SettingsProvider } from "./context/SettingsContext";
import { ChatProvider } from "./context/ChatContext";
import { AuthPanel, TabBar } from "./components/Navigation";
import { useIsWide } from "./components/primitives";
import { SplashPage } from "./pages/auth/SplashPage";
import { SignInPage } from "./pages/auth/SignInPage";
import { SignUpPage } from "./pages/auth/SignUpPage";
import { ResetPasswordPage } from "./pages/auth/ResetPasswordPage";
import { PaymentCompletePage } from "./pages/PaymentCompletePage";
import { HomePage } from "./pages/main/HomePage";
import { MyShipmentsPage } from "./pages/main/MyShipmentsPage";
import { HaulagePage } from "./pages/main/HaulagePage";
import { ShopPage } from "./pages/main/ShopPage";
import { ShipPage } from "./pages/main/ShipPage";
import { EstimatePage } from "./pages/main/EstimatePage";
import { ConfirmedPage } from "./pages/main/ConfirmedPage";
import { TrackPage } from "./pages/main/TrackPage";
import { RidePage } from "./pages/main/RidePage";
import { RideActivePage } from "./pages/main/RideActivePage";
import { ChatPage } from "./pages/main/ChatPage";
import { AccountPage } from "./pages/main/AccountPage";
import { PaymentMethodsPage } from "./pages/main/PaymentMethodsPage";
import { SettingsPage } from "./pages/main/SettingsPage";
import { OrderHistoryPage } from "./pages/main/OrderHistoryPage";

/**
 * Desktop browsers get a full website layout; narrow windows keep the
 * phone-shaped column (the original app's WebFrame).
 */
function Frame({ children }: { children: ReactNode }) {
  const isWide = useIsWide();
  const { isAuthenticated } = useAuth();
  const split = isWide && !isAuthenticated;
  return (
    <div className={`flex h-full justify-center ${isWide ? "bg-white" : "bg-[#E5EAE7]"}`}>
      {split ? <AuthPanel /> : null}
      <div className="flex h-full flex-1 justify-center">
        <div
          className="relative flex h-full w-full flex-col overflow-hidden bg-white"
          style={{ maxWidth: isWide ? (split ? 480 : undefined) : 480 }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** Signed-out pages. Signed-in users go straight to Home. */
function AuthLayout() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <Navigate to="/home" replace />;
  return (
    <main className="flex-1 overflow-y-auto">
      <Outlet />
    </main>
  );
}

/** Signed-in shell: content plus the tab bar (top on desktop, bottom on phones). */
function AppLayout() {
  const { isAuthenticated } = useAuth();
  const isWide = useIsWide();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/signin" replace state={{ from: location.pathname }} />;
  return (
    <>
      {isWide ? <TabBar /> : null}
      <main className="relative flex flex-1 flex-col overflow-y-auto">
        <Outlet />
      </main>
      {isWide ? null : <TabBar />}
    </>
  );
}

function RidingLayout() {
  return (
    <ChatProvider>
      <Outlet />
    </ChatProvider>
  );
}

function AppRoutes() {
  const { isInitializing } = useAuth();
  if (isInitializing) return <SplashPage hold />;

  return (
    <Routes>
      <Route path="/payment/complete" element={<PaymentCompletePage />} />
      <Route element={<AuthLayout />}>
        <Route path="/" element={<SplashPage />} />
        <Route path="/signin" element={<SignInPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>
      <Route element={<AppLayout />}>
        <Route path="/home" element={<HomePage />} />
        <Route path="/home/shipments" element={<MyShipmentsPage />} />
        <Route path="/home/haulage" element={<HaulagePage />} />
        <Route path="/home/shop" element={<ShopPage />} />
        <Route path="/ship" element={<ShipPage />} />
        <Route path="/ship/estimate" element={<EstimatePage />} />
        <Route path="/ship/confirmed" element={<ConfirmedPage />} />
        <Route path="/track" element={<TrackPage />} />
        <Route element={<RidingLayout />}>
          <Route path="/ride" element={<RidePage />} />
          <Route path="/ride/:rideId" element={<RideActivePage />} />
          <Route path="/ride/:rideId/chat" element={<ChatPage />} />
        </Route>
        <Route path="/account" element={<AccountPage />} />
        <Route path="/account/payment-methods" element={<PaymentMethodsPage />} />
        <Route path="/account/settings" element={<SettingsPage />} />
        <Route path="/account/orders" element={<OrderHistoryPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <BrowserRouter>
          <Frame>
            <AppRoutes />
          </Frame>
        </BrowserRouter>
      </AuthProvider>
    </SettingsProvider>
  );
}
