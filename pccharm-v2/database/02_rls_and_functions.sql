-- ============================================================================
-- PCCHARM STUDIO 2.0 — 02: RBAC FUNCTIONS, RLS POLICIES & CORE RPCS
-- Run after 01_schema_core.sql
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. RBAC SECURITY HELPERS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.profiles WHERE id = auth.uid()),
    'learner'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() = 'super_admin';
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() IN ('main_admin', 'super_admin');
$$;

CREATE OR REPLACE FUNCTION public.can_manage_content()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() IN ('content_creator', 'main_admin', 'super_admin');
$$;

CREATE OR REPLACE FUNCTION public.has_permission(required_perm text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
  v_role_perms jsonb;
  v_custom_perms jsonb;
BEGIN
  SELECT role, custom_permissions INTO v_role, v_custom_perms
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_role = 'super_admin' THEN
    RETURN true;
  END IF;

  SELECT permissions INTO v_role_perms
  FROM public.role_definitions
  WHERE role_key = COALESCE(v_role, 'learner');

  RETURN (COALESCE(v_role_perms, '[]'::jsonb) ? required_perm)
      OR (COALESCE(v_custom_perms, '[]'::jsonb) ? required_perm);
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. AUTH SIGNUP TRIGGER (Auto-creates profile row on registration)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, preferred_track, role)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url',
    new.raw_user_meta_data->>'preferred_track',
    'learner'
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 3. ENABLE ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------
ALTER TABLE public.role_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.track_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_visuals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 4. RLS POLICIES
-- ----------------------------------------------------------------------------

-- Role definitions: readable by admins, editable ONLY by super_admin
CREATE POLICY "Role defs readable by admins" ON public.role_definitions
  FOR SELECT USING (public.is_admin() OR public.can_manage_content());
CREATE POLICY "Role defs managed by super_admin" ON public.role_definitions
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- Profiles: users read/update own basic fields; admins read all; role updates via RPC
CREATE POLICY "Profiles readable by owner or admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "Users update own non-privileged profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

-- Taxonomy & Content (courses, modules, lessons, quizzes, tracks, posts):
-- Public reads published/visible items; content_creator + admins manage all
CREATE POLICY "Categories viewable by all" ON public.categories FOR SELECT USING (true);
CREATE POLICY "Content managers manage categories" ON public.categories
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

CREATE POLICY "Tags viewable by all" ON public.tags FOR SELECT USING (true);
CREATE POLICY "Content managers manage tags" ON public.tags
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

CREATE POLICY "Tracks viewable by all" ON public.tracks
  FOR SELECT USING (is_published = true OR public.can_manage_content());
CREATE POLICY "Content managers manage tracks" ON public.tracks
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

CREATE POLICY "Track courses viewable by all" ON public.track_courses FOR SELECT USING (true);
CREATE POLICY "Content managers manage track_courses" ON public.track_courses
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

CREATE POLICY "Courses viewable by all" ON public.courses
  FOR SELECT USING (is_visible = true OR public.can_manage_content());
CREATE POLICY "Content managers manage courses" ON public.courses
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

CREATE POLICY "Course tags viewable by all" ON public.course_tags FOR SELECT USING (true);
CREATE POLICY "Content managers manage course_tags" ON public.course_tags
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

CREATE POLICY "Modules viewable by all" ON public.modules
  FOR SELECT USING (status = 'published' OR public.can_manage_content());
CREATE POLICY "Content managers manage modules" ON public.modules
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

CREATE POLICY "Lessons viewable by all" ON public.lessons
  FOR SELECT USING (status = 'published' OR public.can_manage_content());
CREATE POLICY "Content managers manage lessons" ON public.lessons
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

CREATE POLICY "Lesson tags viewable by all" ON public.lesson_tags FOR SELECT USING (true);
CREATE POLICY "Content managers manage lesson_tags" ON public.lesson_tags
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

CREATE POLICY "Quizzes viewable by all" ON public.quizzes FOR SELECT USING (true);
CREATE POLICY "Content managers manage quizzes" ON public.quizzes
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

CREATE POLICY "Quiz questions viewable by all" ON public.quiz_questions FOR SELECT USING (true);
CREATE POLICY "Content managers manage quiz_questions" ON public.quiz_questions
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

