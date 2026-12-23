import { useState } from 'react';
import { ArrowLeft, Award, BookOpen, Infinity as InfinityIcon, Lock, Play, SlidersHorizontal, Star, Trophy, Volume2, VolumeX } from 'lucide-react';
import {
  ALL_CAMPAIGN_STAGES,
  CHAPTER_1_STAGES,
  CHAPTER_2_STAGES,
  CHAPTER_3_STAGES,
  ENDLESS_MILESTONES,
  ENDLESS_STAGE,
  ENEMIES,
  MAX_OPERATOR_LEVEL,
  OPERATORS,
  TILE_FEATURE_META,
  getShardTrainCost,
  getUpgradeCost,
} from '../game/data';
import { isStageUnlocked } from '../game/storage';
import { SaveProgress, StageDef } from '../game/types';
import { EncyclopediaTab } from './EncyclopediaModal';
import { DailyBountyPanel } from './DailyBountyPanel';
import chapter1Banner from '../assets/images/chapter_1_banner_1797853464003.jpg';
import chapter2Banner from '../assets/images/chapter_2_banner_1797853463113.jpg';
import chapter3Banner from '../assets/images/chapter_3_banner_1797853463322.jpg';
import endlessRiftBanner from '../assets/images/endless_rift_banner_1797853465274.jpg';

interface StageSelectViewProps {
  save: SaveProgress;
  onSelectStage: (stage: StageDef) => void;
  onBackTitle: () => void;
  onOpenEncyclopedia: (tab?: EncyclopediaTab) => void;
  onOpenLeaderboard: () => void;
  onOpenAudioSettings: () => void;
  onToggleMute: () => void;
  onClaimBounty: (taskId: string) => void;
}

const THEME_ACCENTS: Record<StageDef['theme'], string> = {
  outpost: '#38BDF8',
  forest: '#34D399',
  rift: '#C084FC',
  bridge: '#60A5FA',
  volcano: '#F97316',
  glacier: '#67E8F9',
  storm: '#A855F7',
  citadel: '#818CF8',
  abyss: '#FBBF24',
};

const CHAPTER_META: Record<
  1 | 2 | 3,
  {
    title: string;
    subtitle: string;
    banner: string;
    fallbackGrad: string;
    accent: string;
  }
> = {
  1: {
    title: '第一章 · 边境裂隙',
    subtitle: '六路防线守卫哨站、林地与跨谷裂隙铁桥，直面飞翼魔物与熔核巨像',
    banner: chapter1Banner,
    fallbackGrad: 'linear-gradient(120deg, #102436 0%, #1d2b3a 60%, #2a1834 100%)',
    accent: '#38BDF8',
  },
  2: {
    title: '第二章 · 雷霜穹顶',
    subtitle: '全图极寒每秒扣除未庇护干员生命，需围绕「赤焰」3×3 部署抵御严寒与冰霜飞翼',
    banner: chapter2Banner,
    fallbackGrad: 'linear-gradient(120deg, #0d2536 0%, #1e1938 60%, #2e1240 100%)',
    accent: '#67E8F9',
  },
  3: {
    title: '第三章 · 焚星熔狱',
    subtitle: '全图炽热每秒灼伤未降温干员，需围绕「霜语」3×3 部署抗衡炎龙与焚星主宰',
    banner: chapter3Banner,
    fallbackGrad: 'linear-gradient(120deg, #2b1313 0%, #22141c 55%, #3a1f0b 100%)',
    accent: '#FBBF24',
  },
};

