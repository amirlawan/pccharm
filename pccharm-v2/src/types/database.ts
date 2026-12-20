export type UserRole =
  | 'learner'
  | 'instructor'
  | 'moderator'
  | 'content_creator'
  | 'admin'
  | 'main_admin'
  | 'super_admin'
  | 'superadmin';

export type LabType =
  | 'web_sandbox'
  | 'js_runner'
  | 'python_pyodide'
  | 'sql_pglite'
  | 'seclab_ctf'
  | 'ai_eval';

export interface LabConfig {
  filename?: string;
  starter_code?: string;
  instructions?: string;
  validation_rule?: string;
  expected_flag?: string;
  hint?: string;
  seed_sql?: string;
}

export interface Profile {
  id: string;
  username?: string | null;
  full_name: string | null;
  email?: string | null;
  avatar_url: string | null;
  is_admin?: boolean;
  role?: UserRole;
  custom_permissions?: string[];
  preferred_track?: string | null;
  onboarding_profile?: OnboardingProfile | null;
  bio?: string | null;
  github_url?: string | null;
  linkedin_url?: string | null;
  portfolio_url?: string | null;
  public_passport?: boolean;
  xp_total?: number;
  streak_days?: number;
  updated_at?: string | null;
  enrollmentCount?: number;
}

export interface CategoryItem {
  id?: string;
  slug: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  scope?: 'course' | 'post' | 'all';
  sort_order?: number;
}

export interface TagItem {
  id: string;
  slug: string;
  name: string;
  color?: string;
}

export interface Course {
  id: string;
  title: string;
  description: string | null;
  short_description?: string | null;
  icon: string | null;
  category: string | null;
  category_label: string | null;
  badge?: string | null;
  level?: string | null;
  price?: number | null;
  estimated_hours?: number | null;
  is_placeholder?: boolean | null;
  is_visible?: boolean | null;
  is_featured?: boolean | null;
  xp_reward?: number | null;
  has_lab?: boolean | null;
  lab_tag?: string | null;
  status?: 'draft' | 'published' | 'archived' | null;
  created_at?: string;
  enrollmentCount?: number;
  tags?: TagItem[];
}

export interface Lesson {
  id: string;
  course_id: string;
  module_id?: string | null;
  title: string;
  content: string | null;
  content_json?: Record<string, unknown> | null;
  video_url?: string | null;
  video_source_type?: 'external' | 'upload' | null;
  duration_minutes?: number | null;
  order?: number;
  order_index?: number;
  type?: string | null;
  status?: string | null;
  has_quiz?: boolean | null;
  quiz_question?: string | null;
  quiz_options?: string[] | null;
  quiz_correct_index?: number | null;
  quiz_pass_score?: number | null;
  has_lab?: boolean | null;
  lab_type?: LabType | null;
  lab_config?: LabConfig | null;
  lab_language?: string | null;
  lab_filename?: string | null;
  lab_starter_code?: string | null;
  lab_instructions?: string | null;
  created_at?: string;
}

export interface Quiz {
  id: string;
  course_id: string;
  title: string;
  description?: string | null;
  module_id: string;
  order?: number;
  order_index?: number;
  created_at?: string;
}

export interface QuizQuestion {
  id: string;
  quiz_id: string;
  question_text: string;
  explanation?: string | null;
  order?: number;
  order_index?: number;
}

export interface QuizOption {
  id: string;
  question_id: string;
  option_text: string;
  is_correct: boolean;
}

export interface TransformedQuizQuestion {
  id: string;
  question: string;
  explanation?: string | null;
  options: string[];
  correct_index: number;
}

export interface Enrollment {
  id?: string;
  user_id: string;
  course_id: string;
  enrolled_at: string;
  completed_lessons: string[];
  progress: number;
  courses?: Partial<Course> | null;
  profiles?: Partial<Profile> | null;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  type: 'info' | 'warning' | 'success' | 'urgent' | string;
  is_active: boolean;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: string;
  target_type: 'all' | 'specific' | 'category' | 'course' | string;
  target_value: string | null;
  sender_id?: string | null;
  created_at: string;
  notification_reads?: { id: string }[];
  readCount?: number;
}

