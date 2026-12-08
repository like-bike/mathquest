import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, BookOpen, Swords, ArrowRight, Sparkles } from 'lucide-react';
import type { Chapter, CourseSlug } from '../types';

interface GlobalSearchModalProps {
  open: boolean;
  chapters: Chapter[];
  onClose: () => void;
  onSelectChapter: (slug: CourseSlug, chapterId: number) => void;
  onSelectLevel: (levelId: number) => void;
}

interface SearchHit {
  type: 'chapter' | 'level';
  id: number;
  course_slug: CourseSlug;
  course_short_title: string;
  title: string;
  subtitle: string;
  badge: string;
  chapterId: number;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  chapters,
  onClose,
  onSelectChapter,
  onSelectLevel,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const results = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    const hits: SearchHit[] = [];
    if (!q) {
      // Quick popular suggestions
      for (const ch of chapters.slice(0, 8)) {
        hits.push({
          type: 'chapter',
          id: ch.id,
          course_slug: ch.course_slug,
          course_short_title: ch.course_short_title,
          title: ch.title,
          subtitle: ch.subtitle,
          badge: `${ch.course_short_title} · 章节与笔记`,
          chapterId: ch.id,
        });
      }
      return hits;
    }

    for (const ch of chapters) {
      const chHaystack = [
        ch.title,
        ch.subtitle,
        ch.description,
        ch.course_title,
        ch.course_short_title,
        ...ch.key_points,
        ...ch.formulas,
      ]
        .join(' ')
        .toLowerCase();

      if (chHaystack.includes(q)) {
        hits.push({
          type: 'chapter',
          id: ch.id,
          course_slug: ch.course_slug,
          course_short_title: ch.course_short_title,
          title: ch.title,
          subtitle: ch.key_points.find((k) => k.toLowerCase().includes(q)) || ch.formulas.find((f) => f.toLowerCase().includes(q)) || ch.subtitle,
          badge: `${ch.course_short_title} · 章节/公式`,
          chapterId: ch.id,
        });
      }

      for (const lv of ch.levels) {
        if (lv.title.toLowerCase().includes(q)) {
          hits.push({
            type: 'level',
            id: lv.id,
            course_slug: ch.course_slug,
            course_short_title: ch.course_short_title,
            title: lv.title,
            subtitle: `${ch.course_short_title} · ${ch.title}（${lv.difficulty} · +${lv.xp_reward} XP）`,
            badge: '通关题',
            chapterId: ch.id,
          });
        }
      }
      if (hits.length >= 30) break;
    }
    return hits.slice(0, 30);
  }, [query, chapters]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-16 sm:pt-24 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#0b1222] border border-cyan-500/35 shadow-2xl shadow-cyan-950/50 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-800">
          <Search className="w-5 h-5 text-cyan-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索全站 7 科章节、定理、公式或题库（如：若尔当、拉格朗日、正定、贝叶斯、留数）..."
            className="flex-1 bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-800/70">
          {results.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 space-y-1">
              <div>没有找到与「{query}」直接匹配的章节或题目</div>
              <div className="text-slate-500">试试搜索核心关键词：极限、泰勒、行列式、二次型、正态、留数、李雅普诺夫</div>
            </div>
          ) : (
            results.map((hit) => (
              <button
                key={`${hit.type}-${hit.id}`}
                type="button"
                onClick={() => {
                  if (hit.type === 'chapter') {
                    onSelectChapter(hit.course_slug, hit.chapterId);
                  } else {
                    onSelectLevel(hit.id);
                  }
                  onClose();
                }}
                className="w-full text-left px-4 py-3 hover:bg-slate-900/90 flex items-center justify-between gap-3 transition group cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      hit.type === 'chapter'
                        ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {hit.type === 'chapter' ? <BookOpen className="w-4 h-4" /> : <Swords className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-white group-hover:text-cyan-300 transition truncate">
                        {hit.title}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                        {hit.badge}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">{hit.subtitle}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-cyan-400 shrink-0" />
              </button>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-slate-950/90 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            覆盖全站 {chapters.length} 章精讲笔记、核验视频与题库
          </span>
          <span className="font-mono">Ctrl + K 随时呼出 · ESC 关闭</span>
        </div>
      </div>
    </div>
  );
};
