# PCCHARM ACADEMY — PHASE 03 DATABASE PLAN

## 1. Executive Summary

This document details the database migration and implementation package for the **PcCharm Academy Rebuild**. It transitions the existing course reader into a structured, CMS-driven, multi-disciplinary learning platform supporting Software Engineering, Cybersecurity, AI & Data Science, Linux & Cloud, Design, and Business Technology.

All changes are non-destructive and preserve existing user accounts (`auth.users`), user profiles (`profiles`), enrollments (`enrollments`), progress history, course URLs (`courses.id`), and seeded HTML lesson content.

---

## 2. Existing Schema Inventory & Classification

| Table Name | Classification | Purpose & Migration Action |
|---|---|---|
| `profiles` | **EXTEND** | Adds `role` (`'learner'`, `'instructor'`, `'admin'`, `'superadmin'`). Syncs existing `is_admin` flags. |
| `courses` | **EXTEND** | Retains text primary key (`id`). Adds `status` (`'draft'`, `'published'`, `'archived'`), `short_description`, `estimated_hours`. |
| `enrollments` | **EXTEND** | Retains `(user_id, course_id)` primary key and `completed_lessons` (`text[]`). Adds `completed_missions` (`uuid[]`), `current_module_id`, `graduated_at`, `certificate_issued`. |
| `lessons` | **EXTEND** | Retains `id` UUID. Adds `module_id` (FK -> `modules.id`), `content_blocks` (`jsonb`), `status`, `type`. Retains HTML `content` fallback. |
| `quizzes`, `quiz_questions`, `quiz_options` | **KEEP & ADAPT** | Retained. Legacy quizzes mapped to new `assessments` and `missions` tables. |
| `course_waitlist` | **KEEP** | Retained as-is for coming-soon notifications. |
| `announcements`, `notifications`, `site_settings` | **KEEP** | Retained as-is for platform communication and settings. |

---

## 3. Target Schema Architecture

The target database architecture introduces 7 new tables:
1. `modules`: Formal course modules replacing pseudo-lesson headers.
2. `missions`: Practical assignments supporting code repos, design links, lab reports, and business briefs.
3. `mission_submissions`: Student work submissions, reviewer feedback, and grades.
4. `skills`: Reusable skill taxonomy across disciplines.
5. `course_skills` & `mission_skills`: Many-to-many links for the Skills Passport.
6. `projects`: Course flagship portfolio capstone projects.
7. `assessments`: Automated skill check quizzes.

---

## 4. Generated SQL Migration Files

The SQL implementation package is located in `supabase/migrations/`:

| SQL File | Purpose |
|---|---|
| `20260810000001_academy_core.sql` | Extends `courses`, `lessons`, `profiles`, and creates `modules` table. |
| `20260810000002_academy_content.sql` | Creates indexes for ordering, module lookups, and JSONB block GIN searching. |
| `20260810000003_academy_learning.sql` | Creates `missions`, `mission_submissions`, `skills`, `projects`, and `assessments`. |
| `20260810000004_academy_security.sql` | Enables RLS and creates security policies across all new tables. |
| `20260810000005_academy_migration.sql` | Non-destructively parses pseudo-modules into true `modules` rows and seeds initial skills. |
| `20260810000006_academy_verification.sql` | Read-only SQL queries to verify data integrity post-migration. |

---

## 5. Development, Staging & Production Execution Policy

- **Development**: Migration scripts can be tested locally using Supabase CLI (`supabase db reset` or `supabase migration up`).
- **Staging**: Migration package executed on a staging database clone to verify non-destructive transformation against real data snapshot.
- **Production**: Requires explicit human administrator approval after staging validation. **No automated destructive production SQL is permitted.**
