import React, { useEffect, useState } from 'react';
import { Sparkles, ArrowRight, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { supabase } from '../../lib/supabase';
import type { CareerTrack, OnboardingProfile } from '../../types/database';

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  tracks: CareerTrack[];
  initialProfile?: OnboardingProfile | null;
  onSaved: (profile: OnboardingProfile, matchedTrackSlug: string) => void;
}

const INTEREST_OPTIONS = [
  { id: 'web-development', label: 'Web & Full-Stack Dev' },
  { id: 'cybersecurity', label: 'Cybersecurity & SecLab' },
  { id: 'ai-data', label: 'AI & Data Science' },
  { id: 'data-management', label: 'SQL & Databases' },
  { id: 'os-networking', label: 'Linux & Cloud Systems' },
];

const EXPERTISE_OPTIONS: { id: NonNullable<OnboardingProfile['expertise']>; label: string; desc: string }[] = [
  { id: 'beginner', label: 'Complete Beginner', desc: 'Starting from zero — guide me step by step.' },
  { id: 'some_coding', label: 'Some Coding', desc: 'Built small scripts or pages, ready for structure.' },
  { id: 'intermediate', label: 'Intermediate Builder', desc: 'Comfortable coding; want deeper architecture & labs.' },
  { id: 'career_switch', label: 'Switching Tech Focus', desc: 'Experienced elsewhere; pivoting into a new specialty.' },
];

const PACE_OPTIONS: { id: NonNullable<OnboardingProfile['weekly_hours']>; label: string; desc: string }[] = [
  { id: '2h', label: '2 hrs / week', desc: 'Steady weekend pace' },
  { id: '5h', label: '5 hrs / week', desc: 'Consistent weekly growth' },
  { id: '10h+', label: '10+ hrs / week', desc: 'Accelerated sprint mode' },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  onClose,
  userId,
  tracks,
  initialProfile,
  onSaved,
}) => {
  const [step, setStep] = useState(1);
  const [interests, setInterests] = useState<string[]>(initialProfile?.interests || ['web-development']);
  const [expertise, setExpertise] = useState<NonNullable<OnboardingProfile['expertise']>>(
    initialProfile?.expertise || 'beginner'
  );
  const [weeklyHours, setWeeklyHours] = useState<NonNullable<OnboardingProfile['weekly_hours']>>(
    initialProfile?.weekly_hours || '5h'
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setStep(1);
      setInterests(initialProfile?.interests || ['web-development']);
      setExpertise(initialProfile?.expertise || 'beginner');
      setWeeklyHours(initialProfile?.weekly_hours || '5h');
    }
  }, [open, initialProfile]);

  const toggleInterest = (id: string) => {
    setInterests((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  };

  const pickBestTrack = (): string => {
    if (tracks.length === 0) return '';
    if (interests.includes('cybersecurity')) {
      const sec = tracks.find((t) => t.slug.includes('security') || t.title.toLowerCase().includes('security'));
      if (sec) return sec.slug;
    }
    if (interests.includes('ai-data')) {
      const ai = tracks.find((t) => t.slug.includes('ai') || t.title.toLowerCase().includes('ai'));
      if (ai) return ai.slug;
    }
    if (interests.includes('os-networking')) {
      const cloud = tracks.find((t) => t.slug.includes('cloud') || t.title.toLowerCase().includes('cloud'));
      if (cloud) return cloud.slug;
    }
    return tracks[0].slug;
  };

  const handleFinish = async () => {
    setSaving(true);
    const onboarding: OnboardingProfile = {
      interests,
      expertise,
      weekly_hours: weeklyHours,
      completed: true,
    };
    const matchedTrackSlug = pickBestTrack();

    await supabase
      .from('profiles')
      .update({
        onboarding_profile: onboarding,
        ...(matchedTrackSlug ? { preferred_track: matchedTrackSlug } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);

    setSaving(false);
    onSaved(onboarding, matchedTrackSlug);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Personalize Your PcCharm Path"
      subtitle={`Step ${step} of 3 · Tailoring recommendations to your goals`}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#FF7E5F] to-[#22D3EE] transition-all"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>

        {step === 1 && (
          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-white">
              Which areas excite you most?
            </h3>
            <p className="text-xs text-slate-400">Pick one or more disciplines to prioritize.</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {INTEREST_OPTIONS.map((opt) => {
                const active = interests.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleInterest(opt.id)}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left text-xs font-semibold transition ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-800 bg-[#070A12] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {active && <CheckCircle2 className="h-4 w-4 text-cyan-300" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-white">
              What is your current experience level?
            </h3>
            <div className="space-y-2">
              {EXPERTISE_OPTIONS.map((opt) => {
                const active = expertise === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setExpertise(opt.id)}
                    className={`w-full rounded-xl border px-4 py-3 text-left transition ${
                      active
                        ? 'border-[#FF7E5F] bg-[#FF7E5F]/15'
                        : 'border-slate-800 bg-[#070A12] hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold text-white">{opt.label}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-white">
              How much time can you invest weekly?
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {PACE_OPTIONS.map((opt) => {
                const active = weeklyHours === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setWeeklyHours(opt.id)}
                    className={`rounded-xl border p-4 text-left transition ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/15'
                        : 'border-slate-800 bg-[#070A12] hover:border-slate-700'
                    }`}
                  >
                    <div className="font-mono text-sm font-bold text-white">{opt.label}</div>
                    <div className="mt-1 text-[11px] text-slate-400">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-800 pt-4">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3.5 py-2 text-xs text-slate-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-slate-500 hover:text-slate-300"
            >
              Skip for now
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-5 py-2 text-xs font-semibold text-[#070A12]"
            >
              Continue <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleFinish}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#22D3EE] px-5 py-2 text-xs font-semibold text-[#070A12]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Build My Roadmap'}
            </button>
          )}
        </div>
      </div>
    </ModalDialog>
  );
};
