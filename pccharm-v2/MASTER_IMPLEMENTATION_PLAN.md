# PcCharm™ Studio 2.0 — Master Product, UX & Engineering Plan

> **North Star Philosophy:** Zero static fake data. Zero passive dead-ends. Every new learner feels guided from minute one, practices in real interactive environments, gets instant AI + community support without leaving the site, and graduates with verifiable proof of skill.

---

## 0. Immediate Pre-Flight Sync (Before Switching `.env` to Your New Supabase)

Before pointing [pccharm-v2/.env](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/.env) to your newly created Supabase project (while keeping the root `.env` pointing to the old database so the legacy site stays online):

1. **Fix `course_waitlist` vs `leads` Table Mismatch:**
   * [01_schema_core.sql](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/database/01_schema_core.sql) defines `public.leads`, while [Footer.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/components/layout/Footer.tsx), [AcademyPage.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/academy/AcademyPage.tsx), [EcosystemPage.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/public/EcosystemPage.tsx), [WaitlistPanel.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/admin/panels/WaitlistPanel.tsx), and [OverviewPanel.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/admin/panels/OverviewPanel.tsx) still query `course_waitlist`.
   * **Plan:** Create a unified `leadsService` that writes to `leads` on V2 DB (with fallback to `course_waitlist` if needed) OR add a compatibility view/alias in SQL so newsletter, ecosystem waitlists, and leads work seamlessly.
2. **Eliminate Remaining Static Data in [tracks.ts](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/data/tracks.ts) & [DashboardPage.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/dashboard/DashboardPage.tsx):**
   * Remove hardcoded `CAREER_TRACKS`, `ENGINEERING_ARTICLES`, `QUICK_SANDBOXES`, and `AVATAR_PRESETS` dependencies and drive them from Supabase (`tracks`, `track_courses`, `posts`, `courses`, `user_activity`, `lab_submissions`).

---

## 1. Taxonomy Clarity: Categories vs. Tags vs. Career Tracks

Keep all three — each gives courses a distinct identity without overlapping:

| Concept | Purpose | Cardinality | Example |
| :--- | :--- | :--- | :--- |
| **Career Track** | *Guided multi-course roadmap* for a role/goal (e.g., "How do I become a Security Analyst?") | **1 Track → Many ordered Courses** (dropdown/multi-select when creating/editing Track or Course) | `Cybersecurity Operator`: Linux → Networking → Network Security → Ethical Hacking → Pentesting |
| **Category** | *Primary discipline shelf* in the Catalog (single dropdown on Course/Post) | **1 Category per Course** | `Cybersecurity & SecLab`, `Programming & Web Dev`, `AI & Data Science` |
| **Tags** | *Cross-cutting skill & format badges* for fast search & filtering | **Many Tags per Course / Lesson** (multi-select chips) | `Hands-On Lab`, `CTF Challenge`, `PostgreSQL`, `Beginner Friendly` |

* **Admin Upgrade:** Add a dedicated **Tracks Manager (`TracksPanel`)** in Admin so Admins & Content Creators can create/edit Tracks, order their courses, AND pick a Track directly from a dropdown when adding/editing a Course.

---

## 2. Dynamic Lesson Authoring: Code Blocks & Masked Video Player

### A. Fixing the Code Block Bug You Spotted
* **Why it broke:** Applying TipTap's inline `Code` mark to multi-line text wraps *each paragraph/line* in its own `<code>` tag, creating separate little boxes per line, while `.studio-prose pre` has no header bar, language label, or syntax highlighting.
* **Fix:**
  1. **Clear Toolbar Separation in [RichContentEditor.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/components/editor/RichContentEditor.tsx):** Label **"Inline Code"** vs. **"Multi-Line Code Block"** clearly, and add a dedicated **Insert Code Block Modal / Language Picker** (`HTML`, `CSS`, `JavaScript`, `TypeScript`, `Python`, `SQL`, `Bash`, `JSON`) using `@tiptap/extension-code-block-lowlight` + `lowlight` so authors get real syntax highlighting and a single unified code container—never per-line boxes.
  2. **Studio Code Block Header in [CourseViewerPage.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/studio/CourseViewerPage.tsx):** Render every `<pre>` with a top chrome bar showing the language badge (`PYTHON`, `SQL`, `HTML`), a `CODE` indicator, line numbers, and a one-click **Copy** button (plus **"Open in Sandbox"** if runnable!).

### B. Built-In Video Player (Source-Masked & Flexible)
* **Admin Authoring (`LessonsPanel`):** Support two video modes:
  1. **Direct Video Upload / Hosted MP4/WebM** (Supabase Storage `lesson-media` bucket)
  2. **External URL (YouTube / Vimeo / Cloudflare Stream)**
