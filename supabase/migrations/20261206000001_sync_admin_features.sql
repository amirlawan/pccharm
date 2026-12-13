-- =======================================================================
-- PCCHARM PHASE 1 MIGRATION: SYNC STATIC FEATURES TO DB & ADMIN
-- Description: Extends courses & lessons for featured tracks and labs;
--              adds quests, user_quests, lesson_notes, and quiz admin RLS.
-- Safe Execution: Idempotent (IF NOT EXISTS / DROP POLICY IF EXISTS)
-- =======================================================================

BEGIN;

-- 1. Extend public.courses for Featured Tracks, XP Rewards & Lab Tags
ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS is_featured boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS badge text,
  ADD COLUMN IF NOT EXISTS xp_reward integer DEFAULT 100,
  ADD COLUMN IF NOT EXISTS has_lab boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS lab_tag text;

-- 2. Extend public.lessons for Per-Lesson Interactive Lab Config
ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS has_lab boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS lab_language text,
  ADD COLUMN IF NOT EXISTS lab_filename text,
  ADD COLUMN IF NOT EXISTS lab_starter_code text,
  ADD COLUMN IF NOT EXISTS lab_instructions text;

-- 3. Admin-Managed Daily Quests & Per-User Daily Completions
CREATE TABLE IF NOT EXISTS public.quests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  xp_reward integer DEFAULT 10,
  is_active boolean DEFAULT true,
  sort_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_quests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  quest_id uuid REFERENCES public.quests(id) ON DELETE CASCADE NOT NULL,
  completed_date date DEFAULT CURRENT_DATE NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE (user_id, quest_id, completed_date)
);

-- Seed starter quests once if table is empty
INSERT INTO public.quests (title, xp_reward, is_active, sort_order)
SELECT v.title, v.xp_reward, true, v.sort_order
FROM (VALUES
  ('Daily Check-in Complete', 10, 1),
  ('Complete a Lesson Module', 20, 2),
  ('Explore Academy Library', 10, 3)
) AS v(title, xp_reward, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.quests);

ALTER TABLE public.quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_quests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active quests viewable by everyone" ON public.quests;
CREATE POLICY "Active quests viewable by everyone"
  ON public.quests FOR SELECT
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage quests" ON public.quests;
CREATE POLICY "Admins manage quests"
  ON public.quests FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users manage own quest completions" ON public.user_quests;
CREATE POLICY "Users manage own quest completions"
  ON public.user_quests FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 4. Synced Per-Lesson User Notes (Owner-Only RLS)
CREATE TABLE IF NOT EXISTS public.lesson_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  course_id text REFERENCES public.courses(id) ON DELETE CASCADE NOT NULL,
  lesson_id uuid NOT NULL,
  content text DEFAULT '',
  updated_at timestamptz DEFAULT now(),
  UNIQUE (user_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_lesson_notes_user_lesson
  ON public.lesson_notes(user_id, lesson_id);

ALTER TABLE public.lesson_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own lesson notes" ON public.lesson_notes;
CREATE POLICY "Users manage own lesson notes"
  ON public.lesson_notes FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 5. Ensure Admins can manage quizzes, quiz_questions, and quiz_options
DO $$
BEGIN
  IF to_regclass('public.quizzes') IS NOT NULL THEN
    ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Admins manage quizzes" ON public.quizzes;
    CREATE POLICY "Admins manage quizzes"
      ON public.quizzes FOR ALL
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF to_regclass('public.quiz_questions') IS NOT NULL THEN
    ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Admins manage quiz_questions" ON public.quiz_questions;
    CREATE POLICY "Admins manage quiz_questions"
      ON public.quiz_questions FOR ALL
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF to_regclass('public.quiz_options') IS NOT NULL THEN
    ALTER TABLE public.quiz_options ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Admins manage quiz_options" ON public.quiz_options;
    CREATE POLICY "Admins manage quiz_options"
      ON public.quiz_options FOR ALL
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;
END $$;

COMMIT;
