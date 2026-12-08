import React, { useEffect, useState } from 'react';
import {
  Timer,
  Play,
  Send,
  CheckCircle2,
  XCircle,
  Trophy,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import { apiRequest } from '../api';
import type { CourseSummary } from '../types';
import { MathText } from './MathText';

interface ExamQuestion {
  id: number;
  title: string;
  question_type: 'choice' | 'numeric' | 'expression';
  difficulty: string;
  prompt: string;
  options: string[];
  chapter_title: string;
  course_slug: string;
  course_title: string;
  course_short_title: string;
}

interface ExamGradeReport {
  score: number;
  correct_count: number;
  total_count: number;
  xp_gained: number;
  weak_chapters: { chapter: string; wrong_count: number }[];
  results: {
    level_id: number;
    title: string;
    chapter_title: string;
    course_title: string;
    user_answer: string;
    expected_answer: string;
    passed: boolean;
    solution: string;
  }[];
}

interface MockExamViewProps {
  courses?: CourseSummary[];
  onProgressChanged: () => void;
}

export const MockExamView: React.FC<MockExamViewProps> = ({ courses = [], onProgressChanged }) => {
  const totalBankCount = courses.reduce((sum, c) => sum + c.total_levels, 0) || 255;
  const [courseSlug, setCourseSlug] = useState<string>('all');
  const [count, setCount] = useState<number>(10);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [report, setReport] = useState<ExamGradeReport | null>(null);

  useEffect(() => {
    if (questions.length === 0 || report || secondsLeft <= 0) return;
    const t = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [questions.length, report, secondsLeft]);

  const startExam = async () => {
    setLoading(true);
    setReport(null);
    setAnswers({});
    try {
      const res = await apiRequest<{
        questions: ExamQuestion[];
        duration_minutes: number;
      }>('/api/mock-exam/generate', {
        method: 'POST',
        body: JSON.stringify({ course_slug: courseSlug, count }),
      });
      setQuestions(res.questions);
      setSecondsLeft(res.duration_minutes * 60);
    } finally {
      setLoading(false);
    }
  };

  const submitExam = async () => {
    setSubmitting(true);
    try {
      const payload: Record<string, string> = {};
      for (const q of questions) {
        payload[String(q.id)] = answers[q.id] || '';
      }
      const res = await apiRequest<ExamGradeReport>('/api/mock-exam/grade', {
        method: 'POST',
        body: JSON.stringify({ answers: payload }),
      });
      setReport(res);
      onProgressChanged();
    } finally {
      setSubmitting(false);
    }
  };

  const fmtTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Setup Screen
  if (questions.length === 0) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="rounded-2xl bg-gradient-to-br from-[#0e172c] via-[#131433] to-[#0a1d24] border border-violet-500/35 p-6 sm:p-8 space-y-5">
          <div className="text-xs font-mono text-violet-300">TIMED MOCK EXAM · 随机抽题模拟考</div>
          <h2 className="text-2xl font-bold text-white">期末模拟自测（自动阅卷 + 薄弱章诊断）</h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            从 {totalBankCount} 道全书题库中按学科随机组卷限时作答，交卷立即生成百分制成绩单、薄弱章节清单与 XP 奖励，错题自动收入「我的错题本」。
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs text-slate-400 mb-2">选择考试科目</label>
              <select
                value={courseSlug}
                onChange={(e) => setCourseSlug(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              >
                <option value="all">
                  全 {courses.length || 4} 科综合模拟（
                  {courses.length > 0 ? courses.map((c) => c.short_title).join(' + ') : '数分 + 解几 + 高数 + 高代'}）
                </option>
                {courses.length > 0 ? (
                  courses.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.title}（{c.total_chapters}章）
                    </option>
                  ))
                ) : (
                  <>
                    <option value="math-analysis">数学分析（第六版 · 23章）</option>
                    <option value="analytic-geometry">解析几何（高教社第五版 · 6章）</option>
                    <option value="advanced-math">高等数学（同济第八版 · 12章）</option>
                    <option value="higher-algebra">高等代数（北京大学第六版 · 10章）</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-2">题量选择</label>
              <select
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              >
                <option value={5}>快速热身（5 题 · 10 分钟）</option>
                <option value={10}>标准模拟卷（10 题 · 20 分钟）</option>
                <option value={15}>强化期末卷（15 题 · 30 分钟）</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={startExam}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-500 to-cyan-500 hover:from-violet-400 hover:to-cyan-400 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-violet-500/20 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            {loading ? '正在随机组卷...' : '立即开始限时模拟考'}
          </button>
        </div>
      </div>
    );
  }

  // Grade Report Screen
  if (report) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl bg-gradient-to-r from-[#0e172a] via-[#131433] to-[#0c2023] border border-emerald-500/35 p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-mono text-emerald-300 flex items-center gap-1.5">
              <Trophy className="w-4 h-4" /> MOCK EXAM REPORT
            </div>
            <h2 className="text-3xl font-bold text-white">
              本次得分：<span className="text-emerald-300">{report.score} 分</span>
            </h2>
            <p className="text-xs text-slate-300">
              答对 {report.correct_count} / {report.total_count} 题，获得 +{report.xp_gained} XP（答错题目已自动同步至「我的错题本」）
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setQuestions([]);
              setReport(null);
            }}
            className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> 再抽一套新试卷
          </button>
        </div>

        {report.weak_chapters.length > 0 && (
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-5 space-y-2.5">
            <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" /> 薄弱章节诊断（建议优先回看这些章节的知识点讲义）
            </div>
            <div className="flex flex-wrap gap-2">
              {report.weak_chapters.map((w) => (
                <span
                  key={w.chapter}
                  className="px-3 py-1 rounded-lg bg-slate-950 border border-amber-500/30 text-xs text-amber-200"
                >
                  {w.chapter}（错 {w.wrong_count} 题）
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-3">
          {report.results.map((r, i) => (
            <div
              key={r.level_id}
              className={`p-4 rounded-2xl border space-y-2 ${
                r.passed ? 'bg-emerald-500/5 border-emerald-500/30' : 'bg-rose-500/8 border-rose-500/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  {r.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400" />
                  )}
                  <span>
                    第 {i + 1} 题 · {r.title}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">{r.chapter_title}</span>
              </div>
              <div className="text-xs text-slate-300 flex flex-wrap gap-4 font-mono">
                <span>你的答案：{r.user_answer || '（未作答）'}</span>
                <span className="text-emerald-300">标准答案：{r.expected_answer}</span>
              </div>
              <div className="text-xs text-slate-300 leading-relaxed pt-1 border-t border-slate-800/60">
                <strong className="text-cyan-300">解析：</strong>
                <MathText text={r.solution} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Active Exam Screen
  return (
    <div className="space-y-5">
      <div className="sticky top-14 md:top-0 z-30 rounded-2xl bg-[#0d1322]/95 border border-cyan-500/35 px-5 py-3 flex flex-wrap items-center justify-between gap-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold text-white">模拟自测进行中</span>
          <span className="text-xs text-slate-400 font-mono">
            已填 {Object.values(answers).filter((v) => v.trim()).length} / {questions.length} 题
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 rounded-lg bg-slate-950 border border-slate-700 font-mono text-xs text-amber-300 flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5" /> {fmtTime(secondsLeft)}
          </span>
          <button
            type="button"
            disabled={submitting}
            onClick={submitExam}
            className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" /> {submitting ? '阅卷中...' : '交卷评分'}
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {questions.map((q, idx) => (
          <div key={q.id} className="rounded-2xl bg-[#0d1322]/90 border border-slate-800 p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-cyan-300">
                第 {idx + 1} 题 · {q.course_short_title} · {q.chapter_title}
              </span>
              <span className="text-[11px] text-slate-400">{q.difficulty}</span>
            </div>
            <div className="text-sm text-white leading-relaxed">
              <MathText text={q.prompt} />
            </div>
            {q.question_type === 'choice' && q.options.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt) => {
                  const key = opt.trim().slice(0, 1);
                  const selected = (answers[q.id] || '').toUpperCase().startsWith(key);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: key }))}
                      className={`text-left p-3 rounded-xl border text-xs transition cursor-pointer ${
                        selected
                          ? 'bg-cyan-500/15 border-cyan-400 text-white font-semibold'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <MathText text={opt} />
                    </button>
                  );
                })}
              </div>
            ) : (
              <input
                type="text"
                value={answers[q.id] || ''}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                placeholder="输入答案（如 5/2、pi/2、e^2、sqrt(2)）"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
