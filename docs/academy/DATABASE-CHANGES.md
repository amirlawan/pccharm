# PCCHARM ACADEMY — DATABASE CHANGE LOG

| Change | Type | Reason | Risk | Reversible | Production Approval |
|---|---|---|---|---|---|
| Add `role` column to `profiles` | Alter Table | Supports granular permissions (`learner`, `instructor`, `admin`, `superadmin`). | Low | Yes | Required |
| Add `status`, `short_description`, `estimated_hours` to `courses` | Alter Table | Enables draft/publish workflow and course metadata. | Low | Yes | Required |
| Create `modules` table | New Table | Formalizes modules as database entities, replacing pseudo-lesson headers. | Low | Yes | Required |
| Add `module_id`, `content_blocks`, `status`, `type` to `lessons` | Alter Table | Links lessons to modules, supports structured JSON blocks, and staging. | Low | Yes | Required |
| Create `missions` & `mission_submissions` tables | New Table | Enables multi-disciplinary assignment submissions and reviewer feedback. | Low | Yes | Required |
| Create `skills`, `course_skills`, `mission_skills` tables | New Table | Powers the Skills Passport taxonomy across technical and creative domains. | Low | Yes | Required |
| Create `projects` & `assessments` tables | New Table | Supports capstone flagship projects and module skill check quizzes. | Low | Yes | Required |
| Add `completed_missions`, `current_module_id`, `graduated_at` to `enrollments` | Alter Table | Tracks mission progress and course graduation without breaking legacy arrays. | Low | Yes | Required |
| Data Migration: Parse pseudo-modules into `modules` | Data Migration | Moves `"Module X: ..."` headers into true `modules` records and links `lessons.module_id`. | Medium | Backup Required | Required |
| Enable RLS & Policies on new tables | Security | Protects student submission privacy and restricts content editing to admins. | Medium | Yes | Required |
