import React from 'react';
import { Link } from 'react-router-dom';

export const PrivacyPage: React.FC = () => (
  <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
    <h1 className="font-display text-3xl font-extrabold text-white">Privacy Policy</h1>
    <p className="mt-2 font-mono text-xs text-slate-400">Last updated: December 13, 2026</p>

    <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-300">
      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold text-white">1. Data Controller &amp; Who We Are</h2>
        <p>
          PcCharm™ (<span className="font-mono text-xs text-cyan-300">https://pccharm.site</span>) is an interactive technical learning and engineering studio operated by <strong>PcCharm™ Studio</strong> in strategic collaboration with <strong>SCDA</strong>. For all privacy inquiries, verified legal notices, data access requests, or deletion requests, contact our Data Protection &amp; Legal team at{' '}
          <a href="mailto:partners@pccharm.site" className="text-cyan-400 hover:underline">
            partners@pccharm.site
          </a>{' '}
          (security reports:{' '}
          <a href="mailto:security@pccharm.site" className="text-cyan-400 hover:underline">
            security@pccharm.site
          </a>
          ). Registered correspondence details are provided upon verified legal or regulatory request.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold text-white">2. Information We Collect</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-slate-300">
          <li>
            <strong>Account Data:</strong> Full name, email address, hashed authentication credentials, preferred learning track, and optional public profile details (username, bio, avatar).
          </li>
          <li>
            <strong>Learning &amp; Assessment Telemetry:</strong> Course enrollments, lesson completions, quiz scores, XP/streak activity, browser sandbox submissions, and issued certificate verification codes.
          </li>
          <li>
            <strong>Community &amp; Support:</strong> Forum posts, replies, support tickets, and waitlist/early-access submissions you choose to send us.
          </li>
          <li>
            <strong>Technical &amp; Storage Data:</strong> Essential browser <code className="text-xs text-cyan-300">localStorage</code> entries for authentication sessions and UI preferences, plus privacy-preserving edge telemetry.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold text-white">3. How We Use &amp; Share Data</h2>
        <p>
          We process your data solely to operate the learning platform, track progress, issue and verify certificates, provide optional AI study assistance, and respond to support requests. <strong>We do not sell personal data or learner profiles to third parties.</strong>
        </p>
        <p>We rely on the following infrastructure and service processors:</p>
        <ul className="list-disc space-y-1.5 pl-5 text-slate-300">
          <li><strong>Supabase</strong> — Authentication, PostgreSQL database (protected by Row-Level Security), and file storage.</li>
          <li><strong>Vercel &amp; Cloudflare</strong> — Application hosting, CDN delivery, DDoS protection, and aggregate web analytics.</li>
          <li><strong>Google Fonts</strong> — Typography assets served to your browser.</li>
          <li><strong>Groq</strong> — Stateless inference for the optional in-app AI study coach when invoked by you.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold text-white">4. Cookies, Local Storage &amp; Retention Schedule</h2>
        <p>
          We use strictly necessary browser storage (<code className="text-xs text-cyan-300">sb-*-auth-token</code> for authenticated sessions, <code className="text-xs text-cyan-300">pccharm_cookie_consent_v1</code> for your consent choice, and UI/sandbox state) plus privacy-preserving Cloudflare edge metrics and Google Fonts.
        </p>
        <p>
          <strong>Retention:</strong> Account profiles and learning progress are retained while your account is active. Upon a verified deletion request, personal profile data is purged within 30 days, except where minimal records must be retained to prevent abuse or preserve the integrity of issued certificate verification codes. All traffic is encrypted in transit via TLS 1.2/1.3, and database access is enforced server-side via Row-Level Security (RLS).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold text-white">5. Your Rights (GDPR / CCPA)</h2>
        <p>
          Depending on your jurisdiction, you have the right to access, correct, export, or delete your personal data, and to withdraw consent or object to certain processing. Email{' '}
          <a href="mailto:partners@pccharm.site" className="text-cyan-400 hover:underline">
            partners@pccharm.site
          </a>{' '}
          from your registered address and we will respond within 30 days.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold text-white">6. Minimum Age</h2>
        <p>
          PcCharm™ is intended for learners aged 13 and older (or 16 and older where required by local law, such as in the EEA/UK). We do not knowingly collect personal information from children below the applicable minimum age.
        </p>
      </section>
    </div>

    <div className="mt-10 flex items-center gap-6 border-t border-slate-800 pt-6 text-sm">
      <Link to="/" className="text-[#FF7E5F] hover:underline">
        ← Back to Overview
      </Link>
      <Link to="/terms" className="text-cyan-400 hover:underline">
        Read Terms of Service →
      </Link>
    </div>
  </div>
);

export const TermsPage: React.FC = () => (
  <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
    <h1 className="font-display text-3xl font-extrabold text-white">Terms of Service</h1>
    <p className="mt-2 font-mono text-xs text-slate-400">Last updated: December 13, 2026</p>

    <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-300">
      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold text-white">1. Acceptance of Terms</h2>
        <p>
          By creating an account or accessing PcCharm™ Academy, browser sandboxes, community spaces, or verification pages, you agree to these Terms of Service and our{' '}
          <Link to="/privacy" className="text-cyan-400 hover:underline">
            Privacy Policy
          </Link>
          . You must meet the minimum age requirement in your jurisdiction (at least 13, or 16 in the EEA/UK).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold text-white">2. Acceptable Use &amp; Ethical Security Conduct</h2>
        <p>
          All cybersecurity, capture-the-flag, and systems-engineering materials on PcCharm™ are provided strictly for <strong>authorized, ethical, and educational purposes</strong>. You agree not to:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-slate-300">
          <li>Use techniques learned on PcCharm™ against third-party systems without explicit written authorization.</li>
          <li>Attempt to disrupt, scrape abusively, or bypass access controls on PcCharm™ infrastructure or other learners&apos; accounts.</li>
          <li>Post unlawful, abusive, or infringing content in community channels.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold text-white">3. Intellectual Property &amp; Certificates</h2>
        <p>
          Course curricula, lab environments, branding, and platform software remain the intellectual property of PcCharm™ and its contributors. Code you write in sandboxes remains yours. Completion certificates verify completion of the corresponding PcCharm™ curriculum and assessments and may be revoked if obtained through fraud or abuse.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold text-white">4. Pricing, Refunds &amp; Disclaimers</h2>
        <p>
          Core Academy tracks are currently offered free of charge. Waitlists for upcoming products (such as Pro Services or Connect tiers) do not create a paid obligation unless separately agreed in writing. Where paid team training or Pro Services are contracted, refund and cancellation terms are governed by the applicable written statement of work. The platform is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of uninterrupted uptime or employment outcomes.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold text-white">5. Limitation of Liability &amp; Governing Law</h2>
        <p>
          To the maximum extent permitted by applicable law, PcCharm™ Studio shall not be liable for any indirect, incidental, special, or consequential damages arising from your use of the platform, browser sandboxes, or third-party links. These Terms are governed by applicable international commercial and consumer-protection laws of the operator&apos;s principal place of business, without prejudice to mandatory local consumer protections in your jurisdiction.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold text-white">6. Contact &amp; Termination</h2>
        <p>
          We may suspend or terminate accounts that violate these terms. You may delete your account at any time by contacting{' '}
          <a href="mailto:partners@pccharm.site" className="text-cyan-400 hover:underline">
            partners@pccharm.site
          </a>
          .
        </p>
      </section>
    </div>

    <div className="mt-10 flex items-center gap-6 border-t border-slate-800 pt-6 text-sm">
      <Link to="/" className="text-[#FF7E5F] hover:underline">
        ← Back to Overview
      </Link>
      <Link to="/privacy" className="text-cyan-400 hover:underline">
        Read Privacy Policy →
      </Link>
    </div>
  </div>
);
