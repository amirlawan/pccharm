# PcCharm™ Studio 2.0 — Architecture Decision, Next-Move Plan & Recommendations

## Sprint 5 Deployment Checklist

1. Run [database/06_sprint5_support_community_ai.sql](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/database/06_sprint5_support_community_ai.sql) in the Supabase SQL Editor.
2. Deploy the Edge Function:
   `supabase functions deploy ai-assistant --project-ref <new-project-ref>`
3. Configure Edge Function secrets:
   `supabase secrets set GROQ_API_KEY=<key> GROQ_MODEL=llama-3.3-70b-versatile`
4. Sprint 5 now provides:
   - Context-aware student coach inside the lesson studio
   - AI lesson-draft helper for Content Creators
   - Global Quick Help drawer
   - Realtime support threads shared with Admin/Moderator Inbox
   - Database-driven community channels and public learner threads

## 1. Why Enrolled Courses Didn't Show (Fixed Now)
In `pccharm-v2`, [DashboardPage.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/dashboard/DashboardPage.tsx) initially selected `courses(..., xp_reward)`, a column introduced in the unapplied [20261206000001_sync_admin_features.sql](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/supabase/migrations/20261206000001_sync_admin_features.sql) migration. Because that column did not exist on the live database yet, PostgREST rejected the join query and the dashboard rendered `0` enrollments.

**Fixed:** [DashboardPage.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/dashboard/DashboardPage.tsx), [CourseViewerPage.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/studio/CourseViewerPage.tsx), and [LessonsPanel.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/admin/panels/LessonsPanel.tsx) now query `courses(*)` / `lessons(*)` with separate fallback queries and client-side ordering, so enrolled courses and lessons load cleanly on **both** the current database and the future V2 schema.

---

## 2. Strategic Recommendation: Keep Old Live During Testing, Then Cut Over to a Dedicated New Database

### Should `pccharm-v2` replace the old website?
**Yes — once Phase 2 & 3 below are completed.** The old site carries 2,620 lines of conflicting CSS (`styles.css` + Bootstrap), 1,400+ line monolithic files, broken ESLint, zero tests, and static mock pages (`Blog.jsx`, `Community.jsx`). `pccharm-v2` already cuts bundle CSS by ~82% (`51 kB` vs `295 kB`) and Admin JS by ~83% (`59 kB` vs `368 kB`) with strict TypeScript, ESLint 9, and Vitest.

### Should you create a brand-new Supabase database?
**Yes, create a fresh Supabase project for `pccharm-v2` — while keeping the old site + old DB untouched as your live safety net during development.**
* **Why a fresh DB wins:** The old database has accumulated overlapping manual SQL patches (`supabase_schema.sql`, `schema_additions.sql`, `quiz_schema.sql`, `rls_admin_policies.sql`, and 8 migrations) with missing constraints and legacy column mismatches.
* **Ready-to-run SQL folder created:** See [pccharm-v2/database/](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/database):
  1. [01_schema_core.sql](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/database/01_schema_core.sql) — Full V2 schema (RBAC roles, categories, tags, tracks, courses, modules, lessons with `content_json` & `lab_config`, quizzes, certificates, CMS posts, site visuals, leads, audit logs).
  2. [02_rls_and_functions.sql](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/database/02_rls_and_functions.sql) — Granular RLS policies + `promote_user_role()`, `complete_lesson_v2()`, and `handle_new_user()`.
  3. [03_seed_and_admins.sql](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/database/03_seed_and_admins.sql) — Default roles, categories, tags, quests, visual presets, and SQL snippets for **Super Admin**, **Main Admin**, and **Content Creator**.
  4. [04_migrate_from_old_db.sql](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/database/04_migrate_from_old_db.sql) — Instructions and `pg_dump` steps to migrate existing users (including password hashes!) and course/enrollment data cleanly.

---

## 3. Multi-Level Role & Privilege Architecture (Included in V2 SQL)

| Role | `hierarchy_level` | What They Can Do | What They Cannot Do |
| :--- | :---: | :--- | :--- |
| **`super_admin`** | 100 | Everything: promote/demote `main_admin` & `content_creator`, customize site visuals & seasonal overlays, danger-zone resets, audit logs | — |
| **`main_admin`** | 80 | Manage learners, enrollments, announcements, inbox, leads, settings, and all curriculum/CMS content | Cannot alter `super_admin`, promote to `main_admin`, or wipe platform data |
| **`content_creator`** | 40 | **Scoped strictly** to creating/editing/removing Courses, Modules, Lessons, Labs, Quizzes, Categories, Tags, Tracks, and Engineering Notes (`posts`) | Zero access to Users, Roles, Enrollments, Leads, Inbox, or Site Settings |
| **`moderator`** | 30 | Manage Waitlist/Leads & review community/submission queues | Cannot edit courses or user roles |
| **`learner`** | 10 | Enrolled courses, Learning Studio, Sandboxes, Notes, Quests, Certificates | Zero admin access |

