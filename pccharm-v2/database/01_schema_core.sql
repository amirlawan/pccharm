-- ============================================================================
-- PCCHARM STUDIO 2.0 — 01: CORE SCHEMA & RBAC TAXONOMY
-- Target: Fresh Supabase / PostgreSQL 15+ Project
-- Run order: 01 -> 02 -> 03 -> (optional) 04
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. ROLE DEFINITIONS & GRANULAR PRIVILEGE MATRIX
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.role_definitions (
  role_key text PRIMARY KEY,
  label text NOT NULL,
  description text NOT NULL,
  hierarchy_level integer NOT NULL, -- higher = more privilege
  permissions jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. PROFILES (Extends auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text,
  avatar_url text,
  role text NOT NULL DEFAULT 'learner'
    REFERENCES public.role_definitions(role_key)
    ON UPDATE CASCADE,
  is_admin boolean GENERATED ALWAYS AS (role IN ('main_admin', 'super_admin')) STORED,
  custom_permissions jsonb NOT NULL DEFAULT '[]'::jsonb,
  preferred_track text,
  xp_total integer NOT NULL DEFAULT 0,
  streak_days integer NOT NULL DEFAULT 0,
  last_active_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- ----------------------------------------------------------------------------
-- 3. CATEGORIES & TAGS TAXONOMY (Dropdowns & Multi-Tag Chips)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  description text,
  icon text DEFAULT 'folder',
  scope text NOT NULL DEFAULT 'course' CHECK (scope IN ('course', 'post', 'all')),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  color text DEFAULT '#22D3EE',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. CAREER TRACKS (CMS-Driven, replaces hardcoded frontend tracks)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tracks (
  id text PRIMARY KEY,
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  tagline text,
  description text,
  role_outcome text,
  accent text DEFAULT 'coral',
  estimated_hours integer DEFAULT 30,
  skills jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_published boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. COURSES, MODULES, LESSONS & TAG LINKS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.courses (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text,
  short_description text,
  icon text DEFAULT 'fas fa-code',
  category text REFERENCES public.categories(slug) ON UPDATE CASCADE ON DELETE SET NULL,
  category_label text,
  level text NOT NULL DEFAULT 'Beginner' CHECK (level IN ('Beginner', 'Intermediate', 'Expert', 'Advanced')),
  badge text,
  price integer NOT NULL DEFAULT 0,
  estimated_hours integer NOT NULL DEFAULT 10,
  xp_reward integer NOT NULL DEFAULT 100,
  is_featured boolean NOT NULL DEFAULT false,
  is_visible boolean NOT NULL DEFAULT true,
  is_placeholder boolean NOT NULL DEFAULT false,
  has_lab boolean NOT NULL DEFAULT false,
  lab_tag text,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.track_courses (
  track_id text NOT NULL REFERENCES public.tracks(id) ON DELETE CASCADE,
  course_id text NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY (track_id, course_id)
);

CREATE TABLE IF NOT EXISTS public.course_tags (
  course_id text NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (course_id, tag_id)
);

CREATE TABLE IF NOT EXISTS public.modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id text NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  order_index integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id text NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  module_id uuid REFERENCES public.modules(id) ON DELETE SET NULL,
  title text NOT NULL,
  -- Rich content: structured editor JSON (TipTap/ProseMirror) + sanitized HTML render
  content_json jsonb DEFAULT '{}'::jsonb,
  content text DEFAULT '',
  video_url text DEFAULT '',
  duration_minutes integer NOT NULL DEFAULT 10,
  order_index integer NOT NULL DEFAULT 1,
  type text NOT NULL DEFAULT 'lecture' CHECK (type IN ('lecture', 'lab', 'reading', 'video', 'quiz')),
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  -- Rich multi-category Lab Builder configuration
  has_lab boolean NOT NULL DEFAULT false,
  lab_type text CHECK (lab_type IN ('web_sandbox', 'js_runner', 'python_pyodide', 'sql_pglite', 'seclab_ctf', 'ai_eval')),
  lab_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Inline quick-check quiz
  has_quiz boolean NOT NULL DEFAULT false,
  quiz_question text,
  quiz_options jsonb DEFAULT '[]'::jsonb,
  quiz_correct_index integer DEFAULT 0,
  quiz_pass_score integer DEFAULT 70,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lesson_tags (
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (lesson_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_lessons_course_order ON public.lessons(course_id, order_index);

-- ----------------------------------------------------------------------------
-- 6. QUIZZES & ASSESSMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id text NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  module_id text NOT NULL,
  pass_score integer NOT NULL DEFAULT 70,
  order_index integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.quiz_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  question_text text NOT NULL,
  explanation text,
  order_index integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.quiz_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.quiz_questions(id) ON DELETE CASCADE,
  option_text text NOT NULL,
  is_correct boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quiz_id uuid NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  score integer NOT NULL,
  passed boolean NOT NULL,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 7. ENROLLMENTS, NOTES, QUESTS & VERIFIABLE CERTIFICATES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.enrollments (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id text NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  completed_lessons uuid[] NOT NULL DEFAULT '{}',
  progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  graduated_at timestamptz,
  PRIMARY KEY (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS public.lesson_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id text NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  content text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS public.certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  verification_code text UNIQUE NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id text NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  holder_name text NOT NULL,
  course_title text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS public.quests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  xp_reward integer NOT NULL DEFAULT 15,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_quests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quest_id uuid NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  completed_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, quest_id, completed_date)
);

-- ----------------------------------------------------------------------------
-- 8. DYNAMIC CMS POSTS (Engineering Notes / Blog — Zero Hardcoding)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  excerpt text,
  content_json jsonb DEFAULT '{}'::jsonb,
  content text NOT NULL DEFAULT '',
  category text REFERENCES public.categories(slug) ON UPDATE CASCADE ON DELETE SET NULL,
  cover_image_url text,
  read_time_minutes integer DEFAULT 5,
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 9. ANNOUNCEMENTS, NOTIFICATIONS & LEADS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  type text NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'warning', 'success', 'urgent')),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  type text NOT NULL DEFAULT 'info',
  target_type text NOT NULL DEFAULT 'all' CHECK (target_type IN ('all', 'specific', 'course')),
  target_value text,
  sender_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notification_reads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id uuid NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (notification_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  source text NOT NULL DEFAULT 'waitlist', -- 'newsletter' | 'aiforge' | 'seclab' | 'proservices' | 'course:<id>'
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 10. SITE SETTINGS, VISUAL THEME STUDIO & AUDIT LOGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_settings (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT '',
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.site_visuals (
  id text PRIMARY KEY DEFAULT 'active',
  theme_preset text NOT NULL DEFAULT 'obsidian_studio', -- 'obsidian_studio' | 'cyber_grid' | 'holiday_festive' | 'custom'
  primary_color text NOT NULL DEFAULT '#FF7E5F',
  secondary_color text NOT NULL DEFAULT '#22D3EE',
  surface_bg text NOT NULL DEFAULT '#070A12',
  hero_badge text DEFAULT 'Early Access · Founding Cohort Open',
  hero_headline text DEFAULT 'Igniting Minds. Engineering the Future.',
  -- Seasonal / Holiday / Achievement visual overlay config for User Dashboard & Site
  dashboard_banner_enabled boolean NOT NULL DEFAULT false,
  dashboard_banner_title text DEFAULT '',
  dashboard_banner_message text DEFAULT '',
  dashboard_banner_theme text DEFAULT 'default', -- 'default' | 'holiday' | 'achievement' | 'launch'
  seasonal_effect text NOT NULL DEFAULT 'none' CHECK (seasonal_effect IN ('none', 'snow', 'confetti', 'sparkles', 'matrix')),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role text,
  action text NOT NULL,
  target_table text,
  target_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMIT;
