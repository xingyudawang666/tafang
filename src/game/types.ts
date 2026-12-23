export type ElementType = 'pyro' | 'hydro' | 'cryo' | 'electro' | 'anemo' | 'geo' | 'physical';

export type AuraElement = Exclude<ElementType, 'physical'>;

export type OperatorRole =
  | '先锋'
  | '重装'
  | '术师'
  | '狙击'
  | '医疗'
  | '近卫'
  | '特种';

export type DamageType = 'physical' | 'magic' | 'true';

export type ReactionId =
  | 'vaporize'
  | 'melt'
  | 'electro_charged'
  | 'frozen'
  | 'overload'
  | 'superconduct'
  | 'swirl'
  | 'crystallize';

export type EnemyArchetype =
  | 'grunt'
  | 'runner'
  | 'heavy'
  | 'shielder'
  | 'caster'
  | 'healer'
  | 'breaker'
  | 'boss_molten'
  | 'bomber'
  | 'cryo_archer'
  | 'storm_weaver'
  | 'splitter'
  | 'mini_slime'
  | 'wraith'
  | 'glacier_colossus'
  | 'boss_tempest'
  | 'pyro_imp'
  | 'hydro_siren'
  | 'anemo_harpy'
  | 'geo_sentinel'
  | 'ember_knight'
  | 'sky_scout'
  | 'frost_gargoyle'
  | 'pyro_drake'
  | 'boss_starforge'
  | 'pyro_grenadier'
  | 'cryo_mortar'
  | 'electro_sniper';

export type TileFeatureType =
  | 'pyro_vent'
  | 'cryo_glyph'
  | 'electro_conduit'
  | 'dp_crystal'
  | 'heal_spring'
  | 'hazard_mine'
  | 'rift_portal';

export interface TileFeatureDef {
  row: number;
  col: number;
  type: TileFeatureType;
}

export type StageHazardType = 'ash_storm' | 'frost_snap' | 'ion_surge' | 'meteor_rain';

export type StageTheme = 'outpost' | 'forest' | 'rift' | 'bridge' | 'volcano' | 'glacier' | 'storm' | 'citadel' | 'abyss';

export type ScreenMode = 'TITLE' | 'STAGE_SELECT' | 'PLAYING';

export type BattlePhase = 'PLAYING' | 'PAUSED' | 'VICTORY' | 'DEFEAT';

export interface ElementMeta {
  id: ElementType;
  label: string;
  auraLabel: string;
  color: string;
  bg: string;
  border: string;
  text: string;
  short: string;
}

export interface OperatorDef {
  id: string;
  name: string;
  codename: string;
  role: OperatorRole;
  element: ElementType;
  damageType: DamageType;
  isHealer?: boolean;
  cost: number;
  hp: number;
  atk: number;
  def: number;
  res: number;
  atkSpeed: number; // attacks per second
  block: number;
  deployCd: number; // placement cooldown in seconds
  redeployCd: number; // seconds after retreat or defeat
  rangeType: 'front1' | 'front3' | 'front4' | 'around1' | 'row';
  rangeLabel: string;
  skillName: string;
  skillDesc: string;
  traitDesc: string;
  skillCd: number; // seconds
  skillDuration: number; // 0 for instant burst
  accent: string;
}

export interface EnemyDef {
  id: EnemyArchetype;
  name: string;
  category: string;
  hp: number;
  shield: number;
  shieldElement?: AuraElement;
  element?: AuraElement;
  skillName?: string;
  skillDesc?: string;
  atk: number;
  def: number;
  res: number;
  speed: number; // tiles per second
  atkInterval: number; // seconds
  rangeTiles: number; // 0.38 melee, ~2.2 ranged
  reward: number;
  leakCost: number;
  isBoss?: boolean;
  isElite?: boolean;
  isFlying?: boolean; // flying units bypass ground operator blocking
  knockbackResist: number; // 0 full, 1 immune
  radius: number; // visual scale ratio
  desc: string;
  color: string;
}

export interface WaveEntry {
  enemyId: EnemyArchetype;
  count: number;
  interval: number; // seconds
  lane?: number; // 0, 1, 2 or undefined for rotating/random
  spawnCol?: number; // optional flank/portal spawn column
}

