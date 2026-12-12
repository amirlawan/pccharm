-- ============================================================================
-- PCCHARM STUDIO 2.0 — 03: DEFAULT TAXONOMY, VISUALS & ADMIN BOOTSTRAP
-- Run after 02_rls_and_functions.sql
-- ============================================================================

BEGIN;

-- 1. Role Definitions (Hierarchy & Scoped Privileges)
INSERT INTO public.role_definitions (role_key, label, description, hierarchy_level, permissions)
VALUES
  (
    'super_admin',
    'Super Admin',
    'Root platform owner. Full control including role delegation, site visuals, and danger zone.',
    100,
    '["manage_roles","manage_visuals","manage_settings","manage_users","manage_courses","manage_lessons","manage_posts","manage_comms","view_audit_logs"]'::jsonb
  ),
  (
    'main_admin',
    'Main Admin',
    'Operations administrator. Manages users, enrollments, courses, lessons, blog posts, and comms.',
    80,
    '["manage_settings","manage_users","manage_courses","manage_lessons","manage_posts","manage_comms","view_audit_logs"]'::jsonb
  ),
  (
    'content_creator',
    'Content Creator',
    'Curriculum author. Can ONLY add, edit, and delete courses, modules, lessons, labs, quizzes, tags, and blog posts.',
    40,
    '["manage_courses","manage_lessons","manage_posts"]'::jsonb
  ),
  (
    'moderator',
    'Moderator',
    'Reviews learner submissions, manages leads/waitlist, and assists community.',
    30,
    '["manage_comms"]'::jsonb
  ),
  (
    'learner',
    'Learner',
    'Standard student account with Academy, Studio, Dashboard, and Certificate access.',
    10,
    '[]'::jsonb
  )
ON CONFLICT (role_key) DO UPDATE SET
  label = EXCLUDED.label,
  description = EXCLUDED.description,
  hierarchy_level = EXCLUDED.hierarchy_level,
  permissions = EXCLUDED.permissions;

-- 2. Default Categories
INSERT INTO public.categories (slug, name, description, icon, scope, sort_order)
VALUES
  ('web-development', 'Programming & Web Dev', 'HTML, CSS, JavaScript, React, backend & languages.', 'code', 'all', 1),
  ('cybersecurity', 'Cybersecurity & SecLab', 'Offensive & defensive security, pentesting, network defense.', 'shield', 'all', 2),
  ('ai-data', 'AI & Data Science', 'Python, Machine Learning, LLMs, and applied AI.', 'brain', 'all', 3),
  ('data-management', 'Data & Databases', 'SQL, PostgreSQL, schema modeling, and indexing.', 'database', 'all', 4),
  ('os-networking', 'OS & Networking', 'Linux CLI, TCP/IP, routing, and systems internals.', 'terminal', 'all', 5),
  ('cloud-devops', 'Cloud & DevOps', 'Git, CI/CD, containers, and cloud architecture.', 'cloud', 'all', 6),
  ('career', 'Career & Delivery', 'Agile, technical writing, and engineering roadmaps.', 'compass', 'all', 7)
ON CONFLICT (slug) DO NOTHING;

-- 3. Default Tags
INSERT INTO public.tags (slug, name, color)
VALUES
  ('hands-on-lab', 'Hands-On Lab', '#22D3EE'),
  ('beginner-friendly', 'Beginner Friendly', '#10B981'),
  ('career-track', 'Career Track', '#FF7E5F'),
  ('ctf-challenge', 'CTF Challenge', '#F59E0B'),
  ('ai-workflow', 'AI Workflow', '#A78BFA'),
  ('sql-postgres', 'PostgreSQL', '#38BDF8')
ON CONFLICT (slug) DO NOTHING;

-- 4. Default Active Daily Quests
INSERT INTO public.quests (title, xp_reward, is_active, sort_order)
SELECT v.title, v.xp_reward, true, v.sort_order
FROM (VALUES
  ('Daily Studio Check-in', 10, 1),
  ('Complete 1 Lesson Module', 25, 2),
  ('Run 1 Sandbox Validation', 15, 3)
) AS v(title, xp_reward, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.quests);

-- 5. Default Site Visuals & Settings
INSERT INTO public.site_visuals (id, theme_preset, primary_color, secondary_color, surface_bg)
VALUES ('active', 'obsidian_studio', '#FF7E5F', '#22D3EE', '#070A12')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.site_settings (key, value)
VALUES
  ('site_name', 'PcCharm™'),
  ('site_tagline', 'Igniting Minds. Engineering the Future.'),
  ('support_email', 'partners@pccharm.site'),
  ('allow_new_signups', 'true'),
  ('maintenance_mode', 'false')
ON CONFLICT (key) DO NOTHING;

COMMIT;

-- ============================================================================
-- BOOTSTRAP YOUR SUPER ADMIN, MAIN ADMIN & CONTENT CREATOR ACCOUNTS
-- Replace the email addresses below AFTER those users sign up in Supabase Auth!
-- ============================================================================
-- Promote Super Admin:
-- UPDATE public.profiles
--   SET role = 'super_admin'
--   WHERE id = (SELECT id FROM auth.users WHERE email = 'your-super-admin@example.com');
--
-- Promote Main Admin:
-- UPDATE public.profiles
--   SET role = 'main_admin'
--   WHERE id = (SELECT id FROM auth.users WHERE email = 'your-main-admin@example.com');
--
-- Promote Content Creator (can only add/edit/remove courses, lessons, posts):
-- UPDATE public.profiles
--   SET role = 'content_creator'
--   WHERE id = (SELECT id FROM auth.users WHERE email = 'your-creator@example.com');
