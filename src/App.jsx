import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import { Navigate, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
import { authLink } from '@/lib/authReturnTo';
import ScanSticker from './pages/ScanSticker';
import GetStarted from './pages/GetStarted';
import StudentDrivers from './pages/StudentDrivers';
import SeniorDrivers from './pages/SeniorDrivers';
import FleetDrivers from './pages/FleetDrivers';
import Claim from './pages/Claim';
import Checkout from './pages/Checkout';
import ProtectedRoute from '@/components/ProtectedRoute';

// Buyers and people scanning a sticker get the pages above without waiting for
// the dashboard, charts and maps.
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const MapView = lazy(() => import('./pages/MapView'));
const Stickers = lazy(() => import('./pages/Stickers'));
const Settings = lazy(() => import('./pages/Settings'));
const DashboardLayout = lazy(() => import('./components/dashboard/DashboardLayout'));
const PreviewScan = lazy(() => import('./pages/PreviewScan'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Reporting = lazy(() => import('./pages/Reporting'));
const FleetDashboard = lazy(() => import('./pages/FleetDashboard'));
const Pricing = lazy(() => import('./pages/Pricing'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const Support = lazy(() => import('./pages/Support'));
const Liability = lazy(() => import('./pages/Liability'));
const AdminUsers = lazy(() => import('./pages/AdminUsers'));
const DriverProfile = lazy(() => import('./pages/DriverProfile'));
const PartnerSignup = lazy(() => import('./pages/PartnerSignup'));
const PartnerPortal = lazy(() => import('./pages/PartnerPortal'));
const AdminPartners = lazy(() => import('./pages/AdminPartners'));
const AdminConversions = lazy(() => import('./pages/AdminConversions'));
const AdminPayoutReports = lazy(() => import('./pages/AdminPayoutReports'));
const AdminSales = lazy(() => import('./pages/AdminSales'));
const TermsOfService = lazy(() => import('./pages/TermsOfService'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const PartnerTerms = lazy(() => import('./pages/PartnerTerms'));
const AdminFleetReferrals = lazy(() => import('./pages/AdminFleetReferrals'));
const AdminStickers = lazy(() => import('./pages/AdminStickers'));
const AdminAnalytics = lazy(() => import('./pages/AdminAnalytics'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));

const PageLoading = () => (
  <div role="status" aria-label="Loading" className="min-h-screen flex items-center justify-center">
    <div className="w-8 h-8 border-4 border-muted border-t-foreground rounded-full animate-spin" />
  </div>
);

// Sends signed-out visitors to log in, then back to the page they wanted.
function LoginRedirect() {
  const { pathname, search } = useLocation();
  return <Navigate to={authLink('/login', pathname + search)} replace />;
}

function Home() {
  const { user, isAuthenticated, isLoadingAuth } = useAuth();
  if (isLoadingAuth) return <PageLoading />;
  if (!isAuthenticated) return <Navigate to="/get-started" replace />;
  return <Navigate to={user?.plan_tier ? '/Dashboard' : '/Pricing'} replace />;
}

const AuthenticatedApp = () => {
  const { user, authError } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (window.fbq) {
      window.fbq('track', 'PageView');
    }
  }, [location]);

  // Subdomain routing
  if (window.location.hostname === 'fleet.judgemydriving.com') return <FleetDrivers />;
  if (window.location.hostname === 'teens.judgemydriving.com') return <StudentDrivers />;
  if (window.location.hostname === 'seniors.judgemydriving.com') return <SeniorDrivers />;

  if (authError?.type === 'user_not_registered') {
    return <UserNotRegisteredError />;
  }

  // Redirect partner role to their portal (still gated behind ProtectedRoute below)
  const partnerRoutes = user?.role === 'partner' ? (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<ProtectedRoute unauthenticatedElement={<LoginRedirect />} />}>
        <Route path="/PartnerPortal" element={<PartnerPortal />} />
        <Route path="*" element={<Navigate to="/PartnerPortal" replace />} />
      </Route>
    </Routes>
  ) : null;

  if (partnerRoutes) return partnerRoutes;

  return (
    <Routes>
      {/* Auth pages — always public */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route path="/" element={<Home />} />

      {/* Public marketing / scan pages — no auth required */}
      <Route path="/scan/:code" element={<ScanSticker />} />
      <Route path="/get-started" element={<GetStarted />} />
      <Route path="/liability" element={<Liability />} />
      <Route path="/Pricing" element={<Pricing />} />
      <Route path="/driver-profile" element={<DriverProfile />} />
      <Route path="/partner-signup" element={<PartnerSignup />} />
      <Route path="/student-drivers" element={<StudentDrivers />} />
      <Route path="/senior-drivers" element={<SeniorDrivers />} />
      <Route path="/PartnerPortal" element={<PartnerPortal />} />
      <Route path="/fleet-drivers" element={<FleetDrivers />} />
      <Route path="/terms-of-service" element={<TermsOfService />} />
      <Route path="/privacy" element={<PrivacyPolicy />} />
      <Route path="/partner-terms" element={<PartnerTerms />} />
      <Route path="/claim" element={<Claim />} />
      <Route path="/welcome" element={<Claim />} />
      <Route path="/checkout" element={<Checkout />} />

      {/* Protected app routes */}
      <Route element={<ProtectedRoute unauthenticatedElement={<LoginRedirect />} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/Dashboard" element={<Dashboard />} />
          <Route path="/MapView" element={<MapView />} />
          <Route path="/Stickers" element={<Stickers />} />
          <Route path="/Settings" element={<Settings />} />
          <Route path="/PreviewScan" element={<PreviewScan />} />
          <Route path="/Analytics" element={<Analytics />} />
          <Route path="/Reporting" element={<Reporting />} />
          <Route path="/FleetDashboard" element={<FleetDashboard />} />
          <Route path="/Support" element={<Support />} />
          <Route path="/AdminUsers" element={<AdminUsers />} />
          <Route path="/AdminPartners" element={<AdminPartners />} />
          <Route path="/AdminConversions" element={<AdminConversions />} />
          <Route path="/AdminPayoutReports" element={<AdminPayoutReports />} />
          <Route path="/AdminSales" element={<AdminSales />} />
          <Route path="/AdminFleetReferrals" element={<AdminFleetReferrals />} />
          <Route path="/AdminStickers" element={<AdminStickers />} />
          <Route path="/AdminAnalytics" element={<AdminAnalytics />} />
          <Route path="/Leaderboard" element={<Leaderboard />} />
        </Route>
      </Route>

      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <Suspense fallback={<PageLoading />}>
            <AuthenticatedApp />
          </Suspense>
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App