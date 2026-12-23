import {
  AURA_DURATIONS,
  BASE_CRIT_MULT,
  BASE_CRIT_RATE,
  BASE_DP_REGEN,
  BOND_BY_ID,
  ELEMENT_META,
  ENDLESS_BUFF_BY_ID,
  ENEMIES,
  ENEMY_SCORE_VALUES,
  GRID_COLS,
  GRID_ROWS,
  MAX_DP,
  OPERATOR_BY_ID,
  REACTION_BY_ID,
  RESONANCE_BY_ID,
  RETREAT_REFUND_RATIO,
  SKILL_HOTKEYS,
  TEMP_DROP_BUFFS,
  TEMP_DROP_BUFF_BY_ID,
  TILE_FEATURE_META,
  computeActiveSynergies,
  generateEndlessWave,
  getScaledOperatorStats,
  rollEliteAffixes,
  rollEndlessBuffChoices,
} from './data';
import { sound } from './sound';
import {
  ActiveEnemy,
  ActiveOperator,
  ActiveSynergySummary,
  AuraElement,
  BattlePhase,
  BattleSummary,
  DamageType,
  ElementType,
  EndlessBuffDef,
  EndlessBuffModifiers,
  EnemyArchetype,
  FloatingText,
  HudSnapshot,
  LightningArc,
  Particle,
  Projectile,
  ReactionFlash,
  ReactionId,
  RingEffect,
  TempDropBuffId,
  SerializedBattleState,
  SerializedSpawnTask,
  StageDef,
  TileFeatureDef,
} from './types';

const MAX_PARTICLES = 256;
const MAX_RINGS = 24;
const MAX_FLASHES = 18;
const MAX_ARCS = 24;
const MAX_TEXTS = 40;
const MAX_PROJECTILES = 96;

const POOL_CAP_ENEMIES = 180;
const POOL_CAP_PARTICLES = 256;
const POOL_CAP_PROJECTILES = 128;
const POOL_CAP_RINGS = 32;
const POOL_CAP_FLASHES = 24;
const POOL_CAP_ARCS = 32;
const POOL_CAP_TEXTS = 48;

const COL_OVERLOAD_SPARK = ['#FEF08A', '#FDBA74', '#FB923C', '#FFFFFF'] as const;
const COL_OVERLOAD_SHRAPNEL = ['#EF4444', '#F97316', '#F472B6', '#FDE047'] as const;
const COL_OVERLOAD_SMOKE = ['#9A3412', '#C2410C', '#7C2D12', '#451A03'] as const;
const COL_FROZEN_SHARD = ['#ECFEFF', '#A5F3FC', '#67E8F9', '#38BDF8'] as const;
const COL_FROZEN_MIST = ['#CFFAFE', '#BAE6FD', '#E0F2FE'] as const;
const COL_VAPORIZE_STEAM = ['#F8FAFC', '#E0F2FE', '#FFEDD5', '#CBD5E1'] as const;
const COL_VAPORIZE_SPARK = ['#FEF08A', '#FB923C', '#FFFFFF'] as const;
const COL_VAPORIZE_DROP = ['#38BDF8', '#7DD3FC', '#BAE6FD'] as const;
const COL_MELT_SPARK = ['#FEF08A', '#F97316', '#FFFFFF', '#BAE6FD'] as const;
const COL_MELT_SHARD = ['#FDE047', '#FB923C', '#67E8F9'] as const;
const COL_MELT_MIST = ['#FEF9C3', '#E0F2FE'] as const;
const COL_ELECTRO_BOLT = ['#E9D5FF', '#C084FC', '#7DD3FC', '#FFFFFF'] as const;
const COL_ELECTRO_ORB = ['#38BDF8', '#C084FC', '#F5D0FE'] as const;
const COL_SUPER_SHARD = ['#DBEAFE', '#93C5FD', '#60A5FA', '#C084FC'] as const;
const COL_SUPER_BOLT = ['#E9D5FF', '#BFDBFE', '#FFFFFF'] as const;
const COL_SUPER_MIST = ['#BFDBFE', '#DDD6FE'] as const;
const COL_CRYSTAL_SHARD = ['#FBBF24', '#FDE047', '#FCD34D'] as const;

type SpawnTask = SerializedSpawnTask;

export class GameEngine {
  stage: StageDef;
  operatorLevels: Record<string, number>;
  phase: BattlePhase = 'PLAYING';
  speed: 1 | 2 = 1;

  dp = 120;
  durability = 10;
  durabilityMax = 10;
  elapsed = 0;
  simTime = 0;

  waveCurrent = 0;
  waveTotal = 0;
  waveCountdown = 0;
  waveBanner: string | null = null;
  waveBannerTimer = 0;
  waveStartTimes: number[] = [];
  spawnQueue: SpawnTask[] = [];
  totalEnemies = 0;
  kills = 0;
  reactionsCount = 0;
  shieldsBroken = 0;
  committedReactions = 0;
  committedShields = 0;
  damageTotal = 0;
  reactionBreakdown: Partial<Record<ReactionId, number>> = {};
  reactionKills: Partial<Record<ReactionId, number>> = {};
  committedReactionKills: Partial<Record<ReactionId, number>> = {};
  reactionKillsDirty = false;

  operators: ActiveOperator[] = [];
  enemies: ActiveEnemy[] = [];
  projectiles: Projectile[] = [];
  arcs: LightningArc[] = [];
  rings: RingEffect[] = [];
  flashes: ReactionFlash[] = [];
  particles: Particle[] = [];
  texts: FloatingText[] = [];

  // O(1) entity lookup maps, 6x8 spatial grid buckets & reusable scratch buffers (zero per-frame GC churn)
  private enemyByUid = new Map<number, ActiveEnemy>();
  private opByUid = new Map<number, ActiveOperator>();
  private gridBuckets: ActiveEnemy[][] = Array.from({ length: GRID_ROWS * GRID_COLS }, () => []);
  private rowBuckets: ActiveEnemy[][] = Array.from({ length: GRID_ROWS }, () => []);
  private scratchEnemies: ActiveEnemy[] = [];
  private scratchOps: ActiveOperator[] = [];
  private spawnQueueHead = 0;

  // Object pools to reuse enemy, projectile, and VFX instances with zero GC churn
  private enemyPool: ActiveEnemy[] = [];
  private projectilePool: Projectile[] = [];
  private arcPool: LightningArc[] = [];
  private ringPool: RingEffect[] = [];
  private flashPool: ReactionFlash[] = [];
  private particlePool: Particle[] = [];
  private textPool: FloatingText[] = [];

  // Round-robin ring cursors for zero-shift overwriting when pools hit their cap
  private particleRingIdx = 0;
  private textRingIdx = 0;
  private ringRingIdx = 0;
  private flashRingIdx = 0;
  private arcRingIdx = 0;
  private projRingIdx = 0;
  private lastReactionTileTime = new Float64Array(GRID_ROWS * GRID_COLS).fill(-1);

  redeployCds: Record<string, number> = {};
  selectedOpUid: number | null = null;
  selectedEnemyUid: number | null = null;

  screenShake = 0;
  baseHitFlash = 0;

  isEndless = false;
  score = 0;
  endlessWaveIndex = 0;
  endlessWaveActive = false;
  endlessWaveSpawnedBanner = false;
  activeWaveDefIsBoss = false;
  activeWaveDefLabel = '';
  buffCounts: Record<string, number> = {};
  buffMods: EndlessBuffModifiers = createDefaultBuffMods();
  synergies: ActiveSynergySummary = computeActiveSynergies({});
  pendingBuffChoices: EndlessBuffDef[] | null = null;
  tileCooldowns: Map<string, number> = new Map();
  hazardTimer = 0;
  private endlessLaneCursor = 0;
  eliteKills = 0;
  arcaneCrystalsEarned = 0;
  tempBuffTimers: Partial<Record<TempDropBuffId, number>> = {};
  private guaranteedEliteSpawned = false;

  private uidCounter = 1;
  private summary: BattleSummary | null = null;
  private onFinish?: (summary: BattleSummary) => void;

  readonly gridRows: number;
  private effectiveActiveLanes: number[] = [];

  constructor(
    stage: StageDef,
    operatorLevels: Record<string, number>,
    onFinish?: (summary: BattleSummary) => void,
    gridRows = GRID_ROWS
  ) {
    this.stage = stage;
    this.operatorLevels = operatorLevels;
    this.onFinish = onFinish;
    this.gridRows = Math.max(5, Math.min(GRID_ROWS, Math.round(gridRows)));
    this.effectiveActiveLanes = this.computeEffectiveActiveLanes();
    this.prewarmPools();
    this.reset();
  }

  private clampRow(row: number): number {
    return Math.max(0, Math.min(this.gridRows - 1, row));
  }

  private computeEffectiveActiveLanes(): number[] {
    const filtered: number[] = [];
    for (const lane of this.stage.activeLanes) {
      const clamped = this.clampRow(lane);
      if (!filtered.includes(clamped)) filtered.push(clamped);
    }
    return filtered.length > 0 ? filtered : [0];
  }

  getActiveLanes(): number[] {
    return this.effectiveActiveLanes;
  }

  private createBlankEnemy(): ActiveEnemy {
    return {
      uid: 0,
      defId: 'grunt',
      row: 0,
      x: 0,
      yOffset: 0,
      driftDir: 0,
      hp: 0,
      maxHp: 0,
      shield: 0,
      maxShield: 0,
      shieldElement: undefined,
      baseDef: 0,
      baseRes: 0,
      speed: 0,
      atk: 0,
      atkInterval: 1,
      atkCooldown: 0,
      specialCooldown: 0,
      auras: [],
      frozenLeft: 0,
      paralyzeLeft: 0,
      staggerLeft: 0,
      superconductLeft: 0,
      slowAfterFreezeLeft: 0,
      knockbackVel: 0,
      hitFlash: 0,
      attackAnim: 0,
      blockedByUid: null,
      bossPhase: 1,
      bossSummoned: false,
      isSummon: false,
      walkPhase: 0,
      phaseLeft: 0,
      phaseCooldown: 0,
      hasteLeft: 0,
      affixes: [],
      affixTickTimer: 0,
      frenzyTriggered: false,
    };
  }

  private createBlankParticle(): Particle {
    return {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      sizeEnd: undefined,
      color: '#FFFFFF',
      alpha: 1,
      life: 0,
      maxLife: 1,
      gravity: 0,
      drag: 0,
      rotation: 0,
      vRot: 0,
      additive: false,
      shape: 'circle',
    };
  }

  private createBlankProjectile(): Projectile {
    return {
      uid: 0,
      kind: 'pyro_orb',
      fromX: 0,
      fromY: 0,
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      targetUid: undefined,
      targetSide: 'enemy',
      speed: 8,
      color: '#FFFFFF',
      radius: 5,
      damage: 0,
      damageType: 'magic',
      element: 'pyro',
      splashRadius: undefined,
      sourceOpUid: undefined,
      life: 0,
    };
  }

