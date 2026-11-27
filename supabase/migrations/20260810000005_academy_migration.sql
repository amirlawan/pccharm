-- =======================================================================
-- PCCHARM ACADEMY MIGRATION 05: DATA TRANSFORMATION & MIGRATION
-- Description: Non-destructively parses pseudo-modules into true module records,
--              links child lessons, and seeds initial skills taxonomy.
-- Target: Supabase / PostgreSQL 15+
-- Safe Execution: Transactional, idempotent, non-destructive to existing rows.
-- =======================================================================

BEGIN;

-- 1. Parse pseudo-module header lessons and insert into public.modules
-- Finds all lessons starting with 'Module ' (case-insensitive) that don't already have a module inserted
INSERT INTO public.modules (course_id, title, description, order_index, status)
SELECT 
  course_id,
  title,
  content AS description,
  COALESCE(order_index, "order", 1) AS order_index,
  'published' AS status
FROM public.lessons
WHERE LOWER(title) LIKE 'module %'
  AND NOT EXISTS (
    SELECT 1 FROM public.modules m 
    WHERE m.course_id = lessons.course_id AND m.title = lessons.title
  )
ORDER BY course_id, COALESCE(order_index, "order", 1);

-- 2. Update child lessons to point to their corresponding module_id
-- Links lessons that follow a module header row in order_index sequence
WITH module_ranges AS (
  SELECT 
    m.id AS module_id,
    m.course_id,
    m.order_index AS start_order,
    COALESCE(
      (SELECT MIN(m2.order_index) 
       FROM public.modules m2 
       WHERE m2.course_id = m.course_id AND m2.order_index > m.order_index),
      999999
    ) AS end_order
  FROM public.modules m
)
UPDATE public.lessons l
SET module_id = mr.module_id
FROM module_ranges mr
WHERE l.course_id = mr.course_id
  AND COALESCE(l.order_index, l."order", 1) >= mr.start_order
  AND COALESCE(l.order_index, l."order", 1) < mr.end_order
  AND LOWER(l.title) NOT LIKE 'module %'
  AND l.module_id IS NULL;

-- 3. Populate default Skills Taxonomy for Skills Passport
INSERT INTO public.skills (name, slug, category, icon, description)
VALUES
  ('HTML5 Structure', 'html5-structure', 'software', 'fab fa-html5', 'Structuring semantic web documents and DOM hierarchy.'),
  ('CSS Layout & Flexbox', 'css-flexbox', 'software', 'fab fa-css3-alt', 'Responsive styling, grid systems, and flexbox design.'),
  ('JavaScript ES6+', 'javascript-es6', 'software', 'fab fa-js-square', 'Modern JS syntax, async programming, and DOM manipulation.'),
  ('React Core Concepts', 'react-core', 'software', 'fab fa-react', 'State management, component hooks, and virtual DOM architecture.'),
  ('SQL Querying', 'sql-querying', 'software', 'fas fa-database', 'Relational database schema design, joins, and indexing.'),
  ('Linux Command Line', 'linux-cli', 'cloud_devops', 'fab fa-linux', 'Bash navigation, process control, permissions, and scripting.'),
  ('Network Security Fundamentals', 'network-sec-fund', 'cybersecurity', 'fas fa-shield-virus', 'Firewalls, OSI layers, packet sniffing, and threat analysis.'),
  ('Ethical Hacking & Pentesting', 'ethical-hacking-pt', 'cybersecurity', 'fas fa-user-secret', 'Reconnaissance, vulnerability scanning, and exploit analysis.'),
  ('AI & LLM Integration', 'ai-llm-integration', 'ai_data', 'fas fa-robot', 'Prompt engineering, model APIs, and AI workflow automation.')
ON CONFLICT (slug) DO NOTHING;

-- 4. Link default skills to core courses
INSERT INTO public.course_skills (course_id, skill_id)
SELECT 'html', id FROM public.skills WHERE slug = 'html5-structure'
ON CONFLICT DO NOTHING;

INSERT INTO public.course_skills (course_id, skill_id)
SELECT 'css', id FROM public.skills WHERE slug = 'css-flexbox'
ON CONFLICT DO NOTHING;

INSERT INTO public.course_skills (course_id, skill_id)
SELECT 'js', id FROM public.skills WHERE slug = 'javascript-es6'
ON CONFLICT DO NOTHING;

INSERT INTO public.course_skills (course_id, skill_id)
SELECT 'react', id FROM public.skills WHERE slug = 'react-core'
ON CONFLICT DO NOTHING;

INSERT INTO public.course_skills (course_id, skill_id)
SELECT 'sql', id FROM public.skills WHERE slug = 'sql-querying'
ON CONFLICT DO NOTHING;

INSERT INTO public.course_skills (course_id, skill_id)
SELECT 'linux', id FROM public.skills WHERE slug = 'linux-cli'
ON CONFLICT DO NOTHING;

COMMIT;
