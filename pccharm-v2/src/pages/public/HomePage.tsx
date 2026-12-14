import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Terminal,
  ShieldCheck,
  Brain,
  Users,
  Briefcase,
  GraduationCap,
  Building2,
  Landmark,
  CheckCircle2,
  Play,
  Layers,
  Award,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useSiteVisuals } from '../../features/theme/SiteVisualsContext';
import { fetchTracks } from '../../services/tracksService';
import type { CareerTrack, PublicPlatformStats } from '../../types/database';

const HERO_DEMOS = {
  web: {
    label: 'index.html',
    cmd: 'html-validate --strict index.html',
    output: [
      '✓ Semantic <main> & <h1> landmark verified',
      '✓ Zero accessibility violations',
      '+25 XP Lab Check Passed',
    ],
    code: `<main class="studio-card">\n  <h1>Engineer the Future</h1>\n  <p>Verified markup & live preview.</p>\n</main>`,
  },
  security: {
    label: 'seclab-audit.sh',
    cmd: 'nmap -sV --script vuln 10.10.24.8',
    output: [
      'PORT    STATE SERVICE VERSION',
      '22/tcp  open  ssh     OpenSSH 9.6',
      '443/tcp open  https   TLS 1.3 hardened',
      '✓ Target surface audited',
    ],
    code: `# SecLab Recon Drill\nssh -o StrictHostKeyChecking=yes analyst@lab\nss -tulpn | grep LISTEN`,
  },
  ai: {
    label: 'eval_pipeline.py',
    cmd: 'pytest -q evals/test_structured_output.py',
    output: [
      '12 passed in 0.18s (schema adherence 100%)',
      'Latency p95: 340ms',
      '✓ Ready for AI Forge deployment',
    ],
    code: `def verify_response(payload: dict) -> bool:\n    return "summary" in payload and len(payload["steps"]) >= 3`,
  },
};

