import React, { useCallback, useEffect, useState } from 'react';
import {
  Gift,
  Clock,
  CheckCircle2,
  Sparkles,
  Trophy,
  Zap,
  Bot,
  SlidersHorizontal,
} from 'lucide-react';
import { apiRequest } from '../api';
import type { UserModel } from '../types';

interface QuestItem {
  key: string;
  category: 'daily' | 'milestone';
  title: string;
  description: string;
  progress: number;
  raw_progress: number;
  target: number;
  unit: string;
  reward_questions: number;
  claimed: boolean;
  can_claim: boolean;
}

interface QuestsResponse {
  metrics: {
    today_minutes: number;
    total_minutes: number;
    today_completed: number;
    total_completed: number;
    courses_touched: number;
  };
  claimable_count: number;
  free_remaining: number;
  free_limit: number;
  quests: QuestItem[];
}

interface QuestsViewProps {
  onModelUpdated: (model: UserModel) => void;
  onGoAi: () => void;
  onGoModels: () => void;
}

export const QuestsView: React.FC<QuestsViewProps> = ({
  onModelUpdated,
  onGoAi,
  onGoModels,
}) => {
  const [data, setData] = useState<QuestsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [claimingKey, setClaimingKey] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const loadQuests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<QuestsResponse>('/api/quests');
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQuests();
  }, [loadQuests]);

  const handleClaim = async (key: string) => {
    setClaimingKey(key);
    setToast('');
    try {
      const res = await apiRequest<{
        ok: boolean;
        message: string;
        model: UserModel;
      }>(`/api/quests/${key}/claim`, { method: 'POST' });
      setToast(res.message);
      onModelUpdated(res.model);
      await loadQuests();
    } catch (err: any) {
      setToast(err.message || '领取失败');
    } finally {
      setClaimingKey(null);
    }
  };

  if (loading && !data) {
    return <div className="text-sm text-slate-400">正在加载学习任务与免费额度...</div>;
  }

  if (!data) return null;

  const dailyQuests = data.quests.filter((q) => q.category === 'daily');
  const milestoneQuests = data.quests.filter((q) => q.category === 'milestone');

  const renderQuestCard = (q: QuestItem) => {
    const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
    return (
      <div
        key={q.key}
        className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 transition ${
          q.can_claim
            ? 'bg-emerald-500/10 border-emerald-500/50 shadow-lg shadow-emerald-950/20'
            : q.claimed
            ? 'bg-slate-950/50 border-slate-800/70 opacity-75'
            : 'bg-[#0d1322]/90 border-slate-800'
        }`}
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="text-sm font-bold text-white">{q.title}</div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
              +{q.reward_questions} 次免费提问
            </span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">{q.description}</p>
        </div>

        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
            <span>
              进度：{q.progress} / {q.target} {q.unit}
            </span>
            <span>{pct}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                q.claimed || q.can_claim
                  ? 'bg-gradient-to-r from-emerald-400 to-cyan-400'
                  : 'bg-gradient-to-r from-cyan-500 to-violet-500'
              }`}
              style={{ width: `${Math.max(3, pct)}%` }}
            />
          </div>

          {q.claimed ? (
            <div className="w-full py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-emerald-400 font-medium flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> 已领取奖励
            </div>
          ) : q.can_claim ? (
            <button
              type="button"
              disabled={claimingKey === q.key}
              onClick={() => handleClaim(q.key)}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              {claimingKey === q.key ? '领取中...' : `立即领取 +${q.reward_questions} 次免费提问`}
            </button>
          ) : (
            <div className="w-full py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-500 text-center">
              还差 {Math.max(0, q.target - q.progress)} {q.unit} 即可领取
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0d1a28] via-[#131534] to-[#0a2220] border border-emerald-500/35 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="text-xs font-mono text-emerald-400 flex items-center gap-1.5">
            <Gift className="w-4 h-4" /> STUDY QUESTS · 学得越多，免费 AI 提问越多
          </div>
          <h2 className="text-2xl font-bold text-white">学习任务与免费 AI 提问额度中心</h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
            免费次数用完也不用慌！只要坚持在站内学习计时或刷课后题，每天都能免费领取新的 AI 数学导师提问次数；
            领取的额度仅叠加到内置免费模型，<strong>完全不影响你自行接入的其他 API 或网页大模型</strong>。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onGoAi}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Bot className="w-4 h-4" /> 去 AI 数学答疑
          </button>
          <button
            type="button"
            onClick={onGoModels}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> 接入自有模型
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Live Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-[#0d1322]/90 border border-emerald-500/30 space-y-1">
          <div className="text-xs text-emerald-300 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-400" /> 当前免费提问剩余
          </div>
          <div className="text-2xl font-bold text-white font-mono">
            {data.free_remaining} <span className="text-xs text-slate-400 font-normal">/ {data.free_limit} 次</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#0d1322]/90 border border-slate-800 space-y-1">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-cyan-400" /> 今日专注学习时长
          </div>
          <div className="text-2xl font-bold text-white font-mono">
            {data.metrics.today_minutes} <span className="text-xs text-slate-400 font-normal">分钟</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#0d1322]/90 border border-slate-800 space-y-1">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-violet-400" /> 今日新通关题数
          </div>
          <div className="text-2xl font-bold text-white font-mono">
            {data.metrics.today_completed} <span className="text-xs text-slate-400 font-normal">题</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#0d1322]/90 border border-slate-800 space-y-1">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-400" /> 累计时长 / 总通关
          </div>
          <div className="text-xl font-bold text-white font-mono">
            {data.metrics.total_minutes}分 · {data.metrics.total_completed}题
          </div>
        </div>
      </div>

      {/* Daily Quests */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            每日循环任务（每天刷新 · 最高可领 +36 次/天）
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {dailyQuests.map(renderQuestCard)}
        </div>
      </div>

      {/* Milestone Quests */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            长期成长里程碑（达成即领大额免费提问包）
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {milestoneQuests.map(renderQuestCard)}
        </div>
      </div>
    </div>
  );
};