export interface WaveDef {
  waveNumber: number;
  prepDelay: number; // rest before this wave spawns
  entries: WaveEntry[];
  isBossWave?: boolean;
  label?: string;
}

export interface StageReward {
  gold: number;
  xp: number;
  shards: number;
  rareMaterials?: number;
}

export interface StageDef {
  id: string;
  code: string;
  chapter?: 1 | 2 | 3 | 4;
  infiniteLevel?: number;
  name: string;
  subtitle: string;
  theme: StageTheme;
  initialDp: number;
  baseDurability: number;
  parTimeSeconds: number;
  tip: string;
  failureHint: string;
  mainEnemies: EnemyArchetype[];
  activeLanes: number[]; // which rows spawn enemies (all 3 rows always deployable)
  isEndless?: boolean;
  blockedCells?: Array<{ row: number; col: number }>;
  tileFeatures?: TileFeatureDef[];
  hazard?: {
    type: StageHazardType;
    interval: number;
    label: string;
  };
  waves: WaveDef[];
  reward: StageReward;
}

export interface ReactionMeta {
  id: ReactionId;
  name: string;
  combo: [AuraElement, AuraElement];
  comboLabel: string;
  effect: string;
  color: string;
  usage: string;
}

export interface ElementalAura {
  element: AuraElement;
  remaining: number;
  duration: number;
  tickTimer?: number;
  sourceAtk?: number;
}

export interface ActiveOperator {
  uid: number;
  defId: string;
  row: number;
  col: number;
  level: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldTimer: number;
  atk: number;
  def: number;
  res: number;
  atkSpeed: number;
  block: number;
  atkCooldown: number;
  skillCdLeft: number;
  skillCdMax: number;
  skillActiveLeft: number;
  skillPulseTimer: number;
  deployTime: number;
  hitFlash: number;
  attackAnim: number; // 0..1 recoil/slash
  blockedIds: number[];
  investedCost: number;
  damageDealt: number;
  healingDone: number;
  reactionsTriggered: number;
  faceAngle: number;
  targetX: number;
  targetY: number;
  hasTarget: boolean;
  chillLeft?: number; // cryo slow on operator attack speed
  envDotTimer?: number; // accumulator for chapter 2 cold / chapter 3 heat 1 HP/s DoT
}

export interface ActiveEnemy {
  uid: number;
  defId: EnemyArchetype;
  row: number;
  x: number; // continuous col coordinate (8.4 = spawn right, -0.35 = base left)
  yOffset: number; // small vertical scatter inside lane (-0.18..0.18)
  driftDir?: number; // vertical weaving direction (-1 or +1) for nimble/flying units
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldElement?: AuraElement;
  baseDef: number;
  baseRes: number;
  speed: number;
  atk: number;
  atkInterval: number;
  atkCooldown: number;
  specialCooldown: number;
  auras: ElementalAura[];
  frozenLeft: number;
  paralyzeLeft: number;
  staggerLeft: number;
  superconductLeft: number; // -30% DEF for 5s
  slowAfterFreezeLeft: number;
  knockbackVel: number;
  hitFlash: number;
  attackAnim: number;
  blockedByUid: number | null;
  bossPhase: 1 | 2;
  bossSummoned: boolean;
  isSummon?: boolean;
  walkPhase: number;
  phaseLeft?: number; // wraith unblocked stealth window
  phaseCooldown?: number;
  hasteLeft?: number; // anemo harpy wind speed buff
  affixes: EliteAffixId[]; // pooled array: reuse via length = 0
  affixTickTimer: number; // periodic trigger for shield_overload / swift_vanguard
  frenzyTriggered: boolean; // split_frenzy half-HP rage flag
}

export interface Projectile {
  uid: number;
  kind: 'pyro_orb' | 'cryo_shard' | 'electro_bolt' | 'hydro_wave' | 'enemy_magic' | 'enemy_cryo' | 'enemy_electro' | 'heal_orb' | 'magma_bomb' | 'tempest_orb' | 'dagger';
  fromX: number;
  fromY: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  targetUid?: number;
  targetSide: 'enemy' | 'operator';
  speed: number; // tiles per sec
  color: string;
  radius: number;
  damage: number;
  damageType: DamageType;
  element: ElementType;
  splashRadius?: number;
  sourceOpUid?: number;
  life: number;
}

