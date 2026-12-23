import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  FastForward,
  Gem,
  Keyboard,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  ELEMENT_META,
  ELEMENTAL_RESONANCES,
  ELITE_AFFIX_BY_ID,
  ENDLESS_BUFF_BY_ID,
  ENEMIES,
  OPERATORS,
  OPERATOR_BY_ID,
  REACTION_BY_ID,
  SKILL_HOTKEYS,
  TACTICAL_BONDS,
  TEMP_DROP_BUFF_BY_ID,
  detectPreferredGridRows,
  getNewSynergiesIfDeployed,
} from '../game/data';
import { GameEngine } from '../game/engine';
import {
  BoardLayout,
  computeBoardLayout,
  pointToCell,
  renderBattlefield,
} from '../game/renderer';
import { sound } from '../game/sound';
import { clearActiveBattle, saveActiveBattleRaw } from '../game/storage';
import {
  clearActiveBattleAsync,
  saveActiveBattleJsonAsync,
} from '../game/asyncStorage';
import {
  BattleSummary,
  EndlessBuffRarity,
  HudSnapshot,
  MilestoneBadgeDef,
  ReactionId,
  SaveProgress,
  SerializedBattleState,
  StageDef,
} from '../game/types';
import { BadgeEmblem } from './BadgeEmblem';
import { EncyclopediaTab } from './EncyclopediaModal';
import { ElementGlyph, OperatorEmblem } from './OperatorIcon';
import { PixelSprite } from './PixelSprite';

interface BattleViewProps {
  stage: StageDef;
  save: SaveProgress;
  nextStage: StageDef | null;
  lastEndlessMeta?: {
    rank: number | null;
    isNewRecord: boolean;
    entryId: string;
    newlyUnlocked?: MilestoneBadgeDef[];
    crystalsEarned?: number;
  } | null;
  lastCampaignBadges?: MilestoneBadgeDef[];
  onBattleFinish: (summary: BattleSummary) => void;
  onLiveBattleMilestoneCheck?: (progress: {
    isEndless: boolean;
    waveReached: number;
    score: number;
    reactionsDelta: number;
    shieldsDelta: number;
  }) => boolean;
  onLiveReactionKills?: (deltas: Partial<Record<ReactionId, number>>) => void;
  onExitToSelect: () => void;
  onNextStage: (stage: StageDef) => void;
  onToggleMute: () => void;
  onOpenAudioSettings?: () => void;
  isAudioSettingsOpen?: boolean;
  onBossPresenceChange?: (hasBoss: boolean) => void;
  onOpenEncyclopedia: (tab?: EncyclopediaTab) => void;
  onOpenLeaderboard?: () => void;
  initialSnapshot?: SerializedBattleState | null;
  onConsumeSnapshot?: () => void;
  onOfflineSaveRejected?: (offline: boolean) => void;
}

const RARITY_LABELS: Record<EndlessBuffRarity, { text: string; color: string; border: string }> = {
  common: { text: '普通', color: '#CBD5E1', border: 'rgba(148,163,184,0.45)' },
  rare: { text: '稀有', color: '#7DD3FC', border: 'rgba(56,189,248,0.6)' },
  epic: { text: '史诗', color: '#E9D5FF', border: 'rgba(192,132,252,0.72)' },
};