* **Learner Playback (`CourseViewerPage`):** Build a custom **`StudioVideoPlayer`** component:
  * For uploaded/MP4 videos: custom HTML5 controls (play/pause, playback speed `1x–2x`, progress scrub, theater mode, keyboard shortcuts) with zero third-party branding.
  * For YouTube/Vimeo embeds: uses privacy-enhanced `youtube-nocookie.com` + `modestbranding=1&rel=0` wrapped behind a custom **PcCharm Studio poster/play overlay & custom control bar** (via YouTube IFrame API) so learners stay inside the PcCharm player experience without distracting "Watch on YouTube" clutter or suggested videos.

---

## 3. Real Dynamic Labs Engine (Replacing Static Presets)

Move [SandboxRunner.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/features/studio/SandboxRunner.tsx) from static string checks to **real browser-native execution + DB-stored lab progress (`lab_submissions`)**:

1. **Web Labs (`web_sandbox`):** Multi-tab editor (`index.html`, `styles.css`, `app.js`) compiled into a sandboxed `<iframe sandbox="allow-scripts">` with real DOM/computed-style assertions run inside the iframe via `postMessage`.
2. **JavaScript / Algorithm Labs (`js_runner`):** Isolated Web Worker runner executing learner functions against hidden + visible unit test cases (`[{ input, expected }]`) configured by the instructor in Admin.
3. **Python & Data Labs (`python_pyodide`):** Lazy-loaded **Pyodide (WebAssembly Python 3.12)** running real Python & automated `assert` tests directly in the browser (zero server cost!).
4. **SQL Labs (`sql_pglite`):** Lazy-loaded **PGlite (WebAssembly PostgreSQL)** seeded with the lesson's `seed_sql` schema so learners run real `SELECT` / `JOIN` / `GROUP BY` queries and see live result tables compared against expected query results.
5. **SecLab CTF & Terminal Labs (`seclab_ctf`):** Interactive terminal workspace with virtual filesystem (`ls`, `cat`, `grep`, `base64`, `nmap`-style simulated output configured in JSON) and server-checked flags (`PCC{...}`).
6. **Lab Persistence:** Save `lab_submissions` (`user_id`, `lesson_id`, `code`, `passed`, `attempts`, `updated_at`) so learners never lose their code and Dashboard reflects **real Labs Passed**.

---

## 4. Personalized Onboarding & Dynamic User Dashboard 2.0

### A. Smart Onboarding Wizard (Right After Sign-Up)
Replace the single dropdown in [SignUpPage.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/auth/SignUpPage.tsx) with a crisp 3-step onboarding flow (stored in `profiles.onboarding_profile jsonb`):
1. **Interests (Multi-Select):** Web Engineering, Cybersecurity, AI & Data, Cloud & Linux, Career Prep.
2. **Current Expertise:** Complete Beginner · Some Coding · Intermediate Builder · Professional Switching Focus.
3. **Weekly Goal & Learning Style:** Casual (`2h/wk`), Steady (`5h/wk`), Intensive (`10h+/wk`).
* **Result:** Automatically computes a **"Recommended Starting Track & First 3 Courses"** card on their Dashboard (`Recommended for you based on Cybersecurity + Beginner`) so new users never feel lost or overwhelmed.

### B. 100% Dynamic User Dashboard (Zero Static Data)
Every widget on [DashboardPage.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/dashboard/DashboardPage.tsx) reflects **what the user is actually doing**:
* **Resume & Next Action Hero:** Pulls exact last-visited lesson (`last_lesson_id` + `last_accessed_at` on `enrollments`) rather than just the first incomplete lesson.
* **Dynamic Career Track Roadmap:** Driven by DB `tracks` + `track_courses` + the user's real `enrollments` progress.
* **Real Weekly Activity & Streak Telemetry:** Populated from a `user_activity_logs` table (lessons completed, labs passed, quizzes passed per day) powering a 30-day activity heatmap & streak counter.
* **Real Skills Passport:** Derived strictly from `course_skills` / `skills` tied to courses and labs the user has **actually completed** (never showing uncompleted track skills as earned!).
* **User Account Customization (Advanced):**
  * Custom Avatar Upload (Supabase Storage `avatars` bucket) **or** curated studio avatars
  * Bio, Location/Timezone, GitHub / LinkedIn / Portfolio URLs, Public Profile toggle (`/u/:username`)
  * Editor preferences (default font scale, sandbox auto-open, weekly XP goal)

---

## 5. AI Coach, Instructor Helper & Site-Wide Live Help

