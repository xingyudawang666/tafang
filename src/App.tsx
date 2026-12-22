import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, BookOpen, Infinity as InfinityIcon, Play, RotateCw, SlidersHorizontal, Trophy, Volume2, VolumeX, WifiOff, X } from 'lucide-react';
import { AudioSettingsModal } from './components/AudioSettingsModal';
import { BattleView } from './components/BattleView';
import { EncyclopediaModal, EncyclopediaTab } from './components/EncyclopediaModal';
import { EndlessLeaderboardModal } from './components/EndlessLeaderboardModal';
import { StageSelectView } from './components/StageSelectView';
import { ElementGlyph } from './components/OperatorIcon';
import {
  ALL_CAMPAIGN_STAGES,
  ELEMENT_META,
  ENDLESS_MILESTONES,
  ENDLESS_STAGE,
  MAX_OPERATOR_LEVEL,
  OPERATORS,
  evaluateNewMilestones,
  getShardTrainCost,
  getUpgradeCost,
} from './game/data';
import { sound } from './game/sound';
import { clearActiveBattle, insertEndlessScore, isOnline, loadActiveBattle, loadSave, persistSave } from './game/storage';
import {
  AudioSettings,
  BattleSummary,
  BgmScene,
  EndlessScoreEntry,
  MilestoneBadgeDef,
  SaveProgress,
  ScreenMode,
  SerializedBattleState,
  StageDef,
} from './game/types';

const UI_SESSION_KEY = 'element_frontline_ui_session_v1';

interface UiSessionState {
  screen: 'TITLE' | 'STAGE_SELECT';
  encyclopediaTab: EncyclopediaTab | null;
}

function loadUiSession(): UiSessionState {
  try {
    const raw = sessionStorage.getItem(UI_SESSION_KEY);
    if (!raw) return { screen: 'TITLE', encyclopediaTab: null };
    const parsed = JSON.parse(raw) as Partial<UiSessionState>;
    const validTabs: EncyclopediaTab[] = ['operators', 'bonds', 'reactions', 'enemies', 'profile'];
    return {
      screen: parsed.screen === 'STAGE_SELECT' ? 'STAGE_SELECT' : 'TITLE',
      encyclopediaTab:
        parsed.encyclopediaTab && validTabs.includes(parsed.encyclopediaTab)
          ? parsed.encyclopediaTab
          : null,
    };
  } catch {
    return { screen: 'TITLE', encyclopediaTab: null };
  }
}

