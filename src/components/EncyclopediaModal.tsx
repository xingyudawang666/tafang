import { useEffect, useState } from 'react';
import { X, ArrowUpCircle, Gem, Check, Sparkles } from 'lucide-react';
import {
  ELEMENT_META,
  ELEMENTAL_RESONANCES,
  ENDLESS_MILESTONES,
  ENEMIES,
  MAX_OPERATOR_LEVEL,
  OPERATORS,
  OPERATOR_BY_ID,
  REACTION_LIST,
  TACTICAL_BONDS,
  getMilestoneProgress,
  getScaledOperatorStats,
  getShardTrainCost,
  getUpgradeCost,
} from '../game/data';
import { AuraElement, EnemyArchetype, MilestoneTier, SaveProgress } from '../game/types';
import { BadgeEmblem } from './BadgeEmblem';
import { ElementGlyph, OperatorEmblem } from './OperatorIcon';
import { PixelSprite } from './PixelSprite';
import { getPixelSpriteSpec } from '../game/pixelSprites';
import { sound } from '../game/sound';
import { GoldenBurstEvent, GoldenCelebrationOverlay } from './GoldenCelebrationOverlay';

export type EncyclopediaTab = 'operators' | 'bonds' | 'reactions' | 'enemies' | 'profile';

interface EncyclopediaModalProps {
  save: SaveProgress;
  initialTab?: EncyclopediaTab;
  onUpgradeOperator?: (opId: string, mode?: 'normal' | 'shard') => void;
  onEquipTitle?: (title: string | null) => void;
  onExchangeCrystals?: () => void;
  onClose: () => void;
}

const TIER_LABEL: Record<MilestoneTier, string> = {
  bronze: '青铜',
  silver: '白银',
  gold: '黄金',
  mythic: '传说',
};

const ENEMY_ORDER: EnemyArchetype[] = [
  'grunt',
  'runner',
  'bomber',
  'splitter',
  'mini_slime',
  'shielder',
  'heavy',
  'caster',
  'cryo_archer',
  'healer',
  'wraith',
  'storm_weaver',
  'breaker',
  'glacier_colossus',
  'pyro_imp',
  'hydro_siren',
  'anemo_harpy',
  'sky_scout',
  'frost_gargoyle',
  'pyro_drake',
  'geo_sentinel',
  'ember_knight',
  'pyro_grenadier',
  'cryo_mortar',
  'electro_sniper',
  'boss_molten',
  'boss_tempest',
  'boss_starforge',
];

type EnemyFilter = 'all' | 'boss' | AuraElement;

const ENEMY_FILTERS: Array<{ id: EnemyFilter; label: string }> = [
  { id: 'all', label: '全部 (28)' },
  { id: 'pyro', label: '火' },
  { id: 'hydro', label: '水' },
  { id: 'cryo', label: '冰' },
  { id: 'electro', label: '雷' },
  { id: 'anemo', label: '风' },
  { id: 'geo', label: '岩' },
  { id: 'boss', label: '首领' },
];

