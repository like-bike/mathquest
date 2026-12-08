import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Sparkles,
  Sigma,
  ExternalLink,
  Copy,
  Check,
  Tv,
} from 'lucide-react';
import type { Chapter } from '../types';

function toBilibiliEmbedUrl(url: string): string | null {
  const m = url.match(/\/video\/(BV[0-9A-Za-z]+)/);
  if (!m) return null;
  const bvid = m[1];
  const pMatch = url.match(/[?&]p=(\d+)/);
  const page = pMatch ? pMatch[1] : '1';
  return `https://player.bilibili.com/player.html?bvid=${bvid}&page=${page}&high_quality=1&danmaku=0`;
}

interface MathVideoPlayerProps {
  chapter: Chapter;
}

export const MathVideoPlayer: React.FC<MathVideoPlayerProps> = ({ chapter }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [voiceOn, setVoiceOn] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showOfficialPlayer, setShowOfficialPlayer] = useState(false);
  const lastSpokenIdx = useRef(-1);
  const biliEmbedUrl = toBilibiliEmbedUrl(chapter.external_video_url || '');

  const isLocalVideo = Boolean(
    chapter.video_url &&
      (chapter.video_url.startsWith('/api/videos/') ||
        /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(chapter.video_url))
  );

  // Build 2 dynamic blackboard slides directly from the chapter's real curriculum data
  const scenes = useMemo(() => {
    return [
      {
        tag: `01 · ${chapter.course_short_title} 核心导学`,
        heading: chapter.title,
        subtitle: chapter.description,
        bullets: chapter.key_points.length ? chapter.key_points : [chapter.subtitle],
        boardTitle: '核心公式与定理板书',
        formulas: chapter.formulas.length ? chapter.formulas : [chapter.subtitle],
        durationSec: 12,
      },
      {
        tag: '02 · 重点速记与闯关准备',
        heading: `${chapter.title} · 必考要点梳理`,
        subtitle: `配套精选公开课：《${chapter.video_title}》（UP：${chapter.video_lecturer} · 约 ${chapter.video_duration}），可点击下方按钮直接跳转原站观看，尊重原作者版权。`,
        bullets: [
          ...chapter.key_points.slice(0, 2),
          `本章包含 ${chapter.total_count} 道交互式通关题，完成后自动累计 XP 奖励`,
        ],
        boardTitle: '精选原站视频直达',
        formulas: [
          `原作者 / UP 主：${chapter.video_lecturer} · 时长约 ${chapter.video_duration}`,
          `原站地址：${chapter.external_video_url}`,
        ],
        durationSec: 12,
      },
    ];
  }, [chapter]);

  const totalDuration = useMemo(
    () => scenes.reduce((s, item) => s + item.durationSec, 0),
    [scenes]
  );

  useEffect(() => {
    setElapsed(0);
    setIsPlaying(true);
    setShowOfficialPlayer(false);
    lastSpokenIdx.current = -1;
    window.speechSynthesis?.cancel();
    return () => {
      window.speechSynthesis?.cancel();
    };
  }, [chapter.id]);

  useEffect(() => {
    if (isLocalVideo || !isPlaying) return;
    const timer = window.setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 0.1 * speed;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return totalDuration;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [isLocalVideo, isPlaying, speed, totalDuration]);

  let acc = 0;
  let sceneIdx = 0;
  for (let i = 0; i < scenes.length; i++) {
    if (elapsed <= acc + scenes[i].durationSec || i === scenes.length - 1) {
      sceneIdx = i;
      break;
    }
    acc += scenes[i].durationSec;
  }
  const currentScene = scenes[sceneIdx];

  useEffect(() => {
    if (isLocalVideo || !voiceOn || !isPlaying) {
      if (!voiceOn || !isPlaying) window.speechSynthesis?.cancel();
      return;
    }
    if (lastSpokenIdx.current !== sceneIdx && 'speechSynthesis' in window) {
      lastSpokenIdx.current = sceneIdx;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(`${currentScene.heading}。${currentScene.subtitle}`);
      utter.lang = 'zh-CN';
      utter.rate = Math.min(2, Math.max(0.8, speed));
      window.speechSynthesis.speak(utter);
    }
  }, [isLocalVideo, voiceOn, isPlaying, sceneIdx, currentScene, speed]);

  const accentBadge =
    chapter.accent_color === 'violet'
      ? 'bg-violet-500/15 border-violet-500/35 text-violet-300'
      : chapter.accent_color === 'emerald'
      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
      : 'bg-cyan-500/15 border-cyan-500/35 text-cyan-300';

  return (
    <div>
      {isLocalVideo ? (
        <div className="aspect-video bg-black w-full">
          <video
            key={chapter.video_url}
            src={chapter.video_url}
            controls
            autoPlay
            playsInline
            className="w-full h-full object-contain"
          />
        </div>
      ) : showOfficialPlayer && biliEmbedUrl ? (
        <div className="aspect-video bg-black w-full">
          <iframe
            key={biliEmbedUrl}
            src={biliEmbedUrl}
            className="w-full h-full border-0"
            allowFullScreen
            referrerPolicy="no-referrer"
            title={chapter.video_title}
          />
        </div>
      ) : (
        <div
          ref={containerRef}
          className={
            isExpanded
              ? 'fixed inset-0 z-50 w-screen h-screen bg-[#050912] flex flex-col justify-between overflow-hidden select-none'
              : 'aspect-video bg-[#050912] relative flex flex-col justify-between overflow-hidden select-none'
          }
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(6,182,212,0.14),transparent_45%),radial-gradient(circle_at_85%_80%,rgba(139,92,246,0.14),transparent_45%)] pointer-events-none" />

          {/* Top Bar */}
          <div className="relative z-10 px-5 pt-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-mono ${accentBadge}`}>
                {currentScene.tag}
              </span>
              <span className="text-xs text-slate-400 hidden sm:inline">
                {chapter.volume} · 第 {chapter.order_index} 章板书微课
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {scenes.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    const start = scenes.slice(0, idx).reduce((sum, item) => sum + item.durationSec, 0);
                    setElapsed(start);
                    setIsPlaying(true);
                  }}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === sceneIdx ? 'w-7 bg-cyan-400' : 'w-2.5 bg-slate-700 hover:bg-slate-500'
                  }`}
                  title={s.heading}
                />
              ))}
            </div>
          </div>

          {/* Stage */}
          <div
            onClick={() => setIsPlaying((p) => !p)}
            className="relative z-10 flex-1 px-5 sm:px-7 py-3 grid grid-cols-1 md:grid-cols-12 gap-4 items-center cursor-pointer"
          >
            <div className="md:col-span-6 space-y-3">
              <h4 className={`font-bold text-white leading-snug ${isExpanded ? 'text-2xl sm:text-3xl' : 'text-base sm:text-xl'}`}>
                {currentScene.heading}
              </h4>
              <div className="space-y-1.5">
                {currentScene.bullets.map((b, i) => (
                  <div
                    key={i}
                    className={`flex items-start gap-2 text-slate-300 bg-slate-900/65 border border-slate-800/80 rounded-lg px-3 py-2 ${
                      isExpanded ? 'text-sm sm:text-base' : 'text-xs'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="md:col-span-6">
              <div className="rounded-xl bg-[#0b1120]/95 border border-slate-800 shadow-2xl overflow-hidden">
                <div className="px-3.5 py-2 bg-slate-950 border-b border-slate-800/90 flex items-center justify-between">
                  <span className="text-[11px] font-medium text-cyan-300 flex items-center gap-1.5">
                    <Sigma className="w-3.5 h-3.5" /> {currentScene.boardTitle}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">MathQuest Board</span>
                </div>
                <div className="p-4 space-y-2.5">
                  {currentScene.formulas.map((f, i) => (
                    <div
                      key={i}
                      className="px-3 py-2.5 rounded-lg bg-slate-950/90 border border-slate-800/80 font-mono text-xs sm:text-[13px] text-cyan-100 break-all"
                    >
                      {f}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Subtitle */}
          <div className="relative z-10 px-6 pb-2 flex justify-center pointer-events-none">
            <div className="px-3.5 py-1.5 rounded-lg bg-black/75 border border-slate-800/80 text-xs text-slate-200 text-center max-w-2xl">
              {currentScene.subtitle}
            </div>
          </div>

          {/* Controls */}
          <div className="relative z-20 px-4 py-2.5 bg-gradient-to-t from-black/95 via-black/80 to-transparent flex items-center justify-between text-xs text-slate-200">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (elapsed >= totalDuration) setElapsed(0);
                  setIsPlaying((p) => !p);
                }}
                className="p-1 rounded-lg hover:bg-white/10 text-white cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setElapsed(0);
                  setIsPlaying(true);
                }}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[11px] text-slate-400">
                00:{String(Math.floor(elapsed)).padStart(2, '0')} / 00:{String(totalDuration).padStart(2, '0')}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVoiceOn((v) => !v)}
                className={`px-2 py-1 rounded-lg text-[11px] flex items-center gap-1 cursor-pointer ${
                  voiceOn ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'hover:bg-white/10 text-slate-400'
                }`}
              >
                {voiceOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{voiceOn ? '语音开' : '语音关'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const s = [1, 1.25, 1.5, 2];
                  setSpeed(s[(s.indexOf(speed) + 1) % s.length]);
                }}
                className="px-2 py-0.5 rounded-lg hover:bg-white/10 font-mono text-[11px] cursor-pointer"
              >
                {speed}x
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !isExpanded;
                  setIsExpanded(next);
                  if (next) containerRef.current?.requestFullscreen?.().catch(() => {});
                  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
                }}
                className="px-2 py-1 rounded-lg hover:bg-white/10 text-slate-300 flex items-center gap-1 text-[11px] cursor-pointer"
              >
                {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span>{isExpanded ? '退出' : '全屏'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Curated External Video Direct Redirect Bar (Respects Original Copyright) */}
      {chapter.external_video_url && (
        <div className="px-5 py-3.5 bg-slate-950/85 border-t border-slate-800/90 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs font-semibold text-white flex items-center gap-2 flex-wrap">
              <span>配套推荐视频：{chapter.video_title}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono">
                约 {chapter.video_duration}
              </span>
              <span className="text-[10px] text-slate-400">原作者 / UP：{chapter.video_lecturer}</span>
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              仅提供原站外链跳转，不转载不搬运，尊重原作者版权
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {biliEmbedUrl && (
              <button
                type="button"
                onClick={() => setShowOfficialPlayer((v) => !v)}
                className="px-3.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Tv className="w-3.5 h-3.5" />
                {showOfficialPlayer ? '切回板书微课' : '站内播放 (B站官方播放器)'}
              </button>
            )}
            <a
              href={chapter.external_video_url}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-cyan-500/20 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              直接跳转 B 站观看
            </a>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(chapter.external_video_url).catch(() => {});
                setCopiedUrl(true);
                setTimeout(() => setCopiedUrl(false), 2000);
              }}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 flex items-center gap-1.5 transition cursor-pointer"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedUrl ? '已复制' : '复制链接'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
