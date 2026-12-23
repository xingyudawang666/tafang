import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Infinity as InfinityIcon,
  Lock,
  Play,
  SlidersHorizontal,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ALL_CAMPAIGN_STAGES,
  CHAPTER_1_STAGES,
  CHAPTER_2_STAGES,
  CHAPTER_3_STAGES,
  CHAPTER_4_STAGES,
  ENDLESS_MILESTONES,
  ENDLESS_STAGE,
  ENEMIES,
  MAX_OPERATOR_LEVEL,
  OPERATORS,
  TILE_FEATURE_META,
  generateInfiniteStage,
  getHighestUnlockedInfiniteLevel,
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

type ChapterTab = 1 | 2 | 3 | 4 | 'inf';
const INF_PAGE_SIZE = 10;
const SESSION_CHAPTER_KEY = 'ef_stage_chapter';

const CHAPTER_META: Record<
  ChapterTab,
  {
    shortLabel: string;
    code: string;
    title: string;
    subtitle: string;
    banner: string;
    fallbackGrad: string;
    accent: string;
  }
> = {
  1: {
    shortLabel: '第一章',
    code: 'CHAPTER 01 · 5 关卡',
    title: '第一章 · 边境裂隙',
    subtitle: '六路防线守卫哨站、林地与跨谷裂隙铁桥，直面飞翼魔物与熔核巨像',
    banner: chapter1Banner,
    fallbackGrad: 'linear-gradient(120deg, #102436 0%, #172333 60%, #241930 100%)',
    accent: '#38BDF8',
  },
  2: {
    shortLabel: '第二章',
    code: 'CHAPTER 02 · 5 关卡',
    title: '第二章 · 雷霜穹顶',
    subtitle: '全图极寒每秒扣除未庇护干员生命，围绕「赤焰」3×3 部署抵御严寒与冰霜飞翼',
    banner: chapter2Banner,
    fallbackGrad: 'linear-gradient(120deg, #0d2536 0%, #181a34 60%, #28143b 100%)',
    accent: '#67E8F9',
  },
  3: {
    shortLabel: '第三章',
    code: 'CHAPTER 03 · 5 关卡',
    title: '第三章 · 焚星熔狱',
    subtitle: '全图炽热每秒灼伤未降温干员，围绕「霜语」3×3 部署抗衡炎龙与焚星主宰',
    banner: chapter3Banner,
    fallbackGrad: 'linear-gradient(120deg, #2b1514 0%, #1f141d 55%, #351f0e 100%)',
    accent: '#FBBF24',
  },
  4: {
    shortLabel: '第四章',
    code: 'CHAPTER 04 · 5 关卡',
    title: '第四章 · 烬霜炮阵',
    subtitle: '炽焰掷弹兵、霜晶迫击炮与雷霆狙击手全面投入战线，守住双首领终末要塞',
    banner: chapter3Banner,
    fallbackGrad: 'linear-gradient(120deg, #2a1720 0%, #182236 60%, #341a10 100%)',
    accent: '#F97316',
  },
  inf: {
    shortLabel: '无限征途',
    code: 'INFINITE · EX-∞ 征途',
    title: '无限征途 · 无尽关卡',
    subtitle: '确定性随机生成地形、环境与远程炮兵编队，每 5 关迎战强化首领，通关解锁下一关',
    banner: endlessRiftBanner,
    fallbackGrad: 'linear-gradient(120deg, #0f2428 0%, #131c30 55%, #1d1532 100%)',
    accent: '#34D399',
  },
};

