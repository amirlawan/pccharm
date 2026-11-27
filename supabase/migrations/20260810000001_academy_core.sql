-- =======================================================================
-- PCCHARM ACADEMY MIGRATION 01: CORE STRUCTURES
-- Description: Extends courses/lessons/profiles and creates modules table
-- Target: Supabase / PostgreSQL 15+
-- Safe Execution: Idempotent (IF NOT EXISTS checks used throughout)
-- =======================================================================

BEGIN;

-- 1. Extend public.profiles table with role classification
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role text DEFAULT 'learner' CHECK (role IN ('learner', 'instructor', 'admin', 'superadmin'));

-- Keep is_admin flag in sync with role for backward compatibility
UPDATE public.profiles
  SET role = 'admin'
  WHERE is_admin = true AND role = 'learner';

-- 2. Extend public.courses table with status and metadata
ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  ADD COLUMN IF NOT EXISTS short_description text,
  ADD COLUMN IF NOT EXISTS estimated_hours integer DEFAULT 10,
  ADD COLUMN IF NOT EXISTS updated_at timestamp with time zone DEFAULT timezone('utc'::text, now());

-- 3. Create formal public.modules table
CREATE TABLE IF NOT EXISTS public.modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id text REFERENCES public.courses(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  description text,
  order_index integer NOT NULL DEFAULT 1,
  status text DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Extend public.lessons table
ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS module_id uuid REFERENCES public.modules(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS content_blocks jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  ADD COLUMN IF NOT EXISTS type text DEFAULT 'lecture' CHECK (type IN ('lecture', 'lab', 'reading', 'video'));

COMMIT;
