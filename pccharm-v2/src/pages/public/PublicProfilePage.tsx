import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Award,
  ExternalLink,
  Flame,
  Github,
  Globe,
  Linkedin,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface PassportProfile {
  id: string;
  username?: string | null;
  full_name?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
  github_url?: string | null;
  linkedin_url?: string | null;
  portfolio_url?: string | null;
  preferred_track?: string | null;
  xp_total: number;
  streak_days: number;
  created_at?: string;
}

interface PassportCertificate {
  id: string;
  course_id: string;
  course_title: string;
  verification_code: string;
  issued_at: string;
}

export const PublicProfilePage: React.FC = () => {
  const { username } = useParams<{ username: string }>();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<PassportProfile | null>(null);
  const [certificates, setCertificates] = useState<PassportCertificate[]>([]);

  useEffect(() => {
    let active = true;
    const loadPassport = async () => {
      if (!username) {
        setLoading(false);
        return;
      }
      setLoading(true);
      const { data, error } = await supabase.rpc('get_public_passport', {
        p_handle: username,
      });
      if (!active) return;
      if (!error && data && data.found && data.profile) {
        setProfile(data.profile as PassportProfile);
        setCertificates((data.certificates || []) as PassportCertificate[]);
      } else {
        setProfile(null);
        setCertificates([]);
      }
      setLoading(false);
    };
    loadPassport();
    return () => {
      active = false;
    };
  }, [username]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <div className="h-64 animate-pulse rounded-3xl border border-slate-800 bg-[#0E1422]" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="rounded-3xl border border-slate-800 bg-[#0E1422] p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-700 bg-[#070A12] text-slate-400">
            <User className="h-6 w-6" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-white">
            Public Skills Passport Not Found
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            This learner profile is either private or does not exist.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/academy"
              className="rounded-xl bg-[#FF7E5F] px-5 py-2.5 text-xs font-semibold text-[#070A12]"
            >
              Explore Academy
            </Link>
            <Link
              to="/verify"
              className="rounded-xl border border-slate-700 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:text-white"
            >
              Verify a Certificate
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Header Card */}
      <div className="rounded-3xl border border-slate-800 bg-[#0E1422] p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name || 'Learner'}
                className="h-20 w-20 rounded-2xl border border-slate-700 object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-slate-700 bg-[#070A12] font-display text-2xl font-bold text-[#FF7E5F]">
                {(profile.full_name || 'P').charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
                  {profile.full_name || 'PcCharm Learner'}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                  <ShieldCheck className="h-3 w-3" /> Verified Passport
                </span>
              </div>
              {profile.username && (
                <p className="mt-0.5 font-mono text-xs text-slate-400">@{profile.username}</p>
              )}
              {profile.preferred_track && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] text-cyan-300">
                  <Sparkles className="h-3 w-3" /> Track: {profile.preferred_track}
                </p>
              )}
            </div>
          </div>

          <div className="flex gap-3">
            <div className="rounded-2xl border border-slate-800 bg-[#070A12] px-4 py-3 text-center">
              <div className="font-mono text-lg font-bold text-[#FF7E5F]">
                {profile.xp_total.toLocaleString()}
              </div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                Total XP
              </div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#070A12] px-4 py-3 text-center">
              <div className="flex items-center justify-center gap-1 font-mono text-lg font-bold text-amber-300">
                <Flame className="h-4 w-4" /> {profile.streak_days}
              </div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                Day Streak
              </div>
            </div>
          </div>
        </div>

        {profile.bio && (
          <p className="mt-5 text-sm leading-relaxed text-slate-300">{profile.bio}</p>
        )}

        {(profile.github_url || profile.linkedin_url || profile.portfolio_url) && (
          <div className="mt-5 flex flex-wrap gap-2.5 border-t border-slate-800 pt-5 text-xs">
            {profile.github_url && (
              <a
                href={profile.github_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2 text-slate-300 hover:border-slate-500 hover:text-white"
              >
                <Github className="h-3.5 w-3.5" /> GitHub
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
            )}
            {profile.linkedin_url && (
              <a
                href={profile.linkedin_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2 text-slate-300 hover:border-slate-500 hover:text-white"
              >
                <Linkedin className="h-3.5 w-3.5" /> LinkedIn
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
            )}
            {profile.portfolio_url && (
              <a
                href={profile.portfolio_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2 text-slate-300 hover:border-slate-500 hover:text-white"
              >
                <Globe className="h-3.5 w-3.5" /> Portfolio
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
            )}
          </div>
        )}
      </div>

      {/* Verified Certificates */}
      <section className="mt-8">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
          <Award className="h-5 w-5 text-[#FF7E5F]" /> Verified Credentials ({certificates.length})
        </h2>
        {certificates.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-slate-800 bg-[#0E1422]/60 p-8 text-center text-sm text-slate-400">
            No published course certificates yet.
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0E1422] p-5"
              >
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-400">
                    PcCharm Verified
                  </span>
                  <h3 className="mt-1 font-display text-base font-bold text-white">
                    {cert.course_title}
                  </h3>
                  <p className="mt-1 font-mono text-xs text-slate-400">
                    Code: {cert.verification_code}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
                  <span className="text-slate-500">
                    Issued {new Date(cert.issued_at).toLocaleDateString()}
                  </span>
                  <Link
                    to={`/verify/${encodeURIComponent(cert.verification_code)}`}
                    className="font-semibold text-[#22D3EE] hover:underline"
                  >
                    Verify →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
