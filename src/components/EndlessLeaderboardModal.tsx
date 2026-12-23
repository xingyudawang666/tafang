import { useEffect, useState } from 'react';
import { Trophy, X, Check, Trash2 } from 'lucide-react';
import { EndlessScoreEntry } from '../game/types';

interface EndlessLeaderboardModalProps {
  entries: EndlessScoreEntry[];
  commanderName: string;
  equippedTitle?: string | null;
  highlightEntryId?: string | null;
  onUpdateCommanderName: (name: string) => void;
  onClearBoard: () => void;
  onClose: () => void;
}

export function EndlessLeaderboardModal({
  entries,
  commanderName,
  equippedTitle,
  highlightEntryId,
  onUpdateCommanderName,
  onClearBoard,
  onClose,
}: EndlessLeaderboardModalProps) {
  const [nameInput, setNameInput] = useState(commanderName);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveName = () => {
    const cleaned = nameInput.trim().slice(0, 14) || '防线指挥官';
    onUpdateCommanderName(cleaned);
    setNameInput(cleaned);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1500);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="边境无尽裂隙积分排名"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col w-full max-w-3xl max-h-[92dvh] [@media(max-height:500px)]:max-h-[95dvh] bg-[#111926] border border-slate-700/80 rounded-xl shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5 sm:py-3.5 border-b border-slate-800 bg-[#0d141f] shrink-0">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
            <h2 className="text-sm sm:text-lg font-bold text-slate-100 whitespace-nowrap">
              边境无尽裂隙 · 积分排名
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 sm:p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
            aria-label="关闭"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Commander Name Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-5 py-2 sm:py-3 border-b border-slate-800 bg-[#151e2b] shrink-0">
          <div className="flex items-center gap-2">
            <label htmlFor="commander-name" className="text-xs text-slate-400 whitespace-nowrap">
              署名
            </label>
            <input
              id="commander-name"
              type="text"
              maxLength={14}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
              className="w-32 sm:w-40 px-2.5 py-1 text-xs text-slate-100 bg-slate-900 border border-slate-700 rounded-md focus:outline-none focus:border-amber-400"
              placeholder="输入指挥官署名"
            />
            <button
              onClick={handleSaveName}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-200 text-slate-950 hover:bg-white rounded-md transition-colors whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              {savedNotice ? '已保存' : '保存'}
            </button>
            {equippedTitle && (
              <span className="text-xs text-amber-300/95 font-medium whitespace-nowrap">
                「{equippedTitle}」
              </span>
            )}
          </div>
          <span className="text-[11px] sm:text-xs text-slate-400">
            本地前 10 名最高积分
          </span>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-y-auto tactical-scroll p-3 sm:p-5">
          {entries.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              暂无无尽模式战绩，前往「边境无尽裂隙」挑战并留下第一条纪录吧！
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-700 text-xs text-slate-400">
                    <th className="py-2 pr-3 font-medium whitespace-nowrap">排名</th>
                    <th className="py-2 pr-3 font-medium whitespace-nowrap">署名</th>
                    <th className="py-2 pr-3 font-medium text-right whitespace-nowrap">积分</th>
                    <th className="py-2 pr-3 font-medium text-right whitespace-nowrap">波次</th>
                    <th className="py-2 pr-3 font-medium text-right whitespace-nowrap">击杀</th>
                    <th className="py-2 pr-3 font-medium text-right whitespace-nowrap">精英</th>
                    <th className="py-2 pr-3 font-medium text-right whitespace-nowrap">结晶</th>
                    <th className="py-2 pr-3 font-medium text-right whitespace-nowrap">反应</th>
                    <th className="py-2 pr-3 font-medium text-right whitespace-nowrap">强化</th>
                    <th className="py-2 text-right font-medium whitespace-nowrap">用时</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/90 text-xs font-mono tabular-nums">
                  {entries.map((item, idx) => {
                    const isHighlighted = highlightEntryId && item.id === highlightEntryId;
                    return (
                      <tr
                        key={item.id}
                        className={isHighlighted ? 'bg-amber-500/12' : 'hover:bg-slate-800/35'}
                      >
                        <td
                          className={`py-2.5 pr-3 font-bold ${
                            idx === 0
                              ? 'text-amber-300'
                              : idx === 1
                              ? 'text-slate-200'
                              : idx === 2
                              ? 'text-orange-300'
                              : 'text-slate-400'
                          }`}
                        >
                          #{idx + 1}
                        </td>
                        <td className="py-2.5 pr-3 font-sans text-slate-100 whitespace-nowrap">
                          {item.playerName}
                          {item.playerTitle && (
                            <span className="ml-1.5 text-[11px] text-amber-300/90">
                              「{item.playerTitle}」
                            </span>
                          )}
                          {isHighlighted && (
                            <span className="ml-2 text-[11px] font-medium text-emerald-300">
                              本次
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-bold text-amber-300">
                          {item.score.toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-slate-100">
                          W{item.wave}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-slate-300">
                          {item.kills}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-rose-300 font-semibold">
                          {item.eliteKills ?? 0}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-cyan-300 font-semibold">
                          {item.arcaneCrystals ?? 0}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-purple-300">
                          {item.reactions}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-emerald-300">
                          {item.buffCount}
                        </td>
                        <td className="py-2.5 text-right text-slate-400">
                          {formatTime(item.elapsedSeconds)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-slate-800 bg-[#0d141f] shrink-0">
          <button
            onClick={onClearBoard}
            disabled={entries.length === 0}
            className={`inline-flex items-center gap-1.5 text-xs transition-colors ${
              entries.length === 0
                ? 'text-slate-600 cursor-not-allowed'
                : 'text-slate-400 hover:text-red-300'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            清空榜单
          </button>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium bg-slate-800 text-slate-200 hover:bg-slate-700 rounded-lg transition-colors"
          >
            返回
          </button>
        </div>
      </div>
    </div>
  );
}
