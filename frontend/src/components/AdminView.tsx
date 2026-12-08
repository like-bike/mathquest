import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Activity,
  CheckCircle2,
  MessageSquare,
  RefreshCw,
  Shield,
  Search,
  BookOpen,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react';
import { apiRequest } from '../api';
import type { AdminStatsData } from '../types';

export const AdminView: React.FC = () => {
  const [data, setData] = useState<AdminStatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<AdminStatsData>('/api/admin/stats');
      setData(res);
    } catch (err: any) {
      setError(err.message || '加载统计数据失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  if (loading && !data) {
    return <div className="text-slate-400 text-sm">正在加载全站运营统计数据...</div>;
  }

  if (error) {
    return (
      <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const { summary, courses, users, daily_trend = [], hardest_levels = [] } = data;
  const maxTrend = Math.max(1, ...daily_trend.map((d) => Math.max(d.new_users, d.active_learners, d.solved_count)));
  const filteredUsers = users.filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      u.username.toLowerCase().includes(q) ||
      u.display_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0e172a] via-[#131331] to-[#0b1f27] border border-amber-500/30 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-mono text-amber-400 flex items-center gap-1.5">
            <Shield className="w-4 h-4" /> OWNER ANALYTICS · 仅站长账号可见
          </div>
          <h2 className="text-2xl font-bold text-white">站长数据看板（注册与使用实时监控）</h2>
          <p className="text-xs text-slate-400">
            实时统计云端数据库中的所有注册用户、活跃学习人数、各学科做题热度与 AI 提问次数。
          </p>
        </div>
        <button
          type="button"
          onClick={loadStats}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          刷新最新数据
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[#0d1322]/90 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>累计注册总人数</span>
            <Users className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-3xl font-bold text-white font-mono">{summary.total_users}</div>
          <div className="text-xs text-emerald-300">今日新增：+{summary.new_users_today} 人</div>
        </div>

        <div className="p-5 rounded-2xl bg-[#0d1322]/90 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>实际活跃使用人数</span>
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-bold text-white font-mono">{summary.active_learners}</div>
          <div className="text-xs text-slate-400">
            当前已登录账号：{summary.logged_in_users} 人（{summary.active_sessions} 个设备会话）
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#0d1322]/90 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>全站累计答题 / 通关</span>
            <CheckCircle2 className="w-4 h-4 text-violet-400" />
          </div>
          <div className="text-3xl font-bold text-white font-mono">{summary.total_completed}</div>
          <div className="text-xs text-slate-400">累计提交判题：{summary.total_attempts} 次</div>
        </div>

        <div className="p-5 rounded-2xl bg-[#0d1322]/90 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>AI 数学导师累计提问</span>
            <MessageSquare className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-3xl font-bold text-white font-mono">{summary.total_ai_questions}</div>
          <div className="text-xs text-slate-400">来自全站用户的真实问答</div>
        </div>
      </div>

      {/* 3-Course Engagement Breakdown */}
      <div className="rounded-2xl bg-[#0d1322]/90 border border-slate-800 p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <BookOpen className="w-4 h-4 text-cyan-400" />
          各学科使用热度统计
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {courses.map((c) => (
            <div
              key={c.slug}
              className="p-4 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2"
            >
              <div className="text-sm font-bold text-white">{c.title}</div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="p-2 rounded-lg bg-slate-900">
                  <div className="text-base font-bold text-cyan-300 font-mono">{c.learners}</div>
                  <div className="text-[10px] text-slate-400">学习人数</div>
                </div>
                <div className="p-2 rounded-lg bg-slate-900">
                  <div className="text-base font-bold text-emerald-300 font-mono">{c.completed_count}</div>
                  <div className="text-[10px] text-slate-400">通关题次</div>
                </div>
                <div className="p-2 rounded-lg bg-slate-900">
                  <div className="text-base font-bold text-violet-300 font-mono">{c.attempts_count}</div>
                  <div className="text-[10px] text-slate-400">提交次数</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 14-Day Daily Trend & Top 10 Hardest Questions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 rounded-2xl bg-[#0d1322]/90 border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              近 14 天每日新增 / 活跃 / 通关趋势
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-cyan-400 inline-block" />新增</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-400 inline-block" />活跃</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-violet-400 inline-block" />通关题数</span>
            </div>
          </div>
          <div className="grid grid-cols-14 gap-1.5 items-end h-40 pt-2">
            {daily_trend.map((d) => (
              <div
                key={d.date}
                title={`${d.date}：新增 ${d.new_users} 人 · 活跃 ${d.active_learners} 人 · 通关 ${d.solved_count} 题`}
                className="flex flex-col items-center gap-1 h-full justify-end"
              >
                <div className="flex items-end gap-0.5 h-28 w-full justify-center">
                  <div
                    className="w-1.5 rounded-t bg-cyan-400/90"
                    style={{ height: `${Math.max(4, Math.round((d.new_users / maxTrend) * 100))}%` }}
                  />
                  <div
                    className="w-1.5 rounded-t bg-emerald-400/90"
                    style={{ height: `${Math.max(4, Math.round((d.active_learners / maxTrend) * 100))}%` }}
                  />
                  <div
                    className="w-1.5 rounded-t bg-violet-400/90"
                    style={{ height: `${Math.max(4, Math.round((d.solved_count / maxTrend) * 100))}%` }}
                  />
                </div>
                <span className="text-[9px] font-mono text-slate-500">{d.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-5 rounded-2xl bg-[#0d1322]/90 border border-slate-800 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            全站最易错题目 TOP 10
          </div>
          {hardest_levels.length === 0 ? (
            <div className="text-xs text-slate-500 py-8 text-center">暂无错题统计数据</div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {hardest_levels.map((lv, idx) => (
                <div
                  key={lv.level_id}
                  className="p-2.5 rounded-xl bg-slate-950/75 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="text-slate-100 font-medium truncate">
                      <span className="font-mono text-rose-400 mr-1.5">#{idx + 1}</span>
                      {lv.level_title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {lv.course_short_title} · {lv.chapter_title}
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <div className="text-rose-300 font-bold">{lv.total_wrongs} 次错</div>
                    <div className="text-[10px] text-slate-500">{lv.wrong_users} 人卡壳</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Registered Users Table */}
      <div className="rounded-2xl bg-[#0d1322]/90 border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white">
              注册用户明细列表（共 {filteredUsers.length} 人）
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">按最新注册倒序排列，实时展示每位用户的学习活跃度</p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索用户名 / 昵称 / 邮箱..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 px-3">用户</th>
                <th className="py-2.5 px-3">邮箱</th>
                <th className="py-2.5 px-3">注册时间 (UTC)</th>
                <th className="py-2.5 px-3 text-right">XP</th>
                <th className="py-2.5 px-3 text-right">已通关</th>
                <th className="py-2.5 px-3 text-right">AI 提问</th>
                <th className="py-2.5 px-3 text-right">状态</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-slate-900/60">
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-white">{u.display_name}</div>
                    <div className="text-[11px] font-mono text-slate-400">@{u.username}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300 font-mono">{u.email}</td>
                  <td className="py-2.5 px-3 text-slate-400 font-mono">{u.created_at}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-amber-300">{u.xp}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-emerald-300">
                    {u.completed_levels} 题 ({u.total_attempts} 次)
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-cyan-300">{u.ai_questions} 次</td>
                  <td className="py-2.5 px-3 text-right">
                    {u.active_sessions > 0 ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px]">
                        已登录 ({u.active_sessions})
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px]">
                        离线
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
