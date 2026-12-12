import React, { useMemo } from 'react';
import { Flame } from 'lucide-react';
import type { UserActivityLog } from '../../types/database';

interface ActivityHeatmapProps {
  logs: UserActivityLog[];
}

export const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({ logs }) => {
  const { days, streak } = useMemo(() => {
    const countsByDate: Record<string, number> = {};
    logs.forEach((l) => {
      const day = (l.activity_date || l.created_at).slice(0, 10);
      countsByDate[day] = (countsByDate[day] || 0) + 1;
    });

    const today = new Date();
    const cells: { date: string; count: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      cells.push({ date: iso, count: countsByDate[iso] || 0 });
    }

    let currentStreak = 0;
    for (let i = cells.length - 1; i >= 0; i--) {
      if (cells[i].count > 0) {
        currentStreak++;
      } else if (i < cells.length - 1) {
        break;
      }
    }

    return { days: cells, streak: currentStreak };
  }, [logs]);

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-[#FF7E5F]" />
          <h3 className="font-display text-sm font-bold text-white">30-Day Activity</h3>
        </div>
        <span className="font-mono text-xs text-cyan-300">
          {streak} day{streak === 1 ? '' : 's'} streak
        </span>
      </div>

      <div className="mt-4 grid grid-cols-10 gap-1.5">
        {days.map((d) => {
          const bg =
            d.count >= 3
              ? 'bg-[#FF7E5F]'
              : d.count === 2
              ? 'bg-cyan-400'
              : d.count === 1
              ? 'bg-emerald-500/70'
              : 'bg-slate-800/80';
          return (
            <div
              key={d.date}
              title={`${d.date}: ${d.count} action${d.count === 1 ? '' : 's'}`}
              className={`h-4 rounded-sm ${bg}`}
            />
          );
        })}
      </div>
      <p className="mt-2.5 text-[11px] text-slate-500">
        Tracks completed lessons, passed labs, and course enrollments.
      </p>
    </div>
  );
};
