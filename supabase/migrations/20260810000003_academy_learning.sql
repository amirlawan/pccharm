-- =======================================================================
-- PCCHARM ACADEMY MIGRATION 03: LEARNING, MISSIONS, SKILLS & PROJECTS
-- Description: Creates missions, submissions, skills, projects, and assessments
-- Target: Supabase / PostgreSQL 15+
-- Safe Execution: Idempotent (IF NOT EXISTS checks used throughout)
-- =======================================================================

BEGIN;

-- 1. Create public.missions table
CREATE TABLE IF NOT EXISTS public.missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id text REFERENCES public.courses(id) ON DELETE CASCADE NOT NULL,
  module_id uuid REFERENCES public.modules(id) ON DELETE CASCADE,
  title text NOT NULL,
  brief text NOT NULL,
  objectives jsonb DEFAULT '[]'::jsonb,
  submission_type text NOT NULL CHECK (submission_type IN ('github_repo', 'url_link', 'file_upload', 'text_entry', 'lab_report')),
  evaluation_method text NOT NULL CHECK (evaluation_method IN ('automated', 'peer_review', 'mentor_grading', 'self_assessment')),
  xp_reward integer DEFAULT 100,
  order_index integer DEFAULT 1,
  status text DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Create public.mission_submissions table
CREATE TABLE IF NOT EXISTS public.mission_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id uuid REFERENCES public.missions(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  payload jsonb NOT NULL,
  status text DEFAULT 'submitted' CHECK (status IN ('draft', 'submitted', 'under_review', 'approved', 'revision_requested')),
  feedback text,
  reviewed_by uuid REFERENCES auth.users(id),
  grade_score integer,
  submitted_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  reviewed_at timestamp with time zone
);

-- 3. Create public.skills table (Skills Passport Taxonomy)
CREATE TABLE IF NOT EXISTS public.skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  slug text UNIQUE NOT NULL,
  category text NOT NULL CHECK (category IN ('software', 'cybersecurity', 'ai_data', 'cloud_devops', 'design', 'business')),
  icon text,
  description text,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Create public.course_skills join table
CREATE TABLE IF NOT EXISTS public.course_skills (
  course_id text REFERENCES public.courses(id) ON DELETE CASCADE NOT NULL,
  skill_id uuid REFERENCES public.skills(id) ON DELETE CASCADE NOT NULL,
  PRIMARY KEY (course_id, skill_id)
);

-- 5. Create public.mission_skills join table
CREATE TABLE IF NOT EXISTS public.mission_skills (
  mission_id uuid REFERENCES public.missions(id) ON DELETE CASCADE NOT NULL,
  skill_id uuid REFERENCES public.skills(id) ON DELETE CASCADE NOT NULL,
  PRIMARY KEY (mission_id, skill_id)
);

-- 6. Create public.projects table (Flagship Projects)
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id text REFERENCES public.courses(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  discipline text NOT NULL CHECK (discipline IN ('software', 'cybersecurity', 'design', 'business', 'ai')),
  deliverables jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. Create public.assessments table (Skill Checks)
CREATE TABLE IF NOT EXISTS public.assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id text REFERENCES public.courses(id) ON DELETE CASCADE NOT NULL,
  module_id uuid REFERENCES public.modules(id) ON DELETE CASCADE,
  title text NOT NULL,
  pass_score integer DEFAULT 70,
  questions jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 8. Extend public.enrollments table with mission, module, and graduation columns
ALTER TABLE public.enrollments
  ADD COLUMN IF NOT EXISTS completed_missions uuid[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS current_module_id uuid REFERENCES public.modules(id),
  ADD COLUMN IF NOT EXISTS graduated_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS certificate_issued boolean DEFAULT false;

-- Create Indexes on Learning Entities
CREATE INDEX IF NOT EXISTS idx_missions_course ON public.missions(course_id);
CREATE INDEX IF NOT EXISTS idx_submissions_user_mission ON public.mission_submissions(user_id, mission_id);
CREATE INDEX IF NOT EXISTS idx_skills_category ON public.skills(category);

COMMIT;