### A. Built-In AI Learning Coach & Instructor Helper
* **Backend Proxy (Important Security Rule):** Never call AI APIs directly from the browser with an exposed key. Route all AI requests through a **Supabase Edge Function (`ai-assistant`)** backed by Gemini API (checking `auth.uid()` + per-user rate limits).
* **For Learners (Inside Studio & Quick Helper Bubble):**
  * *"Explain this concept simply"* (contextualized to the active lesson)
  * *"Hint on my failing lab/code"* (reads the learner's current editor code & error log, gives a Socratic hint without giving away the full answer)
  * *"Quiz me on this lesson"*
* **For Instructors / Content Creators (Inside Admin Studio):**
  * *"Draft lesson structure from topic"* -> inserts directly into TipTap editor
  * *"Generate 5 quiz questions with explanations"* -> auto-populates Quiz Builder
  * *"Generate starter code & test cases for this lab"*

### B. In-Site Help & Live Support Drawer (No Leaving the Site)
* Persistent **"Help / Support" floating launcher** (bottom-right) with 3 tabs:
  1. **Ask AI Quick Helper** (instant answers about courses, certificates, account, or labs)
  2. **Search Help & Shortcuts**
  3. **Live Support Thread (`support_tickets` + `support_messages`)**: Users submit a question/issue and chat live in-app with Admins/Moderators via Supabase Realtime (`Admin -> Support Inbox` tab).

---

## 6. Site & Visual Settings (Admin Studio)

Expand [VisualsPanel.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/admin/panels/VisualsPanel.tsx) & `site_visuals`:
* **Theme Presets & Custom Palette:** Primary, Secondary, Surface Background, Card Border Radius, Font Pairing.
* **Editable Landing Sections:** Hero badge, headline, subheadline, CTA labels, Partner strip (`SCDA` + add/remove partners), and Footer tagline.
* **Targeted Dashboard Visual Overlays:** Schedule or toggle Holiday themes (`Ramadan`, `Eid`, `New Year`, `Cyber Week`), Achievement celebration modals/banners (e.g., triggered automatically on first course completion or 7-day streak), and subtle ambient effects (`confetti`, `sparkles`, `snow`, `none`).

---

## 7. Upgraded Certification System

Upgrade [CertificatesPage.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/dashboard/CertificatesPage.tsx) and [VerifyCertificatePage.tsx](file:///d:/Development/Main%20Dev%20PcCharm/pccharm/pccharm-v2/src/pages/public/VerifyCertificatePage.tsx):
* **Real DB Issuance (`public.certificates`):** Issued server-side only when `progress >= 100` (plus optional final exam pass check). Supports both **Course Certificates** and **Career Track Diplomas**!
* **Real Public Verification (`/verify/:code`):** Queries `public.certificates` by `verification_code` and displays holder name, course/track title, issue date, and earned skills (zero fake format-only check).
* **QR Code + Export + LinkedIn:** Render a crisp SVG/Canvas QR code pointing to `https://<domain>/verify/<code>`, downloadable high-res PNG/PDF print layout, and a one-click **"Add to LinkedIn Certifications"** deep link.

---

## 8. Dynamic Blog & Structured Community (No 1-on-1 Personal Chat)

To keep learners engaged and connected **without** turning the platform into an unmoderated 1-on-1 DM app:
* **Dynamic Blog (`posts` + `post_reactions` + `post_comments`):** Articles authored in Admin (`PostsPanel`) support helpfulness reactions (`Insightful`, `Bookmarked`) and moderated Q&A comments at the bottom of each post.
* **Structured Community Spaces (`community_threads` + `community_replies`):**
  * Channel-based discussions scoped by **Track / Course** (`#full-stack`, `#seclab-ctf`, `#ai-forge`, `#showcase`, `#career-help`).
  * Learners can:
    * Ask coding/lab questions linked to a specific lesson
    * Share shipped projects in `#showcase` for peer feedback
    * Upvote helpful answers ("Accepted Answer" badge!)
  * **No 1-on-1 private personal DMs:** All communication happens in public/cohort topic channels with report/flag controls and Moderator/Admin moderation tools.

---

## 9. Recommended Build Sequence (Next Sprints)

| Sprint | Focus | Key Deliverables |
| :--- | :--- | :--- |
| **Sprint 1** | **DB Alignment & Core Fixes** | Add `leads`/`tracks`/`lab_submissions`/`support_tickets`/`community_threads`/`onboarding` SQL updates to `pccharm-v2/database/`, fix `course_waitlist` → `leads`, eliminate all static arrays in `tracks.ts` & `DashboardPage`. |
| **Sprint 2** | **Authoring & Studio Upgrade** | TipTap `CodeBlockLowlight` (language selector + proper `<pre>` block styling), built-in `StudioVideoPlayer` (upload + masked YouTube), Admin `TracksPanel`, and real DB-driven `LabConfigBuilder`. |
| **Sprint 3** | **Real Sandboxes & Certificates** | Pyodide (Python), PGlite (SQL), Web Worker JS assertions, SecLab virtual terminal, `lab_submissions` tracking, real DB-backed `certificates` + `/verify/:code` + QR + LinkedIn link. |
| **Sprint 4** | **Onboarding, Dashboard 2.0 & Customization** | 3-step Signup Onboarding + recommendation engine, activity heatmap, real Skills Passport, advanced Account Customization (avatar upload, links, public profile), and Visuals Studio upgrades. |
| **Sprint 5** | **AI Coach, Live Support & Community** | Supabase Edge Function `ai-assistant` (Student Coach + Instructor Helper), floating Live Help & Support Ticket chat, and Structured Community Spaces (topic threads + project showcase, no personal DMs). |