export interface WaitlistEntry {
  id: string;
  email: string;
  course_id?: string | null;
  source?: string | null;
  created_at: string;
}

export interface SiteSetting {
  key: string;
  value: string;
  updated_at?: string;
}

export interface SiteVisuals {
  id: string;
  theme_preset: 'obsidian_studio' | 'cyber_grid' | 'holiday_festive' | 'custom' | string;
  primary_color: string;
  secondary_color: string;
  surface_bg: string;
  hero_badge: string;
  hero_headline: string;
  dashboard_banner_enabled: boolean;
  dashboard_banner_title: string;
  dashboard_banner_message: string;
  dashboard_banner_theme: 'default' | 'holiday' | 'achievement' | 'launch' | string;
  seasonal_effect: 'none' | 'snow' | 'confetti' | 'sparkles' | 'matrix' | string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string;
  content_json?: Record<string, unknown> | null;
  category: string | null;
  read_time_minutes?: number | null;
  author_name?: string | null;
  status: 'draft' | 'published' | 'archived' | string;
  published_at?: string | null;
  created_at?: string;
}

export interface PublicPlatformStats {
  active_learners: number | null;
  published_courses: number | null;
  total_lessons: number | null;
}

export interface CareerTrack {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  roleOutcome: string;
  accent: 'coral' | 'cyan' | 'emerald' | 'amber' | string;
  estimatedHours: number;
  courseIds: string[];
  skills: string[];
  is_published?: boolean;
  sort_order?: number;
}

export interface OnboardingProfile {
  interests?: string[];
  expertise?: 'beginner' | 'some_coding' | 'intermediate' | 'career_switch';
  weekly_hours?: '2h' | '5h' | '10h+';
  completed?: boolean;
}

export interface LabSubmission {
  id?: string;
  user_id: string;
  course_id?: string | null;
  lesson_id?: string | null;
  lab_id?: string | null;
  code: string;
  files?: LabFile[];
  passed: boolean;
  score?: number;
  attempts: number;
  check_results?: LabCheckResult[];
  output_log?: string;
  updated_at?: string;
}

export type LabEngine = 'web' | 'js' | 'python' | 'sql' | 'ctf';

export type LabDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface LabFile {
  path: string;
  content: string;
  readonly?: boolean;
  hidden?: boolean;
}

export type LabCheck =
  | { id: string; label: string; kind: 'code_contains'; value: string; caseSensitive?: boolean }
  | { id: string; label: string; kind: 'code_regex'; pattern: string; flags?: string }
  | { id: string; label: string; kind: 'stdout_equals'; expected: string }
  | { id: string; label: string; kind: 'stdout_contains'; expected: string }
  | { id: string; label: string; kind: 'sql_row_count'; expected: number }
  | { id: string; label: string; kind: 'sql_matches_columns'; columns: string[] }
  | { id: string; label: string; kind: 'ctf_flag' };

export interface LabCheckResult {
  id: string;
  label: string;
  passed: boolean;
  message: string;
}

export interface StandaloneLab {
  id: string;
  slug: string;
  title: string;
  engine: LabEngine;
  difficulty: LabDifficulty;
  xp_reward: number;
  instructions_md: string;
  files: LabFile[];
  setup_script?: string | null;
  checks: LabCheck[];
  hints: string[];
  status: 'draft' | 'published' | 'archived';
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface LessonLabLink {
  lesson_id: string;
  lab_id: string;
  order_index: number;
  is_required: boolean;
  lab?: StandaloneLab | null;
}

export interface UserActivityLog {
  id: string;
  user_id: string;
  activity_type: 'lesson_complete' | 'lab_pass' | 'quiz_pass' | 'enroll';
  course_id?: string | null;
  lesson_id?: string | null;
  xp_earned: number;
  activity_date: string;
  created_at: string;
}