function readInitialChapter(): ChapterTab {
  try {
    const saved = sessionStorage.getItem(SESSION_CHAPTER_KEY);
    if (saved === '2') return 2;
    if (saved === '3') return 3;
    if (saved === '4') return 4;
    if (saved === 'inf') return 'inf';
  } catch {
    // ignore storage errors
  }
  return 1;
}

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
  const highestInf = useMemo(
    () => Math.max(1, getHighestUnlockedInfiniteLevel(save.stageStars ?? {})),
    [save.stageStars]
  );
  const [chapter, setChapter] = useState<ChapterTab>(readInitialChapter);
  const [infPage, setInfPage] = useState<number>(() =>
    Math.max(0, Math.floor((highestInf - 1) / INF_PAGE_SIZE))
  );
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const mainRef = useRef<HTMLElement | null>(null);

  const scrollMainToTop = () => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  };

  const selectChapter = (ch: ChapterTab) => {
    setChapter(ch);
    if (ch === 'inf') {
      setInfPage(Math.max(0, Math.floor((highestInf - 1) / INF_PAGE_SIZE)));
    }
    try {
      sessionStorage.setItem(SESSION_CHAPTER_KEY, String(ch));
    } catch {
      // ignore storage errors
    }
    scrollMainToTop();
  };

  const changeInfPage = (nextPage: number) => {
    setInfPage(Math.max(0, nextPage));
    scrollMainToTop();
  };

  const allIds = useMemo(() => ALL_CAMPAIGN_STAGES.map((s) => s.id), []);
  const upgradableCount = useMemo(
    () =>
      OPERATORS.filter((op) => {
        const lv = save.operatorLevels[op.id] ?? 1;
        if (lv >= MAX_OPERATOR_LEVEL) return false;
        const c = getUpgradeCost(lv);
        return (
          (save.gold >= c.gold && save.xp >= c.xp && save.shards >= c.shards) ||
          save.shards >= getShardTrainCost(lv)
        );
      }).length,
    [save.gold, save.operatorLevels, save.shards, save.xp]
  );

  const infStartLv = infPage * INF_PAGE_SIZE + 1;

  const { visibleStages, infError } = useMemo<{
    visibleStages: StageDef[];
    infError: boolean;
  }>(() => {
    if (chapter === 1) return { visibleStages: CHAPTER_1_STAGES, infError: false };
    if (chapter === 2) return { visibleStages: CHAPTER_2_STAGES, infError: false };
    if (chapter === 3) return { visibleStages: CHAPTER_3_STAGES, infError: false };
    if (chapter === 4) return { visibleStages: CHAPTER_4_STAGES, infError: false };
    try {
      const stages = Array.from({ length: INF_PAGE_SIZE }, (_, i) =>
        generateInfiniteStage(infStartLv + i)
      );
      return { visibleStages: stages, infError: false };
    } catch (err) {
      console.error('Failed to generate infinite stages:', err);
      return { visibleStages: [], infError: true };
    }
  }, [chapter, infStartLv]);

  const totalStars = ALL_CAMPAIGN_STAGES.reduce((sum, s) => sum + (save.stageStars[s.id] ?? 0), 0);
  const maxStars = ALL_CAMPAIGN_STAGES.length * 3;
  const chapterStars: Record<1 | 2 | 3 | 4, number> = {
    1: CHAPTER_1_STAGES.reduce((sum, s) => sum + (save.stageStars[s.id] ?? 0), 0),
    2: CHAPTER_2_STAGES.reduce((sum, s) => sum + (save.stageStars[s.id] ?? 0), 0),
    3: CHAPTER_3_STAGES.reduce((sum, s) => sum + (save.stageStars[s.id] ?? 0), 0),
    4: CHAPTER_4_STAGES.reduce((sum, s) => sum + (save.stageStars[s.id] ?? 0), 0),
  };

  const chapterMeta = CHAPTER_META[chapter];
  const bestRun = save.endlessLeaderboard[0] ?? null;
  const bestWave = save.endlessLeaderboard.reduce((m, r) => Math.max(m, r.wave), 0);

  return (
    <div className="relative flex flex-col w-full h-full bg-[#0b1119] text-slate-100 overflow-hidden">
      {/* Subtle tactical grid backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-[0.045]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Sticky Top Header (always accessible) */}
      <header className="relative z-20 flex items-center justify-between gap-2 sm:gap-6 px-3 sm:px-6 h-12 sm:h-14 [@media(max-height:500px)]:h-10 border-b border-slate-800/90 bg-[#0d141f]/95 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onBackTitle}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800/90 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            返回
          </button>
          <span className="hidden min-[440px]:inline text-sm sm:text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
            关卡选择
          </span>
        </div>

        {/* Desktop unboxed resource strip */}
        <div className="hidden lg:flex items-center gap-2.5 text-xs text-slate-300 font-mono tabular-nums whitespace-nowrap shrink-0">
          <span>星数 {totalStars}/{maxStars}</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-amber-300">金币 {save.gold.toLocaleString()}</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-emerald-300">经验 {save.xp.toLocaleString()}</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-sky-300">晶石 {save.crystals}</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-teal-300">稀有 {save.rareMaterials}</span>
          {save.shards > 0 && (
            <>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-purple-300">碎片 {save.shards}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenEncyclopedia('profile')}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium text-amber-200 bg-slate-800/80 hover:bg-slate-700/90 border border-slate-700/90 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-colors whitespace-nowrap shrink-0 font-mono tabular-nums"
          >
            <Award className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="font-sans hidden sm:inline">徽章</span>
            <span>
              {save.unlockedAchievements.length}/{ENDLESS_MILESTONES.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onOpenEncyclopedia('operators')}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold text-slate-950 bg-slate-100 hover:bg-white rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden min-[460px]:inline">干员升级与图鉴</span>
            <span className="min-[460px]:hidden">图鉴</span>
            {upgradableCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-amber-500 text-slate-950 rounded leading-none">
                {upgradableCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenAudioSettings}
            className="p-1.5 sm:p-2 text-slate-300 hover:text-amber-300 hover:bg-slate-800 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-colors shrink-0"
            aria-label="音频设置"
            title="音频设置"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="p-1.5 sm:p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 transition-colors shrink-0"
            aria-label={save.audio.masterMuted ? '取消总静音' : '总静音'}
            title={save.audio.masterMuted ? '取消总静音' : '一键总静音'}
          >
            {save.audio.masterMuted ? <VolumeX className="w-4 h-4 text-red-300" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Pinned Always-Visible Chapter Navigation Bar (prevents ever losing access to normal stages!) */}
      <nav
        aria-label="章节切换"
        className="relative z-20 flex items-center justify-between gap-3 px-3 sm:px-6 py-2 [@media(max-height:500px)]:py-1.5 border-b border-slate-800/80 bg-[#0f1722]/95 shrink-0"
      >
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0b1119] border border-slate-800 overflow-x-auto tactical-scroll max-w-full">
          {([1, 2, 3, 4] as const).map((ch) => {
            const active = chapter === ch;
            const stars = chapterStars[ch];
            return (
              <button
                key={ch}
                type="button"
                onClick={() => selectChapter(ch)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-md text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  active
                    ? 'bg-slate-100 text-slate-950 font-semibold shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                <span>{CHAPTER_META[ch].shortLabel}</span>
                <span
                  className={`font-mono tabular-nums text-[10px] sm:text-[11px] ${
                    active ? 'text-slate-700' : 'text-slate-400'
                  }`}
                >
                  {stars}/15
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => selectChapter('inf')}
            aria-pressed={chapter === 'inf'}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-md text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
              chapter === 'inf'
                ? 'bg-emerald-400 text-slate-950 font-semibold shadow-sm'
                : 'text-emerald-300 hover:text-emerald-200 hover:bg-emerald-500/10'
            }`}
          >
            <InfinityIcon className="w-3.5 h-3.5 shrink-0" />
            <span>无限征途</span>
            <span
              className={`font-mono tabular-nums text-[10px] sm:text-[11px] ${
                chapter === 'inf' ? 'text-emerald-950' : 'text-emerald-400/80'
              }`}
            >
              EX-{highestInf}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenEncyclopedia('reactions')}
          className="hidden sm:inline-flex items-center text-xs font-medium text-slate-300 hover:text-amber-300 underline underline-offset-4 decoration-slate-600 hover:decoration-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded transition-colors whitespace-nowrap shrink-0"
        >
          元素反应表
        </button>
      </nav>

      {/* Compact mobile resource strip (< lg) */}
      <div className="relative z-10 lg:hidden flex items-center gap-2.5 px-3 py-1.5 border-b border-slate-800/70 bg-[#0b1119]/90 text-[11px] font-mono tabular-nums text-slate-300 whitespace-nowrap overflow-x-auto tactical-scroll shrink-0">
        <span>星 {totalStars}/{maxStars}</span>
        <span className="text-slate-600" aria-hidden="true">·</span>
        <span className="text-amber-300">金 {save.gold}</span>
        <span className="text-slate-600" aria-hidden="true">·</span>
        <span className="text-emerald-300">经 {save.xp}</span>
        <span className="text-slate-600" aria-hidden="true">·</span>
        <span className="text-sky-300">晶 {save.crystals}</span>
        <span className="text-slate-600" aria-hidden="true">·</span>
        <span className="text-teal-300">稀 {save.rareMaterials}</span>
        {save.shards > 0 && (
          <>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-purple-300">碎 {save.shards}</span>
          </>
        )}
      </div>

      {/* Scrollable Main Content — strictly justify-start to prevent flexbox top-clipping! */}
      <main
        ref={mainRef}
        className="relative z-10 flex-1 min-h-0 overflow-y-auto tactical-scroll"
      >
        <div className="flex flex-col gap-4 sm:gap-5 px-3 sm:px-6 py-4 sm:py-6 [@media(max-height:500px)]:py-2.5 [@media(max-height:500px)]:gap-3 max-w-[1380px] w-full mx-auto">
          {/* Chapter Key Art Banner */}
          <section
            className="relative rounded-xl border border-slate-700/75 overflow-hidden shrink-0"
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
                className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0b1019]/94 via-[#0b1019]/72 to-[#0b1019]/35" />

            <div className="relative z-10 p-4 sm:p-6 [@media(max-height:500px)]:p-3 flex flex-col sm:flex-row sm:items-end justify-between gap-3 min-h-[96px] sm:min-h-[126px] [@media(max-height:500px)]:min-h-0">
              <div className="min-w-0 max-w-2xl">
                <div
                  className="text-[11px] font-mono font-semibold tracking-wider tabular-nums"
                  style={{ color: chapterMeta.accent }}
                >
                  {chapterMeta.code} · 总星 {totalStars}/{maxStars}
                </div>
                <h1
                  className="text-xl sm:text-2xl [@media(max-height:500px)]:text-base font-bold text-slate-50 mt-1 tracking-tight"
                  style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
                >
                  {chapterMeta.title}
                </h1>
                <p className="text-xs sm:text-sm [@media(max-height:500px)]:hidden text-slate-200/85 mt-1 leading-relaxed">
                  {chapterMeta.subtitle}
                </p>
              </div>

              {chapter === 'inf' && (
                <button
                  type="button"
                  onClick={() => {
                    try {
                      onSelectStage(generateInfiniteStage(highestInf));
                    } catch (err) {
                      console.error('Failed to launch infinite stage:', err);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  挑战最新 EX-{highestInf}
                </button>
              )}
            </div>
          </section>

          {/* Infinite Stage Pagination Controls */}
          {chapter === 'inf' && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 rounded-xl bg-[#111926] border border-emerald-500/30 text-xs shrink-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-300 tabular-nums">
                <span className="font-mono font-semibold text-emerald-300">
                  EX-{infStartLv} – EX-{infStartLv + INF_PAGE_SIZE - 1}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span>
                  当前最高进度{' '}
                  <strong className="font-mono text-emerald-300">EX-{highestInf}</strong>
                </span>
                <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
                <span className="hidden sm:inline text-slate-400">
                  每 5 关出现强化首领
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => changeInfPage(infPage - 1)}
                  disabled={infPage === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  上一组
                </button>
                <button
                  type="button"
                  onClick={() => changeInfPage(Math.floor((highestInf - 1) / INF_PAGE_SIZE))}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-700 text-emerald-300 font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  回到当前
                </button>
                <button
                  type="button"
                  onClick={() => changeInfPage(infPage + 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  下一组
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Error fallback guard for infinite generator */}
          {infError ? (
            <div className="flex flex-col items-center justify-center gap-3 p-8 rounded-xl bg-[#131c28] border border-slate-700/80 text-center">
              <p className="text-sm font-medium text-slate-200">无限关卡列表暂时无法加载</p>
              <button
                type="button"
                onClick={() => selectChapter(1)}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors"
              >
                返回第一章关卡
              </button>
            </div>
          ) : (
            /* Responsive Stage Card Grid */
            <div className="grid grid-cols-1 min-[520px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 auto-rows-fr gap-3 sm:gap-4 shrink-0">
              {visibleStages.map((stage) => {
                const isInf = stage.infiniteLevel !== undefined;
                const globalIdx = isInf ? -1 : ALL_CAMPAIGN_STAGES.findIndex((s) => s.id === stage.id);
                const unlocked = isInf
                  ? stage.infiniteLevel! <= highestInf
                  : isStageUnlocked(globalIdx, save.stageStars, allIds);
                const stars = save.stageStars[stage.id] ?? 0;
                const accent = THEME_ACCENTS[stage.theme];
                const prevCode = isInf
                  ? stage.infiniteLevel! > 1
                    ? `EX-${stage.infiniteLevel! - 1}`
                    : ''
                  : globalIdx > 0
                  ? ALL_CAMPAIGN_STAGES[globalIdx - 1].code
                  : '';
                const featureNames = stage.tileFeatures
                  ? Array.from(new Set(stage.tileFeatures.map((t) => TILE_FEATURE_META[t.type].name)))
                  : [];
                const isBossInf = isInf && stage.infiniteLevel! % 5 === 0;
                const infThreat = isInf ? Math.pow(1.12, stage.infiniteLevel! - 1) : 1;
                const envSummary = [
                  ...(stage.chapter === 2 ? ['极寒·赤焰庇护'] : []),
                  ...(stage.chapter === 3 ? ['炽热·霜语庇护'] : []),
                  ...(stage.blockedCells && stage.blockedCells.length > 0 ? ['裂谷禁部署'] : []),
                  ...(stage.hazard ? [stage.hazard.label] : []),
                  ...featureNames,
                ];

                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => unlocked && onSelectStage(stage)}
                    disabled={!unlocked}
                    className={`group relative flex flex-col h-full text-left p-3.5 sm:p-4 [@media(max-height:500px)]:p-3 rounded-xl border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      unlocked
                        ? 'bg-[#141d2b] border-slate-700/80 hover:bg-[#182334] hover:border-slate-500 hover:-translate-y-0.5'
                        : 'bg-[#101721] border-slate-800/90 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    {/* Top row: stage code + stars */}
                    <div className="flex items-center justify-between gap-2 w-full mb-2">
                      <span
                        className="inline-flex items-center gap-1.5 font-mono text-sm sm:text-base font-bold tabular-nums leading-none"
                        style={{ color: unlocked ? accent : '#64748B' }}
                      >
                        {stage.code}
                        {isBossInf && (
                          <span className="text-[10px] font-sans font-bold text-rose-300">
                            首领
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0" aria-label={`星级 ${stars}`}>
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= stars
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Title & Subtitle */}
                    <h2 className="text-sm sm:text-base font-bold text-slate-100 leading-snug truncate w-full">
                      {stage.name}
                    </h2>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed line-clamp-2 min-h-[2.25rem] [@media(max-height:500px)]:hidden">
                      {stage.subtitle}
                    </p>

                    {/* Clean unboxed metadata */}
                    <div className="mt-3 pt-2.5 border-t border-slate-800 space-y-1 text-[11px] text-slate-300 w-full">
                      <div className="font-mono tabular-nums text-slate-300">
                        6路 · {stage.waves.length}波 · {stage.initialDp}费
                        {isInf ? ` · ×${infThreat >= 10 ? infThreat.toFixed(0) : infThreat.toFixed(2)}` : ''}
                      </div>
                      <div className="text-slate-400 truncate [@media(max-height:500px)]:hidden">
                        {stage.mainEnemies.map((id) => ENEMIES[id]?.name ?? id).join('、')}
                      </div>
                      {envSummary.length > 0 && (
                        <div className="text-sky-300/90 truncate">
                          {envSummary.join(' · ')}
                        </div>
                      )}
                      <div className="text-amber-300/90 font-mono tabular-nums truncate">
                        {stage.reward.gold}金 · {stage.reward.xp}经
                        {stage.reward.shards > 0 ? ` · 碎×${stage.reward.shards}` : ''}
                      </div>
                    </div>

                    {/* Bottom Action Footer pinned neatly */}
                    <div className="mt-auto pt-3 flex items-center justify-between w-full text-xs font-medium">
                      {unlocked ? (
                        <span className="inline-flex items-center gap-1.5 text-slate-200 group-hover:text-amber-300 transition-colors">
                          <Play className="w-3.5 h-3.5 fill-current" />
                          {stars > 0 ? '再战' : '进入作战'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-slate-500">
                          <Lock className="w-3.5 h-3.5" />
                          通关 {prevCode} 解锁
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Daily Tactical Bounties Panel */}
          <DailyBountyPanel
            dailyBounties={save.dailyBounties}
            rareMaterials={save.rareMaterials}
            onClaim={onClaimBounty}
            variant="stage"
          />

          {/* Endless Mode Showcase Banner */}
          <section
            className="relative rounded-xl border border-slate-700/80 overflow-hidden shrink-0"
            style={{
              background: 'linear-gradient(120deg, #171226 0%, #141928 55%, #24152c 100%)',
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
                className="absolute inset-0 w-full h-full object-cover object-center opacity-65"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0c0e18]/95 via-[#0c0e18]/78 to-[#0c0e18]/45" />

            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-5 p-4 sm:p-5 [@media(max-height:500px)]:p-3">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2">
                  <InfinityIcon className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 shrink-0" />
                  <h2
                    className="text-base sm:text-lg font-bold text-slate-50 whitespace-nowrap"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    边境无尽裂隙
                  </h2>
                </div>
                <p className="text-xs [@media(max-height:500px)]:hidden text-slate-300 leading-relaxed max-w-2xl">
                  无上限波次且敌人随波数越来越强、数量持续暴增 · 掷弹兵、霜晶迫击炮与雷霆狙击手加入战线 · 每 5 波多首领同台压境，记录个人最高积分排名。
                </p>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-mono tabular-nums text-slate-300 pt-0.5">
                  <span>
                    最高分{' '}
                    <strong className="text-amber-300">
                      {bestRun ? bestRun.score.toLocaleString() : '—'}
                    </strong>
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>
                    波次{' '}
                    <strong className="text-slate-100">
                      {bestWave > 0 ? `W${bestWave}` : '—'}
                    </strong>
                  </span>
                  <span className="text-slate-600 [@media(max-height:500px)]:hidden" aria-hidden="true">·</span>
                  <span className="[@media(max-height:500px)]:hidden font-sans text-slate-300">
                    署名 {save.commanderName}
                    {save.equippedTitle ? `「${save.equippedTitle}」` : ''}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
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
                  type="button"
                  onClick={onOpenLeaderboard}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 transition-colors whitespace-nowrap"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  积分排名
                </button>
                <button
                  type="button"
                  onClick={() => onSelectStage(ENDLESS_STAGE)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  进入无尽模式
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
