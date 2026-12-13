import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, X } from 'lucide-react';

const CONSENT_KEY = 'pccharm_cookie_consent_v1';

export const CookieBanner: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CONSENT_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  if (!visible) return null;

  const handleChoice = (choice: 'accepted' | 'essential') => {
    try {
      localStorage.setItem(CONSENT_KEY, choice);
    } catch {
      // ignore storage errors
    }
    setVisible(false);
  };

  return (
    <aside
      aria-label="Privacy and storage notice"
      className="fixed bottom-4 left-4 z-40 max-w-md rounded-2xl border border-slate-800 bg-[#0E1422]/95 p-4 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" />
        <div className="flex-1 text-xs leading-relaxed text-slate-300">
          <p className="font-semibold text-white">Storage &amp; Privacy Notice</p>
          <p className="mt-1 text-slate-400">
            PcCharm™ uses essential local storage for authentication and learning progress, plus privacy-preserving edge analytics.{' '}
            <Link to="/privacy" className="text-cyan-400 hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleChoice('accepted')}
              className="rounded-lg bg-[#FF7E5F] px-3 py-1.5 text-xs font-semibold text-[#070A12] transition hover:brightness-110"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => handleChoice('essential')}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              Essential Only
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => handleChoice('essential')}
          aria-label="Dismiss privacy notice"
          className="text-slate-500 transition hover:text-slate-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
};
