import { useEffect, useRef, useState } from 'react';
import { Award, Gem, X } from 'lucide-react';
import { MilestoneBadgeDef, MilestoneTier } from '../game/types';
import { BadgeEmblem } from './BadgeEmblem';

interface AchievementToastProps {
  badge: MilestoneBadgeDef;
  queueCount: number;
  inBattle?: boolean;
  onDismiss: () => void;
}

const TIER_TEXT: Record<MilestoneTier, string> = {
  bronze: '青铜徽章',
  silver: '白银徽章',
  gold: '黄金徽章',
  mythic: '传说徽章',
};

const DISPLAY_MS = 4200;
const EXIT_MS = 260;

export function AchievementToast({
  badge,
  queueCount,
  inBattle = false,
  onDismiss,
}: AchievementToastProps) {
  const [exiting, setExiting] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setExiting(false);
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    const exitTimer = window.setTimeout(() => {
      setExiting(true);
    }, DISPLAY_MS);
    const removeTimer = window.setTimeout(() => {
      onDismiss();
    }, DISPLAY_MS + EXIT_MS);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(removeTimer);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [badge.id, onDismiss]);

  const handleClose = () => {
    if (exiting || closeTimerRef.current !== null) return;
    setExiting(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onDismiss();
    }, EXIT_MS);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed right-2.5 sm:right-4 z-[85] ${
        inBattle
          ? 'top-12 sm:top-14 [@media(max-height:500px)]:top-10'
          : 'top-3 sm:top-4 [@media(max-height:500px)]:top-2.5'
      }`}
    >
      <div
        className={`pointer-events-auto relative w-[min(86vw,336px)] [@media(max-height:500px)]:w-[min(80vw,296px)] overflow-hidden rounded-xl border bg-[#101826]/96 shadow-2xl ${
          exiting ? 'achievement-exit' : 'achievement-enter'
        }`}
        style={{
          borderColor: `${badge.accent}99`,
          boxShadow: `0 16px 36px -8px rgba(0, 0, 0, 0.72), 0 0 24px -6px ${badge.accent}55`,
        }}
      >
        {/* Top glowing accent hairline */}
        <div
          className="h-0.5 w-full"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${badge.accent} 45%, #F8FAFC 50%, ${badge.accent} 55%, transparent 100%)`,
          }}
        />

        {/* Diagonal metallic light sheen sweep */}
        <div
          aria-hidden="true"
          className="achievement-sheen pointer-events-none absolute inset-y-0 left-0 w-24"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${badge.accent}28 45%, rgba(255,255,255,0.22) 52%, transparent 100%)`,
          }}
        />

        <div className="relative flex items-center gap-3 p-3 [@media(max-height:500px)]:p-2">
          {/* Emblem with pop & radiant ring */}
          <div className="relative flex items-center justify-center shrink-0">
            <span
              aria-hidden="true"
              className="achievement-ring pointer-events-none absolute inset-0 rounded-full border-2"
              style={{ borderColor: badge.accent }}
            />
            <div className="achievement-emblem-pop relative">
              <BadgeEmblem
                badge={badge}
                unlocked
                className="w-12 h-12 [@media(max-height:500px)]:w-10 [@media(max-height:500px)]:h-10"
              />
            </div>
          </div>

          {/* Content */}
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2 text-[10.5px] font-medium">
              <span
                className="inline-flex items-center gap-1 truncate font-semibold"
                style={{ color: badge.accent }}
              >
                <Award className="w-3 h-3 shrink-0" />
                解锁档案徽章 · {TIER_TEXT[badge.tier]}
              </span>
              <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-cyan-300 font-semibold shrink-0">
                <Gem className="w-3 h-3" />+{badge.crystalReward}
              </span>
            </div>

            <div className="flex items-baseline gap-2 min-w-0">
              <span className="text-sm [@media(max-height:500px)]:text-xs font-bold text-slate-50 truncate">
                {badge.name}
              </span>
              {queueCount > 1 && (
                <span className="text-[10px] font-mono tabular-nums text-amber-300 shrink-0">
                  +{queueCount - 1}
                </span>
              )}
            </div>

            <div className="text-[11px] [@media(max-height:500px)]:text-[10px] text-slate-300 truncate">
              称号「{badge.titleReward}」 · {badge.desc}
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="self-start p-1 text-slate-400 hover:text-white rounded-md transition-colors shrink-0"
            aria-label="关闭成就提示"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Bottom compositor-only countdown bar */}
        <div className="h-0.5 w-full bg-slate-800/80 overflow-hidden">
          <div
            className="achievement-drain h-full w-full"
            style={{ backgroundColor: badge.accent }}
          />
        </div>
      </div>
    </div>
  );
}
