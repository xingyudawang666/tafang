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
  TILE_FEATURE_META,
  computeActiveSynergies,
  generateEndlessWave,
  getScaledOperatorStats,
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
  SerializedBattleState,
  SerializedSpawnTask,
  StageDef,
  TileFeatureDef,
} from './types';

const MAX_PARTICLES = 120;
const MAX_RINGS = 16;
const MAX_FLASHES = 10;
const MAX_ARCS = 14;
const MAX_TEXTS = 28;
const MAX_PROJECTILES = 60;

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
  damageTotal = 0;
  reactionBreakdown: Partial<Record<ReactionId, number>> = {};

  operators: ActiveOperator[] = [];
  enemies: ActiveEnemy[] = [];
  projectiles: Projectile[] = [];
  arcs: LightningArc[] = [];
  rings: RingEffect[] = [];
  flashes: ReactionFlash[] = [];
  particles: Particle[] = [];
  texts: FloatingText[] = [];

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

  private uidCounter = 1;
  private summary: BattleSummary | null = null;
  private onFinish?: (summary: BattleSummary) => void;

  constructor(stage: StageDef, operatorLevels: Record<string, number>, onFinish?: (summary: BattleSummary) => void) {
    this.stage = stage;
    this.operatorLevels = operatorLevels;
    this.onFinish = onFinish;
    this.reset();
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
    this.damageTotal = 0;
    this.reactionBreakdown = {};
    this.operators = [];
    this.enemies = [];
    this.projectiles = [];
    this.arcs = [];
    this.rings = [];
    this.flashes = [];
    this.particles = [];
    this.texts = [];
    this.redeployCds = {};
    this.selectedOpUid = null;
    this.selectedEnemyUid = null;
    this.screenShake = 0;
    this.baseHitFlash = 0;
    this.summary = null;
    this.tileCooldowns.clear();
    this.hazardTimer = this.stage.hazard ? this.stage.hazard.interval : 0;

    // Build flat spawn timeline from stage wave definitions (or queue wave 1 for Endless)
    this.spawnQueue = [];
    this.waveStartTimes = [];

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
                ? entry.lane
                : this.stage.activeLanes[laneCursor++ % this.stage.activeLanes.length];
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

    for (const entry of wave.entries) {
      let entryT = startAt;
      for (let i = 0; i < entry.count; i++) {
        const lane =
          entry.lane !== undefined
            ? entry.lane
            : this.stage.activeLanes[this.endlessLaneCursor++ % this.stage.activeLanes.length];
        this.spawnQueue.push({
          waveNumber: wave.waveNumber,
          timeAt: entryT,
          enemyId: entry.enemyId,
          lane,
        });
        entryT += entry.interval;
      }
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
        this.spawnRing(tx, anchor ? anchor.row + 0.5 : GRID_ROWS / 2, 1.35, '#FACC15', 0.55, 3, {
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

  retreatOperatorBySlot(slotIndex: number): boolean {
    const op = this.operators[slotIndex];
    if (!op) return false;
    return this.retreatOperator(op.uid);
  }

  getDpRate(): number {
    let bonus = this.buffMods.dpRateBonus + this.synergies.dpRateFlat;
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
    if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return { ok: false, reason: '超出战场' };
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
    this.operators.splice(idx, 1);
    this.recomputeSynergies(false);
    if (this.selectedOpUid === uid) this.selectedOpUid = null;
    sound.playRetreat();
    return true;
  }

  triggerSkill(uid: number): boolean {
    const op = this.operators.find((o) => o.uid === uid);
    if (!op) return false;
    const def = OPERATOR_BY_ID[op.defId];
    if (op.skillCdLeft > 0 || op.skillActiveLeft > 0) return false;

    sound.playSkill();
    op.skillCdLeft = op.skillCdMax;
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
        for (const e of [...this.enemies]) {
          if (e.row === op.row && e.x >= -0.25 && e.x <= GRID_COLS + 0.25) {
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
        const targets = this.enemies
          .filter((e) => e.row === op.row && e.x >= -0.25 && e.x <= GRID_COLS + 0.25)
          .sort((a, b) => a.x - b.x)
          .slice(0, 4);
        if (targets.length === 0) {
          this.spawnArc(0.2, op.row + 0.5, GRID_COLS - 0.2, op.row + 0.5, '#C084FC', 3);
        } else {
          let prevX = op.col + 0.55;
          let prevY = op.row + 0.5;
          for (const t of targets) {
            this.spawnArc(prevX, prevY, t.x, t.row + 0.5, '#D8B4FE', 3.5);
            this.applyHitToEnemy(t, op.atk * 1.85, 'magic', 'electro', op);
            prevX = t.x;
            prevY = t.row + 0.5;
          }
        }
        break;
      }
      case 'canglan': {
        const allies = this.operators.filter(
          (a) => Math.abs(a.row - op.row) <= 1 && Math.abs(a.col - op.col) <= 1
        );
        for (const ally of allies) {
          const heal = Math.round(op.atk * 3.0);
          const before = ally.hp;
          ally.hp = Math.min(ally.maxHp, ally.hp + heal);
          op.healingDone += ally.hp - before;
          this.addText(ally.col + 0.5, ally.row + 0.2, `+${heal}`, '#6EE7B7', 0.95, true);
          this.spawnBurst(ally.col + 0.5, ally.row + 0.5, '#38BDF8', 6, 1.4);
        }
        for (const e of [...this.enemies]) {
          if (Math.abs(e.row - op.row) <= 1 && e.x >= op.col - 1.0 && e.x <= op.col + 2.0) {
            this.applyAuraOrReaction(e, 'hydro', op.atk * 0.6, op);
          }
        }
        this.spawnRing(op.col + 0.5, op.row + 0.5, 1.65, '#38BDF8', 0.5, 3);
        sound.playHeal();
        break;
      }
      case 'jifeng': {
        const hits = this.enemies.filter(
          (e) => e.row === op.row && e.x >= op.col - 0.3 && e.x <= op.col + 2.6
        );
        this.spawnRing(op.col + 1.0, op.row + 0.5, 1.45, '#34D399', 0.4, 3);
        for (const e of hits) {
          this.applyHitToEnemy(e, op.atk * 1.6, 'magic', 'anemo', op);
          const defE = ENEMIES[e.defId];
          const force = 2.8 * (1 - defE.knockbackResist);
          if (force > 0.2) {
            e.knockbackVel = Math.max(e.knockbackVel, force);
            if (e.blockedByUid !== null) {
              e.blockedByUid = null;
            }
          }
        }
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
    for (const e of [...this.enemies]) {
      const dist = Math.hypot(e.x - (op.col + 0.5), e.row - op.row);
      if (dist <= 1.35) {
        this.applyHitToEnemy(e, op.atk * multiplier, 'physical', 'physical', op);
      }
    }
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

    while (this.spawnQueue.length > 0 && this.spawnQueue[0].timeAt <= this.simTime) {
      const task = this.spawnQueue.shift()!;
      const customX = task.spawnCol !== undefined ? task.spawnCol + 0.5 : undefined;
      this.spawnEnemy(task.enemyId, task.lane, customX);
      if (task.spawnCol !== undefined) {
        this.spawnRing(task.spawnCol + 0.5, task.lane + 0.5, 0.95, '#E879F9', 0.45, 3);
        this.addText(task.spawnCol + 0.5, task.lane + 0.15, '暗门突袭!', '#F0ABFC', 0.85, true);
      }
    }

    // 3b. Interactive battlefield tiles & stage environmental hazards
    this.updateTileFeatures(dt);
    this.updateStageHazard(dt);

    // 4. Update blocking relationships
    this.updateBlocking();

    // 5. Update operators
    this.updateOperators(dt);

    // 6. Update enemies
    this.updateEnemies(dt);

    // 7. Update projectiles
    this.updateProjectiles(dt);

    // 8. Update visual effects
    this.updateEffects(dt);

    // 9. Victory / Defeat / Endless Wave Clear checks
    if (this.durability <= 0) {
      this.durability = 0;
      this.finishBattle(false);
    } else if (this.spawnQueue.length === 0 && this.enemies.length === 0 && this.durability > 0) {
      if (this.isEndless) {
        if (this.endlessWaveActive) {
          this.endlessWaveActive = false;
          const bonus = 500 * Math.max(1, this.endlessWaveIndex);
          this.score += bonus;
          sound.playVictory();
          this.pendingBuffChoices = rollEndlessBuffChoices(this.endlessWaveIndex);
        }
      } else {
        this.finishBattle(true);
      }
    }
  }

  private getEndlessScaling() {
    if (!this.isEndless) return { hpMult: 1, atkMult: 1, shieldMult: 1 };
    const w = Math.max(1, this.endlessWaveIndex);
    return {
      hpMult: 1 + (w - 1) * 0.14 + Math.max(0, w - 8) * 0.06,
      atkMult: 1 + (w - 1) * 0.075,
      shieldMult: 1 + (w - 1) * 0.1,
    };
  }

  private spawnEnemy(enemyId: EnemyArchetype, lane: number, customX?: number, isSummon = false) {
    const def = ENEMIES[enemyId];
    const scale = this.getEndlessScaling();
    const maxHp = Math.round(def.hp * scale.hpMult);
    const maxShield = Math.round(def.shield * scale.shieldMult);
    const enemy: ActiveEnemy = {
      uid: this.nextUid(),
      defId: enemyId,
      row: Math.max(0, Math.min(GRID_ROWS - 1, lane)),
      x: customX ?? GRID_COLS + 0.45,
      yOffset: def.isBoss ? 0 : (Math.random() - 0.5) * 0.2,
      driftDir: def.isFlying || def.id === 'runner' || def.id === 'wraith' ? (Math.random() < 0.5 ? 1 : -1) : 0,
      hp: maxHp,
      maxHp,
      shield: maxShield,
      maxShield,
      shieldElement: def.shieldElement,
      baseDef: def.def,
      baseRes: def.res,
      speed: def.speed,
      atk: Math.round(def.atk * scale.atkMult),
      atkInterval: def.atkInterval,
      atkCooldown: 0.4,
      specialCooldown:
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
          : 4.0,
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
      isSummon,
      walkPhase: Math.random() * Math.PI * 2,
      phaseLeft: 0,
      phaseCooldown: def.id === 'wraith' ? 2.4 : 0,
      hasteLeft: 0,
    };
    if (def.id === 'splitter' || def.id === 'hydro_siren') {
      this.attachAura(enemy, 'hydro', 80, 1.5);
    } else if (def.id === 'pyro_imp' || def.id === 'ember_knight' || def.id === 'boss_starforge') {
      this.attachAura(enemy, 'pyro', 85, 1.5);
    } else if (def.id === 'anemo_harpy') {
      this.attachAura(enemy, 'anemo', 75, 1.0);
    } else if (def.id === 'geo_sentinel') {
      this.attachAura(enemy, 'geo', 80, 2.0);
    }
    this.enemies.push(enemy);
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
    }
  }

  private updateTileFeatures(dt: number) {
    const features = this.stage.tileFeatures;
    if (!features || features.length === 0) return;

    for (const tf of features) {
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
          const hit = this.enemies.filter((e) => Math.hypot(e.x - cx, e.row - tf.row) <= 0.85);
          if (hit.length > 0) {
            cd = 3.8;
            this.spawnRing(cx, cy, 0.85, '#34D399', 0.4, 2);
            for (const e of hit) {
              this.applyAuraOrReaction(e, 'hydro', 95);
            }
          } else {
            cd = 0.25;
          }
        }
      } else if (tf.type === 'pyro_vent') {
        if (cd <= 0) {
          const hit = this.enemies.filter((e) => Math.hypot(e.x - cx, e.row - tf.row) <= 0.9);
          if (hit.length > 0) {
            cd = 4.2;
            this.spawnRing(cx, cy, 0.95, '#F97316', 0.4, 2.5);
            this.spawnBurst(cx, cy, '#FB923C', 8, 2.2);
            for (const e of hit) {
              this.dealRawEnemyDamage(e, 110, 'magic', '#FDBA74', false);
              if (e.hp > 0) this.applyAuraOrReaction(e, 'pyro', 110);
            }
          } else {
            cd = 0.25;
          }
        }
      } else if (tf.type === 'cryo_glyph') {
        if (cd <= 0) {
          const hit = this.enemies.filter((e) => Math.hypot(e.x - cx, e.row - tf.row) <= 0.9);
          if (hit.length > 0) {
            cd = 3.6;
            this.spawnRing(cx, cy, 0.9, '#67E8F9', 0.4, 2.5);
            for (const e of hit) {
              e.slowAfterFreezeLeft = Math.max(e.slowAfterFreezeLeft, 2.0);
              this.applyAuraOrReaction(e, 'cryo', 95);
            }
          } else {
            cd = 0.25;
          }
        }
      } else if (tf.type === 'electro_conduit') {
        if (cd <= 0) {
          const hit = this.enemies.filter((e) => Math.hypot(e.x - cx, e.row - tf.row) <= 1.2);
          if (hit.length > 0) {
            cd = 3.8;
            const target = hit[0];
            this.spawnArc(cx, cy, target.x, target.row + 0.5, '#C084FC', 2.5);
            this.dealRawEnemyDamage(target, 90, 'magic', '#E9D5FF', false);
            if (target.hp > 0) this.applyAuraOrReaction(target, 'electro', 105);
          } else {
            cd = 0.25;
          }
        }
      } else if (tf.type === 'hazard_mine') {
        if (cd <= 0) {
          const trigger = this.enemies.find(
            (e) => !ENEMIES[e.defId].isFlying && Math.hypot(e.x - cx, e.row - tf.row) <= 0.62
          );
          if (trigger) {
            cd = 10.0;
            this.screenShake = Math.max(this.screenShake, 7);
            this.spawnReactionExplosion('overload', cx, cy);
            this.addText(cx, cy - 0.25, '雷区引爆!', '#FCA5A5', 0.95, true);
            sound.playReaction('overload');
            for (const e of [...this.enemies]) {
              if (!ENEMIES[e.defId].isFlying && Math.hypot(e.x - cx, e.row - tf.row) <= 1.3) {
                e.staggerLeft = Math.max(e.staggerLeft, 0.7);
                if (e.phaseLeft && e.phaseLeft > 0) e.phaseLeft = 0;
                this.dealRawEnemyDamage(e, 260, 'magic', '#FCA5A5', true);
              }
            }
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
      const lane = Math.floor(Math.random() * GRID_ROWS);
      this.waveBanner = `环境机制 · ${hazard.label}扫过 L${lane + 1} 通道`;
      this.waveBannerTimer = 2.6;
      this.spawnRing(4.0, lane + 0.5, 4.0, '#F97316', 0.65, 3);
      for (const e of [...this.enemies]) {
        if (e.row === lane) {
          this.dealRawEnemyDamage(e, 140, 'magic', '#FDBA74', false);
          if (e.hp > 0) this.applyAuraOrReaction(e, 'pyro', 120);
        }
      }
    } else if (hazard.type === 'frost_snap') {
      this.waveBanner = `环境机制 · ${hazard.label}降临全场`;
      this.waveBannerTimer = 2.6;
      this.spawnRing(4.0, GRID_ROWS / 2, 5.2, '#67E8F9', 0.7, 3);
      for (const e of [...this.enemies]) {
        e.slowAfterFreezeLeft = Math.max(e.slowAfterFreezeLeft, 2.5);
        this.applyAuraOrReaction(e, 'cryo', 100);
      }
    } else if (hazard.type === 'ion_surge') {
      this.dp = Math.min(MAX_DP, this.dp + 8);
      this.waveBanner = `环境机制 · ${hazard.label}（费用 +8 & 雷击）`;
      this.waveBannerTimer = 2.6;
      const targets = [...this.enemies].sort((a, b) => a.x - b.x).slice(0, 4);
      for (const e of targets) {
        this.spawnArc(e.x, 0.1, e.x, e.row + 0.5, '#C084FC', 3);
        this.dealRawEnemyDamage(e, 130, 'magic', '#E9D5FF', false);
        if (e.hp > 0) this.applyAuraOrReaction(e, 'electro', 120);
      }
    } else if (hazard.type === 'meteor_rain') {
      this.waveBanner = `环境机制 · 星陨火雨轰击战场`;
      this.waveBannerTimer = 2.6;
      this.screenShake = Math.max(this.screenShake, 7);
      const targets = [...this.enemies].sort(() => Math.random() - 0.5).slice(0, 3);
      if (targets.length > 0) {
        for (const e of targets) {
          this.spawnReactionExplosion('overload', e.x, e.row + 0.5);
          this.dealRawEnemyDamage(e, 180, 'magic', '#FDBA74', true);
          if (e.hp > 0) this.applyAuraOrReaction(e, 'pyro', 130);
        }
      } else {
        for (let m = 0; m < 3; m++) {
          const rx = 1.5 + Math.random() * (GRID_COLS - 3);
          const ry = Math.floor(Math.random() * GRID_ROWS) + 0.5;
          this.spawnReactionExplosion('overload', rx, ry);
        }
      }
    }
  }

  private updateBlocking() {
    // Clear stale block counts
    const blockedCount = new Map<number, number[]>();
    for (const op of this.operators) {
      blockedCount.set(op.uid, []);
    }

    // Validate existing blocks
    for (const e of this.enemies) {
      if (e.blockedByUid !== null) {
        const blocker = this.operators.find((o) => o.uid === e.blockedByUid);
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

    // Assign unblocked enemies to operators with spare block capacity (sort in-place by x)
    if (this.enemies.length > 1) {
      this.enemies.sort((a, b) => a.x - b.x);
    }
    for (const e of this.enemies) {
      if (e.blockedByUid !== null) continue;
      if (e.knockbackVel > 0.4) continue;
      if (e.phaseLeft && e.phaseLeft > 0) continue; // wraith phasing bypasses block
      const eDef = ENEMIES[e.defId];
      if (eDef.isFlying) continue; // flying monsters cannot be blocked
      for (const op of this.operators) {
        if (op.row !== e.row) continue;
        const list = blockedCount.get(op.uid)!;
        const cap = this.getEffectiveBlock(op);
        if (list.length >= cap) continue;
        const dist = e.x - (op.col + 0.55);
        if (dist >= -0.35 && dist <= (eDef.isBoss ? 0.8 : 0.48)) {
          e.blockedByUid = op.uid;
          list.push(e.uid);
          break;
        }
      }
    }

    for (const op of this.operators) {
      op.blockedIds = blockedCount.get(op.uid) ?? [];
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
          this.operators.splice(i, 1);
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
            for (const e of [...this.enemies]) {
              if (e.row === op.row && e.x >= -0.25 && e.x <= GRID_COLS + 0.25) {
                this.applyHitToEnemy(e, op.atk * 0.95, 'magic', 'pyro', op);
              }
            }
          }
        }
      }

      const electroSpd = tileType === 'electro_conduit' ? 1.15 : 1.0;
      const chillSpd = op.chillLeft && op.chillLeft > 0 ? 0.75 : 1.0;
      const spdMult = (op.defId === 'fengren' && op.skillActiveLeft > 0 ? 1.25 : 1.0) * electroSpd * chillSpd;
      op.atkCooldown -= dt * spdMult;
      const effAtk = tileType === 'electro_conduit' ? Math.round(op.atk * 1.22) : op.atk;

      if (op.atkCooldown <= 0) {
        if (def.isHealer) {
          // Heal lowest HP ratio ally inside 3x3 neighborhood
          const allies = this.operators
            .filter((a) => Math.abs(a.row - op.row) <= 1 && Math.abs(a.col - op.col) <= 1 && a.hp < a.maxHp)
            .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
          if (allies.length > 0) {
            const target = allies[0];
            op.atkCooldown = 1 / op.atkSpeed;
            op.attackAnim = 1;
            const healAmt = Math.round(op.atk * (target.hp / target.maxHp < 0.5 ? 1.35 : 1.05));
            const before = target.hp;
            target.hp = Math.min(target.maxHp, target.hp + healAmt);
            op.healingDone += target.hp - before;
            this.projectiles.push({
              uid: this.nextUid(),
              kind: 'heal_orb',
              fromX: op.col + 0.5,
              fromY: op.row + 0.5,
              x: op.col + 0.5,
              y: op.row + 0.5,
              targetX: target.col + 0.5,
              targetY: target.row + 0.5,
              targetUid: target.uid,
              targetSide: 'operator',
              speed: 7.5,
              color: '#38BDF8',
              radius: 5,
              damage: 0,
              damageType: 'magic',
              element: 'hydro',
              sourceOpUid: op.uid,
              life: 0.6,
            });
            sound.playHeal();
            this.addText(target.col + 0.5, target.row + 0.25, `+${healAmt}`, '#6EE7B7', 0.8);
          } else {
            // If everyone is full HP, splash light Hydro aura to closest enemy in 3x3
            const nearby = this.enemies.find(
              (e) => Math.abs(e.row - op.row) <= 1 && e.x >= op.col - 0.6 && e.x <= op.col + 1.8
            );
            if (nearby) {
              op.atkCooldown = 1 / op.atkSpeed;
              op.attackAnim = 1;
              this.projectiles.push({
                uid: this.nextUid(),
                kind: 'hydro_wave',
                fromX: op.col + 0.5,
                fromY: op.row + 0.5,
                x: op.col + 0.5,
                y: op.row + 0.5,
                targetX: nearby.x,
                targetY: nearby.row + 0.5,
                targetUid: nearby.uid,
                targetSide: 'enemy',
                speed: 7.2,
                color: '#38BDF8',
                radius: 5.5,
                damage: op.atk * 0.65,
                damageType: 'magic',
                element: 'hydro',
                sourceOpUid: op.uid,
                life: 0.7,
              });
            }
          }
        } else if (def.rangeType === 'around1') {
          // Melee AoE strike hitting ALL enemies within the surrounding 1-tile (3x3) area
          const inRange = this.enemies.filter(
            (e) =>
              Math.abs(e.row - op.row) <= 1 &&
              e.x >= op.col - 1.08 &&
              e.x <= op.col + 2.08
          );
          if (inRange.length > 0) {
            const primary = inRange.sort((a, b) => a.x - b.x)[0];
            op.hasTarget = true;
            op.targetX = primary.x;
            op.targetY = primary.row + 0.5;
            op.atkCooldown = 1 / op.atkSpeed;
            op.attackAnim = 1;

            const strikeColor = ELEMENT_META[def.element].color;
            this.spawnRing(op.col + 0.5, op.row + 0.5, 1.42, strikeColor, 0.28, 2.4, {
              additive: true,
            });
            let bursts = 0;
            for (const e of [...inRange]) {
              this.applyHitToEnemy(e, effAtk, def.damageType, def.element, op);
              if (bursts < 4) {
                this.spawnBurst(e.x, e.row + 0.5, strikeColor, 3, 1.5);
                bursts++;
              }
            }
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

          let target = this.enemies
            .filter((e) => e.row === op.row && op.blockedIds.includes(e.uid))
            .sort((a, b) => a.x - b.x)[0];

          if (!target) {
            target = this.enemies
              .filter((e) => e.row === op.row && e.x >= minCol && e.x <= maxCol)
              .sort((a, b) => a.x - b.x)[0];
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
            this.projectiles.push({
              uid: this.nextUid(),
              kind: projKind,
              fromX: op.col + 0.65,
              fromY: op.row + 0.45,
              x: op.col + 0.65,
              y: op.row + 0.45,
              targetX: target.x,
              targetY: target.row + 0.5,
              targetUid: target.uid,
              targetSide: 'enemy',
              speed: def.element === 'electro' ? 13 : 8.5,
              color: ELEMENT_META[def.element].color,
              radius: def.element === 'pyro' ? 7 : 5.5,
              damage: effAtk,
              damageType: def.damageType,
              element: def.element,
              splashRadius: def.id === 'chiyan' ? 0.45 : undefined,
              sourceOpUid: op.uid,
              life: 1.0,
            });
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
        this.enemies.splice(i, 1);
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
        this.enemies.splice(i, 1);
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
          for (let lane = 0; lane < GRID_ROWS; lane++) {
            const mx = Math.max(1.5, e.x - 1.6 - lane * 0.4);
            this.spawnReactionExplosion('overload', mx, lane + 0.5);
            for (const op of [...this.operators]) {
              if (Math.hypot(op.col + 0.5 - mx, op.row - lane) <= 1.2) {
                this.applyHitToOperator(op, Math.round(e.atk * 0.72), 'magic');
              }
            }
          }
          this.spawnEnemy('ember_knight', e.row, Math.min(GRID_COLS + 0.2, e.x + 1.0), true);
          this.spawnEnemy('pyro_imp', Math.max(0, e.row - 1), Math.min(GRID_COLS + 0.2, e.x + 0.8), true);
          this.spawnEnemy('geo_sentinel', Math.min(GRID_ROWS - 1, e.row + 1), Math.min(GRID_COLS + 0.2, e.x + 0.9), true);
        } else if (def.id === 'boss_tempest') {
          const p2Shield = Math.round(2800 * shieldScale);
          e.shield = p2Shield;
          e.maxShield = p2Shield;
          e.shieldElement = 'electro';
          this.waveBanner = '雷暴主宰狂潮 · 雷盾展开并召唤暗影增援!';
          this.waveBannerTimer = 4.2;
          this.spawnRing(e.x, e.row + 0.5, 2.5, '#C084FC', 0.75, 5);
          this.spawnBurst(e.x, e.row + 0.5, '#E9D5FF', 26, 4.0);
          for (let lane = 0; lane < GRID_ROWS; lane++) {
            this.spawnArc(e.x, e.row + 0.5, 0.5, lane + 0.5, '#C084FC', 3.2);
          }
          this.spawnEnemy('storm_weaver', e.row, Math.min(GRID_COLS + 0.2, e.x + 1.1), true);
          this.spawnEnemy('wraith', Math.max(0, e.row - 1), Math.min(GRID_COLS + 0.2, e.x + 0.8), true);
          this.spawnEnemy('wraith', Math.min(GRID_ROWS - 1, e.row + 1), Math.min(GRID_COLS + 0.2, e.x + 0.8), true);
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
          this.spawnEnemy('grunt', Math.min(GRID_ROWS - 1, e.row + 1), Math.min(GRID_COLS + 0.2, e.x + 0.9), true);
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

      // Enemy special abilities
      if (!immobilized && def.id === 'healer') {
        e.specialCooldown -= dt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 2.6;
          const injured = this.enemies.filter(
            (other) => other.uid !== e.uid && other.hp < other.maxHp && Math.hypot(other.x - e.x, other.row - e.row) <= 2.1
          );
          if (injured.length > 0) {
            this.spawnRing(e.x, e.row + 0.5, 1.35, '#2DD4BF', 0.4, 2);
            for (const other of injured) {
              const heal = Math.round(other.maxHp * 0.14);
              other.hp = Math.min(other.maxHp, other.hp + heal);
              this.addText(other.x, other.row + 0.25, `+${heal}`, '#5EEAD4', 0.72);
            }
          }
        }
      } else if (!immobilized && def.id === 'hydro_siren') {
        e.specialCooldown -= dt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 4.5;
          const allies = this.enemies.filter((other) => Math.hypot(other.x - e.x, other.row - e.row) <= 2.4);
          if (allies.length > 0) {
            this.spawnRing(e.x, e.row + 0.5, 1.75, '#38BDF8', 0.48, 2.5);
            for (const other of allies) {
              other.slowAfterFreezeLeft = 0;
              other.paralyzeLeft = 0;
              const heal = Math.round(other.maxHp * 0.18);
              other.hp = Math.min(other.maxHp, other.hp + heal);
              this.addText(other.x, other.row + 0.22, `净流 +${heal}`, '#7DD3FC', 0.72);
            }
          }
        }
      } else if (!immobilized && def.id === 'anemo_harpy') {
        e.specialCooldown -= dt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 4.6;
          this.spawnRing(e.x, e.row + 0.5, 1.65, '#34D399', 0.45, 2.4);
          for (const other of this.enemies) {
            if (Math.hypot(other.x - e.x, other.row - e.row) <= 2.2) {
              other.hasteLeft = Math.max(other.hasteLeft ?? 0, 3.0);
              this.addText(other.x, other.row + 0.2, '疾风', '#6EE7B7', 0.72);
            }
          }
        }
      } else if (!immobilized && def.id === 'geo_sentinel') {
        e.specialCooldown -= dt;
        if (e.specialCooldown <= 0) {
          e.specialCooldown = 5.4;
          const shieldAmt = Math.round(260 * this.getEndlessScaling().shieldMult);
          const targets = [
            e,
            ...this.enemies
              .filter((other) => other.uid !== e.uid && Math.hypot(other.x - e.x, other.row - e.row) <= 2.2)
              .slice(0, 1),
          ];
          this.spawnRing(e.x, e.row + 0.5, 1.55, '#FBBF24', 0.48, 2.6);
          for (const other of targets) {
            other.maxShield = Math.max(other.maxShield, shieldAmt * 2);
            other.shield = Math.min(other.maxShield, other.shield + shieldAmt);
            other.shieldElement = 'geo';
            this.addText(other.x, other.row + 0.22, `岩壁 +${shieldAmt}`, '#FCD34D', 0.72);
          }
        }
      } else if (!immobilized && def.id === 'pyro_imp' && e.specialCooldown > 0) {
        e.specialCooldown -= dt;
      }

      // Check attack target (blocked operator OR ranged target)
      let attackTarget: ActiveOperator | null = null;
      if (e.blockedByUid !== null) {
        attackTarget = this.operators.find((o) => o.uid === e.blockedByUid) ?? null;
      } else if (def.rangeTiles > 0.8 && e.x <= GRID_COLS - 0.1) {
        // Ranged enemy (caster / boss) finds closest operator in front
        const candidates = this.operators
          .filter(
            (o) =>
              o.row === e.row &&
              o.col + 0.5 <= e.x &&
              e.x - (o.col + 0.5) <= def.rangeTiles
          )
          .sort((a, b) => b.col - a.col);
        if (candidates.length > 0) {
          attackTarget = candidates[0];
        } else if (def.isBoss) {
          // Boss can hit adjacent lane operators within distance
          const near = this.operators
            .filter((o) => Math.hypot(e.x - (o.col + 0.5), e.row - o.row) <= def.rangeTiles + 0.35)
            .sort((a, b) => a.hp - b.hp);
          if (near.length > 0) attackTarget = near[0];
        }
      }

      if (attackTarget && !immobilized) {
        e.atkCooldown -= dt;
        if (e.atkCooldown <= 0) {
          const enragedSpeed = def.isBoss && e.bossPhase === 2 ? 0.8 : 1.0;
          e.atkCooldown = e.atkInterval * enragedSpeed;
          e.attackAnim = 1;

          if (def.id === 'bomber') {
            // Detonate immediately on blocking operator contact
            this.triggerBomberExplosion(e);
            if (this.selectedEnemyUid === e.uid) this.selectedEnemyUid = null;
            e.hp = 0;
            this.enemies.splice(i, 1);
            continue;
          } else if (def.id === 'caster') {
            this.projectiles.push({
              uid: this.nextUid(),
              kind: 'enemy_magic',
              fromX: e.x - 0.2,
              fromY: e.row + 0.45,
              x: e.x - 0.2,
              y: e.row + 0.45,
              targetX: attackTarget.col + 0.5,
              targetY: attackTarget.row + 0.5,
              targetUid: attackTarget.uid,
              targetSide: 'operator',
              speed: 6.2,
              color: '#A78BFA',
              radius: 6,
              damage: e.atk,
              damageType: 'magic',
              element: 'electro',
              life: 1.0,
            });
          } else if (def.id === 'cryo_archer' || def.id === 'frost_gargoyle') {
            this.projectiles.push({
              uid: this.nextUid(),
              kind: 'enemy_cryo',
              fromX: e.x - 0.2,
              fromY: e.row + (def.isFlying ? 0.24 : 0.46),
              x: e.x - 0.2,
              y: e.row + (def.isFlying ? 0.24 : 0.46),
              targetX: attackTarget.col + 0.5,
              targetY: attackTarget.row + 0.5,
              targetUid: attackTarget.uid,
              targetSide: 'operator',
              speed: 7.4,
              color: '#67E8F9',
              radius: 5.5,
              damage: e.atk,
              damageType: 'magic',
              element: 'cryo',
              life: 1.0,
            });
          } else if (def.id === 'pyro_drake') {
            this.projectiles.push({
              uid: this.nextUid(),
              kind: 'magma_bomb',
              fromX: e.x - 0.24,
              fromY: e.row + 0.24,
              x: e.x - 0.24,
              y: e.row + 0.24,
              targetX: attackTarget.col + 0.5,
              targetY: attackTarget.row + 0.5,
              targetUid: attackTarget.uid,
              targetSide: 'operator',
              speed: 6.8,
              color: '#F97316',
              radius: 7.5,
              damage: e.atk,
              damageType: 'magic',
              element: 'pyro',
              splashRadius: 0.75,
              life: 1.0,
            });
          } else if (def.id === 'storm_weaver') {
            const chainOps = this.operators
              .filter((o) => Math.hypot(o.col + 0.5 - attackTarget!.col - 0.5, o.row - attackTarget!.row) <= 1.65)
              .slice(0, 2);
            let px = e.x - 0.2;
            let py = e.row + 0.45;
            for (const targetOp of chainOps) {
              this.spawnArc(px, py, targetOp.col + 0.5, targetOp.row + 0.5, '#C084FC', 2.6);
              this.applyHitToOperator(targetOp, targetOp.uid === attackTarget.uid ? e.atk : Math.round(e.atk * 0.65), 'magic');
              px = targetOp.col + 0.5;
              py = targetOp.row + 0.5;
            }
          } else if (def.id === 'glacier_colossus') {
            this.applyHitToOperator(attackTarget, e.atk, 'physical');
            this.spawnRing(e.x, e.row + 0.5, 1.15, '#67E8F9', 0.35, 2.5);
            for (const op of this.operators) {
              if (Math.hypot(op.col + 0.5 - e.x, op.row - e.row) <= 1.25) {
                op.chillLeft = Math.max(op.chillLeft ?? 0, 2.6);
              }
            }
          } else if (def.id === 'hydro_siren') {
            this.projectiles.push({
              uid: this.nextUid(),
              kind: 'enemy_magic',
              fromX: e.x - 0.2,
              fromY: e.row + 0.46,
              x: e.x - 0.2,
              y: e.row + 0.46,
              targetX: attackTarget.col + 0.5,
              targetY: attackTarget.row + 0.5,
              targetUid: attackTarget.uid,
              targetSide: 'operator',
              speed: 6.5,
              color: '#38BDF8',
              radius: 6,
              damage: e.atk,
              damageType: 'magic',
              element: 'hydro',
              life: 1.0,
            });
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
            for (const op of [...this.operators]) {
              if (Math.hypot(op.col + 0.5 - e.x, op.row - e.row) <= 1.25) {
                const dmg = op.uid === attackTarget.uid ? e.atk : Math.round(e.atk * 0.65);
                this.applyHitToOperator(op, dmg, op.uid === attackTarget.uid ? 'physical' : 'magic');
              }
            }
          } else if (def.id === 'boss_starforge') {
            this.projectiles.push({
              uid: this.nextUid(),
              kind: 'magma_bomb',
              fromX: e.x - 0.38,
              fromY: e.row + 0.36,
              x: e.x - 0.38,
              y: e.row + 0.36,
              targetX: attackTarget.col + 0.5,
              targetY: attackTarget.row + 0.5,
              targetUid: attackTarget.uid,
              targetSide: 'operator',
              speed: 5.9,
              color: '#FBBF24',
              radius: 11,
              damage: e.bossPhase === 2 ? Math.round(e.atk * 1.22) : e.atk,
              damageType: 'magic',
              element: 'pyro',
              splashRadius: 1.4,
              life: 1.0,
            });
          } else if (def.id === 'boss_tempest') {
            this.projectiles.push({
              uid: this.nextUid(),
              kind: 'tempest_orb',
              fromX: e.x - 0.35,
              fromY: e.row + 0.4,
              x: e.x - 0.35,
              y: e.row + 0.4,
              targetX: attackTarget.col + 0.5,
              targetY: attackTarget.row + 0.5,
              targetUid: attackTarget.uid,
              targetSide: 'operator',
              speed: 6.8,
              color: '#C084FC',
              radius: 10,
              damage: e.bossPhase === 2 ? Math.round(e.atk * 1.18) : e.atk,
              damageType: 'magic',
              element: 'electro',
              splashRadius: 1.25,
              life: 1.0,
            });
          } else if (def.isBoss) {
            this.projectiles.push({
              uid: this.nextUid(),
              kind: 'magma_bomb',
              fromX: e.x - 0.35,
              fromY: e.row + 0.38,
              x: e.x - 0.35,
              y: e.row + 0.38,
              targetX: attackTarget.col + 0.5,
              targetY: attackTarget.row + 0.5,
              targetUid: attackTarget.uid,
              targetSide: 'operator',
              speed: 5.5,
              color: '#F97316',
              radius: 10,
              damage: e.bossPhase === 2 ? Math.round(e.atk * 1.2) : e.atk,
              damageType: 'magic',
              element: 'pyro',
              splashRadius: 1.15,
              life: 1.0,
            });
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
            if (e.row < GRID_ROWS - 1) {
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
        this.enemies.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      // Track target if alive
      if (p.targetUid !== undefined) {
        if (p.targetSide === 'enemy') {
          const e = this.enemies.find((en) => en.uid === p.targetUid);
          if (e) {
            p.targetX = e.x;
            p.targetY = e.row + 0.5;
          }
        } else {
          const op = this.operators.find((o) => o.uid === p.targetUid);
          if (op) {
            p.targetX = op.col + 0.5;
            p.targetY = op.row + 0.5;
          }
        }
      }

      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;

      if (dist <= step || dist < 0.12 || p.life <= 0) {
        if (p.kind !== 'heal_orb') {
          if (p.targetSide === 'enemy') {
            const srcOp = p.sourceOpUid ? this.operators.find((o) => o.uid === p.sourceOpUid) : undefined;
            if (p.splashRadius) {
              this.spawnRing(p.targetX, p.targetY, p.splashRadius + 0.25, p.color, 0.28, 2.5);
              for (const e of [...this.enemies]) {
                if (Math.hypot(e.x - p.targetX, e.row + 0.5 - p.targetY) <= p.splashRadius + 0.35) {
                  const mult = e.uid === p.targetUid ? 1.0 : 0.55;
                  this.applyHitToEnemy(e, p.damage * mult, p.damageType, p.element, srcOp);
                }
              }
            } else {
              const target = p.targetUid ? this.enemies.find((e) => e.uid === p.targetUid) : undefined;
              if (target) {
                this.applyHitToEnemy(target, p.damage, p.damageType, p.element, srcOp);
              }
            }
          } else {
            if (p.splashRadius) {
              this.spawnRing(p.targetX, p.targetY, p.splashRadius, p.color, 0.35, 3);
              this.spawnBurst(p.targetX, p.targetY, p.color, 12, 2.5);
              for (const op of [...this.operators]) {
                if (Math.hypot(op.col + 0.5 - p.targetX, op.row + 0.5 - p.targetY) <= p.splashRadius) {
                  const mult = op.uid === p.targetUid ? 1.0 : 0.55;
                  this.applyHitToOperator(op, p.damage * mult, p.damageType);
                }
              }
            } else {
              const op = p.targetUid ? this.operators.find((o) => o.uid === p.targetUid) : undefined;
              if (op) {
                this.applyHitToOperator(op, p.damage, p.damageType);
                if (p.kind === 'enemy_cryo') {
                  op.chillLeft = Math.max(op.chillLeft ?? 0, 2.8);
                }
              }
            }
          }
        }
        this.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
  }

  private updateEffects(dt: number) {
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].life -= dt;
      if (this.flashes[i].life <= 0) this.flashes.splice(i, 1);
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
      const eased = 1 - Math.pow(1 - t, 2.4);
      r.radius = r.maxRadius * eased;
      if (r.life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.drag && pt.drag > 0) {
        const damp = Math.exp(-pt.drag * dt);
        pt.vx *= damp;
        pt.vy *= damp;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.gravity) pt.vy += pt.gravity * dt;
      if (pt.vRot) pt.rotation = (pt.rotation ?? 0) + pt.vRot * dt;
      pt.alpha = Math.max(0, pt.life / pt.maxLife);
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    if (this.arcs.length > MAX_ARCS) this.arcs.splice(0, this.arcs.length - MAX_ARCS);
    if (this.flashes.length > MAX_FLASHES) this.flashes.splice(0, this.flashes.length - MAX_FLASHES);
    if (this.rings.length > MAX_RINGS) this.rings.splice(0, this.rings.length - MAX_RINGS);
    if (this.particles.length > MAX_PARTICLES) {
      this.particles.splice(0, this.particles.length - MAX_PARTICLES);
    }
    if (this.projectiles.length > MAX_PROJECTILES) {
      this.projectiles.splice(0, this.projectiles.length - MAX_PROJECTILES);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
    if (this.texts.length > MAX_TEXTS) {
      this.texts.splice(0, this.texts.length - MAX_TEXTS);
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

    this.dealRawEnemyDamage(e, dmg, damageType, isCrit ? '#FDE047' : ELEMENT_META[element].text, isCrit, sourceOp);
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
        // Small vaporize splash
        for (const other of [...this.enemies]) {
          if (other.uid !== e.uid && Math.hypot(other.x - e.x, other.row - e.row) <= 0.95) {
            this.dealRawEnemyDamage(other, Math.round(atk * 0.45), 'magic', '#FDBA74', false, sourceOp);
          }
        }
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
        const chainTargets = this.enemies
          .filter((other) => other.uid !== e.uid && Math.hypot(other.x - e.x, other.row - e.row) <= 2.3)
          .slice(0, 2);
        let px = e.x;
        let py = e.row + 0.5;
        for (const t of chainTargets) {
          this.spawnArc(px, py, t.x, t.row + 0.5, '#C084FC', 2.8);
          this.spawnFlash(t.x, t.row + 0.5, 0.55, '#A855F7', 0.22, 0.65, '#F5D0FE');
          this.dealRawEnemyDamage(
            t,
            Math.round(
              atk *
                0.72 *
                this.buffMods.reactionDmgMult *
                (1 + this.synergies.reactionDmgPct) *
                this.buffMods.electroMult
            ),
            'magic',
            '#E9D5FF',
            false,
            sourceOp
          );
          t.paralyzeLeft = Math.max(t.paralyzeLeft, 0.5);
          px = t.x;
          py = t.row + 0.5;
        }
        break;
      }
      case 'overload': {
        this.consumeAura(e, incoming === 'pyro' ? 'electro' : 'pyro');
        this.screenShake = Math.max(this.screenShake, 8);
        this.spawnReactionExplosion('overload', e.x, e.row + 0.5);
        for (const other of [...this.enemies]) {
          if (Math.hypot(other.x - e.x, other.row - e.row) <= 1.35) {
            const oDef = ENEMIES[other.defId];
            // Bonus shield shred!
            if (other.shield > 0) {
              this.damageEnemyShield(
                other,
                Math.round(
                  atk *
                    0.85 *
                    this.buffMods.overloadShredMult *
                    (1 + this.synergies.overloadShredPct) *
                    this.buffMods.reactionDmgMult *
                    (1 + this.synergies.reactionDmgPct)
                )
              );
            }
            this.dealRawEnemyDamage(
              other,
              Math.round(
                atk * 0.8 * this.buffMods.reactionDmgMult * (1 + this.synergies.reactionDmgPct)
              ),
              'magic',
              '#FCA5A5',
              false,
              sourceOp
            );
            const kb = 2.0 * (1 - oDef.knockbackResist);
            if (kb > 0.25) {
              other.knockbackVel = Math.max(other.knockbackVel, kb);
              other.blockedByUid = null;
            }
          }
        }
        break;
      }
      case 'superconduct': {
        this.consumeAura(e, incoming === 'electro' ? 'cryo' : 'electro');
        this.spawnReactionExplosion('superconduct', e.x, e.row + 0.5);
        for (const other of [...this.enemies]) {
          if (Math.hypot(other.x - e.x, other.row - e.row) <= 1.25) {
            other.superconductLeft = 5.0;
            this.dealRawEnemyDamage(other, Math.round(atk * 0.45), 'magic', '#BFDBFE', false, sourceOp);
          }
        }
        break;
      }
      case 'swirl': {
        const hostAura = e.auras.find((a) => ['pyro', 'hydro', 'cryo', 'electro'].includes(a.element));
        if (hostAura) {
          const spreadEl = hostAura.element;
          this.consumeAura(e, spreadEl);
          this.spawnReactionExplosion('swirl', e.x, e.row + 0.5, ELEMENT_META[spreadEl].color);
          for (const other of [...this.enemies]) {
            if (other.uid !== e.uid && Math.hypot(other.x - e.x, other.row - e.row) <= 1.6) {
              this.attachAura(other, spreadEl, atk, 1.0);
              this.dealRawEnemyDamage(other, Math.round(atk * 0.48), 'magic', ELEMENT_META[spreadEl].text, false, sourceOp);
            }
          }
        }
        break;
      }
      case 'crystallize': {
        const hostAura = e.auras.find((a) => ['pyro', 'hydro', 'cryo', 'electro'].includes(a.element));
        const hostColor = hostAura ? ELEMENT_META[hostAura.element].color : '#FCD34D';
        if (hostAura) {
          this.consumeAura(e, hostAura.element);
        }
        const targetAlly = sourceOp
          ? sourceOp
          : [...this.operators].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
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
    sourceOp?: ActiveOperator
  ) {
    if (e.hp <= 0 || dmg <= 0) return;
    e.hitFlash = 1.0;

    // Doc rule: shield absorbs damage directly without DEF/RES mitigation; overflow hits HP
    let overflow = dmg;
    if (e.shield > 0) {
      overflow = this.damageEnemyShield(e, dmg);
    }
    if (overflow > 0) {
      e.hp = Math.max(0, e.hp - overflow);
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
      if (idx !== -1) this.operators.splice(idx, 1);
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
    for (const op of [...this.operators]) {
      if (Math.hypot(op.col + 0.5 - e.x, op.row - e.row) <= 1.25) {
        this.applyHitToOperator(op, def.atk, 'magic');
      }
    }
  }

  private handleEnemyDeath(e: ActiveEnemy) {
    const def = ENEMIES[e.defId];
    this.kills++;
    const dpGain = def.reward + this.buffMods.killDpBonus;
    this.dp = Math.min(MAX_DP, this.dp + dpGain);
    if (this.isEndless) {
      const wMult = 1 + Math.max(0, this.endlessWaveIndex - 1) * 0.12;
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

  private finishBattle(victory: boolean) {
    this.phase = victory ? 'VICTORY' : 'DEFEAT';
    if (victory) {
      sound.playVictory();
    } else {
      sound.playDefeat();
    }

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
      reactionsTriggered: this.reactionsCount,
      shieldsBroken: this.shieldsBroken,
      damageTotal: this.damageTotal,
      rewards: this.isEndless ? endlessRewards : victory ? this.stage.reward : null,
      reactionBreakdown: { ...this.reactionBreakdown },
    };

    this.summary = summary;
    this.onFinish?.(summary);
  }

  private spawnArc(x1: number, y1: number, x2: number, y2: number, color: string, width = 2.5) {
    const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
    const steps = 5;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 0.25,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 0.28,
      });
    }
    pts.push({ x: x2, y: y2 });
    this.arcs.push({ uid: this.nextUid(), points: pts, color, life: 0.24, maxLife: 0.24, width });
    if (this.arcs.length > MAX_ARCS) this.arcs.shift();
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
    this.flashes.push({
      uid: this.nextUid(),
      x,
      y,
      radius,
      color,
      coreColor,
      life: duration,
      maxLife: duration,
      intensity,
    });
    if (this.flashes.length > MAX_FLASHES) this.flashes.shift();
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
    this.rings.push({
      uid: this.nextUid(),
      x,
      y,
      radius: 0.08,
      maxRadius,
      color,
      life: duration,
      maxLife: duration,
      lineWidth,
      fillAlpha: opts?.fillAlpha,
      dashed: opts?.dashed,
      additive: opts?.additive,
      delay: opts?.delay,
    });
    if (this.rings.length > MAX_RINGS) this.rings.shift();
  }

  private pushParticle(pt: Particle) {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push(pt);
  }

  private spawnReactionExplosion(id: ReactionId, x: number, y: number, extraColor?: string) {
    const rand = (min: number, max: number) => min + Math.random() * (max - min);
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

    switch (id) {
      case 'overload': {
        // 超载大爆炸: blinding flash + triple shockwave + radial fire sparks + tumbling blast chunks + billowing smoke
        this.spawnFlash(x, y, 1.55, '#F97316', 0.32, 0.95, '#FEF9C3');
        this.spawnRing(x, y, 1.15, '#FEF08A', 0.26, 4.5, { fillAlpha: 0.24, additive: true });
        this.spawnRing(x, y, 1.48, '#F97316', 0.42, 4.0, { fillAlpha: 0.14, additive: true, delay: 0.04 });
        this.spawnRing(x, y, 1.72, '#EF4444', 0.56, 2.5, { dashed: true, delay: 0.09 });

        // Fast fiery spark needles
        for (let i = 0; i < 16; i++) {
          const ang = (Math.PI * 2 * i) / 16 + rand(-0.18, 0.18);
          const spd = rand(2.8, 5.4);
          const life = rand(0.28, 0.52);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: rand(7, 13),
            sizeEnd: 2,
            color: pick(['#FEF08A', '#FDBA74', '#FB923C', '#FFFFFF']),
            alpha: 1,
            life,
            maxLife: life,
            drag: 3.4,
            additive: true,
            shape: 'spark',
          });
        }
        // Heavy magenta/crimson/gold diamond shrapnel
        for (let i = 0; i < 12; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(1.6, 3.8);
          const life = rand(0.38, 0.65);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.8,
            size: rand(5, 9),
            sizeEnd: 1.5,
            color: pick(['#EF4444', '#F97316', '#F472B6', '#FDE047']),
            alpha: 1,
            life,
            maxLife: life,
            gravity: 3.2,
            drag: 1.6,
            rotation: rand(0, Math.PI),
            vRot: rand(-8, 8),
            additive: true,
            shape: 'diamond',
          });
        }
        // Expanding fiery smoke clouds
        for (let i = 0; i < 9; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(0.4, 1.5);
          const life = rand(0.55, 0.92);
          this.pushParticle({
            x: x + rand(-0.12, 0.12),
            y: y + rand(-0.12, 0.12),
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.45,
            size: rand(12, 19),
            sizeEnd: rand(26, 38),
            color: pick(['#9A3412', '#C2410C', '#7C2D12', '#451A03']),
            alpha: 0.72,
            life,
            maxLife: life,
            drag: 2.2,
            shape: 'smoke',
          });
        }
        break;
      }

      case 'frozen': {
        // 冻结碎冰: crisp cyan flash + twin frost rings + spinning angular ice shards + drifting frost mist
        this.spawnFlash(x, y, 1.2, '#22D3EE', 0.28, 0.82, '#ECFEFF');
        this.spawnRing(x, y, 0.92, '#CFFAFE', 0.34, 3.2, { fillAlpha: 0.18, additive: true });
        this.spawnRing(x, y, 1.22, '#38BDF8', 0.52, 2.2, { dashed: true, delay: 0.05 });

        // Spinning ice crystal shards
        for (let i = 0; i < 16; i++) {
          const ang = (Math.PI * 2 * i) / 16 + rand(-0.2, 0.2);
          const spd = rand(1.7, 3.9);
          const life = rand(0.42, 0.78);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.5,
            size: rand(6, 12),
            sizeEnd: 2.5,
            color: pick(['#ECFEFF', '#A5F3FC', '#67E8F9', '#38BDF8']),
            alpha: 1,
            life,
            maxLife: life,
            gravity: 2.4,
            drag: 2.1,
            rotation: rand(0, Math.PI * 2),
            vRot: rand(-9, 9),
            additive: i % 2 === 0,
            shape: 'shard',
          });
        }
        // Glittering frost sparkles
        for (let i = 0; i < 8; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(0.8, 2.4);
          const life = rand(0.35, 0.6);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.2,
            size: rand(4, 7),
            sizeEnd: 0.8,
            color: '#FFFFFF',
            alpha: 1,
            life,
            maxLife: life,
            drag: 2.5,
            rotation: Math.PI / 4,
            additive: true,
            shape: 'diamond',
          });
        }
        // Billowing pale frost mist
        for (let i = 0; i < 9; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(0.3, 1.1);
          const life = rand(0.55, 0.95);
          this.pushParticle({
            x: x + rand(-0.14, 0.14),
            y: y + rand(-0.14, 0.14),
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.35,
            size: rand(12, 18),
            sizeEnd: rand(26, 36),
            color: pick(['#CFFAFE', '#BAE6FD', '#E0F2FE']),
            alpha: 0.65,
            life,
            maxLife: life,
            drag: 2.0,
            shape: 'mist',
          });
        }
        break;
      }

      case 'vaporize': {
        // 蒸发水雾: warm steam bloom + orange/sky dual rings + billowing rising steam clouds + sizzling hiss sparks + water pearls
        this.spawnFlash(x, y, 1.25, '#FB923C', 0.28, 0.8, '#FFF7ED');
        this.spawnRing(x, y, 1.05, '#FDBA74', 0.32, 3.2, { fillAlpha: 0.16, additive: true });
        this.spawnRing(x, y, 1.32, '#7DD3FC', 0.5, 2.4, { delay: 0.05 });

        // Thick rising steam vapor clouds
        for (let i = 0; i < 14; i++) {
          const ang = rand(-Math.PI, Math.PI);
          const spd = rand(0.35, 1.45);
          const life = rand(0.58, 1.02);
          this.pushParticle({
            x: x + rand(-0.18, 0.18),
            y: y + rand(-0.1, 0.18),
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd * 0.6 - rand(0.55, 1.25),
            size: rand(13, 20),
            sizeEnd: rand(28, 42),
            color: pick(['#F8FAFC', '#E0F2FE', '#FFEDD5', '#CBD5E1']),
            alpha: 0.72,
            life,
            maxLife: life,
            drag: 2.2,
            shape: 'mist',
          });
        }
        // Sizzling thermal sparks
        for (let i = 0; i < 10; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(2.1, 4.2);
          const life = rand(0.24, 0.44);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: rand(6, 11),
            sizeEnd: 1.5,
            color: pick(['#FEF08A', '#FB923C', '#FFFFFF']),
            alpha: 1,
            life,
            maxLife: life,
            drag: 3.6,
            additive: true,
            shape: 'spark',
          });
        }
        // Flying water droplets
        for (let i = 0; i < 8; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(1.1, 2.7);
          const life = rand(0.36, 0.62);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.6,
            size: rand(4, 6.5),
            sizeEnd: 1.8,
            color: pick(['#38BDF8', '#7DD3FC', '#BAE6FD']),
            alpha: 0.95,
            life,
            maxLife: life,
            gravity: 2.6,
            drag: 1.8,
            shape: 'circle',
          });
        }
        break;
      }

      case 'melt': {
        // 融化烈爆: intense gold flash + solar/frost counter-rings + radiant rays + melted shards
        this.spawnFlash(x, y, 1.38, '#FACC15', 0.3, 0.9, '#FFFFFF');
        this.spawnRing(x, y, 1.1, '#FEF08A', 0.28, 3.8, { fillAlpha: 0.2, additive: true });
        this.spawnRing(x, y, 1.38, '#67E8F9', 0.44, 2.4, { dashed: true, additive: true, delay: 0.04 });

        for (let i = 0; i < 14; i++) {
          const ang = (Math.PI * 2 * i) / 14 + rand(-0.15, 0.15);
          const spd = rand(2.3, 4.6);
          const life = rand(0.28, 0.5);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: rand(7, 13),
            sizeEnd: 2,
            color: pick(['#FEF08A', '#F97316', '#FFFFFF', '#BAE6FD']),
            alpha: 1,
            life,
            maxLife: life,
            drag: 3.3,
            additive: true,
            shape: 'spark',
          });
        }
        for (let i = 0; i < 10; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(1.4, 3.2);
          const life = rand(0.38, 0.68);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.5,
            size: rand(5, 10),
            sizeEnd: 1.5,
            color: pick(['#FDE047', '#FB923C', '#67E8F9']),
            alpha: 1,
            life,
            maxLife: life,
            gravity: 2.3,
            drag: 2.0,
            rotation: rand(0, Math.PI * 2),
            vRot: rand(-8, 8),
            additive: true,
            shape: 'shard',
          });
        }
        for (let i = 0; i < 7; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(0.35, 1.1);
          const life = rand(0.5, 0.85);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.65,
            size: rand(11, 17),
            sizeEnd: rand(24, 34),
            color: pick(['#FEF9C3', '#E0F2FE']),
            alpha: 0.58,
            life,
            maxLife: life,
            drag: 2.1,
            shape: 'mist',
          });
        }
        break;
      }

      case 'electro_charged': {
        // 感电雷暴: violet flash + cracking mini bolts + electric spark bursts + ion orbs
        this.spawnFlash(x, y, 1.15, '#A855F7', 0.25, 0.85, '#F5D0FE');
        this.spawnRing(x, y, 0.98, '#D8B4FE', 0.3, 3.0, { fillAlpha: 0.16, additive: true });
        this.spawnRing(x, y, 1.28, '#38BDF8', 0.44, 2.0, { dashed: true, additive: true, delay: 0.04 });

        for (let i = 0; i < 3; i++) {
          const ang = rand(0, Math.PI * 2);
          const dist = rand(0.55, 0.95);
          this.spawnArc(x, y, x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, '#E9D5FF', 2.2);
        }
        for (let i = 0; i < 12; i++) {
          const ang = (Math.PI * 2 * i) / 12 + rand(-0.22, 0.22);
          const spd = rand(1.9, 3.9);
          const life = rand(0.24, 0.46);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: rand(9, 15),
            sizeEnd: 3,
            color: pick(['#E9D5FF', '#C084FC', '#7DD3FC', '#FFFFFF']),
            alpha: 1,
            life,
            maxLife: life,
            drag: 3.8,
            rotation: ang,
            vRot: rand(-4, 4),
            additive: true,
            shape: 'bolt',
          });
        }
        for (let i = 0; i < 8; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(1.2, 3.2);
          const life = rand(0.3, 0.55);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: rand(4, 7),
            sizeEnd: 1,
            color: pick(['#38BDF8', '#C084FC', '#F5D0FE']),
            alpha: 1,
            life,
            maxLife: life,
            drag: 2.8,
            additive: true,
            shape: 'circle',
          });
        }
        break;
      }

      case 'superconduct': {
        // 超导寒雷: cobalt-violet frost bloom + shattered blue ice + crackling bolts
        this.spawnFlash(x, y, 1.32, '#60A5FA', 0.28, 0.85, '#EFF6FF');
        this.spawnRing(x, y, 1.25, '#93C5FD', 0.36, 3.4, { fillAlpha: 0.16, additive: true });
        this.spawnRing(x, y, 1.5, '#C084FC', 0.5, 2.2, { dashed: true, additive: true, delay: 0.05 });

        for (let i = 0; i < 12; i++) {
          const ang = (Math.PI * 2 * i) / 12 + rand(-0.2, 0.2);
          const spd = rand(1.9, 4.0);
          const life = rand(0.38, 0.68);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: rand(6, 11),
            sizeEnd: 2,
            color: pick(['#DBEAFE', '#93C5FD', '#60A5FA', '#C084FC']),
            alpha: 1,
            life,
            maxLife: life,
            drag: 2.6,
            rotation: rand(0, Math.PI * 2),
            vRot: rand(-8, 8),
            additive: true,
            shape: 'shard',
          });
        }
        for (let i = 0; i < 9; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(2.2, 4.2);
          const life = rand(0.24, 0.42);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: rand(8, 14),
            sizeEnd: 2.5,
            color: pick(['#E9D5FF', '#BFDBFE', '#FFFFFF']),
            alpha: 1,
            life,
            maxLife: life,
            drag: 3.6,
            rotation: ang,
            additive: true,
            shape: 'bolt',
          });
        }
        for (let i = 0; i < 7; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(0.4, 1.3);
          const life = rand(0.48, 0.82);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.25,
            size: rand(12, 18),
            sizeEnd: rand(24, 34),
            color: pick(['#BFDBFE', '#DDD6FE']),
            alpha: 0.55,
            life,
            maxLife: life,
            drag: 2.2,
            shape: 'mist',
          });
        }
        break;
      }

      case 'swirl': {
        // 扩散旋风: emerald + swirled element color vortex blades & gust mist
        const swirlCol = extraColor ?? '#34D399';
        this.spawnFlash(x, y, 1.5, swirlCol, 0.3, 0.72, '#ECFDF5');
        this.spawnRing(x, y, 1.3, '#34D399', 0.38, 3.0, { fillAlpha: 0.14, additive: true });
        this.spawnRing(x, y, 1.62, swirlCol, 0.52, 2.8, { dashed: true, additive: true, delay: 0.05 });

        for (let i = 0; i < 14; i++) {
          const ang = (Math.PI * 2 * i) / 14;
          const spd = rand(2.2, 4.1);
          const life = rand(0.38, 0.65);
          // Slight tangential spin velocity for swirling feel
          const tang = 0.58;
          this.pushParticle({
            x,
            y,
            vx: (Math.cos(ang) - Math.sin(ang) * tang) * spd * 0.78,
            vy: (Math.sin(ang) + Math.cos(ang) * tang) * spd * 0.78,
            size: rand(7, 13),
            sizeEnd: 2,
            color: i % 2 === 0 ? '#6EE7B7' : swirlCol,
            alpha: 1,
            life,
            maxLife: life,
            drag: 2.5,
            rotation: ang + 0.6,
            vRot: rand(6, 11),
            additive: true,
            shape: 'leaf',
          });
        }
        for (let i = 0; i < 9; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(1.0, 2.8);
          const life = rand(0.42, 0.7);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: rand(4, 7),
            sizeEnd: 1,
            color: pick([swirlCol, '#A7F3D0', '#FFFFFF']),
            alpha: 0.95,
            life,
            maxLife: life,
            drag: 2.4,
            rotation: Math.PI / 4,
            additive: true,
            shape: 'diamond',
          });
        }
        for (let i = 0; i < 7; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(0.6, 1.5);
          const life = rand(0.48, 0.8);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: rand(12, 18),
            sizeEnd: rand(26, 36),
            color: pick(['#A7F3D0', swirlCol]),
            alpha: 0.42,
            life,
            maxLife: life,
            drag: 2.2,
            shape: 'mist',
          });
        }
        break;
      }

      case 'crystallize': {
        // 结晶岩盾: golden geometric burst + tumbling faceted crystals + radiant dust
        const gemCol = extraColor ?? '#FBBF24';
        this.spawnFlash(x, y, 1.08, '#F59E0B', 0.26, 0.8, '#FEF9C3');
        this.spawnRing(x, y, 0.95, '#FBBF24', 0.34, 3.0, { fillAlpha: 0.16, additive: true });
        this.spawnRing(x, y, 1.18, gemCol, 0.48, 2.0, { dashed: true, delay: 0.05 });

        for (let i = 0; i < 12; i++) {
          const ang = (Math.PI * 2 * i) / 12 + rand(-0.2, 0.2);
          const spd = rand(1.4, 3.1);
          const life = rand(0.45, 0.8);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.95,
            size: rand(6, 11),
            sizeEnd: 3,
            color: i % 3 === 0 ? gemCol : pick(['#FBBF24', '#FDE047', '#FCD34D']),
            alpha: 1,
            life,
            maxLife: life,
            gravity: 3.1,
            drag: 1.7,
            rotation: rand(0, Math.PI * 2),
            vRot: rand(-7, 7),
            additive: true,
            shape: 'crystal',
          });
        }
        for (let i = 0; i < 10; i++) {
          const ang = rand(0, Math.PI * 2);
          const spd = rand(0.7, 2.1);
          const life = rand(0.4, 0.72);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.4,
            size: rand(3.5, 6),
            sizeEnd: 0.8,
            color: '#FEF9C3',
            alpha: 1,
            life,
            maxLife: life,
            drag: 2.3,
            rotation: Math.PI / 4,
            additive: true,
            shape: 'diamond',
          });
        }
        break;
      }
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed = 2.2) {
    const capped = Math.min(count, 10);
    for (let i = 0; i < capped; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.75) * speed;
      const life = 0.25 + Math.random() * 0.28;
      this.pushParticle({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 3.8,
        sizeEnd: 0.8,
        color,
        alpha: 1,
        life,
        maxLife: life,
        drag: 2.4,
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 6,
        shape: i % 3 === 0 ? 'diamond' : 'circle',
      });
    }
  }

  private addText(x: number, y: number, text: string, color: string, scale = 0.9, isBold = false) {
    if (this.texts.length >= MAX_TEXTS) {
      this.texts.shift();
    }
    this.texts.push({
      uid: this.nextUid(),
      x,
      y,
      vy: -0.68,
      text,
      color,
      scale,
      life: isBold ? 0.95 : 0.72,
      maxLife: isBold ? 0.95 : 0.72,
      isBold,
    });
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
      spawnQueue: this.spawnQueue.map((t) => ({ ...t })),
      totalEnemies: this.totalEnemies,
      kills: this.kills,
      reactionsCount: this.reactionsCount,
      shieldsBroken: this.shieldsBroken,
      damageTotal: this.damageTotal,
      reactionBreakdown: { ...this.reactionBreakdown },
      operators: this.operators.map((op) => ({ ...op, blockedIds: [...op.blockedIds] })),
      enemies: this.enemies.map((e) => ({ ...e, auras: e.auras.map((a) => ({ ...a })) })),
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
    this.totalEnemies = snap.totalEnemies ?? this.spawnQueue.length;
    this.kills = snap.kills ?? 0;
    this.reactionsCount = snap.reactionsCount ?? 0;
    this.shieldsBroken = snap.shieldsBroken ?? 0;
    this.damageTotal = snap.damageTotal ?? 0;
    this.reactionBreakdown = snap.reactionBreakdown ? { ...snap.reactionBreakdown } : {};
    this.operators = Array.isArray(snap.operators)
      ? snap.operators
          .filter((op) => op && Boolean(OPERATOR_BY_ID[op.defId]))
          .map((op) => ({
            ...op,
            row: Math.max(0, Math.min(GRID_ROWS - 1, op.row)),
            col: Math.max(0, Math.min(GRID_COLS - 1, op.col)),
            blockedIds: Array.isArray(op.blockedIds) ? [...op.blockedIds] : [],
          }))
      : [];
    this.enemies = Array.isArray(snap.enemies)
      ? snap.enemies
          .filter((e) => e && Boolean(ENEMIES[e.defId]) && e.hp > 0)
          .map((e) => ({
            ...e,
            row: Math.max(0, Math.min(GRID_ROWS - 1, e.row)),
            auras: Array.isArray(e.auras) ? e.auras.map((a) => ({ ...a })) : [],
          }))
      : [];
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
    this.uidCounter = Math.max(this.uidCounter, snap.uidCounter ?? 1);
    this.projectiles = [];
    this.arcs = [];
    this.rings = [];
    this.flashes = [];
    this.particles = [];
    this.texts = [];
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

  getHudSnapshot(): HudSnapshot {
    const deployedDefIds: Record<string, number> = {};
    const deployedCounts: Record<string, number> = {};
    for (const op of this.operators) {
      deployedDefIds[op.defId] = op.uid;
      deployedCounts[op.defId] = (deployedCounts[op.defId] ?? 0) + 1;
    }

    const selOp = this.selectedOpUid !== null ? this.operators.find((o) => o.uid === this.selectedOpUid) ?? null : null;
    const selEn = this.selectedEnemyUid !== null ? this.enemies.find((e) => e.uid === this.selectedEnemyUid) ?? null : null;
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
      enemiesRemaining: this.spawnQueue.length + this.enemies.length,
      kills: this.kills,
      totalEnemies: this.totalEnemies,
      elapsedSeconds: this.elapsed,
      speed: this.speed,
      reactionsCount: this.reactionsCount,
      operatorCount: this.operators.length,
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
            atk: selTile?.type === 'electro_conduit' ? Math.round(selOp.atk * 1.22) : selOp.atk,
            def: selOp.def,
            res: selOp.res,
            atkSpeed:
              selOp.atkSpeed *
              (selTile?.type === 'electro_conduit' ? 1.15 : 1) *
              (selOp.chillLeft && selOp.chillLeft > 0 ? 0.75 : 1),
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
