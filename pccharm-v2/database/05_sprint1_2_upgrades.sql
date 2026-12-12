-- ============================================================================
-- PCCHARM STUDIO 2.0 — 05: SPRINT 1 & 2 INCREMENTAL UPGRADES
-- Safe & Idempotent: Run this in your new Supabase SQL Editor on top of 01-03.
-- ============================================================================

BEGIN;

-- 1. Extend profiles for Onboarding Personalization & Account Customization
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_profile jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS bio text DEFAULT '',
  ADD COLUMN IF NOT EXISTS github_url text DEFAULT '',
  ADD COLUMN IF NOT EXISTS linkedin_url text DEFAULT '',
  ADD COLUMN IF NOT EXISTS portfolio_url text DEFAULT '',
  ADD COLUMN IF NOT EXISTS public_passport boolean NOT NULL DEFAULT false;

-- 2. Extend enrollments for exact Resume Lesson tracking
ALTER TABLE public.enrollments
  ADD COLUMN IF NOT EXISTS last_lesson_id uuid,
  ADD COLUMN IF NOT EXISTS last_accessed_at timestamptz DEFAULT now();

-- 3. Extend lessons for Video Source Type (external vs uploaded)
ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS video_source_type text NOT NULL DEFAULT 'external'
    CHECK (video_source_type IN ('external', 'upload'));

-- 4. Persisted Interactive Lab Submissions
CREATE TABLE IF NOT EXISTS public.lab_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id text NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  code text NOT NULL DEFAULT '',
  passed boolean NOT NULL DEFAULT false,
  attempts integer NOT NULL DEFAULT 1,
  output_log text DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, lesson_id)
);

ALTER TABLE public.lab_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own lab submissions" ON public.lab_submissions;
CREATE POLICY "Users manage own lab submissions" ON public.lab_submissions
  FOR ALL USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id);

-- 5. Real User Activity Telemetry Logs (for Dashboard Streak & Heatmap)
CREATE TABLE IF NOT EXISTS public.user_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  activity_type text NOT NULL CHECK (activity_type IN ('lesson_complete', 'lab_pass', 'quiz_pass', 'enroll')),
  course_id text REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_id uuid,
  xp_earned integer NOT NULL DEFAULT 0,
  activity_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_activity_date ON public.user_activity_logs(user_id, activity_date DESC);

ALTER TABLE public.user_activity_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own activity, admins read all" ON public.user_activity_logs;
CREATE POLICY "Users read own activity, admins read all" ON public.user_activity_logs
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Users insert own activity" ON public.user_activity_logs;
CREATE POLICY "Users insert own activity" ON public.user_activity_logs
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 6. Seed Starter Career Tracks ONLY if tracks table is currently empty
INSERT INTO public.tracks (id, slug, title, tagline, description, role_outcome, accent, estimated_hours, skills, is_published, sort_order)
SELECT v.id, v.slug, v.title, v.tagline, v.description, v.role_outcome, v.accent, v.estimated_hours, v.skills::jsonb, true, v.sort_order
FROM (VALUES
  (
    'track-fullstack',
    'full-stack-architect',
    'Full-Stack Web Architect',
    'From semantic markup & state machines to relational Postgres queries.',
    'Build production-grade web applications end to end with live sandboxes and database design.',
    'Full-Stack Software Engineer',
    'coral',
    48,
    '["Semantic HTML5","Modern CSS","JavaScript ES6+","React Architecture","SQL & Postgres"]',
    1
  ),
  (
    'track-security',
    'security-operator',
    'Cybersecurity & SecLab Operator',
    'Master Linux internals, TCP/IP defense, and ethical penetration testing.',
    'Go beyond theory. Inspect logs, harden networks, and solve SecLab drills.',
    'Junior Security Analyst',
    'cyan',
    42,
    '["Linux CLI","TCP/IP Networking","Network Defense","Ethical Hacking","Pentesting"]',
    2
  ),
  (
    'track-ai',
    'applied-ai-builder',
    'Applied AI & Data Engineer',
    'Python fundamentals, data pipelines, and real LLM workflow engineering.',
    'Combine Python, SQL analytics, and applied AI engineering.',
    'Applied AI Developer',
    'emerald',
    36,
    '["Python 3.12","Data Analysis","SQL Queries","AI Foundations","LLM Workflows"]',
    3
  )
) AS v(id, slug, title, tagline, description, role_outcome, accent, estimated_hours, skills, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.tracks);

COMMIT;
