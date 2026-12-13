import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { User, Mail, Lock, ArrowRight, AlertCircle, CheckCircle2, Sparkles } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../features/auth/AuthContext';
import { fetchTracks } from '../../services/tracksService';
import type { CareerTrack } from '../../types/database';

export const SignUpPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tracks, setTracks] = useState<CareerTrack[]>([]);
  const [goalTrack, setGoalTrack] = useState('');

  useEffect(() => {
    fetchTracks().then((list) => {
      setTracks(list);
      if (list[0]) setGoalTrack(list[0].slug);
    });
  }, []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  if (authLoading) {
    return (
      <div className="flex min-h-[calc(100vh-140px)] flex-col items-center justify-center gap-3">
        <img src="/icon.webp" alt="PcCharm" className="h-10 w-9 animate-pulse" />
        <span className="font-mono text-xs text-slate-400">Checking session...</span>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 3) {
      setError('Full name must be at least 3 characters.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please agree to the Terms of Service and Privacy Policy to continue.');
      return;
    }

    setLoading(true);
    setError('');

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          preferred_track: goalTrack,
        },
      },
    });

    setLoading(false);

    if (signUpError) {
      setError(signUpError.message);
      return;
    }

    localStorage.setItem('pccharm_preferred_track', goalTrack);

    if (data.session) {
      navigate('/dashboard');
    } else {
      setNeedsConfirmation(true);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-lg items-center px-4 py-14">
      <div className="w-full rounded-2xl border border-slate-800 bg-[#0E1422] p-7 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <img src="/icon.webp" alt="PcCharm" className="h-9 w-8 object-contain" />
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Join PcCharm™ Studio</h1>
            <p className="text-xs text-slate-400">
              Start learning with live browser sandboxes &amp; guided tracks.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {needsConfirmation ? (
          <div className="space-y-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-sm text-emerald-100">
            <div className="flex items-center gap-2 font-semibold text-emerald-300">
              <CheckCircle2 className="h-5 w-5" />
              Check your email to confirm your account
            </div>
            <p className="text-xs leading-relaxed text-emerald-200/80">
              We sent a verification link to <strong>{email}</strong>. Once confirmed, sign in to launch your learning studio.
            </p>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950"
            >
              Go to Sign In <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSignUp} className="space-y-4">
            <div>
              <label htmlFor="signup-name" className="mb-1.5 block text-xs font-medium text-slate-300">
                Full Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="signup-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ada Lovelace"
                  className="w-full rounded-xl border border-slate-700/80 bg-[#070A12] py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 outline-none focus:border-[#22D3EE]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-email" className="mb-1.5 block text-xs font-medium text-slate-300">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="signup-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full rounded-xl border border-slate-700/80 bg-[#070A12] py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 outline-none focus:border-[#22D3EE]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-password" className="mb-1.5 block text-xs font-medium text-slate-300">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="signup-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-slate-700/80 bg-[#070A12] py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 outline-none focus:border-[#22D3EE]"
                />
              </div>
            </div>

            {tracks.length > 0 && (
              <div>
                <label htmlFor="signup-track" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Sparkles className="h-3.5 w-3.5 text-[#FF7E5F]" />
                  Primary Goal / Track
                </label>
                <select
                  id="signup-track"
                  value={goalTrack}
                  onChange={(e) => setGoalTrack(e.target.value)}
                  className="w-full rounded-xl border border-slate-700/80 bg-[#070A12] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#22D3EE]"
                >
                  {tracks.map((t) => (
                    <option key={t.id} value={t.slug}>
                      {t.title} — {t.roleOutcome}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                required
                className="mt-0.5 h-4 w-4 rounded border-slate-700 bg-[#070A12] accent-[#FF7E5F]"
              />
              <span>
                I agree to the{' '}
                <Link to="/terms" target="_blank" className="text-cyan-400 hover:underline">
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link to="/privacy" target="_blank" className="text-cyan-400 hover:underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF7E5F] py-2.5 text-sm font-semibold text-[#070A12] transition hover:brightness-110 disabled:opacity-60"
            >
              {loading ? 'Creating account...' : 'Create Free Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        )}

        <div className="mt-5 border-t border-slate-800 pt-4 text-center text-xs text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-cyan-400 hover:underline">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
};