export function EncyclopediaModal({
  save,
  initialTab = 'operators',
  onUpgradeOperator,
  onEquipTitle,
  onExchangeCrystals,
  onClose,
}: EncyclopediaModalProps) {
  const [tab, setTab] = useState<EncyclopediaTab>(initialTab);
  const [enemyFilter, setEnemyFilter] = useState<EnemyFilter>('all');
  const [previewEnemyId, setPreviewEnemyId] = useState<EnemyArchetype | null>(null);
  const [selectedPair, setSelectedPair] = useState<[string, string]>(['chiyan', 'mingxian']);
  const [goldenEvent, setGoldenEvent] = useState<GoldenBurstEvent | null>(null);
  const [highlightedCardId, setHighlightedCardId] = useState<string | null>(null);

  const triggerCollectionBurst = (
    rarity: 'common' | 'rare' | 'epic' | 'boss',
    accent?: string,
    cardId?: string
  ) => {
    sound.unlock();
    sound.playCollectionReveal(rarity);
    if (rarity === 'boss' || rarity === 'epic') {
      sound.playGoldenBurst(rarity === 'boss' ? 'epic' : 'normal');
    }
    setGoldenEvent({
      id: `col_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      mode: 'collection',
      tier: rarity === 'boss' ? 'mythic' : rarity === 'epic' ? 'gold' : 'silver',
      accent,
    });
    if (cardId) {
      setHighlightedCardId(cardId);
      window.setTimeout(() => {
        setHighlightedCardId((cur) => (cur === cardId ? null : cur));
      }, 820);
    }
  };

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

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

  const unlockedCount = save.unlockedAchievements.length;
  const filteredEnemies = ENEMY_ORDER.filter((id) => {
    const en = ENEMIES[id];
    if (enemyFilter === 'all') return true;
    if (enemyFilter === 'boss') return en.isBoss;
    return en.element === enemyFilter;
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-2 sm:p-4 [@media(max-height:500px)]:p-1.5 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="战术资料与游戏档案"
      onClick={onClose}
    >
      <GoldenCelebrationOverlay
        event={goldenEvent}
        onComplete={() => setGoldenEvent(null)}
      />
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex flex-col w-full max-w-5xl max-h-[92dvh] h-[90dvh] [@media(max-height:500px)]:h-[96dvh] [@media(max-height:500px)]:max-h-[96dvh] bg-[#111926] border border-slate-700/80 rounded-xl shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-5 py-2 sm:py-3 [@media(max-height:500px)]:py-1.5 border-b border-slate-800 bg-[#0d141f] shrink-0">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
            <h2 className="hidden sm:block [@media(max-height:500px)]:hidden text-base lg:text-lg font-bold text-slate-100 whitespace-nowrap shrink-0">
              档案与干员整备
            </h2>
            <div className="flex items-center gap-1 p-1 bg-[#0b1119] border border-slate-800 rounded-lg overflow-x-auto tactical-scroll max-w-full">
              <button
                onClick={() => setTab('profile')}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'profile'
                    ? 'bg-slate-200 text-slate-900'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                档案徽章 ({unlockedCount}/{ENDLESS_MILESTONES.length})
              </button>
              <button
                onClick={() => setTab('operators')}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'operators'
                    ? 'bg-slate-200 text-slate-900'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                干员整备
              </button>
              <button
                onClick={() => setTab('bonds')}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'bonds'
                    ? 'bg-amber-300 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                共鸣羁绊
              </button>
              <button
                onClick={() => setTab('reactions')}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'reactions'
                    ? 'bg-slate-200 text-slate-900'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                元素反应
              </button>
              <button
                onClick={() => setTab('enemies')}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'enemies'
                    ? 'bg-slate-200 text-slate-900'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                敌方图鉴
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-[11px] sm:text-xs text-slate-300 font-mono tabular-nums whitespace-nowrap">
              <span className="text-cyan-300">晶 {save.crystals}</span>
              <span className="text-slate-600">·</span>
              <span className="text-amber-300">金 {save.gold}</span>
              <span className="text-slate-600">·</span>
              <span className="text-emerald-300">经 {save.xp}</span>
              <span className="text-slate-600">·</span>
              <span className="text-purple-300">碎 {save.shards}</span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 sm:p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
              aria-label="关闭"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto tactical-scroll p-3 sm:p-5 [@media(max-height:500px)]:p-2.5">
          {tab === 'profile' && (
            <div className="space-y-5">
              {/* Commander Profile Card */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 bg-[#182230] border border-slate-700/70 rounded-xl">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-lg font-bold text-slate-100">{save.commanderName}</span>
                    {save.equippedTitle ? (
                      <span className="text-xs font-semibold text-amber-300">
                        「{save.equippedTitle}」
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">未佩戴称号</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-300">
                    <span>最高波次 W{save.endlessStats.bestWave}</span>
                    <span className="text-slate-600">·</span>
                    <span>最高积分 {save.endlessStats.bestScore.toLocaleString()}</span>
                    <span className="text-slate-600">·</span>
                    <span>总挑战 {save.endlessStats.totalRuns} 次</span>
                    <span className="text-slate-600">·</span>
                    <span>累计反应 {save.endlessStats.totalReactions}</span>
                    <span className="text-slate-600">·</span>
                    <span>累计破盾 {save.endlessStats.totalShieldsBroken}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-[11px] text-slate-400 font-sans">当前晶石</div>
                    <div className="text-base font-bold text-cyan-300 flex items-center justify-end gap-1">
                      <Gem className="w-4 h-4" />
                      {save.crystals}
                    </div>
                  </div>
                  {onExchangeCrystals && (
                    <button
                      onClick={onExchangeCrystals}
                      disabled={save.crystals < 50}
                      className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        save.crystals >= 50
                          ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                      title="消耗 50 晶石兑换 300 金币、180 经验与 1 碎片"
                    >
                      50晶石换补给
                    </button>
                  )}
                </div>
              </div>

              {/* Badges Grid */}
              <div>
                <div className="flex items-baseline justify-between mb-3">
                  <h3 className="text-sm font-bold text-slate-100">档案成就徽章（战役章节 & 无尽裂隙）</h3>
                  <span className="text-xs text-slate-400 font-mono tabular-nums">
                    已解锁 {unlockedCount} / {ENDLESS_MILESTONES.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {ENDLESS_MILESTONES.map((badge) => {
                    const unlocked = save.unlockedAchievements.includes(badge.id);
                    const current = Math.min(
                      badge.target,
                      getMilestoneProgress(badge, save.endlessStats, save.stageStars)
                    );
                    const pct = Math.min(100, Math.round((current / badge.target) * 100));
                    const isEquipped = save.equippedTitle === badge.titleReward;

                    return (
                      <div
                        key={badge.id}
                        onClick={() => {
                          if (!unlocked) return;
                          triggerCollectionBurst(
                            badge.tier === 'mythic'
                              ? 'boss'
                              : badge.tier === 'gold'
                              ? 'epic'
                              : badge.tier === 'silver'
                              ? 'rare'
                              : 'common',
                            badge.accent,
                            badge.id
                          );
                        }}
                        className={`relative overflow-hidden flex items-start gap-3.5 p-3.5 rounded-xl border transition-colors ${
                          unlocked
                            ? 'bg-[#192331] border-amber-400/45 cursor-pointer hover:border-amber-300/80'
                            : 'bg-[#141c27] border-slate-800 opacity-85'
                        }`}
                      >
                        {highlightedCardId === badge.id && (
                          <div
                            aria-hidden="true"
                            className="collection-card-glow pointer-events-none absolute inset-y-0 left-0 w-28"
                            style={{
                              background:
                                'linear-gradient(90deg, transparent 0%, rgba(251,191,36,0.35) 45%, rgba(254,249,195,0.48) 55%, transparent 100%)',
                            }}
                          />
                        )}
                        <BadgeEmblem badge={badge} unlocked={unlocked} className="w-14 h-14 shrink-0 relative z-10" />

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="text-sm font-bold truncate"
                                style={{ color: unlocked ? badge.accent : '#CBD5E1' }}
                              >
                                {badge.name}
                              </span>
                              <span className="text-[11px] text-slate-400 whitespace-nowrap">
                                · {TIER_LABEL[badge.tier]}
                              </span>
                            </div>
                            <span className="text-[11px] font-mono tabular-nums text-cyan-300 whitespace-nowrap shrink-0">
                              +{badge.crystalReward} 晶石
                            </span>
                          </div>

                          <p className="text-xs text-slate-300 leading-relaxed">{badge.desc}</p>

                          {/* Progress Bar */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                              <span className="text-slate-400">
                                进度 {current.toLocaleString()} / {badge.target.toLocaleString()}
                              </span>
                              <span className={unlocked ? 'text-emerald-300 font-semibold' : 'text-slate-400'}>
                                {unlocked ? '已达成' : `${pct}%`}
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-900 rounded-sm overflow-hidden">
                              <div
                                className="h-full transition-[width] duration-200"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: unlocked ? badge.accent : '#64748B',
                                }}
                              />
                            </div>
                          </div>

                          {/* Title Reward & Equip Action */}
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="text-xs text-amber-300/95 truncate">
                              限定称号「{badge.titleReward}」
                            </span>
                            {unlocked && onEquipTitle && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onEquipTitle(isEquipped ? null : badge.titleReward);
                                  if (!isEquipped) {
                                    triggerCollectionBurst(
                                      badge.tier === 'mythic' ? 'boss' : 'epic',
                                      badge.accent,
                                      badge.id
                                    );
                                  }
                                }}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                                  isEquipped
                                    ? 'bg-emerald-900/60 text-emerald-200 border border-emerald-500/50'
                                    : 'bg-slate-200 text-slate-950 hover:bg-white'
                                }`}
                              >
                                {isEquipped && <Check className="w-3 h-3" />}
                                {isEquipped ? '当前佩戴' : '佩戴称号'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
          {tab === 'operators' && (
            <div className="space-y-3">
              {/* Always-visible resource bar for operator upgrades */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#101722] border border-slate-700/70 text-xs">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
                  <span className="text-amber-300 font-semibold">金币 {save.gold}</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-emerald-300 font-semibold">经验 {save.xp}</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-purple-300 font-semibold">碎片 {save.shards}</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-cyan-300 font-semibold">晶石 {save.crystals}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400">
                    每升 1 级：生命/攻击 +7% · 防御/法抗 +5%（上限 Lv.{MAX_OPERATOR_LEVEL}）
                  </span>
                  {onExchangeCrystals && (
                    <button
                      onClick={onExchangeCrystals}
                      disabled={save.crystals < 50}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                        save.crystals >= 50
                          ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                      title="消耗 50 晶石兑换 300 金币、180 经验与 1 碎片"
                    >
                      50晶石换补给
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5">
                {OPERATORS.map((op) => {
                  const lv = save.operatorLevels[op.id] ?? 1;
                  const isMax = lv >= MAX_OPERATOR_LEVEL;
                  const stats = getScaledOperatorStats(op, lv);
                  const nextStats = isMax ? null : getScaledOperatorStats(op, lv + 1);
                  const cost = getUpgradeCost(lv);
                  const shardTrainCost = getShardTrainCost(lv);
                  const canNormalUpgrade =
                    Boolean(onUpgradeOperator) &&
                    !isMax &&
                    save.gold >= cost.gold &&
                    save.xp >= cost.xp &&
                    save.shards >= cost.shards;
                  const canShardTrain =
                    Boolean(onUpgradeOperator) && !isMax && save.shards >= shardTrainCost;

                  const missingParts: string[] = [];
                  if (save.gold < cost.gold) missingParts.push(`缺${cost.gold - save.gold}金`);
                  if (save.xp < cost.xp) missingParts.push(`缺${cost.xp - save.xp}经`);
                  if (cost.shards > 0 && save.shards < cost.shards) {
                    missingParts.push(`缺${cost.shards - save.shards}碎`);
                  }

                  return (
                    <div
                      key={op.id}
                      className="flex flex-col gap-2 p-3 sm:p-3.5 bg-[#192331] border border-slate-700/60 rounded-lg"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative pixel-pedestal flex items-center justify-center w-14 h-14 [@media(max-height:500px)]:w-12 [@media(max-height:500px)]:h-12 rounded-lg border border-slate-600/70 shrink-0">
                            <PixelSprite
                              kind="operator"
                              id={op.id}
                              size={46}
                              altText={op.name}
                              className="[@media(max-height:500px)]:!w-[40px] [@media(max-height:500px)]:!h-[40px]"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-bold text-slate-100 whitespace-nowrap">
                                {op.name}
                              </span>
                              <ElementGlyph element={op.element} />
                              <span
                                className={`px-1.5 py-0.5 rounded text-[11px] font-mono font-bold tabular-nums whitespace-nowrap ${
                                  isMax
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : lv >= 10
                                      ? 'bg-purple-500/20 text-purple-200'
                                      : 'bg-slate-800 text-slate-200'
                                }`}
                              >
                                Lv.{lv}/{MAX_OPERATOR_LEVEL}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              {op.role} · {op.cost}费 · 冷却 {op.deployCd}s · 阻 {op.block} · {op.rangeLabel}
                            </div>
                            {/* Level progress bar */}
                            <div className="w-28 h-1 bg-slate-800 rounded-full overflow-hidden mt-1.5">
                              <div
                                className="h-full transition-[width] duration-200"
                                style={{
                                  width: `${Math.round((lv / MAX_OPERATOR_LEVEL) * 100)}%`,
                                  backgroundColor: op.accent,
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        {onUpgradeOperator && (
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <button
                              onClick={() => onUpgradeOperator(op.id, 'normal')}
                              disabled={!canNormalUpgrade}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                                isMax
                                  ? 'bg-slate-800 text-amber-300/80 cursor-default'
                                  : canNormalUpgrade
                                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                    : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                              }`}
                              title={
                                isMax
                                  ? '已达最高等级'
                                  : missingParts.length > 0
                                    ? missingParts.join(' · ')
                                    : '升级干员属性'
                              }
                            >
                              <ArrowUpCircle className="w-3.5 h-3.5" />
                              {isMax
                                ? '已满级'
                                : `升级 (${cost.gold}金/${cost.xp}经${cost.shards > 0 ? `/${cost.shards}碎` : ''})`}
                            </button>
                            {!isMax && (
                              <div className="flex items-center gap-1.5">
                                {!canNormalUpgrade && missingParts.length > 0 && (
                                  <span className="text-[10px] text-rose-300/85 font-mono">
                                    {missingParts.join(' ')}
                                  </span>
                                )}
                                {save.shards > 0 && (
                                  <button
                                    onClick={() => onUpgradeOperator(op.id, 'shard')}
                                    disabled={!canShardTrain}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded border transition-colors whitespace-nowrap ${
                                      canShardTrain
                                        ? 'bg-purple-500/20 border-purple-400/50 text-purple-200 hover:bg-purple-500/35'
                                        : 'bg-slate-800/70 border-slate-700 text-slate-500 cursor-not-allowed'
                                    }`}
                                    title="消耗碎片直接特训提升 1 级（免金币与经验）"
                                  >
                                    <Sparkles className="w-2.5 h-2.5" />
                                    碎片特训 ({shardTrainCost}碎)
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-5 gap-1.5 py-1.5 border-y border-slate-700/50 text-center font-mono tabular-nums">
                        <div>
                          <div className="text-[10px] text-slate-400">生命</div>
                          <div className="text-xs font-semibold text-slate-100">
                            {stats.hp}
                            {nextStats && (
                              <span className="text-[10px] text-emerald-400 ml-0.5">
                                +{nextStats.hp - stats.hp}
                              </span>
                            )}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">攻击</div>
                          <div className="text-xs font-semibold text-slate-100">
                            {stats.atk}
                            {nextStats && (
                              <span className="text-[10px] text-emerald-400 ml-0.5">
                                +{nextStats.atk - stats.atk}
                              </span>
                            )}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">防御</div>
                          <div className="text-xs font-semibold text-slate-100">
                            {stats.def}
                            {nextStats && (
                              <span className="text-[10px] text-emerald-400 ml-0.5">
                                +{nextStats.def - stats.def}
                              </span>
                            )}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">法抗</div>
                          <div className="text-xs font-semibold text-slate-100">
                            {stats.res}
                            {nextStats && (
                              <span className="text-[10px] text-emerald-400 ml-0.5">
                                +{nextStats.res - stats.res}
                              </span>
                            )}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">攻速</div>
                          <div className="text-xs font-semibold text-slate-100">{op.atkSpeed.toFixed(1)}/s</div>
                        </div>
                      </div>

                      <div className="text-xs text-slate-300 leading-relaxed">
                        <span className="font-semibold text-slate-100">{op.skillName}：</span>
                        {op.skillDesc}
                        <span className="text-slate-500 ml-1 font-mono tabular-nums">
                          （冷却 {op.skillCd}s）
                        </span>
                      </div>

                      {(() => {
                        const linkedBonds = TACTICAL_BONDS.filter((b) => b.members.includes(op.id));
                        const res = ELEMENTAL_RESONANCES.find((r) => r.element === op.element);
                        if (linkedBonds.length === 0 && !res) return null;
                        return (
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-amber-300/90 pt-1.5 border-t border-slate-800/80">
                            {res && <span>共鸣：{res.name}</span>}
                            {linkedBonds.length > 0 && (
                              <span className="text-purple-300">
                                羁绊：{linkedBonds.map((b) => b.name).join(' · ')}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'bonds' && (
            <div className="space-y-6">
              {/* Interactive 8x8 Tactical Synergy Cross-Matrix */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100">
                      干员共鸣与战术羁绊矩阵（8×8）
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      点击任意格子查看组合加成 · 对角线代表同干员重复部署激活元素共鸣 · 金星代表战术羁绊
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" />
                      战术羁绊
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-sky-400 inline-block" />
                      元素共鸣
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto pb-1">
                  <table className="w-full min-w-[540px] border-separate border-spacing-1 text-center">
                    <thead>
                      <tr>
                        <th className="w-20" />
                        {OPERATORS.map((colOp) => (
                          <th key={colOp.id} className="pb-1 font-normal">
                            <div className="flex flex-col items-center gap-1">
                              <OperatorEmblem
                                defId={colOp.id}
                                accent={colOp.accent}
                                className="w-7 h-7"
                              />
                              <span className="text-[11px] text-slate-200 font-medium whitespace-nowrap">
                                {colOp.name}
                              </span>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {OPERATORS.map((rowOp) => (
                        <tr key={rowOp.id}>
                          <th className="pr-2 text-right font-normal">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <span className="text-xs text-slate-200 font-medium whitespace-nowrap">
                                {rowOp.name}
                              </span>
                              <ElementGlyph element={rowOp.element} size="sm" />
                            </div>
                          </th>
                          {OPERATORS.map((colOp) => {
                            const isSelf = rowOp.id === colOp.id;
                            const sharedBonds = isSelf
                              ? []
                              : TACTICAL_BONDS.filter(
                                  (b) =>
                                    b.members.includes(rowOp.id) && b.members.includes(colOp.id)
                                );
                            const sharedRes =
                              rowOp.element !== 'physical' && rowOp.element === colOp.element
                                ? ELEMENTAL_RESONANCES.find((r) => r.element === rowOp.element)
                                : undefined;
                            const hasAny = sharedBonds.length > 0 || Boolean(sharedRes);
                            const isSelected =
                              (selectedPair[0] === rowOp.id && selectedPair[1] === colOp.id) ||
                              (selectedPair[0] === colOp.id && selectedPair[1] === rowOp.id);

                            return (
                              <td key={colOp.id}>
                                <button
                                  onClick={() => setSelectedPair([rowOp.id, colOp.id])}
                                  className={`w-full h-10 rounded-md border flex items-center justify-center gap-1 text-[10px] font-bold transition-all ${
                                    isSelected
                                      ? 'ring-2 ring-white border-white bg-slate-700'
                                      : sharedBonds.length > 0
                                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-200 hover:bg-amber-500/35'
                                      : sharedRes
                                      ? 'bg-sky-500/18 border-sky-400/45 text-sky-200 hover:bg-sky-500/30'
                                      : 'bg-[#151d28] border-slate-800/80 text-slate-600 hover:border-slate-600'
                                  }`}
                                  title={`${rowOp.name} + ${colOp.name}${
                                    sharedBonds.length > 0
                                      ? ` · ${sharedBonds.map((b) => b.name).join('、')}`
                                      : sharedRes
                                      ? ` · ${sharedRes.name}`
                                      : ''
                                  }`}
                                >
                                  {sharedBonds.length > 0 && (
                                    <span className="text-amber-300">★{sharedBonds.length > 1 ? sharedBonds.length : ''}</span>
                                  )}
                                  {sharedRes && (
                                    <span
                                      className="text-[10px]"
                                      style={{ color: sharedRes.accent }}
                                    >
                                      {ELEMENT_META[sharedRes.element].short}
                                    </span>
                                  )}
                                  {!hasAny && <span>—</span>}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Selected Pair Inspector Bar */}
                {(() => {
                  const opA = OPERATOR_BY_ID[selectedPair[0]];
                  const opB = OPERATOR_BY_ID[selectedPair[1]];
                  if (!opA || !opB) return null;
                  const isSelf = opA.id === opB.id;
                  const sharedBonds = isSelf
                    ? []
                    : TACTICAL_BONDS.filter(
                        (b) => b.members.includes(opA.id) && b.members.includes(opB.id)
                      );
                  const sharedRes =
                    opA.element !== 'physical' && opA.element === opB.element
                      ? ELEMENTAL_RESONANCES.find((r) => r.element === opA.element)
                      : undefined;

                  return (
                    <div className="p-3.5 rounded-lg bg-[#182230] border border-slate-700/75 text-xs space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-100">
                          {isSelf ? `${opA.name} ×2（重复部署）` : `${opA.name} + ${opB.name}`}
                        </span>
                        <span className="text-slate-500">·</span>
                        {sharedBonds.length === 0 && !sharedRes ? (
                          <span className="text-slate-400">暂无直接羁绊或同元素共鸣</span>
                        ) : (
                          <span className="text-amber-300">
                            {[
                              ...(sharedRes ? [sharedRes.name] : []),
                              ...sharedBonds.map((b) => b.name),
                            ].join(' · ')}
                          </span>
                        )}
                      </div>
                      {sharedRes && (
                        <div className="text-slate-200 leading-relaxed">
                          <span className="font-semibold" style={{ color: sharedRes.accent }}>
                            {sharedRes.name}：
                          </span>
                          {sharedRes.effectLabel}
                        </div>
                      )}
                      {sharedBonds.map((b) => (
                        <div key={b.id} className="text-slate-200 leading-relaxed">
                          <span className="font-semibold" style={{ color: b.accent }}>
                            {b.name}（{b.members.map((id) => OPERATOR_BY_ID[id]?.name).join(' + ')}）：
                          </span>
                          {b.effectLabel}
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </section>

              {/* 6 Elemental Resonances */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-slate-100">
                  元素共鸣（≥2 同元素上场 · 支持重复部署）
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {ELEMENTAL_RESONANCES.map((res) => (
                    <div
                      key={res.id}
                      className="p-3.5 rounded-lg bg-[#192331] border border-slate-700/60 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <ElementGlyph element={res.element} />
                        <span className="font-bold text-sm" style={{ color: res.accent }}>
                          {res.name}
                        </span>
                      </div>
                      <div className="text-amber-200 font-medium">{res.effectLabel}</div>
                      <p className="text-slate-400 leading-relaxed">{res.desc}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* 6 Tactical Bonds */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-slate-100">战术羁绊组合（同时上场激活）</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {TACTICAL_BONDS.map((bond) => (
                    <div
                      key={bond.id}
                      className="p-3.5 rounded-lg bg-[#192331] border border-slate-700/60 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-sm" style={{ color: bond.accent }}>
                          {bond.name}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {bond.members.map((mId, i) => {
                            const mOp = OPERATOR_BY_ID[mId];
                            if (!mOp) return null;
                            return (
                              <span key={mId} className="inline-flex items-center gap-1 text-slate-200">
                                {i > 0 && <span className="text-slate-500">+</span>}
                                <OperatorEmblem
                                  defId={mOp.id}
                                  accent={mOp.accent}
                                  className="w-5 h-5"
                                />
                                <span>{mOp.name}</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                      <div className="text-emerald-300 font-medium">{bond.effectLabel}</div>
                      <p className="text-slate-400 leading-relaxed">{bond.desc}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {tab === 'reactions' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400 leading-relaxed">
                同一目标最多保留 2 种元素附着，触发反应后消耗对应附着并结算额外倍率与控制效果。
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-700 text-xs text-slate-400">
                      <th className="py-2.5 pr-4 font-medium whitespace-nowrap">反应</th>
                      <th className="py-2.5 pr-4 font-medium whitespace-nowrap">触发组合</th>
                      <th className="py-2.5 pr-4 font-medium">效果（首版初值）</th>
                      <th className="py-2.5 font-medium">策略用途</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-xs">
                    {REACTION_LIST.map((rx) => (
                      <tr key={rx.id} className="hover:bg-slate-800/35">
                        <td className="py-3 pr-4 font-bold whitespace-nowrap" style={{ color: rx.color }}>
                          {rx.name}
                        </td>
                        <td className="py-3 pr-4 text-slate-200 whitespace-nowrap">
                          {rx.comboLabel}
                        </td>
                        <td className="py-3 pr-4 text-slate-200 tabular-nums">{rx.effect}</td>
                        <td className="py-3 text-slate-400">{rx.usage}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pt-3 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 text-xs">
                {(['pyro', 'hydro', 'cryo', 'electro', 'anemo', 'geo'] as const).map((el) => {
                  const m = ELEMENT_META[el];
                  return (
                    <div key={el} className="p-2.5 bg-[#192331] border border-slate-700/50 rounded-md">
                      <div className="flex items-center gap-1.5 font-semibold" style={{ color: m.text }}>
                        <ElementGlyph element={el} />
                        <span>{m.auraLabel}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {el === 'pyro' && '3 秒 · 每秒火伤'}
                        {el === 'hydro' && '4 秒 · 减速 10%'}
                        {el === 'cryo' && '3 秒 · 减速 30%'}
                        {el === 'electro' && '3 秒 · 雷伤 +20%'}
                        {el === 'anemo' && '2 秒 · 扩散附着'}
                        {el === 'geo' && '4 秒 · 结晶护盾'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'enemies' && (
            <div className="space-y-3 sm:space-y-4">
              {/* Interactive Element Filter Tabs */}
              <div className="flex items-center gap-1.5 border-b border-slate-800 pb-2.5 overflow-x-auto tactical-scroll">
                {ENEMY_FILTERS.map((f) => {
                  const active = enemyFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      onClick={() => setEnemyFilter(f.id)}
                      className={`px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-slate-100 text-slate-950 font-semibold'
                          : 'bg-slate-800/75 text-slate-300 hover:text-white hover:bg-slate-700/80'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
                <span className="ml-auto text-[11px] sm:text-xs font-mono text-slate-400 tabular-nums whitespace-nowrap pl-2">
                  {filteredEnemies.length} 种 · 点击查看高清像素全貌
                </span>
              </div>

              {/* Selected Full-Figure Spotlight */}
              {previewEnemyId && (() => {
                const en = ENEMIES[previewEnemyId];
                const spec = getPixelSpriteSpec('enemy', previewEnemyId);
                const accent = en.element ? ELEMENT_META[en.element].color : en.color;
                return (
                  <div className="flex flex-col sm:flex-row items-center gap-3.5 sm:gap-5 p-3 sm:p-4 rounded-xl bg-[#101824] border border-slate-600/80 shadow-inner">
                    <div
                      className="relative pixel-pedestal flex flex-col items-center justify-center rounded-xl border shrink-0 w-[132px] h-[132px] [@media(max-height:500px)]:w-[108px] [@media(max-height:500px)]:h-[108px]"
                      style={{
                        borderColor: `${accent}88`,
                        boxShadow: `inset 0 0 28px ${accent}22`,
                      }}
                    >
                      <PixelSprite
                        kind="enemy"
                        id={previewEnemyId}
                        size={en.isBoss ? 104 : 88}
                        animate
                        altText={en.name}
                        className="[@media(max-height:500px)]:!w-[84px] [@media(max-height:500px)]:!h-[84px]"
                      />
                      <span className="absolute bottom-1 right-1.5 font-mono text-[9.5px] text-slate-400/90 tabular-nums">
                        {spec.w}×{spec.h}px
                      </span>
                    </div>

                    <div className="flex-1 min-w-0 w-full space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <h3 className="text-base sm:text-lg font-bold text-slate-50">{en.name}</h3>
                          {en.element && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold"
                              style={{ backgroundColor: `${accent}25`, color: accent }}
                            >
                              <ElementGlyph element={en.element} size="sm" />
                              {ELEMENT_META[en.element].label}
                            </span>
                          )}
                          <span className="text-xs text-slate-400">
                            {en.category}
                            {en.isFlying ? ' · 飞行(不可阻挡)' : ''}
                            {en.isBoss ? ' · 领主首领' : en.isElite ? ' · 精英单位' : ''}
                          </span>
                        </div>
                        <button
                          onClick={() => setPreviewEnemyId(null)}
                          className="p-1 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 shrink-0"
                          aria-label="收起大图"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-5 gap-2 py-1.5 px-2.5 rounded-lg bg-[#16202e] border border-slate-700/60 text-center font-mono tabular-nums">
                        <div>
                          <div className="text-[10px] text-slate-400">生命</div>
                          <div className="text-xs font-bold text-rose-300">{en.hp}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">护盾</div>
                          <div className="text-xs font-bold text-amber-300">{en.shield || '—'}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">攻击</div>
                          <div className="text-xs font-bold text-slate-100">{en.atk}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">防御/法抗</div>
                          <div className="text-xs font-bold text-slate-100">
                            {en.def}/{en.res}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">移速</div>
                          <div className="text-xs font-bold text-sky-300">{en.speed}</div>
                        </div>
                      </div>

                      {en.skillName && (
                        <div className="text-xs text-slate-200 leading-relaxed">
                          <span className="font-semibold text-amber-300">
                            主动技能「{en.skillName}」：
                          </span>
                          {en.skillDesc}
                        </div>
                      )}
                      <p className="text-xs text-slate-400 leading-relaxed">{en.desc}</p>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                {filteredEnemies.map((id) => {
                  const en = ENEMIES[id];
                  const spec = getPixelSpriteSpec('enemy', id);
                  const accent = en.element ? ELEMENT_META[en.element].color : en.color;
                  const isPreview = previewEnemyId === id;
                  return (
                    <button
                      type="button"
                      key={id}
                      onClick={() => {
                        const opening = !isPreview;
                        setPreviewEnemyId(opening ? id : null);
                        if (opening) {
                          triggerCollectionBurst(
                            en.isBoss ? 'boss' : en.isElite ? 'epic' : 'rare',
                            accent,
                            `enemy_${id}`
                          );
                        }
                      }}
                      className={`relative overflow-hidden text-left flex items-stretch gap-3 p-2.5 sm:p-3 bg-[#192331] border rounded-lg transition-all hover:border-slate-400 ${
                        isPreview
                          ? 'border-amber-400/80 ring-1 ring-amber-400/40 bg-[#1e293b]'
                          : en.isBoss
                          ? 'border-rose-500/50 bg-[#1f1824]'
                          : 'border-slate-700/60'
                      }`}
                    >
                      {highlightedCardId === `enemy_${id}` && (
                        <div
                          aria-hidden="true"
                          className="collection-card-glow pointer-events-none absolute inset-y-0 left-0 w-28"
                          style={{
                            background:
                              'linear-gradient(90deg, transparent 0%, rgba(251,191,36,0.34) 45%, rgba(254,249,195,0.46) 55%, transparent 100%)',
                          }}
                        />
                      )}
                      {/* Full Pixel Art Monster Showcase Pedestal */}
                      <div
                        className="relative pixel-pedestal flex flex-col items-center justify-center rounded-lg border shrink-0 w-[86px] min-h-[86px] sm:w-[98px] sm:min-h-[98px] [@media(max-height:500px)]:w-[78px] [@media(max-height:500px)]:min-h-[78px]"
                        style={{
                          borderColor: `${accent}66`,
                        }}
                      >
                        <PixelSprite
                          kind="enemy"
                          id={id}
                          size={en.isBoss ? 80 : 68}
                          animate={isPreview}
                          altText={en.name}
                          className="[@media(max-height:500px)]:!w-[62px] [@media(max-height:500px)]:!h-[62px]"
                        />
                        <span className="mt-0.5 font-mono text-[9px] text-slate-400/90 tabular-nums leading-none">
                          {spec.w}×{spec.h}
                        </span>
                      </div>

                      {/* Info & Stats */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold text-slate-100 truncate">
                                {en.name}
                              </span>
                              {en.element && <ElementGlyph element={en.element} size="sm" />}
                            </div>
                            <div className="text-[11px] text-slate-400 leading-tight mt-0.5">
                              {en.category}
                              {en.isFlying ? ' · 飞行' : ''}
                              {en.isBoss ? ' · 首领' : en.isElite ? ' · 精英' : ''}
                            </div>
                          </div>
                          <span className="text-[10.5px] text-amber-300 font-mono tabular-nums whitespace-nowrap shrink-0">
                            +{en.reward}费/-{en.leakCost}
                          </span>
                        </div>

                        <div className="grid grid-cols-5 gap-1 py-1 border-y border-slate-700/50 text-center font-mono tabular-nums">
                          <div>
                            <div className="text-[9px] text-slate-400">生命</div>
                            <div className="text-[11px] font-semibold text-slate-100">{en.hp}</div>
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-400">护盾</div>
                            <div className="text-[11px] font-semibold text-amber-300">{en.shield || '—'}</div>
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-400">攻击</div>
                            <div className="text-[11px] font-semibold text-slate-100">{en.atk}</div>
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-400">防/抗</div>
                            <div className="text-[11px] font-semibold text-slate-100">
                              {en.def}/{en.res}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-400">移速</div>
                            <div className="text-[11px] font-semibold text-slate-100">{en.speed}</div>
                          </div>
                        </div>

                        {en.skillName ? (
                          <div className="text-[11px] text-slate-200 leading-snug line-clamp-2">
                            <span className="font-semibold text-amber-300">
                              技能「{en.skillName}」：
                            </span>
                            {en.skillDesc}
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                            {en.desc}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
