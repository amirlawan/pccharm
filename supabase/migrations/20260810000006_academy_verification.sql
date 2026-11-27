-- =======================================================================
-- PCCHARM ACADEMY MIGRATION 06: MIGRATION VERIFICATION SCRIPT
-- Description: Read-only verification queries to validate database integrity
-- Target: Supabase / PostgreSQL 15+ SQL Editor
-- Execution: Safe to run anytime (Select-only diagnostic statements)
-- =======================================================================

-- 1. Verify Course Summary & Visibility
SELECT 
  'Courses Status Check' AS test_name,
  COUNT(*) AS total_courses,
  COUNT(*) FILTER (WHERE status = 'published') AS published_courses,
  COUNT(*) FILTER (WHERE is_visible = true) AS visible_courses
FROM public.courses;

-- 2. Verify Modules Created vs Pseudo-Header Lessons
SELECT 
  'Module Structure Check' AS test_name,
  (SELECT COUNT(*) FROM public.modules) AS total_modules_created,
  (SELECT COUNT(*) FROM public.lessons WHERE LOWER(title) LIKE 'module %') AS total_pseudo_headers;

-- 3. Check for Orphaned Non-Header Lessons (Lessons without a Module ID)
SELECT 
  'Orphan Lesson Check' AS test_name,
  id AS lesson_id,
  course_id,
  title
FROM public.lessons
WHERE module_id IS NULL AND LOWER(title) NOT LIKE 'module %';

-- 4. Verify Enrollments & Learner Progress Integrity
SELECT 
  'Enrollments Integrity Check' AS test_name,
  COUNT(*) AS total_enrollments,
  COUNT(DISTINCT user_id) AS total_enrolled_users,
  COUNT(*) FILTER (WHERE progress = 100) AS total_completed_courses
FROM public.enrollments;

-- 5. Verify User Profile & Admin Accounts
SELECT 
  'Profile Role Check' AS test_name,
  role,
  COUNT(*) AS user_count
FROM public.profiles
GROUP BY role;

-- 6. Verify Skills Taxonomy Seeding
SELECT 
  'Skills Seeding Check' AS test_name,
  category,
  COUNT(*) AS skill_count
FROM public.skills
GROUP BY category;
