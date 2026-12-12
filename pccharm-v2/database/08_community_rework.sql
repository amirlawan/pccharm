-- ============================================================================
-- PCCHARM STUDIO 2.0 — 08: COMMUNITY CHANNELS, VOTES & AUTHOR LOOKUP
-- Safe & Idempotent: Run this in your Supabase SQL Editor.
-- ============================================================================

BEGIN;

-- 1. Seed default structured community channels if missing
INSERT INTO public.community_channels (slug, name, description, channel_type, sort_order, is_active)
VALUES
  ('general', 'general', 'Platform announcements, introductions, and general engineering talk.', 'discussion', 1, true),
  ('web-fullstack', 'web-fullstack', 'HTML, CSS, JavaScript, React, TypeScript, and architecture Q&A.', 'track', 2, true),
  ('seclab-cyber', 'seclab-cyber', 'Linux internals, networking, defensive hardening, and CTF writeups.', 'track', 3, true),
  ('ai-data-sql', 'ai-data-sql', 'Python, SQL/PostgreSQL queries, data pipelines, and applied AI.', 'track', 4, true),
  ('project-showcase', 'project-showcase', 'Share your builds, sandboxes, and portfolios for peer feedback.', 'showcase', 5, true),
  ('career-prep', 'career-prep', 'Interview prep, resume reviews, and Skills Passport feedback.', 'career', 6, true)
ON CONFLICT (slug) DO NOTHING;

-- 2. Per-user thread upvotes
CREATE TABLE IF NOT EXISTS public.community_thread_votes (
  thread_id uuid NOT NULL REFERENCES public.community_threads(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (thread_id, user_id)
);

ALTER TABLE public.community_thread_votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Community thread votes readable" ON public.community_thread_votes;
CREATE POLICY "Community thread votes readable" ON public.community_thread_votes
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users toggle own thread votes" ON public.community_thread_votes;
CREATE POLICY "Users toggle own thread votes" ON public.community_thread_votes
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 3. Atomic upvote toggle RPC
CREATE OR REPLACE FUNCTION public.toggle_thread_upvote(p_thread_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_exists boolean;
  v_count integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.community_thread_votes
    WHERE thread_id = p_thread_id AND user_id = v_user_id
  ) INTO v_exists;

  IF v_exists THEN
    DELETE FROM public.community_thread_votes
    WHERE thread_id = p_thread_id AND user_id = v_user_id;
  ELSE
    INSERT INTO public.community_thread_votes (thread_id, user_id)
    VALUES (p_thread_id, v_user_id)
    ON CONFLICT DO NOTHING;
  END IF;

  SELECT count(*)::integer INTO v_count
  FROM public.community_thread_votes
  WHERE thread_id = p_thread_id;

  UPDATE public.community_threads
  SET upvotes = v_count, updated_at = now()
  WHERE id = p_thread_id;

  RETURN jsonb_build_object('upvoted', NOT v_exists, 'upvotes', v_count);
END;
$$;

GRANT EXECUTE ON FUNCTION public.toggle_thread_upvote(uuid) TO authenticated;

-- 4. Safe public author profile lookup (never exposes emails)
CREATE OR REPLACE FUNCTION public.get_community_author_profiles(p_user_ids uuid[])
RETURNS TABLE (
  id uuid,
  full_name text,
  username text,
  avatar_url text,
  role text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.full_name, p.username, p.avatar_url, p.role
  FROM public.profiles p
  WHERE p.id = ANY(p_user_ids);
$$;

GRANT EXECUTE ON FUNCTION public.get_community_author_profiles(uuid[]) TO anon, authenticated;

-- 5. Allow authors & content managers to delete replies
DROP POLICY IF EXISTS "Authors and staff delete community replies" ON public.community_replies;
CREATE POLICY "Authors and staff delete community replies" ON public.community_replies
  FOR DELETE USING (auth.uid() = author_id OR public.can_manage_content());

COMMIT;
