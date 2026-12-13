import React, { Suspense } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './features/auth/AuthContext';
import { SiteVisualsProvider } from './features/theme/SiteVisualsContext';
import { GuestOnlyRoute, ProtectedRoute } from './features/auth/ProtectedRoute';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { HelpLauncher } from './components/layout/HelpLauncher';
import { CookieBanner } from './components/layout/CookieBanner';
import { RouteMeta } from './hooks/usePageMeta';

const HomePage = React.lazy(() =>
  import('./pages/public/HomePage').then((m) => ({ default: m.HomePage }))
);
const AcademyPage = React.lazy(() =>
  import('./pages/academy/AcademyPage').then((m) => ({ default: m.AcademyPage }))
);
const EcosystemPage = React.lazy(() =>
  import('./pages/public/EcosystemPage').then((m) => ({ default: m.EcosystemPage }))
);
const BlogPage = React.lazy(() =>
  import('./pages/public/BlogPage').then((m) => ({ default: m.BlogPage }))
);
const CommunityPage = React.lazy(() =>
  import('./pages/public/CommunityPage').then((m) => ({ default: m.CommunityPage }))
);
const PrivacyPage = React.lazy(() =>
  import('./pages/public/LegalPages').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = React.lazy(() =>
  import('./pages/public/LegalPages').then((m) => ({ default: m.TermsPage }))
);
const VerifyCertificatePage = React.lazy(() =>
  import('./pages/public/VerifyCertificatePage').then((m) => ({
    default: m.VerifyCertificatePage,
  }))
);
const PublicProfilePage = React.lazy(() =>
  import('./pages/public/PublicProfilePage').then((m) => ({
    default: m.PublicProfilePage,
  }))
);
const NotFoundPage = React.lazy(() =>
  import('./pages/public/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);
const LoginPage = React.lazy(() =>
  import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const SignUpPage = React.lazy(() =>
  import('./pages/auth/SignUpPage').then((m) => ({ default: m.SignUpPage }))
);
const DashboardPage = React.lazy(() =>
  import('./pages/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const CertificatesPage = React.lazy(() =>
  import('./pages/dashboard/CertificatesPage').then((m) => ({
    default: m.CertificatesPage,
  }))
);
const CourseViewerPage = React.lazy(() =>
  import('./pages/studio/CourseViewerPage').then((m) => ({
    default: m.CourseViewerPage,
  }))
);
const AdminPage = React.lazy(() =>
  import('./pages/admin/AdminPage').then((m) => ({ default: m.AdminPage }))
);

function AppShell() {
  const location = useLocation();
  const isStudio =
    location.pathname.startsWith('/learn') || location.pathname.startsWith('/admin');

  return (
    <div className="flex min-h-screen flex-col bg-[#070A12]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-[#FF7E5F] focus:px-4 focus:py-2.5 focus:text-xs focus:font-bold focus:text-[#070A12] focus:shadow-xl focus:outline-none"
      >
        Skip to main content
      </a>
      <RouteMeta />
      {!isStudio && <Navbar />}
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <Suspense
          fallback={
            <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
              <img src="/icon.webp" alt="PcCharm" className="h-10 w-9 animate-pulse" />
              <span className="font-mono text-xs text-slate-400">Loading workspace...</span>
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/academy" element={<AcademyPage />} />
            <Route path="/ecosystem" element={<EcosystemPage variant="all" />} />
            <Route path="/aiforge" element={<EcosystemPage variant="aiforge" />} />
            <Route path="/seclab" element={<EcosystemPage variant="seclab" />} />
            <Route path="/connect" element={<EcosystemPage variant="connect" />} />
            <Route path="/proservices" element={<EcosystemPage variant="proservices" />} />
            <Route path="/blog" element={<BlogPage />} />
            <Route path="/community" element={<CommunityPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/verify" element={<VerifyCertificatePage />} />
            <Route path="/verify/:code" element={<VerifyCertificatePage />} />
            <Route path="/u/:username" element={<PublicProfilePage />} />

            <Route
              path="/login"
              element={
                <GuestOnlyRoute>
                  <LoginPage />
                </GuestOnlyRoute>
              }
            />
            <Route
              path="/signup"
              element={
                <GuestOnlyRoute>
                  <SignUpPage />
                </GuestOnlyRoute>
              }
            />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/certificates"
              element={
                <ProtectedRoute>
                  <CertificatesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/learn/:courseId"
              element={
                <ProtectedRoute>
                  <CourseViewerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </main>
      {!isStudio && <Footer />}
      <HelpLauncher />
      <CookieBanner />
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <SiteVisualsProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </SiteVisualsProvider>
    </AuthProvider>
  );
}

export default App;