export const BattleView = React.memo(function BattleView({
  stage,
  save,
  nextStage,
  lastEndlessMeta,
  lastCampaignBadges = [],
  onBattleFinish,
  onLiveBattleMilestoneCheck,
  onLiveReactionKills,
  onExitToSelect,
  onNextStage,
  onToggleMute,
  onOpenAudioSettings,
  isAudioSettingsOpen = false,
  onBossPresenceChange,
  onOpenEncyclopedia,
  onOpenLeaderboard,
  initialSnapshot,
  onConsumeSnapshot,
  onOfflineSaveRejected,
}: BattleViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const layoutRef = useRef<BoardLayout>(computeBoardLayout(1280, 520, detectPreferredGridRows()));
  const hoverCellRef = useRef<{ row: number; col: number } | null>(null);
  const hoverBufRef = useRef<{ row: number; col: number; deployingDefId: string }>({
    row: -1,
    col: -1,
    deployingDefId: '',
  });
  const deployingRef = useRef<string | null>(null);
  const finishReportedRef = useRef(false);
  const skipAutosaveRef = useRef(false);
  const initialSnapRef = useRef<SerializedBattleState | null | undefined>(initialSnapshot);
  const consumeSnapRef = useRef(onConsumeSnapshot);
  useEffect(() => {
    consumeSnapRef.current = onConsumeSnapshot;
  }, [onConsumeSnapshot]);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [deployingDefId, setDeployingDefId] = useState<string | null>(null);
  const [isDraggingCard, setIsDraggingCard] = useState(false);
  const [showTip, setShowTip] = useState(true);
  const [showBuffList, setShowBuffList] = useState(false);
  const [showHotkeys, setShowHotkeys] = useState(false);
  const [showSynergies, setShowSynergies] = useState(false);
  const [recoveredRun, setRecoveredRun] = useState(false);
  const needsRedrawRef = useRef(true);
  const deferredSaveTimerRef = useRef<number | null>(null);
  const settlementTimerRef = useRef<number | null>(null);
  const saveStepRef = useRef<(() => string | null) | null>(null);
  const battleDirtyRef = useRef(false);

  const deployedKey = hud
    ? OPERATORS.map((op) => hud.deployedCounts[op.id] ?? 0).join(',')
    : '';
  const newSynergiesByOp = useMemo(() => {
    const counts = hud?.deployedCounts ?? {};
    const out: Record<string, string[]> = {};
    for (const op of OPERATORS) {
      out[op.id] = getNewSynergiesIfDeployed(counts, op.id);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deployedKey]);

  const unifiedSkillStats = useMemo(() => {
    const list = hud?.deployedQuickList;
    if (!list || list.length === 0) {
      return {
        deployedCount: 0,
        readyCount: 0,
        activeCount: 0,
        maxActiveLeft: 0,
        minCdLeft: Infinity,
      };
    }
    let readyCount = 0;
    let activeCount = 0;
    let maxActiveLeft = 0;
    let minCdLeft = Infinity;
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (item.skillActiveLeft > 0) {
        activeCount++;
        if (item.skillActiveLeft > maxActiveLeft) maxActiveLeft = item.skillActiveLeft;
      } else if (item.skillCdLeft <= 0) {
        readyCount++;
      } else if (item.skillCdLeft < minCdLeft) {
        minCdLeft = item.skillCdLeft;
      }
    }
    return {
      deployedCount: list.length,
      readyCount,
      activeCount,
      maxActiveLeft,
      minCdLeft,
    };
  }, [hud?.deployedQuickList]);

  useEffect(() => {
    deployingRef.current = deployingDefId;
    needsRedrawRef.current = true;
  }, [deployingDefId]);

  const levelsRef = useRef(save.operatorLevels);
  const finishCbRef = useRef(onBattleFinish);
  useEffect(() => {
    levelsRef.current = save.operatorLevels;
    if (engineRef.current) {
      engineRef.current.operatorLevels = save.operatorLevels;
    }
  }, [save.operatorLevels]);
  useEffect(() => {
    finishCbRef.current = onBattleFinish;
  }, [onBattleFinish]);

  const offlineCbRef = useRef(onOfflineSaveRejected);
  useEffect(() => {
    offlineCbRef.current = onOfflineSaveRejected;
  }, [onOfflineSaveRejected]);

  const liveMilestoneCbRef = useRef(onLiveBattleMilestoneCheck);
  useEffect(() => {
    liveMilestoneCbRef.current = onLiveBattleMilestoneCheck;
  }, [onLiveBattleMilestoneCheck]);
  const liveReactionKillsCbRef = useRef(onLiveReactionKills);
  useEffect(() => {
    liveReactionKillsCbRef.current = onLiveReactionKills;
  }, [onLiveReactionKills]);

  const scheduleIdleClearActiveBattle = useCallback(() => {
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

  const persistCurrentBattle = useCallback((flushSyncOnExit = false) => {
    if (deferredSaveTimerRef.current !== null) {
      window.clearTimeout(deferredSaveTimerRef.current);
      deferredSaveTimerRef.current = null;
    }
    const eng = engineRef.current;
    if (!eng || skipAutosaveRef.current) return;
    if (eng.phase === 'VICTORY' || eng.phase === 'DEFEAT') {
      saveStepRef.current = null;
      if (flushSyncOnExit) {
        clearActiveBattle();
        void clearActiveBattleAsync();
      } else {
        scheduleIdleClearActiveBattle();
      }
      battleDirtyRef.current = false;
      return;
    }
    if (flushSyncOnExit) {
      // Cancel any in-flight sliced job and flush one authoritative snapshot synchronously on tab hide/exit
      saveStepRef.current = null;
      battleDirtyRef.current = false;
      const snap = eng.serializeSnapshot();
      const raw = JSON.stringify(snap);
      void saveActiveBattleJsonAsync(raw).then((res) => {
        if (!res.ok && res.reason === 'offline') {
          offlineCbRef.current?.(true);
        } else if (res.ok) {
          offlineCbRef.current?.(false);
        }
      });
      const res = saveActiveBattleRaw(raw);
      if (!res.ok && res.reason === 'offline') {
        offlineCbRef.current?.(true);
      }
      return;
    }
    // Start a non-blocking, time-sliced buffered save job that runs alongside gameplay (zero frame stalls!)
    battleDirtyRef.current = false;
    saveStepRef.current = eng.createBufferedSnapshotStep(14);
  }, [scheduleIdleClearActiveBattle]);

  const scheduleDeferredBattleSave = useCallback(() => {
    battleDirtyRef.current = true;
    if (skipAutosaveRef.current || deferredSaveTimerRef.current !== null) return;
    deferredSaveTimerRef.current = window.setTimeout(() => {
      deferredSaveTimerRef.current = null;
      persistCurrentBattle(false);
    }, 1200);
  }, [persistCurrentBattle]);

  const initEngine = useCallback((useSnapshot?: SerializedBattleState | null) => {
    if (settlementTimerRef.current !== null) {
      window.clearTimeout(settlementTimerRef.current);
      settlementTimerRef.current = null;
    }
    finishReportedRef.current = false;
    skipAutosaveRef.current = false;
    battleDirtyRef.current = false;
    saveStepRef.current = null;
    const preferredRows = detectPreferredGridRows();
    const engine = new GameEngine(
      stage,
      levelsRef.current,
      (summary) => {
        skipAutosaveRef.current = true;
        saveStepRef.current = null;
        scheduleIdleClearActiveBattle();
        if (!finishReportedRef.current) {
          finishReportedRef.current = true;
          // Show settlement modal IMMEDIATELY on the exact frame the battle finishes (zero extra click!)
          if (engineRef.current) {
            setHud(engineRef.current.getHudSnapshot());
          }
          // Defer heavy App stats/achievement/save writes slightly so the settlement modal paints at 60fps first
          settlementTimerRef.current = window.setTimeout(() => {
            settlementTimerRef.current = null;
            finishCbRef.current(summary);
          }, 60);
        }
      },
      preferredRows
    );
    let didRestore = false;
    if (useSnapshot && useSnapshot.stageId === stage.id) {
      didRestore = engine.restoreSnapshot(useSnapshot);
    }
    engineRef.current = engine;
    const container = containerRef.current;
    if (container) {
      layoutRef.current = computeBoardLayout(
        Math.max(320, container.clientWidth),
        Math.max(200, container.clientHeight),
        engine.gridRows
      );
      needsRedrawRef.current = true;
    }
    setRecoveredRun(didRestore);
    setDeployingDefId(null);
    setShowTip(!didRestore);
    setHud(engine.getHudSnapshot());
    if (didRestore) {
      consumeSnapRef.current?.();
    } else {
      scheduleDeferredBattleSave();
    }
  }, [stage, scheduleDeferredBattleSave, scheduleIdleClearActiveBattle]);

  useEffect(() => {
    const snap = initialSnapRef.current;
    initialSnapRef.current = null;
    initEngine(snap);
  }, [initEngine]);

  // Persist snapshot strictly when leaving/hiding the page (never on becoming visible)
  useEffect(() => {
    const handleUnload = () => {
      persistCurrentBattle(true);
    };
    const handleVisibilitySave = () => {
      if (document.visibilityState === 'hidden') {
        persistCurrentBattle(true);
      }
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);
    document.addEventListener('visibilitychange', handleVisibilitySave);
    return () => {
      if (deferredSaveTimerRef.current !== null) {
        window.clearTimeout(deferredSaveTimerRef.current);
        deferredSaveTimerRef.current = null;
      }
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
      document.removeEventListener('visibilitychange', handleVisibilitySave);
    };
  }, [persistCurrentBattle]);

  // Main animation loop (60Hz fixed timestep accumulator + decoupled render + sliced buffered autosave)
  useEffect(() => {
    const FIXED_STEP = 1 / 60;
    const MAX_FRAME_DT = 0.2;
    const MAX_STEPS_PER_FRAME = 4;

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let hudTimer = 0;
    let saveTimer = 0;
    let lastSavedWave = -1;
    let lastMilestoneWave = -1;
    let lastMilestoneScore = -1;
    let loggedLoopError = false;
    let lastRenderedPhase: string | null = null;
    let lastSyncedPhase: string | null = null;
    let lastSyncedHadBuff = false;
    let lastSyncedEngine: GameEngine | null = null;
    needsRedrawRef.current = true;

    const drawNow = (now: number) => {
      const engine = engineRef.current;
      const canvas = canvasRef.current;
      if (!engine || !canvas) return;
      let ctx = ctxRef.current;
      if (!ctx) {
        ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctxRef.current = ctx;
      }
      const layout = layoutRef.current;
      const dpr = canvas.width / Math.max(1, layout.width);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const hc = hoverCellRef.current;
      const depId = deployingRef.current;
      let hover: { row: number; col: number; deployingDefId: string } | null = null;
      if (hc && depId) {
        const buf = hoverBufRef.current;
        buf.row = hc.row;
        buf.col = hc.col;
        buf.deployingDefId = depId;
        hover = buf;
      }
      renderBattlefield(ctx, engine, layout, hover, now * 0.001, dpr);
      needsRedrawRef.current = false;
      lastRenderedPhase = engine.phase;
    };

    const resizeCanvas = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(200, container.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      // Only reallocate backing store when dimensions meaningfully change (avoids spurious clears/flashes)
      if (Math.abs(canvas.width - targetW) >= 4 || Math.abs(canvas.height - targetH) >= 4) {
        canvas.width = targetW;
        canvas.height = targetH;
        ctxRef.current = canvas.getContext('2d');
      } else if (!ctxRef.current) {
        ctxRef.current = canvas.getContext('2d');
      }
      layoutRef.current = computeBoardLayout(
        w,
        h,
        engineRef.current?.gridRows ?? detectPreferredGridRows(window.innerWidth, window.innerHeight)
      );
      needsRedrawRef.current = true;
      // Draw immediately on resize/mount so there is never a blank frame
      drawNow(performance.now());
    };

    let resizeRaf = 0;
    const onResize = () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        resizeCanvas();
      });
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        lastTime = performance.now();
        accumulator = 0;
        needsRedrawRef.current = true;
      }
    };

    resizeCanvas();
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      const frameDt = Math.min(MAX_FRAME_DT, Math.max(0, rawDt));
      lastTime = now;

      const engine = engineRef.current;
      const canvas = canvasRef.current;
      if (engine && canvas && !document.hidden) {
        if (engine !== lastSyncedEngine) {
          lastSyncedEngine = engine;
          lastSyncedPhase = null;
          lastSyncedHadBuff = false;
          lastSavedWave = -1;
        }
        try {
          if (engine.phase === 'PLAYING' && !engine.pendingBuffChoices) {
            accumulator += frameDt;
            let steps = 0;
            while (accumulator >= FIXED_STEP && steps < MAX_STEPS_PER_FRAME) {
              engine.update(FIXED_STEP);
              accumulator -= FIXED_STEP;
              steps++;
              if (engine.phase !== 'PLAYING') {
                accumulator = 0;
                break;
              }
            }
            // Drop excess debt after a severe external stall to prevent spiral of death
            if (steps >= MAX_STEPS_PER_FRAME && accumulator > FIXED_STEP) {
              accumulator = 0;
            }
          } else {
            accumulator = 0;
          }

          // Failsafe instant UI sync: never wait for a click when battle ends or endless wave-clear buff pops
          const hasBuffNow = Boolean(engine.pendingBuffChoices);
          if (
            (engine.phase === 'VICTORY' || engine.phase === 'DEFEAT') &&
            lastSyncedPhase !== engine.phase
          ) {
            lastSyncedPhase = engine.phase;
            lastSyncedHadBuff = hasBuffNow;
            setHud(engine.getHudSnapshot());
            needsRedrawRef.current = true;
          } else if (hasBuffNow && !lastSyncedHadBuff) {
            lastSyncedHadBuff = true;
            setHud(engine.getHudSnapshot());
          } else if (!hasBuffNow && lastSyncedHadBuff) {
            lastSyncedHadBuff = false;
          }

          const shouldRender =
            needsRedrawRef.current ||
            engine.phase === 'PLAYING' ||
            engine.phase !== lastRenderedPhase;

          if (shouldRender) {
            drawNow(now);
          }

          // Advance buffered time-sliced save by 1 tiny chunk (<0.25ms) alongside gameplay
          const saveStep = saveStepRef.current;
          if (saveStep && !skipAutosaveRef.current) {
            const jsonResult = saveStep();
            if (jsonResult !== null) {
              saveStepRef.current = null;
              void saveActiveBattleJsonAsync(jsonResult).then((res) => {
                if (!res.ok && res.reason === 'offline') {
                  offlineCbRef.current?.(true);
                } else if (res.ok) {
                  offlineCbRef.current?.(false);
                }
              });
            }
          }

          if (engine.phase === 'PLAYING') {
            hudTimer += Math.min(frameDt, 0.05);
            if (hudTimer >= 0.34) {
              hudTimer = 0;
              lastSyncedPhase = engine.phase;
              lastSyncedHadBuff = Boolean(engine.pendingBuffChoices);
              setHud(engine.getHudSnapshot());

              const rxDelta = Math.max(0, engine.reactionsCount - engine.committedReactions);
              const shDelta = Math.max(0, engine.shieldsBroken - engine.committedShields);
              const curWave = engine.isEndless ? Math.max(1, engine.endlessWaveIndex) : engine.waveCurrent;
              if (
                liveMilestoneCbRef.current &&
                (rxDelta > 0 ||
                  shDelta > 0 ||
                  (engine.isEndless && (curWave > lastMilestoneWave || engine.score > lastMilestoneScore)))
              ) {
                lastMilestoneWave = curWave;
                lastMilestoneScore = engine.score;
                const unlockedAny = liveMilestoneCbRef.current({
                  isEndless: engine.isEndless,
                  waveReached: curWave,
                  score: engine.score,
                  reactionsDelta: rxDelta,
                  shieldsDelta: shDelta,
                });
                if (unlockedAny) {
                  engine.committedReactions = engine.reactionsCount;
                  engine.committedShields = engine.shieldsBroken;
                }
              }

              if (liveReactionKillsCbRef.current && engine.reactionKillsDirty) {
                engine.reactionKillsDirty = false;
                const rkDeltas: Partial<Record<ReactionId, number>> = {};
                let hasRkDelta = false;
                for (const key of Object.keys(engine.reactionKills) as ReactionId[]) {
                  const cur = engine.reactionKills[key] ?? 0;
                  const prev = engine.committedReactionKills[key] ?? 0;
                  if (cur > prev) {
                    rkDeltas[key] = cur - prev;
                    hasRkDelta = true;
                  }
                }
                if (hasRkDelta) {
                  liveReactionKillsCbRef.current(rkDeltas);
                  engine.committedReactionKills = { ...engine.reactionKills };
                }
              }
            }

            if (lastSavedWave < 0) {
              lastSavedWave = engine.waveCurrent;
            }
            saveTimer += Math.min(frameDt, 0.05);
            if (engine.waveCurrent > lastSavedWave) {
              lastSavedWave = engine.waveCurrent;
              saveTimer = 0;
              scheduleDeferredBattleSave();
            } else if (saveTimer >= 35 && battleDirtyRef.current) {
              saveTimer = 0;
              scheduleDeferredBattleSave();
            }
          }
        } catch (err) {
          if (!loggedLoopError) {
            loggedLoopError = true;
            console.error('Battle loop error caught:', err);
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      if (settlementTimerRef.current !== null) {
        window.clearTimeout(settlementTimerRef.current);
        settlementTimerRef.current = null;
      }
      ctxRef.current = null;
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [scheduleDeferredBattleSave]);

  const syncHud = () => {
    needsRedrawRef.current = true;
    if (engineRef.current) setHud(engineRef.current.getHudSnapshot());
  };

  const handleExit = useCallback(() => {
    skipAutosaveRef.current = true;
    scheduleIdleClearActiveBattle();
    onExitToSelect();
  }, [onExitToSelect, scheduleIdleClearActiveBattle]);

  const handleTogglePause = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    if (eng.phase === 'PLAYING') eng.phase = 'PAUSED';
    else if (eng.phase === 'PAUSED') {
      eng.phase = 'PLAYING';
      setRecoveredRun(false);
    }
    syncHud();
    if (eng.phase === 'PAUSED') {
      scheduleDeferredBattleSave();
    }
  }, [scheduleDeferredBattleSave]);

  const handleToggleSpeed = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.speed = eng.speed === 1 ? 2 : 1;
    sound.playSelect();
    syncHud();
    scheduleDeferredBattleSave();
  }, [scheduleDeferredBattleSave]);

  const handleCastAllSkills = useCallback(() => {
    const eng = engineRef.current;
    if (!eng || eng.phase !== 'PLAYING') return;
    const cast = eng.triggerAllReadySkills();
    if (cast > 0) {
      syncHud();
    }
  }, []);

  const handleRestart = useCallback(() => {
    scheduleIdleClearActiveBattle();
    initEngine(null);
    sound.playSelect();
  }, [initEngine, scheduleIdleClearActiveBattle]);

  // Full keyboard shortcuts (PC):
  // 1-8 deploy card (supports duplicates), Q-P trigger slot skill, Shift+Q-P retreat slot,
  // V trigger selected op skill, X/Backspace/Delete retreat selected op, Tab cycle selected op,
  // F speed, Space pause, Esc cancel, H toggle shortcut legend.
  const hasBossBar = Boolean(hud?.bossBar);
  useEffect(() => {
    onBossPresenceChange?.(hasBossBar);
  }, [hasBossBar, onBossPresenceChange]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isAudioSettingsOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const eng = engineRef.current;
      if (!eng) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePause();
        return;
      }
      const lower = e.key.toLowerCase();
      if (lower === 'h' || e.key === '?') {
        e.preventDefault();
        setShowHotkeys((prev) => !prev);
        return;
      }
      if (lower === 'f' && !e.shiftKey) {
        handleToggleSpeed();
        return;
      }
      if (e.key === 'Escape') {
        setDeployingDefId(null);
        setShowHotkeys(false);
        eng.selectedOpUid = null;
        eng.selectedEnemyUid = null;
        syncHud();
        return;
      }
      if (eng.pendingBuffChoices) {
        if (e.key === '1' || e.key === '2' || e.key === '3') {
          const choice = eng.pendingBuffChoices[parseInt(e.key, 10) - 1];
          if (choice && eng.selectEndlessBuff(choice.id)) {
            syncHud();
          }
        }
        return;
      }
      if (e.key >= '1' && e.key <= '8' && !e.shiftKey) {
        const op = OPERATORS[parseInt(e.key, 10) - 1];
        if (op) {
          setDeployingDefId((prev) => (prev === op.id ? null : op.id));
          sound.playSelect();
        }
        return;
      }
      if (eng.phase !== 'PLAYING') return;

      if (e.key === 'Tab') {
        e.preventDefault();
        if (eng.cycleSelectedOperator(e.shiftKey ? -1 : 1)) {
          setDeployingDefId(null);
          syncHud();
        }
        return;
      }
      if (e.key === ']' || e.key === '[') {
        if (eng.cycleSelectedOperator(e.key === ']' ? 1 : -1)) {
          setDeployingDefId(null);
          syncHud();
        }
        return;
      }

      // Unified one-tap skill release for ALL ready operators (G)
      if (lower === 'g' && !e.shiftKey) {
        handleCastAllSkills();
        return;
      }

      // Trigger skill / retreat currently selected operator
      if (lower === 'v' && eng.selectedOpUid !== null) {
        if (eng.triggerSkill(eng.selectedOpUid)) syncHud();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (eng.selectedOpUid !== null && eng.retreatOperator(eng.selectedOpUid)) {
          syncHud();
          scheduleDeferredBattleSave();
        }
        return;
      }
      if ((lower === 'x' || e.key === 'Delete') && eng.selectedOpUid !== null) {
        e.preventDefault();
        if (eng.retreatOperator(eng.selectedOpUid)) {
          syncHud();
          scheduleDeferredBattleSave();
        }
        return;
      }

      // Slot-based skill (Q..P) and Shift+Slot direct retreat (Shift+Q..P)
      const sIdx = SKILL_HOTKEYS.findIndex((k) => k.toLowerCase() === lower);
      if (sIdx !== -1) {
        if (e.shiftKey) {
          e.preventDefault();
          if (eng.retreatOperatorBySlot(sIdx)) {
            syncHud();
            scheduleDeferredBattleSave();
          }
        } else {
          if (eng.triggerSkillBySlot(sIdx)) syncHud();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCastAllSkills, handleTogglePause, handleToggleSpeed, isAudioSettingsOpen, scheduleDeferredBattleSave]);

  // Canvas pointer mapping
  const getCellFromClient = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return pointToCell(layoutRef.current, clientX - rect.left, clientY - rect.top);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const next = getCellFromClient(e.clientX, e.clientY);
    const prev = hoverCellRef.current;
    if (next?.row !== prev?.row || next?.col !== prev?.col) {
      hoverCellRef.current = next;
      if (deployingRef.current) {
        needsRedrawRef.current = true;
      }
    }
  };

  const handleCanvasPointerLeave = () => {
    if (!isDraggingCard && hoverCellRef.current !== null) {
      hoverCellRef.current = null;
      if (deployingRef.current) {
        needsRedrawRef.current = true;
      }
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) {
      setDeployingDefId(null);
      return;
    }
    const eng = engineRef.current;
    if (!eng || eng.phase !== 'PLAYING') return;
    const cell = getCellFromClient(e.clientX, e.clientY);

    if (deployingDefId && cell) {
      const ok = eng.deployOperator(deployingDefId, cell.row, cell.col);
      if (ok) {
        setDeployingDefId(null);
        setShowTip(false);
        syncHud();
        scheduleDeferredBattleSave();
      }
      return;
    }

    // Select deployed operator or enemy on click
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const layout = layoutRef.current;

    if (cell) {
      const op = eng.operators.find((o) => o.row === cell.row && o.col === cell.col);
      if (op) {
        eng.selectedOpUid = op.uid;
        eng.selectedEnemyUid = null;
        sound.playSelect();
        syncHud();
        return;
      }
    }

    // Check enemy hit test (include airborne vertical offset for flying monsters)
    let foundEnemy = null;
    let bestDist = 46;
    for (const en of eng.enemies) {
      const eDef = ENEMIES[en.defId];
      const baseScale = Math.min(layout.tileW, layout.tileH);
      const flyLift = eDef.isFlying ? -Math.round(baseScale * 0.24) : 0;
      const ex = layout.gridX + en.x * layout.tileW;
      const ey = layout.gridY + (en.row + 0.5 + en.yOffset) * layout.tileH + flyLift;
      const d = Math.hypot(px - ex, py - ey);
      const hitRad = Math.max(28, eDef.radius * baseScale * 1.2);
      if (d < hitRad && d < bestDist) {
        bestDist = d;
        foundEnemy = en;
      }
    }

    if (foundEnemy) {
      eng.selectedEnemyUid = foundEnemy.uid;
      eng.selectedOpUid = null;
      sound.playSelect();
    } else {
      eng.selectedOpUid = null;
      eng.selectedEnemyUid = null;
    }
    syncHud();
  };

  // Drag-and-drop from operator card directly to battlefield tile
  useEffect(() => {
    if (!isDraggingCard) return;

    const onMove = (e: PointerEvent) => {
      const next = getCellFromClient(e.clientX, e.clientY);
      const prev = hoverCellRef.current;
      if (next?.row !== prev?.row || next?.col !== prev?.col) {
        hoverCellRef.current = next;
        needsRedrawRef.current = true;
      }
    };

    const onUp = (e: PointerEvent) => {
      const eng = engineRef.current;
      const cell = getCellFromClient(e.clientX, e.clientY);
      if (eng && deployingRef.current && cell) {
        const ok = eng.deployOperator(deployingRef.current, cell.row, cell.col);
        if (ok) {
          setDeployingDefId(null);
          setShowTip(false);
          syncHud();
          scheduleDeferredBattleSave();
        }
      }
      setIsDraggingCard(false);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [isDraggingCard, scheduleDeferredBattleSave]);

  const handleCardPointerDown = (opId: string) => {
    const eng = engineRef.current;
    if (!eng || eng.phase !== 'PLAYING') return;
    // Duplicate operators are now always allowed: clicking/dragging selects card for deployment
    setDeployingDefId((prev) => (prev === opId ? null : opId));
    setIsDraggingCard(true);
    sound.playSelect();
  };

  const selectedOpDef = hud?.selectedOp ? OPERATOR_BY_ID[hud.selectedOp.defId] : null;
  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, '0')}`;
  };

  return (
    <div
      className="relative flex flex-col w-full h-full bg-[#0e141c] text-slate-100 overflow-hidden select-none"
      onContextMenu={(e) => {
        e.preventDefault();
        setDeployingDefId(null);
      }}
    >
      {/* Top HUD Bar */}
      <header className="relative z-20 flex items-center justify-between gap-1.5 sm:gap-3 px-2 sm:px-4 py-1 sm:py-2 [@media(max-height:500px)]:py-0.5 [@media(max-height:500px)]:px-2 border-b border-slate-800/90 bg-[#0d131c]/95 min-h-[36px] sm:min-h-[42px] [@media(max-height:500px)]:min-h-[34px] shrink-0">
        {/* Left: Back + Stage Title */}
        <div className="flex items-center gap-1 sm:gap-2.5 min-w-0 shrink">
          <button
            onClick={handleExit}
            className="p-1 sm:p-1.5 [@media(max-height:500px)]:p-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors shrink-0"
            aria-label="返回关卡选择"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <div className="flex items-baseline gap-1 sm:gap-2 min-w-0">
            <span className="font-mono text-[11px] sm:text-sm font-bold text-amber-400 tabular-nums whitespace-nowrap shrink-0">
              {stage.code}
            </span>
            <span className="hidden min-[520px]:inline text-[11px] sm:text-sm font-bold text-slate-100 truncate whitespace-nowrap max-w-[78px] sm:max-w-[150px] lg:max-w-none">
              {stage.name}
            </span>
          </div>
        </div>

        {/* Center: Core Meters (compact & crisp on mobile, full on desktop) */}
        {hud && (
          <div className="flex items-center gap-1.5 sm:gap-3.5 text-[10.5px] sm:text-xs font-mono tabular-nums whitespace-nowrap shrink-0">
            <div className="flex items-center gap-0.5 sm:gap-1">
              <Shield className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sky-400 shrink-0" />
              <span className={hud.durability <= 3 ? 'text-red-400 font-bold' : 'text-slate-100 font-semibold'}>
                {hud.durability}/{hud.durabilityMax}
              </span>
            </div>
            <span className="text-slate-700/80">|</span>
            <div className="flex items-center gap-0.5 sm:gap-1">
              <span className="hidden md:inline [@media(max-height:500px)]:hidden text-slate-400 font-sans">波次</span>
              <span className="text-slate-100 font-semibold">
                {hud.isEndless
                  ? `W${Math.max(1, hud.waveCurrent)}`
                  : `${Math.max(1, hud.waveCurrent)}/${hud.waveTotal}`}
              </span>
              {hud.isEndless && hud.endlessThreatMult !== undefined && (
                <span
                  className="text-rose-300/95 text-[10px] sm:text-[10.5px] font-semibold"
                  title="无尽裂隙怪物生命/攻防综合威胁倍率"
                >
                  ×{hud.endlessThreatMult.toFixed(1)}
                </span>
              )}
              {hud.waveCountdown > 0.3 && (
                <span className="text-amber-300/90 text-[10px]">
                  ({Math.ceil(hud.waveCountdown)}s)
                </span>
              )}
            </div>
            {hud.isEndless && (
              <>
                <span className="text-slate-700/80">|</span>
                <div className="flex items-center gap-0.5 sm:gap-1">
                  <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
                  <span className="text-amber-300 font-bold">
                    {hud.score.toLocaleString()}
                  </span>
                </div>
                <span className="hidden md:inline text-slate-700/80">|</span>
                <div className="hidden md:flex items-center gap-1" title="本局击杀词缀精英数">
                  <span className="text-slate-400 font-sans">精英</span>
                  <span className="text-rose-300 font-semibold">{hud.eliteKills}</span>
                </div>
                <span className="hidden sm:inline text-slate-700/80">|</span>
                <div className="hidden sm:flex items-center gap-1" title="本局掉落稀有魔导结晶">
                  <Gem className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span className="text-cyan-300 font-semibold">{hud.arcaneCrystals}</span>
                </div>
              </>
            )}
            {hud.hazardLabel && hud.hazardCountdown > 0 && (
              <>
                <span className="hidden lg:inline text-slate-700/80">|</span>
                <div className="hidden lg:flex items-center gap-1 text-amber-300">
                  <span className="font-sans">{hud.hazardLabel}</span>
                  <span className="font-semibold">{hud.hazardCountdown}s</span>
                </div>
              </>
            )}
            <span className="text-slate-700/80">|</span>
            <div className="flex items-center gap-0.5 sm:gap-1" title="剩余敌人">
              <span className="hidden min-[440px]:inline text-slate-400 font-sans">敌</span>
              <span className="text-slate-100 font-semibold">{hud.enemiesRemaining}</span>
            </div>
            <span className="hidden sm:inline text-slate-700/80">|</span>
            <div className="hidden sm:flex items-center gap-1" title="元素反应">
              <span className="text-slate-400 font-sans">反</span>
              <span className="text-purple-300 font-semibold">{hud.reactionsCount}</span>
            </div>
          </div>
        )}

        {/* Right: Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            onClick={() => setShowHotkeys((prev) => !prev)}
            className={`hidden sm:inline-flex items-center gap-1 px-2 py-1.5 text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              showHotkeys
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
            title="键盘快捷键说明 (H)"
            aria-label="快捷键"
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span className="hidden md:inline [@media(max-height:500px)]:hidden">键位</span>
          </button>
          <button
            onClick={handleToggleSpeed}
            className={`inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-1 sm:py-1.5 text-[10.5px] sm:text-xs font-mono font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              hud?.speed === 2
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
            title="切换倍速 (F)"
          >
            <FastForward className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            {hud?.speed ?? 1}×
          </button>
          <button
            onClick={handleTogglePause}
            className="p-1 sm:p-1.5 [@media(max-height:500px)]:p-1 bg-slate-800 text-slate-200 hover:bg-slate-700 rounded-lg transition-colors"
            title="暂停/继续 (Space)"
            aria-label={hud?.phase === 'PAUSED' ? '继续' : '暂停'}
          >
            {hud?.phase === 'PAUSED' ? <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          </button>
          <button
            onClick={() => onOpenEncyclopedia('reactions')}
            className="p-1 sm:p-1.5 [@media(max-height:500px)]:p-1 bg-slate-800 text-slate-200 hover:bg-slate-700 rounded-lg transition-colors"
            title="查看元素反应与图鉴"
            aria-label="图鉴"
          >
            <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          {onOpenAudioSettings && (
            <button
              onClick={onOpenAudioSettings}
              className="p-1 sm:p-1.5 [@media(max-height:500px)]:p-1 bg-slate-800 text-amber-300 hover:bg-slate-700 rounded-lg transition-colors"
              title="音频设置"
              aria-label="音频设置"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          )}
          <button
            onClick={onToggleMute}
            className="p-1 sm:p-1.5 [@media(max-height:500px)]:p-1 bg-slate-800 text-slate-200 hover:bg-slate-700 rounded-lg transition-colors"
            title={save.audio.masterMuted ? '取消总静音' : '一键总静音'}
            aria-label={save.audio.masterMuted ? '取消总静音' : '总静音'}
          >
            {save.audio.masterMuted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-300" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          </button>
          <button
            onClick={handleRestart}
            className="p-1 sm:p-1.5 [@media(max-height:500px)]:p-1 bg-slate-800 text-slate-200 hover:bg-slate-700 rounded-lg transition-colors"
            title="重新开始"
            aria-label="重新开始"
          >
            <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </header>

      {/* Main Battlefield Canvas Wrapper */}
      <div ref={containerRef} className="relative flex-1 w-full min-h-0 overflow-hidden bg-[#0e141c]">
        <canvas
          ref={canvasRef}
          className="relative z-10 block w-full h-full touch-none bg-[#0e141c] transform-gpu"
          onPointerMove={handleCanvasPointerMove}
          onPointerLeave={handleCanvasPointerLeave}
          onPointerDown={handleCanvasPointerDown}
        />

        {/* Boss HP & Shield Bar (appears only when boss is on field) */}
        {hud?.bossBar && (
          <div className="z-20 pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 w-[min(90%,520px)] px-4 py-2 bg-[#120b0d]/90 border border-red-500/50 rounded-lg shadow-lg">
            <div className="flex items-center justify-between gap-2 text-xs mb-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-red-300">{hud.bossBar.name}</span>
                <span className="text-amber-300 font-mono tabular-nums">
                  {hud.bossBar.phase === 2 ? '狂暴阶段 2' : '阶段 1'}
                </span>
                <div className="flex items-center gap-1">
                  {hud.bossBar.auras.map((el) => (
                    <ElementGlyph key={el} element={el} size="sm" />
                  ))}
                </div>
              </div>
              <span className="font-mono tabular-nums text-slate-200">
                {Math.ceil(hud.bossBar.hp)} / {hud.bossBar.maxHp}
                {hud.bossBar.shield > 0 ? ` · 护盾 ${Math.ceil(hud.bossBar.shield)}` : ''}
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-900 rounded-sm overflow-hidden">
              <div
                className="h-full w-full origin-left bg-gradient-to-r from-red-600 to-orange-500 transition-transform duration-100"
                style={{
                  transform: `scaleX(${Math.max(0, Math.min(1, hud.bossBar.hp / hud.bossBar.maxHp))})`,
                }}
              />
            </div>
            {hud.bossBar.shield > 0 && hud.bossBar.maxShield > 0 && (
              <div className="w-full h-1.5 bg-slate-900 rounded-sm overflow-hidden mt-1">
                <div
                  className="h-full w-full origin-left bg-amber-400 transition-transform duration-100"
                  style={{
                    transform: `scaleX(${Math.max(0, Math.min(1, hud.bossBar.shield / hud.bossBar.maxShield))})`,
                  }}
                />
              </div>
            )}
          </div>
        )}

        {/* Wave Announcement Banner */}
        {hud?.waveBanner && !hud.bossBar && (
          <div className="z-20 pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 px-5 py-1.5 bg-[#0f172a]/90 border border-amber-400/50 rounded-lg text-sm font-bold text-amber-200 whitespace-nowrap shadow-lg">
            {hud.waveBanner}
          </div>
        )}

        {/* Optional concise stage tip */}
        {showTip && !hud?.bossBar && !hud?.waveBanner && !hud?.selectedOp && !hud?.selectedEnemy && (
          <div className="z-20 absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-3 px-4 py-1.5 bg-[#0f172a]/88 border border-slate-700/80 rounded-lg text-xs text-slate-200 max-w-[92%]">
            <span className="truncate">{stage.tip}</span>
            <button
              onClick={() => setShowTip(false)}
              className="text-slate-400 hover:text-white shrink-0"
              aria-label="关闭提示"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Selected Operator Inspector */}
        {hud?.selectedOp && selectedOpDef && (
          <div className="z-20 absolute top-2 sm:top-3 right-2 sm:right-3 w-[min(220px,56vw)] sm:w-[244px] max-h-[calc(100%-16px)] overflow-y-auto tactical-scroll p-2.5 sm:p-3.5 bg-[#111827]/95 border border-slate-600/80 rounded-xl shadow-xl text-xs space-y-2 [@media(max-height:500px)]:space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <OperatorEmblem defId={selectedOpDef.id} accent={selectedOpDef.accent} className="w-9 h-9 shrink-0" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm text-slate-100">{hud.selectedOp.label}</span>
                    <ElementGlyph element={selectedOpDef.element} />
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                    {selectedOpDef.role} · Lv.{hud.selectedOp.level}
                    {hud.selectedOp.hotkey ? ` · 键位 ${hud.selectedOp.hotkey}` : ''}
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  if (engineRef.current) engineRef.current.selectedOpUid = null;
                  syncHud();
                }}
                className="text-slate-400 hover:text-white p-0.5"
                aria-label="关闭干员面板"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(hud.selectedOp.tileBonusLabel || hud.selectedOp.chilled || hud.selectedOp.envStatus) && (
              <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[11px]">
                {hud.selectedOp.tileBonusLabel && (
                  <span className="text-sky-300 font-medium">地块：{hud.selectedOp.tileBonusLabel}</span>
                )}
                {hud.selectedOp.chilled && (
                  <span className="text-cyan-300 font-medium">冰霜减速 -25%</span>
                )}
                {hud.selectedOp.envStatus === 'cold_sheltered' && (
                  <span className="text-amber-300 font-medium">赤焰暖域庇护 · 免疫严寒</span>
                )}
                {hud.selectedOp.envStatus === 'cold_dot' && (
                  <span className="text-cyan-300 font-semibold">严寒失温 · 每秒 -1 生命</span>
                )}
                {hud.selectedOp.envStatus === 'heat_sheltered' && (
                  <span className="text-cyan-300 font-medium">霜语清凉庇护 · 免疫炽热</span>
                )}
                {hud.selectedOp.envStatus === 'heat_dot' && (
                  <span className="text-orange-300 font-semibold">炽热灼伤 · 每秒 -1 生命</span>
                )}
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 py-2 border-y border-slate-700/60 text-center font-mono tabular-nums">
              <div>
                <div className="text-[10px] text-slate-400">生命</div>
                <div className="font-semibold text-emerald-300">
                  {Math.ceil(hud.selectedOp.hp)}/{hud.selectedOp.maxHp}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">攻击</div>
                <div className="font-semibold text-slate-100">{hud.selectedOp.atk}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">阻挡</div>
                <div className="font-semibold text-amber-300">
                  {hud.selectedOp.blockedCount}/{hud.selectedOp.block}
                </div>
              </div>
            </div>

            {hud.selectedOp.shield > 0 && (
              <div className="text-[11px] text-amber-300 font-mono tabular-nums">
                当前护盾：{Math.ceil(hud.selectedOp.shield)}
              </div>
            )}

            <div className="text-[11px] text-slate-300 leading-relaxed">
              <span className="font-semibold text-slate-100">{selectedOpDef.skillName}：</span>
              {selectedOpDef.skillDesc}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => {
                  if (engineRef.current && hud.selectedOp) {
                    engineRef.current.triggerSkill(hud.selectedOp.uid);
                    syncHud();
                  }
                }}
                disabled={hud.selectedOp.skillCdLeft > 0 || hud.selectedOp.skillActiveLeft > 0}
                title={hud.selectedOp.hotkey ? `快捷键 ${hud.selectedOp.hotkey} 或 V` : '快捷键 V'}
                className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                  hud.selectedOp.skillActiveLeft > 0
                    ? 'bg-emerald-600/30 text-emerald-200 border border-emerald-500/50'
                    : hud.selectedOp.skillCdLeft <= 0
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                {hud.selectedOp.skillActiveLeft > 0
                  ? `生效 ${Math.ceil(hud.selectedOp.skillActiveLeft)}s`
                  : hud.selectedOp.skillCdLeft <= 0
                  ? `技能`
                  : `${Math.ceil(hud.selectedOp.skillCdLeft)}s`}
                <kbd className="ml-0.5 px-1 py-0.5 rounded bg-black/25 font-mono text-[9.5px] leading-none">
                  {hud.selectedOp.hotkey ?? 'V'}
                </kbd>
              </button>
              <button
                onClick={() => {
                  if (engineRef.current && hud.selectedOp) {
                    engineRef.current.retreatOperator(hud.selectedOp.uid);
                    syncHud();
                  }
                }}
                title={
                  hud.selectedOp.hotkey
                    ? `快捷键 X / Delete 或 Shift+${hud.selectedOp.hotkey}`
                    : '快捷键 X / Delete'
                }
                className="inline-flex items-center gap-1 px-2 py-2 rounded-lg bg-slate-800 text-red-300 hover:bg-red-950/60 border border-slate-700 transition-colors whitespace-nowrap font-mono tabular-nums"
              >
                <span>+{hud.selectedOp.refundDp}</span>
                <kbd className="px-1 py-0.5 rounded bg-slate-900 text-red-200 text-[9.5px] leading-none">
                  X
                </kbd>
              </button>
            </div>
          </div>
        )}

        {/* Selected Enemy Inspector */}
        {hud?.selectedEnemy && !hud.selectedOp && (
          <div className="z-20 absolute top-2 sm:top-3 right-2 sm:right-3 w-[min(224px,58vw)] sm:w-[248px] max-h-[calc(100%-16px)] overflow-y-auto tactical-scroll p-2.5 sm:p-3.5 bg-[#111827]/95 border border-slate-600/80 rounded-xl shadow-xl text-xs space-y-2 [@media(max-height:500px)]:space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="pixel-pedestal flex items-center justify-center w-12 h-12 [@media(max-height:500px)]:w-10 [@media(max-height:500px)]:h-10 rounded-lg border border-slate-600/70 shrink-0">
                  <PixelSprite
                    kind="enemy"
                    id={hud.selectedEnemy.defId}
                    size={42}
                    animate
                    altText={hud.selectedEnemy.name}
                    className="[@media(max-height:500px)]:!w-[34px] [@media(max-height:500px)]:!h-[34px]"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm text-slate-100 truncate">
                      {hud.selectedEnemy.name}
                    </span>
                    {hud.selectedEnemy.element && (
                      <ElementGlyph element={hud.selectedEnemy.element} size="sm" />
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {hud.selectedEnemy.category}
                    {hud.selectedEnemy.isFlying ? ' · 飞行(不可阻挡)' : ''}
                    {hud.selectedEnemy.element
                      ? ` · ${ELEMENT_META[hud.selectedEnemy.element].label}属性`
                      : ''}
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  if (engineRef.current) engineRef.current.selectedEnemyUid = null;
                  syncHud();
                }}
                className="text-slate-400 hover:text-white p-0.5 shrink-0"
                aria-label="关闭敌人面板"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1 font-mono tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">生命</span>
                <span className="text-rose-300 font-semibold">
                  {Math.ceil(hud.selectedEnemy.hp)} / {hud.selectedEnemy.maxHp}
                </span>
              </div>
              {hud.selectedEnemy.maxShield > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">护盾</span>
                  <span className="text-amber-300 font-semibold">
                    {Math.ceil(hud.selectedEnemy.shield)} / {hud.selectedEnemy.maxShield}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">防御 / 法抗</span>
                <span className="text-slate-200">
                  {hud.selectedEnemy.def} / {hud.selectedEnemy.res}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">移速</span>
                <span className="text-slate-200">{hud.selectedEnemy.speed} 格/s</span>
              </div>
            </div>

            {hud.selectedEnemy.skillName && (
              <div className="pt-2 border-t border-slate-700/60 text-[11px] leading-relaxed text-slate-300">
                <span className="font-semibold text-amber-300">{hud.selectedEnemy.skillName}：</span>
                {hud.selectedEnemy.skillDesc}
              </div>
            )}

            {hud.selectedEnemy.auras.length > 0 && (
              <div className="pt-2 border-t border-slate-700/60 flex flex-wrap gap-2">
                {hud.selectedEnemy.auras.map((a) => (
                  <div key={a.element} className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums">
                    <ElementGlyph element={a.element} />
                    <span style={{ color: ELEMENT_META[a.element].text }}>
                      {ELEMENT_META[a.element].auraLabel} {a.remaining.toFixed(1)}s
                    </span>
                  </div>
                ))}
              </div>
            )}

            {hud.selectedEnemy.frozen && (
              <div className="text-[11px] text-cyan-300 font-semibold">状态：冻结中</div>
            )}
            {hud.selectedEnemy.superconduct && (
              <div className="text-[11px] text-blue-300 font-semibold">状态：超导破防（物防 -30%）</div>
            )}
            {hud.selectedEnemy.frenzyTriggered && (
              <div className="text-[11px] text-rose-300 font-semibold">状态：分裂狂暴激活</div>
            )}
            {hud.selectedEnemy.affixes.length > 0 && (
              <div className="pt-2 border-t border-amber-500/35 space-y-1.5">
                <div className="text-[10.5px] font-semibold text-amber-300">
                  裂隙精英词缀（击杀掉落魔导结晶与增益）
                </div>
                <div className="space-y-1">
                  {hud.selectedEnemy.affixes.map((afId) => {
                    const af = ELITE_AFFIX_BY_ID[afId];
                    return (
                      <div
                        key={afId}
                        className="px-2 py-1 rounded border text-[10.5px] leading-snug"
                        style={{
                          borderColor: `${af.color}55`,
                          backgroundColor: af.bg,
                        }}
                      >
                        <span className="font-bold mr-1" style={{ color: af.color }}>
                          [{af.short}] {af.name}
                        </span>
                        <span className="text-slate-200">{af.desc}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Top-Left Live Synergy Matrix & Endless Buffs Stack */}
        {hud && (
          <div className="absolute top-3 left-3 z-20 flex flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {(() => {
                const syn = hud.synergies;
                const activeTotal = syn.activeResonanceIds.length + syn.activeBondIds.length;
                const aspd = Math.round(syn.atkSpeedPct * 100);
                const rx = Math.round(syn.reactionDmgPct * 100);
                return (
                  <button
                    onClick={() => {
                      setShowSynergies((prev) => !prev);
                      setShowBuffList(false);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                      activeTotal > 0
                        ? 'bg-[#1a1728]/94 border-amber-400/60 text-amber-200 hover:border-amber-300'
                        : 'bg-[#101824]/92 border-slate-700/85 text-slate-300 hover:border-slate-500'
                    }`}
                    title="查看元素共鸣与战术羁绊实时加成"
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${activeTotal > 0 ? 'text-amber-300' : 'text-slate-400'}`} />
                    <span className="font-mono tabular-nums">共鸣羁绊 {activeTotal}</span>
                    {aspd > 0 && (
                      <span className="text-emerald-300 font-mono tabular-nums">攻速+{aspd}%</span>
                    )}
                    {rx > 0 && (
                      <span className="text-purple-300 font-mono tabular-nums">反应+{rx}%</span>
                    )}
                  </button>
                );
              })()}

              {hud.chapterEnvRule === 'cold' && (
                <div
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0d1c2b]/92 border border-cyan-400/50 text-[11px] font-medium text-cyan-200 whitespace-nowrap"
                  title="第二章极寒规则：非赤焰干员需部署在任意赤焰周围 3×3 范围内，否则每秒受到 1 点寒冷伤害"
                >
                  <span>极寒 · 围绕赤焰3×3部署</span>
                </div>
              )}

              {hud.chapterEnvRule === 'heat' && (
                <div
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#261412]/92 border border-orange-400/55 text-[11px] font-medium text-orange-200 whitespace-nowrap"
                  title="第三章炽热规则：非霜语干员需部署在任意霜语周围 3×3 范围内，否则每秒受到 1 点炽热伤害"
                >
                  <span>炽热 · 围绕霜语3×3部署</span>
                </div>
              )}

              {hud.isEndless && hud.activeBuffs.length > 0 && (
                <button
                  onClick={() => {
                    setShowBuffList((prev) => !prev);
                    setShowSynergies(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#101824]/92 border border-purple-400/50 text-xs font-medium text-purple-200 hover:border-purple-300 transition-colors whitespace-nowrap"
                >
                  <Layers className="w-3.5 h-3.5 text-purple-300" />
                  <span className="font-mono tabular-nums">
                    战场强化 · {hud.activeBuffs.reduce((s, b) => s + b.count, 0)}
                  </span>
                </button>
              )}

              {hud.activeTempBuffs.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {hud.activeTempBuffs.map((tb) => {
                    const def = TEMP_DROP_BUFF_BY_ID[tb.id];
                    return (
                      <div
                        key={tb.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0d1624]/94 border text-[11px] font-mono tabular-nums whitespace-nowrap shadow"
                        style={{ borderColor: `${def.color}88`, color: def.color }}
                        title={def.desc}
                      >
                        <Zap className="w-3 h-3 shrink-0" />
                        <span className="font-sans font-semibold">{def.name}</span>
                        <span className="text-slate-200">{def.shortLabel}</span>
                        <span className="font-bold">{tb.remaining.toFixed(1)}s</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Active Synergy Drawer */}
            {showSynergies && (
              <div className="w-[min(90vw,300px)] max-h-[min(340px,calc(100dvh-160px))] [@media(max-height:500px)]:max-h-[calc(100dvh-148px)] overflow-y-auto tactical-scroll p-3 bg-[#111827]/96 border border-amber-400/45 rounded-xl shadow-2xl space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-100">元素共鸣与战术羁绊</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setShowSynergies(false);
                        onOpenEncyclopedia('bonds');
                      }}
                      className="text-[11px] text-amber-300 hover:text-amber-200 underline underline-offset-2 whitespace-nowrap"
                    >
                      完整矩阵
                    </button>
                    <button
                      onClick={() => setShowSynergies(false)}
                      className="text-slate-400 hover:text-white p-0.5"
                      aria-label="关闭共鸣羁绊面板"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Live Total Bonuses */}
                {(() => {
                  const s = hud.synergies;
                  const parts: string[] = [];
                  if (s.atkSpeedPct > 0) parts.push(`攻速 +${Math.round(s.atkSpeedPct * 100)}%`);
                  if (s.reactionDmgPct > 0) parts.push(`反应伤 +${Math.round(s.reactionDmgPct * 100)}%`);
                  if (s.atkPct > 0) parts.push(`攻击 +${Math.round(s.atkPct * 100)}%`);
                  if (s.defResPct > 0) parts.push(`双防 +${Math.round(s.defResPct * 100)}%`);
                  if (s.dpRateFlat > 0) parts.push(`回费 +${s.dpRateFlat.toFixed(2)}/s`);
                  if (s.skillCdPct > 0) parts.push(`冷缩 +${Math.round(s.skillCdPct * 100)}%`);
                  if (s.critRateFlat > 0) parts.push(`暴击 +${Math.round(s.critRateFlat * 100)}%`);
                  if (s.freezeBonusSec > 0) parts.push(`冻结 +${s.freezeBonusSec.toFixed(1)}s`);
                  return (
                    <div className="px-2.5 py-2 rounded-lg bg-slate-900/80 border border-slate-700/70 text-[11px] font-mono tabular-nums text-slate-200">
                      {parts.length > 0 ? (
                        <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-amber-200">
                          {parts.map((p) => (
                            <span key={p}>{p}</span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400 font-sans">
                          部署 2 名同元素干员或指定组合即可激活全队加成
                        </span>
                      )}
                    </div>
                  );
                })()}

                {/* Elemental Resonances */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-400">元素共鸣（≥2 同元素）</div>
                  {ELEMENTAL_RESONANCES.map((res) => {
                    const active = hud.synergies.activeResonanceIds.includes(res.id);
                    const count = Object.entries(hud.deployedCounts).reduce((sum, [opId, n]) => {
                      return OPERATOR_BY_ID[opId]?.element === res.element ? sum + n : sum;
                    }, 0);
                    return (
                      <div
                        key={res.id}
                        className={`flex items-start justify-between gap-2 pb-1.5 border-b border-slate-800/80 last:border-b-0 last:pb-0 ${
                          active ? 'opacity-100' : 'opacity-55'
                        }`}
                      >
                        <div className="flex items-start gap-1.5 min-w-0">
                          <ElementGlyph element={res.element} size="sm" />
                          <div className="min-w-0">
                            <div
                              className="font-semibold leading-tight"
                              style={{ color: active ? res.accent : '#CBD5E1' }}
                            >
                              {res.name}
                            </div>
                            <div className="text-[10.5px] text-slate-400 leading-snug">
                              {res.effectLabel}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`font-mono text-[10.5px] tabular-nums shrink-0 ${
                            active ? 'text-emerald-300 font-bold' : 'text-slate-500'
                          }`}
                        >
                          {count}/{res.minCount}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Tactical Bonds */}
                <div className="space-y-1.5 pt-1 border-t border-slate-800">
                  <div className="text-[11px] font-semibold text-slate-400">战术羁绊组合</div>
                  {TACTICAL_BONDS.map((bond) => {
                    const active = hud.synergies.activeBondIds.includes(bond.id);
                    return (
                      <div
                        key={bond.id}
                        className={`pb-1.5 border-b border-slate-800/80 last:border-b-0 last:pb-0 ${
                          active ? 'opacity-100' : 'opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-semibold"
                            style={{ color: active ? bond.accent : '#CBD5E1' }}
                          >
                            {bond.name}
                          </span>
                          <span className="text-[10.5px] flex items-center gap-1 shrink-0">
                            {bond.members.map((mId) => {
                              const onField = (hud.deployedCounts[mId] ?? 0) > 0;
                              return (
                                <span
                                  key={mId}
                                  className={onField ? 'text-emerald-300 font-semibold' : 'text-slate-500'}
                                >
                                  {OPERATOR_BY_ID[mId]?.name}
                                </span>
                              );
                            })}
                          </span>
                        </div>
                        <div className="text-[10.5px] text-slate-400 mt-0.5">{bond.effectLabel}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Endless Buffs Drawer */}
            {hud.isEndless && showBuffList && hud.activeBuffs.length > 0 && (
              <div className="w-[250px] max-h-[260px] overflow-y-auto tactical-scroll p-3 bg-[#111827]/95 border border-slate-700 rounded-xl shadow-xl space-y-2">
                {hud.activeBuffs.map(({ id, count }) => {
                  const def = ENDLESS_BUFF_BY_ID[id];
                  if (!def) return null;
                  return (
                    <div key={id} className="pb-2 border-b border-slate-800 last:border-b-0 last:pb-0 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold" style={{ color: def.accent }}>
                          {def.name}
                        </span>
                        <span className="font-mono text-slate-300 tabular-nums">×{count}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{def.effectLabel}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Keyboard Shortcut Legend Overlay (H) */}
        {showHotkeys && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 w-[min(92%,520px)] p-4 bg-[#111827]/96 border border-sky-400/50 rounded-xl shadow-2xl text-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-100 inline-flex items-center gap-1.5">
                <Keyboard className="w-4 h-4 text-sky-400" />
                操作快捷键（移动端可直接点右下角统一技能键）
              </span>
              <button
                onClick={() => setShowHotkeys(false)}
                className="text-slate-400 hover:text-white p-0.5"
                aria-label="关闭键位说明"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-1.5 text-slate-300">
              <div className="flex justify-between gap-2">
                <span>一键释放全员就绪技能</span>
                <kbd className="font-mono text-amber-300 font-bold">G</kbd>
              </div>
              <div className="flex justify-between gap-2">
                <span>选择干员部署（可重复）</span>
                <kbd className="font-mono text-amber-300">1 – 8</kbd>
              </div>
              <div className="flex justify-between gap-2">
                <span>释放对应槽位技能</span>
                <kbd className="font-mono text-amber-300">Q W E R T Y U I O P</kbd>
              </div>
              <div className="flex justify-between gap-2">
                <span>直接撤退对应槽位</span>
                <kbd className="font-mono text-red-300">Shift + Q–P</kbd>
              </div>
              <div className="flex justify-between gap-2">
                <span>选中干员技能 / 撤退</span>
                <kbd className="font-mono text-sky-300">V / X / Delete</kbd>
              </div>
              <div className="flex justify-between gap-2">
                <span>切换选中干员 / 倍速 / 暂停</span>
                <kbd className="font-mono text-slate-200">Tab / F / Space</kbd>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Deployment Bar + Pinned Unified Skill Release Button */}
      <footer className="relative z-20 flex items-center gap-1.5 sm:gap-2.5 px-2 sm:px-4 py-1.5 sm:py-2 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:px-2 border-t border-slate-800/90 bg-[#0d141f] shrink-0">
        {/* DP Counter Block */}
        <div className="flex flex-col items-center justify-center min-w-[54px] sm:min-w-[74px] px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-lg bg-[#141d2b] border border-slate-700/75 shrink-0">
          <span className="text-[9px] sm:text-[10px] text-slate-400 leading-none">部署费</span>
          <span className="text-lg sm:text-2xl [@media(max-height:500px)]:text-lg font-mono font-bold text-amber-400 tabular-nums leading-tight mt-0.5">
            {Math.floor(hud?.dp ?? stage.initialDp)}
          </span>
          <span className="text-[9px] sm:text-[10px] font-mono text-slate-400 tabular-nums leading-none">
            +{(hud?.dpRate ?? 1.0).toFixed(1)}/s
          </span>
        </div>

        {/* 8 Operator Cards (scrollable only on very narrow viewports so right skill button stays pinned!) */}
        <div className="flex-1 min-w-0 overflow-x-auto tactical-scroll">
          <div className="grid grid-cols-8 gap-1 sm:gap-2 min-w-[360px] sm:min-w-0">
            {OPERATORS.map((op, idx) => {
              const copyCount = hud?.deployedCounts[op.id] ?? 0;
              const redeployLeft = hud?.redeployCds[op.id] ?? 0;
              const dp = hud?.dp ?? 0;
              const canAfford = dp >= op.cost;
              const isSelected = deployingDefId === op.id;
              const disabled = !canAfford || redeployLeft > 0;
              const unlocks = newSynergiesByOp[op.id] ?? [];
              const willTriggerBond = !disabled && unlocks.length > 0;

              return (
                <button
                  key={op.id}
                  onPointerDown={() => handleCardPointerDown(op.id)}
                  className={`relative flex flex-col items-center justify-between w-full max-w-[104px] mx-auto h-[58px] sm:h-[72px] [@media(max-height:500px)]:h-[54px] p-1 sm:p-1.5 rounded-lg border transition-colors ${
                    isSelected
                      ? 'bg-[#203044] border-emerald-400 -translate-y-0.5 shadow-lg'
                      : disabled
                      ? 'bg-[#121923] border-slate-800 opacity-55'
                      : willTriggerBond
                      ? 'bg-[#1f2230] border-amber-400/80 hover:border-amber-300'
                      : copyCount > 0
                      ? 'bg-[#182536] border-sky-500/60 hover:border-sky-300'
                      : 'bg-[#182230] border-slate-700/80 hover:border-slate-400'
                  }`}
                  title={`${op.name}（${op.role}）· ${op.cost}费 · 可重复上场 · 键位 ${idx + 1}${
                    unlocks.length > 0 ? ` · 上场激活：${unlocks.join('、')}` : ''
                  }`}
                >
                  {willTriggerBond && (
                    <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 px-1 py-px rounded bg-amber-400 text-[8px] font-bold text-slate-950 leading-none whitespace-nowrap shadow">
                      羁绊+
                    </span>
                  )}
                  <div className="flex items-center justify-between w-full leading-none">
                    <kbd className="hidden sm:inline-block [@media(max-height:500px)]:hidden font-mono text-[9px] sm:text-[10px] text-slate-300 bg-slate-900/70 px-1 rounded">
                      {idx + 1}
                    </kbd>
                    <span
                      className={`font-mono text-[10px] sm:text-[11px] font-bold tabular-nums ml-auto ${
                        canAfford ? 'text-amber-300' : 'text-red-400'
                      }`}
                    >
                      {op.cost}
                    </span>
                  </div>

                  <div className="relative flex items-center justify-center">
                    <OperatorEmblem
                      defId={op.id}
                      accent={op.accent}
                      className="w-6 h-6 sm:w-8 sm:h-8 [@media(max-height:500px)]:w-6 [@media(max-height:500px)]:h-6"
                    />
                    <div className="absolute -bottom-0.5 -right-2 scale-75 sm:scale-100 [@media(max-height:500px)]:scale-75">
                      <ElementGlyph element={op.element} size="sm" />
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-0.5 sm:gap-1 w-full text-[10px] sm:text-[11px] font-semibold text-slate-100 leading-none truncate">
                    <span className="truncate">{op.name}</span>
                    {copyCount > 0 && (
                      <span className="font-mono text-[9px] sm:text-[10px] text-sky-300 shrink-0">×{copyCount}</span>
                    )}
                  </div>

                  {/* Deploy / redeploy cooldown overlay */}
                  {redeployLeft > 0 && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/72 rounded-lg font-mono tabular-nums">
                      <span className="text-xs sm:text-sm font-bold text-slate-100">{Math.ceil(redeployLeft)}s</span>
                      <span className="text-[8.5px] sm:text-[9px] text-slate-300">冷却中</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Unified One-Tap Skill Release Button (pinned for mobile thumb access & desktop G key) */}
        {(() => {
          const { deployedCount, readyCount, activeCount, maxActiveLeft, minCdLeft } = unifiedSkillStats;
          const canCast = hud?.phase === 'PLAYING' && readyCount > 0;
          const isCastingOnly = !canCast && activeCount > 0;

          return (
            <button
              type="button"
              onClick={handleCastAllSkills}
              disabled={!canCast}
              title={
                deployedCount === 0
                  ? '部署干员后可一键释放全员就绪技能 (G)'
                  : readyCount > 0
                  ? `一键释放全部 ${readyCount} 名就绪干员技能 (G)`
                  : isCastingOnly
                  ? '技能生效中'
                  : '等待技能冷却就绪'
              }
              aria-label={
                readyCount > 0
                  ? `释放全部 ${readyCount} 名就绪干员技能`
                  : deployedCount === 0
                  ? '待部署干员'
                  : isCastingOnly
                  ? `技能生效中 ${Math.ceil(maxActiveLeft)} 秒`
                  : `技能冷却中 ${Math.ceil(minCdLeft)} 秒`
              }
              className={`relative flex flex-col items-center justify-center shrink-0 min-w-[70px] sm:min-w-[92px] h-[58px] sm:h-[72px] [@media(max-height:500px)]:h-[54px] px-2 sm:px-3 rounded-xl border font-bold transition-colors select-none ${
                canCast
                  ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 border-amber-200 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.45)] active:scale-[0.97]'
                  : isCastingOnly
                  ? 'bg-emerald-950/90 border-emerald-400/75 text-emerald-200'
                  : 'bg-[#151e2b] border-slate-700/80 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Zap
                className={`w-4 h-4 sm:w-5 sm:h-5 [@media(max-height:500px)]:w-4 [@media(max-height:500px)]:h-4 shrink-0 ${
                  canCast
                    ? 'fill-slate-950 text-slate-950'
                    : isCastingOnly
                    ? 'text-emerald-300'
                    : 'text-slate-500'
                }`}
              />
              <span className="text-[11px] sm:text-xs font-black leading-tight mt-0.5 whitespace-nowrap">
                {canCast ? '释放技能' : isCastingOnly ? '生效中' : '释放技能'}
              </span>
              <span
                className={`text-[9.5px] sm:text-[10.5px] font-mono tabular-nums leading-none mt-0.5 whitespace-nowrap ${
                  canCast
                    ? 'text-slate-900 font-black'
                    : isCastingOnly
                    ? 'text-emerald-300'
                    : 'text-slate-400'
                }`}
              >
                {deployedCount === 0
                  ? '待部署'
                  : canCast
                  ? `就绪 ×${readyCount}`
                  : isCastingOnly
                  ? `${Math.ceil(maxActiveLeft)}s`
                  : Number.isFinite(minCdLeft)
                  ? `${Math.ceil(minCdLeft)}s`
                  : '--'}
              </span>
              <kbd
                className={`hidden sm:inline-block [@media(max-height:500px)]:hidden absolute top-1 right-1 px-1 py-px rounded font-mono text-[8.5px] leading-none font-bold ${
                  canCast ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800/80 text-slate-500'
                }`}
              >
                G
              </kbd>
            </button>
          );
        })()}
      </footer>

      {/* PAUSED Overlay */}
      {hud?.phase === 'PAUSED' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-2 sm:p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-sm max-h-[94dvh] overflow-y-auto tactical-scroll p-4 sm:p-6 [@media(max-height:500px)]:p-3.5 bg-[#111926] border border-slate-700/85 rounded-xl shadow-2xl text-center space-y-3 sm:space-y-5">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-100">已暂停</h2>
              <p className="text-xs text-slate-400 mt-1">
                {stage.code} {stage.name} ·{' '}
                {hud.isEndless
                  ? `无尽第 ${Math.max(1, hud.waveCurrent)} 波`
                  : `波次 ${Math.max(1, hud.waveCurrent)}/${hud.waveTotal}`}
              </p>
              {recoveredRun && (
                <p className="text-[11px] text-amber-300/95 mt-1.5">
                  已自动恢复上次战斗进度，点击继续作战即可衔接当前波次。
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <button
                onClick={handleTogglePause}
                className="w-full py-2 sm:py-2.5 px-4 bg-slate-100 text-slate-950 font-semibold text-sm rounded-lg hover:bg-white transition-colors"
              >
                继续作战
              </button>
              <button
                onClick={() => onOpenEncyclopedia('reactions')}
                className="w-full py-2 sm:py-2.5 px-4 bg-slate-800 text-slate-200 font-medium text-sm rounded-lg hover:bg-slate-700 transition-colors"
              >
                查看元素反应与图鉴
              </button>
              {onOpenAudioSettings && (
                <button
                  onClick={onOpenAudioSettings}
                  className="w-full py-2 sm:py-2.5 px-4 bg-slate-800 text-amber-200 font-medium text-sm rounded-lg hover:bg-slate-700 border border-amber-400/25 transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <SlidersHorizontal className="w-4 h-4 text-amber-300" />
                  音频设置（音乐 / 音效）
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleRestart}
                  className="py-2 px-3 bg-slate-800 text-slate-200 font-medium text-xs sm:text-sm rounded-lg hover:bg-slate-700 transition-colors"
                >
                  重新开始
                </button>
                <button
                  onClick={handleExit}
                  className="py-2 px-3 bg-slate-900 border border-slate-700 text-slate-300 hover:text-white text-xs sm:text-sm rounded-lg transition-colors"
                >
                  返回关卡选择
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Endless Buff Draft Modal (3-choose-1 after every cleared wave) */}
      {hud?.pendingBuffChoices && hud.phase === 'PLAYING' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/76 p-2 sm:p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="选择临时战场强化"
        >
          <div className="w-full max-w-3xl max-h-[94dvh] overflow-y-auto tactical-scroll p-4 sm:p-6 bg-[#111926] border border-purple-400/45 rounded-xl shadow-2xl space-y-4 sm:space-y-5">
            <div className="text-center">
              <div className="text-[11px] sm:text-xs font-mono text-amber-300 tabular-nums">
                第 {hud.waveCurrent} 波已肃清 · 当前积分 {hud.score.toLocaleString()}
              </div>
              <h2 className="text-lg sm:text-2xl font-bold text-slate-100 mt-0.5 sm:mt-1">
                选择一项临时战场强化
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
                本局生效且可叠加 · 点击卡片或按快捷键 1 / 2 / 3 选择
              </p>
            </div>

            <div className="grid grid-cols-1 min-[560px]:grid-cols-3 gap-2.5 sm:gap-3.5">
              {hud.pendingBuffChoices.map((buff, idx) => {
                const rarity = RARITY_LABELS[buff.rarity];
                return (
                  <button
                    key={buff.id}
                    onClick={() => {
                      if (engineRef.current?.selectEndlessBuff(buff.id)) {
                        syncHud();
                        scheduleDeferredBattleSave();
                      }
                    }}
                    className="group flex flex-col justify-between text-left p-3 sm:p-4 rounded-xl bg-[#182231] border hover:-translate-y-0.5 transition-all duration-150"
                    style={{ borderColor: rarity.border }}
                  >
                    <div className="space-y-1.5 sm:space-y-2">
                      <div className="flex items-center justify-between text-[11px] sm:text-xs">
                        <span className="font-semibold" style={{ color: rarity.color }}>
                          {rarity.text}
                        </span>
                        <span className="font-mono text-slate-500">{idx + 1}</span>
                      </div>
                      <div className="text-sm sm:text-base font-bold text-slate-100 group-hover:text-white">
                        {buff.name}
                      </div>
                      <div
                        className="text-xs font-semibold tabular-nums"
                        style={{ color: buff.accent }}
                      >
                        {buff.effectLabel}
                      </div>
                      <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed pt-0.5">
                        {buff.desc}
                      </p>
                    </div>
                    <div className="mt-2.5 sm:mt-4 pt-1.5 sm:pt-2 border-t border-slate-700/60 text-[11px] sm:text-xs font-medium text-slate-200 group-hover:text-amber-300 transition-colors">
                      选择此强化
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT / ENDLESS Summary Modal */}
      {hud?.summary && (hud.phase === 'VICTORY' || hud.phase === 'DEFEAT') && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/76 p-2 sm:p-4 backdrop-blur-[2px]">
          <div className="settlement-pop-in w-full max-w-lg max-h-[94dvh] overflow-y-auto tactical-scroll p-4 sm:p-6 bg-[#111926] border border-amber-400/40 rounded-xl shadow-2xl space-y-3.5 sm:space-y-4">
            <div className="text-center">
              <h2
                className={`text-2xl font-bold ${
                  hud.summary.isEndless
                    ? 'text-purple-300'
                    : hud.summary.victory
                    ? 'text-amber-300'
                    : 'text-red-400'
                }`}
              >
                {hud.summary.isEndless
                  ? '无尽裂隙挑战结算'
                  : hud.summary.victory
                  ? '防线守卫成功'
                  : '防线失守'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {hud.summary.stageCode} · {hud.summary.stageName}
              </p>

              {hud.summary.isEndless && hud.summary.score !== undefined && (
                <div className="mt-3 space-y-1">
                  <div className="text-3xl font-mono font-extrabold text-amber-300 tabular-nums">
                    {hud.summary.score.toLocaleString()}
                  </div>
                  <div className="text-xs text-slate-300">
                    {lastEndlessMeta?.isNewRecord ? '刷新历史最高纪录 · ' : ''}
                    {lastEndlessMeta?.rank ? `当前排名 #${lastEndlessMeta.rank}` : '未进入前十榜单'}
                    {` · 署名 ${save.commanderName}`}
                    {save.equippedTitle ? `「${save.equippedTitle}」` : ''}
                  </div>
                </div>
              )}

              {!hud.summary.isEndless && hud.summary.victory && (
                <div className="flex items-center justify-center gap-2 mt-3" aria-label={`评价 ${hud.summary.stars} 星`}>
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`w-7 h-7 ${
                        s <= hud.summary!.stars
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-600'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-700/70 text-xs font-mono tabular-nums">
              {hud.summary.isEndless ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-sans">抵达波次</span>
                    <span className="text-slate-100 font-semibold">W{hud.summary.waveReached ?? 1}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-sans">已选强化</span>
                    <span className="text-emerald-300 font-semibold">{hud.summary.buffCount ?? 0} 项</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-sans">词缀精英</span>
                    <span className="text-rose-300 font-semibold">{hud.summary.eliteKills ?? 0} 击杀</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-sans">魔导结晶</span>
                    <span className="text-cyan-300 font-semibold">+{hud.summary.arcaneCrystals ?? 0}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">基地耐久</span>
                  <span className="text-slate-100 font-semibold">
                    {hud.summary.durabilityLeft}/{hud.summary.durabilityMax}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">用时</span>
                <span className="text-slate-100 font-semibold">
                  {formatTime(hud.summary.elapsedSeconds)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">击杀数</span>
                <span className="text-slate-100 font-semibold">
                  {hud.summary.isEndless
                    ? hud.summary.kills
                    : `${hud.summary.kills}/${hud.summary.totalEnemies}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">元素反应</span>
                <span className="text-purple-300 font-semibold">
                  {hud.summary.reactionsTriggered} 次
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">破盾次数</span>
                <span className="text-amber-300 font-semibold">{hud.summary.shieldsBroken}</span>
              </div>
              {!hud.summary.isEndless && (
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">总伤害</span>
                  <span className="text-slate-100 font-semibold">{hud.summary.damageTotal}</span>
                </div>
              )}
            </div>

            {Object.keys(hud.summary.reactionBreakdown).length > 0 && (
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-300 font-mono tabular-nums">
                {(Object.entries(hud.summary.reactionBreakdown) as Array<[ReactionId, number]>).map(
                  ([rxId, count]) => (
                    <span key={rxId} style={{ color: REACTION_BY_ID[rxId].color }}>
                      {REACTION_BY_ID[rxId].name} ×{count}
                    </span>
                  )
                )}
              </div>
            )}

            {(hud.summary.victory || hud.summary.isEndless) && hud.summary.rewards && (
              <div className="p-3 bg-[#192331] rounded-lg text-xs text-slate-200 flex items-center justify-between gap-2 font-mono tabular-nums">
                <span className="font-sans text-slate-400 shrink-0">
                  {hud.summary.isEndless ? '本局补给' : '通关奖励'}
                </span>
                <span className="text-amber-300 font-semibold text-right">
                  金币 +{hud.summary.rewards.gold} · 经验 +{hud.summary.rewards.xp}
                  {hud.summary.rewards.shards > 0 ? ` · 碎片 +${hud.summary.rewards.shards}` : ''}
                  {hud.summary.isEndless &&
                  ((lastEndlessMeta?.crystalsEarned ?? 0) + (hud.summary.arcaneCrystals ?? 0)) > 0
                    ? ` · 晶石 +${(lastEndlessMeta?.crystalsEarned ?? 0) + (hud.summary.arcaneCrystals ?? 0)}`
                    : ''}
                  {hud.summary.isEndless && (hud.summary.rareMaterialsBonus ?? 0) > 0
                    ? ` · 稀有物资 +${hud.summary.rareMaterialsBonus}`
                    : ''}
                </span>
              </div>
            )}

            {(() => {
              const badgesUnlocked = hud.summary.isEndless
                ? lastEndlessMeta?.newlyUnlocked ?? []
                : lastCampaignBadges;
              const badgeCrystals = badgesUnlocked.reduce((s, b) => s + b.crystalReward, 0);
              if (badgesUnlocked.length === 0) return null;
              return (
                <div className="p-3.5 bg-[#1b192d] border border-amber-400/45 rounded-lg space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                      <Award className="w-4 h-4" />
                      新解锁档案成就徽章（{badgesUnlocked.length}）
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums text-sky-300 font-semibold">
                      <Gem className="w-3.5 h-3.5" />
                      +{badgeCrystals} 晶石
                    </span>
                  </div>
                  <div className="space-y-2">
                    {badgesUnlocked.map((badge) => (
                      <div
                        key={badge.id}
                        className="flex items-center gap-3 p-2 rounded-lg bg-[#121626] border border-slate-700/70"
                      >
                        <BadgeEmblem badge={badge} unlocked className="w-10 h-10 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-slate-100 truncate">{badge.name}</span>
                            <span className="font-mono tabular-nums text-sky-300 shrink-0">
                              +{badge.crystalReward} 晶石
                            </span>
                          </div>
                          <div className="text-[11px] text-amber-300/90 mt-0.5 truncate">
                            限定称号「{badge.titleReward}」 · {badge.desc}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {!hud.summary.victory && (
              <div className="p-3 bg-[#24161a] border border-red-900/60 rounded-lg text-xs text-red-200 leading-relaxed">
                战术建议：{stage.failureHint}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {(hud.summary.isEndless || lastCampaignBadges.length > 0) && (
                <button
                  onClick={() => onOpenEncyclopedia('profile')}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#1e293b] border border-amber-400/40 text-amber-200 font-semibold text-xs rounded-lg hover:bg-slate-700 transition-colors whitespace-nowrap"
                >
                  <Award className="w-3.5 h-3.5" />
                  档案徽章
                </button>
              )}
              {hud.summary.isEndless && onOpenLeaderboard ? (
                <button
                  onClick={onOpenLeaderboard}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-purple-600/90 text-white font-semibold text-xs rounded-lg hover:bg-purple-500 transition-colors whitespace-nowrap"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  积分排名
                </button>
              ) : null}
              {hud.summary.victory && nextStage && !hud.summary.isEndless ? (
                <button
                  onClick={() => onNextStage(nextStage)}
                  className="flex-1 py-2.5 px-4 bg-amber-500 text-slate-950 font-semibold text-sm rounded-lg hover:bg-amber-400 transition-colors"
                >
                  下一关 · {nextStage.code}
                </button>
              ) : (
                <button
                  onClick={handleRestart}
                  className="flex-1 py-2.5 px-4 bg-slate-100 text-slate-950 font-semibold text-sm rounded-lg hover:bg-white transition-colors whitespace-nowrap"
                >
                  重新挑战
                </button>
              )}
              <button
                onClick={handleExit}
                className="py-2.5 px-4 bg-slate-800 text-slate-200 font-medium text-sm rounded-lg hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                返回
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
