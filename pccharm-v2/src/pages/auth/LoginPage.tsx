import React, { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Mail, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../features/auth/AuthContext';

function formatSignInError(rawMessage: string): string {
  const msg = rawMessage.toLowerCase();
  if (msg.includes('invalid login credentials') || msg.includes('invalid_credentials')) {
    return 'Incorrect email or password. Please double-check your details and try again.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Your email is not confirmed yet. Check your inbox for the verification link.';
  }
  if (msg.includes('too many requests') || msg.includes('rate limit')) {
    return 'Too many sign-in attempts. Please wait a minute and try again.';
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'Connection issue — please check your internet and try again.';
  }
  return 'We couldn’t sign you in. Please check your email and password or reset your password below.';
}

function formatResetError(rawMessage: string): string {
  const msg = rawMessage.toLowerCase();
  if (msg.includes('too many requests') || msg.includes('rate limit')) {
    return 'Too many reset requests. Please wait a minute before trying again.';
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'Connection issue — please check your internet and try again.';
  }
  return 'We couldn’t send the recovery email right now. Please verify the address and try again.';
}

function safeNextPath(nextParam: string | null): string {
  if (!nextParam) return '/dashboard';
  // Only allow relative internal paths to prevent open-redirect attacks
  if (nextParam.startsWith('/') && !nextParam.startsWith('//')) {
    return nextParam;
  }
  return '/dashboard';
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = safeNextPath(searchParams.get('next'));
  const { user, loading: authLoading, isPasswordRecovery } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  if (authLoading) {
    return (
      <div className="flex min-h-[calc(100vh-140px)] flex-col items-center justify-center gap-3">
        <img src="/icon.webp" alt="PcCharm" className="h-10 w-9 animate-pulse" />
        <span className="font-mono text-xs text-slate-400">Checking session...</span>
      </div>
    );
  }

  if (user && !isPasswordRecovery) {
    return <Navigate to={nextPath} replace />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setError(formatSignInError(signInError.message));
      setLoading(false);
      return;
    }

    navigate(nextPath, { replace: true });
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Enter your account email first.');
      return;
    }
    setLoading(true);
    setError('');

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/dashboard`,
    });

    setLoading(false);
    if (resetError) {
      setError(formatResetError(resetError.message));
    } else {
      setResetSent(true);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md items-center px-4 py-14">
      <div className="w-full rounded-2xl border border-slate-800 bg-[#0E1422] p-7 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <img src="/icon.webp" alt="PcCharm" className="h-9 w-8 object-contain" />
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              {resetMode ? 'Reset Password' : 'Welcome back'}
            </h1>
            <p className="text-xs text-slate-400">
              {resetMode
                ? 'Receive a secure recovery link via email.'
                : 'Sign in with your existing PcCharm account.'}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {resetSent && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>Recovery link sent. Check your inbox and spam folder.</span>
          </div>
        )}

        <form onSubmit={resetMode ? handleResetPassword : handleLogin} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-slate-300">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="engineer@pccharm.site"
                className="w-full rounded-xl border border-slate-700/80 bg-[#070A12] py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 outline-none focus:border-[#22D3EE]"
              />
            </div>
          </div>

          {!resetMode && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="login-password" className="text-xs font-medium text-slate-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetMode(true);
                    setError('');
                    setResetSent(false);
                  }}
                  className="text-xs text-cyan-400 hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-700/80 bg-[#070A12] py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 outline-none focus:border-[#22D3EE]"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF7E5F] py-2.5 text-sm font-semibold text-[#070A12] transition hover:brightness-110 disabled:opacity-60"
          >
            {loading ? 'Processing...' : resetMode ? 'Send Recovery Link' : 'Sign In to Studio'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-5 border-t border-slate-800 pt-4 text-center text-xs text-slate-400">
          {resetMode ? (
            <button
              type="button"
              onClick={() => {
                setResetMode(false);
                setError('');
              }}
              className="font-medium text-cyan-400 hover:underline"
            >
              Back to Sign In
            </button>
          ) : (
            <>
              New to PcCharm?{' '}
              <Link to="/signup" className="font-semibold text-[#FF7E5F] hover:underline">
                Create an account
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
