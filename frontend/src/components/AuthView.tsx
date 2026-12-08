import React, { useState } from 'react';
import { Sigma, ArrowRight, Gift, BookOpen } from 'lucide-react';
import { apiRequest, setToken } from '../api';
import type { User } from '../types';

interface AuthViewProps {
  onSuccess: (user: User, welcomeGift?: string) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username, password }),
        });
        setToken(res.token);
        onSuccess(res.user);
      } else {
        const res = await apiRequest<{ token: string; user: User; welcome_gift?: string }>(
          '/api/auth/register',
          {
            method: 'POST',
            body: JSON.stringify({
              username,
              email,
              password,
              display_name: displayName || username,
            }),
          }
        );
        setToken(res.token);
        onSuccess(res.user, res.welcome_gift);
      }
    } catch (err: any) {
      setError(err.message || '操作失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Brand Showcase */}
        <div className="lg:col-span-6 rounded-3xl bg-gradient-to-br from-[#0c1428] via-[#101936] to-[#12102c] border border-cyan-500/20 p-8 flex flex-col justify-between gap-6 shadow-2xl">
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-500 via-violet-500 to-emerald-500 flex items-center justify-center text-white shadow-lg shadow-cyan-500/25">
                <Sigma className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white tracking-tight">MathQuest</h1>
                <p className="text-xs text-cyan-400 font-mono">数理通关学院 · 全书同步精讲</p>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
                七大大学数学核心课程，
                <span className="bg-gradient-to-r from-cyan-300 via-violet-300 to-emerald-300 bg-clip-text text-transparent">
                  分板块全书通关
                </span>
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                全书 71 章 · 355 题完整覆盖，配套逐集实测核验的 B 站短时精品教学视频、手写草稿纸、艾宾浩斯错题本与专属 AI 数学导师。
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-cyan-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-white">数学分析（第六版 · 上下册）</div>
                    <div className="text-[11px] text-slate-400">华师大经典教材 · 华中师大等高校指定</div>
                  </div>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300">23 章</span>
              </div>

              <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-500/25 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-violet-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-white">解析几何（高等教育出版社第五版）</div>
                    <div className="text-[11px] text-slate-400">吕林根、许子道 编著 · 全书覆盖</div>
                  </div>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-violet-500/15 text-violet-300">6 章</span>
              </div>

              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-white">高等数学（同济大学第八版 · 上下册）</div>
                    <div className="text-[11px] text-slate-400">理工科与考研核心体系 · 全书覆盖</div>
                  </div>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">12 章</span>
              </div>

              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-white">高等代数（北京大学第六版 · 10 章）</div>
                    <div className="text-[11px] text-slate-400">多项式 / 行列式 / 矩阵 / 二次型 / 线性空间 / 欧氏与辛空间</div>
                  </div>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">10 章</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-center">
                  <div className="text-xs font-semibold text-rose-200">概率论统计</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">浙大五版 · 8章</div>
                </div>
                <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-center">
                  <div className="text-xs font-semibold text-indigo-200">常微分方程</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">王高雄 · 6章</div>
                </div>
                <div className="p-2.5 rounded-xl bg-teal-500/10 border border-teal-500/25 text-center">
                  <div className="text-xs font-semibold text-teal-200">复变函数论</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">钟玉泉 · 6章</div>
                </div>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3">
            <Gift className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="text-xs text-amber-200 leading-relaxed">
              <strong className="text-amber-300">新账号专属福利：</strong>
              注册即自动获赠 <strong>30 次免费 AI 数学提问额度</strong>，每通关 5 关再奖 +5 次，也支持随时绑定自有 API 或大模型网页账号！
            </div>
          </div>
        </div>

        {/* Right Auth Form */}
        <div className="lg:col-span-6 rounded-3xl bg-[#0d1322]/95 border border-slate-800/90 p-8 flex flex-col justify-center shadow-2xl">
          <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                mode === 'login' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              账号登录
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                mode === 'register' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              注册新账号（赠 30 次 AI 提问）
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">用户名</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="输入用户名（至少 2 位）"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">邮箱</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">昵称（可选）</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="例如：微积分学霸"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">密码</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="输入密码（至少 4 位）"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 transition cursor-pointer disabled:opacity-50"
            >
              <span>{loading ? '正在处理...' : mode === 'login' ? '进入数理总控区' : '立即注册并领取 30 次免费提问'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
