import React from 'react';
import { Check, ClipboardList, Gem, Package, Sparkles } from 'lucide-react';
import { REACTION_BY_ID, getDailyBountyById, getLocalDateKey } from '../game/data';
import { DailyBountyState } from '../game/types';

interface DailyBountyPanelProps {
  dailyBounties: DailyBountyState;
  rareMaterials: number;
  onClaim: (taskId: string) => void;
  variant?: 'title' | 'stage';
}

function formatDateLabel(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[1]}/${parts[2]}`;
}

export const DailyBountyPanel: React.FC<DailyBountyPanelProps> = ({
  dailyBounties,
  rareMaterials,
  onClaim,
  variant = 'stage',
}) => {
  const isTitle = variant === 'title';
  const dateKey = dailyBounties?.dateKey || getLocalDateKey();
  const tasks = dailyBounties?.tasks ?? [];

  const resolved = tasks
    .map((item) => {
      const def = getDailyBountyById(item.id);
      if (!def) return null;
      const progress = Math.min(def.target, Math.max(0, item.progress));
      const complete = progress >= def.target;
      const claimable = complete && !item.claimed;
      return { item, def, progress, complete, claimable };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const completedCount = resolved.filter((e) => e.complete).length;
  const claimableCount = resolved.filter((e) => e.claimable).length;

  return (
    <section
      aria-label="每日战术悬赏"
      className={`rounded-xl border backdrop-blur-md transition-colors ${
        isTitle
          ? 'bg-[#0b121e]/82 border-slate-700/70 p-2.5 sm:p-3 [@media(max-height:500px)]:p-2'
          : 'bg-[#101827]/92 border-slate-700/80 p-3 sm:p-3.5 [@media(max-height:500px)]:p-2.5'
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-700/50">
        <div className="flex items-center gap-2 min-w-0">
          <ClipboardList className="w-4 h-4 text-amber-300 shrink-0" />
          <h3 className="text-xs sm:text-sm font-black tracking-wide text-slate-100 whitespace-nowrap">
            每日战术悬赏
          </h3>
          <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tabular-nums whitespace-nowrap">
            {formatDateLabel(dateKey)} · {completedCount}/{resolved.length}
          </span>
        </div>

        <div className="flex items-center gap-3 text-[10px] sm:text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0">
          {claimableCount > 0 && (
            <span className="text-amber-300 font-black">
              可领取 {claimableCount}
            </span>
          )}
          <span className="flex items-center gap-1 text-emerald-300" title="当前稀有物资储备">
            <Package className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>稀有物资 {rareMaterials}</span>
          </span>
        </div>
      </div>

      {/* 3-Column Task Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {resolved.map(({ item, def, progress, complete, claimable }) => {
          const pct = Math.min(100, Math.round((progress / Math.max(1, def.target)) * 100));
          const reactionMeta = def.reactionId === 'any' ? null : REACTION_BY_ID[def.reactionId];
          const reactionLabel = reactionMeta
            ? `${reactionMeta.name} (${reactionMeta.comboLabel})`
            : '任意元素反应';

          return (
            <div
              key={def.id}
              className={`flex flex-col justify-between gap-1.5 rounded-lg border px-2.5 py-2 transition-colors ${
                claimable
                  ? 'bg-amber-950/28 border-amber-500/60'
                  : item.claimed
                  ? 'bg-slate-900/45 border-slate-800/80 opacity-80'
                  : 'bg-slate-900/72 border-slate-700/60 hover:border-slate-600/80'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-black text-slate-100 truncate">
                    {def.title}
                  </span>
                  <span
                    className="text-[11px] font-mono font-bold tabular-nums shrink-0"
                    style={{ color: complete ? '#FCD34D' : '#CBD5E1' }}
                  >
                    {progress}/{def.target}
                  </span>
                </div>

                <div className="mt-0.5 flex items-center gap-1 text-[10px] font-bold truncate">
                  <Sparkles
                    className="w-3 h-3 shrink-0"
                    style={{ color: def.accent }}
                  />
                  <span className="truncate" style={{ color: def.accent }}>
                    {reactionLabel}
                  </span>
                </div>

                {!isTitle && (
                  <p className="mt-0.5 text-[10px] text-slate-400 leading-snug line-clamp-1">
                    {def.desc}
                  </p>
                )}
              </div>

              {/* Progress Bar */}
              <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: item.claimed
                      ? '#475569'
                      : claimable
                      ? '#FBBF24'
                      : def.accent,
                  }}
                />
              </div>

              {/* Reward + Action Row */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-1 text-[10px] font-bold text-slate-300 tabular-nums whitespace-nowrap min-w-0 overflow-hidden">
                  <Gem className="w-3 h-3 text-cyan-300 shrink-0" />
                  <span className="text-cyan-200">+{def.crystalReward}</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-emerald-300">稀有+{def.rareMaterialReward}</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-amber-300">金+{def.goldReward}</span>
                </div>

                {item.claimed ? (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-slate-400 whitespace-nowrap shrink-0">
                    <Check className="w-3 h-3 text-emerald-400" />
                    已领取
                  </span>
                ) : claimable ? (
                  <button
                    type="button"
                    onClick={() => onClaim(def.id)}
                    className="px-2 py-0.5 rounded-md bg-amber-400 hover:bg-amber-300 active:scale-[0.97] text-slate-950 font-black text-[10px] transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_12px_rgba(251,191,36,0.35)]"
                  >
                    领取奖励
                  </button>
                ) : (
                  <span className="text-[10px] font-bold text-slate-500 whitespace-nowrap shrink-0">
                    进行中
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