function saveUiSession(state: UiSessionState) {
  try {
    sessionStorage.setItem(UI_SESSION_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function TitleAmbientCanvas({ paused = false }: { paused?: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let raf = 0;

    const particles = Array.from({ length: 34 }, (_, i) => {
      const elements = ['pyro', 'hydro', 'cryo', 'electro', 'anemo', 'geo'] as const;
      const el = elements[i % elements.length];
      return {
        x: Math.random(),
        y: Math.random(),
        vx: -0.015 - Math.random() * 0.025,
        vy: (Math.random() - 0.5) * 0.012,
        r: 2 + Math.random() * 3.5,
        color: ELEMENT_META[el].color,
      };
    });

    let bgCanvas: HTMLCanvasElement | null = null;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);

      const w = canvas.width;
      const h = canvas.height;
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d');
      if (octx) {
        octx.strokeStyle = 'rgba(148,163,184,0.065)';
        octx.lineWidth = 1;
        const cols = 8;
        const rows = 3;
        const gx = w * 0.12;
        const gw = w * 0.76;
        const gy = h * 0.24;
        const gh = h * 0.52;
        for (let r = 0; r <= rows; r++) {
          const y = gy + (gh / rows) * r;
          octx.beginPath();
          octx.moveTo(gx, y);
          octx.lineTo(gx + gw, y);
          octx.stroke();
        }
        for (let c = 0; c <= cols; c++) {
          const x = gx + (gw / cols) * c;
          octx.beginPath();
          octx.moveTo(x, gy);
          octx.lineTo(x, gy + gh);
          octx.stroke();
        }
        const riftGrad = octx.createRadialGradient(w * 0.92, h * 0.5, 10, w * 0.92, h * 0.5, w * 0.32);
        riftGrad.addColorStop(0, 'rgba(168,85,247,0.22)');
        riftGrad.addColorStop(0.5, 'rgba(249,115,22,0.08)');
        riftGrad.addColorStop(1, 'rgba(14,20,28,0)');
        octx.fillStyle = riftGrad;
        octx.fillRect(0, 0, w, h);

        const baseGrad = octx.createRadialGradient(w * 0.08, h * 0.5, 10, w * 0.08, h * 0.5, w * 0.28);
        baseGrad.addColorStop(0, 'rgba(56,189,248,0.18)');
        baseGrad.addColorStop(1, 'rgba(14,20,28,0)');
        octx.fillStyle = baseGrad;
        octx.fillRect(0, 0, w, h);
      }
      bgCanvas = off;
    };
    resize();
    window.addEventListener('resize', resize);

    const tick = (now: number) => {
      if (!document.hidden && !pausedRef.current) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const t = now / 1000;
          ctx.clearRect(0, 0, w, h);
          if (bgCanvas) ctx.drawImage(bgCanvas, 0, 0);

          const scale = canvas.width / 1280;
          for (const p of particles) {
            p.x += p.vx * 0.016;
            p.y += p.vy * 0.016;
            if (p.x < 0) {
              p.x = 1.02;
              p.y = 0.15 + Math.random() * 0.7;
            }
            if (p.y < 0.05 || p.y > 0.95) p.vy *= -1;
            ctx.globalAlpha = 0.35 + Math.sin(t * 2 + p.x * 12) * 0.2;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x * w, p.y * h, p.r * scale, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={ref} className="absolute inset-0 w-full h-full pointer-events-none opacity-80" />;
}

export default function App() {
  const [save, setSave] = useState<SaveProgress>(() => loadSave());
  const [resumeSnapshot, setResumeSnapshot] = useState<SerializedBattleState | null>(() => {
    const snap = loadActiveBattle();
    if (!snap) return null;
    const validStage =
      snap.stageId === ENDLESS_STAGE.id || ALL_CAMPAIGN_STAGES.some((s) => s.id === snap.stageId);
    if (!validStage) {
      clearActiveBattle();
      return null;
    }
    return snap;
  });
  const [initialUi] = useState<UiSessionState>(() => loadUiSession());
  const [screen, setScreen] = useState<ScreenMode>(() => (resumeSnapshot ? 'PLAYING' : initialUi.screen));
  const [activeStage, setActiveStage] = useState<StageDef>(() => {
    if (resumeSnapshot) {
      if (resumeSnapshot.stageId === ENDLESS_STAGE.id) return ENDLESS_STAGE;
      return ALL_CAMPAIGN_STAGES.find((s) => s.id === resumeSnapshot.stageId) ?? ALL_CAMPAIGN_STAGES[0];
    }
    return ALL_CAMPAIGN_STAGES[0];
  });
  const [encyclopediaTab, setEncyclopediaTab] = useState<EncyclopediaTab | null>(() =>
    resumeSnapshot ? null : initialUi.encyclopediaTab
  );
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showAudioSettings, setShowAudioSettings] = useState(false);
  const [battleHasBoss, setBattleHasBoss] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [online, setOnline] = useState<boolean>(() => isOnline());
  const [offlineSaveBlocked, setOfflineSaveBlocked] = useState<boolean>(() => !isOnline());
  const [lastEndlessMeta, setLastEndlessMeta] = useState<{
    rank: number | null;
    isNewRecord: boolean;
    entryId: string;
    newlyUnlocked: MilestoneBadgeDef[];
    crystalsEarned: number;
  } | null>(null);

  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    if (screen !== 'PLAYING') {
      saveUiSession({ screen, encyclopediaTab });
    }
  }, [screen, encyclopediaTab]);

  const bgmScene: BgmScene = screen === 'PLAYING' ? (battleHasBoss ? 'boss' : 'battle') : 'menu';

  useEffect(() => {
    sound.applyAudioSettings(save.audio);
    const res = persistSave(save);
    if (!res.ok && res.reason === 'offline') {
      setOfflineSaveBlocked(true);
    } else if (res.ok) {
      setOfflineSaveBlocked(false);
    }
  }, [save]);

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      const res = persistSave(saveRef.current);
      if (res.ok) setOfflineSaveBlocked(false);
    };
    const handleOffline = () => {
      setOnline(false);
      setOfflineSaveBlocked(true);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    sound.setBgmScene(bgmScene);
  }, [bgmScene]);

  useEffect(() => {
    const unlockOnce = () => {
      sound.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    sound.unlock();
    setSave((prev) => {
      const nextMuted = !prev.audio.masterMuted;
      return {
        ...prev,
        muted: nextMuted,
        audio: { ...prev.audio, masterMuted: nextMuted },
      };
    });
  }, []);

  const handleUpdateAudio = useCallback((next: AudioSettings) => {
    sound.applyAudioSettings(next);
    setSave((prev) => ({
      ...prev,
      muted: next.masterMuted,
      audio: next,
    }));
  }, []);

  const handleUpdateCommanderName = useCallback((name: string) => {
    setSave((prev) => ({ ...prev, commanderName: name }));
  }, []);

  const handleClearLeaderboard = useCallback(() => {
    setLastEndlessMeta(null);
    setSave((prev) => ({ ...prev, endlessLeaderboard: [] }));
  }, []);

  const handleEquipTitle = useCallback((title: string | null) => {
    sound.playSelect();
    setSave((prev) => ({ ...prev, equippedTitle: title }));
  }, []);

  const handleExchangeCrystals = useCallback(() => {
    setSave((prev) => {
      if (prev.crystals < 50) return prev;
      sound.playSkill();
      return {
        ...prev,
        crystals: prev.crystals - 50,
        gold: prev.gold + 300,
        xp: prev.xp + 180,
        shards: prev.shards + 1,
      };
    });
  }, []);

  const handleUpgradeOperator = useCallback((opId: string, mode: 'normal' | 'shard' = 'normal') => {
    setSave((prev) => {
      const lv = prev.operatorLevels[opId] ?? 1;
      if (lv >= MAX_OPERATOR_LEVEL) return prev;
      if (mode === 'shard') {
        const shardCost = getShardTrainCost(lv);
        if (prev.shards < shardCost) return prev;
        sound.playSkill();
        return {
          ...prev,
          shards: prev.shards - shardCost,
          operatorLevels: { ...prev.operatorLevels, [opId]: lv + 1 },
        };
      }
      const cost = getUpgradeCost(lv);
      if (prev.gold < cost.gold || prev.xp < cost.xp || prev.shards < cost.shards) return prev;
      sound.playSkill();
      return {
        ...prev,
        gold: prev.gold - cost.gold,
        xp: prev.xp - cost.xp,
        shards: prev.shards - cost.shards,
        operatorLevels: { ...prev.operatorLevels, [opId]: lv + 1 },
      };
    });
  }, []);

  const handleBattleFinish = useCallback((summary: BattleSummary) => {
    if (summary.isEndless) {
      const current = saveRef.current;
      const entryId = `endless_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const entry: EndlessScoreEntry = {
        id: entryId,
        playerName: current.commanderName,
        playerTitle: current.equippedTitle ?? undefined,
        score: summary.score ?? 0,
        wave: summary.waveReached ?? 1,
        kills: summary.kills,
        reactions: summary.reactionsTriggered,
        buffCount: summary.buffCount ?? 0,
        elapsedSeconds: summary.elapsedSeconds,
        dateIso: new Date().toISOString().slice(0, 10),
      };
      const result = insertEndlessScore(current.endlessLeaderboard, entry);
      const nextStats = {
        bestWave: Math.max(current.endlessStats.bestWave, summary.waveReached ?? 1),
        bestScore: Math.max(current.endlessStats.bestScore, summary.score ?? 0),
        totalRuns: current.endlessStats.totalRuns + 1,
        totalKills: current.endlessStats.totalKills + summary.kills,
        totalReactions: current.endlessStats.totalReactions + summary.reactionsTriggered,
        totalShieldsBroken: current.endlessStats.totalShieldsBroken + summary.shieldsBroken,
        totalBuffsPicked: current.endlessStats.totalBuffsPicked + (summary.buffCount ?? 0),
      };
      const newlyUnlocked = evaluateNewMilestones(nextStats, current.unlockedAchievements);
      const crystalsEarned = newlyUnlocked.reduce((s, b) => s + b.crystalReward, 0);
      setLastEndlessMeta({
        rank: result.rank,
        isNewRecord: result.isNewRecord,
        entryId,
        newlyUnlocked,
        crystalsEarned,
      });
      setSave((prev) => ({
        ...prev,
        gold: prev.gold + (summary.rewards?.gold ?? 0),
        xp: prev.xp + (summary.rewards?.xp ?? 0),
        shards: prev.shards + (summary.rewards?.shards ?? 0),
        crystals: prev.crystals + crystalsEarned,
        unlockedAchievements: Array.from(
          new Set([...prev.unlockedAchievements, ...newlyUnlocked.map((b) => b.id)])
        ),
        endlessStats: nextStats,
        endlessLeaderboard: result.board,
      }));
      return;
    }

    if (!summary.victory || !summary.rewards) return;
    setSave((prev) => {
      const oldStars = prev.stageStars[summary.stageId] ?? 0;
      const newStars = Math.max(oldStars, summary.stars);
      return {
        ...prev,
        gold: prev.gold + summary.rewards!.gold,
        xp: prev.xp + summary.rewards!.xp,
        shards: prev.shards + summary.rewards!.shards,
        rareMaterials: prev.rareMaterials + (summary.rewards!.rareMaterials ?? 0),
        stageStars: { ...prev.stageStars, [summary.stageId]: newStars },
      };
    });
  }, []);

  const handleSelectStage = useCallback((stage: StageDef) => {
    sound.playSelect();
    clearActiveBattle();
    setResumeSnapshot(null);
    setLastEndlessMeta(null);
    setActiveStage(stage);
    setScreen('PLAYING');
  }, []);

  const activeIndex = ALL_CAMPAIGN_STAGES.findIndex((s) => s.id === activeStage.id);
  const nextStage = activeIndex >= 0 && activeIndex < ALL_CAMPAIGN_STAGES.length - 1
    ? ALL_CAMPAIGN_STAGES[activeIndex + 1]
    : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e141c]">
      {/* TITLE SCREEN */}
      {screen === 'TITLE' && (
        <div
          className="relative flex flex-col items-center justify-center w-full h-full px-6 text-center overflow-hidden"
          style={{
            background: 'radial-gradient(circle at 50% 45%, #1c2436 0%, #0e141c 75%)',
          }}
        >
          {!heroImgFailed && (
            <img
              src="/src/assets/images/title_hero_backdrop_1797853462745.jpg"
              alt="元素防线主视觉"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center opacity-75"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0b1019]/70 via-[#0b1019]/58 to-[#0b1019]/88" />
          <TitleAmbientCanvas paused={Boolean(encyclopediaTab || showLeaderboard || showAudioSettings)} />

          {/* Top-right Audio Controls */}
          <div className="absolute top-3 right-3 sm:top-4 sm:right-5 z-20 flex items-center gap-1.5">
            <button
              onClick={handleToggleMute}
              className="p-2 bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 rounded-lg transition-colors"
              aria-label={save.audio.masterMuted ? '取消总静音' : '总静音'}
              title={save.audio.masterMuted ? '取消总静音' : '一键总静音'}
            >
              {save.audio.masterMuted ? <VolumeX className="w-4 h-4 text-red-300" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={() => {
                sound.unlock();
                sound.playSelect();
                setShowAudioSettings(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
              title="调节背景音乐与音效音量"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
              <span>音频设置</span>
            </button>
          </div>

          <div className="relative z-10 flex flex-col items-center max-w-2xl [@media(max-height:500px)]:py-2">
            <div className="flex items-center gap-2 mb-5 [@media(max-height:500px)]:mb-2">
              {(['pyro', 'hydro', 'cryo', 'electro', 'anemo', 'geo'] as const).map((el) => (
                <ElementGlyph key={el} element={el} size="md" />
              ))}
            </div>

            <h1
              className="text-5xl sm:text-6xl [@media(max-height:500px)]:text-4xl font-extrabold tracking-tight text-slate-50 leading-none"
              style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
            >
              元素防线
            </h1>
            <p className="text-sm sm:text-base [@media(max-height:500px)]:text-xs font-medium text-slate-400 tracking-widest mt-3 [@media(max-height:500px)]:mt-1.5">
              Element Frontline · 2D 横屏像素元素塔防
            </p>

            <p className="text-sm [@media(max-height:500px)]:text-xs text-slate-200/95 mt-6 [@media(max-height:500px)]:mt-2.5 leading-relaxed max-w-lg drop-shadow">
              部署八名像素干员（支持重复上场与全键盘操作），驾驭八种元素反应与六路战场机关，横跨三章十五关迎战三大元素主宰。
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 mt-8 [@media(max-height:500px)]:mt-4">
              <button
                onClick={() => {
                  sound.playSelect();
                  setScreen('STAGE_SELECT');
                }}
                className="inline-flex items-center gap-1.5 sm:gap-2 px-5 sm:px-7 py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 bg-amber-500 text-slate-950 font-bold text-xs sm:text-sm rounded-lg hover:bg-amber-400 transition-colors shadow-lg whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                开始作战
              </button>
              <button
                onClick={() => handleSelectStage(ENDLESS_STAGE)}
                className="inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-5 py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 bg-purple-600/90 border border-purple-400/60 text-white font-semibold text-xs sm:text-sm rounded-lg hover:bg-purple-500 transition-colors whitespace-nowrap"
              >
                <InfinityIcon className="w-4 h-4" />
                边境无尽裂隙
              </button>
              {(() => {
                const upgradableCount = OPERATORS.filter((op) => {
                  const lv = save.operatorLevels[op.id] ?? 1;
                  if (lv >= MAX_OPERATOR_LEVEL) return false;
                  const c = getUpgradeCost(lv);
                  return (
                    (save.gold >= c.gold && save.xp >= c.xp && save.shards >= c.shards) ||
                    save.shards >= getShardTrainCost(lv)
                  );
                }).length;
                return (
                  <button
                    onClick={() => {
                      sound.playSelect();
                      setEncyclopediaTab('operators');
                    }}
                    className="relative inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-5 py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 bg-emerald-600/85 border border-emerald-400/55 text-white font-semibold text-xs sm:text-sm rounded-lg hover:bg-emerald-500 transition-colors whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>干员升级</span>
                    {upgradableCount > 0 && (
                      <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-amber-400 text-slate-950 rounded leading-none">
                        {upgradableCount}
                      </span>
                    )}
                  </button>
                );
              })()}
              <button
                onClick={() => {
                  sound.playSelect();
                  setEncyclopediaTab('enemies');
                }}
                className="inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-5 py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 bg-slate-800/90 border border-slate-700 text-slate-100 font-medium text-xs sm:text-sm rounded-lg hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                怪物图鉴
              </button>
              <button
                onClick={() => setEncyclopediaTab('profile')}
                className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 bg-slate-800/90 border border-amber-400/35 text-amber-200 font-medium text-xs sm:text-sm rounded-lg hover:bg-slate-700 transition-colors whitespace-nowrap font-mono tabular-nums"
              >
                <Award className="w-4 h-4 text-amber-300" />
                <span className="font-sans">档案徽章</span>
                <span className="text-[11px] sm:text-xs text-sky-300">
                  {save.unlockedAchievements.length}/{ENDLESS_MILESTONES.length}
                </span>
              </button>
              <button
                onClick={() => setShowLeaderboard(true)}
                className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 bg-slate-800/90 border border-slate-700 text-amber-300 font-medium text-xs sm:text-sm rounded-lg hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                <Trophy className="w-4 h-4" />
                排行榜
              </button>
            </div>

            <div className="mt-8 [@media(max-height:500px)]:mt-3.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] sm:text-xs text-slate-300/90">
              <span>15 个章节关卡</span>
              <span aria-hidden="true">·</span>
              <span>25 种像素元素怪兽</span>
              <span aria-hidden="true">·</span>
              <span>7 类战场机关</span>
              <span aria-hidden="true">·</span>
              <span>三首领无尽裂隙 & 全键盘操作</span>
            </div>
          </div>
        </div>
      )}

      {/* STAGE SELECT */}
      {screen === 'STAGE_SELECT' && (
        <StageSelectView
          save={save}
          onSelectStage={handleSelectStage}
          onBackTitle={() => setScreen('TITLE')}
          onOpenEncyclopedia={(tab) => setEncyclopediaTab(tab ?? 'operators')}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onOpenAudioSettings={() => {
            sound.unlock();
            sound.playSelect();
            setShowAudioSettings(true);
          }}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* ACTIVE BATTLE */}
      {screen === 'PLAYING' && (
        <BattleView
          key={activeStage.id}
          stage={activeStage}
          save={save}
          nextStage={nextStage}
          lastEndlessMeta={lastEndlessMeta}
          initialSnapshot={resumeSnapshot}
          onConsumeSnapshot={() => setResumeSnapshot(null)}
          onBattleFinish={handleBattleFinish}
          onExitToSelect={() => {
            clearActiveBattle();
            setResumeSnapshot(null);
            setBattleHasBoss(false);
            setScreen('STAGE_SELECT');
          }}
          onNextStage={(stage) => {
            clearActiveBattle();
            setResumeSnapshot(null);
            setBattleHasBoss(false);
            setActiveStage(stage);
          }}
          onToggleMute={handleToggleMute}
          onOpenAudioSettings={() => {
            sound.unlock();
            sound.playSelect();
            setShowAudioSettings(true);
          }}
          isAudioSettingsOpen={showAudioSettings}
          onBossPresenceChange={setBattleHasBoss}
          onOpenEncyclopedia={(tab) => setEncyclopediaTab(tab ?? 'reactions')}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onOfflineSaveRejected={(offline) => setOfflineSaveBlocked(offline)}
        />
      )}

      {/* Encyclopedia & Operator Level-Up Modal */}
      {encyclopediaTab && (
        <EncyclopediaModal
          save={save}
          initialTab={encyclopediaTab}
          onUpgradeOperator={handleUpgradeOperator}
          onEquipTitle={handleEquipTitle}
          onExchangeCrystals={handleExchangeCrystals}
          onClose={() => setEncyclopediaTab(null)}
        />
      )}

      {/* Endless Leaderboard Modal */}
      {showLeaderboard && (
        <EndlessLeaderboardModal
          entries={save.endlessLeaderboard}
          commanderName={save.commanderName}
          equippedTitle={save.equippedTitle}
          highlightEntryId={lastEndlessMeta?.entryId ?? null}
          onUpdateCommanderName={handleUpdateCommanderName}
          onClearBoard={handleClearLeaderboard}
          onClose={() => setShowLeaderboard(false)}
        />
      )}

      {/* Audio Settings Modal */}
      {showAudioSettings && (
        <AudioSettingsModal
          audio={save.audio}
          bgmScene={bgmScene}
          onChange={handleUpdateAudio}
          onClose={() => setShowAudioSettings(false)}
        />
      )}

      {/* Offline Save Guard Notice (non-flashing dark bar) */}
      {(!online || offlineSaveBlocked) && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[95] flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1c1419]/96 border border-amber-500/65 text-amber-200 text-xs shadow-xl max-w-[92vw]"
        >
          <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="truncate">当前处于断网状态，无法存档，请恢复网络后再保存进度</span>
          <button
            type="button"
            onClick={() => setOfflineSaveBlocked(false)}
            className="text-slate-400 hover:text-white p-0.5 shrink-0"
            aria-label="关闭断网提示"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Portrait Mobile Orientation Guide (per Section 11) */}
      <div className="landscape-hint fixed inset-0 z-[100] flex-col items-center justify-center gap-4 bg-[#0b111a]/96 p-6 text-center">
        <RotateCw className="w-10 h-10 text-amber-400" style={{ animation: 'portrait-alert 2s infinite' }} />
        <h2 className="text-lg font-bold text-slate-100">请横屏游玩</h2>
        <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
          《元素防线》采用 16:9 横屏六路战场设计，旋转设备至横屏可获得最佳部署视野与触控热区。
        </p>
      </div>
    </div>
  );
}
