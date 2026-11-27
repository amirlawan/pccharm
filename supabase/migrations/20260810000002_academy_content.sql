-- =======================================================================
-- PCCHARM ACADEMY MIGRATION 02: CONTENT BLOCK & INDEX OPTIMIZATIONS
-- Description: Creates indexes for ordering, module lookups, and JSONB blocks
-- Target: Supabase / PostgreSQL 15+
-- Safe Execution: Idempotent (IF NOT EXISTS checks used throughout)
-- =======================================================================

BEGIN;

-- 1. Create indexes on modules for performant hierarchy lookups
CREATE INDEX IF NOT EXISTS idx_modules_course_id ON public.modules(course_id);
CREATE INDEX IF NOT EXISTS idx_modules_order ON public.modules(course_id, order_index);

-- 2. Create indexes on lessons for module lookups and order sorting
CREATE INDEX IF NOT EXISTS idx_lessons_module_id ON public.lessons(module_id);
CREATE INDEX IF NOT EXISTS idx_lessons_course_module_order ON public.lessons(course_id, module_id, order_index);

-- 3. Create index for status filtering across courses and lessons
CREATE INDEX IF NOT EXISTS idx_courses_status ON public.courses(status);
CREATE INDEX IF NOT EXISTS idx_lessons_status ON public.lessons(status);

-- 4. Create GIN index on lessons.content_blocks for JSONB querying
CREATE INDEX IF NOT EXISTS idx_lessons_content_blocks_gin ON public.lessons USING gin (content_blocks);

COMMIT;
