import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Sparkles,
  ArrowRight,
  Video,
  Upload,
  BookOpen,
  Swords,
  RotateCcw,
  Sigma,
  BookMarked,
  AlertTriangle,
  Lightbulb,
  ArrowLeft,
  Save,
  Printer,
  FileEdit,
} from 'lucide-react';
import { apiRequest, getToken } from '../api';
import type { Chapter, CourseSummary } from '../types';
import { MathVideoPlayer } from './MathVideoPlayer';
import { MathText } from './MathText';

interface CourseChaptersViewProps {
  course: CourseSummary;
  chapters: Chapter[];
  initialChapterId?: number | null;
  onEnterLevel: (levelId: number) => void;
  onChaptersRefresh: () => void;
}

export const CourseChaptersView: React.FC<CourseChaptersViewProps> = ({
  course,
  chapters,
  initialChapterId,
  onEnterLevel,
  onChaptersRefresh,
}) => {
  const [volumeFilter, setVolumeFilter] = useState<'全部' | '上册' | '下册'>('全部');
  const [selectedId, setSelectedId] = useState<number>(initialChapterId || chapters[0]?.id || 0);
  const [subTab, setSubTab] = useState<'study' | 'notes'>('study');
  const [mobileShowDetail, setMobileShowDetail] = useState<boolean>(Boolean(initialChapterId));
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');
  const [personalNote, setPersonalNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteSavedMsg, setNoteSavedMsg] = useState('');
  const detailRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasVolumes = chapters.some((c) => c.volume === '上册') && chapters.some((c) => c.volume === '下册');
  const visibleChapters =
    volumeFilter === '全部' ? chapters : chapters.filter((c) => c.volume === volumeFilter);

  useEffect(() => {
    setVolumeFilter('全部');
    if (initialChapterId && chapters.some((c) => c.id === initialChapterId)) {
      setSelectedId(initialChapterId);
      setMobileShowDetail(true);
    } else if (chapters.length > 0) {
      setSelectedId(chapters[0].id);
      setMobileShowDetail(false);
    }
  }, [course.slug, initialChapterId, chapters]);

  const activeChapter =
    visibleChapters.find((c) => c.id === selectedId) ||
    chapters.find((c) => c.id === selectedId) ||
    visibleChapters[0] ||
    chapters[0];

  useEffect(() => {
    if (!activeChapter) return;
    setNoteSavedMsg('');
    apiRequest<{ content: string }>(`/api/chapters/${activeChapter.id}/note`)
      .then((res) => setPersonalNote(res.content || ''))
      .catch(() => setPersonalNote(''));
  }, [activeChapter?.id]);

  if (!activeChapter) {
    return <div className="text-slate-400 text-sm">正在加载本学科全书章节...</div>;
  }

  const handleSaveNote = async () => {
    setSavingNote(true);
    setNoteSavedMsg('');
    try {
      await apiRequest(`/api/chapters/${activeChapter.id}/note`, {
        method: 'PUT',
        body: JSON.stringify({ content: personalNote }),
      });
      setNoteSavedMsg('已同步至云端！');
      window.setTimeout(() => setNoteSavedMsg(''), 2500);
    } finally {
      setSavingNote(false);
    }
  };

  const handlePrintStudySheet = () => {
    const win = window.open('', '_blank', 'width=900,height=720');
    if (!win) return;
    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>');
    const secHtml = (activeChapter.knowledge_notes?.sections || [])
      .map(
        (sec) => `
        <div class="sec">
          <h3>${esc(sec.code)} ${esc(sec.title)}</h3>
          ${(sec.definitions || []).map((d) => `<p><strong>定义：</strong>${esc(d)}</p>`).join('')}
          ${(sec.theorems || []).map((t) => `<p><strong>定理：</strong>${esc(t)}</p>`).join('')}
          ${(sec.methods || []).map((m) => `<p><strong>套路：</strong>${esc(m)}</p>`).join('')}
          <p class="tip"><strong>考点提示：</strong>${esc(sec.exam_tip)}</p>
        </div>`
      )
      .join('');
    const fmHtml = (activeChapter.knowledge_notes?.formulas || activeChapter.formulas || [])
      .map((f) => `<li><code>${esc(f)}</code></li>`)
      .join('');
    const pitHtml = (activeChapter.knowledge_notes?.pitfalls || [])
      .map((p) => `<li>${esc(p)}</li>`)
      .join('');
    win.document.write(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/>
      <title>${esc(course.title)} - ${esc(activeChapter.title)} 复习讲义</title>
      <style>
        body{font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;max-width:820px;margin:28px auto;padding:0 20px;color:#0f172a;line-height:1.7}
        h1{font-size:22px;border-bottom:2px solid #0ea5e9;padding-bottom:8px}
        h2{font-size:16px;margin-top:22px;color:#0369a1}
        h3{font-size:14px;margin:14px 0 6px;color:#1e293b}
        .sec{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 16px;margin-bottom:12px}
        .tip{color:#b45309;background:#fffbeb;padding:6px 10px;border-radius:6px}
        .note{background:#ecfeff;border:1px solid #67e8f9;border-radius:8px;padding:12px 16px;white-space:pre-wrap}
        code{background:#f1f5f9;padding:2px 6px;border-radius:4px;font-family:Consolas,monospace}
        @media print{.noprint{display:none}}
      </style></head><body>
      <div class="noprint" style="text-align:right;margin-bottom:12px">
        <button onclick="window.print()" style="padding:8px 16px;background:#0ea5e9;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:bold">立即打印 / 另存为 PDF</button>
      </div>
      <h1>${esc(course.title)} · ${esc(activeChapter.title)}</h1>
      <p style="color:#475569">${esc(activeChapter.knowledge_notes?.overview || activeChapter.description)}</p>
      <h2>一、教材分节精讲</h2>${secHtml}
      <h2>二、必背公式速查</h2><ul>${fmHtml}</ul>
      ${pitHtml ? `<h2>三、高频失分避雷</h2><ul>${pitHtml}</ul>` : ''}
      ${personalNote.trim() ? `<h2>四、我的个人复习笔记</h2><div class="note">${esc(personalNote.trim())}</div>` : ''}
      </body></html>`);
    win.document.close();
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadMsg('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const token = getToken();
      const res = await fetch(`/api/chapters/${activeChapter.id}/upload-video`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.detail || '上传失败');
      }
      setUploadMsg('已导入本地下载的视频，正在播放！');
      onChaptersRefresh();
    } catch (err: any) {
      setUploadMsg(err.message || '上传失败');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRestoreBuiltin = async () => {
    await apiRequest(`/api/chapters/${activeChapter.id}/video`, {
      method: 'PUT',
      body: JSON.stringify({ video_url: '' }),
    });
    setUploadMsg('已切回内置板书微课');
    onChaptersRefresh();
  };

  const diffBadge = (diff: string) => {
    if (diff === '基础') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    if (diff === '中等') return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  };

  const accentBorder =
    course.accent_color === 'violet'
      ? 'from-violet-500/15 to-fuchsia-500/10 border-violet-500/60'
      : course.accent_color === 'emerald'
      ? 'from-emerald-500/15 to-teal-500/10 border-emerald-500/60'
      : 'from-cyan-500/15 to-sky-500/10 border-cyan-500/60';

  const doneLevels = chapters.reduce((s, c) => s + c.completed_count, 0);
  const totalLevels = chapters.reduce((s, c) => s + c.total_count, 0);
  const notes = activeChapter.knowledge_notes;

  return (
    <div className="space-y-5">
      {/* Course Section Header */}
      <div className="rounded-2xl bg-[#0d1322]/95 border border-slate-800/90 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
              {course.badge_text}
            </span>
            <span className="text-xs text-slate-400">{course.publisher}</span>
          </div>
          <h2 className="text-xl font-bold text-white">{course.title}</h2>
          <p className="text-xs text-slate-400">{course.edition}</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-xs text-slate-400">本学科通关进度</div>
            <div className="text-lg font-bold text-white font-mono">
              {doneLevels} / {totalLevels} 题
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        {/* Left: Full-Book Chapter Roadmap (On mobile, hidden when viewing a chapter detail so detail opens directly at the top!) */}
        <div className={`${mobileShowDetail ? 'hidden md:block' : 'block'} md:col-span-4 space-y-3`}>
          {hasVolumes && (
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
              {(['全部', '上册', '下册'] as const).map((vol) => (
                <button
                  key={vol}
                  type="button"
                  onClick={() => setVolumeFilter(vol)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                    volumeFilter === vol
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {vol}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2 md:max-h-[calc(100vh-220px)] md:overflow-y-auto md:pr-1">
            {visibleChapters.map((ch) => {
              const active = ch.id === activeChapter.id;
              const pct = ch.total_count ? Math.round((ch.completed_count / ch.total_count) * 100) : 0;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(ch.id);
                    setUploadMsg('');
                    setMobileShowDetail(true);
                    requestAnimationFrame(() => {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                      detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    });
                  }}
                  className={`w-full text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                    active
                      ? `bg-gradient-to-br ${accentBorder} shadow-lg`
                      : 'bg-[#0d1322]/80 border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 text-cyan-300 border border-slate-800">
                      {ch.volume} · CH.{String(ch.order_index).padStart(2, '0')}
                    </span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded border ${diffBadge(ch.difficulty)}`}>
                      {ch.difficulty}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-white mt-1">{ch.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">{ch.subtitle}</div>
                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {ch.completed_count}/{ch.total_count}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Sub-section Switcher + Content (On mobile, shown cleanly as a dedicated page with a Back button!) */}
        <div ref={detailRef} className={`${mobileShowDetail ? 'block' : 'hidden md:block'} md:col-span-8 space-y-5 scroll-mt-16`}>
          {/* Mobile Back to Chapter List Button */}
          <div className="flex md:hidden items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileShowDetail(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-cyan-300 font-medium flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> 返回本章目录
            </button>
            <span className="text-[11px] font-mono text-slate-400">
              {activeChapter.volume} · 第 {activeChapter.order_index} 章
            </span>
          </div>
          {/* Sub-section Switcher: Video & Practice vs Knowledge Notes Mini-Section */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-1.5 rounded-2xl bg-[#0d1322]/95 border border-slate-800/90">
            <div className="flex items-center gap-1.5 flex-1 min-w-[260px]">
              <button
                type="button"
                onClick={() => setSubTab('study')}
                className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                  subTab === 'study'
                    ? 'bg-gradient-to-r from-cyan-500 to-violet-600 text-white shadow-lg shadow-cyan-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                <Video className="w-4 h-4" />
                视频精讲与课后习题
              </button>
              <button
                type="button"
                onClick={() => setSubTab('notes')}
                className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                  subTab === 'notes'
                    ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                <BookMarked className="w-4 h-4" />
                本节知识点整理（小板块）
              </button>
            </div>
          </div>

          {subTab === 'notes' ? (
            /* ==================== Dedicated Chapter Knowledge Notes Mini-Section ==================== */
            <div className="space-y-5">
              <div className="rounded-2xl bg-gradient-to-br from-[#0c1a24] via-[#0d1322] to-[#13122a] border border-emerald-500/35 p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono px-2.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        {activeChapter.course_short_title} · {activeChapter.volume} · 第 {activeChapter.order_index} 章
                      </span>
                      <span className={`text-[11px] px-2 py-0.5 rounded border ${diffBadge(activeChapter.difficulty)}`}>
                        难度：{activeChapter.difficulty}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-white mt-1.5">
                      {activeChapter.title} · 教材级详细知识点讲义
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {notes?.overview || activeChapter.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubTab('study')}
                    className="px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-xs font-semibold text-cyan-300 flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Swords className="w-3.5 h-3.5" /> 去刷本章 {activeChapter.total_count} 道题
                  </button>
                </div>

                {/* Section-by-Section Textbook Breakdown */}
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4" />
                    一、按教材分节精讲（严密定义 · 核心定理 · 标准解题套路）
                  </div>
                  <div className="space-y-4">
                    {(notes?.sections || []).map((sec, idx) => (
                      <div
                        key={idx}
                        className="p-4 sm:p-5 rounded-xl bg-slate-950/85 border border-slate-800/90 space-y-3"
                      >
                        <div className="flex items-center gap-2 border-b border-slate-800/70 pb-2.5">
                          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-semibold">
                            {sec.code}
                          </span>
                          <h4 className="text-sm sm:text-base font-bold text-white">{sec.title}</h4>
                        </div>

                        {sec.definitions && sec.definitions.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-semibold text-cyan-300">▸ 核心定义与概念拆解</div>
                            <ul className="space-y-1.5 pl-2">
                              {sec.definitions.map((d, i) => (
                                <li key={i} className="text-xs text-slate-200 leading-relaxed flex items-start gap-2">
                                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0 mt-1.5" />
                                  <span>{d}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {sec.theorems && sec.theorems.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-semibold text-violet-300">▸ 必背定理与重要性质</div>
                            <ul className="space-y-1.5 pl-2">
                              {sec.theorems.map((t, i) => (
                                <li key={i} className="text-xs text-slate-200 leading-relaxed flex items-start gap-2">
                                  <span className="w-1.5 h-1.5 rounded-full bg-violet-400 shrink-0 mt-1.5" />
                                  <span>{t}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {sec.methods && sec.methods.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-semibold text-emerald-300">▸ 标准解题步骤与题型套路</div>
                            <ul className="space-y-1.5 pl-2">
                              {sec.methods.map((m, i) => (
                                <li key={i} className="text-xs text-slate-300 leading-relaxed flex items-start gap-2">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 mt-1.5" />
                                  <span>{m}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="pt-2.5 border-t border-slate-800/70 flex items-start gap-2 text-xs text-amber-200/95 bg-amber-500/8 rounded-lg p-2.5 border border-amber-500/20">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                          <span>
                            <strong className="text-amber-300">高频考点提炼：</strong>
                            {sec.exam_tip}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Worked Example */}
                {notes?.worked_example && (
                  <div className="space-y-2.5 pt-2">
                    <div className="text-xs font-semibold text-violet-300 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      二、典型例题精讲（母题示范）
                    </div>
                    <div className="p-4 sm:p-5 rounded-xl bg-violet-500/8 border border-violet-500/30 space-y-3">
                      <div className="text-sm font-bold text-white">{notes.worked_example.title}</div>
                      <div className="p-3 rounded-lg bg-slate-950/90 border border-slate-800 text-xs text-slate-100 leading-relaxed">
                        <strong className="text-cyan-300">【例题】</strong>
                        {notes.worked_example.problem}
                      </div>
                      <div className="text-xs text-amber-200/95 leading-relaxed">
                        <strong className="text-amber-300">【破题思路】</strong>
                        {notes.worked_example.analysis}
                      </div>
                      <div className="space-y-1.5 pt-1">
                        <div className="text-[11px] font-semibold text-emerald-300">【详细解答步骤】</div>
                        {notes.worked_example.steps.map((st, idx) => (
                          <div key={idx} className="text-xs text-slate-200 leading-relaxed pl-2 border-l-2 border-emerald-500/40">
                            {st}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Core Formulas Table */}
                {activeChapter.formulas && activeChapter.formulas.length > 0 && (
                  <div className="space-y-2.5 pt-2">
                    <div className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
                      <Sigma className="w-4 h-4" />
                      三、本章必背核心公式汇总
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {(notes?.formulas || activeChapter.formulas).map((f, i) => (
                        <div
                          key={i}
                          className="px-4 py-3 rounded-xl bg-slate-950 border border-cyan-500/25 text-xs sm:text-sm text-cyan-100 overflow-x-auto"
                        >
                          <MathText text={f} block />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Pitfalls / Common Student Mistakes */}
                {notes?.pitfalls && notes.pitfalls.length > 0 && (
                  <div className="space-y-2.5 pt-2">
                    <div className="text-xs font-semibold text-rose-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      四、学生最易踩坑避雷清单
                    </div>
                    <div className="space-y-2">
                      {notes.pitfalls.map((p, i) => (
                        <div
                          key={i}
                          className="px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-100 flex items-start gap-2"
                        >
                          <span className="font-mono text-rose-400 font-bold">#{i + 1}</span>
                          <span>{p}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Personal Cloud Notes & Printable PDF Study Sheet */}
                <div className="p-4 rounded-xl bg-slate-950/90 border border-cyan-500/30 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                      <FileEdit className="w-4 h-4" />
                      我的专属本章笔记（自动云端同步）
                    </div>
                    <div className="flex items-center gap-2">
                      {noteSavedMsg && (
                        <span className="text-[11px] text-emerald-300 font-medium">{noteSavedMsg}</span>
                      )}
                      <button
                        type="button"
                        onClick={handleSaveNote}
                        disabled={savingNote}
                        className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {savingNote ? '保存中...' : '保存笔记'}
                      </button>
                      <button
                        type="button"
                        onClick={handlePrintStudySheet}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-amber-400" />
                        导出 / 打印 PDF 讲义
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={4}
                    value={personalNote}
                    onChange={(e) => setPersonalNote(e.target.value)}
                    placeholder="在这里记下你的老师课堂补充、易错提醒、独门推导思路，考前可一键连同教材精讲导出为 PDF 讲义..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090f1d] border border-slate-800 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 resize-y"
                  />
                </div>
              </div>
            </div>
          ) : (
            /* ==================== Video & Exercises Tab ==================== */
            <>
              <div className="rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Video className="w-5 h-5 text-cyan-400 shrink-0" />
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-semibold text-white truncate">
                        {activeChapter.title}
                      </h3>
                      <div className="text-xs text-slate-400 truncate mt-0.5">
                        {activeChapter.subtitle}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="video/mp4,video/webm,video/ogg,video/quicktime"
                      onChange={handleUploadFile}
                      className="hidden"
                    />
                    {Boolean(activeChapter.video_url) && (
                      <button
                        type="button"
                        onClick={handleRestoreBuiltin}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> 切回板书课
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-cyan-300 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {uploading ? '上传中...' : '导入自制/已授权 MP4'}
                    </button>
                  </div>
                </div>

                {uploadMsg && (
                  <div className="px-5 py-2 bg-cyan-500/10 border-b border-cyan-500/20 text-xs text-cyan-300">
                    {uploadMsg}
                  </div>
                )}

                <MathVideoPlayer chapter={activeChapter} />

                {/* Key Points Quick Strip + Jump to Full Notes */}
                <div className="p-5 bg-slate-950/50 border-t border-slate-800/80 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
                      本章核心知识点速览
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubTab('notes')}
                      className="text-xs text-emerald-300 hover:text-emerald-200 font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <BookMarked className="w-3.5 h-3.5" /> 展开本节完整知识点手册 →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {activeChapter.key_points.map((pt, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 text-xs text-slate-300 flex items-start gap-2"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-violet-400 shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Chapter Levels */}
              <div className="rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Swords className="w-5 h-5 text-violet-400" />
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      本章课后通关题库（共 {activeChapter.total_count} 题）
                    </h3>
                    <p className="text-xs text-slate-400">
                      支持拍照/上传图片自动识题，答错自动生成学生心理诊断与大白话解析
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeChapter.levels.map((lv) => {
                    const done = lv.status === 'completed';
                    return (
                      <div
                        key={lv.id}
                        className={`p-4 rounded-xl border flex flex-col justify-between gap-4 transition ${
                          done
                            ? 'bg-emerald-500/5 border-emerald-500/35'
                            : 'bg-slate-950/70 border-slate-800 hover:border-cyan-500/40'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <span className={`text-[11px] px-2 py-0.5 rounded border ${diffBadge(lv.difficulty)}`}>
                                {lv.difficulty}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-slate-400">
                                {lv.question_type === 'choice' ? '概念选择' : '计算求解'}
                              </span>
                            </div>
                            {done ? (
                              <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" /> 已通关
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-[11px] text-slate-500">
                                <Circle className="w-3 h-3" /> 待挑战
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-semibold text-white">{lv.title}</div>
                          <div className="text-xs text-violet-300 font-mono">+{lv.xp_reward} XP</div>
                        </div>

                        <button
                          onClick={() => onEnterLevel(lv.id)}
                          className={`w-full py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                            done
                              ? 'bg-slate-800 hover:bg-slate-700 text-emerald-300'
                              : 'bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white'
                          }`}
                        >
                          {done ? '再次演练' : '开始解题'}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
