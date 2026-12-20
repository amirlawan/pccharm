-- ============================================================================
-- PCCHARM STUDIO 2.0 — 10: STANDALONE LABS ARCHITECTURE
-- Safe & Idempotent: Run this in Supabase SQL Editor on top of 01-09.
-- Introduces reusable labs, private lab_secrets (CTF flags), lesson_labs join,
-- server-side verify_lab_flag RPC, and backfills existing lesson labs.
-- Keeps legacy lessons.has_lab / lab_type / lab_config intact for zero downtime.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. STANDALONE REUSABLE LABS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.labs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  engine text NOT NULL CHECK (engine IN ('web', 'js', 'python', 'sql', 'ctf')),
  difficulty text NOT NULL DEFAULT 'beginner' CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  xp_reward integer NOT NULL DEFAULT 20 CHECK (xp_reward >= 0),
  instructions_md text NOT NULL DEFAULT '',
  -- Multi-file array: [{ "path": "index.html", "content": "...", "readonly": false }]
  files jsonb NOT NULL DEFAULT '[]'::jsonb,
  -- Optional setup script (e.g. SQL seed_sql)
  setup_script text,
  -- Typed checks array: [{ "id": "...", "label": "...", "kind": "code_contains", "value": "..." }]
  checks jsonb NOT NULL DEFAULT '[]'::jsonb,
  -- Progressive hints array: ["Hint 1", "Hint 2"]
  hints jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_labs_engine_status ON public.labs(engine, status);

