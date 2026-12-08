import React, { useState } from 'react';
import { Video, ExternalLink, Clock, ShieldCheck, Globe } from 'lucide-react';
import type { Chapter, CourseSlug, CourseSummary } from '../types';

interface VideoLibraryViewProps {
  courses: CourseSummary[];
  chapters: Chapter[];
  onGoCourseChapter: (slug: CourseSlug, chapterId: number) => void;
}

const FEATURED_SERIES = [
  {
    course: '数学分析（第六版 · 23章）',
    items: [
      {
        title: '《数学分析选讲》64集精讲（P1确界、P4数列极限、P12函数极限、P22连续、P44完备性、P51反常积分、P62级数）',
        lecturer: 'PPQQbili',
        duration: '11~21 分钟/集',
        url: 'https://www.bilibili.com/video/BV147411K7QY?p=1',
      },
      {
        title: '3Blue1Brown《微积分的本质》11集（P9导数、P4积分基本定理、P1泰勒级数）',
        lecturer: '3Blue1Brown',
        duration: '16~22 分钟/集',
        url: 'https://www.bilibili.com/video/BV1pz4y197tE?p=9',
      },
      {
        title: '陈纪修《数学分析（下册）》一致收敛与级数板书精讲',
        lecturer: '浪嬴_Lying',
        duration: '19~45 分钟/集',
        url: 'https://www.bilibili.com/video/BV1fu4y1y7Qg?p=18',
      },
      {
        title: '《微积分系统课》多元函数定义、二重极限与连续性（4P）',
        lecturer: '蕾蕾是个教书匠',
        duration: '13 分钟起',
        url: 'https://www.bilibili.com/video/BV1XvokBUEuo?p=2',
      },
    ],
  },
  {
    course: '解析几何（高教社第五版 · 6章）',
    items: [
      {
        title: '《空间解析几何》8集系统精讲（向量、点积叉积、平面、直线、球面柱面、二次曲面）',
        lecturer: 'jfl看hwl',
        duration: '12~30 分钟/集',
        url: 'https://www.bilibili.com/video/BV1rE411s7RQ?p=1',
      },
      {
        title: '《解析几何第五版·吕林根》第五章 二次曲线的一般理论（4P）',
        lecturer: 'feierlich',
        duration: '8~16 分钟/集',
        url: 'https://www.bilibili.com/video/BV1C3411P712?p=1',
      },
      {
        title: '《解析几何》平面束方程与空间直线习题精讲',
        lecturer: '鱼风w',
        duration: '9 分钟',
        url: 'https://www.bilibili.com/video/BV1Bm4y177kc',
      },
      {
        title: '《解析几何》直径、共轭直径与二次曲线/曲面一般理论',
        lecturer: 'CaraDelta',
        duration: '30 分钟',
        url: 'https://www.bilibili.com/video/BV17ZiRYJEGy',
      },
    ],
  },
  {
    course: '高等数学（同济第八版 · 12章）',
    items: [
      {
        title: '《高等数学（上）系统速成课》（P3函数极限、P10导数运算）',
        lecturer: '大T-Peachsea',
        duration: '14~29 分钟/集',
        url: 'https://www.bilibili.com/video/BV1MSmYYvE3Y?p=3',
      },
      {
        title: '《高等数学（二）》34集超清短课（不定积分、定积分、应用、微分方程全覆盖）',
        lecturer: '仙肖醒醒',
        duration: '10~16 分钟/集',
        url: 'https://www.bilibili.com/video/BV1x4411878R?p=1',
      },
      {
        title: 'Top2学长《高等数学（下）》10集速成（多元微分、重积分、曲面积分、级数）',
        lecturer: '不等价无穷小',
        duration: '14~38 分钟/集',
        url: 'https://www.bilibili.com/video/BV1uXLnzaE9m?p=1',
      },
      {
        title: '宋浩老师·高数极值 5 分钟精讲微课',
        lecturer: '宋浩老师官方',
        duration: '5 分钟',
        url: 'https://www.bilibili.com/video/BV1wN4y1Y7Ky',
      },
    ],
  },
  {
    course: '高等代数（北京大学第六版 · 10章）',
    items: [
      {
        title: '《高等代数》北大教材分章精讲（多项式14P / 行列式10P / 矩阵的秩 / 双线性函数与辛空间12P）',
        lecturer: 'feierlich（北大数院）',
        duration: '12~21 分钟/集',
        url: 'https://www.bilibili.com/video/BV1je4y1E7Gi?p=2',
      },
      {
        title: '《高等代数》行列式、Gauss消元法、线性方程组与子空间直和短课',
        lecturer: '东南大学张小向',
        duration: '8~15 分钟/集',
        url: 'https://www.bilibili.com/video/BV1Ju411C7kB?p=9',
      },
      {
        title: '速通《高等代数》第八章 λ-矩阵（Smith标准形 / 不变因子 / 初等因子 / 若尔当标准形，5P）',
        lecturer: 'CaraDelta',
        duration: '5~20 分钟/集',
        url: 'https://www.bilibili.com/video/BV1FLEyzdE6W?p=1',
      },
      {
        title: '丘维声《高等代数》欧几里得空间与双线性函数精讲（北大课堂）',
        lecturer: '丘维声（北京大学）',
        duration: '22~24 分钟/集',
        url: 'https://www.bilibili.com/video/BV1jJ411Y716?p=26',
      },
    ],
  },
  {
    course: '概率论与数理统计（浙大第五版 · 8章）',
    items: [
      {
        title: '宋浩《概率论与数理统计》2.0 全程精讲（63P 覆盖全书 8 章）',
        lecturer: '宋浩老师官方',
        duration: '16~35 分钟/集',
        url: 'https://www.bilibili.com/video/BV1JXppejE8q?p=3',
      },
      {
        title: '宋浩 2.0 · 极大似然估计与假设检验核心精讲（P52 / P58）',
        lecturer: '宋浩老师官方',
        duration: '25~31 分钟/集',
        url: 'https://www.bilibili.com/video/BV1JXppejE8q?p=52',
      },
    ],
  },
  {
    course: '常微分方程（王高雄第四版 · 6章）',
    items: [
      {
        title: '《常微分方程》第二章初等积分法：恰当方程与变量分离（9P）',
        lecturer: '周羚君',
        duration: '13~20 分钟/集',
        url: 'https://www.bilibili.com/video/BV1Ti4y1L7qv?p=1',
      },
      {
        title: '王高雄《常微分方程》全书精讲（P16存在唯一性 / P17高阶 / P21方程组 / P25稳定性）',
        lecturer: 'gezeqi',
        duration: '27~36 分钟/集',
        url: 'https://www.bilibili.com/video/BV1L54y137nF?p=16',
      },
    ],
  },
  {
    course: '复变函数论（钟玉泉第五版 · 6章）',
    items: [
      {
        title: '《复变函数论》67P 同步基础与期末考研精讲（全 6 章完整覆盖）',
        lecturer: '大表哥考研数学公益课',
        duration: '12~40 分钟/集',
        url: 'https://www.bilibili.com/video/BV1eK411f7Dk?p=1',
      },
      {
        title: '《复变函数论》留数定理与孤立奇点专题（P35 / P38）',
        lecturer: '大表哥考研数学公益课',
        duration: '20~28 分钟/集',
        url: 'https://www.bilibili.com/video/BV1eK411f7Dk?p=38',
      },
    ],
  },
];

