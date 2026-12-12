-- ============================================================================
-- PCCHARM STUDIO 2.0 — 06: SPRINT 5 SUPPORT, COMMUNITY & AI
-- Run after 05_sprint1_2_upgrades.sql
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.community_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  channel_type text NOT NULL DEFAULT 'discussion'
    CHECK (channel_type IN ('discussion', 'course', 'track', 'showcase', 'career')),
  course_id text REFERENCES public.courses(id) ON DELETE SET NULL,
  track_id text REFERENCES public.tracks(id) ON DELETE SET NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.community_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL REFERENCES public.community_channels(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  lesson_id uuid REFERENCES public.lessons(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'answered', 'resolved', 'archived')),
  is_pinned boolean NOT NULL DEFAULT false,
  upvotes integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.community_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.community_threads(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL,
  is_accepted boolean NOT NULL DEFAULT false,
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject text NOT NULL,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'waiting', 'resolved', 'closed')),
  priority text NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  course_id text REFERENCES public.courses(id) ON DELETE SET NULL,
  lesson_id uuid REFERENCES public.lessons(id) ON DELETE SET NULL,
  assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL,
  is_staff boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_assistant_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('coach', 'instructor', 'quick_help')),
  course_id text,
  lesson_id text,
  prompt_tokens integer NOT NULL DEFAULT 0,
  completion_tokens integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_assistant_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active community channels are public" ON public.community_channels;
CREATE POLICY "Active community channels are public" ON public.community_channels
  FOR SELECT USING (is_active = true OR public.can_manage_content());
DROP POLICY IF EXISTS "Content managers manage community channels" ON public.community_channels;
CREATE POLICY "Content managers manage community channels" ON public.community_channels
  FOR ALL USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

DROP POLICY IF EXISTS "Community threads readable" ON public.community_threads;
CREATE POLICY "Community threads readable" ON public.community_threads
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "Authenticated users create community threads" ON public.community_threads;
CREATE POLICY "Authenticated users create community threads" ON public.community_threads
  FOR INSERT WITH CHECK (auth.uid() = author_id);
DROP POLICY IF EXISTS "Authors and staff manage community threads" ON public.community_threads;
CREATE POLICY "Authors and staff manage community threads" ON public.community_threads
  FOR UPDATE USING (auth.uid() = author_id OR public.can_manage_content())
  WITH CHECK (auth.uid() = author_id OR public.can_manage_content());
DROP POLICY IF EXISTS "Authors and staff delete community threads" ON public.community_threads;
CREATE POLICY "Authors and staff delete community threads" ON public.community_threads
  FOR DELETE USING (auth.uid() = author_id OR public.can_manage_content());

DROP POLICY IF EXISTS "Community replies readable" ON public.community_replies;
CREATE POLICY "Community replies readable" ON public.community_replies
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "Authenticated users create community replies" ON public.community_replies;
CREATE POLICY "Authenticated users create community replies" ON public.community_replies
  FOR INSERT WITH CHECK (auth.uid() = author_id);
DROP POLICY IF EXISTS "Authors and staff manage community replies" ON public.community_replies;
CREATE POLICY "Authors and staff manage community replies" ON public.community_replies
  FOR UPDATE USING (auth.uid() = author_id OR public.can_manage_content())
  WITH CHECK (auth.uid() = author_id OR public.can_manage_content());

DROP POLICY IF EXISTS "Users manage own support tickets" ON public.support_tickets;
CREATE POLICY "Users manage own support tickets" ON public.support_tickets
  FOR ALL USING (auth.uid() = user_id OR public.is_admin() OR public.current_user_role() = 'moderator')
  WITH CHECK (auth.uid() = user_id OR public.is_admin() OR public.current_user_role() = 'moderator');

DROP POLICY IF EXISTS "Participants read support messages" ON public.support_messages;
CREATE POLICY "Participants read support messages" ON public.support_messages
  FOR SELECT USING (
    public.is_admin()
    OR public.current_user_role() = 'moderator'
    OR EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id AND t.user_id = auth.uid())
  );
DROP POLICY IF EXISTS "Participants send support messages" ON public.support_messages;
CREATE POLICY "Participants send support messages" ON public.support_messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id
    AND (
      public.is_admin()
      OR public.current_user_role() = 'moderator'
      OR EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id AND t.user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users read own ai usage" ON public.ai_assistant_usage;
CREATE POLICY "Users read own ai usage" ON public.ai_assistant_usage
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "Users insert own ai usage" ON public.ai_assistant_usage;
CREATE POLICY "Users insert own ai usage" ON public.ai_assistant_usage
  FOR INSERT WITH CHECK (auth.uid() = user_id);

INSERT INTO public.community_channels (slug, name, description, channel_type, sort_order)
VALUES
  ('seclab-ctf', 'SecLab CTF', 'CTF hints, defensive analysis, packet drills, and writeups.', 'track', 10),
  ('showcase', 'Project Showcase', 'Ship projects and request useful peer feedback.', 'showcase', 20),
  ('career-help', 'Career Help', 'Portfolios, interview prep, study plans, and mentorship.', 'career', 30),
  ('full-stack', 'Full-Stack Lab', 'Frontend, backend, React, APIs, databases, and architecture.', 'track', 40),
  ('ai-forge', 'AI Forge', 'Python, data workflows, prompt engineering, and model evaluation.', 'track', 50)
ON CONFLICT (slug) DO UPDATE
SET name = EXCLUDED.name, description = EXCLUDED.description, channel_type = EXCLUDED.channel_type;

COMMIT;