-- ----------------------------------------------------------------------------
-- 2. PRIVATE LAB SECRETS (NEVER READABLE BY LEARNERS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lab_secrets (
  lab_id uuid PRIMARY KEY REFERENCES public.labs(id) ON DELETE CASCADE,
  expected_flag text,
  reference_solution jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. LESSON <-> LAB JOIN TABLE (REUSABLE + ORDERABLE + REQUIRED FLAG)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lesson_labs (
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  lab_id uuid NOT NULL REFERENCES public.labs(id) ON DELETE CASCADE,
  order_index integer NOT NULL DEFAULT 1,
  is_required boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (lesson_id, lab_id)
);

CREATE INDEX IF NOT EXISTS idx_lesson_labs_lesson ON public.lesson_labs(lesson_id, order_index);

-- ----------------------------------------------------------------------------
-- 4. UPGRADE LAB SUBMISSIONS FOR STANDALONE & TYPED CHECKS
-- ----------------------------------------------------------------------------
ALTER TABLE public.lab_submissions
  ADD COLUMN IF NOT EXISTS lab_id uuid REFERENCES public.labs(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS files jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS check_results jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS score integer NOT NULL DEFAULT 0;

ALTER TABLE public.lab_submissions
  ALTER COLUMN lesson_id DROP NOT NULL,
  ALTER COLUMN course_id DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_lab_submissions_user_lab
  ON public.lab_submissions(user_id, lab_id)
  WHERE lab_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 5. RLS POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.labs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_labs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Labs viewable if published" ON public.labs;
CREATE POLICY "Labs viewable if published" ON public.labs
  FOR SELECT USING (status = 'published' OR public.can_manage_content());

DROP POLICY IF EXISTS "Content managers manage labs" ON public.labs;
CREATE POLICY "Content managers manage labs" ON public.labs
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

DROP POLICY IF EXISTS "Only content managers access lab_secrets" ON public.lab_secrets;
CREATE POLICY "Only content managers access lab_secrets" ON public.lab_secrets
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

DROP POLICY IF EXISTS "Lesson labs viewable by all" ON public.lesson_labs;
CREATE POLICY "Lesson labs viewable by all" ON public.lesson_labs
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Content managers manage lesson_labs" ON public.lesson_labs;
CREATE POLICY "Content managers manage lesson_labs" ON public.lesson_labs
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

-- ----------------------------------------------------------------------------
-- 6. SERVER-SIDE CTF FLAG VERIFICATION RPC (NEVER EXPOSES FLAG TO CLIENT)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_lab_flag(
  p_lab_id uuid,
  p_answer text,
  p_course_id text DEFAULT NULL,
  p_lesson_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_expected text;
  v_xp integer := 20;
  v_ok boolean := false;
  v_already_passed boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT s.expected_flag, COALESCE(l.xp_reward, 20)
    INTO v_expected, v_xp
  FROM public.lab_secrets s
  JOIN public.labs l ON l.id = s.lab_id
  WHERE s.lab_id = p_lab_id;

  IF v_expected IS NULL OR btrim(v_expected) = '' THEN
    RETURN jsonb_build_object(
      'configured', false,
      'passed', false,
      'message', 'No expected flag is configured for this lab yet.'
    );
  END IF;

  v_ok := btrim(COALESCE(p_answer, '')) = btrim(v_expected);

  SELECT COALESCE(passed, false) INTO v_already_passed
  FROM public.lab_submissions
  WHERE user_id = v_uid AND lab_id = p_lab_id;

  IF v_ok AND NOT v_already_passed THEN
    UPDATE public.profiles
    SET xp_total = xp_total + v_xp, last_active_date = CURRENT_DATE
    WHERE id = v_uid;

    INSERT INTO public.user_activity_logs (user_id, activity_type, course_id, lesson_id, xp_earned)
    VALUES (v_uid, 'lab_pass', p_course_id, p_lesson_id, v_xp);
  END IF;

  INSERT INTO public.lab_submissions (user_id, course_id, lesson_id, lab_id, code, passed, score, attempts, output_log, updated_at)
  VALUES (
    v_uid,
    p_course_id,
    p_lesson_id,
    p_lab_id,
    btrim(COALESCE(p_answer, '')),
    v_ok OR v_already_passed,
    CASE WHEN v_ok THEN 100 ELSE 0 END,
    1,
    CASE WHEN v_ok THEN 'Flag verified server-side' ELSE 'Incorrect flag' END,
    now()
  )
  ON CONFLICT (user_id, lab_id) WHERE lab_id IS NOT NULL
  DO UPDATE SET
    passed = public.lab_submissions.passed OR EXCLUDED.passed,
    score = GREATEST(public.lab_submissions.score, EXCLUDED.score),
    attempts = public.lab_submissions.attempts + 1,
    output_log = EXCLUDED.output_log,
    updated_at = now();

  RETURN jsonb_build_object(
    'configured', true,
    'passed', v_ok,
    'xp_earned', CASE WHEN v_ok AND NOT v_already_passed THEN v_xp ELSE 0 END,
    'message', CASE WHEN v_ok THEN 'Flag verified! SecLab challenge solved.' ELSE 'Incorrect flag. Inspect the lab files and try again.' END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_lab_flag(uuid, text, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_lab_flag(uuid, text, text, uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. IDEMPOTENT BACKFILL FROM LEGACY LESSONS (is_required = false by default)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  r record;
  v_engine text;
  v_slug text;
  v_lab_id uuid;
  v_filename text;
  v_starter text;
  v_checks jsonb;
  v_hints jsonb;
BEGIN
  FOR r IN
    SELECT *
    FROM public.lessons l
    WHERE l.has_lab = true
      AND NOT EXISTS (SELECT 1 FROM public.lesson_labs ll WHERE ll.lesson_id = l.id)
  LOOP
    v_engine := CASE
      WHEN r.lab_type = 'seclab_ctf' THEN 'ctf'
      WHEN r.lab_type = 'js_runner' THEN 'js'
      WHEN r.lab_type = 'sql_pglite' THEN 'sql'
      WHEN r.lab_type IN ('python_pyodide', 'ai_eval') THEN 'python'
      ELSE 'web'
    END;

    v_slug := lower(regexp_replace(r.course_id || '-' || r.id::text, '[^a-zA-Z0-9-]+', '-', 'g'));
    v_filename := COALESCE(NULLIF(r.lab_config->>'filename', ''), CASE v_engine
      WHEN 'js' THEN 'solution.js'
      WHEN 'python' THEN 'main.py'
      WHEN 'sql' THEN 'query.sql'
      WHEN 'ctf' THEN 'audit.log'
      ELSE 'index.html'
    END);
    v_starter := COALESCE(r.lab_config->>'starter_code', '');

    v_checks := '[]'::jsonb;
    IF v_engine = 'ctf' THEN
      v_checks := jsonb_build_array(jsonb_build_object('id', 'chk-flag', 'label', 'Submit valid flag', 'kind', 'ctf_flag'));
    ELSIF COALESCE(btrim(r.lab_config->>'validation_rule'), '') <> '' THEN
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'id', 'chk-' || ord::text,
            'label', 'Contains ' || btrim(tok),
            'kind', CASE WHEN v_engine IN ('js', 'python') THEN 'stdout_contains' ELSE 'code_contains' END,
            'value', btrim(tok),
            'expected', btrim(tok)
          )
        ),
        '[]'::jsonb
      )
      INTO v_checks
      FROM unnest(string_to_array(r.lab_config->>'validation_rule', ',')) WITH ORDINALITY AS t(tok, ord)
      WHERE btrim(tok) <> '';
    END IF;

    v_hints := CASE
      WHEN COALESCE(btrim(r.lab_config->>'hint'), '') <> ''
        THEN jsonb_build_array(btrim(r.lab_config->>'hint'))
      ELSE '[]'::jsonb
    END;

    INSERT INTO public.labs (
      slug, title, engine, difficulty, xp_reward, instructions_md, files, setup_script, checks, hints, status
    )
    VALUES (
      v_slug,
      r.title || ' Lab',
      v_engine,
      'beginner',
      20,
      COALESCE(r.lab_config->>'instructions', ''),
      jsonb_build_array(jsonb_build_object('path', v_filename, 'content', v_starter)),
      NULLIF(r.lab_config->>'seed_sql', ''),
      v_checks,
      v_hints,
      'published'
    )
    ON CONFLICT (slug) DO UPDATE SET updated_at = now()
    RETURNING id INTO v_lab_id;

    IF v_engine = 'ctf' AND COALESCE(btrim(r.lab_config->>'expected_flag'), '') <> '' THEN
      INSERT INTO public.lab_secrets (lab_id, expected_flag)
      VALUES (v_lab_id, btrim(r.lab_config->>'expected_flag'))
      ON CONFLICT (lab_id) DO NOTHING;
    END IF;

    INSERT INTO public.lesson_labs (lesson_id, lab_id, order_index, is_required)
    VALUES (r.id, v_lab_id, 1, false)
    ON CONFLICT (lesson_id, lab_id) DO NOTHING;
  END LOOP;
END;
$$;

COMMIT;
