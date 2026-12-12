import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Brain, ShieldCheck, Users, Briefcase, CheckCircle2, ArrowRight } from 'lucide-react';
import { submitLead } from '../../services/leadsService';

interface EcosystemVariant {
  id: 'all' | 'aiforge' | 'seclab' | 'connect' | 'proservices';
  badge: string;
  title: string;
  headline: string;
  description: string;
  highlights: string[];
}

const VARIANTS: Record<EcosystemVariant['id'], EcosystemVariant> = {
  all: {
    id: 'all',
    badge: 'PcCharm Ecosystem',
    title: 'One Platform. Four Engineering Pillars.',
    headline: 'Academy, Sandboxes, Network & Enterprise Delivery.',
    description:
      'PcCharm connects structured education with applied security ranges, AI experimentation, peer collaboration, and enterprise solutions.',
    highlights: [
      'Academy: Live tracks, structured lessons & verified certificates',
      'AI Forge: Applied LLM workflows, prompt evals & model sandboxes',
      'SecLab: Defensive & offensive cybersecurity drills and CTF challenges',
      'Connect & Pro Services: Peer collaboration, mentorship & client delivery',
    ],
  },
  aiforge: {
    id: 'aiforge',
    badge: 'PcCharm AI Forge',
    title: 'Crafting Intelligence. Forging Innovators.',
    headline: 'Applied AI Engineering & Evaluation Hub',
    description:
      'Move past surface-level prompting. Build deterministic LLM workflows, structured extraction pipelines, and Python data experiments.',
    highlights: [
      'Structured JSON output & regression eval labs',
      'Python + API integration blueprints',
      'Early access rollout synchronized with Academy AI Track',
    ],
  },
  seclab: {
    id: 'seclab',
    badge: 'PcCharm SecLab',
    title: 'Defend. Disrupt. Dominate.',
    headline: 'Practical Cybersecurity & CTF Ranges',
    description:
      'Sharpen offensive and defensive security skills through realistic log analysis, network hardening, and flag-verified challenges.',
    highlights: [
      'Linux privilege escalation & network surface drills',
      'Packet & log investigation scenarios',
      'Tracks directly tied to Security Operator certification',
    ],
  },
  connect: {
    id: 'connect',
    badge: 'PcCharm Connect',
    title: 'Where Tech Minds Unite.',
    headline: 'Peer Review, Mentors & Project Collaboration',
    description:
      'Find collaborators for flagship builds, request architecture feedback, and connect with mentors and institutional cohorts.',
    highlights: [
      'Mission peer-review & portfolio showcase',
      'Mentor matching & cohort study rooms',
      'Academic & community partnership onboarding',
    ],
  },
  proservices: {
    id: 'proservices',
    badge: 'PcCharm Pro Services',
    title: 'Smart Solutions. Skilled People.',
    headline: 'Enterprise Training & Engineering Advisory',
    description:
      'Partner with PcCharm for custom workforce upskilling, web & AI implementation, and practical cybersecurity readiness audits.',
    highlights: [
      'Custom corporate engineering & security bootcamps',
      'Web, cloud & AI integration consulting',
      'Direct access to top-performing Academy graduates',
    ],
  },
};

export const EcosystemPage: React.FC<{ variant?: EcosystemVariant['id'] }> = ({
  variant = 'all',
}) => {
  const data = VARIANTS[variant];
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError('');
    try {
      const { error: dbErr } = await submitLead(
        email.trim(),
        variant === 'all' ? 'ecosystem' : variant
      );
      if (dbErr) throw dbErr;
      setSubmitted(true);
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-slate-800 bg-[#0E1422] p-8 sm:p-12">
        <span className="inline-block rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 font-mono text-xs font-semibold text-cyan-300">
          {data.badge}
        </span>
        <h1 className="mt-4 font-display text-3xl font-extrabold text-white sm:text-5xl">
          {data.title}
        </h1>
        <p className="mt-2 font-mono text-sm text-[#FF7E5F]">{data.headline}</p>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">{data.description}</p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {data.highlights.map((item) => (
            <div
              key={item}
              className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-[#070A12] p-4 text-sm text-slate-200"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{item}</span>
            </div>
          ))}
        </div>

        <div className="mt-10 grid gap-6 border-t border-slate-800 pt-8 md:grid-cols-2 md:items-center">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Request Early Access</h2>
            <p className="mt-1 text-sm text-slate-400">
              Join the waitlist for {data.badge} updates and cohort openings.
            </p>
          </div>
          <div>
            {submitted ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>You are on the {data.badge} priority list.</span>
              </div>
            ) : (
              <form onSubmit={handleJoin} className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  placeholder="Enter your email"
                  className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-[#070A12] px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-[#22D3EE]"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FF7E5F] px-5 py-2.5 text-sm font-semibold text-[#070A12] transition hover:brightness-110 disabled:opacity-60"
                >
                  {loading ? 'Submitting...' : 'Notify Me'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}
            {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { to: '/aiforge', label: 'AI Forge', icon: Brain, desc: 'AI & LLM sandboxes' },
          { to: '/seclab', label: 'SecLab', icon: ShieldCheck, desc: 'Cybersecurity ranges' },
          { to: '/connect', label: 'Connect', icon: Users, desc: 'Mentors & cohorts' },
          { to: '/proservices', label: 'Pro Services', icon: Briefcase, desc: 'Enterprise advisory' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`rounded-2xl border p-5 transition ${
                variant === item.to.slice(1)
                  ? 'border-cyan-500/50 bg-cyan-500/10'
                  : 'border-slate-800 bg-[#0E1422] hover:border-slate-700'
              }`}
            >
              <Icon className="h-5 w-5 text-[#FF7E5F]" />
              <div className="mt-3 font-display font-bold text-white">{item.label}</div>
              <div className="text-xs text-slate-400">{item.desc}</div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