export function StageSelectView({
  save,
  onSelectStage,
  onBackTitle,
  onOpenEncyclopedia,
  onOpenLeaderboard,
  onOpenAudioSettings,
  onToggleMute,
  onClaimBounty,
}: StageSelectViewProps) {
  const [chapter, setChapter] = useState<1 | 2 | 3>(() => {
    try {
      const saved = sessionStorage.getItem('ef_stage_chapter');
      if (saved === '2') return 2;
      if (saved === '3') return 3;
    } catch {
      // ignore storage errors
    }
    return 1;
  });
  const selectChapter = (ch: 1 | 2 | 3) => {
    setChapter(ch);
    try {
      sessionStorage.setItem('ef_stage_chapter', String(ch));
    } catch {
      // ignore storage errors
    }
  };
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const allIds = ALL_CAMPAIGN_STAGES.map((s) => s.id);
  const upgradableCount = OPERATORS.filter((op) => {
    const lv = save.operatorLevels[op.id] ?? 1;
    if (lv >= MAX_OPERATOR_LEVEL) return false;
    const c = getUpgradeCost(lv);
    return (
      (save.gold >= c.gold && save.xp >= c.xp && save.shards >= c.shards) ||
      save.shards >= getShardTrainCost(lv)
    );
  }).length;
  const visibleStages =
    chapter === 1 ? CHAPTER_1_STAGES : chapter === 2 ? CHAPTER_2_STAGES : CHAPTER_3_STAGES;
  const totalStars = ALL_CAMPAIGN_STAGES.reduce((sum, s) => sum + (save.stageStars[s.id] ?? 0), 0);
  const maxStars = ALL_CAMPAIGN_STAGES.length * 3;
  const ch1Stars = CHAPTER_1_STAGES.reduce((sum, s) => sum + (save.stageStars[s.id] ?? 0), 0);
  const ch2Stars = CHAPTER_2_STAGES.reduce((sum, s) => sum + (save.stageStars[s.id] ?? 0), 0);
  const ch3Stars = CHAPTER_3_STAGES.reduce((sum, s) => sum + (save.stageStars[s.id] ?? 0), 0);
  const chapterMeta = CHAPTER_META[chapter];
  const bestRun = save.endlessLeaderboard[0] ?? null;
  const bestWave = save.endlessLeaderboard.reduce((m, r) => Math.max(m, r.wave), 0);

  return (
    <div className="relative flex flex-col w-full h-full bg-[#0f1620] text-slate-100 overflow-hidden">
      {/* Subtle grid background */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Top Bar */}
      <header className="relative z-10 flex items-center justify-between gap-2 sm:gap-6 px-3 sm:px-6 py-2 sm:py-3.5 [@media(max-height:500px)]:py-1.5 border-b border-slate-800 bg-[#0d131c]/90 overflow-x-auto tactical-scroll shrink-0">
        <div className="flex items-center gap-2 sm:gap-4 min-w-0 shrink-0">
          <button
            onClick={onBackTitle}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            返回
          </button>
          <span className="text-sm sm:text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            {chapterMeta.title}
          </span>
        </div>

        <div className="hidden lg:flex items-center gap-3 text-xs text-slate-300 font-mono tabular-nums whitespace-nowrap shrink-0">
          <span>星数 {totalStars}/{maxStars}</span>
          <span className="text-slate-600">·</span>
          <span>金币 {save.gold}</span>
          <span className="text-slate-600">·</span>
          <span>经验 {save.xp}</span>
          <span className="text-slate-600">·</span>
          <span className="text-sky-300">晶石 {save.crystals}</span>
          <span className="text-slate-600">·</span>
          <span className="text-emerald-300">稀有 {save.rareMaterials}</span>
          {save.shards > 0 && (
            <>
              <span className="text-slate-600">·</span>
              <span>碎片 {save.shards}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={() => onOpenEncyclopedia('profile')}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-medium text-amber-200 bg-slate-800/90 hover:bg-slate-700 border border-amber-400/35 rounded-lg transition-colors whitespace-nowrap shrink-0 font-mono tabular-nums"
          >
            <Award className="w-3.5 h-3.5 text-amber-300" />
            <span className="font-sans">徽章</span>
            <span>
              {save.unlockedAchievements.length}/{ENDLESS_MILESTONES.length}
            </span>
          </button>
          <button
            onClick={() => onOpenEncyclopedia('operators')}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-medium text-slate-950 bg-slate-100 hover:bg-white rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" />
            干员升级与图鉴
            {upgradableCount > 0 && (
              <span className="px-1 py-0.5 text-[10px] font-mono font-bold bg-amber-500 text-slate-950 rounded leading-none">
                {upgradableCount}
              </span>
            )}
          </button>
          <button
            onClick={onOpenAudioSettings}
            className="p-1.5 sm:p-2 text-amber-300 hover:text-amber-200 hover:bg-slate-800 rounded-lg transition-colors"
            aria-label="音频设置"
            title="音频设置"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleMute}
            className="p-1.5 sm:p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
            aria-label={save.audio.masterMuted ? '取消总静音' : '总静音'}
            title={save.audio.masterMuted ? '取消总静音' : '一键总静音'}
          >
            {save.audio.masterMuted ? <VolumeX className="w-4 h-4 text-red-300" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Compact mobile resource strip (< lg) */}
      <div className="relative z-10 lg:hidden flex items-center justify-center gap-3 px-3 py-1.5 border-b border-slate-800/80 bg-[#0d131c]/75 text-[11px] font-mono tabular-nums text-slate-300 whitespace-nowrap overflow-x-auto shrink-0">
        <span>星 {totalStars}/{maxStars}</span>
        <span className="text-slate-600">·</span>
        <span className="text-amber-300">金 {save.gold}</span>
        <span className="text-slate-600">·</span>
        <span className="text-emerald-300">经 {save.xp}</span>
        <span className="text-slate-600">·</span>
        <span className="text-sky-300">晶 {save.crystals}</span>
        <span className="text-slate-600">·</span>
        <span className="text-emerald-300">稀 {save.rareMaterials}</span>
        {save.shards > 0 && (
          <>
            <span className="text-slate-600">·</span>
            <span className="text-purple-300">碎 {save.shards}</span>
          </>
        )}
      </div>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex flex-col justify-start lg:justify-center px-3 sm:px-6 py-3 sm:py-6 [@media(max-height:500px)]:py-2 overflow-y-auto tactical-scroll max-w-[1380px] w-full mx-auto">
        {/* Chapter Key Art Banner with Tabs */}
        <section
          className="relative mb-3 sm:mb-5 [@media(max-height:500px)]:mb-2 rounded-xl border border-slate-700/80 overflow-hidden shrink-0"
          style={{ background: chapterMeta.fallbackGrad }}
        >
          {!failedImages[chapterMeta.banner] && (
            <img
              src={chapterMeta.banner}
              alt={chapterMeta.title}
              referrerPolicy="no-referrer"
              onError={() =>
                setFailedImages((prev) => ({ ...prev, [chapterMeta.banner]: true }))
              }
              className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0b1019]/92 via-[#0b1019]/70 to-[#0b1019]/35" />

          <div className="relative z-10 p-3 sm:p-5 [@media(max-height:500px)]:p-2.5 flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-4 min-h-[76px] sm:min-h-[124px] [@media(max-height:500px)]:min-h-0">
            <div className="min-w-0">
              <div
                className="text-[10px] sm:text-xs font-mono font-semibold tracking-wider uppercase"
                style={{ color: chapterMeta.accent }}
              >
                CHAPTER 0{chapter} · 5 关卡 · 总星 {totalStars}/{maxStars}
              </div>
              <h1 className="text-lg sm:text-2xl [@media(max-height:500px)]:text-base font-bold text-slate-50 mt-0.5" style={{ textWrap: 'balance' }}>
                {chapterMeta.title}
              </h1>
              <p className="text-[11px] sm:text-sm [@media(max-height:500px)]:hidden text-slate-200/90 mt-1 max-w-xl">
                {chapterMeta.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0c121c]/85 border border-slate-700/90 text-[11px] sm:text-xs">
                <button
                  onClick={() => selectChapter(1)}
                  className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                    chapter === 1
                      ? 'bg-slate-100 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  一 ({ch1Stars}/15)
                </button>
                <button
                  onClick={() => selectChapter(2)}
                  className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                    chapter === 2
                      ? 'bg-sky-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  二 ({ch2Stars}/15)
                </button>
                <button
                  onClick={() => selectChapter(3)}
                  className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                    chapter === 3
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  三 ({ch3Stars}/15)
                </button>
              </div>
              <button
                onClick={() => onOpenEncyclopedia('reactions')}
                className="text-[11px] sm:text-xs text-slate-200 hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap"
              >
                反应表
              </button>
            </div>
          </div>
        </section>

        {/* 5-Stage Responsive Grid (1-col portrait phone, 2-3-col tablet/landscape phone, 5-col desktop) */}
        <div className="grid grid-cols-1 min-[520px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4 shrink-0">
          {visibleStages.map((stage) => {
            const globalIdx = ALL_CAMPAIGN_STAGES.findIndex((s) => s.id === stage.id);
            const unlocked = isStageUnlocked(globalIdx, save.stageStars, allIds);
            const stars = save.stageStars[stage.id] ?? 0;
            const accent = THEME_ACCENTS[stage.theme];
            const prevStage = globalIdx > 0 ? ALL_CAMPAIGN_STAGES[globalIdx - 1] : null;
            const featureNames = stage.tileFeatures
              ? Array.from(new Set(stage.tileFeatures.map((t) => TILE_FEATURE_META[t.type].name)))
              : [];

            return (
              <button
                key={stage.id}
                onClick={() => unlocked && onSelectStage(stage)}
                disabled={!unlocked}
                className={`group relative flex flex-col text-left p-2.5 sm:p-4 [@media(max-height:500px)]:p-2.5 rounded-xl border transition-all duration-150 ${
                  unlocked
                    ? 'bg-[#172130] border-slate-700/80 hover:border-slate-400 hover:-translate-y-0.5'
                    : 'bg-[#121923] border-slate-800 opacity-65 cursor-not-allowed'
                }`}
              >
                {/* Top Row: Code + Stars */}
                <div className="flex items-center justify-between gap-1 w-full mb-1.5 sm:mb-3 [@media(max-height:500px)]:mb-1">
                  <span
                    className="font-mono text-xs sm:text-base [@media(max-height:500px)]:text-xs font-bold tabular-nums"
                    style={{ color: unlocked ? accent : '#64748B' }}
                  >
                    {stage.code}
                  </span>
                  <div className="flex items-center gap-0.5" aria-label={`星级 ${stars}`}>
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${
                          s <= stars
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Title & Subtitle */}
                <h2 className="text-xs sm:text-base [@media(max-height:500px)]:text-xs font-bold text-slate-100 leading-snug truncate w-full">
                  {stage.name}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 sm:mt-1 leading-relaxed min-h-[28px] sm:min-h-[34px] [@media(max-height:500px)]:hidden">
                  {stage.subtitle}
                </p>

                {/* Metadata strip (unboxed) */}
                <div className="mt-1.5 sm:mt-3 pt-1.5 sm:pt-3 [@media(max-height:500px)]:mt-1 [@media(max-height:500px)]:pt-1 border-t border-slate-700/50 space-y-0.5 sm:space-y-1 text-[10px] sm:text-xs text-slate-300 w-full">
                  <div className="font-mono tabular-nums text-slate-300">
                    6路 · {stage.waves.length}波 · {stage.initialDp}费
                  </div>
                  <div className="text-slate-400 truncate [@media(max-height:500px)]:hidden">
                    敌人：{stage.mainEnemies.map((id) => ENEMIES[id].name).join('、')}
                  </div>
                  {(featureNames.length > 0 ||
                    stage.hazard ||
                    (stage.blockedCells && stage.blockedCells.length > 0) ||
                    stage.chapter === 2 ||
                    stage.chapter === 3) && (
                    <div className="text-sky-300/90 truncate text-[10px] sm:text-[11px]">
                      {[
                        ...(stage.chapter === 2 ? ['极寒·赤焰庇护'] : []),
                        ...(stage.chapter === 3 ? ['炽热·霜语庇护'] : []),
                        ...(stage.blockedCells && stage.blockedCells.length > 0 ? ['裂谷禁部署'] : []),
                        ...(stage.hazard ? [stage.hazard.label] : []),
                        ...featureNames,
                      ].join(' · ')}
                    </div>
                  )}
                  <div className="text-amber-300/90 font-mono tabular-nums text-[10px] sm:text-[11px] truncate">
                    {stage.reward.gold}金 · {stage.reward.xp}经
                    {stage.reward.shards > 0 ? ` · 碎×${stage.reward.shards}` : ''}
                  </div>
                </div>

                {/* Action indicator */}
                <div className="mt-2 sm:mt-3.5 pt-1 sm:pt-2 [@media(max-height:500px)]:mt-1.5 [@media(max-height:500px)]:pt-0.5 flex items-center justify-between w-full text-[11px] sm:text-xs font-medium">
                  {unlocked ? (
                    <span className="inline-flex items-center gap-1 text-slate-200 group-hover:text-white">
                      <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current" />
                      {stars > 0 ? '再战' : '进入'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Lock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      需{prevStage?.code}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Daily Tactical Bounties Panel */}
        <div className="mt-3 sm:mt-4 [@media(max-height:500px)]:mt-2 shrink-0">
          <DailyBountyPanel
            dailyBounties={save.dailyBounties}
            rareMaterials={save.rareMaterials}
            onClaim={onClaimBounty}
            variant="stage"
          />
        </div>

        {/* Endless Mode Banner Card with Generated Key Art */}
        <section
          className="relative mt-3 sm:mt-4 [@media(max-height:500px)]:mt-2 rounded-xl border border-purple-400/45 overflow-hidden shrink-0"
          style={{
            background: 'linear-gradient(120deg, #1b122e 0%, #151428 55%, #2b1433 100%)',
          }}
        >
          {!failedImages[endlessRiftBanner] && (
            <img
              src={endlessRiftBanner}
              alt="边境无尽裂隙"
              referrerPolicy="no-referrer"
              onError={() =>
                setFailedImages((prev) => ({
                  ...prev,
                  [endlessRiftBanner]: true,
                }))
              }
              className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0e0b1a]/94 via-[#0e0b1a]/72 to-[#0e0b1a]/40" />

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 p-3 sm:p-5 [@media(max-height:500px)]:p-2.5">
          <div className="space-y-1 [@media(max-height:500px)]:space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <InfinityIcon className="w-4 h-4 sm:w-5 sm:h-5 text-purple-300 shrink-0" />
              <h2 className="text-sm sm:text-lg font-bold text-slate-100 whitespace-nowrap">
                边境无尽裂隙
              </h2>
            </div>
            <p className="text-xs [@media(max-height:500px)]:hidden text-slate-200/90 leading-relaxed max-w-2xl">
              无上限波次递增 · 每肃清一波可三选一叠加临时战场强化 · 每 5 波轮换迎战强化版熔核巨像、雷暴主宰与焚星主宰，记录个人最高积分排名。
            </p>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] sm:text-xs font-mono tabular-nums text-slate-300 pt-0.5">
              <span>
                最高分{' '}
                <strong className="text-amber-300">
                  {bestRun ? bestRun.score.toLocaleString() : '—'}
                </strong>
              </span>
              <span className="text-slate-600">·</span>
              <span>
                波次{' '}
                <strong className="text-purple-300">
                  {bestWave > 0 ? `W${bestWave}` : '—'}
                </strong>
              </span>
              <span className="text-slate-600 [@media(max-height:500px)]:hidden">·</span>
              <span className="[@media(max-height:500px)]:hidden">
                当前署名 {save.commanderName}
                {save.equippedTitle ? (
                  <strong className="ml-1 text-amber-300 font-sans font-medium">
                    「{save.equippedTitle}」
                  </strong>
                ) : null}
              </span>
              <span className="text-slate-600">·</span>
              <span>
                徽章{' '}
                <strong className="text-sky-300">
                  {save.unlockedAchievements.length}/{ENDLESS_MILESTONES.length}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onOpenLeaderboard}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2.5 text-[11px] sm:text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
              积分排名
            </button>
            <button
              onClick={() => onSelectStage(ENDLESS_STAGE)}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-1.5 sm:py-2.5 text-[11px] sm:text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              进入无尽模式
            </button>
          </div>
          </div>
        </section>
      </main>
    </div>
  );
}
