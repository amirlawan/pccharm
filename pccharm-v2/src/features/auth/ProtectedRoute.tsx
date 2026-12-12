import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

export const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  requireAdmin?: boolean;
}> = ({ children, requireAdmin = false }) => {
  const { user, canAccessAdminPanel, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4">
        <img src="/icon.webp" alt="PcCharm" className="h-12 w-11 animate-pulse" />
        <p className="font-mono text-xs tracking-widest text-slate-400 uppercase">
          Verifying session...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (requireAdmin && !canAccessAdminPanel) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

function safeRedirectPath(search: string): string {
  const nextParam = new URLSearchParams(search).get('next');
  if (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')) {
    return nextParam;
  }
  return '/dashboard';
}

export const GuestOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4">
        <img src="/icon.webp" alt="PcCharm" className="h-12 w-11 animate-pulse" />
        <p className="font-mono text-xs tracking-widest text-slate-400 uppercase">
          Verifying session...
        </p>
      </div>
    );
  }

  if (user) {
    return <Navigate to={safeRedirectPath(location.search)} replace />;
  }

  return <>{children}</>;
};
