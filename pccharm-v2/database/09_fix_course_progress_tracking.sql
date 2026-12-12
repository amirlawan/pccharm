-- ============================================================================
-- PCCHARM STUDIO 2.0 — 09: FIX COURSE PROGRESS TRACKING (EXCLUDE MODULE HEADERS)
-- Safe & Idempotent: Run this in Supabase SQL Editor.
-- Fixes complete_lesson_v2 so module header rows ("Module X: ...") are not
-- counted as playable lessons, preventing courses from capping at ~67%.
-- Also recalculates progress for existing enrollments.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.complete_lesson_v2(p_course_id text, p_lesson_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_completed uuid[];
  v_is_new boolean := false;
  v_total integer;
  v_done integer;
  v_progress integer;
  v_course_title text;
  v_holder text;
  v_code text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT completed_lessons INTO v_completed
  FROM public.enrollments
  WHERE user_id = v_uid AND course_id = p_course_id;

  IF v_completed IS NULL THEN
    INSERT INTO public.enrollments (user_id, course_id, completed_lessons, progress)
    VALUES (v_uid, p_course_id, ARRAY[p_lesson_id], 0)
    ON CONFLICT (user_id, course_id) DO NOTHING;
    v_completed := ARRAY[p_lesson_id];
    v_is_new := true;
  ELSIF NOT (p_lesson_id = ANY(v_completed)) THEN
    v_completed := array_append(v_completed, p_lesson_id);
    v_is_new := true;
  END IF;

  SELECT COUNT(*) INTO v_total
  FROM public.lessons
  WHERE course_id = p_course_id
    AND status = 'published'
    AND title NOT ILIKE 'module %';

  SELECT COUNT(*) INTO v_done
  FROM public.lessons
  WHERE course_id = p_course_id
    AND status = 'published'
    AND title NOT ILIKE 'module %'
    AND id = ANY(v_completed);

  v_progress := CASE
    WHEN v_total <= 0 THEN 100
    ELSE LEAST(100, ROUND((v_done::numeric / v_total::numeric) * 100)::integer)
  END;

  UPDATE public.enrollments
  SET
    completed_lessons = v_completed,
    progress = v_progress,
    graduated_at = CASE WHEN v_progress >= 100 THEN COALESCE(graduated_at, now()) ELSE graduated_at END
  WHERE user_id = v_uid AND course_id = p_course_id;

  IF v_is_new THEN
    UPDATE public.profiles
    SET xp_total = xp_total + 25, last_active_date = CURRENT_DATE
    WHERE id = v_uid;
  END IF;

  IF v_progress >= 100 THEN
    SELECT title INTO v_course_title FROM public.courses WHERE id = p_course_id;
    SELECT COALESCE(full_name, email, 'Builder') INTO v_holder FROM public.profiles WHERE id = v_uid;
    v_code := 'PCC-' || upper(regexp_replace(p_course_id, '[^a-zA-Z0-9]', '', 'g')) || '-' || upper(substr(replace(v_uid::text, '-', ''), 1, 6));

    INSERT INTO public.certificates (verification_code, user_id, course_id, holder_name, course_title)
    VALUES (v_code, v_uid, p_course_id, v_holder, COALESCE(v_course_title, p_course_id))
    ON CONFLICT (user_id, course_id) DO NOTHING;
  END IF;

  RETURN jsonb_build_object(
    'progress', v_progress,
    'completed_lessons', v_completed,
    'already_complete', NOT v_is_new
  );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_lesson_v2(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_lesson_v2(text, uuid) TO authenticated;

-- Recalculate progress for all existing enrollments excluding module headers
UPDATE public.enrollments e
SET
  progress = sub.new_progress,
  graduated_at = CASE
    WHEN sub.new_progress >= 100 THEN COALESCE(e.graduated_at, now())
    ELSE e.graduated_at
  END
FROM (
  SELECT
    en.user_id,
    en.course_id,
    CASE
      WHEN COUNT(l.id) = 0 THEN 0
      ELSE LEAST(
        100,
        ROUND(
          (COUNT(l.id) FILTER (WHERE l.id = ANY(COALESCE(en.completed_lessons, ARRAY[]::uuid[])))::numeric
          / COUNT(l.id)::numeric) * 100
        )::integer
      )
    END AS new_progress
  FROM public.enrollments en
  LEFT JOIN public.lessons l
    ON l.course_id = en.course_id
    AND l.status = 'published'
    AND l.title NOT ILIKE 'module %'
  GROUP BY en.user_id, en.course_id
) sub
WHERE e.user_id = sub.user_id
  AND e.course_id = sub.course_id
  AND e.progress IS DISTINCT FROM sub.new_progress;

COMMIT;
