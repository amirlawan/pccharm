-- ============================================================================
-- PCCHARM STUDIO 2.0 — 07: PUBLIC PASSPORT (/u/:username) & AVATAR STORAGE
-- Safe & Idempotent: Run this in your Supabase SQL Editor.
-- ============================================================================

BEGIN;

-- 1. Optional public handle on profiles (lookup also supports UUID fallback)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL AND length(trim(username)) > 0;

-- 2. Public Skills Passport RPC (never exposes email, role, or private fields)
CREATE OR REPLACE FUNCTION public.get_public_passport(p_handle text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_handle text := trim(coalesce(p_handle, ''));
  v_profile record;
  v_certs jsonb;
BEGIN
  IF v_handle = '' THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  SELECT
    p.id,
    p.username,
    p.full_name,
    p.avatar_url,
    p.bio,
    p.github_url,
    p.linkedin_url,
    p.portfolio_url,
    p.preferred_track,
    p.xp_total,
    p.streak_days,
    p.created_at
  INTO v_profile
  FROM public.profiles p
  WHERE p.public_passport = true
    AND (
      lower(p.username) = lower(v_handle)
      OR p.id::text = v_handle
    )
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', c.id,
        'course_id', c.course_id,
        'course_title', coalesce(co.title, c.course_id),
        'verification_code', c.verification_code,
        'issued_at', c.issued_at
      )
      ORDER BY c.issued_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_certs
  FROM public.certificates c
  LEFT JOIN public.courses co ON co.id = c.course_id
  WHERE c.user_id = v_profile.id;

  RETURN jsonb_build_object(
    'found', true,
    'profile', jsonb_build_object(
      'id', v_profile.id,
      'username', v_profile.username,
      'full_name', v_profile.full_name,
      'avatar_url', v_profile.avatar_url,
      'bio', v_profile.bio,
      'github_url', v_profile.github_url,
      'linkedin_url', v_profile.linkedin_url,
      'portfolio_url', v_profile.portfolio_url,
      'preferred_track', v_profile.preferred_track,
      'xp_total', v_profile.xp_total,
      'streak_days', v_profile.streak_days,
      'created_at', v_profile.created_at
    ),
    'certificates', v_certs
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_passport(text) TO anon, authenticated;

-- 3. Public Avatars Storage Bucket + Owner Upload Policies
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public read avatars" ON storage.objects;
CREATE POLICY "Public read avatars"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users upload own avatars" ON storage.objects;
CREATE POLICY "Users upload own avatars"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users update own avatars" ON storage.objects;
CREATE POLICY "Users update own avatars"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users delete own avatars" ON storage.objects;
CREATE POLICY "Users delete own avatars"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

COMMIT;
