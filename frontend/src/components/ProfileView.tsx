import React, { useEffect, useState } from 'react';
import { Save, LogOut, Trophy, Gift, KeyRound, Flame, Medal } from 'lucide-react';
import { apiRequest } from '../api';
import type { DashboardData, User } from '../types';

interface ProfileViewProps {
  user: User;
  dashboard: DashboardData | null;
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
}

interface LeaderboardEntry {
  rank: number;
  user_id: number;
  display_name: string;
  avatar_color: string;
  xp: number;
  streak_days: number;
  completed_levels: number;
  is_me: boolean;
}

const COLORS = ['#06b6d4', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#3b82f6'];

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  dashboard,
  onUserUpdated,
  onLogout,
}) => {
  const [displayName, setDisplayName] = useState(user.display_name);
  const [email, setEmail] = useState(user.email);
  const [bio, setBio] = useState(user.bio);
  const [avatarColor, setAvatarColor] = useState(user.avatar_color || '#06b6d4');
  const [msg, setMsg] = useState('');

  // Password change states
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdError, setPwdError] = useState('');

  // Leaderboard
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    apiRequest<{ leaderboard: LeaderboardEntry[] }>('/api/leaderboard')
      .then((res) => setLeaderboard(res.leaderboard))
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    const res = await apiRequest<{ user: User }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ display_name: displayName, email, bio, avatar_color: avatarColor }),
    });
    onUserUpdated(res.user);
    setMsg('个人资料已保存！');
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg('');
    setPwdError('');
    if (newPassword.length < 4) {
      setPwdError('新密码至少需要 4 位');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('两次输入的新密码不一致');
      return;
    }
    try {
      await apiRequest('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
      });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdMsg('密码修改成功！下次登录请使用新密码。');
    } catch (err: any) {
      setPwdError(err.message || '修改密码失败');
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <div className="xl:col-span-7 space-y-6">
        <div className="rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-bold text-white"
              style={{ backgroundColor: avatarColor }}
            >
              {displayName.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">{displayName}</h2>
              <div className="text-xs text-slate-400">
                @{user.username} · {email}
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs">
                <span className="text-amber-300 flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5" /> {user.xp} XP
                </span>
                <span className="text-orange-300 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5" /> 连续打卡 {user.streak_days} 天
                </span>
                {dashboard && (
                  <span className="text-emerald-300 flex items-center gap-1">
                    <Gift className="w-3.5 h-3.5" /> 免费 AI 提问剩 {dashboard.stats.free_questions_remaining} 次
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> 退出登录
          </button>
        </div>

        {/* Edit Profile */}
        <form onSubmit={handleSave} className="rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 p-6 space-y-4">
          <h3 className="text-sm font-semibold text-white">编辑个人档案</h3>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">昵称</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">邮箱</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">学习宣言</label>
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-2">头像主题色</label>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAvatarColor(c)}
                  className={`w-7 h-7 rounded-lg cursor-pointer ${avatarColor === c ? 'ring-2 ring-white' : ''}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {msg && <div className="text-xs text-emerald-300">{msg}</div>}

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> 保存资料
          </button>
        </form>

        {/* Change Password */}
        <form onSubmit={handlePasswordChange} className="rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 p-6 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-amber-400" /> 修改登录密码
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="password"
              required
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              placeholder="输入当前原密码"
              className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="输入新密码（至少4位）"
              className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="再次确认新密码"
              className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
          </div>
          {pwdError && <div className="text-xs text-rose-300">{pwdError}</div>}
          {pwdMsg && <div className="text-xs text-emerald-300">{pwdMsg}</div>}
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-semibold text-xs cursor-pointer"
          >
            确认修改密码
          </button>
        </form>
      </div>

      {/* Right: Global XP Leaderboard */}
      <div className="xl:col-span-5">
        <div className="rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Medal className="w-5 h-5 text-amber-400" /> 全站学霸 XP 排行榜
            </h3>
            <span className="text-[11px] text-slate-400">Top 20</span>
          </div>
          <div className="space-y-2">
            {leaderboard.map((entry) => (
              <div
                key={entry.user_id}
                className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                  entry.is_me
                    ? 'bg-cyan-500/10 border-cyan-500/45'
                    : 'bg-slate-950/70 border-slate-800/80'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-6 text-center font-mono text-xs font-bold ${
                      entry.rank === 1
                        ? 'text-amber-300'
                        : entry.rank === 2
                        ? 'text-slate-200'
                        : entry.rank === 3
                        ? 'text-orange-300'
                        : 'text-slate-500'
                    }`}
                  >
                    #{entry.rank}
                  </span>
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                    style={{ backgroundColor: entry.avatar_color || '#06b6d4' }}
                  >
                    {entry.display_name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {entry.display_name} {entry.is_me && <span className="text-cyan-300">(我)</span>}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      已通关 {entry.completed_levels} 题 · 打卡 {entry.streak_days} 天
                    </div>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-amber-300 shrink-0">
                  {entry.xp} XP
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
