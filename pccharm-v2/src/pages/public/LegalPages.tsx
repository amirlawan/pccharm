import React from 'react';
import { Link } from 'react-router-dom';

export const PrivacyPage: React.FC = () => (
  <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
    <h1 className="font-display text-3xl font-extrabold text-white">Privacy Policy</h1>
    <p className="mt-2 font-mono text-xs text-slate-400">Last updated: December 2026</p>
    <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-300">
      <p>
        PcCharm™ collects only the account and learning telemetry required to deliver your courses, track module progress, and verify earned credentials.
      </p>
      <p>
        Authentication and database persistence are managed via Supabase with Row-Level Security (RLS). We do not sell learner profiles or waitlist email addresses to third parties.
      </p>
      <p>
        For data deletion or privacy questions, contact{' '}
        <a href="mailto:partners@pccharm.site" className="text-cyan-400 hover:underline">
          partners@pccharm.site
        </a>
        .
      </p>
    </div>
    <Link to="/" className="mt-8 inline-block text-sm text-[#FF7E5F] hover:underline">
      ← Back to Overview
    </Link>
  </div>
);

export const TermsPage: React.FC = () => (
  <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
    <h1 className="font-display text-3xl font-extrabold text-white">Terms of Service</h1>
    <p className="mt-2 font-mono text-xs text-slate-400">Last updated: December 2026</p>
    <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-300">
      <p>
        By accessing PcCharm™ Academy, sandboxes, and community resources, you agree to use all cybersecurity and technical training materials strictly for authorized, ethical, and educational purposes.
      </p>
      <p>
        Course certificates verify completion of the corresponding PcCharm curriculum and assessments.
      </p>
    </div>
    <Link to="/" className="mt-8 inline-block text-sm text-[#FF7E5F] hover:underline">
      ← Back to Overview
    </Link>
  </div>
);
