import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { submitLead } from '../../services/leadsService';

export const Footer: React.FC = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError('');
    try {
      const { error: dbError } = await submitLead(email.trim(), 'newsletter');
      if (dbError) throw dbError;
      setSubmitted(true);
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Subscription failed. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <footer className="border-t border-slate-800/80 bg-[#050810] text-slate-400">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link to="/" className="inline-flex items-center gap-2.5 text-white no-underline">
              <img src="/icon.webp" alt="PcCharm" className="h-7 w-6 object-contain" />
              <span className="font-display text-lg font-extrabold">PcCharm™</span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-400">
              An integrated tech learning &amp; engineering ecosystem turning curiosity into verified engineering skill through structured tracks, live labs, and real builds.
            </p>
            <p className="mt-4 font-mono text-xs text-slate-500">
              Partnerships: <a href="mailto:partners@pccharm.site" className="text-cyan-400 hover:underline">partners@pccharm.site</a>
            </p>
          </div>

          <div className="lg:col-span-2">
            <h3 className="font-mono text-xs font-semibold tracking-wider text-slate-300 uppercase">
              Ecosystem
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/academy" className="hover:text-white">Academy</Link></li>
              <li><Link to="/aiforge" className="hover:text-white">AI Forge</Link></li>
              <li><Link to="/seclab" className="hover:text-white">SecLab</Link></li>
              <li><Link to="/connect" className="hover:text-white">Connect</Link></li>
              <li><Link to="/proservices" className="hover:text-white">Pro Services</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="font-mono text-xs font-semibold tracking-wider text-slate-300 uppercase">
              Resources
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/blog" className="hover:text-white">Engineering Notes</Link></li>
              <li><Link to="/community" className="hover:text-white">Community</Link></li>
              <li><Link to="/verify" className="hover:text-white">Verify Credential</Link></li>
              <li><Link to="/privacy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white">Terms of Service</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-4">
            <h3 className="font-mono text-xs font-semibold tracking-wider text-slate-300 uppercase">
              Engineering Dispatch
            </h3>
            <p className="mt-3 text-sm text-slate-400">
              New course releases, SecLab drills, and platform changelogs—zero spam.
            </p>
            {submitted ? (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Subscribed. We will keep you posted.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="mt-4 flex gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  placeholder="you@domain.com"
                  aria-label="Email for newsletter"
                  className="min-w-0 flex-1 rounded-xl border border-slate-800 bg-[#0E1422] px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-[#22D3EE]"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-4 py-2 text-sm font-semibold text-[#070A12] transition hover:brightness-110 disabled:opacity-60"
                >
                  {loading ? '...' : 'Join'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </form>
            )}
            {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-slate-800/80 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} PcCharm™. All rights reserved.</p>
          <div className="flex gap-4">
            <Link to="/privacy" className="hover:text-slate-300">Privacy</Link>
            <Link to="/terms" className="hover:text-slate-300">Terms</Link>
            <Link to="/verify" className="hover:text-slate-300">Credential Check</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
