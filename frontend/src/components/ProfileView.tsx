import React, { useState } from 'react';
import { Save, LogOut, Trophy, Gift } from 'lucide-react';
import { apiRequest } from '../api';
import type { DashboardData, User } from '../types';

interface ProfileViewProps {
  user: User;
  dashboard: DashboardData | null;
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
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

  return (
    <div className="max-w-3xl space-y-6">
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
            <div className="text-xs text-slate-400">@{user.username} · {email}</div>
            <div className="flex items-center gap-3 mt-1.5 text-xs">
              <span className="text-amber-300 flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" /> {user.xp} XP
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
          <Save className="w-3.5 h-3.5" /> 保存更改
        </button>
      </form>
    </div>
  );
};