export const HomePage: React.FC = () => {
  const { visuals } = useSiteVisuals();
  const [stats, setStats] = useState<PublicPlatformStats>({
    active_learners: null,
    published_courses: null,
    total_lessons: null,
  });
  const [tracks, setTracks] = useState<CareerTrack[]>([]);
  const [demoTab, setDemoTab] = useState<'web' | 'security' | 'ai'>('web');

  useEffect(() => {
    supabase
      .rpc('get_public_platform_stats')
      .then(({ data, error }) => {
        if (!error && data) {
          setStats({
            active_learners: typeof data.active_learners === 'number' ? data.active_learners : null,
            published_courses: typeof data.published_courses === 'number' ? data.published_courses : null,
            total_lessons: typeof data.total_lessons === 'number' ? data.total_lessons : null,
          });
        }
      });
    fetchTracks().then(setTracks);
  }, []);

  const currentDemo = HERO_DEMOS[demoTab];

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/80 bg-[radial-gradient(ellipse_at_top_right,_rgba(34,211,238,0.09),_transparent_45%),radial-gradient(ellipse_at_top_left,_rgba(255,126,95,0.08),_transparent_45%)]">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-700/80 bg-[#0E1422] px-3.5 py-1 text-xs font-medium text-slate-300">
              <span className="h-2 w-2 rounded-full bg-[#22D3EE]" />
              <span>{visuals.hero_badge || 'Early Access · Founding Cohort Open'}</span>
            </div>

            <h1 className="mt-5 font-display text-4xl leading-[1.08] font-extrabold text-white sm:text-5xl lg:text-6xl">
              {visuals.hero_headline ? (
                visuals.hero_headline
              ) : (
                <>
                  Igniting Minds.
                  <span className="block bg-gradient-to-r from-[#FF7E5F] via-[#FEB47B] to-[#22D3EE] bg-clip-text text-transparent">
                    Engineering the Future.
                  </span>
                </>
              )}
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              PcCharm turns curiosity into verified engineering skill. Follow role-based Career Tracks, test real code in browser-native sandboxes, and earn verifiable credentials across Software, Cybersecurity, AI, and Cloud.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/academy"
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF7E5F] px-6 py-3 text-sm font-semibold text-[#070A12] shadow-lg shadow-[#FF7E5F]/20 transition hover:brightness-110"
              >
                Explore Tracks &amp; Courses
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0E1422] px-6 py-3 text-sm font-semibold text-white transition hover:border-cyan-400/50"
              >
                Join Founding Cohort
              </Link>
            </div>

            <div className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-slate-800/80 pt-6">
              <div>
                <div className="font-mono text-2xl font-bold text-white">
                  {stats.active_learners !== null ? stats.active_learners.toLocaleString() : '—'}
                </div>
                <div className="text-xs text-slate-400">Active Learners</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-cyan-300">
                  {stats.published_courses !== null ? stats.published_courses.toLocaleString() : '—'}
                </div>
                <div className="text-xs text-slate-400">Published Courses</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-[#FF7E5F]">
                  {stats.total_lessons !== null ? stats.total_lessons.toLocaleString() : '—'}
                </div>
                <div className="text-xs text-slate-400">Structured Lessons</div>
              </div>
            </div>
          </div>

          {/* Interactive Studio Preview Widget */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1020] shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 bg-[#0E1422] px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                  <span className="ml-2 font-mono text-xs text-slate-400">{currentDemo.label}</span>
                </div>
                <div className="flex gap-1">
                  {(['web', 'security', 'ai'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setDemoTab(tab)}
                      className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium uppercase transition ${
                        demoTab === tab
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4">
                <pre className="overflow-x-auto rounded-xl border border-slate-800/90 bg-[#060911] p-3.5 font-mono text-xs leading-relaxed text-slate-200">
                  <code>{currentDemo.code}</code>
                </pre>

                <div className="mt-3 rounded-xl border border-slate-800/90 bg-[#070A12] p-3.5 font-mono text-xs">
                  <div className="flex items-center gap-2 text-slate-400">
                    <Play className="h-3 w-3 text-[#FF7E5F]" />
                    <span>$ {currentDemo.cmd}</span>
                  </div>
                  <div className="mt-2 space-y-1">
                    {currentDemo.output.map((line) => (
                      <div
                        key={line}
                        className={
                          line.startsWith('✓') || line.startsWith('+')
                            ? 'text-emerald-400'
                            : 'text-slate-300'
                        }
                      >
                        {line}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Learn -> Prove -> Ship Loop */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold tracking-widest text-cyan-400 uppercase">
            How Courses Work
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-white">
            The Learn → Prove → Ship Mastery Loop
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Every PcCharm course replaces passive reading with structured practice, sandbox execution, and verifiable proof of skill.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            {
              step: '01 · LEARN',
              title: 'Focused Studio Briefs',
              desc: 'Read structured technical modules with synced cloud notes, copyable patterns, and keyboard-first navigation.',
              icon: Layers,
              color: 'text-[#FF7E5F]',
            },
            {
              step: '02 · PROVE',
              title: 'Live Browser Sandboxes',
              desc: 'Run HTML/CSS/JS live previews, JavaScript assertions, SQL checks, and SecLab drills directly inside the viewer.',
              icon: Terminal,
              color: 'text-[#22D3EE]',
            },
            {
              step: '03 · SHIP',
              title: 'Quizzes & Verifiable Proof',
              desc: 'Pass module assessments & final exams to unlock verifiable certificates with public lookup codes.',
              icon: Award,
              color: 'text-emerald-400',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-800/90 bg-[#0E1422] p-6 transition hover:border-slate-700"
              >
                <div className="flex items-center justify-between">
                  <span className={`font-mono text-xs font-semibold ${item.color}`}>{item.step}</span>
                  <Icon className={`h-5 w-5 ${item.color}`} />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Career Tracks */}
      <section className="border-y border-slate-800/80 bg-[#0B1020]/70 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-semibold tracking-widest text-[#FF7E5F] uppercase">
                Guided Pathways
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-white">
                Role-Based Career Tracks
              </h2>
            </div>
            <Link
              to="/academy"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-400 hover:underline"
            >
              Browse full catalog <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {tracks.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-6 text-sm text-slate-400 md:col-span-2">
                Career Tracks are configured dynamically by PcCharm Admins.
              </div>
            ) : (
              tracks.map((track) => (
              <Link
                key={track.id}
                to={`/academy?track=${track.slug}`}
                className="group rounded-2xl border border-slate-800 bg-[#0E1422] p-6 transition hover:border-cyan-500/40"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 font-mono text-[11px] text-slate-300">
                    {track.courseIds.length} Courses · ~{track.estimatedHours}h
                  </span>
                  <span className="font-mono text-xs text-cyan-400 group-hover:translate-x-0.5 transition">
                    Open Track →
                  </span>
                </div>
                <h3 className="mt-4 font-display text-xl font-bold text-white">{track.title}</h3>
                <p className="mt-1.5 text-sm text-slate-400">{track.tagline}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {track.skills.slice(0, 4).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md border border-slate-800 bg-[#070A12] px-2 py-0.5 text-xs text-slate-300"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </Link>
            )))}
          </div>
        </div>
      </section>

      {/* Integrated Ecosystem Pillars */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold tracking-widest text-cyan-400 uppercase">
            One Integrated Ecosystem
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-white">
            Learn, Experiment, Connect, Deploy
          </h2>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              title: 'Academy',
              status: 'Live',
              desc: 'Structured courses, tracks, quizzes & verifiable certificates.',
              to: '/academy',
              icon: GraduationCap,
              live: true,
            },
            {
              title: 'Connect',
              status: 'Live Preview',
              desc: 'Peer collaboration, project sharing & mentorship network.',
              to: '/connect',
              icon: Users,
              live: true,
            },
            {
              title: 'AI Forge',
              status: 'In Build',
              desc: 'Applied LLM sandboxes, eval pipelines & AI engineering labs.',
              to: '/aiforge',
              icon: Brain,
              live: false,
            },
            {
              title: 'SecLab',
              status: 'In Build',
              desc: 'Offensive/defensive cybersecurity ranges & CTF challenges.',
              to: '/seclab',
              icon: ShieldCheck,
              live: false,
            },
            {
              title: 'Pro Services',
              status: 'Partner Intake',
              desc: 'Enterprise upskilling, security audits & vetted engineering teams.',
              to: '/proservices',
              icon: Briefcase,
              live: false,
            },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Link
                key={pillar.title}
                to={pillar.to}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0E1422] p-5 transition hover:border-slate-700"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <Icon className="h-5 w-5 text-[#FF7E5F]" />
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        pillar.live
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {pillar.status}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-white">
                    PcCharm {pillar.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{pillar.desc}</p>
                </div>
                <span className="mt-4 font-mono text-xs text-cyan-400">Explore →</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Solutions & Partner Section */}
      <section className="border-t border-slate-800/80 bg-[#0B1020]/50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-3">
            {[
              {
                icon: GraduationCap,
                title: 'For Individuals',
                desc: 'Build a verified portfolio across full-stack, AI, and cybersecurity.',
                points: ['Guided Career Tracks', 'Browser-Native Sandboxes', 'Verifiable Certificates'],
                cta: 'Start Learning',
                to: '/signup',
              },
              {
                icon: Building2,
                title: 'For Enterprises',
                desc: 'Upskill engineering teams and partner with PcCharm Pro Services.',
                points: ['Custom Technical Training', 'Security & AI Readiness', 'Vetted Talent Pipeline'],
                cta: 'Enterprise Inquiry',
                to: '/proservices',
              },
              {
                icon: Landmark,
                title: 'For Institutions',
                desc: 'Integrate hands-on curriculum and sandboxed labs into academic cohorts.',
                points: ['Curriculum Licensing', 'Cohort Progress Telemetry', 'Faculty Onboarding'],
                cta: 'Partner With Us',
                to: '/connect',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.title} className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0E1422] p-6">
                  <div>
                    <Icon className="h-6 w-6 text-cyan-400" />
                    <h3 className="mt-4 font-display text-xl font-bold text-white">{card.title}</h3>
                    <p className="mt-2 text-sm text-slate-400">{card.desc}</p>
                    <ul className="mt-4 space-y-2 text-xs text-slate-300">
                      {card.points.map((pt) => (
                        <li key={pt} className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          {pt}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    to={card.to}
                    className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#FF7E5F] hover:underline"
                  >
                    {card.cta} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              );
            })}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0E1422] px-6 py-4">
            <div className="flex items-center gap-3">
              <img src="/scda.webp" alt="SCDA Partner" width={40} height={40} loading="lazy" className="h-10 w-10 object-contain" />
              <div>
                <div className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
                  In Partnership With SCDA
                </div>
                <div className="text-xs text-slate-400">
                  Collaborating on practical digital &amp; cybersecurity capacity building.
                </div>
              </div>
            </div>
            <a
              href="mailto:partners@pccharm.site"
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-cyan-300 transition hover:border-cyan-400/50"
            >
              partners@pccharm.site
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