CREATE POLICY "Quiz options viewable by all" ON public.quiz_options FOR SELECT USING (true);
CREATE POLICY "Content managers manage quiz_options" ON public.quiz_options
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

CREATE POLICY "Posts viewable if published" ON public.posts
  FOR SELECT USING (status = 'published' OR public.can_manage_content());
CREATE POLICY "Content managers manage posts" ON public.posts
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

-- Learner State
CREATE POLICY "Users manage own quiz attempts" ON public.quiz_attempts
  FOR ALL USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users read own enrollments, admins read all" ON public.enrollments
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Users create/delete own enrollments" ON public.enrollments
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own enrollments" ON public.enrollments
  FOR DELETE USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Admins update enrollments" ON public.enrollments
  FOR UPDATE USING (public.is_admin() OR auth.uid() = user_id);

CREATE POLICY "Users manage own lesson notes" ON public.lesson_notes
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Certificates publicly verifiable by code" ON public.certificates
  FOR SELECT USING (true);
CREATE POLICY "Admins manage certificates" ON public.certificates
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Quests viewable by all" ON public.quests
  FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "Admins manage quests" ON public.quests
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Users manage own quests" ON public.user_quests
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Comms & Leads
CREATE POLICY "Announcements readable" ON public.announcements
  FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "Admins manage announcements" ON public.announcements
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Notifications readable by target" ON public.notifications
  FOR SELECT USING (
    target_type = 'all'
    OR (target_type = 'specific' AND target_value = auth.uid()::text)
    OR public.is_admin()
  );
CREATE POLICY "Admins manage notifications" ON public.notifications
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Users manage own notification reads" ON public.notification_reads
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Anyone can submit lead" ON public.leads
  FOR INSERT WITH CHECK (true);
CREATE POLICY "Admins manage leads" ON public.leads
  FOR SELECT USING (public.is_admin());
CREATE POLICY "Admins delete leads" ON public.leads
  FOR DELETE USING (public.is_admin());

-- Site Settings, Visuals & Audit Logs
CREATE POLICY "Site settings readable by all" ON public.site_settings FOR SELECT USING (true);
CREATE POLICY "Admins manage site_settings" ON public.site_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Site visuals readable by all" ON public.site_visuals FOR SELECT USING (true);
CREATE POLICY "Admins manage site_visuals" ON public.site_visuals
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Audit logs viewable by super_admin and main_admin" ON public.admin_audit_logs
  FOR SELECT USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 5. SECURE RPCS
-- ----------------------------------------------------------------------------

-- A. Public aggregate stats (zero PII)
CREATE OR REPLACE FUNCTION public.get_public_platform_stats()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN jsonb_build_object(
    'active_learners', (SELECT COUNT(*) FROM public.profiles),
    'published_courses', (SELECT COUNT(*) FROM public.courses WHERE is_visible = true AND is_placeholder = false),
    'total_lessons', (SELECT COUNT(*) FROM public.lessons WHERE status = 'published')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_platform_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_platform_stats() TO anon, authenticated;

-- B. Hierarchical Role Promotion RPC
CREATE OR REPLACE FUNCTION public.promote_user_role(target_user_id uuid, new_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_role text := public.current_user_role();
  v_target_role text;
BEGIN
  IF v_actor_role NOT IN ('main_admin', 'super_admin') THEN
    RAISE EXCEPTION 'Insufficient privileges to change user roles.';
  END IF;

  IF target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot modify your own role.';
  END IF;

  SELECT role INTO v_target_role FROM public.profiles WHERE id = target_user_id;
  IF v_target_role = 'super_admin' AND v_actor_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Only a super_admin can modify another super_admin.';
  END IF;

  IF new_role IN ('super_admin', 'main_admin') AND v_actor_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Only a super_admin can grant main_admin or super_admin roles.';
  END IF;

  UPDATE public.profiles
  SET role = new_role, updated_at = now()
  WHERE id = target_user_id;

  INSERT INTO public.admin_audit_logs (actor_id, actor_role, action, target_table, target_id, details)
  VALUES (auth.uid(), v_actor_role, 'promote_user_role', 'profiles', target_user_id::text, jsonb_build_object('new_role', new_role));
END;
$$;

REVOKE ALL ON FUNCTION public.promote_user_role(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.promote_user_role(uuid, text) TO authenticated;

-- C. Server-Side Lesson Completion + Certificate Issuance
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

COMMIT;
