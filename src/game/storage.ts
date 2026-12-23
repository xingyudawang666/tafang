import { OPERATORS, createDailyBountyState, getLocalDateKey } from './data';
import {
  AudioSettings,
  DailyBountyState,
  EndlessCareerStats,
  EndlessScoreEntry,
  SaveProgress,
  SerializedBattleState,
} from './types';

const STORAGE_KEY = 'element_frontline_save_v1';
const ACTIVE_BATTLE_KEY = 'element_frontline_active_battle_v1';

export interface SaveResult {
  ok: boolean;
  reason?: 'offline' | 'error';
}

export function isOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVolume: 0.85,
  sfxVolume: 0.9,
  bgmVolume: 0.55,
  masterMuted: false,
  sfxMuted: false,
  bgmMuted: false,
};

function clampUnit(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(1, v));
}

export function normalizeAudioSettings(raw: Partial<AudioSettings> | undefined, legacyMuted?: boolean): AudioSettings {
  return {
    masterVolume: clampUnit(raw?.masterVolume, DEFAULT_AUDIO_SETTINGS.masterVolume),
    sfxVolume: clampUnit(raw?.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume),
    bgmVolume: clampUnit(raw?.bgmVolume, DEFAULT_AUDIO_SETTINGS.bgmVolume),
    masterMuted: typeof raw?.masterMuted === 'boolean' ? raw.masterMuted : Boolean(legacyMuted),
    sfxMuted: Boolean(raw?.sfxMuted),
    bgmMuted: Boolean(raw?.bgmMuted),
  };
}

export function createDefaultEndlessStats(): EndlessCareerStats {
  return {
    bestWave: 0,
    bestScore: 0,
    totalRuns: 0,
    totalKills: 0,
    totalReactions: 0,
    totalShieldsBroken: 0,
    totalBuffsPicked: 0,
    totalEliteKills: 0,
    totalArcaneCrystals: 0,
  };
}

export function createDefaultSave(): SaveProgress {
  const operatorLevels: Record<string, number> = {};
  for (const op of OPERATORS) {
    operatorLevels[op.id] = 1;
  }
  return {
    gold: 0,
    xp: 0,
    shards: 0,
    crystals: 0,
    rareMaterials: 0,
    stageStars: {},
    operatorLevels,
    muted: false,
    audio: { ...DEFAULT_AUDIO_SETTINGS },
    commanderName: '防线指挥官',
    equippedTitle: null,
    unlockedAchievements: [],
    endlessStats: createDefaultEndlessStats(),
    endlessLeaderboard: [],
    dailyBounties: createDailyBountyState(),
  };
}

