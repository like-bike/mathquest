import React, { useCallback, useEffect, useState } from 'react';
import {
  BookmarkX,
  RotateCcw,
  CheckCircle2,
  HeartHandshake,
  BookOpenCheck,
  Sparkles,
  Clock,
  CheckCheck,
} from 'lucide-react';
import { apiRequest } from '../api';
import type { CourseSlug, CourseSummary } from '../types';
import { MathText } from './MathText';

interface WrongBookItem {
  level_id: number;
  level_title: string;
  question_type: string;
  difficulty: string;
  prompt: string;
  expected_answer: string;
  solution: string;
  chapter_id: number;
  chapter_title: string;
  volume: string;
  course_slug: CourseSlug;
  course_title: string;
  course_short_title: string;
  last_wrong_answer: string;
  wrong_count: number;
  psychology: string;
  plain_explanation: string;
  progress_status: string;
  updated_at: string;
  review_stage?: number;
  next_review_date?: string;
  is_due_today?: boolean;
  due_label?: string;
}

interface WrongBookViewProps {
  courses?: CourseSummary[];
  onEnterLevel: (levelId: number) => void;
}

export const WrongBookView: React.FC<WrongBookViewProps> = ({ courses = [], onEnterLevel }) => {
  const [items, setItems] = useState<WrongBookItem[]>([]);
  const [dueCount, setDueCount] = useState(0);
  const [onlyDue, setOnlyDue] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | CourseSlug>('all');

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ items: WrongBookItem[]; due_count?: number }>('/api/wrong-book');
      setItems(res.items);
      setDueCount(res.due_count ?? res.items.filter((i) => i.is_due_today).length);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const handleMarkReviewed = async (levelId: number) => {
    const res = await apiRequest<{ item: WrongBookItem }>(`/api/wrong-book/${levelId}/review`, {
      method: 'POST',
    });
    setItems((prev) => {
      const next = prev.map((it) => (it.level_id === levelId ? { ...it, ...res.item } : it));
      setDueCount(next.filter((i) => i.is_due_today).length);
      return next;
    });
  };

  const handleRemove = async (levelId: number) => {
    await apiRequest(`/api/wrong-book/${levelId}`, { method: 'DELETE' });
    setItems((prev) => {
      const next = prev.filter((it) => it.level_id !== levelId);
      setDueCount(next.filter((i) => i.is_due_today).length);
      return next;
    });
  };

  const visible = items.filter((i) => {
    if (onlyDue && !i.is_due_today) return false;
    if (filter !== 'all' && i.course_slug !== filter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-[#1a1026] via-[#101830] to-[#0c1b22] border border-rose-500/30 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-mono text-rose-400">WRONG QUESTION NOTEBOOK · 考前提分利器</div>
          <h2 className="text-2xl font-bold text-white">我的专属错题本（共 {items.length} 题）</h2>
          <p className="text-xs text-slate-300">
            你在章节练习或模拟自测中答错的每一道题都会自动收录于此，保留当时的错因心理诊断与大白话解析，支持随时重刷与销项。
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 items-center">
          <button
            type="button"
            onClick={() => setOnlyDue((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer border ${
              onlyDue
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/35 hover:bg-amber-500/25'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            艾宾浩斯今日待复习 ({dueCount})
          </button>
          {[
            { id: 'all', label: `全部 (${items.length})` },
            ...(courses.length > 0
              ? courses.map((c) => ({ id: c.slug, label: c.short_title }))
              : [
                  { id: 'math-analysis', label: '数学分析' },
                  { id: 'analytic-geometry', label: '解析几何' },
                  { id: 'advanced-math', label: '高等数学' },
                  { id: 'higher-algebra', label: '高等代数' },
                ]),
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id as 'all' | CourseSlug)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                filter === t.id
                  ? 'bg-rose-500 text-white'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">正在加载错题本...</div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl bg-[#0d1322]/90 border border-slate-800 p-10 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="text-base font-semibold text-white">当前分类下没有错题记录！</div>
          <p className="text-xs text-slate-400">
            继续保持！去刷章节题库或做一套「期末模拟自测」，遇到错题会自动沉淀到这里。
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((item) => (
            <div
              key={item.level_id}
              className="rounded-2xl bg-[#0d1322]/95 border border-slate-800/90 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                      {item.course_short_title} · {item.chapter_title}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-mono">
                      错题次数：{item.wrong_count}
                    </span>
                    {item.due_label && (
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded border flex items-center gap-1 ${
                          item.is_due_today
                            ? 'bg-amber-500/20 text-amber-200 border-amber-400/50 font-semibold'
                            : 'bg-slate-900 text-slate-400 border-slate-700'
                        }`}
                      >
                        <Clock className="w-3 h-3" /> {item.due_label}
                      </span>
                    )}
                    {item.progress_status === 'completed' && (
                      <span className="text-[11px] text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 后来已通关
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-white">{item.level_title}</h3>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEnterLevel(item.level_id)}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> 重新挑战
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkReviewed(item.level_id)}
                    className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs text-amber-200 font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" /> 完成本轮复习
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(item.level_id)}
                    className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-emerald-500/15 border border-slate-700 hover:border-emerald-500/40 text-xs text-slate-300 hover:text-emerald-300 flex items-center gap-1 cursor-pointer"
                  >
                    <BookmarkX className="w-3.5 h-3.5" /> 已掌握移出
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs sm:text-sm text-slate-100 leading-relaxed">
                <MathText text={item.prompt} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-rose-500/8 border border-rose-500/25 space-y-1">
                  <div className="font-semibold text-rose-300 flex items-center gap-1.5">
                    <HeartHandshake className="w-3.5 h-3.5" /> 上次误答（{item.last_wrong_answer || '空'}）心理复盘
                  </div>
                  <p className="text-slate-200 leading-relaxed">{item.psychology || '注意核对定理条件与符号。'}</p>
                </div>
                <div className="p-3 rounded-xl bg-cyan-500/8 border border-cyan-500/25 space-y-1">
                  <div className="font-semibold text-cyan-300 flex items-center gap-1.5">
                    <BookOpenCheck className="w-3.5 h-3.5" /> 大白话解析（标准答案：{item.expected_answer}）
                  </div>
                  <p className="text-slate-200 leading-relaxed">
                    <MathText text={item.solution} />
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
