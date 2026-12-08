import React, { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { apiRequest } from '../api';

interface HeatmapDay {
  date: string;
  minutes: number;
  solved: number;
  level: 0 | 1 | 2 | 3 | 4;
}

interface HeatmapResponse {
  days: HeatmapDay[];
  total_active_days: number;
  total_minutes: number;
  total_solved: number;
}

const CELL_COLORS: Record<number, string> = {
  0: 'bg-slate-800/80 border-slate-800',
  1: 'bg-emerald-900/80 border-emerald-700/50',
  2: 'bg-emerald-700/80 border-emerald-500/60',
  3: 'bg-emerald-500/85 border-emerald-400/70',
  4: 'bg-cyan-400 border-cyan-300 shadow-sm shadow-cyan-400/40',
};

export const ActivityHeatmap: React.FC = () => {
  const [data, setData] = useState<HeatmapResponse | null>(null);

  useEffect(() => {
    apiRequest<HeatmapResponse>('/api/activity-heatmap?days=90')
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) return null;

  return (
    <div className="rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">近 90 天学习打卡热力图</h3>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-400 font-mono">
          <span>活跃 <strong className="text-emerald-300">{data.total_active_days}</strong> 天</span>
          <span>学习 <strong className="text-cyan-300">{data.total_minutes}</strong> 分钟</span>
          <span>通关 <strong className="text-amber-300">{data.total_solved}</strong> 题</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="grid grid-flow-col grid-rows-7 gap-1.5 w-max">
          {data.days.map((d) => (
            <div
              key={d.date}
              title={`${d.date}：学习 ${d.minutes} 分钟 · 通关 ${d.solved} 题`}
              className={`w-3.5 h-3.5 rounded-[3px] border transition ${CELL_COLORS[d.level] || CELL_COLORS[0]}`}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <span>每天学习或刷题都会自动点亮今日绿格</span>
        <div className="flex items-center gap-1">
          <span>少</span>
          {[0, 1, 2, 3, 4].map((lv) => (
            <span key={lv} className={`w-3 h-3 rounded-[2px] border inline-block ${CELL_COLORS[lv]}`} />
          ))}
          <span>多</span>
        </div>
      </div>
    </div>
  );
};
