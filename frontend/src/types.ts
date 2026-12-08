export type CourseSlug =
  | 'math-analysis'
  | 'analytic-geometry'
  | 'advanced-math'
  | 'higher-algebra'
  | 'probability-stats'
  | 'ode'
  | 'complex-analysis';

export interface User {
  id: number;
  username: string;
  email: string;
  display_name: string;
  avatar_color: string;
  bio: string;
  xp: number;
  streak_days: number;
  created_at: string;
  is_admin?: boolean;
}

export interface UserModel {
  id: number;
  name: string;
  provider: string;
  auth_type: 'builtin' | 'api' | 'account';
  base_url: string;
  api_key_masked: string;
  has_api_key: boolean;
  model_id: string;
  account_identifier: string;
  plan_name: string;
  web_url: string;
  quota_unit: 'tokens' | 'messages';
  quota_limit_tokens: number;
  quota_limit_messages: number;
  used_tokens: number;
  remaining_tokens: number;
  used_requests: number;
  remaining_messages: number;
  usage_percent: number;
  is_logged_in: boolean;
  is_default: boolean;
  is_builtin: boolean;
  created_at: string;
}

export interface NextLevelRef {
  id: number;
  title: string;
  chapter_id: number;
  chapter_title: string;
  course_slug: CourseSlug;
  course_title: string;
  difficulty: string;
  xp_reward: number;
}

export interface CourseSummary {
  id: number;
  slug: CourseSlug;
  order_index: number;
  title: string;
  short_title: string;
  edition: string;
  publisher: string;
  description: string;
  accent_color: 'cyan' | 'violet' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'teal';
  badge_text: string;
  video_series_title: string;
  video_series_url: string;
  video_lecturer: string;
  video_avg_duration: string;
  total_chapters: number;
  completed_chapters: number;
  total_levels: number;
  completed_levels: number;
  percent: number;
  next_level: NextLevelRef | null;
}

export interface LevelSummary {
  id: number;
  chapter_id: number;
  order_index: number;
  title: string;
  question_type: 'choice' | 'numeric' | 'expression';
  difficulty: string;
  xp_reward: number;
  status: 'not_started' | 'in_progress' | 'completed';
  attempts: number;
}

export interface ChapterResource {
  title: string;
  url: string;
}

export interface KnowledgeSection {
  code: string;
  title: string;
  summary: string;
  definitions?: string[];
  theorems?: string[];
  methods?: string[];
  exam_tip: string;
}

export interface WorkedExample {
  title: string;
  problem: string;
  analysis: string;
  steps: string[];
}

export interface ChapterKnowledgeNotes {
  overview?: string;
  sections: KnowledgeSection[];
  worked_example?: WorkedExample | null;
  pitfalls: string[];
  key_points: string[];
  formulas: string[];
}

export interface Chapter {
  id: number;
  course_id: number;
  course_slug: CourseSlug;
  course_title: string;
  course_short_title: string;
  accent_color: 'cyan' | 'violet' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'teal';
  order_index: number;
  volume: string;
  title: string;
  subtitle: string;
  description: string;
  difficulty: string;
  video_title: string;
  video_url: string;
  external_video_url: string;
  download_cmd: string;
  video_lecturer: string;
  video_duration: string;
  key_points: string[];
  formulas: string[];
  knowledge_notes?: ChapterKnowledgeNotes;
  resources: ChapterResource[];
  completed_count: number;
  total_count: number;
  levels: LevelSummary[];
}

export interface LevelDetail {
  id: number;
  chapter_id: number;
  chapter_title: string;
  course_slug: CourseSlug;
  course_title: string;
  accent_color: 'cyan' | 'violet' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'teal';
  order_index: number;
  title: string;
  question_type: 'choice' | 'numeric' | 'expression';
  difficulty: string;
  xp_reward: number;
  prompt: string;
  options: string[];
  expected_answer: string;
  solution: string;
  hints: string[];
  status: 'not_started' | 'in_progress' | 'completed';
  last_answer: string;
  attempts: number;
  prev_level_id: number | null;
  next_level_id: number | null;
}

export interface ChapterProgressItem {
  id: number;
  course_id: number;
  course_slug: CourseSlug;
  course_short_title: string;
  accent_color: 'cyan' | 'violet' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'teal';
  order_index: number;
  volume: string;
  title: string;
  difficulty: string;
  completed: number;
  total: number;
  percent: number;
}

export interface DashboardData {
  user: User;
  stats: {
    completed_levels: number;
    total_levels: number;
    completion_percent: number;
    total_courses: number;
    total_chapters: number;
    xp: number;
    streak_days: number;
    total_tokens_used: number;
    total_requests: number;
    free_questions_remaining: number;
    free_questions_limit: number;
  };
  next_level: NextLevelRef | null;
  courses: CourseSummary[];
  chapter_progress: ChapterProgressItem[];
  active_model: UserModel | null;
  models: UserModel[];
}

export interface ChatMessage {
  id?: number;
  role: 'user' | 'assistant';
  content: string;
  tokens_used?: number;
  handoff_url?: string;
  handoff_prompt?: string;
  created_at?: string;
}

export interface WrongAnswerAnalysis {
  psychology: string;
  plain_explanation: string;
  steps: string[];
  memory_tip: string;
  expected_answer: string;
}

export interface SubmitMathResult {
  passed: boolean;
  feedback: string;
  solution: string;
  wrong_analysis?: WrongAnswerAnalysis | null;
  xp_gained: number;
  bonus_questions: number;
  total_xp: number;
  status: string;
}

export interface AdminStatsData {
  summary: {
    total_users: number;
    new_users_today: number;
    active_learners: number;
    logged_in_users: number;
    active_sessions: number;
    total_attempts: number;
    total_completed: number;
    total_ai_questions: number;
  };
  courses: {
    slug: string;
    title: string;
    short_title: string;
    accent_color: string;
    learners: number;
    completed_count: number;
    attempts_count: number;
  }[];
  users: {
    id: number;
    username: string;
    display_name: string;
    email: string;
    xp: number;
    streak_days: number;
    created_at: string;
    completed_levels: number;
    total_attempts: number;
    ai_questions: number;
    active_sessions: number;
  }[];
  daily_trend?: {
    date: string;
    label: string;
    new_users: number;
    active_learners: number;
    solved_count: number;
  }[];
  hardest_levels?: {
    level_id: number;
    level_title: string;
    difficulty: string;
    chapter_title: string;
    course_short_title: string;
    wrong_users: number;
    total_wrongs: number;
  }[];
}
