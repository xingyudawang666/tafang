import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, BookOpen, Infinity as InfinityIcon, Play, RotateCw, SlidersHorizontal, Trophy, Volume2, VolumeX, WifiOff, X } from 'lucide-react';
import { AchievementToast } from './components/AchievementToast';
import { GoldenBurstEvent, GoldenCelebrationOverlay } from './components/GoldenCelebrationOverlay';
import { AudioSettingsModal } from './components/AudioSettingsModal';
import { BattleView } from './components/BattleView';
import { DailyBountyPanel } from './components/DailyBountyPanel';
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
  createDailyBountyState,
  evaluateNewMilestones,
  getDailyBountyById,
  getLocalDateKey,
  getNextStageFor,
  getShardTrainCost,
  getUpgradeCost,
  resolveStageById,
} from './game/data';
import { sound } from './game/sound';
import {
  clearActiveBattleAsync,
  loadActiveBattleAsync,
  requestPersistentStorage,
  saveProgressAsync,
} from './game/asyncStorage';
import { clearActiveBattle, insertEndlessScore, isOnline, loadActiveBattle, loadSave, persistSave } from './game/storage';
import {
  AudioSettings,
  BattleSummary,
  BgmScene,
  DailyBountyState,
  EndlessScoreEntry,
  MilestoneBadgeDef,
  ReactionId,
  SaveProgress,
  ScreenMode,
  SerializedBattleState,
  StageDef,
} from './game/types';
import titleHeroBackdrop from './assets/images/title_hero_backdrop_1797853462745.jpg';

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
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(window.innerWidth * dpr);
      const targetH = Math.round(window.innerHeight * dpr);
      if (Math.abs(canvas.width - targetW) < 2 && Math.abs(canvas.height - targetH) < 2) {
        return;
      }
      canvas.width = targetW;
      canvas.height = targetH;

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
    if (!resolveStageById(snap.stageId)) {
      clearActiveBattle();
      return null;
    }
    return snap;
  });
  const [initialUi] = useState<UiSessionState>(() => loadUiSession());
  const [screen, setScreen] = useState<ScreenMode>(() => (resumeSnapshot ? 'PLAYING' : initialUi.screen));
  const [activeStage, setActiveStage] = useState<StageDef>(() => {
    if (resumeSnapshot) {
      return resolveStageById(resumeSnapshot.stageId) ?? ALL_CAMPAIGN_STAGES[0];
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
  const [lastCampaignBadges, setLastCampaignBadges] = useState<MilestoneBadgeDef[]>([]);
  const [badgeToastQueue, setBadgeToastQueue] = useState<MilestoneBadgeDef[]>([]);
  const [goldenBurst, setGoldenBurst] = useState<GoldenBurstEvent | null>(null);
  const [portraitDismissed, setPortraitDismissed] = useState(false);

  const activeToastBadge = badgeToastQueue[0] ?? null;
  const lastPlayedToastIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeToastBadge) {
      lastPlayedToastIdRef.current = null;
      return;
    }
    if (lastPlayedToastIdRef.current !== activeToastBadge.id) {
      lastPlayedToastIdRef.current = activeToastBadge.id;
      const delayMs = screenRef.current === 'PLAYING' ? 220 : 40;
      const t = window.setTimeout(() => {
        sound.unlock();
        sound.playAchievement(activeToastBadge.tier);
        sound.playGoldenBurst(
          activeToastBadge.tier === 'mythic' || activeToastBadge.tier === 'gold'
            ? 'epic'
            : 'normal'
        );
        setGoldenBurst({
          id: `ach_${activeToastBadge.id}_${Date.now()}`,
          mode: 'achievement',
          tier: activeToastBadge.tier,
          accent: activeToastBadge.accent,
        });
      }, delayMs);
      return () => window.clearTimeout(t);
    }
  }, [activeToastBadge]);

  const handleDismissBadgeToast = useCallback(() => {
    setBadgeToastQueue((prev) => prev.slice(1));
  }, []);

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

  const userNavigatedRef = useRef(false);
  const lastAudioRef = useRef(save.audio);
  const lastPersistedSaveRef = useRef<SaveProgress | null>(save);
  const screenRef = useRef<ScreenMode>(screen);
  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);
  const saveDebounceRef = useRef<number | null>(null);

  const scheduleIdleClearBattle = useCallback(() => {
    void clearActiveBattleAsync();
    const run = () => {
      clearActiveBattle();
    };
    const ric = (
      window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      }
    ).requestIdleCallback;
    if (typeof ric === 'function') {
      ric(run, { timeout: 1200 });
    } else {
      window.setTimeout(run, 120);
    }
  }, []);

  // Ask browser for persistent storage & check if IndexedDB has a newer battle snapshot
  useEffect(() => {
    requestPersistentStorage();
    let cancelled = false;
    void loadActiveBattleAsync().then((idbSnap) => {
      if (cancelled || !idbSnap || userNavigatedRef.current || screenRef.current === 'PLAYING') return;
      if (resumeSnapshot && idbSnap.savedAt <= resumeSnapshot.savedAt) return;
      const targetStage = resolveStageById(idbSnap.stageId);
      if (!targetStage) return;
      setResumeSnapshot(idbSnap);
      setActiveStage(targetStage);
      setEncyclopediaTab(null);
      setScreen('PLAYING');
    });
    return () => {
      cancelled = true;
    };
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (lastAudioRef.current !== save.audio) {
      lastAudioRef.current = save.audio;
      sound.applyAudioSettings(save.audio);
    }
    if (saveDebounceRef.current !== null) {
      window.clearTimeout(saveDebounceRef.current);
      saveDebounceRef.current = null;
    }
    if (lastPersistedSaveRef.current === save) {
      return;
    }
    if (screen === 'PLAYING') {
      // Buffer progress writes generously mid-battle and run only on idle slices (zero frame stalls!)
      saveDebounceRef.current = window.setTimeout(() => {
        saveDebounceRef.current = null;
        const dispatch = () => {
          void saveProgressAsync(saveRef.current).then((res) => {
            if (!res.ok && res.reason === 'offline') {
              setOfflineSaveBlocked(true);
            } else if (res.ok) {
              lastPersistedSaveRef.current = saveRef.current;
              setOfflineSaveBlocked((prev) => (prev ? false : prev));
            }
          });
        };
        const ric = (
          window as unknown as {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          }
        ).requestIdleCallback;
        if (typeof ric === 'function') {
          ric(dispatch, { timeout: 2000 });
        } else {
          dispatch();
        }
      }, 4000);
      return;
    }
    void saveProgressAsync(save).then((res) => {
      if (!res.ok && res.reason === 'offline') {
        setOfflineSaveBlocked(true);
      } else if (res.ok) {
        lastPersistedSaveRef.current = save;
        setOfflineSaveBlocked((prev) => (prev ? false : prev));
      }
    });
    // Defer sync localStorage mirror to idle time so settlement exit/navigation never hitches
    const syncMirror = () => {
      const res = persistSave(saveRef.current);
      if (!res.ok && res.reason === 'offline') {
        setOfflineSaveBlocked(true);
      } else if (res.ok) {
        setOfflineSaveBlocked((prev) => (prev ? false : prev));
      }
    };
    const ric = (
      window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      }
    ).requestIdleCallback;
    if (typeof ric === 'function') {
      ric(syncMirror, { timeout: 1500 });
    } else {
      window.setTimeout(syncMirror, 180);
    }
  }, [save, screen]);

  useEffect(() => {
    const flushExitSave = () => {
      if (saveDebounceRef.current !== null) {
        window.clearTimeout(saveDebounceRef.current);
        saveDebounceRef.current = null;
      }
      persistSave(saveRef.current);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushExitSave();
      }
    };
    const handleOnline = () => {
      setOnline(true);
      void saveProgressAsync(saveRef.current);
      const res = persistSave(saveRef.current);
      if (res.ok) setOfflineSaveBlocked(false);
    };
    const handleOffline = () => {
      setOnline(false);
      setOfflineSaveBlocked(true);
    };
    window.addEventListener('pagehide', flushExitSave);
    window.addEventListener('beforeunload', flushExitSave);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      if (saveDebounceRef.current !== null) {
        window.clearTimeout(saveDebounceRef.current);
        saveDebounceRef.current = null;
      }
      window.removeEventListener('pagehide', flushExitSave);
      window.removeEventListener('beforeunload', flushExitSave);
      document.removeEventListener('visibilitychange', handleVisibility);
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

  const enqueueBadgeToasts = useCallback((badges: MilestoneBadgeDef[]) => {
    if (badges.length === 0) return;
    setBadgeToastQueue((prev) => {
      const seen = new Set(prev.map((b) => b.id));
      const fresh = badges.filter((b) => !seen.has(b.id));
      return fresh.length > 0 ? [...prev, ...fresh] : prev;
    });
  }, []);

  const handleLiveBattleMilestoneCheck = useCallback(
    (progress: {
      isEndless: boolean;
      waveReached: number;
      score: number;
      reactionsDelta: number;
      shieldsDelta: number;
    }): boolean => {
      const current = saveRef.current;
      const nextStats = {
        ...current.endlessStats,
        bestWave: progress.isEndless
          ? Math.max(current.endlessStats.bestWave, progress.waveReached)
          : current.endlessStats.bestWave,
        bestScore: progress.isEndless
          ? Math.max(current.endlessStats.bestScore, progress.score)
          : current.endlessStats.bestScore,
        totalReactions: current.endlessStats.totalReactions + Math.max(0, progress.reactionsDelta),
        totalShieldsBroken: current.endlessStats.totalShieldsBroken + Math.max(0, progress.shieldsDelta),
      };
      const newlyUnlocked = evaluateNewMilestones(
        nextStats,
        current.unlockedAchievements,
        current.stageStars
      );
      if (newlyUnlocked.length === 0) return false;

      const crystalsEarned = newlyUnlocked.reduce((s, b) => s + b.crystalReward, 0);
      const nextSave: SaveProgress = {
        ...current,
        crystals: current.crystals + crystalsEarned,
        unlockedAchievements: Array.from(
          new Set([...current.unlockedAchievements, ...newlyUnlocked.map((b) => b.id)])
        ),
        endlessStats: nextStats,
      };
      saveRef.current = nextSave;
      setSave(nextSave);
      enqueueBadgeToasts(newlyUnlocked);
      return true;
    },
    [enqueueBadgeToasts]
  );

  const applyReactionKillsToBounties = useCallback(
    (
      current: DailyBountyState,
      deltas: Partial<Record<ReactionId, number>>
    ): { next: DailyBountyState; changed: boolean } => {
      const todayKey = getLocalDateKey();
      const base = current && current.dateKey === todayKey ? current : createDailyBountyState(todayKey);
      let totalDelta = 0;
      for (const v of Object.values(deltas)) {
        if (typeof v === 'number' && v > 0) totalDelta += v;
      }
      let changed = base !== current;
      if (totalDelta <= 0) return { next: base, changed };

      const nextTasks = base.tasks.map((task) => {
        const def = getDailyBountyById(task.id);
        if (!def || task.progress >= def.target) return task;
        const inc =
          def.reactionId === 'any'
            ? totalDelta
            : Math.max(0, deltas[def.reactionId] ?? 0);
        if (inc <= 0) return task;
        const nextProgress = Math.min(def.target, task.progress + inc);
        if (nextProgress !== task.progress) {
          changed = true;
          return { ...task, progress: nextProgress };
        }
        return task;
      });
      return { next: { dateKey: todayKey, tasks: nextTasks }, changed };
    },
    []
  );

  const pendingReactionKillsRef = useRef<Partial<Record<ReactionId, number>>>({});
  const rkFlushTimerRef = useRef<number | null>(null);

  const flushPendingReactionKills = useCallback(() => {
    if (rkFlushTimerRef.current !== null) {
      window.clearTimeout(rkFlushTimerRef.current);
      rkFlushTimerRef.current = null;
    }
    const buf = pendingReactionKillsRef.current;
    const keys = Object.keys(buf) as ReactionId[];
    if (keys.length === 0) return;
    pendingReactionKillsRef.current = {};
    const current = saveRef.current;
    const { next, changed } = applyReactionKillsToBounties(current.dailyBounties, buf);
    if (!changed) return;
    const nextSave: SaveProgress = {
      ...current,
      dailyBounties: next,
    };
    saveRef.current = nextSave;
    setSave(nextSave);
  }, [applyReactionKillsToBounties]);

  const handleLiveReactionKills = useCallback(
    (deltas: Partial<Record<ReactionId, number>>) => {
      const buf = pendingReactionKillsRef.current;
      for (const key of Object.keys(deltas) as ReactionId[]) {
        const v = deltas[key] ?? 0;
        if (v > 0) buf[key] = (buf[key] ?? 0) + v;
      }
      if (rkFlushTimerRef.current === null) {
        rkFlushTimerRef.current = window.setTimeout(flushPendingReactionKills, 4000);
      }
    },
    [flushPendingReactionKills]
  );

  useEffect(() => {
    return () => {
      if (rkFlushTimerRef.current !== null) {
        window.clearTimeout(rkFlushTimerRef.current);
        rkFlushTimerRef.current = null;
      }
    };
  }, []);

  const handleClaimDailyBounty = useCallback((taskId: string) => {
    const current = saveRef.current;
    const todayKey = getLocalDateKey();
    if (!current.dailyBounties || current.dailyBounties.dateKey !== todayKey) {
      const refreshed: SaveProgress = {
        ...current,
        dailyBounties: createDailyBountyState(todayKey),
      };
      saveRef.current = refreshed;
      setSave(refreshed);
      return;
    }
    const def = getDailyBountyById(taskId);
    if (!def) return;
    const idx = current.dailyBounties.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return;
    const task = current.dailyBounties.tasks[idx];
    if (task.claimed || task.progress < def.target) return;

    const nextTasks = current.dailyBounties.tasks.map((t, i) =>
      i === idx ? { ...t, claimed: true } : t
    );
    const nextSave: SaveProgress = {
      ...current,
      crystals: current.crystals + def.crystalReward,
      rareMaterials: current.rareMaterials + def.rareMaterialReward,
      gold: current.gold + def.goldReward,
      dailyBounties: {
        ...current.dailyBounties,
        tasks: nextTasks,
      },
    };
    saveRef.current = nextSave;
    setSave(nextSave);
    sound.playAchievement('gold');
  }, []);

  const handleBattleFinish = useCallback(
    (summary: BattleSummary) => {
      userNavigatedRef.current = true;
      const current = saveRef.current;
      const rxDelta = Math.max(0, summary.reactionsTriggered - (summary.committedReactions ?? 0));
      const shDelta = Math.max(0, summary.shieldsBroken - (summary.committedShields ?? 0));
    const rkDeltas: Partial<Record<ReactionId, number>> = { ...pendingReactionKillsRef.current };
    pendingReactionKillsRef.current = {};
    if (rkFlushTimerRef.current !== null) {
      window.clearTimeout(rkFlushTimerRef.current);
      rkFlushTimerRef.current = null;
    }
    if (summary.reactionKills) {
      for (const key of Object.keys(summary.reactionKills) as ReactionId[]) {
        const diff = (summary.reactionKills[key] ?? 0) - (summary.committedReactionKills?.[key] ?? 0);
        if (diff > 0) rkDeltas[key] = (rkDeltas[key] ?? 0) + diff;
      }
    }
      const { next: nextDailyBounties } = applyReactionKillsToBounties(current.dailyBounties, rkDeltas);

      if (summary.isEndless) {
        const entryId = `endless_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const droppedCrystals = summary.arcaneCrystals ?? 0;
        const rareMatBonus = summary.rareMaterialsBonus ?? Math.floor(droppedCrystals / 2);
        const entry: EndlessScoreEntry = {
          id: entryId,
          playerName: current.commanderName,
          playerTitle: current.equippedTitle ?? undefined,
          score: summary.score ?? 0,
          wave: summary.waveReached ?? 1,
          kills: summary.kills,
          reactions: summary.reactionsTriggered,
          buffCount: summary.buffCount ?? 0,
          eliteKills: summary.eliteKills ?? 0,
          arcaneCrystals: droppedCrystals,
          elapsedSeconds: summary.elapsedSeconds,
          dateIso: new Date().toISOString().slice(0, 10),
        };
        const result = insertEndlessScore(current.endlessLeaderboard, entry);
        const nextStats = {
          bestWave: Math.max(current.endlessStats.bestWave, summary.waveReached ?? 1),
          bestScore: Math.max(current.endlessStats.bestScore, summary.score ?? 0),
          totalRuns: current.endlessStats.totalRuns + 1,
          totalKills: current.endlessStats.totalKills + summary.kills,
          totalReactions: current.endlessStats.totalReactions + rxDelta,
          totalShieldsBroken: current.endlessStats.totalShieldsBroken + shDelta,
          totalBuffsPicked: current.endlessStats.totalBuffsPicked + (summary.buffCount ?? 0),
          totalEliteKills: (current.endlessStats.totalEliteKills ?? 0) + (summary.eliteKills ?? 0),
          totalArcaneCrystals: (current.endlessStats.totalArcaneCrystals ?? 0) + droppedCrystals,
        };
        const newlyUnlocked = evaluateNewMilestones(
          nextStats,
          current.unlockedAchievements,
          current.stageStars
        );
        const crystalsEarned = newlyUnlocked.reduce((s, b) => s + b.crystalReward, 0);
        setLastEndlessMeta({
          rank: result.rank,
          isNewRecord: result.isNewRecord,
          entryId,
          newlyUnlocked,
          crystalsEarned,
        });
        setLastCampaignBadges([]);
        enqueueBadgeToasts(newlyUnlocked);
        const nextSave: SaveProgress = {
          ...current,
          gold: current.gold + (summary.rewards?.gold ?? 0),
          xp: current.xp + (summary.rewards?.xp ?? 0),
          shards: current.shards + (summary.rewards?.shards ?? 0),
          crystals: current.crystals + crystalsEarned + droppedCrystals,
          rareMaterials: current.rareMaterials + rareMatBonus,
          unlockedAchievements: Array.from(
            new Set([...current.unlockedAchievements, ...newlyUnlocked.map((b) => b.id)])
          ),
          endlessStats: nextStats,
          endlessLeaderboard: result.board,
          dailyBounties: nextDailyBounties,
        };
        saveRef.current = nextSave;
        setSave(nextSave);
        return;
      }

      const nextStats = {
        ...current.endlessStats,
        totalReactions: current.endlessStats.totalReactions + rxDelta,
        totalShieldsBroken: current.endlessStats.totalShieldsBroken + shDelta,
      };
      const nextStageStars =
        summary.victory && summary.rewards
          ? {
              ...current.stageStars,
              [summary.stageId]: Math.max(current.stageStars[summary.stageId] ?? 0, summary.stars),
            }
          : current.stageStars;
      const newlyUnlocked = evaluateNewMilestones(
        nextStats,
        current.unlockedAchievements,
        nextStageStars
      );
      const crystalsEarned = newlyUnlocked.reduce((s, b) => s + b.crystalReward, 0);
      setLastCampaignBadges(newlyUnlocked);
      enqueueBadgeToasts(newlyUnlocked);

      const nextSave: SaveProgress = {
        ...current,
        gold: current.gold + (summary.victory && summary.rewards ? summary.rewards.gold : 0),
        xp: current.xp + (summary.victory && summary.rewards ? summary.rewards.xp : 0),
        shards: current.shards + (summary.victory && summary.rewards ? summary.rewards.shards : 0),
        rareMaterials:
          current.rareMaterials +
          (summary.victory && summary.rewards ? summary.rewards.rareMaterials ?? 0 : 0),
        crystals: current.crystals + crystalsEarned,
        stageStars: nextStageStars,
        unlockedAchievements: Array.from(
          new Set([...current.unlockedAchievements, ...newlyUnlocked.map((b) => b.id)])
        ),
        endlessStats: nextStats,
        dailyBounties: nextDailyBounties,
      };
      saveRef.current = nextSave;
      setSave(nextSave);
    },
    [applyReactionKillsToBounties, enqueueBadgeToasts]
  );

  const handleSelectStage = useCallback((stage: StageDef) => {
    userNavigatedRef.current = true;
    sound.playSelect();
    scheduleIdleClearBattle();
    setResumeSnapshot(null);
    setLastEndlessMeta(null);
    setLastCampaignBadges([]);
    setActiveStage(stage);
    setScreen('PLAYING');
  }, [scheduleIdleClearBattle]);

  const handleConsumeSnapshot = useCallback(() => {
    setResumeSnapshot(null);
  }, []);

  const handleExitToSelect = useCallback(() => {
    userNavigatedRef.current = true;
    flushPendingReactionKills();
    scheduleIdleClearBattle();
    setResumeSnapshot(null);
    setLastCampaignBadges([]);
    setBattleHasBoss(false);
    setScreen('STAGE_SELECT');
  }, [flushPendingReactionKills, scheduleIdleClearBattle]);

  const handleNextStage = useCallback((stage: StageDef) => {
    userNavigatedRef.current = true;
    scheduleIdleClearBattle();
    setResumeSnapshot(null);
    setLastCampaignBadges([]);
    setBattleHasBoss(false);
    setActiveStage(stage);
  }, [scheduleIdleClearBattle]);

  const handleOpenAudioSettings = useCallback(() => {
    sound.unlock();
    sound.playSelect();
    setShowAudioSettings(true);
  }, []);

  const handleOpenEncyclopediaFromBattle = useCallback((tab?: EncyclopediaTab) => {
    setEncyclopediaTab(tab ?? 'reactions');
  }, []);

  const handleOpenLeaderboard = useCallback(() => {
    setShowLeaderboard(true);
  }, []);

  const handleOfflineSaveRejected = useCallback((offline: boolean) => {
    setOfflineSaveBlocked(offline);
  }, []);

  const handleGoldenComplete = useCallback((id: string) => {
    setGoldenBurst((cur) => (cur?.id === id ? null : cur));
  }, []);

  const handleBackTitle = useCallback(() => {
    userNavigatedRef.current = true;
    setScreen('TITLE');
  }, []);

  const nextStage = getNextStageFor(activeStage);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e141c]">
      {/* TITLE SCREEN */}
      {screen === 'TITLE' && (
        <div
          className="relative w-full h-full overflow-y-auto tactical-scroll px-4 sm:px-6 text-center"
          style={{
            background: 'radial-gradient(circle at 50% 45%, #1c2436 0%, #0e141c 75%)',
          }}
        >
          {!heroImgFailed && (
            <img
              src={titleHeroBackdrop}
              alt="元素防线主视觉"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="pointer-events-none select-none fixed inset-0 w-full h-full object-cover object-center opacity-75"
            />
          )}
          <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#0b1019]/70 via-[#0b1019]/58 to-[#0b1019]/88" />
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

          <div className="relative z-10 min-h-full flex flex-col items-center py-12 sm:py-10 [@media(max-height:500px)]:py-3 mx-auto max-w-3xl">
            <div className="my-auto w-full flex flex-col items-center">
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
              <p className="text-sm sm:text-base [@media(max-height:500px)]:text-xs font-medium text-slate-300/90 tracking-widest mt-3 [@media(max-height:500px)]:mt-1.5">
                Element Frontline · 2D 横屏像素元素塔防
              </p>

              <p className="text-sm [@media(max-height:500px)]:text-xs text-slate-200/90 mt-5 [@media(max-height:500px)]:mt-2.5 leading-relaxed max-w-lg">
                部署八名像素干员（支持重复上场与全键盘操作），驾驭八种元素反应与六路战场机关，横跨四章二十关与无限征途，迎战远程炮兵编队与三大元素主宰。
              </p>

              {/* Primary & Secondary Action Hierarchy */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-7 [@media(max-height:500px)]:mt-4">
                <button
                  type="button"
                  onClick={() => {
                    userNavigatedRef.current = true;
                    sound.playSelect();
                    setScreen('STAGE_SELECT');
                  }}
                  className="inline-flex items-center gap-2 px-6 sm:px-8 py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 transition-colors shadow-lg whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  开始作战
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectStage(ENDLESS_STAGE)}
                  className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 bg-[#141d2b]/92 border border-purple-400/50 text-purple-200 hover:bg-[#1b273a] hover:border-purple-300/70 hover:text-white font-semibold text-xs sm:text-sm rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 transition-colors whitespace-nowrap"
                >
                  <InfinityIcon className="w-4 h-4 text-purple-300" />
                  边境无尽裂隙
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 mt-3 [@media(max-height:500px)]:mt-2">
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
                      type="button"
                      onClick={() => {
                        sound.playSelect();
                        setEncyclopediaTab('operators');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 bg-[#121a26]/90 border border-slate-700/80 text-slate-100 hover:bg-slate-800 hover:border-slate-500 font-medium text-xs rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 transition-colors whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-emerald-300" />
                      <span>干员升级</span>
                      {upgradableCount > 0 && (
                        <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-amber-400 text-slate-950 rounded leading-none tabular-nums">
                          {upgradableCount}
                        </span>
                      )}
                    </button>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => {
                    sound.playSelect();
                    setEncyclopediaTab('enemies');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 bg-[#121a26]/90 border border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:border-slate-500 hover:text-white font-medium text-xs rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 transition-colors whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5 text-slate-300" />
                  怪物图鉴
                </button>
                <button
                  type="button"
                  onClick={() => setEncyclopediaTab('profile')}
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 bg-[#121a26]/90 border border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:border-slate-500 hover:text-white font-medium text-xs rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-colors whitespace-nowrap font-mono tabular-nums"
                >
                  <Award className="w-3.5 h-3.5 text-amber-300" />
                  <span className="font-sans">档案徽章</span>
                  <span className="text-[11px] text-amber-300">
                    {save.unlockedAchievements.length}/{ENDLESS_MILESTONES.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLeaderboard(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 bg-[#121a26]/90 border border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:border-slate-500 hover:text-white font-medium text-xs rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-colors whitespace-nowrap"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  排行榜
                </button>
              </div>

              <div className="w-full mt-5 sm:mt-6 [@media(max-height:500px)]:mt-3 text-left">
                <DailyBountyPanel
                  dailyBounties={save.dailyBounties}
                  rareMaterials={save.rareMaterials}
                  onClaim={handleClaimDailyBounty}
                  variant="title"
                />
              </div>

              <div className="mt-5 sm:mt-6 [@media(max-height:500px)]:mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] sm:text-xs text-slate-300/85">
                <span>20 关+无限征途</span>
                <span aria-hidden="true">·</span>
                <span>28 种像素元素怪兽</span>
                <span aria-hidden="true">·</span>
                <span>7 类战场机关</span>
                <span aria-hidden="true">·</span>
                <span>高强度无尽裂隙 & 全键盘操作</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STAGE SELECT */}
      {screen === 'STAGE_SELECT' && (
        <StageSelectView
          save={save}
          onSelectStage={handleSelectStage}
          onBackTitle={handleBackTitle}
          onOpenEncyclopedia={(tab) => setEncyclopediaTab(tab ?? 'operators')}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onOpenAudioSettings={() => {
            sound.unlock();
            sound.playSelect();
            setShowAudioSettings(true);
          }}
          onToggleMute={handleToggleMute}
          onClaimBounty={handleClaimDailyBounty}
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
          lastCampaignBadges={lastCampaignBadges}
          initialSnapshot={resumeSnapshot}
          onConsumeSnapshot={handleConsumeSnapshot}
          onBattleFinish={handleBattleFinish}
          onLiveBattleMilestoneCheck={handleLiveBattleMilestoneCheck}
          onLiveReactionKills={handleLiveReactionKills}
          onExitToSelect={handleExitToSelect}
          onNextStage={handleNextStage}
          onToggleMute={handleToggleMute}
          onOpenAudioSettings={handleOpenAudioSettings}
          isAudioSettingsOpen={showAudioSettings}
          onBossPresenceChange={setBattleHasBoss}
          onOpenEncyclopedia={handleOpenEncyclopediaFromBattle}
          onOpenLeaderboard={handleOpenLeaderboard}
          onOfflineSaveRejected={handleOfflineSaveRejected}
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

      {/* Full-Screen Golden Light Celebration Overlay (achievement unlock) */}
      <GoldenCelebrationOverlay
        event={goldenBurst}
        onComplete={handleGoldenComplete}
      />

      {/* Top-Right Achievement Unlock Toast (non-interrupting, animated + SFX) */}
      {activeToastBadge && (
        <AchievementToast
          badge={activeToastBadge}
          queueCount={badgeToastQueue.length}
          inBattle={screen === 'PLAYING'}
          onDismiss={handleDismissBadgeToast}
        />
      )}

      {/* Portrait Mobile Orientation Guide (dismissible so mobile portrait stays usable) */}
      {!portraitDismissed && (
        <div className="landscape-hint fixed inset-0 z-[100] flex-col items-center justify-center gap-4 bg-[#0b111a]/96 p-6 text-center">
          <RotateCw className="w-10 h-10 text-amber-400" style={{ animation: 'portrait-alert 2s infinite' }} />
          <h2 className="text-lg font-bold text-slate-100">建议横屏游玩</h2>
          <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
            《元素防线》采用 16:9 横屏六路战场设计，旋转设备至横屏可获得最佳部署视野与触控热区。
          </p>
          <button
            type="button"
            onClick={() => setPortraitDismissed(true)}
            className="px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg transition-colors"
          >
            继续竖屏浏览
          </button>
        </div>
      )}
    </div>
  );
}
