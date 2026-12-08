import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Sigma,
  Compass,
  Calculator,
  Video,
  Cpu,
  User as UserIcon,
  LogOut,
  Zap,
  Trophy,
  Gift,
  X,
  Menu,
  Shield,
  BookmarkCheck,
  Timer,
  Bot,
  Grid3x3,
  BarChart3,
  TrendingUp,
  Infinity as InfinityIcon,
  Search,
} from 'lucide-react';
import { apiRequest, getToken, setToken } from './api';
import type { Chapter, CourseSlug, DashboardData, User, UserModel } from './types';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { CourseChaptersView } from './components/CourseChaptersView';
import { MathArena } from './components/MathArena';
import { AiTutorPanel } from './components/AiTutorPanel';

const VideoLibraryView = lazy(() =>
  import('./components/VideoLibraryView').then((m) => ({ default: m.VideoLibraryView }))
);
const ModelsView = lazy(() =>
  import('./components/ModelsView').then((m) => ({ default: m.ModelsView }))
);
const ProfileView = lazy(() =>
  import('./components/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const AdminView = lazy(() =>
  import('./components/AdminView').then((m) => ({ default: m.AdminView }))
);
const WrongBookView = lazy(() =>
  import('./components/WrongBookView').then((m) => ({ default: m.WrongBookView }))
);
const MockExamView = lazy(() =>
  import('./components/MockExamView').then((m) => ({ default: m.MockExamView }))
);
const QuestsView = lazy(() =>
  import('./components/QuestsView').then((m) => ({ default: m.QuestsView }))
);
const GlobalSearchModal = lazy(() =>
  import('./components/GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal }))
);

type Tab = 'dashboard' | 'course' | 'arena' | 'ai' | 'quests' | 'wrongbook' | 'mockexam' | 'videos' | 'models' | 'profile' | 'admin';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [welcomeBanner, setWelcomeBanner] = useState('');
  const [tab, setTab] = useState<Tab>('dashboard');
  const [activeCourseSlug, setActiveCourseSlug] = useState<CourseSlug>('math-analysis');
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [models, setModels] = useState<UserModel[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<number | null>(null);
  const [activeLevelId, setActiveLevelId] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loadWorkspaceData = useCallback(async () => {
    const [dashRes, chapRes] = await Promise.all([
      apiRequest<DashboardData>('/api/dashboard'),
      apiRequest<{ chapters: Chapter[] }>('/api/chapters'),
    ]);
    setDashboard(dashRes);
    setUser(dashRes.user);
    setChapters(chapRes.chapters);
    setModels(dashRes.models);
    setSelectedModelId((prev) => {
      if (prev && dashRes.models.some((m) => m.id === prev)) return prev;
      return dashRes.active_model?.id ?? dashRes.models[0]?.id ?? null;
    });
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }
    loadWorkspaceData()
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setAuthChecked(true));
  }, [loadWorkspaceData]);

  // Active study time heartbeat: +1 minute every 60 seconds while logged in & tab visible
  useEffect(() => {
    if (!user) return;
    const ping = () => {
      if (document.visibilityState === 'visible') {
        apiRequest('/api/quests/heartbeat', { method: 'POST' }).catch(() => {});
      }
    };
    const initial = window.setTimeout(ping, 15000);
    const interval = window.setInterval(ping, 60000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [user]);

  const handleAuthSuccess = (loggedUser: User, gift?: string) => {
    setUser(loggedUser);
    if (gift) setWelcomeBanner(gift);
    loadWorkspaceData();
  };

  const handleLogout = async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setToken(null);
    setUser(null);
    setDashboard(null);
    setTab('dashboard');
  };

  const handleModelUpdated = (updated: UserModel) => {
    setModels((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    setDashboard((prev) => {
      if (!prev) return prev;
      const newModels = prev.models.map((m) => (m.id === updated.id ? updated : m));
      const freeModel = newModels.find((m) => m.is_builtin);
      return {
        ...prev,
        models: newModels,
        active_model: prev.active_model?.id === updated.id ? updated : prev.active_model,
        stats: {
          ...prev.stats,
          total_tokens_used: newModels.reduce((s, m) => s + m.used_tokens, 0),
          total_requests: newModels.reduce((s, m) => s + m.used_requests, 0),
          free_questions_remaining: freeModel ? freeModel.remaining_messages : prev.stats.free_questions_remaining,
          free_questions_limit: freeModel ? freeModel.quota_limit_messages : prev.stats.free_questions_limit,
        },
      };
    });
  };

  const handleSwitchTab = (nextTab: Tab) => {
    setTab(nextTab);
    setMobileMenuOpen(false);
    requestAnimationFrame(scrollToTop);
  };

  const handleGoCourse = (slug: CourseSlug, chapterId?: number) => {
    setActiveCourseSlug(slug);
    setActiveChapterId(chapterId ?? null);
    setTab('course');
    setMobileMenuOpen(false);
    requestAnimationFrame(scrollToTop);
  };

  const handleEnterLevel = (levelId: number) => {
    setActiveLevelId(levelId);
    setTab('arena');
    setMobileMenuOpen(false);
    requestAnimationFrame(scrollToTop);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-cyan-400 text-sm">
        正在初始化 MathQuest 数理通关学院...
      </div>
    );
  }

  if (!user) {
    return <AuthView onSuccess={handleAuthSuccess} />;
  }

  const activeModel = models.find((m) => m.id === selectedModelId) || models[0] || null;
  const activeCourseSummary =
    dashboard?.courses.find((c) => c.slug === activeCourseSlug) || dashboard?.courses[0] || null;
  const courseChapters = chapters.filter((ch) => ch.course_slug === activeCourseSlug);

  const COURSE_NAV_STYLE: Record<string, { icon: React.ReactNode; activeCls: string }> = {
    cyan: {
      icon: <Sigma className="w-4 h-4 text-cyan-400" />,
      activeCls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/45',
    },
    violet: {
      icon: <Compass className="w-4 h-4 text-violet-400" />,
      activeCls: 'bg-violet-500/15 text-violet-300 border-violet-500/45',
    },
    emerald: {
      icon: <Calculator className="w-4 h-4 text-emerald-400" />,
      activeCls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/45',
    },
    amber: {
      icon: <Grid3x3 className="w-4 h-4 text-amber-400" />,
      activeCls: 'bg-amber-500/15 text-amber-300 border-amber-500/45',
    },
    rose: {
      icon: <BarChart3 className="w-4 h-4 text-rose-400" />,
      activeCls: 'bg-rose-500/15 text-rose-300 border-rose-500/45',
    },
    indigo: {
      icon: <TrendingUp className="w-4 h-4 text-indigo-400" />,
      activeCls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/45',
    },
    teal: {
      icon: <InfinityIcon className="w-4 h-4 text-teal-400" />,
      activeCls: 'bg-teal-500/15 text-teal-300 border-teal-500/45',
    },
  };

  const courseNavs: { slug: CourseSlug; label: string; sub: string; icon: React.ReactNode; activeCls: string }[] =
    (dashboard?.courses || []).map((c) => {
      const st = COURSE_NAV_STYLE[c.accent_color] || COURSE_NAV_STYLE.cyan;
      return {
        slug: c.slug,
        label: c.title,
        sub: `${c.total_chapters} 章 · ${c.total_levels} 题`,
        icon: st.icon,
        activeCls: st.activeCls,
      };
    });

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Left Sidebar (Desktop fixed left; Mobile collapsible top bar + drawer) */}
      <aside className="w-full md:w-68 shrink-0 bg-[#090f1d]/95 border-b md:border-b-0 md:border-r border-slate-800/80 flex flex-col justify-between p-3 md:p-4 sticky top-0 z-40 md:static">
        <div className="space-y-4 md:space-y-5">
          {/* Brand + Mobile Quick Account Strip + Drawer Toggle */}
          <div className="flex items-center justify-between gap-2 px-1 md:px-2 pt-0.5 md:pt-1">
            <button
              type="button"
              onClick={() => handleSwitchTab('dashboard')}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <div className="w-8 h-8 md:w-9 md:h-9 rounded-xl bg-gradient-to-br from-cyan-500 via-violet-500 to-emerald-500 flex items-center justify-center text-white shadow-lg shadow-cyan-500/20">
                <Sigma className="w-4 h-4 md:w-5 md:h-5" />
              </div>
              <div>
                <div className="text-sm md:text-base font-bold text-white tracking-tight">MathQuest</div>
                <div className="text-[10px] md:text-[11px] text-cyan-400/90 font-mono">数理通关学院</div>
              </div>
            </button>

            <div className="flex md:hidden items-center gap-1.5">
              {activeModel && (
                <button
                  onClick={() => handleSwitchTab('ai')}
                  title="打开 AI 数学答疑"
                  className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-emerald-300 flex items-center gap-1 cursor-pointer"
                >
                  <Zap className="w-3 h-3 text-amber-400" />
                  {activeModel.quota_unit === 'messages'
                    ? `AI ${activeModel.remaining_messages}次`
                    : `AI ${Math.max(0, 100 - activeModel.usage_percent).toFixed(0)}%`}
                </button>
              )}
              <button
                onClick={() => handleSwitchTab('profile')}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white"
                style={{ backgroundColor: user.avatar_color || '#06b6d4' }}
                title="个人中心"
              >
                {user.display_name.slice(0, 1).toUpperCase()}
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 text-xs font-medium flex items-center gap-1"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                <span>{mobileMenuOpen ? '收起' : '导航'}</span>
              </button>
            </div>
          </div>

          {/* Navigation Menu (Always visible on desktop; collapsible on mobile so content is always at the top!) */}
          <div className={`${mobileMenuOpen ? 'block' : 'hidden'} md:block space-y-4 pt-1 md:pt-0`}>
            {/* Primary Nav */}
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(true);
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl text-xs text-slate-300 hover:text-white bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 transition cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Search className="w-3.5 h-3.5 text-cyan-400" />
                  <span>搜索知识点 / 题库...</span>
                </span>
                <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800">
                  Ctrl+K
                </kbd>
              </button>

              <button
                onClick={() => handleSwitchTab('dashboard')}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer border ${
                  tab === 'dashboard'
                    ? 'bg-gradient-to-r from-cyan-500/20 to-violet-500/15 text-cyan-300 border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/80 border-transparent'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>总控制区（全 {dashboard?.courses.length ?? 7} 科总览）</span>
              </button>
            </div>

            {/* Separate Subject Course Sections */}
            <div className="space-y-1.5">
              <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                学科独立板块
              </div>
              {courseNavs.map((c) => {
                const isActive = (tab === 'course' || tab === 'arena') && activeCourseSlug === c.slug;
                return (
                  <button
                    key={c.slug}
                    onClick={() => handleGoCourse(c.slug)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition cursor-pointer border ${
                      isActive
                        ? c.activeCls
                        : 'text-slate-300 hover:text-white hover:bg-slate-900/80 border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {c.icon}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{c.label}</div>
                        <div className="text-[10px] text-slate-500">{c.sub}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Tools Nav */}
            <div className="space-y-1">
              <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                资源与设置
              </div>
              <button
                onClick={() => handleSwitchTab('ai')}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                  tab === 'ai'
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/50'
                    : 'text-cyan-300 hover:text-white hover:bg-cyan-500/10 border-transparent'
                }`}
              >
                <Bot className="w-4 h-4 text-cyan-400" /> AI 数学答疑提问
              </button>
              <button
                onClick={() => handleSwitchTab('quests')}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                  tab === 'quests'
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/50'
                    : 'text-emerald-300 hover:text-white hover:bg-emerald-500/10 border-transparent'
                }`}
              >
                <Gift className="w-4 h-4 text-emerald-400" /> 学习任务领额度
              </button>
              <button
                onClick={() => handleSwitchTab('wrongbook')}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer border ${
                  tab === 'wrongbook'
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/80 border-transparent'
                }`}
              >
                <BookmarkCheck className="w-4 h-4 text-rose-400" /> 我的错题本
              </button>
              <button
                onClick={() => handleSwitchTab('mockexam')}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer border ${
                  tab === 'mockexam'
                    ? 'bg-violet-500/15 text-violet-300 border-violet-500/40'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/80 border-transparent'
                }`}
              >
                <Timer className="w-4 h-4 text-violet-400" /> 期末模拟自测
              </button>
              <button
                onClick={() => handleSwitchTab('videos')}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer border ${
                  tab === 'videos'
                    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/80 border-transparent'
                }`}
              >
                <Video className="w-4 h-4" /> 精品视频直达导航
              </button>
              <button
                onClick={() => handleSwitchTab('models')}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer border ${
                  tab === 'models'
                    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/80 border-transparent'
                }`}
              >
                <Cpu className="w-4 h-4" /> 模型与免费额度
              </button>
              <button
                onClick={() => handleSwitchTab('profile')}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer border ${
                  tab === 'profile'
                    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/80 border-transparent'
                }`}
              >
                <UserIcon className="w-4 h-4" /> 个人中心
              </button>
              {user.is_admin && (
                <button
                  onClick={() => handleSwitchTab('admin')}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                    tab === 'admin'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                      : 'text-amber-300/80 hover:text-amber-200 hover:bg-amber-500/10 border-transparent'
                  }`}
                >
                  <Shield className="w-4 h-4" /> 站长数据看板
                </button>
              )}
              <button
                onClick={handleLogout}
                className="md:hidden w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium text-rose-300 hover:bg-rose-500/10 border border-transparent"
              >
                <LogOut className="w-4 h-4" /> 退出登录
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Quota & User Card */}
        <div className="hidden md:block pt-4 border-t border-slate-800/80 space-y-3">
          {activeModel && (
            <button
              onClick={() => handleSwitchTab('ai')}
              title="点击直接进入 AI 数学答疑提问界面"
              className="w-full text-left p-3 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-cyan-500/50 transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                <span className="flex items-center gap-1 text-cyan-300 font-medium">
                  <Zap className="w-3 h-3 text-amber-400" /> AI 提问（点击直达）
                </span>
                <span className="font-mono text-emerald-300">
                  {activeModel.quota_unit === 'messages'
                    ? `${activeModel.remaining_messages}/${activeModel.quota_limit_messages}次`
                    : `${Math.max(0, 100 - activeModel.usage_percent).toFixed(0)}%`}
                </span>
              </div>
              <div className="text-xs font-medium text-slate-200 truncate mb-1.5">
                {activeModel.name}
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                  style={{ width: `${Math.max(4, 100 - activeModel.usage_percent)}%` }}
                />
              </div>
            </button>
          )}

          <div className="flex items-center justify-between gap-2 px-1">
            <button
              onClick={() => setTab('profile')}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                style={{ backgroundColor: user.avatar_color || '#06b6d4' }}
              >
                {user.display_name.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white group-hover:text-cyan-300 truncate">
                  {user.display_name}
                </div>
                <div className="text-[11px] text-amber-300 flex items-center gap-1">
                  <Trophy className="w-3 h-3" /> {user.xp} XP
                </div>
              </div>
            </button>
            <button
              onClick={handleLogout}
              title="退出登录"
              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-900 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main ref={mainRef} className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        <div className="max-w-[1440px] mx-auto space-y-5">
          {welcomeBanner && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <Gift className="w-4 h-4 text-emerald-400 shrink-0" />
                {welcomeBanner}
              </span>
              <button
                onClick={() => setWelcomeBanner('')}
                className="text-emerald-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {tab === 'dashboard' && dashboard && (
            <DashboardView
              data={dashboard}
              selectedModelId={selectedModelId}
              onSelectModel={setSelectedModelId}
              onModelUpdated={handleModelUpdated}
              onEnterLevel={handleEnterLevel}
              onGoCourse={handleGoCourse}
              onOpenModels={() => setTab('models')}
              onOpenVideos={() => setTab('videos')}
            />
          )}

          {tab === 'course' && activeCourseSummary && (
            <CourseChaptersView
              course={activeCourseSummary}
              chapters={courseChapters}
              initialChapterId={activeChapterId}
              onEnterLevel={handleEnterLevel}
              onChaptersRefresh={loadWorkspaceData}
            />
          )}

          {tab === 'arena' && activeLevelId !== null && (
            <MathArena
              levelId={activeLevelId}
              models={models}
              selectedModelId={selectedModelId}
              onSelectModel={setSelectedModelId}
              onModelUpdated={handleModelUpdated}
              onOpenModelManager={() => setTab('models')}
              onBack={() => setTab('course')}
              onNavigateLevel={(id) => setActiveLevelId(id)}
              onProgressChanged={loadWorkspaceData}
            />
          )}

          {tab === 'ai' && (
            <div className="max-w-4xl mx-auto h-[calc(100vh-140px)] min-h-[540px]">
              <AiTutorPanel
                models={models}
                selectedModelId={selectedModelId}
                onSelectModel={setSelectedModelId}
                onModelUpdated={handleModelUpdated}
                onOpenModelManager={() => handleSwitchTab('models')}
                onOpenQuests={() => handleSwitchTab('quests')}
                courseSlug={activeCourseSlug}
              />
            </div>
          )}

          <Suspense
            fallback={
              <div className="py-16 text-center text-xs text-cyan-400 animate-pulse">
                正在按需加载功能模块...
              </div>
            }
          >
            {tab === 'quests' && (
              <QuestsView
                onModelUpdated={handleModelUpdated}
                onGoAi={() => handleSwitchTab('ai')}
                onGoModels={() => handleSwitchTab('models')}
              />
            )}

            {tab === 'wrongbook' && (
              <WrongBookView courses={dashboard?.courses || []} onEnterLevel={handleEnterLevel} />
            )}

            {tab === 'mockexam' && (
              <MockExamView courses={dashboard?.courses || []} onProgressChanged={loadWorkspaceData} />
            )}

            {tab === 'videos' && dashboard && (
              <VideoLibraryView
                courses={dashboard.courses}
                chapters={chapters}
                onGoCourseChapter={(slug, chId) => handleGoCourse(slug, chId)}
              />
            )}

            {tab === 'models' && (
              <ModelsView models={models} onRefresh={loadWorkspaceData} />
            )}

            {tab === 'profile' && (
              <ProfileView
                user={user}
                dashboard={dashboard}
                onUserUpdated={(u) => {
                  setUser(u);
                  loadWorkspaceData();
                }}
                onLogout={handleLogout}
              />
            )}

            {tab === 'admin' && user.is_admin && <AdminView />}
          </Suspense>
        </div>
      </main>

      <Suspense fallback={null}>
        <GlobalSearchModal
          open={searchOpen}
          chapters={chapters}
          onClose={() => setSearchOpen(false)}
          onSelectChapter={(slug, chId) => handleGoCourse(slug, chId)}
          onSelectLevel={(lvId) => handleEnterLevel(lvId)}
        />
      </Suspense>
    </div>
  );
}

export default App;