export function loadSave(): SaveProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveProgress>;
    const base = createDefaultSave();
    const board = Array.isArray(parsed.endlessLeaderboard)
      ? parsed.endlessLeaderboard
          .filter((e) => e && typeof e.score === 'number' && typeof e.wave === 'number')
          .sort((a, b) => b.score - a.score || b.wave - a.wave)
          .slice(0, 10)
      : [];

    const rawStats = parsed.endlessStats;
    const derivedBestWave = board.reduce((m, r) => Math.max(m, r.wave), 0);
    const derivedBestScore = board[0]?.score ?? 0;
    const endlessStats: EndlessCareerStats = {
      bestWave: Math.max(rawStats?.bestWave ?? 0, derivedBestWave),
      bestScore: Math.max(rawStats?.bestScore ?? 0, derivedBestScore),
      totalRuns: Math.max(rawStats?.totalRuns ?? 0, board.length),
      totalKills: Math.max(
        rawStats?.totalKills ?? 0,
        board.reduce((s, r) => s + (r.kills ?? 0), 0)
      ),
      totalReactions: Math.max(
        rawStats?.totalReactions ?? 0,
        board.reduce((s, r) => s + (r.reactions ?? 0), 0)
      ),
      totalShieldsBroken: rawStats?.totalShieldsBroken ?? 0,
      totalBuffsPicked: Math.max(
        rawStats?.totalBuffsPicked ?? 0,
        board.reduce((s, r) => s + (r.buffCount ?? 0), 0)
      ),
      totalEliteKills: Math.max(
        rawStats?.totalEliteKills ?? 0,
        board.reduce((s, r) => s + (r.eliteKills ?? 0), 0)
      ),
      totalArcaneCrystals: Math.max(
        rawStats?.totalArcaneCrystals ?? 0,
        board.reduce((s, r) => s + (r.arcaneCrystals ?? 0), 0)
      ),
    };

    const audio = normalizeAudioSettings(parsed.audio, parsed.muted);
    const todayKey = getLocalDateKey();
    const freshBounties = createDailyBountyState(todayKey);
    let dailyBounties: DailyBountyState = freshBounties;
    if (
      parsed.dailyBounties &&
      parsed.dailyBounties.dateKey === todayKey &&
      Array.isArray(parsed.dailyBounties.tasks)
    ) {
      const savedMap = new Map(
        parsed.dailyBounties.tasks
          .filter((t) => t && typeof t.id === 'string')
          .map((t) => [t.id, t])
      );
      dailyBounties = {
        dateKey: todayKey,
        tasks: freshBounties.tasks.map((defTask) => {
          const existing = savedMap.get(defTask.id);
          return {
            id: defTask.id,
            progress:
              existing && typeof existing.progress === 'number' && Number.isFinite(existing.progress)
                ? Math.max(0, Math.floor(existing.progress))
                : 0,
            claimed: Boolean(existing?.claimed),
          };
        }),
      };
    }

    return {
      gold: typeof parsed.gold === 'number' ? parsed.gold : base.gold,
      xp: typeof parsed.xp === 'number' ? parsed.xp : base.xp,
      shards: typeof parsed.shards === 'number' ? parsed.shards : base.shards,
      crystals: typeof parsed.crystals === 'number' ? parsed.crystals : base.crystals,
      rareMaterials: typeof parsed.rareMaterials === 'number' ? parsed.rareMaterials : base.rareMaterials,
      stageStars: parsed.stageStars && typeof parsed.stageStars === 'object' ? parsed.stageStars : {},
      operatorLevels: { ...base.operatorLevels, ...(parsed.operatorLevels ?? {}) },
      muted: audio.masterMuted,
      audio,
      commanderName:
        typeof parsed.commanderName === 'string' && parsed.commanderName.trim().length > 0
          ? parsed.commanderName.trim().slice(0, 14)
          : base.commanderName,
      equippedTitle:
        typeof parsed.equippedTitle === 'string' && parsed.equippedTitle.trim().length > 0
          ? parsed.equippedTitle.trim()
          : null,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? Array.from(new Set(parsed.unlockedAchievements.filter((id) => typeof id === 'string')))
        : [],
      endlessStats,
      endlessLeaderboard: board,
      dailyBounties,
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(save: SaveProgress): SaveResult {
  if (!isOnline()) {
    return { ok: false, reason: 'offline' };
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    return { ok: true };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

export function insertEndlessScore(
  current: EndlessScoreEntry[],
  entry: EndlessScoreEntry
): { board: EndlessScoreEntry[]; rank: number | null; isNewRecord: boolean } {
  const prevBest = current[0]?.score ?? 0;
  const merged = [...current, entry]
    .sort((a, b) => b.score - a.score || b.wave - a.wave)
    .slice(0, 10);
  const idx = merged.findIndex((item) => item.id === entry.id);
  return {
    board: merged,
    rank: idx === -1 ? null : idx + 1,
    isNewRecord: entry.score > 0 && entry.score > prevBest,
  };
}

export function isStageUnlocked(stageIndex: number, stageStars: Record<string, number>, allStageIds: string[]): boolean {
  if (stageIndex === 0) return true;
  const prevId = allStageIds[stageIndex - 1];
  return (stageStars[prevId] ?? 0) >= 1;
}

export function saveActiveBattleRaw(rawJson: string): SaveResult {
  if (!isOnline()) {
    return { ok: false, reason: 'offline' };
  }
  try {
    localStorage.setItem(ACTIVE_BATTLE_KEY, rawJson);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

export function saveActiveBattle(snapshot: SerializedBattleState): SaveResult {
  return saveActiveBattleRaw(JSON.stringify(snapshot));
}

export function loadActiveBattle(): SerializedBattleState | null {
  try {
    const raw = localStorage.getItem(ACTIVE_BATTLE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SerializedBattleState>;
    if (
      !parsed ||
      parsed.version !== 1 ||
      typeof parsed.stageId !== 'string' ||
      typeof parsed.durability !== 'number' ||
      parsed.durability <= 0 ||
      !Array.isArray(parsed.operators) ||
      !Array.isArray(parsed.enemies) ||
      !Array.isArray(parsed.spawnQueue)
    ) {
      return null;
    }
    // Discard stale snapshots older than 12 hours
    if (typeof parsed.savedAt === 'number' && Date.now() - parsed.savedAt > 12 * 60 * 60 * 1000) {
      clearActiveBattle();
      return null;
    }
    return parsed as SerializedBattleState;
  } catch {
    return null;
  }
}

export function clearActiveBattle(): void {
  try {
    localStorage.removeItem(ACTIVE_BATTLE_KEY);
  } catch {
    // ignore storage errors
  }
}

