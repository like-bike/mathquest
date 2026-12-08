import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Lightbulb,
  Eye,
  Send,
  Sparkles,
  Gift,
  ImageUp,
  ScanText,
  X,
  Loader2,
  HeartHandshake,
  BookOpenCheck,
  ListChecks,
  BookmarkCheck,
  Pencil,
} from 'lucide-react';
import { apiRequest, getToken } from '../api';
import type { LevelDetail, SubmitMathResult, UserModel } from '../types';
import { AiTutorPanel } from './AiTutorPanel';
import { MathText } from './MathText';
import { ScratchpadCanvas } from './ScratchpadCanvas';

interface MathArenaProps {
  levelId: number;
  models: UserModel[];
  selectedModelId: number | null;
  onSelectModel: (id: number) => void;
  onModelUpdated: (model: UserModel) => void;
  onOpenModelManager: () => void;
  onBack: () => void;
  onNavigateLevel: (id: number) => void;
  onProgressChanged: () => void;
}

interface OcrResult {
  image_url: string;
  engine: string;
  raw_text: string;
  extracted_answer: string;
}

export const MathArena: React.FC<MathArenaProps> = ({
  levelId,
  models,
  selectedModelId,
  onSelectModel,
  onModelUpdated,
  onOpenModelManager,
  onBack,
  onNavigateLevel,
  onProgressChanged,
}) => {
  const [level, setLevel] = useState<LevelDetail | null>(null);
  const [answer, setAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitMathResult | null>(null);
  const [showHints, setShowHints] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [showScratchpad, setShowScratchpad] = useState(false);

  // Image OCR states
  const [recognizing, setRecognizing] = useState(false);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [ocrError, setOcrError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setResult(null);
    setShowHints(false);
    setShowSolution(false);
    setOcrResult(null);
    setOcrError('');
    apiRequest<LevelDetail>(`/api/levels/${levelId}`).then((data) => {
      setLevel(data);
      setAnswer(data.last_answer || '');
    });
  }, [levelId]);

  const handleImageFile = async (file: File) => {
    if (!level) return;
    setRecognizing(true);
    setOcrError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (selectedModelId !== null) {
        formData.append('model_id_ref', String(selectedModelId));
      }
      const token = getToken();
      const res = await fetch(`/api/levels/${level.id}/recognize-image`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.detail || '图片识别失败');
      }
      setOcrResult(data as OcrResult);
      if (data.extracted_answer) {
        setAnswer(data.extracted_answer);
      }
    } catch (err: any) {
      setOcrError(err.message || '图片识别失败，请确保图片清晰后重试');
    } finally {
      setRecognizing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Support Ctrl+V pasting screenshots directly into the arena
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleImageFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, selectedModelId]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!level || !answer.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await apiRequest<SubmitMathResult>(`/api/levels/${level.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answer }),
      });
      setResult(res);
      if (res.passed) {
        setShowSolution(true);
        setLevel((prev) => (prev ? { ...prev, status: 'completed' } : prev));
        onProgressChanged();
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!level) {
    return <div className="text-slate-400 text-sm">正在加载数学关卡...</div>;
  }

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> 返回课程章节
        </button>

        <div className="flex items-center gap-2">
          <button
            disabled={!level.prev_level_id}
            onClick={() => level.prev_level_id && onNavigateLevel(level.prev_level_id)}
            className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-300 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> 上一题
          </button>
          <button
            disabled={!level.next_level_id}
            onClick={() => level.next_level_id && onNavigateLevel(level.next_level_id)}
            className="px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-xs text-cyan-300 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
          >
            下一题 <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Math Problem Workspace */}
        <div className="xl:col-span-7 space-y-5">
          <div className="rounded-2xl bg-[#0d1322]/95 border border-slate-800/90 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-mono px-2.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  {level.course_title}
                </span>
                <span className="text-xs text-slate-400">{level.chapter_title}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-violet-300">+{level.xp_reward} XP</span>
                {level.status === 'completed' && (
                  <span className="text-xs text-emerald-400 flex items-center gap-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> 已通关
                  </span>
                )}
              </div>
            </div>

            <div>
              <h2 className="text-xl font-bold text-white">{level.title}</h2>
              <div className="mt-3 p-4 rounded-xl bg-slate-950/90 border border-slate-800 text-sm sm:text-base text-slate-100 leading-relaxed whitespace-pre-wrap">
                <MathText text={level.prompt} />
              </div>
            </div>

            {/* Image Upload & OCR Answer Recognition Box */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const file = e.dataTransfer.files?.[0];
                if (file && file.type.startsWith('image/')) {
                  handleImageFile(file);
                }
              }}
              className={`rounded-xl border border-dashed p-4 transition space-y-3 ${
                dragOver
                  ? 'border-cyan-400 bg-cyan-500/10'
                  : 'border-slate-700/90 bg-slate-950/60 hover:border-cyan-500/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/bmp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImageFile(file);
                }}
                className="hidden"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
                    {recognizing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ScanText className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-white">
                      拍照 / 上传答题图片自动识别答案
                    </div>
                    <div className="text-[11px] text-slate-400">
                      支持拖拽图片、点击上传或直接 <code className="text-cyan-300">Ctrl+V</code> 粘贴截图（自动识别并填入下方答案栏）
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowScratchpad((v) => !v)}
                    className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                      showScratchpad
                        ? 'bg-violet-500/20 border-violet-400 text-violet-200'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    {showScratchpad ? '收起草稿纸' : '手写草稿纸'}
                  </button>
                  <button
                    type="button"
                    disabled={recognizing}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-xs font-semibold text-cyan-300 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    <ImageUp className="w-3.5 h-3.5" />
                    {recognizing ? '正在识别图片...' : '上传答题图片'}
                  </button>
                </div>
              </div>

              {showScratchpad && (
                <ScratchpadCanvas
                  onSendToAi={handleImageFile}
                  sendingToAi={recognizing}
                />
              )}

              {ocrError && (
                <div className="px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                  {ocrError}
                </div>
              )}

              {ocrResult && (
                <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row gap-3 items-start">
                  <img
                    src={ocrResult.image_url}
                    alt="已上传答题图片"
                    className="w-28 h-20 object-cover rounded-lg border border-slate-700 shrink-0 bg-white"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono">
                        识别引擎：{ocrResult.engine}
                      </span>
                      <button
                        type="button"
                        onClick={() => setOcrResult(null)}
                        className="text-slate-500 hover:text-slate-300 cursor-pointer"
                        title="关闭预览"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-xs text-slate-300">
                      自动提取答案：
                      <code className="px-1.5 py-0.5 rounded bg-slate-950 text-cyan-300 font-mono font-semibold">
                        {ocrResult.extracted_answer || '（未提取到明确数值，请手动微调）'}
                      </code>
                    </div>
                    {ocrResult.raw_text && (
                      <div className="text-[11px] text-slate-400 line-clamp-2">
                        图片原文：{ocrResult.raw_text}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Answer Input Area */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {level.question_type === 'choice' && level.options.length > 0 ? (
                <div className="space-y-2.5">
                  {level.options.map((opt) => {
                    const key = opt.trim().slice(0, 1);
                    const selected = answer.trim().toUpperCase().startsWith(key);
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswer(key)}
                        className={`w-full text-left p-3.5 rounded-xl border text-sm transition cursor-pointer ${
                          selected
                            ? 'bg-cyan-500/15 border-cyan-400 text-white font-medium'
                            : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <MathText text={opt} />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <label className="block text-xs text-slate-400">
                    输入或核对识别出的计算结果（支持整数、小数、分数如 <code className="text-cyan-300">5/2</code>、常量如{' '}
                    <code className="text-cyan-300">pi/2</code>、<code className="text-cyan-300">e^2</code>、
                    <code className="text-cyan-300">sqrt(2)</code>）：
                  </label>
                  <input
                    type="text"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder="例如：1/2 或 2*pi 或 sqrt(20)"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 font-mono text-sm text-white focus:outline-none focus:border-cyan-500"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {['pi', 'e', 'sqrt()', '^2', '/', '-'].map((sym) => (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => setAnswer((prev) => prev + sym)}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 font-mono text-xs text-cyan-300 cursor-pointer"
                      >
                        {sym}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submitting || !answer.trim()}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white font-semibold text-sm flex items-center gap-2 transition disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? '正在判题...' : '提交判题'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowHints((v) => !v)}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  {showHints ? '隐藏提示' : '思路提示'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSolution((v) => !v)}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {showSolution ? '收起解析' : '查看标准解析'}
                </button>
              </div>
            </form>

            {/* Grading Feedback */}
            {result && (
              <div
                className={`p-4 rounded-xl border space-y-2 ${
                  result.passed
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    {result.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-400" />
                    )}
                    <span>{result.passed ? '通关成功！' : '还差一点点'}</span>
                  </div>
                  {result.xp_gained > 0 && (
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                      +{result.xp_gained} XP
                    </span>
                  )}
                </div>
                <p className="text-xs leading-relaxed">{result.feedback}</p>
                {result.bonus_questions > 0 && (
                  <div className="text-xs text-amber-300 flex items-center gap-1.5 pt-1">
                    <Gift className="w-3.5 h-3.5" />
                    达成里程碑！额外获赠 +{result.bonus_questions} 次免费 AI 数学提问额度！
                  </div>
                )}
              </div>
            )}

            {/* Empathetic Student-Psychology & Plain-Language Wrong-Answer Report */}
            {result && !result.passed && result.wrong_analysis && (
              <div className="rounded-2xl bg-gradient-to-br from-[#13122a] via-[#0f172a] to-[#0b1926] border border-amber-500/35 p-5 space-y-4 shadow-xl">
                <div className="flex items-center justify-between gap-2 border-b border-slate-800/90 pb-3">
                  <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
                    <HeartHandshake className="w-4 h-4" />
                    专属错题诊断报告（从你的角度分析 + 大白话解析）
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    标准答案：{result.wrong_analysis.expected_answer}
                  </span>
                </div>

                {/* 1. Student Psychology */}
                <div className="p-3.5 rounded-xl bg-rose-500/8 border border-rose-500/25 space-y-1.5">
                  <div className="text-xs font-semibold text-rose-300 flex items-center gap-1.5">
                    <HeartHandshake className="w-3.5 h-3.5" />
                    一、站在你的角度：刚刚为什么容易算错 / 选错？
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {result.wrong_analysis.psychology}
                  </p>
                </div>

                {/* 2. Plain Language Intuition */}
                <div className="p-3.5 rounded-xl bg-cyan-500/8 border border-cyan-500/25 space-y-1.5">
                  <div className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
                    <BookOpenCheck className="w-3.5 h-3.5" />
                    二、大白话秒懂：换个最接地气的角度理解这道题
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {result.wrong_analysis.plain_explanation}
                  </p>
                </div>

                {/* 3. Step-by-Step Walkthrough */}
                <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                  <div className="text-xs font-semibold text-violet-300 flex items-center gap-1.5">
                    <ListChecks className="w-3.5 h-3.5" />
                    三、一步一步带你稳妥算出来
                  </div>
                  <div className="space-y-1.5">
                    {result.wrong_analysis.steps.map((st, idx) => (
                      <div key={idx} className="text-xs text-slate-300 leading-relaxed flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-violet-400 shrink-0 mt-1.5" />
                        <span>{st}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 4. Memory Tip */}
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-start gap-2">
                  <BookmarkCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{result.wrong_analysis.memory_tip}</span>
                </div>
              </div>
            )}

            {/* Hints */}
            {showHints && level.hints.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-1.5">
                <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> 关键思路提示
                </div>
                {level.hints.map((h, i) => (
                  <div key={i} className="text-xs text-amber-100/90">
                    {i + 1}. {h}
                  </div>
                ))}
              </div>
            )}

            {/* Official Solution */}
            {showSolution && (
              <div className="p-4 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-1.5">
                <div className="text-xs font-semibold text-cyan-300">
                  标准参考答案：<span className="font-mono text-white">{level.expected_answer}</span>
                </div>
                <div className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                  <MathText text={level.solution} />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Context-Aware AI Math Tutor */}
        <div className="xl:col-span-5 min-h-[540px]">
          <AiTutorPanel
            models={models}
            selectedModelId={selectedModelId}
            onSelectModel={onSelectModel}
            onModelUpdated={onModelUpdated}
            onOpenModelManager={onOpenModelManager}
            courseSlug={level.course_slug}
            levelId={level.id}
            userAnswer={answer}
          />
        </div>
      </div>
    </div>
  );
};
