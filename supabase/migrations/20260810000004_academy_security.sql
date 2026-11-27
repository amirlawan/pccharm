-- =======================================================================
-- PCCHARM ACADEMY MIGRATION 04: RLS & SECURITY POLICIES
-- Description: Enables RLS and sets access policies on all new Academy tables
-- Target: Supabase / PostgreSQL 15+
-- Safe Execution: Idempotent (DROP POLICY IF EXISTS checks used throughout)
-- =======================================================================

BEGIN;

-- 1. Enable RLS on all newly created tables
ALTER TABLE public.modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mission_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mission_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;

-- Helper security function to check if user is enrolled in a course
CREATE OR REPLACE FUNCTION public.is_enrolled(target_course_id text)
RETURNS boolean SECURITY DEFINER AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.enrollments
    WHERE user_id = auth.uid() AND course_id = target_course_id
  );
END;
$$ LANGUAGE plpgsql;

-- 2. RLS Policies for public.modules
DROP POLICY IF EXISTS "Modules viewable by everyone" ON public.modules;
CREATE POLICY "Modules viewable by everyone"
  ON public.modules FOR SELECT
  USING (status = 'published' OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage modules" ON public.modules;
CREATE POLICY "Admins manage modules"
  ON public.modules FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 3. RLS Policies for public.missions
DROP POLICY IF EXISTS "Missions viewable by published or admin" ON public.missions;
CREATE POLICY "Missions viewable by published or admin"
  ON public.missions FOR SELECT
  USING (status = 'published' OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage missions" ON public.missions;
CREATE POLICY "Admins manage missions"
  ON public.missions FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4. RLS Policies for public.mission_submissions
DROP POLICY IF EXISTS "Learners view own submissions" ON public.mission_submissions;
CREATE POLICY "Learners view own submissions"
  ON public.mission_submissions FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Learners insert own submissions" ON public.mission_submissions;
CREATE POLICY "Learners insert own submissions"
  ON public.mission_submissions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Learners update own draft submissions" ON public.mission_submissions;
CREATE POLICY "Learners update own draft submissions"
  ON public.mission_submissions FOR UPDATE
  USING (auth.uid() = user_id OR public.is_admin());

-- 5. RLS Policies for public.skills & JOIN tables
DROP POLICY IF EXISTS "Skills viewable by everyone" ON public.skills;
CREATE POLICY "Skills viewable by everyone"
  ON public.skills FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage skills" ON public.skills;
CREATE POLICY "Admins manage skills"
  ON public.skills FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Course skills viewable by everyone" ON public.course_skills;
CREATE POLICY "Course skills viewable by everyone"
  ON public.course_skills FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage course_skills" ON public.course_skills;
CREATE POLICY "Admins manage course_skills"
  ON public.course_skills FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Mission skills viewable by everyone" ON public.mission_skills;
CREATE POLICY "Mission skills viewable by everyone"
  ON public.mission_skills FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage mission_skills" ON public.mission_skills;
CREATE POLICY "Admins manage mission_skills"
  ON public.mission_skills FOR ALL USING (public.is_admin());

-- 6. RLS Policies for public.projects & assessments
DROP POLICY IF EXISTS "Projects viewable by everyone" ON public.projects;
CREATE POLICY "Projects viewable by everyone"
  ON public.projects FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage projects" ON public.projects;
CREATE POLICY "Admins manage projects"
  ON public.projects FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Assessments viewable by everyone" ON public.assessments;
CREATE POLICY "Assessments viewable by everyone"
  ON public.assessments FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage assessments" ON public.assessments;
CREATE POLICY "Admins manage assessments"
  ON public.assessments FOR ALL USING (public.is_admin());

COMMIT;