const OPEN_COURSES = [
  {
    title: 'MIT 18.01SC 一元微积分（CC BY-NC-SA 开源课程）',
    desc: '对应数学分析上 / 高数上，官方开放许可，支持免费在线观看与合规学习下载',
    url: 'https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/',
  },
  {
    title: 'MIT 18.02SC 多元微积分与向量几何（CC BY-NC-SA 开源课程）',
    desc: '对应数学分析下 / 解析几何 / 高数下，官方完整讲义与视频',
    url: 'https://ocw.mit.edu/courses/18-02sc-multivariable-calculus-fall-2010/',
  },
  {
    title: '国家高等教育智慧教育平台（官方免费公开课）',
    desc: '教育部官方汇聚全国高校数学分析、解析几何、高等数学精品慕课',
    url: 'https://www.smartedu.cn/',
  },
];

export const VideoLibraryView: React.FC<VideoLibraryViewProps> = ({
  courses,
  chapters,
  onGoCourseChapter,
}) => {
  const [filter, setFilter] = useState<'all' | CourseSlug>('all');

  const filteredChapters =
    filter === 'all' ? chapters : chapters.filter((c) => c.course_slug === filter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0d1528] via-[#121633] to-[#0d1d26] border border-cyan-500/25 p-6 space-y-3">
        <div className="flex items-center gap-2 text-cyan-400 text-xs font-mono">
          <Video className="w-4 h-4" /> CURATED VIDEO NAVIGATION · DIRECT OFFICIAL LINKS
        </div>
        <h2 className="text-2xl font-bold text-white">全 {courses.length} 科精品教学视频导航（直达原站观看）</h2>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
          所有外部视频均已逐集实测核对真实分P标题与时长。为严格尊重原作者版权，本平台<strong>仅提供原站外链跳转</strong>，不搬运、不转载、不托管第三方视频；点击任意章节的「前往原站观看」即可直达对应课程分集。
        </p>
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>支持原创：所有跳转链接均直达原作者官方页面，播放量与互动数据归原作者所有。</span>
        </div>
      </div>

      {/* Featured Curated Series per Subject */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {FEATURED_SERIES.map((group) => (
          <div
            key={group.course}
            className="rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 p-5 space-y-3.5"
          >
            <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5">
              {group.course}
            </h3>
            <div className="space-y-3">
              {group.items.map((item) => (
                <div
                  key={item.url}
                  className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/80 space-y-2.5"
                >
                  <div className="text-xs font-semibold text-slate-100 leading-snug">
                    {item.title}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>原作者：{item.lecturer}</span>
                    <span className="flex items-center gap-1 text-cyan-300 font-mono">
                      <Clock className="w-3 h-3" /> {item.duration}
                    </span>
                  </div>
                  <a
                    href={item.url}
                    className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-cyan-500/20 to-violet-500/20 hover:from-cyan-500/30 hover:to-violet-500/30 border border-cyan-500/35 text-cyan-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> 直接跳转 B 站观看
                  </a>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Open-Licensed / Official Public Platforms */}
      <div className="rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 p-5 space-y-3.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Globe className="w-4 h-4 text-emerald-400" />
          开源许可 / 官方公益大学数学公开课（合规拓展）
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {OPEN_COURSES.map((oc) => (
            <a
              key={oc.url}
              href={oc.url}
              className="text-left p-4 rounded-xl bg-slate-950/75 hover:bg-slate-900 border border-slate-800 hover:border-emerald-500/40 transition space-y-1.5 group block"
            >
              <div className="text-xs font-semibold text-emerald-300 group-hover:text-emerald-200 flex items-center justify-between gap-2">
                <span>{oc.title}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">{oc.desc}</p>
            </a>
          ))}
        </div>
      </div>

      {/* Chapter-by-Chapter Direct Video Index */}
      <div className="rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white">全书 {chapters.length} 章逐章视频跳转清单</h3>
            <p className="text-xs text-slate-400 mt-0.5">每章精准对应实测核对后的真实教学分集，一键跳转原站观看</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `全部 ${chapters.length} 章` },
              ...courses.map((c) => ({
                id: c.slug,
                label: `${c.short_title} (${c.total_chapters})`,
              })),
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id as 'all' | CourseSlug)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                  filter === t.id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto pr-1">
          {filteredChapters.map((ch) => (
            <div
              key={ch.id}
              className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/80 flex items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-cyan-300 font-mono">
                    {ch.course_short_title}
                  </span>
                  <span className="text-xs font-semibold text-white truncate">{ch.title}</span>
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {ch.video_title} · {ch.video_duration}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onGoCourseChapter(ch.course_slug, ch.id)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 cursor-pointer"
                >
                  进本章
                </button>
                <a
                  href={ch.external_video_url}
                  className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-300 text-[11px] font-medium flex items-center gap-1"
                  title="当前页直接跳转观看"
                >
                  <ExternalLink className="w-3 h-3" /> 跳转观看
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