export interface LightningArc {
  uid: number;
  points: Array<{ x: number; y: number }>;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface RingEffect {
  uid: number;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
  fillAlpha?: number;
  dashed?: boolean;
  additive?: boolean;
  delay?: number;
}

export interface ReactionFlash {
  uid: number;
  x: number;
  y: number;
  radius: number;
  color: string;
  coreColor?: string;
  life: number;
  maxLife: number;
  intensity: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  sizeEnd?: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity?: number;
  drag?: number;
  rotation?: number;
  vRot?: number;
  additive?: boolean;
  shape?: 'circle' | 'diamond' | 'spark' | 'shard' | 'mist' | 'smoke' | 'crystal' | 'bolt' | 'leaf';
}

export interface FloatingText {
  uid: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
  isBold?: boolean;
}

export type EndlessBuffRarity = 'common' | 'rare' | 'epic';

export interface EndlessBuffDef {
  id: string;
  name: string;
  rarity: EndlessBuffRarity;
  effectLabel: string;
  desc: string;
  accent: string;
  atkPct?: number;
  hpPct?: number;
  healPct?: number;
  defResPct?: number;
  atkSpeedPct?: number;
  dpRateFlat?: number;
  instantDp?: number;
  skillCdPct?: number;
  reactionDmgPct?: number;
  pyroMagicPct?: number;
  cryoHydroPct?: number;
  electroPct?: number;
  critRateFlat?: number;
  killDpFlat?: number;
  freezeBonusSec?: number;
  shieldAllPct?: number;
  baseHeal?: number;
  overloadShredPct?: number;
}

export interface EndlessBuffModifiers {
  atkMult: number;
  hpMult: number;
  defResMult: number;
  atkSpeedMult: number;
  dpRateBonus: number;
  skillCdMult: number;
  reactionDmgMult: number;
  pyroMagicMult: number;
  cryoHydroMult: number;
  electroMult: number;
  critRateBonus: number;
  killDpBonus: number;
  freezeBonusSec: number;
  overloadShredMult: number;
}

export type EliteAffixId =
  | 'shield_overload'
  | 'elemental_resist'
  | 'split_frenzy'
  | 'swift_vanguard'
  | 'vampiric_armor';

export interface EliteAffixDef {
  id: EliteAffixId;
  name: string;
  short: string;
  desc: string;
  color: string;
  bg: string;
}

export type TempDropBuffId =
  | 'overdrive'
  | 'arcane_surge'
  | 'dp_flux'
  | 'aegis_pulse';

export interface TempDropBuffDef {
  id: TempDropBuffId;
  name: string;
  shortLabel: string;
  desc: string;
  durationSec: number; // 0 = instant
  color: string;
}

export interface ResonanceDef {
  id: string;
  element: AuraElement;
  name: string;
  minCount: number;
  effectLabel: string;
  desc: string;
  accent: string;
  atkSpeedPct?: number;
  reactionDmgPct?: number;
  atkPct?: number;
  defResPct?: number;
  skillCdPct?: number;
  dpRateFlat?: number;
  critRateFlat?: number;
  freezeBonusSec?: number;
  overloadShredPct?: number;
}

export interface TacticalBondDef {
  id: string;
  name: string;
  members: string[];
  effectLabel: string;
  desc: string;
  accent: string;
  atkSpeedPct?: number;
  reactionDmgPct?: number;
  atkPct?: number;
  dpRateFlat?: number;
  critRateFlat?: number;
  freezeBonusSec?: number;
  overloadShredPct?: number;
}

export interface ActiveSynergySummary {
  activeResonanceIds: string[];
  activeBondIds: string[];
  atkSpeedPct: number;
  reactionDmgPct: number;
  atkPct: number;
  defResPct: number;
  skillCdPct: number;
  dpRateFlat: number;
  critRateFlat: number;
  freezeBonusSec: number;
  overloadShredPct: number;
}

export interface EndlessScoreEntry {
  id: string;
  playerName: string;
  playerTitle?: string;
  score: number;
  wave: number;
  kills: number;
  reactions: number;
  buffCount: number;
  eliteKills?: number;
  arcaneCrystals?: number;
  elapsedSeconds: number;
  dateIso: string;
}

export type MilestoneTier = 'bronze' | 'silver' | 'gold' | 'mythic';

export interface EndlessCareerStats {
  bestWave: number;
  bestScore: number;
  totalRuns: number;
  totalKills: number;
  totalReactions: number;
  totalShieldsBroken: number;
  totalBuffsPicked: number;
  totalEliteKills?: number;
  totalArcaneCrystals?: number;
}

export interface MilestoneBadgeDef {
  id: string;
  name: string;
  tier: MilestoneTier;
  metric:
    | 'runs'
    | 'bestWave'
    | 'bestScore'
    | 'totalReactions'
    | 'totalShieldsBroken'
    | 'stagesCleared'
    | 'ch1Clear'
    | 'ch2Clear'
    | 'ch3Clear'
    | 'totalStars';
  target: number;
  desc: string;
  titleReward: string;
  crystalReward: number;
  accent: string;
}

export interface BattleSummary {
  stageId: string;
  stageCode: string;
  stageName: string;
  isEndless?: boolean;
  victory: boolean;
  stars: number;
  durabilityLeft: number;
  durabilityMax: number;
  elapsedSeconds: number;
  kills: number;
  totalEnemies: number;
  waveReached?: number;
  score?: number;
  buffCount?: number;
  eliteKills?: number;
  arcaneCrystals?: number;
  rareMaterialsBonus?: number;
  isNewRecord?: boolean;
  rank?: number;
  reactionsTriggered: number;
  shieldsBroken: number;
  damageTotal: number;
  rewards: StageReward | null;
  reactionBreakdown: Partial<Record<ReactionId, number>>;
  reactionKills?: Partial<Record<ReactionId, number>>;
  unlockedNext?: string;
  committedReactions?: number;
  committedShields?: number;
  committedReactionKills?: Partial<Record<ReactionId, number>>;
}

export interface DailyBountyTaskDef {
  id: string;
  title: string;
  desc: string;
  reactionId: ReactionId | 'any';
  target: number;
  crystalReward: number;
  rareMaterialReward: number;
  goldReward: number;
  accent: string;
}

export interface DailyBountyProgressItem {
  id: string;
  progress: number;
  claimed: boolean;
}

export interface DailyBountyState {
  dateKey: string;
  tasks: DailyBountyProgressItem[];
}

export type BgmScene = 'menu' | 'battle' | 'boss';

export interface AudioSettings {
  masterVolume: number; // 0..1
  sfxVolume: number;    // 0..1
  bgmVolume: number;    // 0..1
  masterMuted: boolean;
  sfxMuted: boolean;
  bgmMuted: boolean;
}

export interface SaveProgress {
  gold: number;
  xp: number;
  shards: number;
  crystals: number;
  rareMaterials: number;
  stageStars: Record<string, number>;
  operatorLevels: Record<string, number>;
  muted: boolean;
  audio: AudioSettings;
  commanderName: string;
  equippedTitle: string | null;
  unlockedAchievements: string[];
  endlessStats: EndlessCareerStats;
  endlessLeaderboard: EndlessScoreEntry[];
  dailyBounties: DailyBountyState;
}

export interface HudSnapshot {
  phase: BattlePhase;
  stageId: string;
  isEndless: boolean;
  score: number;
  dp: number;
  dpMax: number;
  dpRate: number;
  durability: number;
  durabilityMax: number;
  waveCurrent: number;
  waveTotal: number;
  waveCountdown: number;
  waveBanner: string | null;
  enemiesRemaining: number;
  kills: number;
  totalEnemies: number;
  elapsedSeconds: number;
  speed: 1 | 2;
  reactionsCount: number;
  shieldsBroken: number;
  operatorCount: number;
  eliteKills: number;
  arcaneCrystals: number;
  endlessThreatMult?: number;
  activeTempBuffs: Array<{ id: TempDropBuffId; remaining: number; maxDuration: number }>;
  activeBuffs: Array<{ id: string; count: number }>;
  pendingBuffChoices: EndlessBuffDef[] | null;
  redeployCds: Record<string, number>;
  deployedDefIds: Record<string, number>; // defId -> latest uid
  deployedCounts: Record<string, number>; // defId -> deployed copy count
  hazardCountdown: number;
  hazardLabel: string | null;
  synergies: ActiveSynergySummary;
  deployedQuickList: Array<{
    uid: number;
    defId: string;
    name: string;
    label: string;
    hotkey: string | null;
    skillName: string;
    element: ElementType;
    skillCdLeft: number;
    skillCdMax: number;
    skillActiveLeft: number;
    hp: number;
    maxHp: number;
    refundDp: number;
  }>;
  selectedOp: {
    uid: number;
    defId: string;
    label: string;
    hotkey: string | null;
    row: number;
    col: number;
    level: number;
    hp: number;
    maxHp: number;
    shield: number;
    atk: number;
    def: number;
    res: number;
    atkSpeed: number;
    block: number;
    blockedCount: number;
    skillCdLeft: number;
    skillCdMax: number;
    skillActiveLeft: number;
    refundDp: number;
    damageDealt: number;
    healingDone: number;
    reactionsTriggered: number;
    tileBonusLabel: string | null;
    chilled: boolean;
    envStatus: 'cold_dot' | 'heat_dot' | 'cold_sheltered' | 'heat_sheltered' | null;
  } | null;
  chapterEnvRule: 'cold' | 'heat' | null;
  selectedEnemy: {
    uid: number;
    defId: EnemyArchetype;
    name: string;
    category: string;
    element?: AuraElement;
    isFlying?: boolean;
    skillName?: string;
    skillDesc?: string;
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    def: number;
    res: number;
    speed: number;
    auras: Array<{ element: AuraElement; remaining: number }>;
    frozen: boolean;
    superconduct: boolean;
    bossPhase: 1 | 2;
    affixes: EliteAffixId[];
    frenzyTriggered: boolean;
  } | null;
  bossBar: {
    name: string;
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    phase: 1 | 2;
    auras: AuraElement[];
  } | null;
  summary: BattleSummary | null;
}

export interface SerializedSpawnTask {
  waveNumber: number;
  timeAt: number;
  enemyId: EnemyArchetype;
  lane: number;
  spawnCol?: number;
}

export interface SerializedBattleState {
  version: 1;
  savedAt: number;
  stageId: string;
  speed: 1 | 2;
  dp: number;
  durability: number;
  durabilityMax: number;
  elapsed: number;
  simTime: number;
  waveCurrent: number;
  waveTotal: number;
  waveCountdown: number;
  waveStartTimes: number[];
  spawnQueue: SerializedSpawnTask[];
  totalEnemies: number;
  kills: number;
  reactionsCount: number;
  shieldsBroken: number;
  damageTotal: number;
  reactionBreakdown: Partial<Record<ReactionId, number>>;
  operators: ActiveOperator[];
  enemies: ActiveEnemy[];
  redeployCds: Record<string, number>;
  isEndless: boolean;
  score: number;
  endlessWaveIndex: number;
  endlessWaveActive: boolean;
  endlessWaveSpawnedBanner: boolean;
  activeWaveDefIsBoss: boolean;
  activeWaveDefLabel: string;
  buffCounts: Record<string, number>;
  buffMods: EndlessBuffModifiers;
  pendingBuffChoiceIds: string[] | null;
  tileCooldowns: Array<[string, number]>;
  hazardTimer: number;
  endlessLaneCursor: number;
  uidCounter: number;
  wasPaused?: boolean;
  committedReactions?: number;
  committedShields?: number;
  reactionKills?: Partial<Record<ReactionId, number>>;
  committedReactionKills?: Partial<Record<ReactionId, number>>;
  eliteKills?: number;
  arcaneCrystalsEarned?: number;
  tempBuffTimers?: Partial<Record<TempDropBuffId, number>>;
  guaranteedEliteSpawned?: boolean;
}

