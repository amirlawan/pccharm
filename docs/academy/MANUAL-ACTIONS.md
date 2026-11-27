# PCCHARM ACADEMY — MANUAL ACTIONS & DEPLOYMENT GUIDE

This document provides step-by-step instructions for administrator actions that cannot or should not be executed automatically by AI agent scripts.

---

## 1. Production Database Backup (Mandatory Before Migration)

Before running any SQL scripts in production:

1. Log into your **Supabase Dashboard** (`https://supabase.com/dashboard`).
2. Select the **PcCharm Production Project**.
3. Navigate to **Database** → **Backups**.
4. Click **"Download Manual Backup"** or trigger a manual database snapshot.
5. Save the snapshot file (`pccharm_backup_YYYYMMDD.sql`) securely.

---

## 2. Running SQL Migrations in Supabase SQL Editor

If you are not using Supabase CLI for automated deployment, execute the migration files manually in exact sequence:

1. Navigate to **Supabase Dashboard** → **SQL Editor**.
2. Create a **New Query**.
3. Copy the contents of `supabase/migrations/20260810000001_academy_core.sql`, paste into the editor, and click **Run**. Verify `Success`.
4. Open a new query, paste `supabase/migrations/20260810000002_academy_content.sql`, and click **Run**.
5. Open a new query, paste `supabase/migrations/20260810000003_academy_learning.sql`, and click **Run**.
6. Open a new query, paste `supabase/migrations/20260810000004_academy_security.sql`, and click **Run**.
7. Open a new query, paste `supabase/migrations/20260810000005_academy_migration.sql`, and click **Run**.

---

## 3. Running Post-Migration Verification

1. In **SQL Editor**, open a new query window.
2. Copy the contents of `supabase/migrations/20260810000006_academy_verification.sql` and click **Run**.
3. Verify the diagnostic results:
   - `total_modules_created` should equal `total_pseudo_headers`.
   - `Orphan Lesson Check` should return 0 rows.
   - `total_enrollments` should match your pre-migration enrollment count.

---

## 4. Production Admin Role Assignment

To promote an administrator user to the new `superadmin` role:

```sql
UPDATE public.profiles
SET role = 'superadmin', is_admin = true
WHERE id = (
  SELECT id FROM auth.users WHERE email = 'your-admin-email@pccharm.com'
);
```