---

## 4. Next-Move Build Plan (Upgrading Dashboard & Admin Studio)

### Phase A — User Dashboard 2.0 Rebuild
Move beyond a simple list of course cards into a motivating, visual command center:
1. **Dynamic Visual & Seasonal Banner Layer (`site_visuals`):** Renders holiday/achievement banners, subtle confetti/sparkles/snow effects, and theme accent overrides controlled directly by Admin.
2. **Career Track Progress Map:** Visual multi-step progress bar across the user's chosen Career Track (showing completed, active, and upcoming courses).
3. **Weekly Activity Streak & Skills Passport:** Real 7-day/30-day learning activity grid + unlocked skill badges tied to completed courses and labs.
4. **Quick Sandbox Launcher:** One-click launch into Web, JS, Python, or SQL scratchpads directly from the Dashboard without opening a specific course first.

### Phase B — Admin Control Panel 2.0 (Zero-Friction Content & Visual Control)
1. **TipTap WYSIWYG Rich Content Editor (No Raw HTML/Markdown Required):**
   * Replace plain `<textarea>` HTML input in [LessonsPanel.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/admin/panels/LessonsPanel.tsx) and Blog Posts with **TipTap** (`@tiptap/react` + StarterKit + CodeBlockLowlight + Image + Link + Table).
   * Authors write naturally using visual formatting toolbars or `/` slash commands (Headings, Callouts, Code Blocks, Images, Bullet Lists) — saving both structured `content_json` and sanitized HTML.
2. **Categories & Tags Dropdowns + Inline Creator:**
   * Fetch `public.categories` and `public.tags` into searchable dropdowns and multi-select tag chips inside **Courses**, **Lessons**, and **Engineering Notes**, with quick `+ Create Tag` inline actions.
3. **Multi-Category Advanced Lab Builder:**
   * Replace the single starter-code box with category-specific Lab Templates:
     * **Web (`web_sandbox`):** Multi-file starter (`index.html`, `styles.css`, `app.js`) + automated DOM assertion rules (e.g. `mustContainTag: "nav"`, `mustMatchSelector`).
     * **JavaScript (`js_runner`):** Starter script + test suite assertions (`assertEqual(fn(2), 4)`).
     * **Python (`python_pyodide`):** Starter Python + `pytest`-style checks powered by browser WASM Pyodide.
     * **SQL (`sql_pglite`):** Seed schema SQL + expected query output validation powered by browser WASM Postgres (PGlite).
     * **SecLab (`seclab_ctf`):** Scenario briefing, simulated log/packet artifact, hint toggles, and flag verification (`PCC{...}`).
     * **AI Forge (`ai_eval`):** Prompt template + sample test cases + JSON schema check.
4. **Full Dynamic CMS (Zero Static Content):**
   * Add **Engineering Notes (`posts`)**, **Career Tracks (`tracks`)**, and **Categories/Tags** tabs to Admin so Content Creators & Admins can publish/edit every article and track live.
5. **Site Visuals & Holiday Theme Studio + Upgraded Settings:**
   * New **Appearance & Visuals** admin tab (for `super_admin` / `main_admin`) to:
     * Switch theme presets (`Obsidian Studio`, `Cyber Grid`, `Festive Holiday`, `Custom`)
     * Customize primary/secondary brand hex colors & hero headline/badge live
     * Toggle seasonal/achievement Dashboard banners & visual effects (`none`, `sparkles`, `confetti`, `snow`)
   * Upgrade **Settings** into grouped operational controls: Brand & Hero Copy, Access & Auth Policies (Maintenance Mode, Allow Signups), Role & Privilege Matrix viewer/editor (`super_admin` only), Audit Log viewer, and Safe Backup/Export.

---

## 5. Recommended Immediate Execution Order
1. **Verify the enrollment fix right now** in `pccharm-v2` (`npm run dev`) with your existing user login.
2. **Create your new Supabase project** and run [01_schema_core.sql](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/database/01_schema_core.sql) → [02_rls_and_functions.sql](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/database/02_rls_and_functions.sql) → [03_seed_and_admins.sql](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/database/03_seed_and_admins.sql) (and migrate users via [04_migrate_from_old_db.sql](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/database/04_migrate_from_old_db.sql) when ready).
3. **Approve Phase A & Phase B** so we install TipTap, build the Rich Content + Lab + Tags/Categories Admin Studio, rebuild Dashboard 2.0, wire `site_visuals` + `posts` + `tracks` to Supabase, and enforce role-based Admin tabs (`super_admin` vs `main_admin` vs `content_creator`).
