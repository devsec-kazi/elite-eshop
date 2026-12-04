import React, { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, LucideIcon } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';

interface StatCardProps {
  label: string;
  value: number;
  formatter?: (val: number) => string;
  trendPct?: number;
  sparkData?: number[];
  icon: LucideIcon;
  tone?: 'gold' | 'emerald' | 'amber' | 'rose' | 'navy';
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  formatter = (v) => v.toLocaleString(),
  trendPct = 0,
  sparkData = [12, 18, 16, 22, 20, 27, 30],
  icon: Icon,
  tone = 'gold',
}) => {
  const [displayVal, setDisplayVal] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplayVal(value);
      return;
    }

    let rafId = 0;
    const duration = 380;
    const start = performance.now();
    const startVal = displayVal;

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayVal(Math.round(startVal + (value - startVal) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  const badgeStyles: Record<NonNullable<StatCardProps['tone']>, string> = {
    gold: 'from-[#d4af37] to-[#f5d77a] text-[#0b1630]',
    emerald: 'from-emerald-500 to-teal-400 text-white',
    amber: 'from-amber-500 to-yellow-400 text-[#0b1630]',
    rose: 'from-rose-500 to-pink-400 text-white',
    navy: 'from-[#0b1630] to-[#1d3566] text-[#f5d77a]',
  };

  const sparkColor: Record<NonNullable<StatCardProps['tone']>, string> = {
    gold: '#d4af37',
    emerald: '#16a34a',
    amber: '#d97706',
    rose: '#dc2626',
    navy: '#3b82f6',
  };

  const chartPoints = sparkData.map((v, i) => ({ i, v }));
  const positive = trendPct >= 0;

  return (
    <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
            {label}
          </div>
          <div className="font-serif text-2xl sm:text-[26px] font-semibold text-[#0b1630] dark:text-white tabular-nums tracking-tight truncate">
            {formatter(displayVal)}
          </div>
        </div>
        <div
          className={`w-10 h-10 rounded-xl bg-gradient-to-br ${badgeStyles[tone]} flex items-center justify-center shrink-0 shadow-xs`}
        >
          <Icon className="w-4.5 h-4.5" aria-hidden="true" />
        </div>
      </div>

      <div className="flex items-end justify-between gap-2 pt-1">
        <div
          className={`inline-flex items-center gap-1 text-xs font-medium tabular-nums ${
            positive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {positive ? (
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{Math.abs(trendPct)}% vs prev</span>
        </div>

        <div className="w-20 h-8 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartPoints}>
              <Area
                type="monotone"
                dataKey="v"
                stroke={sparkColor[tone]}
                strokeWidth={1.75}
                fill={sparkColor[tone]}
                fillOpacity={0.14}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
