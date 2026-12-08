import React, { useState } from 'react';
import {
  Flame,
  Trophy,
  Cpu,
  Play,
  ArrowRight,
  Layers,
  Gift,
  Plus,
  BookOpen,
  Video,
} from 'lucide-react';
import type { CourseSlug, DashboardData, UserModel } from '../types';
import { AiTutorPanel } from './AiTutorPanel';
import { ActivityHeatmap } from './ActivityHeatmap';

interface DashboardViewProps {
  data: DashboardData;
  selectedModelId: number | null;
  onSelectModel: (id: number) => void;
  onModelUpdated: (model: UserModel) => void;
  onEnterLevel: (levelId: number) => void;
  onGoCourse: (slug: CourseSlug, chapterId?: number) => void;
  onOpenModels: () => void;
  onOpenVideos: () => void;
}

const ACCENT_STYLES = {
  cyan: {
    border: 'border-cyan-500/35 hover:border-cyan-400/60',
    bg: 'from-cyan-500/12 to-sky-500/5',
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    bar: 'from-cyan-400 to-sky-500',
    text: 'text-cyan-300',
  },
  violet: {
    border: 'border-violet-500/35 hover:border-violet-400/60',
    bg: 'from-violet-500/12 to-fuchsia-500/5',
    badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    bar: 'from-violet-400 to-fuchsia-500',
    text: 'text-violet-300',
  },
  emerald: {
    border: 'border-emerald-500/35 hover:border-emerald-400/60',
    bg: 'from-emerald-500/12 to-teal-500/5',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    bar: 'from-emerald-400 to-teal-500',
    text: 'text-emerald-300',
  },
  amber: {
    border: 'border-amber-500/35 hover:border-amber-400/60',
    bg: 'from-amber-500/12 to-orange-500/5',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    bar: 'from-amber-400 to-orange-500',
    text: 'text-amber-300',
  },
  rose: {
    border: 'border-rose-500/35 hover:border-rose-400/60',
    bg: 'from-rose-500/12 to-pink-500/5',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    bar: 'from-rose-400 to-pink-500',
    text: 'text-rose-300',
  },
  indigo: {
    border: 'border-indigo-500/35 hover:border-indigo-400/60',
    bg: 'from-indigo-500/12 to-blue-500/5',
    badge: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    bar: 'from-indigo-400 to-blue-500',
    text: 'text-indigo-300',
  },
  teal: {
    border: 'border-teal-500/35 hover:border-teal-400/60',
    bg: 'from-teal-500/12 to-cyan-500/5',
    badge: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
    bar: 'from-teal-400 to-cyan-500',
    text: 'text-teal-300',
  },
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  selectedModelId,
  onSelectModel,
  onModelUpdated,
  onEnterLevel,
  onGoCourse,
  onOpenModels,
  onOpenVideos,
}) => {
  const { user, stats, next_level, courses, chapter_progress, models } = data;
  const [filterCourse, setFilterCourse] = useState<'all' | CourseSlug>('all');
  const activeModel = models.find((m) => m.id === selectedModelId) || data.active_model;

  const filteredChapters =
    filterCourse === 'all'
      ? chapter_progress
      : chapter_progress.filter((ch) => ch.course_slug === filterCourse);

  return (
    <div className="space-y-6">
      {/* Welcome Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0d1528] via-[#101935] to-[#151230] border border-cyan-500/20 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-xl shadow-cyan-950/20">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-cyan-400 tracking-wide uppercase">
            多学科总控制区 · MULTI-COURSE CONTROL CENTER
          </div>
          <h2 className="text-2xl font-bold text-white">
            你好，{user.display_name}！今天想攻克哪一门数学课程？
          </h2>
          <p className="text-sm text-slate-400">
            全平台涵盖 <span className="text-white font-semibold">{stats.total_courses} 门核心教材</span>、
            <span className="text-cyan-300 font-semibold">{stats.total_chapters} 章全书</span>，已完成{' '}
            <span className="text-emerald-300 font-semibold">{stats.completed_levels}</span> / {stats.total_levels} 道通关题，累计{' '}
            <span className="text-violet-300 font-semibold">{stats.xp} XP</span>。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={onOpenVideos}
            className="px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 font-medium text-sm flex items-center gap-2 transition cursor-pointer"
          >
            <Video className="w-4 h-4" />
            精品视频直达导航
          </button>
          {next_level ? (
            <button
              onClick={() => onEnterLevel(next_level.id)}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white font-semibold text-sm flex items-center gap-2 shadow-lg shadow-cyan-500/25 transition cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              继续闯关：{next_level.title}
            </button>
          ) : (
            <button
              onClick={() => onGoCourse('math-analysis')}
              className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center gap-2 transition cursor-pointer"
            >
              <Trophy className="w-4 h-4" />
              全书已通关！自由复习
            </button>
          )}
        </div>
      </div>

      {/* 4 Dedicated Course Section Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {courses.map((course) => {
          const style = ACCENT_STYLES[course.accent_color] || ACCENT_STYLES.cyan;
          return (
            <div
              key={course.id}
              className={`rounded-2xl bg-gradient-to-br ${style.bg} bg-[#0d1322]/90 border ${style.border} p-5 flex flex-col justify-between gap-4 transition`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[11px] font-mono px-2 py-0.5 rounded border ${style.badge}`}>
                    {course.badge_text}
                  </span>
                  <span className="text-xs font-mono text-slate-300">
                    {course.completed_levels}/{course.total_levels} 关 ({course.percent}%)
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">{course.title}</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">{course.edition}</p>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                  {course.description}
                </p>
                <div className="w-full h-1.5 rounded-full bg-slate-800/90 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${style.bar} transition-all`}
                    style={{ width: `${Math.max(2, course.percent)}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => onGoCourse(course.slug)}
                  className="flex-1 py-2 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  进入{course.short_title}板块
                </button>
                {course.next_level && (
                  <button
                    onClick={() => onEnterLevel(course.next_level!.id)}
                    title={`继续：${course.next_level.title}`}
                    className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white flex items-center gap-1 transition cursor-pointer shrink-0"
                  >
                    <Play className="w-3 h-3 fill-current" /> 闯关
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">全 {stats.total_courses} 科总进度</span>
            <Layers className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="flex items-end justify-between">
            <div className="text-2xl font-bold text-white">{stats.completion_percent}%</div>
            <div className="text-xs text-slate-400">
              {stats.completed_levels}/{stats.total_levels} 题
            </div>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-400 to-emerald-400"
              style={{ width: `${stats.completion_percent}%` }}
            />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">经验值 & 学习打卡</span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <div className="flex items-end justify-between">
            <div className="text-2xl font-bold text-white">{stats.xp} XP</div>
            <div className="text-xs text-amber-300">连续 {stats.streak_days} 天</div>
          </div>
          <div className="text-xs text-slate-500">每通关 5 关自动再奖 +5 次免费 AI 提问</div>
        </div>

        <div className="p-5 rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">当前辅导模型</span>
            <Cpu className="w-4 h-4 text-violet-400" />
          </div>
          <div className="text-sm font-bold text-white truncate">
            {activeModel ? activeModel.name : '未配置'}
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 truncate max-w-[140px]">
              {activeModel?.model_id || '-'}
            </span>
            <button
              onClick={onOpenModels}
              className="text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer"
            >
              切换/添加
            </button>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#0d1322]/90 border border-emerald-500/25 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-emerald-300">新账号免费提问剩余</span>
            <Gift className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-end justify-between">
            <div className="text-2xl font-bold text-white">
              {stats.free_questions_remaining}{' '}
              <span className="text-sm font-normal text-slate-400">/ {stats.free_questions_limit}</span>
            </div>
            <div className="text-xs text-emerald-300">次免费额度</div>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
              style={{
                width: `${Math.max(
                  4,
                  Math.round((stats.free_questions_remaining / Math.max(1, stats.free_questions_limit)) * 100)
                )}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* 90-Day Study Activity Heatmap */}
      <ActivityHeatmap />

      {/* Main Split: Left (All-Subject Chapter Matrix + Model Quota) | Right (AI Math Tutor) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 space-y-6">
          {/* Multi-Subject Chapter Progress Explorer */}
          <div className="rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">全书章节进度总览（{stats.total_courses} 科互通）</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  按学科筛选全书 {chapter_progress.length} 章，点击任意章节直达对应板块视频与闯关
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: `全部 (${chapter_progress.length})` },
                  ...courses.map((c) => ({
                    id: c.slug,
                    label: `${c.short_title} (${c.total_chapters})`,
                  })),
                ].map((tabItem) => (
                  <button
                    key={tabItem.id}
                    type="button"
                    onClick={() => setFilterCourse(tabItem.id as 'all' | CourseSlug)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                      filterCourse === tabItem.id
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                    }`}
                  >
                    {tabItem.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {filteredChapters.map((ch) => {
                const st = ACCENT_STYLES[ch.accent_color] || ACCENT_STYLES.cyan;
                return (
                  <button
                    key={ch.id}
                    onClick={() => onGoCourse(ch.course_slug, ch.id)}
                    className="w-full text-left p-3.5 rounded-xl bg-slate-950/70 hover:bg-slate-900 border border-slate-800/80 hover:border-cyan-500/40 transition group cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`text-[10px] px-2 py-0.5 rounded border shrink-0 ${st.badge}`}>
                          {ch.course_short_title} · {ch.volume}
                        </span>
                        <span className="text-sm font-medium text-slate-100 group-hover:text-cyan-300 transition truncate">
                          {ch.title}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 shrink-0 font-mono flex items-center gap-1">
                        {ch.completed}/{ch.total} ({ch.percent}%)
                        <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition" />
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${st.bar} transition-all`}
                        style={{ width: `${ch.percent}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Model Quota Overview Panel */}
          <div className="rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-white">AI 导师模型与免费额度监控</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  累计提问 {stats.total_requests} 次 · 支持内置免费额度 / API Key / 网页账号
                </p>
              </div>
              <button
                onClick={onOpenModels}
                className="px-3 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-xs font-medium flex items-center gap-1 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> 添加模型
              </button>
            </div>

            <div className="space-y-2.5">
              {models.map((m) => {
                const isSelected = activeModel?.id === m.id;
                return (
                  <div
                    key={m.id}
                    onClick={() => onSelectModel(m.id)}
                    className={`p-3.5 rounded-xl border transition cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-500/10 border-cyan-500/50'
                        : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isSelected ? 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]' : 'bg-slate-600'
                          }`}
                        />
                        <span className="text-sm font-medium text-white truncate">{m.name}</span>
                      </div>
                      <span className="text-xs text-slate-300 shrink-0 font-mono">
                        {m.quota_unit === 'messages'
                          ? `剩 ${m.remaining_messages} / ${m.quota_limit_messages} 次`
                          : `剩 ${m.remaining_tokens.toLocaleString()} Tokens`}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          m.usage_percent > 85
                            ? 'bg-rose-500'
                            : 'bg-gradient-to-r from-emerald-400 to-cyan-400'
                        }`}
                        style={{ width: `${Math.max(4, 100 - m.usage_percent)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Embedded AI Math Tutor Terminal */}
        <div className="xl:col-span-5 min-h-[580px]">
          <AiTutorPanel
            models={models}
            selectedModelId={selectedModelId}
            onSelectModel={onSelectModel}
            onModelUpdated={onModelUpdated}
            onOpenModelManager={onOpenModels}
            courseSlug={filterCourse === 'all' ? undefined : filterCourse}
          />
        </div>
      </div>
    </div>
  );
};