  private createBlankArc(): LightningArc {
    return {
      uid: 0,
      points: [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 0 },
      ],
      color: '#FFFFFF',
      life: 0,
      maxLife: 0.24,
      width: 2.5,
    };
  }

  private prewarmPools() {
    for (let i = 0; i < 128; i++) this.enemyPool.push(this.createBlankEnemy());
    for (let i = 0; i < POOL_CAP_PARTICLES; i++) this.particlePool.push(this.createBlankParticle());
    for (let i = 0; i < POOL_CAP_PROJECTILES; i++) this.projectilePool.push(this.createBlankProjectile());
    for (let i = 0; i < POOL_CAP_ARCS; i++) this.arcPool.push(this.createBlankArc());
    for (let i = 0; i < MAX_RINGS; i++) {
      this.ringPool.push({
        uid: 0,
        x: 0,
        y: 0,
        radius: 0.08,
        maxRadius: 1,
        color: '#FFFFFF',
        life: 0,
        maxLife: 0.35,
        lineWidth: 2.5,
      });
    }
    for (let i = 0; i < MAX_FLASHES; i++) {
      this.flashPool.push({
        uid: 0,
        x: 0,
        y: 0,
        radius: 1,
        color: '#FFFFFF',
        coreColor: '#FFFFFF',
        life: 0,
        maxLife: 0.28,
        intensity: 0.85,
      });
    }
    for (let i = 0; i < MAX_TEXTS; i++) {
      this.textPool.push({
        uid: 0,
        x: 0,
        y: 0,
        vy: -0.68,
        text: '',
        color: '#FFFFFF',
        scale: 0.9,
        life: 0,
        maxLife: 0.72,
        isBold: false,
      });
    }
  }

  private releaseAllActiveToPools() {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      e.auras.length = 0;
      e.affixes.length = 0;
      if (this.enemyPool.length < POOL_CAP_ENEMIES) this.enemyPool.push(e);
    }
    this.enemies.length = 0;
    this.enemyByUid.clear();

    for (let i = 0; i < this.projectiles.length; i++) {
      if (this.projectilePool.length < POOL_CAP_PROJECTILES) this.projectilePool.push(this.projectiles[i]);
    }
    this.projectiles.length = 0;

    for (let i = 0; i < this.arcs.length; i++) {
      if (this.arcPool.length < POOL_CAP_ARCS) this.arcPool.push(this.arcs[i]);
    }
    this.arcs.length = 0;

    for (let i = 0; i < this.rings.length; i++) {
      if (this.ringPool.length < POOL_CAP_RINGS) this.ringPool.push(this.rings[i]);
    }
    this.rings.length = 0;

    for (let i = 0; i < this.flashes.length; i++) {
      if (this.flashPool.length < POOL_CAP_FLASHES) this.flashPool.push(this.flashes[i]);
    }
    this.flashes.length = 0;

    for (let i = 0; i < this.particles.length; i++) {
      if (this.particlePool.length < POOL_CAP_PARTICLES) this.particlePool.push(this.particles[i]);
    }
    this.particles.length = 0;

    for (let i = 0; i < this.texts.length; i++) {
      if (this.textPool.length < POOL_CAP_TEXTS) this.textPool.push(this.texts[i]);
    }
    this.texts.length = 0;

    this.particleRingIdx = 0;
    this.textRingIdx = 0;
    this.ringRingIdx = 0;
    this.flashRingIdx = 0;
    this.arcRingIdx = 0;
    this.projRingIdx = 0;
    this.lastReactionTileTime.fill(-1);
  }

  private releaseEnemyAt(idx: number) {
    const e = this.enemies[idx];
    this.enemyByUid.delete(e.uid);
    e.auras.length = 0;
    e.affixes.length = 0;
    if (this.enemyPool.length < POOL_CAP_ENEMIES) this.enemyPool.push(e);
    const last = this.enemies.length - 1;
    if (idx !== last) this.enemies[idx] = this.enemies[last];
    this.enemies.pop();
  }

  private removeOperatorAt(idx: number) {
    const op = this.operators[idx];
    this.opByUid.delete(op.uid);
    this.operators.splice(idx, 1);
  }

  private releaseProjectileAt(idx: number) {
    const p = this.projectiles[idx];
    if (this.projectilePool.length < POOL_CAP_PROJECTILES) this.projectilePool.push(p);
    const last = this.projectiles.length - 1;
    if (idx !== last) this.projectiles[idx] = this.projectiles[last];
    this.projectiles.pop();
  }

  private spawnProjectile(
    kind: Projectile['kind'],
    fromX: number,
    fromY: number,
    targetX: number,
    targetY: number,
    targetUid: number | undefined,
    targetSide: Projectile['targetSide'],
    speed: number,
    color: string,
    radius: number,
    damage: number,
    damageType: DamageType,
    element: ElementType,
    life: number,
    splashRadius?: number,
    sourceOpUid?: number
  ) {
    let p: Projectile;
    if (this.projectiles.length >= MAX_PROJECTILES) {
      const idx = this.projRingIdx % this.projectiles.length;
      this.projRingIdx = (idx + 1) % MAX_PROJECTILES;
      p = this.projectiles[idx];
    } else {
      p = this.projectilePool.pop() ?? this.createBlankProjectile();
      this.projectiles.push(p);
    }
    p.uid = this.nextUid();
    p.kind = kind;
    p.fromX = fromX;
    p.fromY = fromY;
    p.x = fromX;
    p.y = fromY;
    p.targetX = targetX;
    p.targetY = targetY;
    p.targetUid = targetUid;
    p.targetSide = targetSide;
    p.speed = speed;
    p.color = color;
    p.radius = radius;
    p.damage = damage;
    p.damageType = damageType;
    p.element = element;
    p.splashRadius = splashRadius;
    p.sourceOpUid = sourceOpUid;
    p.life = life;
  }

  private nextUid(): number {
    return this.uidCounter++;
  }

  reset() {
    this.phase = 'PLAYING';
    this.isEndless = Boolean(this.stage.isEndless);
    this.score = 0;
    this.endlessWaveIndex = 0;
    this.endlessWaveActive = false;
    this.endlessWaveSpawnedBanner = false;
    this.activeWaveDefIsBoss = false;
    this.activeWaveDefLabel = '';
    this.buffCounts = {};
    this.buffMods = createDefaultBuffMods();
    this.synergies = computeActiveSynergies({});
    this.pendingBuffChoices = null;
    this.endlessLaneCursor = 0;

    this.dp = this.stage.initialDp;
    this.durability = this.stage.baseDurability;
    this.durabilityMax = this.stage.baseDurability;
    this.elapsed = 0;
    this.simTime = 0;
    this.waveCurrent = 0;
    this.waveTotal = this.isEndless ? 0 : this.stage.waves.length;
    this.waveBanner = null;
    this.waveBannerTimer = 0;
    this.kills = 0;
    this.reactionsCount = 0;
    this.shieldsBroken = 0;
    this.committedReactions = 0;
    this.committedShields = 0;
    this.damageTotal = 0;
    this.reactionBreakdown = {};
    this.reactionKills = {};
    this.committedReactionKills = {};
    this.reactionKillsDirty = false;
    this.operators = [];
    this.releaseAllActiveToPools();
    this.redeployCds = {};
    this.selectedOpUid = null;
    this.selectedEnemyUid = null;
    this.screenShake = 0;
    this.baseHitFlash = 0;
    this.summary = null;
    this.tileCooldowns.clear();
    this.hazardTimer = this.stage.hazard ? this.stage.hazard.interval : 0;
    this.eliteKills = 0;
    this.arcaneCrystalsEarned = 0;
    this.tempBuffTimers = {};
    this.guaranteedEliteSpawned = false;

    // Build flat spawn timeline from stage wave definitions (or queue wave 1 for Endless)
    this.spawnQueue = [];
    this.spawnQueueHead = 0;
    this.waveStartTimes = [];
    this.opByUid.clear();
    this.enemyByUid.clear();

    if (this.isEndless) {
      this.enqueueNextEndlessWave();
    } else {
      let cursor = 0;
      let laneCursor = 0;
      for (const wave of this.stage.waves) {
        cursor += wave.prepDelay;
        this.waveStartTimes.push(cursor);
        let waveEnd = cursor;
        for (const entry of wave.entries) {
          let entryT = cursor;
          for (let i = 0; i < entry.count; i++) {
            const lane =
              entry.lane !== undefined
                ? this.clampRow(entry.lane)
                : this.effectiveActiveLanes[laneCursor++ % this.effectiveActiveLanes.length];
            this.spawnQueue.push({
              waveNumber: wave.waveNumber,
              timeAt: entryT,
              enemyId: entry.enemyId,
              lane,
              spawnCol: entry.spawnCol,
            });
            entryT += entry.interval;
          }
          waveEnd = Math.max(waveEnd, entryT);
        }
        cursor = waveEnd + 0.5;
      }
      this.spawnQueue.sort((a, b) => a.timeAt - b.timeAt);
      this.totalEnemies = this.spawnQueue.length;
      this.waveCountdown = this.waveStartTimes[0] ?? 0;
    }
  }

  private enqueueNextEndlessWave() {
    this.endlessWaveIndex += 1;
    const wave = generateEndlessWave(this.endlessWaveIndex);
    const startAt = this.simTime + wave.prepDelay;
    this.waveStartTimes = [startAt];
    this.activeWaveDefIsBoss = Boolean(wave.isBossWave);
    this.activeWaveDefLabel = wave.label ?? `无尽第 ${wave.waveNumber} 波`;
    this.endlessWaveActive = true;
    this.endlessWaveSpawnedBanner = false;
    this.guaranteedEliteSpawned = false;

    for (const entry of wave.entries) {
      let entryT = startAt;
      for (let i = 0; i < entry.count; i++) {
        const lane =
          entry.lane !== undefined
            ? this.clampRow(entry.lane)
            : this.effectiveActiveLanes[this.endlessLaneCursor++ % this.effectiveActiveLanes.length];
        this.spawnQueue.push({
          waveNumber: wave.waveNumber,
          timeAt: entryT,
          enemyId: entry.enemyId,
          lane,
        });
        entryT += entry.interval;
      }
    }
    // Compact consumed prefix before appending next wave
    if (this.spawnQueueHead > 0) {
      if (this.spawnQueueHead >= this.spawnQueue.length) {
        this.spawnQueue.length = 0;
      } else {
        this.spawnQueue.splice(0, this.spawnQueueHead);
      }
      this.spawnQueueHead = 0;
    }
    this.spawnQueue.sort((a, b) => a.timeAt - b.timeAt);
    this.totalEnemies += this.spawnQueue.length;
    this.waveCountdown = wave.prepDelay;
  }

  selectEndlessBuff(buffId: string): boolean {
    if (!this.pendingBuffChoices) return false;
    const buff = ENDLESS_BUFF_BY_ID[buffId];
    if (!buff) return false;

    this.buffCounts[buffId] = (this.buffCounts[buffId] ?? 0) + 1;

    // Apply cumulative modifiers
    if (buff.atkPct) this.buffMods.atkMult *= 1 + buff.atkPct;
    if (buff.hpPct) this.buffMods.hpMult *= 1 + buff.hpPct;
    if (buff.defResPct) this.buffMods.defResMult *= 1 + buff.defResPct;
    if (buff.atkSpeedPct) this.buffMods.atkSpeedMult *= 1 + buff.atkSpeedPct;
    if (buff.dpRateFlat) this.buffMods.dpRateBonus += buff.dpRateFlat;
    if (buff.skillCdPct) this.buffMods.skillCdMult *= 1 - buff.skillCdPct;
    if (buff.reactionDmgPct) this.buffMods.reactionDmgMult *= 1 + buff.reactionDmgPct;
    if (buff.pyroMagicPct) this.buffMods.pyroMagicMult *= 1 + buff.pyroMagicPct;
    if (buff.cryoHydroPct) this.buffMods.cryoHydroMult *= 1 + buff.cryoHydroPct;
    if (buff.electroPct) this.buffMods.electroMult *= 1 + buff.electroPct;
    if (buff.critRateFlat) this.buffMods.critRateBonus += buff.critRateFlat;
    if (buff.killDpFlat) this.buffMods.killDpBonus += buff.killDpFlat;
    if (buff.freezeBonusSec) this.buffMods.freezeBonusSec += buff.freezeBonusSec;
    if (buff.overloadShredPct) this.buffMods.overloadShredMult *= 1 + buff.overloadShredPct;

    if (buff.instantDp) {
      this.dp = Math.min(MAX_DP, this.dp + buff.instantDp);
    }
    if (buff.baseHeal) {
      this.durability += buff.baseHeal;
      this.durabilityMax = Math.max(this.durabilityMax, this.durability);
    }

    // Immediately re-stat all deployed operators (combining endless buffs + active synergies)
    this.recomputeSynergies(false);
    for (const op of this.operators) {
      if (buff.healPct) {
        op.hp = Math.min(op.maxHp, op.hp + Math.round(op.maxHp * buff.healPct));
      }
      if (buff.shieldAllPct) {
        this.grantShield(op, Math.round(op.maxHp * buff.shieldAllPct), 14);
      }
    }

    sound.playSkill();
    this.addText(4.0, 1.0, `强化 · ${buff.name}`, buff.accent, 1.15, true);
    this.pendingBuffChoices = null;
    this.enqueueNextEndlessWave();
    return true;
  }

  private recomputeSynergies(announce: boolean, anchor?: { row: number; col: number }) {
    const counts: Record<string, number> = {};
    for (const op of this.operators) {
      counts[op.defId] = (counts[op.defId] ?? 0) + 1;
    }

    const prevRes = new Set(this.synergies.activeResonanceIds);
    const prevBonds = new Set(this.synergies.activeBondIds);
    const next = computeActiveSynergies(counts);
    this.synergies = next;

    // Re-apply combined Endless Buff + Resonance/Bond stats to every deployed operator
    for (const op of this.operators) {
      const def = OPERATOR_BY_ID[op.defId];
      const base = getScaledOperatorStats(def, op.level);
      const oldMaxHp = op.maxHp;
      op.maxHp = Math.round(base.hp * this.buffMods.hpMult);
      if (op.maxHp > oldMaxHp) {
        op.hp += op.maxHp - oldMaxHp;
      } else {
        op.hp = Math.min(op.hp, op.maxHp);
      }
      op.atk = Math.round(base.atk * this.buffMods.atkMult * (1 + next.atkPct));
      op.def = Math.round(base.def * this.buffMods.defResMult * (1 + next.defResPct));
      op.res = Math.round(base.res * this.buffMods.defResMult * (1 + next.defResPct));
      op.atkSpeed = def.atkSpeed * this.buffMods.atkSpeedMult * (1 + next.atkSpeedPct);
      op.skillCdMax = Math.max(4, def.skillCd * this.buffMods.skillCdMult * (1 - next.skillCdPct));
      op.skillCdLeft = Math.min(op.skillCdLeft, op.skillCdMax);
      op.maxShield = Math.round(op.maxHp * 0.6);
    }

    if (announce) {
      const unlockedNames: string[] = [];
      for (const id of next.activeResonanceIds) {
        if (!prevRes.has(id)) unlockedNames.push(RESONANCE_BY_ID[id].name);
      }
      for (const id of next.activeBondIds) {
        if (!prevBonds.has(id)) unlockedNames.push(BOND_BY_ID[id].name);
      }
      if (unlockedNames.length > 0) {
        const label = unlockedNames.join(' · ');
        const tx = anchor ? anchor.col + 0.5 : 4.0;
        const ty = anchor ? Math.max(0.25, anchor.row - 0.15) : 0.85;
        this.addText(tx, ty, `激活 ${label}`, '#FDE047', 1.05, true);
        this.spawnRing(tx, anchor ? anchor.row + 0.5 : this.gridRows / 2, 1.35, '#FACC15', 0.55, 3, {
          additive: true,
          dashed: true,
        });
        this.waveBanner = `共鸣羁绊激活 · ${label}`;
        this.waveBannerTimer = 2.8;
        sound.playSkill();
      }
    }
  }

  getTileFeature(row: number, col: number): TileFeatureDef | undefined {
    return this.stage.tileFeatures?.find((t) => t.row === row && t.col === col);
  }

  getOperatorHotkey(uid: number): string | null {
    const idx = this.operators.findIndex((o) => o.uid === uid);
    if (idx < 0 || idx >= SKILL_HOTKEYS.length) return null;
    return SKILL_HOTKEYS[idx];
  }

  getOperatorInstanceLabel(op: ActiveOperator): string {
    const def = OPERATOR_BY_ID[op.defId];
    const same = this.operators.filter((o) => o.defId === op.defId);
    if (same.length <= 1) return def.name;
    const rank = same.findIndex((o) => o.uid === op.uid) + 1;
    return `${def.name}#${rank}`;
  }

  cycleSelectedOperator(dir: 1 | -1): boolean {
    if (this.operators.length === 0) return false;
    const idx = this.selectedOpUid !== null ? this.operators.findIndex((o) => o.uid === this.selectedOpUid) : -1;
    const nextIdx =
      idx === -1
        ? dir === 1
          ? 0
          : this.operators.length - 1
        : (idx + dir + this.operators.length) % this.operators.length;
    this.selectedOpUid = this.operators[nextIdx].uid;
    this.selectedEnemyUid = null;
    sound.playSelect();
    return true;
  }

  triggerSkillBySlot(slotIndex: number): boolean {
    const op = this.operators[slotIndex];
    if (!op) return false;
    return this.triggerSkill(op.uid);
  }

  triggerAllReadySkills(): number {
    if (this.phase !== 'PLAYING') return 0;
    let castCount = 0;
    for (const op of this.operators) {
      if (op.skillCdLeft <= 0 && op.skillActiveLeft <= 0) {
        if (this.triggerSkill(op.uid, true)) {
          castCount++;
        }
      }
    }
    if (castCount > 0) {
      sound.playSkill();
    }
    return castCount;
  }

  retreatOperatorBySlot(slotIndex: number): boolean {
    const op = this.operators[slotIndex];
    if (!op) return false;
    return this.retreatOperator(op.uid);
  }

  getDpRate(): number {
    let bonus = this.buffMods.dpRateBonus + this.synergies.dpRateFlat;
    if ((this.tempBuffTimers.dp_flux ?? 0) > 0) bonus += 1.5;
    for (const op of this.operators) {
      if (op.defId === 'fengren') {
        if (op.skillActiveLeft > 0) bonus += 1.0;
        if (this.simTime - op.deployTime < 6) bonus += 0.3;
      }
      if (this.getTileFeature(op.row, op.col)?.type === 'dp_crystal') {
        bonus += 0.6;
      }
    }
    return BASE_DP_REGEN + bonus;
  }

  canDeployAt(defId: string, row: number, col: number): { ok: boolean; reason?: string } {
    const def = OPERATOR_BY_ID[defId];
    if (!def) return { ok: false, reason: '未知干员' };
    if (this.phase !== 'PLAYING') return { ok: false, reason: '暂停中' };
    if (row < 0 || row >= this.gridRows || col < 0 || col >= GRID_COLS) return { ok: false, reason: '超出战场' };
    if (this.stage.blockedCells?.some((b) => b.row === row && b.col === col)) {
      return { ok: false, reason: '裂谷禁部署' };
    }
    if ((this.redeployCds[defId] ?? 0) > 0) {
      return { ok: false, reason: `冷却 ${Math.ceil(this.redeployCds[defId])}s` };
    }
    if (this.dp < def.cost) {
      return { ok: false, reason: `费用不足 (${def.cost})` };
    }
    if (this.operators.some((o) => o.row === row && o.col === col)) {
      return { ok: false, reason: '已有干员' };
    }
    return { ok: true };
  }

  deployOperator(defId: string, row: number, col: number): boolean {
    const check = this.canDeployAt(defId, row, col);
    if (!check.ok) return false;
    const def = OPERATOR_BY_ID[defId];
    const level = this.operatorLevels[defId] ?? 1;
    const scaled = getScaledOperatorStats(def, level);
    const maxHp = Math.round(scaled.hp * this.buffMods.hpMult);
    const skillCdMax = Math.max(4, def.skillCd * this.buffMods.skillCdMult);

    this.dp = Math.max(0, this.dp - def.cost);
    this.redeployCds[defId] = Math.max(this.redeployCds[defId] ?? 0, def.deployCd);

    const op: ActiveOperator = {
      uid: this.nextUid(),
      defId,
      row,
      col,
      level,
      hp: maxHp,
      maxHp,
      shield: 0,
      maxShield: Math.round(maxHp * 0.6),
      shieldTimer: 0,
      atk: Math.round(scaled.atk * this.buffMods.atkMult),
      def: Math.round(scaled.def * this.buffMods.defResMult),
      res: Math.round(scaled.res * this.buffMods.defResMult),
      atkSpeed: def.atkSpeed * this.buffMods.atkSpeedMult,
      block: def.block,
      atkCooldown: 0.15,
      skillCdLeft: Math.round(skillCdMax * 0.35), // starts partially charged so gameplay feels snappy
      skillCdMax,
      skillActiveLeft: 0,
      skillPulseTimer: 0,
      deployTime: this.simTime,
      hitFlash: 0,
      attackAnim: 0,
      blockedIds: [],
      investedCost: def.cost,
      damageDealt: 0,
      healingDone: 0,
      reactionsTriggered: 0,
      faceAngle: 0,
      targetX: col + 1.2,
      targetY: row,
      hasTarget: false,
      envDotTimer: 0,
    };

    this.operators.push(op);
    this.opByUid.set(op.uid, op);
    this.recomputeSynergies(true, { row, col });
    this.selectedOpUid = op.uid;
    this.selectedEnemyUid = null;
    sound.playDeploy();

    this.spawnRing(col + 0.5, row + 0.5, 0.72, ELEMENT_META[def.element].color, 0.35, 3);
    this.spawnBurst(col + 0.5, row + 0.5, ELEMENT_META[def.element].color, 10, 2.2);
    this.addText(col + 0.5, row + 0.15, `部署 · ${def.name}`, '#F8FAFC', 0.9, true);

    // Passive: 影袭 triggers 空降突袭 burst on landing!
    if (defId === 'yingxi') {
      this.castShadowStrike(op, 1.8);
    }

    return true;
  }

  retreatOperator(uid: number): boolean {
    const idx = this.operators.findIndex((o) => o.uid === uid);
    if (idx === -1) return false;
    const op = this.operators[idx];
    const def = OPERATOR_BY_ID[op.defId];
    const refund = Math.floor(op.investedCost * RETREAT_REFUND_RATIO);
    this.dp = Math.min(MAX_DP, this.dp + refund);
    this.redeployCds[op.defId] = def.redeployCd;

    // Release blocked enemies
    for (const enemy of this.enemies) {
      if (enemy.blockedByUid === op.uid) {
        enemy.blockedByUid = null;
      }
    }

    this.spawnRing(op.col + 0.5, op.row + 0.5, 0.55, '#94A3B8', 0.25, 2);
    this.addText(op.col + 0.5, op.row + 0.25, `撤退 +${refund}费`, '#FCD34D', 0.92, true);
    this.removeOperatorAt(idx);
    this.recomputeSynergies(false);
    if (this.selectedOpUid === uid) this.selectedOpUid = null;
    sound.playRetreat();
    return true;
  }

  triggerSkill(uid: number, silentSfx = false): boolean {
    const op = this.opByUid.get(uid);
    if (!op) return false;
    const def = OPERATOR_BY_ID[op.defId];
    if (op.skillCdLeft > 0 || op.skillActiveLeft > 0) return false;

    if (!silentSfx) sound.playSkill();
    op.skillCdLeft = op.skillCdMax;
    this.rebuildSpatialGrid();
    this.spawnRing(op.col + 0.5, op.row + 0.5, 0.95, ELEMENT_META[def.element].color, 0.45, 3.5);
    this.addText(op.col + 0.5, op.row + 0.05, `${def.skillName}!`, ELEMENT_META[def.element].text, 1.05, true);

    switch (def.id) {
      case 'fengren': {
        op.skillActiveLeft = def.skillDuration;
        op.skillPulseTimer = 0;
        break;
      }
      case 'panshi': {
        op.skillActiveLeft = def.skillDuration;
        const shieldGain = Math.round(op.maxHp * 0.3);
        this.grantShield(op, shieldGain, 12);
        this.addText(op.col + 0.5, op.row + 0.35, `岩盾 +${shieldGain}`, '#FCD34D', 0.95, true);
        break;
      }
      case 'chiyan': {
        op.skillActiveLeft = def.skillDuration;
        op.skillPulseTimer = 0.02;
        break;
      }
      case 'shuangyu': {
        this.spawnRing(GRID_COLS / 2, op.row + 0.5, 3.6, '#67E8F9', 0.55, 3);
        const bucket = this.rowBuckets[op.row];
        for (let j = 0; j < bucket.length; j++) {
          const e = bucket[j];
          if (e.hp > 0 && e.x >= -0.25 && e.x <= GRID_COLS + 0.25) {
            const wasWet = this.hasAura(e, 'hydro');
            this.applyHitToEnemy(e, op.atk * 1.65, 'magic', 'cryo', op);
            if (e.hp > 0 && (wasWet || Math.random() < 0.65)) {
              const dur = ENEMIES[e.defId].isBoss ? 0.8 : 2.2;
              e.frozenLeft = Math.max(e.frozenLeft, dur);
              this.addText(e.x, e.row + 0.15, '冻结!', '#CFFAFE', 0.95, true);
            }
          }
        }
        break;
      }
      case 'mingxian': {
        const buf = this.scratchEnemies;
        buf.length = 0;
        const bucket = this.rowBuckets[op.row];
        for (let j = 0; j < bucket.length; j++) {
          const e = bucket[j];
          if (e.hp > 0 && e.x >= -0.25 && e.x <= GRID_COLS + 0.25) buf.push(e);
        }
        if (buf.length > 1) buf.sort((a, b) => a.x - b.x);
        const hitCount = Math.min(4, buf.length);
        if (hitCount === 0) {
          this.spawnArc(0.2, op.row + 0.5, GRID_COLS - 0.2, op.row + 0.5, '#C084FC', 3);
        } else {
          let prevX = op.col + 0.55;
          let prevY = op.row + 0.5;
          for (let j = 0; j < hitCount; j++) {
            const t = buf[j];
            this.spawnArc(prevX, prevY, t.x, t.row + 0.5, '#D8B4FE', 3.5);
            this.applyHitToEnemy(t, op.atk * 1.85, 'magic', 'electro', op);
            prevX = t.x;
            prevY = t.row + 0.5;
          }
        }
        buf.length = 0;
        break;
      }
      case 'canglan': {
        for (let j = 0; j < this.operators.length; j++) {
          const ally = this.operators[j];
          if (Math.abs(ally.row - op.row) <= 1 && Math.abs(ally.col - op.col) <= 1) {
            const heal = Math.round(op.atk * 3.0);
            const before = ally.hp;
            ally.hp = Math.min(ally.maxHp, ally.hp + heal);
            op.healingDone += ally.hp - before;
            this.addText(ally.col + 0.5, ally.row + 0.2, `+${heal}`, '#6EE7B7', 0.95, true);
            this.spawnBurst(ally.col + 0.5, ally.row + 0.5, '#38BDF8', 6, 1.4);
          }
        }
        this.forEachEnemyInBox(op.row - 1, op.row + 1, op.col - 1.0, op.col + 2.0, (e) => {
          this.applyAuraOrReaction(e, 'hydro', op.atk * 0.6, op);
        });
        this.spawnRing(op.col + 0.5, op.row + 0.5, 1.65, '#38BDF8', 0.5, 3);
        sound.playHeal();
        break;
      }
      case 'jifeng': {
        this.spawnRing(op.col + 1.0, op.row + 0.5, 1.45, '#34D399', 0.4, 3);
        this.forEachEnemyInBox(op.row, op.row, op.col - 0.3, op.col + 2.6, (e) => {
          this.applyHitToEnemy(e, op.atk * 1.6, 'magic', 'anemo', op);
          const defE = ENEMIES[e.defId];
          const force = 2.8 * (1 - defE.knockbackResist);
          if (force > 0.2) {
            e.knockbackVel = Math.max(e.knockbackVel, force);
            if (e.blockedByUid !== null) {
              e.blockedByUid = null;
            }
          }
        });
        break;
      }
      case 'yingxi': {
        this.castShadowStrike(op, 2.35);
        break;
      }
    }
    return true;
  }

  private castShadowStrike(op: ActiveOperator, multiplier: number) {
    this.spawnRing(op.col + 0.5, op.row + 0.5, 1.4, '#E2E8F0', 0.32, 3.5);
    this.spawnBurst(op.col + 0.5, op.row + 0.5, '#F8FAFC', 14, 2.8);
    this.screenShake = Math.max(this.screenShake, 4);
    const cx = op.col + 0.5;
    const cy = op.row;
    const rSq = 1.35 * 1.35;
    this.forEachEnemyInBox(op.row - 2, op.row + 2, cx - 1.4, cx + 1.4, (e) => {
      const dx = e.x - cx;
      const dy = e.row - cy;
      if (dx * dx + dy * dy <= rSq) {
        this.applyHitToEnemy(e, op.atk * multiplier, 'physical', 'physical', op);
      }
    });
  }

  update(rawDt: number) {
    if (this.phase !== 'PLAYING') return;
    if (this.pendingBuffChoices) return; // pause battle while picking endless buff
    const dt = Math.min(rawDt, 0.05) * this.speed;
    this.elapsed += dt;
    this.simTime += dt;

    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - rawDt * 18);
    if (this.baseHitFlash > 0) this.baseHitFlash = Math.max(0, this.baseHitFlash - rawDt * 2.5);
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer -= rawDt;
      if (this.waveBannerTimer <= 0) this.waveBanner = null;
    }

    // 0. Temporary battlefield drop buffs
    if (this.tempBuffTimers.overdrive && this.tempBuffTimers.overdrive > 0) {
      this.tempBuffTimers.overdrive = Math.max(0, this.tempBuffTimers.overdrive - dt);
    }
    if (this.tempBuffTimers.arcane_surge && this.tempBuffTimers.arcane_surge > 0) {
      this.tempBuffTimers.arcane_surge = Math.max(0, this.tempBuffTimers.arcane_surge - dt);
    }
    if (this.tempBuffTimers.dp_flux && this.tempBuffTimers.dp_flux > 0) {
      this.tempBuffTimers.dp_flux = Math.max(0, this.tempBuffTimers.dp_flux - dt);
    }

    // 1. DP regeneration
    this.dp = Math.min(MAX_DP, this.dp + this.getDpRate() * dt);

    // 2. Redeploy cooldowns
    for (const key of Object.keys(this.redeployCds)) {
      this.redeployCds[key] = Math.max(0, this.redeployCds[key] - dt);
      if (this.redeployCds[key] <= 0) delete this.redeployCds[key];
    }

    // 3. Wave banners & spawning
    if (this.isEndless) {
      const startAt = this.waveStartTimes[0] ?? 0;
      if (!this.endlessWaveSpawnedBanner && this.simTime >= startAt - 0.01) {
        this.endlessWaveSpawnedBanner = true;
        this.waveCurrent = this.endlessWaveIndex;
        this.waveBanner = this.activeWaveDefLabel;
        this.waveBannerTimer = this.activeWaveDefIsBoss ? 4.2 : 2.6;
        if (this.activeWaveDefIsBoss) sound.playBossWarn();
      }
      this.waveCountdown = this.waveCurrent < this.endlessWaveIndex ? Math.max(0, startAt - this.simTime) : 0;
    } else {
      for (let i = 0; i < this.waveStartTimes.length; i++) {
        const wNum = i + 1;
        if (this.waveCurrent < wNum && this.simTime >= this.waveStartTimes[i] - 0.01) {
          this.waveCurrent = wNum;
          const wDef = this.stage.waves[i];
          this.waveBanner = wDef.label ?? `第 ${wNum} / ${this.waveTotal} 波`;
          this.waveBannerTimer = wDef.isBossWave ? 4.2 : 2.6;
          if (wDef.isBossWave) {
            sound.playBossWarn();
          }
        }
      }

      if (this.waveCurrent < this.waveTotal) {
        this.waveCountdown = Math.max(0, this.waveStartTimes[this.waveCurrent] - this.simTime);
      } else {
        this.waveCountdown = 0;
      }
    }

    while (
      this.spawnQueueHead < this.spawnQueue.length &&
      this.spawnQueue[this.spawnQueueHead].timeAt <= this.simTime
    ) {
      const task = this.spawnQueue[this.spawnQueueHead++];
      const customX = task.spawnCol !== undefined ? task.spawnCol + 0.5 : undefined;
      this.spawnEnemy(task.enemyId, task.lane, customX);
      if (task.spawnCol !== undefined) {
        this.spawnRing(task.spawnCol + 0.5, task.lane + 0.5, 0.95, '#E879F9', 0.45, 3);
        this.addText(task.spawnCol + 0.5, task.lane + 0.15, '暗门突袭!', '#F0ABFC', 0.85, true);
      }
    }
    if (this.spawnQueueHead > 0 && this.spawnQueueHead >= this.spawnQueue.length) {
      this.spawnQueue.length = 0;
      this.spawnQueueHead = 0;
    }

    // 3a. Rebuild 6x8 spatial grid buckets once after spawning (zero allocation)
    this.rebuildSpatialGrid();

    // 3b. Interactive battlefield tiles & stage environmental hazards
    this.updateTileFeatures(dt);
    this.updateStageHazard(dt);

    // 4. Update blocking relationships
    this.updateBlocking();

    // 5. Update operators
    this.updateOperators(dt);

    // 6. Update enemies
    this.updateEnemies(dt);

    // 6b. Refresh spatial grid after enemy movement so projectile splash hits stay exact
    this.rebuildSpatialGrid();

    // 7. Update projectiles
    this.updateProjectiles(dt);

    // 8. Update visual effects
    this.updateEffects(dt);

    // 9. Victory / Defeat / Endless Wave Clear checks
    if (this.durability <= 0) {
      this.durability = 0;
      this.finishBattle(false);
    } else if (
      this.spawnQueueHead >= this.spawnQueue.length &&
      this.enemies.length === 0 &&
      this.durability > 0
    ) {
      if (this.isEndless) {
        if (this.endlessWaveActive) {
          this.endlessWaveActive = false;
          const bonus = 500 * Math.max(1, this.endlessWaveIndex);
          this.score += bonus;
          this.pendingBuffChoices = rollEndlessBuffChoices(this.endlessWaveIndex);
          try {
            sound.playVictory();
          } catch {
            // Audio error must never block wave-clear buff selection
          }
        }
      } else {
        this.finishBattle(true);
      }
    }
  }

  private getEndlessScaling() {
    if (!this.isEndless) {
      const infLv = this.stage.infiniteLevel;
      if (infLv && infLv >= 1) {
        const n = infLv - 1;
        const tier = Math.floor(n / 5);
        return {
          hpMult: Math.pow(1.12, n) * (1 + tier * 0.15),
          atkMult: Math.pow(1.08, n) * (1 + tier * 0.08),
          shieldMult: Math.pow(1.1, n) * (1 + tier * 0.1),
          defAdd: Math.round(n * 12 + tier * 28),
          resAdd: Math.min(48, Math.floor(n * 1.6 + tier * 3)),
          speedMult: Math.min(1.65, 1 + n * 0.018),
          atkIntervalMult: Math.max(0.66, 1 - n * 0.012),
          tier,
        };
      }
      return {
        hpMult: 1,
        atkMult: 1,
        shieldMult: 1,
        defAdd: 0,
        resAdd: 0,
        speedMult: 1,
        atkIntervalMult: 1,
        tier: 0,
      };
    }
    const w = Math.max(1, this.endlessWaveIndex);
    const n = w - 1;
    const tier = Math.floor(n / 5);
    return {
      hpMult: Math.pow(1.22, n) * (1 + tier * 0.22),
      atkMult: Math.pow(1.135, n) * (1 + tier * 0.1),
      shieldMult: Math.pow(1.18, n) * (1 + tier * 0.15),
      defAdd: Math.round(n * 24 + tier * 60),
      resAdd: Math.min(68, Math.floor(n * 2.5 + tier * 4)),
      speedMult: Math.min(2.1, 1 + n * 0.03 + tier * 0.04),
      atkIntervalMult: Math.max(0.52, 1 - n * 0.02),
      tier,
    };
  }

  private spawnEnemy(enemyId: EnemyArchetype, lane: number, customX?: number, isSummon = false) {
    const def = ENEMIES[enemyId];
    const scale = this.getEndlessScaling();
    const maxHp = Math.round(def.hp * scale.hpMult);
    const maxShield = Math.round(def.shield * scale.shieldMult);
    const enemy = this.enemyPool.pop() ?? this.createBlankEnemy();
    enemy.uid = this.nextUid();
    enemy.defId = enemyId;
    enemy.row = this.clampRow(lane);
    enemy.x = customX ?? GRID_COLS + 0.45;
    enemy.yOffset = def.isBoss ? 0 : (Math.random() - 0.5) * 0.2;
    enemy.driftDir = def.isFlying || def.id === 'runner' || def.id === 'wraith' ? (Math.random() < 0.5 ? 1 : -1) : 0;
    enemy.hp = maxHp;
    enemy.maxHp = maxHp;
    enemy.shield = maxShield;
    enemy.maxShield = maxShield;
    enemy.shieldElement = def.shieldElement;
    enemy.baseDef = def.def + scale.defAdd;
    enemy.baseRes = Math.min(88, def.res + scale.resAdd);
    enemy.speed = def.speed * scale.speedMult;
    enemy.atk = Math.round(def.atk * scale.atkMult);
    enemy.atkInterval = Math.max(0.45, def.atkInterval * scale.atkIntervalMult);
    enemy.atkCooldown = 0.4;
    enemy.specialCooldown =
      def.id === 'healer'
        ? 2.5
        : def.id === 'breaker'
        ? 5.0
        : def.id === 'hydro_siren'
        ? 3.8
        : def.id === 'anemo_harpy'
        ? 4.2
        : def.id === 'geo_sentinel'
        ? 4.8
        : def.id === 'ember_knight'
        ? 3.0
        : def.id === 'pyro_imp'
        ? 2.4
        : 4.0;
    enemy.auras.length = 0;
    enemy.frozenLeft = 0;
    enemy.paralyzeLeft = 0;
    enemy.staggerLeft = 0;
    enemy.superconductLeft = 0;
    enemy.slowAfterFreezeLeft = 0;
    enemy.knockbackVel = 0;
    enemy.hitFlash = 0;
    enemy.attackAnim = 0;
    enemy.blockedByUid = null;
    enemy.bossPhase = 1;
    enemy.bossSummoned = false;
    enemy.isSummon = isSummon;
    enemy.walkPhase = Math.random() * Math.PI * 2;
    enemy.phaseLeft = 0;
    enemy.phaseCooldown = def.id === 'wraith' ? 2.4 : 0;
    enemy.hasteLeft = 0;
    enemy.affixes.length = 0;
    enemy.affixTickTimer = 6.0;
    enemy.frenzyTriggered = false;

    // Endless Rift random elite affix system (non-summon units only)
    if (this.isEndless && !isSummon) {
      const waveNum = Math.max(1, this.endlessWaveIndex);
      const isEliteArchetype = Boolean(def.isElite || def.category.includes('精英'));
      const forceOne = waveNum >= 2 && !this.guaranteedEliteSpawned;
      rollEliteAffixes(enemy.affixes, waveNum, isEliteArchetype, Boolean(def.isBoss), forceOne);
      if (enemy.affixes.length > 0) {
        this.guaranteedEliteSpawned = true;
        for (let a = 0; a < enemy.affixes.length; a++) {
          const af = enemy.affixes[a];
          if (af === 'shield_overload') {
            if (enemy.maxShield > 0) {
              enemy.maxShield = Math.round(enemy.maxShield * 2.0);
              enemy.shield = enemy.maxShield;
            } else {
              enemy.maxShield = Math.round(enemy.maxHp * 0.7);
              enemy.shield = enemy.maxShield;
              if (!enemy.shieldElement) enemy.shieldElement = 'geo';
            }
          } else if (af === 'elemental_resist') {
            enemy.baseRes = Math.min(92, enemy.baseRes + 45);
          } else if (af === 'vampiric_armor') {
            enemy.baseDef += 180;
            enemy.maxHp = Math.round(enemy.maxHp * 1.35);
            enemy.hp = enemy.maxHp;
          } else if (af === 'swift_vanguard') {
            enemy.affixTickTimer = 4.5;
          }
        }
      }
    }

    if (def.id === 'splitter' || def.id === 'hydro_siren') {
      this.attachAura(enemy, 'hydro', 80, 1.5);
    } else if (def.id === 'pyro_imp' || def.id === 'ember_knight' || def.id === 'boss_starforge' || def.id === 'pyro_grenadier') {
      this.attachAura(enemy, 'pyro', 85, 1.5);
    } else if (def.id === 'cryo_mortar') {
      this.attachAura(enemy, 'cryo', 80, 1.5);
    } else if (def.id === 'electro_sniper') {
      this.attachAura(enemy, 'electro', 80, 1.5);
    } else if (def.id === 'anemo_harpy') {
      this.attachAura(enemy, 'anemo', 75, 1.0);
    } else if (def.id === 'geo_sentinel') {
      this.attachAura(enemy, 'geo', 80, 2.0);
    }
    this.enemies.push(enemy);
    this.enemyByUid.set(enemy.uid, enemy);
    if (def.isBoss) {
      this.spawnRing(
        enemy.x - 0.2,
        enemy.row + 0.5,
        1.8,
        def.id === 'boss_starforge'
          ? '#FBBF24'
          : def.id === 'boss_tempest'
          ? '#A855F7'
          : '#EF4444',
        0.7,
        4
      );
      this.screenShake = Math.max(this.screenShake, 8);
    } else if (enemy.affixes.length > 0) {
      this.spawnRing(enemy.x - 0.15, enemy.row + 0.5, 1.05, '#FBBF24', 0.5, 2.8);
      this.addText(
        enemy.x - 0.15,
        enemy.row + 0.15,
        enemy.affixes.length >= 2 ? '双词缀精英' : '词缀精英',
        '#FDE047',
        0.82,
        true
      );
    }
  }

  private rebuildSpatialGrid() {
    const grid = this.gridBuckets;
    for (let i = 0; i < grid.length; i++) grid[i].length = 0;
    const rows = this.rowBuckets;
    for (let r = 0; r < rows.length; r++) rows[r].length = 0;

    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.hp <= 0) continue;
      let r = e.row;
      if (r < 0) r = 0;
      else if (r >= this.gridRows) r = this.gridRows - 1;
      let c = Math.floor(e.x);
      if (c < 0) c = 0;
      else if (c >= GRID_COLS) c = GRID_COLS - 1;
      grid[r * GRID_COLS + c].push(e);
      rows[r].push(e);
    }
  }

  private forEachEnemyInBox(
    minRow: number,
    maxRow: number,
    minX: number,
    maxX: number,
    fn: (e: ActiveEnemy) => void
  ) {
    const r0 = minRow < 0 ? 0 : minRow >= this.gridRows ? this.gridRows - 1 : Math.floor(minRow);
    const r1 = maxRow < 0 ? 0 : maxRow >= this.gridRows ? this.gridRows - 1 : Math.floor(maxRow);
    const c0 = minX < 0 ? 0 : minX >= GRID_COLS ? GRID_COLS - 1 : Math.floor(minX);
    const c1 = maxX < 0 ? 0 : maxX >= GRID_COLS ? GRID_COLS - 1 : Math.floor(maxX);
    const grid = this.gridBuckets;
    for (let r = r0; r <= r1; r++) {
      const base = r * GRID_COLS;
      for (let c = c0; c <= c1; c++) {
        const bucket = grid[base + c];
        for (let k = 0; k < bucket.length; k++) {
          const e = bucket[k];
          if (e.hp > 0 && e.x >= minX && e.x <= maxX) {
            fn(e);
          }
        }
      }
    }
  }

  private updateTileFeatures(dt: number) {
    const features = this.stage.tileFeatures;
    if (!features || features.length === 0) return;

    for (const tf of features) {
      if (tf.row >= this.gridRows) continue;
      const key = `${tf.row},${tf.col}`;
      let cd = (this.tileCooldowns.get(key) ?? 0) - dt;
      const cx = tf.col + 0.5;
      const cy = tf.row + 0.5;

      if (tf.type === 'heal_spring') {
        const op = this.operators.find((o) => o.row === tf.row && o.col === tf.col);
        if (op && op.hp < op.maxHp) {
          op.hp = Math.min(op.maxHp, op.hp + 45 * dt);
        }
        if (cd <= 0) {
          const rSq = 0.85 * 0.85;
          let didTrigger = false;
          this.forEachEnemyInBox(tf.row - 1, tf.row + 1, cx - 0.9, cx + 0.9, (e) => {
            const dx = e.x - cx;
            const dy = e.row - tf.row;
            if (dx * dx + dy * dy <= rSq) {
              if (!didTrigger) {
                didTrigger = true;
                this.spawnRing(cx, cy, 0.85, '#34D399', 0.4, 2);
              }
              this.applyAuraOrReaction(e, 'hydro', 95);
            }
          });
          cd = didTrigger ? 3.8 : 0.25;
        }
      } else if (tf.type === 'pyro_vent') {
        if (cd <= 0) {
          const rSq = 0.9 * 0.9;
          let didTrigger = false;
          this.forEachEnemyInBox(tf.row - 1, tf.row + 1, cx - 0.95, cx + 0.95, (e) => {
            const dx = e.x - cx;
            const dy = e.row - tf.row;
            if (dx * dx + dy * dy <= rSq) {
              if (!didTrigger) {
                didTrigger = true;
                this.spawnRing(cx, cy, 0.95, '#F97316', 0.4, 2.5);
                this.spawnBurst(cx, cy, '#FB923C', 8, 2.2);
              }
              this.dealRawEnemyDamage(e, 110, 'magic', '#FDBA74', false);
              if (e.hp > 0) this.applyAuraOrReaction(e, 'pyro', 110);
            }
          });
          cd = didTrigger ? 4.2 : 0.25;
        }
      } else if (tf.type === 'cryo_glyph') {
        if (cd <= 0) {
          const rSq = 0.9 * 0.9;
          let didTrigger = false;
          this.forEachEnemyInBox(tf.row - 1, tf.row + 1, cx - 0.95, cx + 0.95, (e) => {
            const dx = e.x - cx;
            const dy = e.row - tf.row;
            if (dx * dx + dy * dy <= rSq) {
              if (!didTrigger) {
                didTrigger = true;
                this.spawnRing(cx, cy, 0.9, '#67E8F9', 0.4, 2.5);
              }
              e.slowAfterFreezeLeft = Math.max(e.slowAfterFreezeLeft, 2.0);
              this.applyAuraOrReaction(e, 'cryo', 95);
            }
          });
          cd = didTrigger ? 3.6 : 0.25;
        }
      } else if (tf.type === 'electro_conduit') {
        if (cd <= 0) {
          const rSq = 1.2 * 1.2;
          let target: ActiveEnemy | null = null;
          this.forEachEnemyInBox(tf.row - 2, tf.row + 2, cx - 1.25, cx + 1.25, (e) => {
            if (target) return;
            const dx = e.x - cx;
            const dy = e.row - tf.row;
            if (dx * dx + dy * dy <= rSq) {
              target = e;
            }
          });
          if (target) {
            cd = 3.8;
            const t = target as ActiveEnemy;
            this.spawnArc(cx, cy, t.x, t.row + 0.5, '#C084FC', 2.5);
            this.dealRawEnemyDamage(t, 90, 'magic', '#E9D5FF', false);
            if (t.hp > 0) this.applyAuraOrReaction(t, 'electro', 105);
          } else {
            cd = 0.25;
          }
        }
      } else if (tf.type === 'hazard_mine') {
        if (cd <= 0) {
          const trigSq = 0.62 * 0.62;
          let triggered = false;
          this.forEachEnemyInBox(tf.row - 1, tf.row + 1, cx - 0.68, cx + 0.68, (e) => {
            if (triggered || ENEMIES[e.defId].isFlying) return;
            const dx = e.x - cx;
            const dy = e.row - tf.row;
            if (dx * dx + dy * dy <= trigSq) triggered = true;
          });
          if (triggered) {
            cd = 10.0;
            this.screenShake = Math.max(this.screenShake, 7);
            this.spawnReactionExplosion('overload', cx, cy);
            this.addText(cx, cy - 0.25, '雷区引爆!', '#FCA5A5', 0.95, true);
            sound.playReaction('overload');
            const hitSq = 1.3 * 1.3;
            this.forEachEnemyInBox(tf.row - 2, tf.row + 2, cx - 1.35, cx + 1.35, (e) => {
              if (!ENEMIES[e.defId].isFlying) {
                const dx = e.x - cx;
                const dy = e.row - tf.row;
                if (dx * dx + dy * dy <= hitSq) {
                  e.staggerLeft = Math.max(e.staggerLeft, 0.7);
                  if (e.phaseLeft && e.phaseLeft > 0) e.phaseLeft = 0;
                  this.dealRawEnemyDamage(e, 260, 'magic', '#FCA5A5', true);
                }
              }
            });
          } else {
            cd = 0;
          }
        }
      }

      this.tileCooldowns.set(key, Math.max(0, cd));
    }
  }

  private updateStageHazard(dt: number) {
    const hazard = this.stage.hazard;
    if (!hazard || this.enemies.length === 0) return;

    this.hazardTimer -= dt;
    if (this.hazardTimer > 0) return;
    this.hazardTimer = hazard.interval;

    if (hazard.type === 'ash_storm') {
      const lane = Math.floor(Math.random() * this.gridRows);
      this.waveBanner = `环境机制 · ${hazard.label}扫过 L${lane + 1} 通道`;
      this.waveBannerTimer = 2.6;
      this.spawnRing(4.0, lane + 0.5, 4.0, '#F97316', 0.65, 3);
      const buf = this.scratchEnemies;
      buf.length = 0;
      for (let j = 0; j < this.enemies.length; j++) {
        if (this.enemies[j].row === lane) buf.push(this.enemies[j]);
      }
      for (let j = 0; j < buf.length; j++) {
        const e = buf[j];
        this.dealRawEnemyDamage(e, 140, 'magic', '#FDBA74', false);
        if (e.hp > 0) this.applyAuraOrReaction(e, 'pyro', 120);
      }
      buf.length = 0;
    } else if (hazard.type === 'frost_snap') {
      this.waveBanner = `环境机制 · ${hazard.label}降临全场`;
      this.waveBannerTimer = 2.6;
      this.spawnRing(4.0, this.gridRows / 2, 5.2, '#67E8F9', 0.7, 3);
      const buf = this.scratchEnemies;
      buf.length = 0;
      for (let j = 0; j < this.enemies.length; j++) buf.push(this.enemies[j]);
      for (let j = 0; j < buf.length; j++) {
        const e = buf[j];
        e.slowAfterFreezeLeft = Math.max(e.slowAfterFreezeLeft, 2.5);
        this.applyAuraOrReaction(e, 'cryo', 100);
      }
      buf.length = 0;
    } else if (hazard.type === 'ion_surge') {
      this.dp = Math.min(MAX_DP, this.dp + 8);
      this.waveBanner = `环境机制 · ${hazard.label}（费用 +8 & 雷击）`;
      this.waveBannerTimer = 2.6;
      const buf = this.scratchEnemies;
      buf.length = 0;
      for (let j = 0; j < this.enemies.length; j++) buf.push(this.enemies[j]);
      buf.sort((a, b) => a.x - b.x);
      const lim = Math.min(4, buf.length);
      for (let j = 0; j < lim; j++) {
        const e = buf[j];
        this.spawnArc(e.x, 0.1, e.x, e.row + 0.5, '#C084FC', 3);
        this.dealRawEnemyDamage(e, 130, 'magic', '#E9D5FF', false);
        if (e.hp > 0) this.applyAuraOrReaction(e, 'electro', 120);
      }
      buf.length = 0;
    } else if (hazard.type === 'meteor_rain') {
      this.waveBanner = `环境机制 · 星陨火雨轰击战场`;
      this.waveBannerTimer = 2.6;
      this.screenShake = Math.max(this.screenShake, 7);
      const n = this.enemies.length;
      if (n > 0) {
        const buf = this.scratchEnemies;
        buf.length = 0;
        const pick = Math.min(3, n);
        for (let m = 0; m < pick; m++) {
          const cand = this.enemies[Math.floor(Math.random() * n)];
          if (!buf.includes(cand)) buf.push(cand);
        }
        for (let j = 0; j < buf.length; j++) {
          const e = buf[j];
          this.spawnReactionExplosion('overload', e.x, e.row + 0.5);
          this.dealRawEnemyDamage(e, 180, 'magic', '#FDBA74', true);
          if (e.hp > 0) this.applyAuraOrReaction(e, 'pyro', 130);
        }
        buf.length = 0;
      } else {
        for (let m = 0; m < 3; m++) {
          const rx = 1.5 + Math.random() * (GRID_COLS - 3);
          const ry = Math.floor(Math.random() * this.gridRows) + 0.5;
          this.spawnReactionExplosion('overload', rx, ry);
        }
      }
    }
  }

  private blockMapBuf = new Map<number, number[]>();

  private updateBlocking() {
    // Reuse map and inner arrays in-place (zero per-frame GC allocation)
    const blockedCount = this.blockMapBuf;
    for (const op of this.operators) {
      let arr = blockedCount.get(op.uid);
      if (!arr) {
        arr = [];
        blockedCount.set(op.uid, arr);
      } else {
        arr.length = 0;
      }
    }

    // Validate existing blocks (O(1) opByUid lookup)
    const eLen = this.enemies.length;
    for (let i = 0; i < eLen; i++) {
      const e = this.enemies[i];
      if (e.blockedByUid !== null) {
        const blocker = this.opByUid.get(e.blockedByUid);
        const def = ENEMIES[e.defId];
        if (
          !blocker ||
          blocker.hp <= 0 ||
          def.isBoss ||
          def.isFlying ||
          blocker.row !== e.row ||
          Math.abs(e.x - (blocker.col + 0.55)) > 0.72
        ) {
          e.blockedByUid = null;
        } else {
          const list = blockedCount.get(blocker.uid)!;
          const cap = this.getEffectiveBlock(blocker);
          if (list.length < cap) {
            list.push(e.uid);
          } else {
            e.blockedByUid = null;
          }
        }
      }
    }

    // Assign unblocked enemies to operators with spare block capacity (skip sort if already ordered)
    if (eLen > 1) {
      let unsorted = false;
      for (let i = 1; i < eLen; i++) {
        if (this.enemies[i].x < this.enemies[i - 1].x) {
          unsorted = true;
          break;
        }
      }
      if (unsorted) this.enemies.sort((a, b) => a.x - b.x);
    }
    const opLen = this.operators.length;
    for (let i = 0; i < eLen; i++) {
      const e = this.enemies[i];
      if (e.blockedByUid !== null || e.knockbackVel > 0.4) continue;
      if (e.phaseLeft && e.phaseLeft > 0) continue; // wraith phasing bypasses block
      const eDef = ENEMIES[e.defId];
      if (eDef.isFlying) continue; // flying monsters cannot be blocked
      const maxDist = eDef.isBoss ? 0.8 : 0.48;
      for (let k = 0; k < opLen; k++) {
        const op = this.operators[k];
        if (op.row !== e.row) continue;
        const list = blockedCount.get(op.uid)!;
        if (list.length >= this.getEffectiveBlock(op)) continue;
        const dist = e.x - (op.col + 0.55);
        if (dist >= -0.35 && dist <= maxDist) {
          e.blockedByUid = op.uid;
          list.push(e.uid);
          break;
        }
      }
    }

    for (let k = 0; k < opLen; k++) {
      const op = this.operators[k];
      const list = blockedCount.get(op.uid);
      op.blockedIds = list ? list : [];
    }
  }

  getChapterEnvRule(): 'cold' | 'heat' | null {
    if (this.stage.chapter === 2) return 'cold';
    if (this.stage.chapter === 3) return 'heat';
    return null;
  }

  getOperatorEnvStatus(op: ActiveOperator): 'cold_dot' | 'heat_dot' | 'cold_sheltered' | 'heat_sheltered' | null {
    const rule = this.getChapterEnvRule();
    if (!rule) return null;
    if (rule === 'cold') {
      if (op.defId === 'chiyan') return 'cold_sheltered';
      const sheltered = this.operators.some(
        (other) => other.defId === 'chiyan' && Math.abs(other.row - op.row) <= 1 && Math.abs(other.col - op.col) <= 1
      );
      return sheltered ? 'cold_sheltered' : 'cold_dot';
    }
    if (op.defId === 'shuangyu') return 'heat_sheltered';
    const sheltered = this.operators.some(
      (other) => other.defId === 'shuangyu' && Math.abs(other.row - op.row) <= 1 && Math.abs(other.col - op.col) <= 1
    );
    return sheltered ? 'heat_sheltered' : 'heat_dot';
  }

  private getEffectiveBlock(op: ActiveOperator): number {
    if (op.defId === 'panshi' && op.skillActiveLeft > 0) return op.block + 1;
    return op.block;
  }

  private updateOperators(dt: number) {
    for (let i = this.operators.length - 1; i >= 0; i--) {
      const op = this.operators[i];
      const def = OPERATOR_BY_ID[op.defId];

      // Chapter 2 Cold / Chapter 3 Heat environmental 1 HP/s DoT when unsheltered
      const envStatus = this.getOperatorEnvStatus(op);
      if (envStatus === 'cold_dot' || envStatus === 'heat_dot') {
        op.envDotTimer = (op.envDotTimer ?? 0) + dt;
        while (op.envDotTimer >= 1.0 && op.hp > 0) {
          op.envDotTimer -= 1.0;
          op.hp = Math.max(0, op.hp - 1);
        }
        if (op.hp <= 0) {
          this.redeployCds[op.defId] = def.redeployCd;
          for (const e of this.enemies) {
            if (e.blockedByUid === op.uid) e.blockedByUid = null;
          }
          this.spawnBurst(op.col + 0.5, op.row + 0.5, envStatus === 'cold_dot' ? '#67E8F9' : '#FB923C', 10, 2.2);
          this.addText(op.col + 0.5, op.row + 0.2, `${def.name} 失温撤离`, '#FCA5A5', 0.9, true);
          this.removeOperatorAt(i);
          this.recomputeSynergies(false);
          if (this.selectedOpUid === op.uid) this.selectedOpUid = null;
          continue;
        }
      } else {
        op.envDotTimer = 0;
      }

      const tileType = this.getTileFeature(op.row, op.col)?.type;
      const cdRate = tileType === 'cryo_glyph' ? 1.2 : 1.0;

      if (op.hitFlash > 0) op.hitFlash = Math.max(0, op.hitFlash - dt * 5);
      if (op.attackAnim > 0) op.attackAnim = Math.max(0, op.attackAnim - dt * 4.5);
      if (op.chillLeft && op.chillLeft > 0) op.chillLeft = Math.max(0, op.chillLeft - dt);
      if (op.skillCdLeft > 0 && op.skillActiveLeft <= 0) {
        op.skillCdLeft = Math.max(0, op.skillCdLeft - dt * cdRate);
      }
      if (op.shieldTimer > 0) {
        op.shieldTimer -= dt;
        if (op.shieldTimer <= 0) {
          op.shield = 0;
        }
      }

      if (op.skillActiveLeft > 0) {
        op.skillActiveLeft = Math.max(0, op.skillActiveLeft - dt);
        // Active continuous skills
        if (op.defId === 'chiyan') {
          op.skillPulseTimer -= dt;
          if (op.skillPulseTimer <= 0) {
            op.skillPulseTimer = 0.65;
            this.spawnRing(GRID_COLS / 2, op.row + 0.5, 3.6, '#F97316', 0.35, 2.5);
            const bucket = this.rowBuckets[op.row];
            for (let j = 0; j < bucket.length; j++) {
              const e = bucket[j];
              if (e.hp > 0 && e.x >= -0.25 && e.x <= GRID_COLS + 0.25) {
                this.applyHitToEnemy(e, op.atk * 0.95, 'magic', 'pyro', op);
              }
            }
          }
        }
      }

      const electroSpd = tileType === 'electro_conduit' ? 1.15 : 1.0;
      const chillSpd = op.chillLeft && op.chillLeft > 0 ? 0.75 : 1.0;
      const overdriveSpd = (this.tempBuffTimers.overdrive ?? 0) > 0 ? 1.35 : 1.0;
      const spdMult =
        (op.defId === 'fengren' && op.skillActiveLeft > 0 ? 1.25 : 1.0) *
        electroSpd *
        chillSpd *
        overdriveSpd;
      op.atkCooldown -= dt * spdMult;
      const surgeAtkMult = (this.tempBuffTimers.arcane_surge ?? 0) > 0 ? 1.3 : 1.0;
      const effAtk = Math.round(
        op.atk * (tileType === 'electro_conduit' ? 1.22 : 1.0) * surgeAtkMult
      );

      if (op.atkCooldown <= 0) {
        if (def.isHealer) {
          // Heal lowest HP ratio ally inside 3x3 neighborhood (single pass, zero allocation)
          let target: ActiveOperator | null = null;
          let lowestRatio = 2;
          for (let a = 0; a < this.operators.length; a++) {
            const cand = this.operators[a];
            if (
              cand.hp < cand.maxHp &&
              Math.abs(cand.row - op.row) <= 1 &&
              Math.abs(cand.col - op.col) <= 1
            ) {
              const ratio = cand.hp / cand.maxHp;
              if (ratio < lowestRatio) {
                lowestRatio = ratio;
                target = cand;
              }
            }
          }
          if (target) {
            op.atkCooldown = 1 / op.atkSpeed;
            op.attackAnim = 1;
            const healAmt = Math.round(op.atk * (target.hp / target.maxHp < 0.5 ? 1.35 : 1.05));
            const before = target.hp;
            target.hp = Math.min(target.maxHp, target.hp + healAmt);
            op.healingDone += target.hp - before;
            this.spawnProjectile(
              'heal_orb',
              op.col + 0.5,
              op.row + 0.5,
              target.col + 0.5,
              target.row + 0.5,
              target.uid,
              'operator',
              7.5,
              '#38BDF8',
              5,
              0,
              'magic',
              'hydro',
              0.6,
              undefined,
              op.uid
            );
            sound.playHeal();
            this.addText(target.col + 0.5, target.row + 0.25, `+${healAmt}`, '#6EE7B7', 0.8);
          } else {
            // If everyone is full HP, splash light Hydro aura to closest enemy in 3x3 spatial cells
            let nearby: ActiveEnemy | undefined;
            this.forEachEnemyInBox(op.row - 1, op.row + 1, op.col - 0.6, op.col + 1.8, (e) => {
              if (!nearby || e.x < nearby.x) nearby = e;
            });
            if (nearby) {
              op.atkCooldown = 1 / op.atkSpeed;
              op.attackAnim = 1;
              this.spawnProjectile(
                'hydro_wave',
                op.col + 0.5,
                op.row + 0.5,
                nearby.x,
                nearby.row + 0.5,
                nearby.uid,
                'enemy',
                7.2,
                '#38BDF8',
                5.5,
                op.atk * 0.65,
                'magic',
                'hydro',
                0.7,
                undefined,
                op.uid
              );
            }
          }
        } else if (def.rangeType === 'around1') {
          // Melee AoE strike hitting ALL enemies within 3x3 via spatial grid
          let primary: ActiveEnemy | null = null;
          const strikeColor = ELEMENT_META[def.element].color;
          let bursts = 0;
          this.forEachEnemyInBox(op.row - 1, op.row + 1, op.col - 1.08, op.col + 2.08, (e) => {
            if (!primary) {
              primary = e;
              this.spawnRing(op.col + 0.5, op.row + 0.5, 1.42, strikeColor, 0.28, 2.4, {
                additive: true,
              });
            } else if (e.x < primary.x) {
              primary = e;
            }
            this.applyHitToEnemy(e, effAtk, def.damageType, def.element, op);
            if (bursts < 4) {
              this.spawnBurst(e.x, e.row + 0.5, strikeColor, 3, 1.5);
              bursts++;
            }
          });
          if (primary) {
            const p = primary as ActiveEnemy;
            op.hasTarget = true;
            op.targetX = p.x;
            op.targetY = p.row + 0.5;
            op.atkCooldown = 1 / op.atkSpeed;
            op.attackAnim = 1;
          } else {
            op.hasTarget = false;
          }
        } else {
          // Ranged operator: compute horizontal range bounds directly without array allocation
          let minCol = op.col - 0.2;
          let maxCol = op.col + 0.95;
          if (def.rangeType === 'row') {
            minCol = -0.2;
            maxCol = GRID_COLS - 0.05;
          } else if (def.rangeType === 'front4') {
            maxCol = Math.min(GRID_COLS - 1, op.col + 4) + 0.95;
          } else if (def.rangeType === 'front3') {
            maxCol = Math.min(GRID_COLS - 1, op.col + 3) + 0.95;
          } else if (def.rangeType === 'front1') {
            maxCol = Math.min(GRID_COLS - 1, op.col + 1) + 0.95;
          }

          let target: ActiveEnemy | undefined;
          const blockedIds = op.blockedIds;
          for (let b = 0; b < blockedIds.length; b++) {
            const e = this.enemyByUid.get(blockedIds[b]);
            if (e && e.hp > 0 && e.row === op.row) {
              if (!target || e.x < target.x) target = e;
            }
          }

          if (!target) {
            const lane = this.rowBuckets[op.row];
            for (let j = 0; j < lane.length; j++) {
              const e = lane[j];
              if (e.hp <= 0 || e.x < minCol || e.x > maxCol) continue;
              if (!target || e.x < target.x) target = e;
            }
          }

          if (target) {
            op.hasTarget = true;
            op.targetX = target.x;
            op.targetY = target.row + 0.5;
            op.atkCooldown = 1 / op.atkSpeed;
            op.attackAnim = 1;

            // Ranged projectile
            const projKind =
              def.element === 'pyro'
                ? 'pyro_orb'
                : def.element === 'cryo'
                ? 'cryo_shard'
                : 'electro_bolt';
            this.spawnProjectile(
              projKind,
              op.col + 0.65,
              op.row + 0.45,
              target.x,
              target.row + 0.5,
              target.uid,
              'enemy',
              def.element === 'electro' ? 13 : 8.5,
              ELEMENT_META[def.element].color,
              def.element === 'pyro' ? 7 : 5.5,
              effAtk,
              def.damageType,
              def.element,
              1.0,
              def.id === 'chiyan' ? 0.45 : undefined,
              op.uid
            );
          } else {
            op.hasTarget = false;
          }
        }
      }
    }
  }

  private updateEnemies(dt: number) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const def = ENEMIES[e.defId];

      if (e.hp <= 0) {
        this.handleEnemyDeath(e);
        this.releaseEnemyAt(i);
        continue;
      }

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      if (e.attackAnim > 0) e.attackAnim = Math.max(0, e.attackAnim - dt * 4);
      if (e.frozenLeft > 0) e.frozenLeft = Math.max(0, e.frozenLeft - dt);
      if (e.paralyzeLeft > 0) e.paralyzeLeft = Math.max(0, e.paralyzeLeft - dt);
      if (e.staggerLeft > 0) e.staggerLeft = Math.max(0, e.staggerLeft - dt);
      if (e.superconductLeft > 0) e.superconductLeft = Math.max(0, e.superconductLeft - dt);
      if (e.slowAfterFreezeLeft > 0) e.slowAfterFreezeLeft = Math.max(0, e.slowAfterFreezeLeft - dt);
      if (e.hasteLeft && e.hasteLeft > 0) e.hasteLeft = Math.max(0, e.hasteLeft - dt);

      // Elite affix periodic ticks & half-HP frenzy trigger
      if (e.affixes.length > 0) {
        const hasShieldOverload = e.affixes.includes('shield_overload');
        const hasSwiftVanguard = e.affixes.includes('swift_vanguard');
        if (hasShieldOverload || hasSwiftVanguard) {
          e.affixTickTimer -= dt;
          if (e.affixTickTimer <= 0) {
            if (hasShieldOverload && e.maxShield > 0 && e.shield < e.maxShield) {
              const regen = Math.max(20, Math.round(e.maxShield * 0.25));
              e.shield = Math.min(e.maxShield, e.shield + regen);
              this.spawnRing(e.x, e.row + 0.5, 0.72, '#FBBF24', 0.35, 2.2);
              this.addText(e.x, e.row + 0.12, `过载护盾+${regen}`, '#FDE047', 0.72, true);
            }
            if (hasSwiftVanguard) {
              e.hasteLeft = Math.max(e.hasteLeft ?? 0, 2.0);
              this.spawnRing(e.x, e.row + 0.5, 0.65, '#34D399', 0.32, 2.0);
            }
            e.affixTickTimer = hasShieldOverload ? 6.0 : 5.2;
          }
        }
        if (!e.frenzyTriggered && e.affixes.includes('split_frenzy') && e.hp <= e.maxHp * 0.5) {
          e.frenzyTriggered = true;
          this.spawnRing(e.x, e.row + 0.5, 0.9, '#FB7185', 0.42, 3.0);
          this.addText(e.x, e.row + 0.08, '狂暴!', '#FDA4AF', 0.88, true);
        }
      }

      // Update elemental auras + pyro DoT
      for (let a = e.auras.length - 1; a >= 0; a--) {
        const aura = e.auras[a];
        aura.remaining -= dt;
        if (aura.element === 'pyro') {
          aura.tickTimer = (aura.tickTimer ?? 1.0) - dt;
          if (aura.tickTimer <= 0) {
            aura.tickTimer = 1.0;
            const burnDmg = Math.max(12, Math.round((aura.sourceAtk ?? 120) * 0.22));
            this.dealRawEnemyDamage(e, burnDmg, 'magic', '#FB923C', false);
            if (e.hp <= 0) break;
          }
        }
        if (aura.remaining <= 0) {
          e.auras.splice(a, 1);
        }
      }
      if (e.hp <= 0) {
        this.handleEnemyDeath(e);
        this.releaseEnemyAt(i);
        continue;
      }

      // BOSS Phase 2 transition at <= 50% HP
      if (def.isBoss && !e.bossSummoned && e.hp <= e.maxHp * 0.5) {
        e.bossSummoned = true;
        e.bossPhase = 2;
        this.screenShake = Math.max(this.screenShake, 10);
        sound.playBossWarn();

        const shieldScale = this.getEndlessScaling().shieldMult;
        if (def.id === 'boss_starforge') {
          const p2Shield = Math.round(3400 * shieldScale);
          e.shield = p2Shield;
          e.maxShield = p2Shield;
          e.shieldElement = 'geo';
          this.waveBanner = '焚星主宰狂暴 · 星陨天罚与曜岩护盾展开!';
          this.waveBannerTimer = 4.4;
          this.spawnRing(e.x, e.row + 0.5, 2.7, '#FBBF24', 0.8, 5);
          this.spawnReactionExplosion('crystallize', e.x, e.row + 0.5, '#F97316');
          for (let lane = 0; lane < this.gridRows; lane++) {
            const mx = Math.max(1.5, e.x - 1.6 - lane * 0.4);
            this.spawnReactionExplosion('overload', mx, lane + 0.5);
            const opBuf = this.scratchOps;
            opBuf.length = 0;
            for (let k = 0; k < this.operators.length; k++) {
              const op = this.operators[k];
              const dx = op.col + 0.5 - mx;
              const dy = op.row - lane;
              if (dx * dx + dy * dy <= 1.44) opBuf.push(op);
            }
            for (let k = 0; k < opBuf.length; k++) {
              this.applyHitToOperator(opBuf[k], Math.round(e.atk * 0.72), 'magic');
            }
            opBuf.length = 0;
          }
          this.spawnEnemy('ember_knight', e.row, Math.min(GRID_COLS + 0.2, e.x + 1.0), true);
          this.spawnEnemy('pyro_imp', Math.max(0, e.row - 1), Math.min(GRID_COLS + 0.2, e.x + 0.8), true);
          this.spawnEnemy('geo_sentinel', Math.min(this.gridRows - 1, e.row + 1), Math.min(GRID_COLS + 0.2, e.x + 0.9), true);
        } else if (def.id === 'boss_tempest') {
          const p2Shield = Math.round(2800 * shieldScale);
          e.shield = p2Shield;
          e.maxShield = p2Shield;
          e.shieldElement = 'electro';
          this.waveBanner = '雷暴主宰狂潮 · 雷盾展开并召唤暗影增援!';
          this.waveBannerTimer = 4.2;
          this.spawnRing(e.x, e.row + 0.5, 2.5, '#C084FC', 0.75, 5);
          this.spawnBurst(e.x, e.row + 0.5, '#E9D5FF', 26, 4.0);
          for (let lane = 0; lane < this.gridRows; lane++) {
            this.spawnArc(e.x, e.row + 0.5, 0.5, lane + 0.5, '#C084FC', 3.2);
          }
          this.spawnEnemy('storm_weaver', e.row, Math.min(GRID_COLS + 0.2, e.x + 1.1), true);
          this.spawnEnemy('wraith', Math.max(0, e.row - 1), Math.min(GRID_COLS + 0.2, e.x + 0.8), true);
          this.spawnEnemy('wraith', Math.min(this.gridRows - 1, e.row + 1), Math.min(GRID_COLS + 0.2, e.x + 0.8), true);
        } else {
          const p2Shield = Math.round(2400 * shieldScale);
          e.shield = p2Shield;
          e.maxShield = p2Shield;
          e.shieldElement = 'pyro';
          this.waveBanner = '熔核巨像狂暴 · 护盾展开并召唤护卫!';
          this.waveBannerTimer = 4.0;
          this.spawnRing(e.x, e.row + 0.5, 2.2, '#F97316', 0.7, 5);
          this.spawnBurst(e.x, e.row + 0.5, '#FB923C', 24, 3.8);
          this.spawnEnemy('grunt', Math.max(0, e.row - 1), Math.min(GRID_COLS + 0.2, e.x + 0.9), true);
          this.spawnEnemy('grunt', Math.min(this.gridRows - 1, e.row + 1), Math.min(GRID_COLS + 0.2, e.x + 0.9), true);
          this.spawnEnemy('runner', e.row, Math.min(GRID_COLS + 0.3, e.x + 1.2), true);
        }
      }

      // Apply knockback velocity
      if (e.knockbackVel > 0.01) {
        e.x = Math.min(GRID_COLS + 0.4, e.x + e.knockbackVel * dt);
        e.knockbackVel = Math.max(0, e.knockbackVel - dt * 8.5);
      }

      const immobilized = e.frozenLeft > 0 || e.paralyzeLeft > 0 || e.staggerLeft > 0;

      // Wraith phase stealth timer
      if (def.id === 'wraith') {
        if (e.phaseLeft && e.phaseLeft > 0) {
          e.phaseLeft = Math.max(0, e.phaseLeft - dt);
        } else {
          e.phaseCooldown = (e.phaseCooldown ?? 2.4) - dt;
          if (!immobilized && e.phaseCooldown <= 0 && e.x < GRID_COLS - 0.5 && e.x > 0.6) {
            e.phaseLeft = 2.2;
            e.phaseCooldown = 5.4;
            e.blockedByUid = null;
            this.spawnRing(e.x, e.row + 0.5, 0.75, '#818CF8', 0.35, 2);
            this.addText(e.x, e.row + 0.16, '潜行', '#A5B4FC', 0.75);
          }
        }
      }

      // Enemy special abilities (6x8 spatial grid, zero allocation, squared distance)
      if (!immobilized && def.id === 'healer') {
        e.specialCooldown -= dt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 2.6;
          let didHeal = false;
          const rSq = 2.1 * 2.1;
          this.forEachEnemyInBox(e.row - 3, e.row + 3, e.x - 2.15, e.x + 2.15, (other) => {
            if (other.uid !== e.uid && other.hp < other.maxHp) {
              const dx = other.x - e.x;
              const dy = other.row - e.row;
              if (dx * dx + dy * dy <= rSq) {
                if (!didHeal) {
                  didHeal = true;
                  this.spawnRing(e.x, e.row + 0.5, 1.35, '#2DD4BF', 0.4, 2);
                }
                const heal = Math.round(other.maxHp * 0.14);
                other.hp = Math.min(other.maxHp, other.hp + heal);
                this.addText(other.x, other.row + 0.25, `+${heal}`, '#5EEAD4', 0.72);
              }
            }
          });
        }
      } else if (!immobilized && def.id === 'hydro_siren') {
        e.specialCooldown -= dt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 4.5;
          let didCast = false;
          const rSq = 2.4 * 2.4;
          this.forEachEnemyInBox(e.row - 3, e.row + 3, e.x - 2.45, e.x + 2.45, (other) => {
            const dx = other.x - e.x;
            const dy = other.row - e.row;
            if (dx * dx + dy * dy <= rSq) {
              if (!didCast) {
                didCast = true;
                this.spawnRing(e.x, e.row + 0.5, 1.75, '#38BDF8', 0.48, 2.5);
              }
              other.slowAfterFreezeLeft = 0;
              other.paralyzeLeft = 0;
              const heal = Math.round(other.maxHp * 0.18);
              other.hp = Math.min(other.maxHp, other.hp + heal);
              this.addText(other.x, other.row + 0.22, `净流 +${heal}`, '#7DD3FC', 0.72);
            }
          });
        }
      } else if (!immobilized && def.id === 'anemo_harpy') {
        e.specialCooldown -= dt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 4.6;
          this.spawnRing(e.x, e.row + 0.5, 1.65, '#34D399', 0.45, 2.4);
          const rSq = 2.2 * 2.2;
          this.forEachEnemyInBox(e.row - 3, e.row + 3, e.x - 2.25, e.x + 2.25, (other) => {
            const dx = other.x - e.x;
            const dy = other.row - e.row;
            if (dx * dx + dy * dy <= rSq) {
              other.hasteLeft = Math.max(other.hasteLeft ?? 0, 3.0);
              this.addText(other.x, other.row + 0.2, '疾风', '#6EE7B7', 0.72);
            }
          });
        }
      } else if (!immobilized && def.id === 'geo_sentinel') {
        e.specialCooldown -= dt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 5.4;
          const shieldAmt = Math.round(260 * this.getEndlessScaling().shieldMult);
          let extra: ActiveEnemy | null = null;
          const rSq = 2.2 * 2.2;
          this.forEachEnemyInBox(e.row - 3, e.row + 3, e.x - 2.25, e.x + 2.25, (other) => {
            if (extra || other.uid === e.uid) return;
            const dx = other.x - e.x;
            const dy = other.row - e.row;
            if (dx * dx + dy * dy <= rSq) extra = other;
          });
          this.spawnRing(e.x, e.row + 0.5, 1.55, '#FBBF24', 0.48, 2.6);
          e.maxShield = Math.max(e.maxShield, shieldAmt * 2);
          e.shield = Math.min(e.maxShield, e.shield + shieldAmt);
          e.shieldElement = 'geo';
          this.addText(e.x, e.row + 0.22, `岩壁 +${shieldAmt}`, '#FCD34D', 0.72);
          if (extra) {
            const ex = extra as ActiveEnemy;
            ex.maxShield = Math.max(ex.maxShield, shieldAmt * 2);
            ex.shield = Math.min(ex.maxShield, ex.shield + shieldAmt);
            ex.shieldElement = 'geo';
            this.addText(ex.x, ex.row + 0.22, `岩壁 +${shieldAmt}`, '#FCD34D', 0.72);
          }
        }
      } else if (!immobilized && def.id === 'pyro_imp' && e.specialCooldown > 0) {
        e.specialCooldown -= dt;
      }

      // Check attack target (O(1) opByUid lookup for blocked operator)
      let attackTarget: ActiveOperator | null = null;
      if (e.blockedByUid !== null) {
        attackTarget = this.opByUid.get(e.blockedByUid) ?? null;
      } else if (def.rangeTiles > 0.8 && e.x <= GRID_COLS - 0.1) {
        // Ranged enemy (caster / boss) finds closest operator in front (zero allocation)
        for (let k = 0; k < this.operators.length; k++) {
          const o = this.operators[k];
          if (o.row === e.row && o.col + 0.5 <= e.x && e.x - (o.col + 0.5) <= def.rangeTiles) {
            if (!attackTarget || o.col > attackTarget.col) attackTarget = o;
          }
        }
        if (!attackTarget && (def.isBoss || def.id === 'electro_sniper')) {
          // Boss and electro sniper can hit adjacent lane operators within distance
          const rSq = (def.rangeTiles + 0.35) * (def.rangeTiles + 0.35);
          for (let k = 0; k < this.operators.length; k++) {
            const o = this.operators[k];
            const dx = e.x - (o.col + 0.5);
            const dy = e.row - o.row;
            if (Math.abs(dy) <= (def.id === 'electro_sniper' ? 1.01 : 2.5) && dx * dx + dy * dy <= rSq) {
              if (!attackTarget || o.hp < attackTarget.hp) attackTarget = o;
            }
          }
        }
      }

      if (attackTarget && !immobilized) {
        e.atkCooldown -= dt;
        if (e.atkCooldown <= 0) {
          const enragedSpeed = def.isBoss && e.bossPhase === 2 ? 0.8 : 1.0;
          const frenzyAtkCd = e.affixes.includes('split_frenzy') ? (e.frenzyTriggered ? 0.68 : 0.78) : 1.0;
          e.atkCooldown = e.atkInterval * enragedSpeed * frenzyAtkCd;
          e.attackAnim = 1;

          if (def.id === 'bomber') {
            // Detonate immediately on blocking operator contact
            this.triggerBomberExplosion(e);
            if (this.selectedEnemyUid === e.uid) this.selectedEnemyUid = null;
            e.hp = 0;
            this.releaseEnemyAt(i);
            continue;
          } else if (def.id === 'caster') {
            this.spawnProjectile(
              'enemy_magic',
              e.x - 0.2,
              e.row + 0.45,
              attackTarget.col + 0.5,
              attackTarget.row + 0.5,
              attackTarget.uid,
              'operator',
              6.2,
              '#A78BFA',
              6,
              e.atk,
              'magic',
              'electro',
              1.0
            );
          } else if (def.id === 'cryo_archer' || def.id === 'frost_gargoyle') {
            this.spawnProjectile(
              'enemy_cryo',
              e.x - 0.2,
              e.row + (def.isFlying ? 0.24 : 0.46),
              attackTarget.col + 0.5,
              attackTarget.row + 0.5,
              attackTarget.uid,
              'operator',
              7.4,
              '#67E8F9',
              5.5,
              e.atk,
              'magic',
              'cryo',
              1.0
            );
          } else if (def.id === 'pyro_drake') {
            this.spawnProjectile(
              'magma_bomb',
              e.x - 0.24,
              e.row + 0.24,
              attackTarget.col + 0.5,
              attackTarget.row + 0.5,
              attackTarget.uid,
              'operator',
              6.8,
              '#F97316',
              7.5,
              e.atk,
              'magic',
              'pyro',
              1.0,
              0.75
            );
          } else if (def.id === 'pyro_grenadier') {
            this.spawnProjectile(
              'magma_bomb',
              e.x - 0.18,
              e.row + 0.36,
              attackTarget.col + 0.5,
              attackTarget.row + 0.5,
              attackTarget.uid,
              'operator',
              5.4,
              '#F97316',
              7.2,
              e.atk,
              'magic',
              'pyro',
              1.0,
              0.95
            );
          } else if (def.id === 'cryo_mortar') {
            this.spawnProjectile(
              'enemy_cryo',
              e.x - 0.22,
              e.row + 0.32,
              attackTarget.col + 0.5,
              attackTarget.row + 0.5,
              attackTarget.uid,
              'operator',
              4.9,
              '#38BDF8',
              7.6,
              e.atk,
              'magic',
              'cryo',
              1.0,
              0.9
            );
          } else if (def.id === 'electro_sniper') {
            this.spawnProjectile(
              'enemy_electro',
              e.x - 0.24,
              e.row + 0.44,
              attackTarget.col + 0.5,
              attackTarget.row + 0.5,
              attackTarget.uid,
              'operator',
              9.8,
              '#C084FC',
              5.5,
              e.atk,
              'magic',
              'electro',
              1.0
            );
          } else if (def.id === 'storm_weaver') {
            let px = e.x - 0.2;
            let py = e.row + 0.45;
            let chained = 0;
            const opBuf = this.scratchOps;
            opBuf.length = 0;
            for (let k = 0; k < this.operators.length && chained < 2; k++) {
              const o = this.operators[k];
              const dx = o.col - attackTarget!.col;
              const dy = o.row - attackTarget!.row;
              if (dx * dx + dy * dy <= 1.65 * 1.65) {
                opBuf.push(o);
                chained++;
              }
            }
            for (let k = 0; k < opBuf.length; k++) {
              const targetOp = opBuf[k];
              this.spawnArc(px, py, targetOp.col + 0.5, targetOp.row + 0.5, '#C084FC', 2.6);
              this.applyHitToOperator(targetOp, targetOp.uid === attackTarget.uid ? e.atk : Math.round(e.atk * 0.65), 'magic');
              px = targetOp.col + 0.5;
              py = targetOp.row + 0.5;
            }
            opBuf.length = 0;
          } else if (def.id === 'glacier_colossus') {
            this.applyHitToOperator(attackTarget, e.atk, 'physical');
            this.spawnRing(e.x, e.row + 0.5, 1.15, '#67E8F9', 0.35, 2.5);
            for (let k = 0; k < this.operators.length; k++) {
              const op = this.operators[k];
              const dx = op.col + 0.5 - e.x;
              const dy = op.row - e.row;
              if (dx * dx + dy * dy <= 1.25 * 1.25) {
                op.chillLeft = Math.max(op.chillLeft ?? 0, 2.6);
              }
            }
          } else if (def.id === 'hydro_siren') {
            this.spawnProjectile(
              'enemy_magic',
              e.x - 0.2,
              e.row + 0.46,
              attackTarget.col + 0.5,
              attackTarget.row + 0.5,
              attackTarget.uid,
              'operator',
              6.5,
              '#38BDF8',
              6,
              e.atk,
              'magic',
              'hydro',
              1.0
            );
          } else if (def.id === 'pyro_imp') {
            this.applyHitToOperator(attackTarget, e.atk, 'physical');
            if (e.specialCooldown <= 0) {
              e.specialCooldown = 2.4;
              this.spawnBurst(attackTarget.col + 0.5, attackTarget.row + 0.5, '#F97316', 10, 2.2);
              this.applyHitToOperator(attackTarget, Math.round(e.atk * 0.45), 'magic');
              this.addText(attackTarget.col + 0.5, attackTarget.row + 0.2, '灼烧', '#FB923C', 0.72);
            }
          } else if (def.id === 'ember_knight') {
            this.spawnRing(e.x, e.row + 0.5, 1.25, '#F97316', 0.35, 2.6);
            this.spawnBurst(e.x, e.row + 0.5, '#FDBA74', 10, 2.4);
            for (let k = this.operators.length - 1; k >= 0; k--) {
              const op = this.operators[k];
              const dx = op.col + 0.5 - e.x;
              const dy = op.row - e.row;
              if (dx * dx + dy * dy <= 1.25 * 1.25) {
                const dmg = op.uid === attackTarget.uid ? e.atk : Math.round(e.atk * 0.65);
                this.applyHitToOperator(op, dmg, op.uid === attackTarget.uid ? 'physical' : 'magic');
              }
            }
          } else if (def.id === 'boss_starforge') {
            this.spawnProjectile(
              'magma_bomb',
              e.x - 0.38,
              e.row + 0.36,
              attackTarget.col + 0.5,
              attackTarget.row + 0.5,
              attackTarget.uid,
              'operator',
              5.9,
              '#FBBF24',
              11,
              e.bossPhase === 2 ? Math.round(e.atk * 1.22) : e.atk,
              'magic',
              'pyro',
              1.0,
              1.4
            );
          } else if (def.id === 'boss_tempest') {
            this.spawnProjectile(
              'tempest_orb',
              e.x - 0.35,
              e.row + 0.4,
              attackTarget.col + 0.5,
              attackTarget.row + 0.5,
              attackTarget.uid,
              'operator',
              6.8,
              '#C084FC',
              10,
              e.bossPhase === 2 ? Math.round(e.atk * 1.18) : e.atk,
              'magic',
              'electro',
              1.0,
              1.25
            );
          } else if (def.isBoss) {
            this.spawnProjectile(
              'magma_bomb',
              e.x - 0.35,
              e.row + 0.38,
              attackTarget.col + 0.5,
              attackTarget.row + 0.5,
              attackTarget.uid,
              'operator',
              5.5,
              '#F97316',
              10,
              e.bossPhase === 2 ? Math.round(e.atk * 1.2) : e.atk,
              'magic',
              'pyro',
              1.0,
              1.15
            );
          } else {
            this.applyHitToOperator(attackTarget, e.atk, 'physical');
          }
        }
      }

      // Advance position unless grounded unit has paused to attack or is immobilized
      const pausedForAttack = Boolean(attackTarget) && !def.isFlying;
      if (!pausedForAttack && !immobilized) {
        // Calculate move speed with elemental slows & anemo haste
        let speedMult = 1.0;
        if (this.hasAura(e, 'cryo')) speedMult *= 0.7;
        else if (e.slowAfterFreezeLeft > 0) speedMult *= 0.75;
        if (this.hasAura(e, 'hydro')) speedMult *= 0.9;
        if (e.hasteLeft && e.hasteLeft > 0) speedMult *= 1.45;
        if (def.isBoss && e.bossPhase === 2) speedMult *= 1.18;
        if (e.affixes.length > 0) {
          if (e.affixes.includes('swift_vanguard')) speedMult *= 1.38;
          if (e.affixes.includes('split_frenzy')) speedMult *= e.frenzyTriggered ? 1.54 : 1.28;
        }

        // Breaker periodic dash boost
        if (def.id === 'breaker') {
          e.specialCooldown -= dt;
          if (e.specialCooldown <= 1.2 && e.specialCooldown > 0) {
            speedMult *= 1.45;
          } else if (e.specialCooldown <= 0) {
            e.specialCooldown = 5.5;
          }
        }

        e.x -= e.speed * speedMult * dt;
        e.walkPhase += dt * (4 + e.speed * speedMult * 3);

        // Smooth continuous lane weaving for unblocked flying & nimble enemies
        if (
          e.blockedByUid === null &&
          e.knockbackVel <= 0.1 &&
          e.x > 1.15 &&
          e.x < GRID_COLS - 0.15 &&
          (def.isFlying || def.id === 'runner' || def.id === 'wraith')
        ) {
          if (!e.driftDir) e.driftDir = Math.random() < 0.5 ? 1 : -1;
          const weaveSpeed = def.isFlying ? 0.42 : 0.3;
          e.yOffset += e.driftDir * weaveSpeed * dt;
          if (e.yOffset > 0.5) {
            if (e.row < this.gridRows - 1) {
              e.row += 1;
              e.yOffset -= 1.0;
            } else {
              e.yOffset = 0.5;
              e.driftDir = -1;
            }
          } else if (e.yOffset < -0.5) {
            if (e.row > 0) {
              e.row -= 1;
              e.yOffset += 1.0;
            } else {
              e.yOffset = -0.5;
              e.driftDir = 1;
            }
          }
          if (Math.random() < dt * 0.25) {
            e.driftDir = -e.driftDir;
          }
        }
      }

      // Check leak into base fortress
      if (e.x <= -0.18) {
        this.durability -= def.leakCost;
        this.baseHitFlash = 1.0;
        this.screenShake = Math.max(this.screenShake, def.isBoss ? 14 : 6);
        sound.playLeak();
        this.addText(0.2, e.row + 0.35, `基地耐久 -${def.leakCost}`, '#F87171', 1.15, true);
        if (this.selectedEnemyUid === e.uid) this.selectedEnemyUid = null;
        this.releaseEnemyAt(i);
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      // Track target if alive (O(1) Map lookup)
      if (p.targetUid !== undefined) {
        if (p.targetSide === 'enemy') {
          const e = this.enemyByUid.get(p.targetUid);
          if (e) {
            p.targetX = e.x;
            p.targetY = e.row + 0.5;
          }
        } else {
          const op = this.opByUid.get(p.targetUid);
          if (op) {
            p.targetX = op.col + 0.5;
            p.targetY = op.row + 0.5;
          }
        }
      }

      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const distSq = dx * dx + dy * dy;
      const step = p.speed * dt;

      if (distSq <= step * step || distSq < 0.0144 || p.life <= 0) {
        if (p.kind !== 'heal_orb') {
          if (p.targetSide === 'enemy') {
            const srcOp = p.sourceOpUid ? this.opByUid.get(p.sourceOpUid) : undefined;
            if (p.splashRadius) {
              this.spawnRing(p.targetX, p.targetY, p.splashRadius + 0.25, p.color, 0.28, 2.5);
              const hitRad = p.splashRadius + 0.35;
              const hitRadSq = hitRad * hitRad;
              const tRow = p.targetY - 0.5;
              this.forEachEnemyInBox(
                tRow - hitRad - 0.5,
                tRow + hitRad + 0.5,
                p.targetX - hitRad,
                p.targetX + hitRad,
                (e) => {
                  const ex = e.x - p.targetX;
                  const ey = e.row + 0.5 - p.targetY;
                  if (ex * ex + ey * ey <= hitRadSq) {
                    const mult = e.uid === p.targetUid ? 1.0 : 0.55;
                    this.applyHitToEnemy(e, p.damage * mult, p.damageType, p.element, srcOp);
                  }
                }
              );
            } else {
              const target = p.targetUid ? this.enemyByUid.get(p.targetUid) : undefined;
              if (target) {
                this.applyHitToEnemy(target, p.damage, p.damageType, p.element, srcOp);
              }
            }
          } else {
            if (p.splashRadius) {
              this.spawnRing(p.targetX, p.targetY, p.splashRadius, p.color, 0.35, 3);
              this.spawnBurst(p.targetX, p.targetY, p.color, 12, 2.5);
              const srSq = p.splashRadius * p.splashRadius;
              for (let k = this.operators.length - 1; k >= 0; k--) {
                const op = this.operators[k];
                const ox = op.col + 0.5 - p.targetX;
                const oy = op.row + 0.5 - p.targetY;
                if (ox * ox + oy * oy <= srSq) {
                  const mult = op.uid === p.targetUid ? 1.0 : 0.55;
                  this.applyHitToOperator(op, p.damage * mult, p.damageType);
                  if (p.kind === 'enemy_cryo') {
                    op.chillLeft = Math.max(op.chillLeft ?? 0, 2.6);
                  }
                }
              }
            } else {
              const op = p.targetUid ? this.opByUid.get(p.targetUid) : undefined;
              if (op) {
                this.applyHitToOperator(op, p.damage, p.damageType);
                if (p.kind === 'enemy_cryo') {
                  op.chillLeft = Math.max(op.chillLeft ?? 0, 2.8);
                }
              }
            }
          }
        }
        this.releaseProjectileAt(i);
      } else {
        const inv = step / Math.sqrt(distSq);
        p.x += dx * inv;
        p.y += dy * inv;
      }
    }
  }

  private updateEffects(dt: number) {
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const arc = this.arcs[i];
      arc.life -= dt;
      if (arc.life <= 0) {
        if (this.arcPool.length < POOL_CAP_ARCS) this.arcPool.push(arc);
        const last = this.arcs.length - 1;
        if (i !== last) this.arcs[i] = this.arcs[last];
        this.arcs.pop();
      }
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const fl = this.flashes[i];
      fl.life -= dt;
      if (fl.life <= 0) {
        if (this.flashPool.length < POOL_CAP_FLASHES) this.flashPool.push(fl);
        const last = this.flashes.length - 1;
        if (i !== last) this.flashes[i] = this.flashes[last];
        this.flashes.pop();
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      if (r.delay && r.delay > 0) {
        r.delay = Math.max(0, r.delay - dt);
        continue;
      }
      r.life -= dt;
      const t = 1 - Math.max(0, r.life) / r.maxLife;
      // Fast ease-out shockwave expansion
      const oneMinus = 1 - t;
      const eased = 1 - oneMinus * oneMinus * Math.sqrt(oneMinus);
      r.radius = r.maxRadius * eased;
      if (r.life <= 0) {
        if (this.ringPool.length < POOL_CAP_RINGS) this.ringPool.push(r);
        const last = this.rings.length - 1;
        if (i !== last) this.rings[i] = this.rings[last];
        this.rings.pop();
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.drag && pt.drag > 0) {
        const x = pt.drag * dt;
        const damp = x >= 1 ? 0 : 1 - x + x * x * 0.48;
        pt.vx *= damp;
        pt.vy *= damp;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.gravity) pt.vy += pt.gravity * dt;
      if (pt.vRot) pt.rotation = (pt.rotation ?? 0) + pt.vRot * dt;
      pt.alpha = Math.max(0, pt.life / pt.maxLife);
      if (pt.life <= 0) {
        if (this.particlePool.length < POOL_CAP_PARTICLES) this.particlePool.push(pt);
        const last = this.particles.length - 1;
        if (i !== last) this.particles[i] = this.particles[last];
        this.particles.pop();
      }
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      if (t.life <= 0) {
        if (this.textPool.length < POOL_CAP_TEXTS) this.textPool.push(t);
        const last = this.texts.length - 1;
        if (i !== last) this.texts[i] = this.texts[last];
        this.texts.pop();
      }
    }
  }

  private hasAura(e: ActiveEnemy, el: AuraElement): boolean {
    return e.auras.some((a) => a.element === el);
  }

  private computeDamage(
    atk: number,
    damageType: DamageType,
    targetDef: number,
    targetRes: number,
    elemMult = 1.0,
    extraCritRate = 0
  ): { dmg: number; isCrit: boolean } {
    const isCrit = Math.random() < BASE_CRIT_RATE + extraCritRate;
    const critMult = isCrit ? BASE_CRIT_MULT : 1.0;
    let raw = atk * critMult * elemMult;
    if (damageType === 'physical') {
      raw *= 100 / (100 + Math.max(0, targetDef));
    } else if (damageType === 'magic') {
      raw *= 100 / (100 + Math.max(0, targetRes));
    }
    return { dmg: Math.max(1, Math.round(raw)), isCrit };
  }

  private applyHitToEnemy(
    e: ActiveEnemy,
    atk: number,
    damageType: DamageType,
    element: ElementType,
    sourceOp?: ActiveOperator
  ) {
    if (e.hp <= 0) return;

    // Conductive aura bonus + endless elemental buff multipliers
    let elemMult = 1.0;
    if (element === 'electro' && this.hasAura(e, 'electro')) {
      elemMult *= 1.2;
    }
    if (element === 'pyro' || damageType === 'magic') {
      elemMult *= this.buffMods.pyroMagicMult;
    }
    if (element === 'cryo' || element === 'hydro') {
      elemMult *= this.buffMods.cryoHydroMult;
    }
    if (element === 'electro') {
      elemMult *= this.buffMods.electroMult;
    }

    // Check elemental reaction multiplier before base damage
    let reactionTriggered: ReactionId | null = null;
    if (element !== 'physical') {
      const pre = this.checkReactionMultiplier(e, element);
      if (pre) {
        elemMult *= pre.damageMult * this.buffMods.reactionDmgMult * (1 + this.synergies.reactionDmgPct);
        reactionTriggered = pre.reactionId;
      } else if (e.affixes.includes('elemental_resist')) {
        // Elemental Resist affix reduces non-reaction elemental damage by 25%
        elemMult *= 0.75;
      }
    }

    const effDef = e.superconductLeft > 0 ? e.baseDef * 0.7 : e.baseDef;
    const { dmg, isCrit } = this.computeDamage(
      atk,
      damageType,
      effDef,
      e.baseRes,
      elemMult,
      this.buffMods.critRateBonus + this.synergies.critRateFlat
    );

    this.dealRawEnemyDamage(
      e,
      dmg,
      damageType,
      isCrit ? '#FDE047' : ELEMENT_META[element].text,
      isCrit,
      sourceOp,
      reactionTriggered ?? undefined
    );
    sound.playHit(element);

    // Apply aura or trigger side-effect of reaction
    if (element !== 'physical' && e.hp > 0) {
      if (reactionTriggered) {
        this.executeReactionEffect(e, reactionTriggered, element, atk, sourceOp);
      } else {
        this.attachAura(e, element, atk);
      }
    } else if (element !== 'physical' && reactionTriggered) {
      // Still count reaction visually on kill shot
      this.recordReaction(reactionTriggered, e.x, e.row + 0.25, sourceOp);
    }
  }

  private applyAuraOrReaction(e: ActiveEnemy, element: AuraElement, atk: number, sourceOp?: ActiveOperator) {
    const pre = this.checkReactionMultiplier(e, element);
    if (pre) {
      this.executeReactionEffect(e, pre.reactionId, element, atk, sourceOp);
    } else {
      this.attachAura(e, element, atk);
    }
  }

  private checkReactionMultiplier(
    e: ActiveEnemy,
    incoming: AuraElement
  ): { reactionId: ReactionId; damageMult: number } | null {
    // Vaporize: pyro + hydro
    if (incoming === 'pyro' && this.hasAura(e, 'hydro')) return { reactionId: 'vaporize', damageMult: 1.5 };
    if (incoming === 'hydro' && this.hasAura(e, 'pyro')) return { reactionId: 'vaporize', damageMult: 2.0 };
    // Melt: pyro + cryo
    if (incoming === 'pyro' && this.hasAura(e, 'cryo')) return { reactionId: 'melt', damageMult: 1.5 };
    if (incoming === 'cryo' && this.hasAura(e, 'pyro')) return { reactionId: 'melt', damageMult: 2.0 };
    // Frozen: hydro + cryo
    if ((incoming === 'hydro' && this.hasAura(e, 'cryo')) || (incoming === 'cryo' && this.hasAura(e, 'hydro'))) {
      return { reactionId: 'frozen', damageMult: 1.0 };
    }
    // Electro-charged: electro + hydro
    if ((incoming === 'electro' && this.hasAura(e, 'hydro')) || (incoming === 'hydro' && this.hasAura(e, 'electro'))) {
      return { reactionId: 'electro_charged', damageMult: 1.15 };
    }
    // Overload: pyro + electro
    if ((incoming === 'pyro' && this.hasAura(e, 'electro')) || (incoming === 'electro' && this.hasAura(e, 'pyro'))) {
      return { reactionId: 'overload', damageMult: 1.25 };
    }
    // Superconduct: electro + cryo
    if ((incoming === 'electro' && this.hasAura(e, 'cryo')) || (incoming === 'cryo' && this.hasAura(e, 'electro'))) {
      return { reactionId: 'superconduct', damageMult: 1.1 };
    }
    // Swirl: anemo + pyro/hydro/cryo/electro
    if (incoming === 'anemo' && e.auras.some((a) => ['pyro', 'hydro', 'cryo', 'electro'].includes(a.element))) {
      return { reactionId: 'swirl', damageMult: 1.1 };
    }
    // Crystallize: geo + pyro/hydro/cryo/electro
    if (incoming === 'geo' && e.auras.some((a) => ['pyro', 'hydro', 'cryo', 'electro'].includes(a.element))) {
      return { reactionId: 'crystallize', damageMult: 1.0 };
    }
    return null;
  }

  private consumeAura(e: ActiveEnemy, el: AuraElement): boolean {
    const idx = e.auras.findIndex((a) => a.element === el);
    if (idx !== -1) {
      e.auras.splice(idx, 1);
      return true;
    }
    return false;
  }

  private attachAura(e: ActiveEnemy, el: AuraElement, sourceAtk: number, durationBonus = 0) {
    const existing = e.auras.find((a) => a.element === el);
    const dur = AURA_DURATIONS[el] + durationBonus;
    if (existing) {
      existing.remaining = dur;
      existing.duration = dur;
      existing.sourceAtk = Math.max(existing.sourceAtk ?? 0, sourceAtk);
      return;
    }
    // Doc rule: keep at most 2 elemental auras per enemy
    if (e.auras.length >= 2) {
      e.auras.shift();
    }
    e.auras.push({
      element: el,
      remaining: dur,
      duration: dur,
      tickTimer: 1.0,
      sourceAtk,
    });
  }

  private executeReactionEffect(
    e: ActiveEnemy,
    id: ReactionId,
    incoming: AuraElement,
    atk: number,
    sourceOp?: ActiveOperator
  ) {
    this.recordReaction(id, e.x, e.row + 0.12, sourceOp);
    sound.playReaction(id);
    if (e.phaseLeft && e.phaseLeft > 0) {
      e.phaseLeft = 0;
      this.addText(e.x, e.row + 0.32, '显形!', '#E0E7FF', 0.9, true);
    }

    const def = ENEMIES[e.defId];

    switch (id) {
      case 'vaporize': {
        this.consumeAura(e, incoming === 'pyro' ? 'hydro' : 'pyro');
        this.spawnReactionExplosion('vaporize', e.x, e.row + 0.5);
        const vapDmg = Math.round(atk * 0.45);
        const rSq = 0.95 * 0.95;
        this.forEachEnemyInBox(e.row - 1, e.row + 1, e.x - 1.0, e.x + 1.0, (other) => {
          if (other.uid !== e.uid) {
            const dx = other.x - e.x;
            const dy = other.row - e.row;
            if (dx * dx + dy * dy <= rSq) {
              this.dealRawEnemyDamage(other, vapDmg, 'magic', '#FDBA74', false, sourceOp, id);
            }
          }
        });
        break;
      }
      case 'melt': {
        this.consumeAura(e, incoming === 'pyro' ? 'cryo' : 'pyro');
        this.spawnReactionExplosion('melt', e.x, e.row + 0.5);
        break;
      }
      case 'frozen': {
        this.consumeAura(e, incoming === 'hydro' ? 'cryo' : 'hydro');
        const dur = (def.isBoss ? 0.8 : 2.0) + this.buffMods.freezeBonusSec + this.synergies.freezeBonusSec;
        e.frozenLeft = Math.max(e.frozenLeft, dur);
        e.slowAfterFreezeLeft = 2.0;
        this.spawnReactionExplosion('frozen', e.x, e.row + 0.5);
        break;
      }
      case 'electro_charged': {
        this.consumeAura(e, incoming === 'electro' ? 'hydro' : 'electro');
        e.paralyzeLeft = Math.max(e.paralyzeLeft, 0.5);
        this.spawnReactionExplosion('electro_charged', e.x, e.row + 0.5);
        let px = e.x;
        let py = e.row + 0.5;
        let chains = 0;
        const ecDmg = Math.round(
          atk *
            0.72 *
            this.buffMods.reactionDmgMult *
            (1 + this.synergies.reactionDmgPct) *
            this.buffMods.electroMult
        );
        const rSq = 2.3 * 2.3;
        this.forEachEnemyInBox(e.row - 3, e.row + 3, e.x - 2.35, e.x + 2.35, (t) => {
          if (chains >= 2 || t.uid === e.uid) return;
          const dx = t.x - e.x;
          const dy = t.row - e.row;
          if (dx * dx + dy * dy <= rSq) {
            chains++;
            this.spawnArc(px, py, t.x, t.row + 0.5, '#C084FC', 2.8);
            this.spawnFlash(t.x, t.row + 0.5, 0.55, '#A855F7', 0.22, 0.65, '#F5D0FE');
            this.dealRawEnemyDamage(t, ecDmg, 'magic', '#E9D5FF', false, sourceOp, id);
            t.paralyzeLeft = Math.max(t.paralyzeLeft, 0.5);
            px = t.x;
            py = t.row + 0.5;
          }
        });
        break;
      }
      case 'overload': {
        this.consumeAura(e, incoming === 'pyro' ? 'electro' : 'pyro');
        this.screenShake = Math.max(this.screenShake, 8);
        this.spawnReactionExplosion('overload', e.x, e.row + 0.5);
        const rxMult = this.buffMods.reactionDmgMult * (1 + this.synergies.reactionDmgPct);
        const ovShieldDmg = Math.round(
          atk * 0.85 * this.buffMods.overloadShredMult * (1 + this.synergies.overloadShredPct) * rxMult
        );
        const ovDmg = Math.round(atk * 0.8 * rxMult);
        const rSq = 1.35 * 1.35;
        this.forEachEnemyInBox(e.row - 2, e.row + 2, e.x - 1.4, e.x + 1.4, (other) => {
          const dx = other.x - e.x;
          const dy = other.row - e.row;
          if (dx * dx + dy * dy <= rSq) {
            const oDef = ENEMIES[other.defId];
            if (other.shield > 0) this.damageEnemyShield(other, ovShieldDmg);
            this.dealRawEnemyDamage(other, ovDmg, 'magic', '#FCA5A5', false, sourceOp, id);
            const kb = 2.0 * (1 - oDef.knockbackResist);
            if (kb > 0.25) {
              other.knockbackVel = Math.max(other.knockbackVel, kb);
              other.blockedByUid = null;
            }
          }
        });
        break;
      }
      case 'superconduct': {
        this.consumeAura(e, incoming === 'electro' ? 'cryo' : 'electro');
        this.spawnReactionExplosion('superconduct', e.x, e.row + 0.5);
        const scDmg = Math.round(atk * 0.45);
        const rSq = 1.25 * 1.25;
        this.forEachEnemyInBox(e.row - 2, e.row + 2, e.x - 1.3, e.x + 1.3, (other) => {
          const dx = other.x - e.x;
          const dy = other.row - e.row;
          if (dx * dx + dy * dy <= rSq) {
            other.superconductLeft = 5.0;
            this.dealRawEnemyDamage(other, scDmg, 'magic', '#BFDBFE', false, sourceOp, id);
          }
        });
        break;
      }
      case 'swirl': {
        const hostAura = e.auras.find((a) => ['pyro', 'hydro', 'cryo', 'electro'].includes(a.element));
        if (hostAura) {
          const spreadEl = hostAura.element;
          const spreadText = ELEMENT_META[spreadEl].text;
          this.consumeAura(e, spreadEl);
          this.spawnReactionExplosion('swirl', e.x, e.row + 0.5, ELEMENT_META[spreadEl].color);
          const swDmg = Math.round(atk * 0.48);
          const rSq = 1.6 * 1.6;
          this.forEachEnemyInBox(e.row - 2, e.row + 2, e.x - 1.65, e.x + 1.65, (other) => {
            if (other.uid !== e.uid) {
              const dx = other.x - e.x;
              const dy = other.row - e.row;
              if (dx * dx + dy * dy <= rSq) {
                this.attachAura(other, spreadEl, atk, 1.0);
                this.dealRawEnemyDamage(other, swDmg, 'magic', spreadText, false, sourceOp, id);
              }
            }
          });
        }
        break;
      }
      case 'crystallize': {
        const hostAura = e.auras.find((a) => ['pyro', 'hydro', 'cryo', 'electro'].includes(a.element));
        const hostColor = hostAura ? ELEMENT_META[hostAura.element].color : '#FCD34D';
        if (hostAura) {
          this.consumeAura(e, hostAura.element);
        }
        let targetAlly = sourceOp;
        if (!targetAlly) {
          let bestRatio = 2;
          for (let k = 0; k < this.operators.length; k++) {
            const cand = this.operators[k];
            const ratio = cand.hp / cand.maxHp;
            if (ratio < bestRatio) {
              bestRatio = ratio;
              targetAlly = cand;
            }
          }
        }
        if (targetAlly) {
          const shieldAmt = Math.round(atk * 1.85);
          this.grantShield(targetAlly, shieldAmt, 8);
          this.spawnFlash(targetAlly.col + 0.5, targetAlly.row + 0.5, 0.7, '#FBBF24', 0.3, 0.55, '#FEF3C7');
          this.addText(targetAlly.col + 0.5, targetAlly.row + 0.18, `结晶护盾 +${shieldAmt}`, '#FCD34D', 0.9, true);
        }
        this.spawnReactionExplosion('crystallize', e.x, e.row + 0.5, hostColor);
        break;
      }
    }
  }

  private recordReaction(id: ReactionId, x: number, y: number, sourceOp?: ActiveOperator) {
    this.reactionsCount++;
    if (this.isEndless) this.score += 35;
    this.reactionBreakdown[id] = (this.reactionBreakdown[id] ?? 0) + 1;
    if (sourceOp) sourceOp.reactionsTriggered++;
    const meta = REACTION_BY_ID[id];
    this.addText(x, y, meta.name, meta.color, 1.12, true);
  }

  private damageEnemyShield(e: ActiveEnemy, amount: number): number {
    if (e.shield <= 0) return amount;
    const absorbed = Math.min(e.shield, amount);
    e.shield = Math.max(0, e.shield - absorbed);
    if (e.shield === 0) {
      this.shieldsBroken++;
      if (this.isEndless) this.score += 80;
      e.staggerLeft = Math.max(e.staggerLeft, 0.5);
      sound.playShieldBreak();
      this.spawnRing(e.x, e.row + 0.5, 0.95, '#FBBF24', 0.35, 3);
      this.spawnBurst(e.x, e.row + 0.5, '#FCD34D', 12, 2.8);
      this.addText(e.x, e.row + 0.08, '破盾!', '#FCD34D', 1.12, true);
    }
    return amount - absorbed;
  }

  private dealRawEnemyDamage(
    e: ActiveEnemy,
    dmg: number,
    _type: DamageType,
    color: string,
    isCrit: boolean,
    sourceOp?: ActiveOperator,
    reactionKillId?: ReactionId
  ) {
    if (e.hp <= 0 || dmg <= 0) return;
    const wasAlive = e.hp > 0;
    e.hitFlash = 1.0;

    // Doc rule: shield absorbs damage directly without DEF/RES mitigation; overflow hits HP
    let overflow = dmg;
    if (e.shield > 0) {
      overflow = this.damageEnemyShield(e, dmg);
    }
    if (overflow > 0) {
      e.hp = Math.max(0, e.hp - overflow);
    }

    if (wasAlive && e.hp <= 0 && reactionKillId) {
      this.reactionKills[reactionKillId] = (this.reactionKills[reactionKillId] ?? 0) + 1;
      this.reactionKillsDirty = true;
    }

    this.damageTotal += dmg;
    if (sourceOp) sourceOp.damageDealt += dmg;

    this.addText(
      e.x + (Math.random() - 0.5) * 0.25,
      e.row + 0.28 + (Math.random() - 0.5) * 0.12,
      isCrit ? `${dmg}!` : `${dmg}`,
      color,
      isCrit ? 1.05 : 0.78,
      isCrit
    );
  }

  private applyHitToOperator(op: ActiveOperator, rawAtk: number, dType: DamageType) {
    if (op.hp <= 0) return;
    let { dmg } = this.computeDamage(rawAtk, dType, op.def, op.res, 1.0);
    if (op.defId === 'panshi' && op.skillActiveLeft > 0 && dType === 'physical') {
      dmg = Math.round(dmg * 0.75);
    }
    op.hitFlash = 1.0;

    let overflow = dmg;
    if (op.shield > 0) {
      const absorbed = Math.min(op.shield, dmg);
      op.shield -= absorbed;
      overflow = dmg - absorbed;
    }
    if (overflow > 0) {
      op.hp = Math.max(0, op.hp - overflow);
    }

    if (op.hp <= 0) {
      const def = OPERATOR_BY_ID[op.defId];
      this.redeployCds[op.defId] = def.redeployCd;
      for (const e of this.enemies) {
        if (e.blockedByUid === op.uid) e.blockedByUid = null;
      }
      this.spawnBurst(op.col + 0.5, op.row + 0.5, '#F87171', 14, 2.5);
      this.addText(op.col + 0.5, op.row + 0.2, `${def.name} 撤离`, '#FCA5A5', 0.95, true);
      const idx = this.operators.findIndex((o) => o.uid === op.uid);
      if (idx !== -1) this.removeOperatorAt(idx);
      this.recomputeSynergies(false);
      if (this.selectedOpUid === op.uid) this.selectedOpUid = null;
    }
  }

  private grantShield(op: ActiveOperator, amount: number, duration: number) {
    const cap = Math.round(op.maxHp * 0.6); // Doc: shield cap 60% max HP
    op.maxShield = cap;
    op.shield = Math.min(cap, op.shield + amount);
    op.shieldTimer = Math.max(op.shieldTimer, duration);
  }

  private triggerBomberExplosion(e: ActiveEnemy) {
    const def = ENEMIES[e.defId];
    this.screenShake = Math.max(this.screenShake, 7.5);
    this.spawnReactionExplosion('overload', e.x, e.row + 0.5);
    this.addText(e.x, e.row + 0.15, '自爆!', '#FDBA74', 0.95, true);
    sound.playReaction('overload');
    const opBuf = this.scratchOps;
    opBuf.length = 0;
    for (let k = 0; k < this.operators.length; k++) {
      const op = this.operators[k];
      const dx = op.col + 0.5 - e.x;
      const dy = op.row - e.row;
      if (dx * dx + dy * dy <= 1.25 * 1.25) opBuf.push(op);
    }
    for (let k = 0; k < opBuf.length; k++) {
      this.applyHitToOperator(opBuf[k], def.atk, 'magic');
    }
    opBuf.length = 0;
  }

  private handleEnemyDeath(e: ActiveEnemy) {
    const def = ENEMIES[e.defId];
    this.kills++;
    const dpGain = def.reward + this.buffMods.killDpBonus;
    this.dp = Math.min(MAX_DP, this.dp + dpGain);
    if (this.isEndless) {
      const n = Math.max(0, this.endlessWaveIndex - 1);
      const wMult = 1 + n * 0.16 + Math.floor(n / 5) * 0.25;
      this.score += Math.round(ENEMY_SCORE_VALUES[e.defId] * wMult);
    }
    this.spawnBurst(e.x, e.row + 0.5, def.color, def.isBoss ? 30 : 9, def.isBoss ? 4.2 : 2.1);
    this.addText(e.x, e.row + 0.42, `+${dpGain}费`, '#FDE68A', 0.78);

    if (def.id === 'bomber') {
      this.triggerBomberExplosion(e);
    } else if (def.id === 'splitter') {
      this.spawnRing(e.x, e.row + 0.5, 0.85, '#38BDF8', 0.35, 2.5);
      this.addText(e.x, e.row + 0.15, '分裂 ×2', '#7DD3FC', 0.85, true);
      this.spawnEnemy('mini_slime', e.row, Math.min(GRID_COLS + 0.1, e.x + 0.15), true);
      this.spawnEnemy('mini_slime', e.row, Math.max(0.25, e.x - 0.18), true);
      this.totalEnemies += 2;
    }

    // Split frenzy affix spawns 2 rift mini-slimes on death (1 extra if already a splitter)
    if (this.isEndless && e.affixes.includes('split_frenzy')) {
      const spawnCount = def.id === 'splitter' ? 1 : 2;
      this.spawnRing(e.x, e.row + 0.5, 0.9, '#FB7185', 0.38, 2.6);
      this.addText(e.x, e.row + 0.02, `狂暴分裂 ×${spawnCount}`, '#FDA4AF', 0.82, true);
      for (let s = 0; s < spawnCount; s++) {
        const ox = s === 0 ? Math.min(GRID_COLS + 0.1, e.x + 0.2) : Math.max(0.25, e.x - 0.22);
        this.spawnEnemy('mini_slime', e.row, ox, true);
      }
      this.totalEnemies += spawnCount;
    }

    // Elite affix rewards: rare arcane crystals + temporary battlefield buff + bonus score
    if (this.isEndless && e.affixes.length > 0) {
      const n = Math.max(0, this.endlessWaveIndex - 1);
      const wMult = 1 + n * 0.16 + Math.floor(n / 5) * 0.25;
      const affixCount = e.affixes.length;
      this.eliteKills += 1;
      const crystalGain =
        affixCount + (def.isBoss ? 2 : 0) + (this.endlessWaveIndex >= 8 ? 1 : 0) + Math.floor(n / 10);
      this.arcaneCrystalsEarned += crystalGain;
      this.score += Math.round(220 * affixCount * wMult);
      this.applyTempDropBuff(e.x, e.row + 0.5, crystalGain);
    }

    if (def.isBoss) {
      this.screenShake = Math.max(this.screenShake, 12);
      this.spawnRing(
        e.x,
        e.row + 0.5,
        2.5,
        def.id === 'boss_starforge'
          ? '#FBBF24'
          : def.id === 'boss_tempest'
          ? '#C084FC'
          : '#F97316',
        0.8,
        5
      );
    }
    if (this.selectedEnemyUid === e.uid) this.selectedEnemyUid = null;
  }

  private applyTempDropBuff(x: number, y: number, crystalGain: number) {
    const buff = TEMP_DROP_BUFFS[Math.floor(Math.random() * TEMP_DROP_BUFFS.length)];
    if (buff.id === 'overdrive') {
      this.tempBuffTimers.overdrive = buff.durationSec;
    } else if (buff.id === 'arcane_surge') {
      this.tempBuffTimers.arcane_surge = buff.durationSec;
    } else if (buff.id === 'dp_flux') {
      this.dp = Math.min(MAX_DP, this.dp + 18);
      this.tempBuffTimers.dp_flux = buff.durationSec;
    } else if (buff.id === 'aegis_pulse') {
      for (const op of this.operators) {
        op.hp = Math.min(op.maxHp, op.hp + Math.round(op.maxHp * 0.35));
        op.shield = Math.max(op.shield, Math.round(op.maxHp * 0.25));
        op.skillCdLeft = Math.max(0, op.skillCdLeft - 2);
      }
    }
    this.spawnRing(x, y, 1.35, buff.color, 0.55, 3.2, { fillAlpha: 0.08, additive: true });
    this.spawnBurst(x, y, '#FDE047', 12, 3.2);
    this.addText(x, y - 0.35, `魔导结晶+${crystalGain} · ${buff.name}`, buff.color, 0.92, true);
    sound.playReaction('crystallize');
  }

  private releaseTransientEffectsForSettlement() {
    while (this.projectiles.length > 0) {
      const p = this.projectiles.pop()!;
      if (this.projectilePool.length < POOL_CAP_PROJECTILES) this.projectilePool.push(p);
    }
    while (this.arcs.length > 0) {
      const a = this.arcs.pop()!;
      if (this.arcPool.length < POOL_CAP_ARCS) this.arcPool.push(a);
    }
    while (this.rings.length > 0) {
      const r = this.rings.pop()!;
      if (this.ringPool.length < POOL_CAP_RINGS) this.ringPool.push(r);
    }
    while (this.flashes.length > 0) {
      const f = this.flashes.pop()!;
      if (this.flashPool.length < POOL_CAP_FLASHES) this.flashPool.push(f);
    }
    while (this.particles.length > 0) {
      const pt = this.particles.pop()!;
      if (this.particlePool.length < POOL_CAP_PARTICLES) this.particlePool.push(pt);
    }
    while (this.texts.length > 0) {
      const tx = this.texts.pop()!;
      if (this.textPool.length < POOL_CAP_TEXTS) this.textPool.push(tx);
    }
  }

  private finishBattle(victory: boolean) {
    this.phase = victory ? 'VICTORY' : 'DEFEAT';
    this.releaseTransientEffectsForSettlement();

    let stars = 0;
    if (victory && !this.isEndless) {
      if (this.durability >= this.durabilityMax && this.elapsed <= this.stage.parTimeSeconds) {
        stars = 3;
      } else if (this.durability >= this.durabilityMax * 0.5) {
        stars = 2;
      } else {
        stars = 1;
      }
    }

    const totalBuffs = Object.values(this.buffCounts).reduce((s, n) => s + n, 0);
    const waveReached = this.isEndless ? Math.max(1, this.endlessWaveIndex) : undefined;
    const endlessRewards = this.isEndless
      ? {
          gold: Math.min(1800, 60 + Math.floor(this.score * 0.045)),
          xp: Math.min(1200, 30 + Math.floor(this.score * 0.025)),
          shards: Math.floor((waveReached ?? 1) / 5),
        }
      : null;

    const summary: BattleSummary = {
      stageId: this.stage.id,
      stageCode: this.stage.code,
      stageName: this.stage.name,
      isEndless: this.isEndless,
      victory,
      stars,
      durabilityLeft: this.durability,
      durabilityMax: this.durabilityMax,
      elapsedSeconds: Math.round(this.elapsed),
      kills: this.kills,
      totalEnemies: this.totalEnemies,
      waveReached,
      score: this.isEndless ? this.score : undefined,
      buffCount: this.isEndless ? totalBuffs : undefined,
      eliteKills: this.isEndless ? this.eliteKills : undefined,
      arcaneCrystals: this.isEndless ? this.arcaneCrystalsEarned : undefined,
      rareMaterialsBonus: this.isEndless ? Math.floor(this.arcaneCrystalsEarned / 2) : undefined,
      reactionsTriggered: this.reactionsCount,
      shieldsBroken: this.shieldsBroken,
      damageTotal: this.damageTotal,
      rewards: this.isEndless ? endlessRewards : victory ? this.stage.reward : null,
      reactionBreakdown: { ...this.reactionBreakdown },
      committedReactions: this.committedReactions,
      committedShields: this.committedShields,
      reactionKills: { ...this.reactionKills },
      committedReactionKills: { ...this.committedReactionKills },
    };

    this.summary = summary;
    this.onFinish?.(summary);
    try {
      if (victory) {
        sound.playVictory();
      } else {
        sound.playDefeat();
      }
    } catch {
      // Audio error must never interrupt instant settlement display
    }
  }

  private spawnArc(x1: number, y1: number, x2: number, y2: number, color: string, width = 2.5) {
    let arc: LightningArc;
    if (this.arcs.length >= MAX_ARCS) {
      const idx = this.arcRingIdx % this.arcs.length;
      this.arcRingIdx = (idx + 1) % MAX_ARCS;
      arc = this.arcs[idx];
    } else {
      arc = this.arcPool.pop() ?? this.createBlankArc();
      this.arcs.push(arc);
    }
    const pts = arc.points;
    pts[0].x = x1;
    pts[0].y = y1;
    const steps = 5;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      pts[i].x = x1 + (x2 - x1) * t + (Math.random() - 0.5) * 0.25;
      pts[i].y = y1 + (y2 - y1) * t + (Math.random() - 0.5) * 0.28;
    }
    pts[5].x = x2;
    pts[5].y = y2;
    arc.uid = this.nextUid();
    arc.color = color;
    arc.life = 0.24;
    arc.maxLife = 0.24;
    arc.width = width;
  }

  private spawnFlash(
    x: number,
    y: number,
    radius: number,
    color: string,
    duration = 0.28,
    intensity = 0.85,
    coreColor = '#FFFFFF'
  ) {
    let fl: ReactionFlash;
    if (this.flashes.length >= MAX_FLASHES) {
      const idx = this.flashRingIdx % this.flashes.length;
      this.flashRingIdx = (idx + 1) % MAX_FLASHES;
      fl = this.flashes[idx];
    } else {
      fl = this.flashPool.pop() ?? {
        uid: 0,
        x: 0,
        y: 0,
        radius: 1,
        color: '#FFFFFF',
        coreColor: '#FFFFFF',
        life: 0,
        maxLife: 0.28,
        intensity: 0.85,
      };
      this.flashes.push(fl);
    }
    fl.uid = this.nextUid();
    fl.x = x;
    fl.y = y;
    fl.radius = radius;
    fl.color = color;
    fl.coreColor = coreColor;
    fl.life = duration;
    fl.maxLife = duration;
    fl.intensity = intensity;
  }

  private spawnRing(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    duration = 0.35,
    lineWidth = 2.5,
    opts?: { fillAlpha?: number; dashed?: boolean; additive?: boolean; delay?: number }
  ) {
    let r: RingEffect;
    if (this.rings.length >= MAX_RINGS) {
      const idx = this.ringRingIdx % this.rings.length;
      this.ringRingIdx = (idx + 1) % MAX_RINGS;
      r = this.rings[idx];
    } else {
      r = this.ringPool.pop() ?? {
        uid: 0,
        x: 0,
        y: 0,
        radius: 0.08,
        maxRadius: 1,
        color: '#FFFFFF',
        life: 0,
        maxLife: 0.35,
        lineWidth: 2.5,
      };
      this.rings.push(r);
    }
    r.uid = this.nextUid();
    r.x = x;
    r.y = y;
    r.radius = 0.08;
    r.maxRadius = maxRadius;
    r.color = color;
    r.life = duration;
    r.maxLife = duration;
    r.lineWidth = lineWidth;
    r.fillAlpha = opts?.fillAlpha;
    r.dashed = opts?.dashed;
    r.additive = opts?.additive;
    r.delay = opts?.delay;
  }

  private emitParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    sizeEnd: number | undefined,
    color: string,
    alpha: number,
    life: number,
    drag: number,
    shape: Particle['shape'],
    additive = false,
    gravity = 0,
    rotation = 0,
    vRot = 0
  ) {
    let pt: Particle;
    if (this.particles.length >= MAX_PARTICLES) {
      const idx = this.particleRingIdx % this.particles.length;
      this.particleRingIdx = (idx + 1) % MAX_PARTICLES;
      pt = this.particles[idx];
    } else {
      pt = this.particlePool.pop() ?? this.createBlankParticle();
      this.particles.push(pt);
    }
    pt.x = x;
    pt.y = y;
    pt.vx = vx;
    pt.vy = vy;
    pt.size = size;
    pt.sizeEnd = sizeEnd;
    pt.color = color;
    pt.alpha = alpha;
    pt.life = life;
    pt.maxLife = life;
    pt.drag = drag;
    pt.shape = shape;
    pt.additive = additive;
    pt.gravity = gravity;
    pt.rotation = rotation;
    pt.vRot = vRot;
  }

  private spawnReactionExplosion(id: ReactionId, x: number, y: number, extraColor?: string) {
    const rand = (min: number, max: number) => min + Math.random() * (max - min);
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const tileR = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(y)));
    const tileC = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(x)));
    const tileIdx = tileR * GRID_COLS + tileC;
    const isCrowdBurst = this.lastReactionTileTime[tileIdx] >= 0 && this.simTime - this.lastReactionTileTime[tileIdx] < 0.065;
    if (!isCrowdBurst) {
      this.lastReactionTileTime[tileIdx] = this.simTime;
    }
    const enemyCount = this.enemies.length;
    const baseLod = enemyCount >= 100 ? 0.48 : enemyCount >= 60 ? 0.72 : 1.0;
    const lod = isCrowdBurst ? baseLod * 0.42 : baseLod;
    const cnt = (n: number) => Math.max(1, Math.round(n * lod));
    const emitBurstFlash = !isCrowdBurst;

    switch (id) {
      case 'overload': {
        if (emitBurstFlash) {
          this.spawnFlash(x, y, 1.55, '#F97316', 0.32, 0.95, '#FEF9C3');
          this.spawnRing(x, y, 1.15, '#FEF08A', 0.26, 4.5, { fillAlpha: 0.24, additive: true });
          this.spawnRing(x, y, 1.48, '#F97316', 0.42, 4.0, { fillAlpha: 0.14, additive: true, delay: 0.04 });
          this.spawnRing(x, y, 1.72, '#EF4444', 0.56, 2.5, { dashed: true, delay: 0.09 });
        }

        const n1 = cnt(14);
        for (let i = 0; i < n1; i++) {
          const ang = (Math.PI * 2 * i) / n1 + rand(-0.18, 0.18);
          const spd = rand(2.8, 5.4);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, rand(7, 13), 2, pick(COL_OVERLOAD_SPARK), 1, rand(0.28, 0.52), 3.4, 'spark', true);
        }
        const n2 = cnt(10);
        for (let i = 0; i < n2; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(1.6, 3.8);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 0.8, rand(5, 9), 1.5, pick(COL_OVERLOAD_SHRAPNEL), 1, rand(0.38, 0.65), 1.6, 'diamond', true, 3.2, rand(0, Math.PI), rand(-8, 8));
        }
        const n3 = emitBurstFlash ? cnt(7) : 0;
        for (let i = 0; i < n3; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(0.4, 1.5);
          this.emitParticle(x + rand(-0.12, 0.12), y + rand(-0.12, 0.12), Math.cos(ang) * spd, Math.sin(ang) * spd - 0.45, rand(12, 19), rand(26, 38), pick(COL_OVERLOAD_SMOKE), 0.72, rand(0.55, 0.92), 2.2, 'smoke');
        }
        break;
      }

      case 'frozen': {
        if (emitBurstFlash) {
          this.spawnFlash(x, y, 1.2, '#22D3EE', 0.28, 0.82, '#ECFEFF');
          this.spawnRing(x, y, 0.92, '#CFFAFE', 0.34, 3.2, { fillAlpha: 0.18, additive: true });
          this.spawnRing(x, y, 1.22, '#38BDF8', 0.52, 2.2, { dashed: true, delay: 0.05 });
        }

        const n1 = cnt(14);
        for (let i = 0; i < n1; i++) {
          const ang = (Math.PI * 2 * i) / n1 + rand(-0.2, 0.2);
          const spd = rand(1.7, 3.9);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 0.5, rand(6, 12), 2.5, pick(COL_FROZEN_SHARD), 1, rand(0.42, 0.78), 2.1, 'shard', i % 2 === 0, 2.4, rand(0, Math.PI * 2), rand(-9, 9));
        }
        const n2 = cnt(7);
        for (let i = 0; i < n2; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(0.8, 2.4);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 0.2, rand(4, 7), 0.8, '#FFFFFF', 1, rand(0.35, 0.6), 2.5, 'diamond', true, 0, Math.PI / 4);
        }
        const n3 = emitBurstFlash ? cnt(7) : 0;
        for (let i = 0; i < n3; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(0.3, 1.1);
          this.emitParticle(x + rand(-0.14, 0.14), y + rand(-0.14, 0.14), Math.cos(ang) * spd, Math.sin(ang) * spd - 0.35, rand(12, 18), rand(26, 36), pick(COL_FROZEN_MIST), 0.65, rand(0.55, 0.95), 2.0, 'mist');
        }
        break;
      }

      case 'vaporize': {
        if (emitBurstFlash) {
          this.spawnFlash(x, y, 1.25, '#FB923C', 0.28, 0.8, '#FFF7ED');
          this.spawnRing(x, y, 1.05, '#FDBA74', 0.32, 3.2, { fillAlpha: 0.16, additive: true });
          this.spawnRing(x, y, 1.32, '#7DD3FC', 0.5, 2.4, { delay: 0.05 });
        }

        const n1 = emitBurstFlash ? cnt(11) : 0;
        for (let i = 0; i < n1; i++) {
          const ang = rand(-Math.PI, Math.PI);
          const spd = rand(0.35, 1.45);
          this.emitParticle(x + rand(-0.18, 0.18), y + rand(-0.1, 0.18), Math.cos(ang) * spd, Math.sin(ang) * spd * 0.6 - rand(0.55, 1.25), rand(13, 20), rand(28, 42), pick(COL_VAPORIZE_STEAM), 0.72, rand(0.58, 1.02), 2.2, 'mist');
        }
        const n2 = cnt(9);
        for (let i = 0; i < n2; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(2.1, 4.2);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, rand(6, 11), 1.5, pick(COL_VAPORIZE_SPARK), 1, rand(0.24, 0.44), 3.6, 'spark', true);
        }
        const n3 = cnt(7);
        for (let i = 0; i < n3; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(1.1, 2.7);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 0.6, rand(4, 6.5), 1.8, pick(COL_VAPORIZE_DROP), 0.95, rand(0.36, 0.62), 1.8, 'circle', false, 2.6);
        }
        break;
      }

      case 'melt': {
        if (emitBurstFlash) {
          this.spawnFlash(x, y, 1.38, '#FACC15', 0.3, 0.9, '#FFFFFF');
          this.spawnRing(x, y, 1.1, '#FEF08A', 0.28, 3.8, { fillAlpha: 0.2, additive: true });
          this.spawnRing(x, y, 1.38, '#67E8F9', 0.44, 2.4, { dashed: true, additive: true, delay: 0.04 });
        }

        const n1 = cnt(12);
        for (let i = 0; i < n1; i++) {
          const ang = (Math.PI * 2 * i) / n1 + rand(-0.15, 0.15);
          const spd = rand(2.3, 4.6);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, rand(7, 13), 2, pick(COL_MELT_SPARK), 1, rand(0.28, 0.5), 3.3, 'spark', true);
        }
        const n2 = cnt(9);
        for (let i = 0; i < n2; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(1.4, 3.2);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 0.5, rand(5, 10), 1.5, pick(COL_MELT_SHARD), 1, rand(0.38, 0.68), 2.0, 'shard', true, 2.3, rand(0, Math.PI * 2), rand(-8, 8));
        }
        const n3 = emitBurstFlash ? cnt(6) : 0;
        for (let i = 0; i < n3; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(0.35, 1.1);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 0.65, rand(11, 17), rand(24, 34), pick(COL_MELT_MIST), 0.58, rand(0.5, 0.85), 2.1, 'mist');
        }
        break;
      }

      case 'electro_charged': {
        if (emitBurstFlash) {
          this.spawnFlash(x, y, 1.15, '#A855F7', 0.25, 0.85, '#F5D0FE');
          this.spawnRing(x, y, 0.98, '#D8B4FE', 0.3, 3.0, { fillAlpha: 0.16, additive: true });
          this.spawnRing(x, y, 1.28, '#38BDF8', 0.44, 2.0, { dashed: true, additive: true, delay: 0.04 });
        }

        const nArc = emitBurstFlash ? Math.max(1, cnt(3)) : 0;
        for (let i = 0; i < nArc; i++) {
          const ang = rand(0, Math.PI * 2);
          const dist = rand(0.55, 0.95);
          this.spawnArc(x, y, x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, '#E9D5FF', 2.2);
        }
        const n1 = cnt(11);
        for (let i = 0; i < n1; i++) {
          const ang = (Math.PI * 2 * i) / n1 + rand(-0.22, 0.22);
          const spd = rand(1.9, 3.9);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, rand(9, 15), 3, pick(COL_ELECTRO_BOLT), 1, rand(0.24, 0.46), 3.8, 'bolt', true, 0, ang, rand(-4, 4));
        }
        const n2 = cnt(7);
        for (let i = 0; i < n2; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(1.2, 3.2);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, rand(4, 7), 1, pick(COL_ELECTRO_ORB), 1, rand(0.3, 0.55), 2.8, 'circle', true);
        }
        break;
      }

      case 'superconduct': {
        if (emitBurstFlash) {
          this.spawnFlash(x, y, 1.32, '#60A5FA', 0.28, 0.85, '#EFF6FF');
          this.spawnRing(x, y, 1.25, '#93C5FD', 0.36, 3.4, { fillAlpha: 0.16, additive: true });
          this.spawnRing(x, y, 1.5, '#C084FC', 0.5, 2.2, { dashed: true, additive: true, delay: 0.05 });
        }

        const n1 = cnt(11);
        for (let i = 0; i < n1; i++) {
          const ang = (Math.PI * 2 * i) / n1 + rand(-0.2, 0.2);
          const spd = rand(1.9, 4.0);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, rand(6, 11), 2, pick(COL_SUPER_SHARD), 1, rand(0.38, 0.68), 2.6, 'shard', true, 0, rand(0, Math.PI * 2), rand(-8, 8));
        }
        const n2 = cnt(8);
        for (let i = 0; i < n2; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(2.2, 4.2);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, rand(8, 14), 2.5, pick(COL_SUPER_BOLT), 1, rand(0.24, 0.42), 3.6, 'bolt', true, 0, ang);
        }
        const n3 = emitBurstFlash ? cnt(6) : 0;
        for (let i = 0; i < n3; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(0.4, 1.3);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 0.25, rand(12, 18), rand(24, 34), pick(COL_SUPER_MIST), 0.55, rand(0.48, 0.82), 2.2, 'mist');
        }
        break;
      }

      case 'swirl': {
        const swirlCol = extraColor ?? '#34D399';
        if (emitBurstFlash) {
          this.spawnFlash(x, y, 1.5, swirlCol, 0.3, 0.72, '#ECFDF5');
          this.spawnRing(x, y, 1.3, '#34D399', 0.38, 3.0, { fillAlpha: 0.14, additive: true });
          this.spawnRing(x, y, 1.62, swirlCol, 0.52, 2.8, { dashed: true, additive: true, delay: 0.05 });
        }

        const tang = 0.58;
        const n1 = cnt(12);
        for (let i = 0; i < n1; i++) {
          const ang = (Math.PI * 2 * i) / n1;
          const spd = rand(2.2, 4.1);
          this.emitParticle(x, y, (Math.cos(ang) - Math.sin(ang) * tang) * spd * 0.78, (Math.sin(ang) + Math.cos(ang) * tang) * spd * 0.78, rand(7, 13), 2, i % 2 === 0 ? '#6EE7B7' : swirlCol, 1, rand(0.38, 0.65), 2.5, 'leaf', true, 0, ang + 0.6, rand(6, 11));
        }
        const n2 = cnt(8);
        for (let i = 0; i < n2; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(1.0, 2.8);
          const cPick = i % 3 === 0 ? swirlCol : i % 3 === 1 ? '#A7F3D0' : '#FFFFFF';
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, rand(4, 7), 1, cPick, 0.95, rand(0.42, 0.7), 2.4, 'diamond', true, 0, Math.PI / 4);
        }
        const n3 = emitBurstFlash ? cnt(6) : 0;
        for (let i = 0; i < n3; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(0.6, 1.5);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, rand(12, 18), rand(26, 36), i % 2 === 0 ? '#A7F3D0' : swirlCol, 0.42, rand(0.48, 0.8), 2.2, 'mist');
        }
        break;
      }

      case 'crystallize': {
        const gemCol = extraColor ?? '#FBBF24';
        if (emitBurstFlash) {
          this.spawnFlash(x, y, 1.08, '#F59E0B', 0.26, 0.8, '#FEF9C3');
          this.spawnRing(x, y, 0.95, '#FBBF24', 0.34, 3.0, { fillAlpha: 0.16, additive: true });
          this.spawnRing(x, y, 1.18, gemCol, 0.48, 2.0, { dashed: true, delay: 0.05 });
        }

        const n1 = cnt(11);
        for (let i = 0; i < n1; i++) {
          const ang = (Math.PI * 2 * i) / n1 + rand(-0.2, 0.2);
          const spd = rand(1.4, 3.1);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 0.95, rand(6, 11), 3, i % 3 === 0 ? gemCol : pick(COL_CRYSTAL_SHARD), 1, rand(0.45, 0.8), 1.7, 'crystal', true, 3.1, rand(0, Math.PI * 2), rand(-7, 7));
        }
        const n2 = cnt(8);
        for (let i = 0; i < n2; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(0.7, 2.1);
          this.emitParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 0.4, rand(3.5, 6), 0.8, '#FEF9C3', 1, rand(0.4, 0.72), 2.3, 'diamond', true, 0, Math.PI / 4);
        }
        break;
      }
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed = 2.2) {
    const capped = Math.min(count, 8);
    for (let i = 0; i < capped; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.75) * speed;
      this.emitParticle(
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        3 + Math.random() * 3.8,
        0.8,
        color,
        1,
        0.25 + Math.random() * 0.28,
        2.4,
        i % 3 === 0 ? 'diamond' : 'circle',
        false,
        0,
        Math.random() * Math.PI,
        (Math.random() - 0.5) * 6
      );
    }
  }

  private addText(x: number, y: number, text: string, color: string, scale = 0.9, isBold = false) {
    let t: FloatingText;
    if (this.texts.length >= MAX_TEXTS) {
      const idx = this.textRingIdx % this.texts.length;
      this.textRingIdx = (idx + 1) % MAX_TEXTS;
      t = this.texts[idx];
    } else {
      t = this.textPool.pop() ?? {
        uid: 0,
        x: 0,
        y: 0,
        vy: -0.68,
        text: '',
        color: '#FFFFFF',
        scale: 0.9,
        life: 0,
        maxLife: 0.72,
        isBold: false,
      };
      this.texts.push(t);
    }
    const maxLife = isBold ? 0.95 : 0.72;
    t.uid = this.nextUid();
    t.x = x;
    t.y = y;
    t.vy = -0.68;
    t.text = text;
    t.color = color;
    t.scale = scale;
    t.life = maxLife;
    t.maxLife = maxLife;
    t.isBold = isBold;
  }

  serializeSnapshot(): SerializedBattleState {
    return {
      version: 1,
      savedAt: Date.now(),
      stageId: this.stage.id,
      speed: this.speed,
      dp: this.dp,
      durability: this.durability,
      durabilityMax: this.durabilityMax,
      elapsed: this.elapsed,
      simTime: this.simTime,
      waveCurrent: this.waveCurrent,
      waveTotal: this.waveTotal,
      waveCountdown: this.waveCountdown,
      waveStartTimes: [...this.waveStartTimes],
      spawnQueue: this.spawnQueue.slice(this.spawnQueueHead).map((t) => ({ ...t })),
      totalEnemies: this.totalEnemies,
      kills: this.kills,
      reactionsCount: this.reactionsCount,
      shieldsBroken: this.shieldsBroken,
      damageTotal: this.damageTotal,
      reactionBreakdown: { ...this.reactionBreakdown },
      operators: this.operators.map((op) => ({ ...op, blockedIds: [...op.blockedIds] })),
      enemies: this.enemies.map((e) => ({
        ...e,
        auras: e.auras.map((a) => ({ ...a })),
        affixes: [...e.affixes],
      })),
      redeployCds: { ...this.redeployCds },
      isEndless: this.isEndless,
      score: this.score,
      endlessWaveIndex: this.endlessWaveIndex,
      endlessWaveActive: this.endlessWaveActive,
      endlessWaveSpawnedBanner: this.endlessWaveSpawnedBanner,
      activeWaveDefIsBoss: this.activeWaveDefIsBoss,
      activeWaveDefLabel: this.activeWaveDefLabel,
      buffCounts: { ...this.buffCounts },
      buffMods: { ...this.buffMods },
      pendingBuffChoiceIds: this.pendingBuffChoices ? this.pendingBuffChoices.map((b) => b.id) : null,
      tileCooldowns: Array.from(this.tileCooldowns.entries()),
      hazardTimer: this.hazardTimer,
      endlessLaneCursor: this.endlessLaneCursor,
      uidCounter: this.uidCounter,
      wasPaused: this.phase === 'PAUSED',
      committedReactions: this.committedReactions,
      committedShields: this.committedShields,
      reactionKills: { ...this.reactionKills },
      committedReactionKills: { ...this.committedReactionKills },
      eliteKills: this.eliteKills,
      arcaneCrystalsEarned: this.arcaneCrystalsEarned,
      tempBuffTimers: { ...this.tempBuffTimers },
      guaranteedEliteSpawned: this.guaranteedEliteSpawned,
    };
  }

  /**
   * Time-sliced buffered JSON serializer so in-game autosaves execute across multiple frames
   * (< 0.25ms per tick) without stalling rendering or triggering GC spikes.
   */
  createBufferedSnapshotStep(chunkSize = 14): () => string | null {
    const parts: string[] = [];
    const header = {
      version: 1,
      savedAt: Date.now(),
      stageId: this.stage.id,
      speed: this.speed,
      dp: this.dp,
      durability: this.durability,
      durabilityMax: this.durabilityMax,
      elapsed: this.elapsed,
      simTime: this.simTime,
      waveCurrent: this.waveCurrent,
      waveTotal: this.waveTotal,
      waveCountdown: this.waveCountdown,
      waveStartTimes: this.waveStartTimes.slice(),
      totalEnemies: this.totalEnemies,
      kills: this.kills,
      reactionsCount: this.reactionsCount,
      shieldsBroken: this.shieldsBroken,
      damageTotal: this.damageTotal,
      reactionBreakdown: { ...this.reactionBreakdown },
      redeployCds: { ...this.redeployCds },
      isEndless: this.isEndless,
      score: this.score,
      endlessWaveIndex: this.endlessWaveIndex,
      endlessWaveActive: this.endlessWaveActive,
      endlessWaveSpawnedBanner: this.endlessWaveSpawnedBanner,
      activeWaveDefIsBoss: this.activeWaveDefIsBoss,
      activeWaveDefLabel: this.activeWaveDefLabel,
      buffCounts: { ...this.buffCounts },
      buffMods: { ...this.buffMods },
      pendingBuffChoiceIds: this.pendingBuffChoices ? this.pendingBuffChoices.map((b) => b.id) : null,
      tileCooldowns: Array.from(this.tileCooldowns.entries()),
      hazardTimer: this.hazardTimer,
      endlessLaneCursor: this.endlessLaneCursor,
      uidCounter: this.uidCounter,
      wasPaused: this.phase === 'PAUSED',
      committedReactions: this.committedReactions,
      committedShields: this.committedShields,
      reactionKills: { ...this.reactionKills },
      committedReactionKills: { ...this.committedReactionKills },
      eliteKills: this.eliteKills,
      arcaneCrystalsEarned: this.arcaneCrystalsEarned,
      tempBuffTimers: { ...this.tempBuffTimers },
      guaranteedEliteSpawned: this.guaranteedEliteSpawned,
    };
    const headerJson = JSON.stringify(header);
    parts.push(headerJson.slice(0, -1));
    parts.push(',"spawnQueue":[');

    let stage: 'spawn' | 'ops' | 'enemies' | 'done' = 'spawn';
    let idx = this.spawnQueueHead;
    let first = true;

    return () => {
      let budget = chunkSize;
      while (budget > 0 && stage !== 'done') {
        if (stage === 'spawn') {
          if (idx >= this.spawnQueue.length) {
            parts.push('],"operators":[');
            stage = 'ops';
            idx = 0;
            first = true;
            continue;
          }
          if (!first) parts.push(',');
          first = false;
          parts.push(JSON.stringify(this.spawnQueue[idx++]));
          budget--;
        } else if (stage === 'ops') {
          if (idx >= this.operators.length) {
            parts.push('],"enemies":[');
            stage = 'enemies';
            idx = 0;
            first = true;
            continue;
          }
          if (!first) parts.push(',');
          first = false;
          parts.push(JSON.stringify(this.operators[idx++]));
          budget--;
        } else if (stage === 'enemies') {
          if (idx >= this.enemies.length) {
            parts.push(']}');
            stage = 'done';
            return parts.join('');
          }
          const e = this.enemies[idx++];
          if (e.hp <= 0) continue;
          if (!first) parts.push(',');
          first = false;
          parts.push(JSON.stringify(e));
          budget--;
        }
      }
      return null;
    };
  }

  restoreSnapshot(snap: SerializedBattleState): boolean {
    if (snap.stageId !== this.stage.id) return false;
    this.speed = snap.speed === 2 ? 2 : 1;
    this.dp = Number.isFinite(snap.dp) ? Math.min(MAX_DP, Math.max(0, snap.dp)) : this.stage.initialDp;
    this.durability = Math.max(1, snap.durability);
    this.durabilityMax = Math.max(this.durability, snap.durabilityMax || this.stage.baseDurability);
    this.elapsed = Number.isFinite(snap.elapsed) ? snap.elapsed : 0;
    this.simTime = Number.isFinite(snap.simTime) ? snap.simTime : 0;
    this.waveCurrent = snap.waveCurrent ?? 0;
    this.waveTotal = snap.waveTotal ?? (this.stage.isEndless ? 0 : this.stage.waves.length);
    this.waveCountdown = snap.waveCountdown ?? 0;
    this.waveStartTimes = Array.isArray(snap.waveStartTimes) ? [...snap.waveStartTimes] : [];
    this.spawnQueue = Array.isArray(snap.spawnQueue)
      ? snap.spawnQueue.filter((t) => t && Boolean(ENEMIES[t.enemyId])).map((t) => ({ ...t }))
      : [];
    this.spawnQueueHead = 0;
    this.totalEnemies = snap.totalEnemies ?? this.spawnQueue.length;
    this.kills = snap.kills ?? 0;
    this.reactionsCount = snap.reactionsCount ?? 0;
    this.shieldsBroken = snap.shieldsBroken ?? 0;
    this.committedReactions = snap.committedReactions ?? 0;
    this.committedShields = snap.committedShields ?? 0;
    this.reactionKills = snap.reactionKills ? { ...snap.reactionKills } : {};
    this.committedReactionKills = snap.committedReactionKills ? { ...snap.committedReactionKills } : {};
    this.reactionKillsDirty = false;
    this.damageTotal = snap.damageTotal ?? 0;
    this.reactionBreakdown = snap.reactionBreakdown ? { ...snap.reactionBreakdown } : {};
    const occupiedCells = new Set<number>();
    this.operators = Array.isArray(snap.operators)
      ? snap.operators
          .filter((op) => op && Boolean(OPERATOR_BY_ID[op.defId]))
          .map((op) => {
            const col = Math.max(0, Math.min(GRID_COLS - 1, op.col));
            let row = this.clampRow(op.row);
            // Resolve slot collisions if restoring a 6-lane desktop save onto a 5-lane mobile board
            if (occupiedCells.has(row * GRID_COLS + col)) {
              let found = false;
              for (let r = this.gridRows - 1; r >= 0 && !found; r--) {
                if (!occupiedCells.has(r * GRID_COLS + col)) {
                  row = r;
                  found = true;
                }
              }
            }
            occupiedCells.add(row * GRID_COLS + col);
            return {
              ...op,
              row,
              col,
              blockedIds: Array.isArray(op.blockedIds) ? [...op.blockedIds] : [],
            };
          })
      : [];
    this.opByUid.clear();
    for (const op of this.operators) this.opByUid.set(op.uid, op);
    this.releaseAllActiveToPools();
    if (Array.isArray(snap.enemies)) {
      for (const se of snap.enemies) {
        if (!se || !ENEMIES[se.defId] || se.hp <= 0) continue;
        const enemy = this.enemyPool.pop() ?? this.createBlankEnemy();
        enemy.uid = se.uid;
        enemy.defId = se.defId;
        enemy.row = this.clampRow(se.row);
        enemy.x = se.x;
        enemy.yOffset = se.yOffset;
        enemy.driftDir = se.driftDir ?? 0;
        enemy.hp = se.hp;
        enemy.maxHp = se.maxHp;
        enemy.shield = se.shield;
        enemy.maxShield = se.maxShield;
        enemy.shieldElement = se.shieldElement;
        enemy.baseDef = se.baseDef;
        enemy.baseRes = se.baseRes;
        enemy.speed = se.speed;
        enemy.atk = se.atk;
        enemy.atkInterval = se.atkInterval;
        enemy.atkCooldown = se.atkCooldown;
        enemy.specialCooldown = se.specialCooldown;
        enemy.auras.length = 0;
        if (Array.isArray(se.auras)) {
          for (const a of se.auras) enemy.auras.push({ ...a });
        }
        enemy.frozenLeft = se.frozenLeft;
        enemy.paralyzeLeft = se.paralyzeLeft;
        enemy.staggerLeft = se.staggerLeft;
        enemy.superconductLeft = se.superconductLeft;
        enemy.slowAfterFreezeLeft = se.slowAfterFreezeLeft;
        enemy.knockbackVel = se.knockbackVel;
        enemy.hitFlash = se.hitFlash;
        enemy.attackAnim = se.attackAnim;
        enemy.blockedByUid = se.blockedByUid;
        enemy.bossPhase = se.bossPhase;
        enemy.bossSummoned = se.bossSummoned;
        enemy.isSummon = se.isSummon;
        enemy.walkPhase = se.walkPhase;
        enemy.phaseLeft = se.phaseLeft ?? 0;
        enemy.phaseCooldown = se.phaseCooldown ?? 0;
        enemy.hasteLeft = se.hasteLeft ?? 0;
        enemy.affixes.length = 0;
        if (Array.isArray(se.affixes)) {
          for (const af of se.affixes) enemy.affixes.push(af);
        }
        enemy.affixTickTimer = se.affixTickTimer ?? 6.0;
        enemy.frenzyTriggered = Boolean(se.frenzyTriggered);
        this.enemies.push(enemy);
        this.enemyByUid.set(enemy.uid, enemy);
      }
    }
    this.rebuildSpatialGrid();
    this.redeployCds = snap.redeployCds ? { ...snap.redeployCds } : {};
    this.isEndless = Boolean(snap.isEndless);
    this.score = snap.score ?? 0;
    this.endlessWaveIndex = snap.endlessWaveIndex ?? 0;
    this.endlessWaveActive = Boolean(snap.endlessWaveActive);
    this.endlessWaveSpawnedBanner = Boolean(snap.endlessWaveSpawnedBanner);
    this.activeWaveDefIsBoss = Boolean(snap.activeWaveDefIsBoss);
    this.activeWaveDefLabel = snap.activeWaveDefLabel ?? '';
    this.buffCounts = snap.buffCounts ? { ...snap.buffCounts } : {};
    this.buffMods = { ...createDefaultBuffMods(), ...(snap.buffMods ?? {}) };
    this.pendingBuffChoices = Array.isArray(snap.pendingBuffChoiceIds)
      ? snap.pendingBuffChoiceIds.map((id) => ENDLESS_BUFF_BY_ID[id]).filter(Boolean)
      : null;
    if (this.pendingBuffChoices && this.pendingBuffChoices.length === 0) {
      this.pendingBuffChoices = null;
    }
    this.tileCooldowns = new Map(Array.isArray(snap.tileCooldowns) ? snap.tileCooldowns : []);
    this.hazardTimer = Number.isFinite(snap.hazardTimer) ? snap.hazardTimer : 0;
    this.endlessLaneCursor = snap.endlessLaneCursor ?? 0;
    this.eliteKills = snap.eliteKills ?? 0;
    this.arcaneCrystalsEarned = snap.arcaneCrystalsEarned ?? 0;
    this.tempBuffTimers = snap.tempBuffTimers ? { ...snap.tempBuffTimers } : {};
    this.guaranteedEliteSpawned = Boolean(snap.guaranteedEliteSpawned);
    this.uidCounter = Math.max(this.uidCounter, snap.uidCounter ?? 1);
    this.selectedOpUid = null;
    this.selectedEnemyUid = null;
    this.summary = null;
    this.recomputeSynergies(false);
    // Only stay paused if the player intentionally paused before saving
    this.phase = !this.pendingBuffChoices && snap.wasPaused ? 'PAUSED' : 'PLAYING';
    this.waveBanner = '已衔接战斗进度';
    this.waveBannerTimer = 2.0;
    return true;
  }

  getOperatorByUid(uid: number): ActiveOperator | undefined {
    return this.opByUid.get(uid);
  }

  getHudSnapshot(): HudSnapshot {
    const deployedDefIds: Record<string, number> = {};
    const deployedCounts: Record<string, number> = {};
    for (const op of this.operators) {
      deployedDefIds[op.defId] = op.uid;
      deployedCounts[op.defId] = (deployedCounts[op.defId] ?? 0) + 1;
    }

    const selOp = this.selectedOpUid !== null ? this.opByUid.get(this.selectedOpUid) ?? null : null;
    const selEn = this.selectedEnemyUid !== null ? this.enemyByUid.get(this.selectedEnemyUid) ?? null : null;
    const boss = this.enemies.find((e) => ENEMIES[e.defId].isBoss) ?? null;
    const selTile = selOp ? this.getTileFeature(selOp.row, selOp.col) : undefined;

    return {
      phase: this.phase,
      stageId: this.stage.id,
      isEndless: this.isEndless,
      score: this.score,
      dp: this.dp,
      dpMax: MAX_DP,
      dpRate: this.getDpRate(),
      durability: this.durability,
      durabilityMax: this.durabilityMax,
      waveCurrent: this.isEndless ? Math.max(1, this.endlessWaveIndex) : this.waveCurrent,
      waveTotal: this.waveTotal,
      waveCountdown: this.waveCountdown,
      waveBanner: this.waveBanner,
      enemiesRemaining: Math.max(0, this.spawnQueue.length - this.spawnQueueHead) + this.enemies.length,
      kills: this.kills,
      totalEnemies: this.totalEnemies,
      elapsedSeconds: this.elapsed,
      speed: this.speed,
      reactionsCount: this.reactionsCount,
      shieldsBroken: this.shieldsBroken,
      operatorCount: this.operators.length,
      eliteKills: this.eliteKills,
      arcaneCrystals: this.arcaneCrystalsEarned,
      endlessThreatMult: this.isEndless ? Math.round(this.getEndlessScaling().hpMult * 10) / 10 : undefined,
      activeTempBuffs: (['overdrive', 'arcane_surge', 'dp_flux'] as TempDropBuffId[])
        .filter((id) => (this.tempBuffTimers[id] ?? 0) > 0)
        .map((id) => ({
          id,
          remaining: this.tempBuffTimers[id] ?? 0,
          maxDuration: TEMP_DROP_BUFF_BY_ID[id].durationSec,
        })),
      activeBuffs: Object.entries(this.buffCounts).map(([id, count]) => ({ id, count })),
      pendingBuffChoices: this.pendingBuffChoices,
      redeployCds: { ...this.redeployCds },
      deployedDefIds,
      deployedCounts,
      hazardCountdown: this.stage.hazard ? Math.max(0, Math.ceil(this.hazardTimer)) : 0,
      hazardLabel: this.stage.hazard ? this.stage.hazard.label : null,
      synergies: { ...this.synergies },
      deployedQuickList: this.operators.map((o, idx) => {
        const d = OPERATOR_BY_ID[o.defId];
        return {
          uid: o.uid,
          defId: o.defId,
          name: d.name,
          label: this.getOperatorInstanceLabel(o),
          hotkey: idx < SKILL_HOTKEYS.length ? SKILL_HOTKEYS[idx] : null,
          skillName: d.skillName,
          element: d.element,
          skillCdLeft: o.skillCdLeft,
          skillCdMax: o.skillCdMax,
          skillActiveLeft: o.skillActiveLeft,
          hp: o.hp,
          maxHp: o.maxHp,
          refundDp: Math.floor(o.investedCost * RETREAT_REFUND_RATIO),
        };
      }),
      selectedOp: selOp
        ? {
            uid: selOp.uid,
            defId: selOp.defId,
            label: this.getOperatorInstanceLabel(selOp),
            hotkey: this.getOperatorHotkey(selOp.uid),
            row: selOp.row,
            col: selOp.col,
            level: selOp.level,
            hp: selOp.hp,
            maxHp: selOp.maxHp,
            shield: selOp.shield,
            atk: Math.round(
              selOp.atk *
                (selTile?.type === 'electro_conduit' ? 1.22 : 1) *
                ((this.tempBuffTimers.arcane_surge ?? 0) > 0 ? 1.3 : 1)
            ),
            def: selOp.def,
            res: selOp.res,
            atkSpeed:
              selOp.atkSpeed *
              (selTile?.type === 'electro_conduit' ? 1.15 : 1) *
              (selOp.chillLeft && selOp.chillLeft > 0 ? 0.75 : 1) *
              ((this.tempBuffTimers.overdrive ?? 0) > 0 ? 1.35 : 1),
            block: this.getEffectiveBlock(selOp),
            blockedCount: selOp.blockedIds.length,
            skillCdLeft: selOp.skillCdLeft,
            skillCdMax: selOp.skillCdMax,
            skillActiveLeft: selOp.skillActiveLeft,
            refundDp: Math.floor(selOp.investedCost * RETREAT_REFUND_RATIO),
            damageDealt: selOp.damageDealt,
            healingDone: selOp.healingDone,
            reactionsTriggered: selOp.reactionsTriggered,
            tileBonusLabel: selTile
              ? selTile.type === 'dp_crystal'
                ? '聚能晶簇（回费+0.6/s）'
                : selTile.type === 'cryo_glyph'
                ? '寒霜符文（冷缩+20%）'
                : selTile.type === 'electro_conduit'
                ? '雷导枢纽（攻+22%/速+15%）'
                : selTile.type === 'heal_spring'
                ? '潮汐涌泉（45生命/s）'
                : TILE_FEATURE_META[selTile.type].name
              : null,
            chilled: Boolean(selOp.chillLeft && selOp.chillLeft > 0),
            envStatus: this.getOperatorEnvStatus(selOp),
          }
        : null,
      chapterEnvRule: this.getChapterEnvRule(),
      selectedEnemy: selEn
        ? {
            uid: selEn.uid,
            defId: selEn.defId,
            name: ENEMIES[selEn.defId].name,
            category: ENEMIES[selEn.defId].category,
            element: ENEMIES[selEn.defId].element,
            isFlying: Boolean(ENEMIES[selEn.defId].isFlying),
            skillName: ENEMIES[selEn.defId].skillName,
            skillDesc: ENEMIES[selEn.defId].skillDesc,
            hp: selEn.hp,
            maxHp: selEn.maxHp,
            shield: selEn.shield,
            maxShield: selEn.maxShield,
            def: Math.round(selEn.superconductLeft > 0 ? selEn.baseDef * 0.7 : selEn.baseDef),
            res: selEn.baseRes,
            speed: selEn.speed,
            auras: selEn.auras.map((a) => ({ element: a.element, remaining: a.remaining })),
            frozen: selEn.frozenLeft > 0,
            superconduct: selEn.superconductLeft > 0,
            bossPhase: selEn.bossPhase,
            affixes: [...selEn.affixes],
            frenzyTriggered: selEn.frenzyTriggered,
          }
        : null,
      bossBar: boss
        ? {
            name: ENEMIES[boss.defId].name,
            hp: boss.hp,
            maxHp: boss.maxHp,
            shield: boss.shield,
            maxShield: boss.maxShield,
            phase: boss.bossPhase,
            auras: boss.auras.map((a) => a.element),
          }
        : null,
      summary: this.summary,
    };
  }
}

function createDefaultBuffMods(): EndlessBuffModifiers {
  return {
    atkMult: 1,
    hpMult: 1,
    defResMult: 1,
    atkSpeedMult: 1,
    dpRateBonus: 0,
    skillCdMult: 1,
    reactionDmgMult: 1,
    pyroMagicMult: 1,
    cryoHydroMult: 1,
    electroMult: 1,
    critRateBonus: 0,
    killDpBonus: 0,
    freezeBonusSec: 0,
    overloadShredMult: 1,
  };
}
