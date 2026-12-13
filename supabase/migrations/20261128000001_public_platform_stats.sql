-- Secure Public Platform Stats RPC
-- Exposes only aggregated integer counts (zero PII, zero row-level access for anon).

CREATE OR REPLACE FUNCTION public.get_public_platform_stats()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_active_learners integer;
  v_published_courses integer;
  v_total_lessons integer;
BEGIN
  SELECT COUNT(*) INTO v_active_learners
  FROM public.profiles;

  SELECT COUNT(*) INTO v_published_courses
  FROM public.courses
  WHERE is_visible IS DISTINCT FROM false
    AND is_placeholder IS DISTINCT FROM true;

  SELECT COUNT(*) INTO v_total_lessons
  FROM public.lessons;

  RETURN jsonb_build_object(
    'active_learners', COALESCE(v_active_learners, 0),
    'published_courses', COALESCE(v_published_courses, 0),
    'total_lessons', COALESCE(v_total_lessons, 0)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_platform_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_platform_stats() TO anon, authenticated;
