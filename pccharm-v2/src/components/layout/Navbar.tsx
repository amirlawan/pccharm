import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, Search, Shield, LogOut, LayoutDashboard, Award, ChevronDown } from 'lucide-react';
import { useAuth } from '../../features/auth/AuthContext';
import { supabase } from '../../lib/supabase';
import { CommandPalette } from './CommandPalette';

export const Navbar: React.FC = () => {
  const { user, profile, canAccessAdminPanel, role } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [ecosystemOpen, setEcosystemOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition ${
      isActive ? 'text-white' : 'text-slate-400 hover:text-slate-100'
    }`;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070A12]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5 text-white no-underline">
            <img src="/icon.webp" alt="PcCharm" width={28} height={32} className="h-8 w-7 object-contain" />
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-lg font-extrabold tracking-tight text-white">
                PcCharm<sup className="text-[10px] text-[#FF7E5F]">™</sup>
              </span>
              <span className="hidden rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-cyan-300 sm:inline-block">
                STUDIO 2.0
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 lg:flex" aria-label="Main navigation">
            <NavLink to="/" end className={navLinkClass}>
              Overview
            </NavLink>
            <NavLink to="/academy" className={navLinkClass}>
              Academy
            </NavLink>

            <div
              className="relative"
              onMouseEnter={() => setEcosystemOpen(true)}
              onMouseLeave={() => setEcosystemOpen(false)}
            >
              <button
                type="button"
                onClick={() => setEcosystemOpen((o) => !o)}
                className="flex items-center gap-1 text-sm font-medium text-slate-400 transition hover:text-slate-100"
              >
                Ecosystem <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {ecosystemOpen && (
                <div className="absolute top-full left-0 pt-2">
                  <div className="w-64 rounded-2xl border border-slate-800 bg-[#0E1422] p-2 shadow-2xl">
                    <Link
                      to="/ecosystem"
                      onClick={() => setEcosystemOpen(false)}
                      className="block rounded-xl px-3 py-2 text-sm hover:bg-slate-800/70"
                    >
                      <div className="font-semibold text-white">All Ecosystem Pillars</div>
                      <div className="text-xs text-slate-400">Academy, Labs, Connect & Pro</div>
                    </Link>
                    <Link
                      to="/aiforge"
                      onClick={() => setEcosystemOpen(false)}
                      className="block rounded-xl px-3 py-2 text-sm hover:bg-slate-800/70"
                    >
                      <div className="font-semibold text-white">AI Forge</div>
                      <div className="text-xs text-slate-400">Applied LLM & model sandboxes</div>
                    </Link>
                    <Link
                      to="/seclab"
                      onClick={() => setEcosystemOpen(false)}
                      className="block rounded-xl px-3 py-2 text-sm hover:bg-slate-800/70"
                    >
                      <div className="font-semibold text-white">SecLab</div>
                      <div className="text-xs text-slate-400">Defensive & CTF security ranges</div>
                    </Link>
                    <Link
                      to="/connect"
                      onClick={() => setEcosystemOpen(false)}
                      className="block rounded-xl px-3 py-2 text-sm hover:bg-slate-800/70"
                    >
                      <div className="font-semibold text-white">PcCharm Connect</div>
                      <div className="text-xs text-slate-400">Peer collaboration & mentorship</div>
                    </Link>
                    <Link
                      to="/proservices"
                      onClick={() => setEcosystemOpen(false)}
                      className="block rounded-xl px-3 py-2 text-sm hover:bg-slate-800/70"
                    >
                      <div className="font-semibold text-white">Pro Services</div>
                      <div className="text-xs text-slate-400">Enterprise training & consulting</div>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <NavLink to="/blog" className={navLinkClass}>
              Engineering Notes
            </NavLink>
            <NavLink to="/community" className={navLinkClass}>
              Community
            </NavLink>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open quick command search"
              className="hidden items-center gap-2 rounded-xl border border-slate-800 bg-[#0E1422] px-3 py-1.5 text-xs text-slate-400 transition hover:border-slate-700 hover:text-slate-200 md:flex"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search</span>
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                Ctrl K
              </kbd>
            </button>

            {!user ? (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  to="/login"
                  className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-300 transition hover:text-white"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="rounded-xl bg-[#FF7E5F] px-4 py-2 text-sm font-semibold text-[#070A12] transition hover:brightness-110"
                >
                  Start Free
                </Link>
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                {canAccessAdminPanel && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    {role === 'content_creator' ? 'Creator Studio' : 'Admin'}
                  </Link>
                )}
                <Link
                  to="/certificates"
                  className="rounded-xl border border-slate-800 bg-[#0E1422] p-2 text-slate-300 transition hover:border-slate-700 hover:text-white"
                  title="Certificates"
                >
                  <Award className="h-4 w-4" />
                </Link>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0E1422] px-3 py-1.5 text-sm font-medium text-white transition hover:border-slate-700"
                >
                  <LayoutDashboard className="h-4 w-4 text-[#FF7E5F]" />
                  <span className="max-w-[110px] truncate">
                    {profile?.full_name?.split(' ')[0] || 'Dashboard'}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="rounded-xl border border-slate-800 bg-[#0E1422] p-2 text-slate-400 transition hover:border-red-500/40 hover:text-red-300"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle mobile menu"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-800 bg-[#0E1422] p-2 text-slate-300 lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-800 bg-[#0B1020] px-4 py-4 lg:hidden">
            <div className="flex flex-col gap-2">
              <Link to="/" onClick={() => setMobileOpen(false)} className="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-slate-800/60">
                Overview
              </Link>
              <Link to="/academy" onClick={() => setMobileOpen(false)} className="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-slate-800/60">
                Academy Catalog
              </Link>
              <Link to="/ecosystem" onClick={() => setMobileOpen(false)} className="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-slate-800/60">
                Ecosystem (AI Forge · SecLab · Connect)
              </Link>
              <Link to="/blog" onClick={() => setMobileOpen(false)} className="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-slate-800/60">
                Engineering Notes
              </Link>
              <Link to="/community" onClick={() => setMobileOpen(false)} className="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-slate-800/60">
                Community
              </Link>
              <hr className="my-2 border-slate-800" />
              {!user ? (
                <div className="flex gap-2">
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-slate-700 py-2 text-center text-sm font-medium text-white">
                    Sign In
                  </Link>
                  <Link to="/signup" onClick={() => setMobileOpen(false)} className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#FF7E5F] py-2 text-center text-sm font-semibold text-[#070A12]">
                    Start Free
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <Link to="/dashboard" onClick={() => setMobileOpen(false)} className="flex min-h-[44px] items-center justify-center rounded-xl bg-[#FF7E5F] px-3 py-2 text-center text-sm font-semibold text-[#070A12]">
                    Dashboard
                  </Link>
                  <Link to="/certificates" onClick={() => setMobileOpen(false)} className="flex min-h-[44px] items-center justify-center rounded-xl border border-slate-700 px-3 py-2 text-center text-sm text-slate-200">
                    Certificates
                  </Link>
                  {canAccessAdminPanel && (
                    <Link to="/admin" onClick={() => setMobileOpen(false)} className="flex min-h-[44px] items-center justify-center rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-center text-sm font-semibold text-cyan-300">
                      {role === 'content_creator' ? 'Creator Studio' : 'Admin Control Panel'}
                    </Link>
                  )}
                  <button type="button" onClick={handleLogout} className="flex min-h-[44px] items-center justify-center rounded-xl border border-red-500/30 py-2 text-sm text-red-300">
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
};
