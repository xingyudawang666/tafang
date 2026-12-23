import {
  ActiveSynergySummary,
  DailyBountyState,
  DailyBountyTaskDef,
  ElementMeta,
  ElementType,
  EliteAffixDef,
  EliteAffixId,
  EndlessBuffDef,
  EndlessCareerStats,
  EnemyArchetype,
  EnemyDef,
  MilestoneBadgeDef,
  OperatorDef,
  ReactionId,
  ReactionMeta,
  ResonanceDef,
  StageDef,
  TacticalBondDef,
  TempDropBuffDef,
  TempDropBuffId,
  TileFeatureType,
  WaveDef,
} from './types';

export const GRID_ROWS = 6;
export const GRID_COLS = 8;

/**
 * Returns 6 lanes on desktop/web viewports and 5 lanes on mobile or compact heights
 * so tiles stay large and tappable without crowding.
 */
export function detectPreferredGridRows(viewportW?: number, viewportH?: number): number {
  const w = viewportW ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);
  const h = viewportH ?? (typeof window !== 'undefined' ? window.innerHeight : 720);
  return w < 920 || h <= 520 ? 5 : GRID_ROWS;
}
export const MAX_DP = 150;
export const BASE_DP_REGEN = 1.0; // per second
export const RETREAT_REFUND_RATIO = 0.5;
export const BASE_CRIT_RATE = 0.05;
export const BASE_CRIT_MULT = 1.5;

/** Full keyboard top-row skill shortcuts for deployed operators (slots 1–10) */
export const SKILL_HOTKEYS = ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'] as const;

export const TILE_FEATURE_META: Record<
  TileFeatureType,
  { short: string; name: string; effect: string; color: string; bg: string }
> = {
  pyro_vent: {
    short: '火',
    name: '熔焰喷口',
    effect: '周期性喷发火元素附着并灼伤经过敌人',
    color: '#F97316',
    bg: 'rgba(249,115,22,0.2)',
  },
  cryo_glyph: {
    short: '冰',
    name: '寒霜符文',
    effect: '减速并冻结途径敌人 · 驻守干员冷缩 +20%',
    color: '#67E8F9',
    bg: 'rgba(103,232,249,0.18)',
  },
  electro_conduit: {
    short: '雷',
    name: '雷导枢纽',
    effect: '驻守干员攻击 +22% 攻速 +15% · 周期雷击附着',
    color: '#C084FC',
    bg: 'rgba(192,132,252,0.2)',
  },
  dp_crystal: {
    short: '晶',
    name: '聚能晶簇',
    effect: '干员驻守时额外回复 +0.6 部署费用/秒',
    color: '#FBBF24',
    bg: 'rgba(251,191,36,0.18)',
  },
  heal_spring: {
    short: '泉',
    name: '潮汐涌泉',
    effect: '持续治疗驻守干员 · 周期性对经过敌人挂水',
    color: '#34D399',
    bg: 'rgba(52,211,153,0.18)',
  },
  hazard_mine: {
    short: '爆',
    name: '晶爆雷区',
    effect: '敌人踏入时引爆造成范围伤害与硬直（10s 重装填）',
    color: '#F87171',
    bg: 'rgba(248,113,113,0.2)',
  },
  rift_portal: {
    short: '门',
    name: '裂隙暗门',
    effect: '中段伏兵入口，部分敌军会由此直接突袭',
    color: '#E879F9',
    bg: 'rgba(232,121,249,0.2)',
  },
};

export const ELEMENT_META: Record<ElementType, ElementMeta> = {
  pyro: {
    id: 'pyro',
    label: '火',
    auraLabel: '灼烧',
    color: '#F97316',
    bg: 'rgba(249,115,22,0.16)',
    border: 'rgba(249,115,22,0.55)',
    text: '#FDBA74',
    short: '火',
  },
  hydro: {
    id: 'hydro',
    label: '水',
    auraLabel: '潮湿',
    color: '#38BDF8',
    bg: 'rgba(56,189,248,0.16)',
    border: 'rgba(56,189,248,0.55)',
    text: '#7DD3FC',
    short: '水',
  },
  cryo: {
    id: 'cryo',
    label: '冰',
    auraLabel: '寒冷',
    color: '#67E8F9',
    bg: 'rgba(103,232,249,0.16)',
    border: 'rgba(165,243,252,0.6)',
    text: '#CFFAFE',
    short: '冰',
  },
  electro: {
    id: 'electro',
    label: '雷',
    auraLabel: '导电',
    color: '#C084FC',
    bg: 'rgba(192,132,252,0.18)',
    border: 'rgba(192,132,252,0.6)',
    text: '#E9D5FF',
    short: '雷',
  },
  anemo: {
    id: 'anemo',
    label: '风',
    auraLabel: '气流',
    color: '#34D399',
    bg: 'rgba(52,211,153,0.16)',
    border: 'rgba(52,211,153,0.55)',
    text: '#6EE7B7',
    short: '风',
  },
  geo: {
    id: 'geo',
    label: '岩',
    auraLabel: '岩铠',
    color: '#F59E0B',
    bg: 'rgba(245,158,11,0.16)',
    border: 'rgba(245,158,11,0.55)',
    text: '#FCD34D',
    short: '岩',
  },
  physical: {
    id: 'physical',
    label: '物理',
    auraLabel: '无',
    color: '#CBD5E1',
    bg: 'rgba(203,213,225,0.14)',
    border: 'rgba(203,213,225,0.45)',
    text: '#E2E8F0',
    short: '物',
  },
};

export const AURA_DURATIONS: Record<Exclude<ElementType, 'physical'>, number> = {
  pyro: 3.0,
  hydro: 4.0,
  cryo: 3.0,
  electro: 3.0,
  anemo: 2.0,
  geo: 4.0,
};

export const REACTION_LIST: ReactionMeta[] = [
  {
    id: 'vaporize',
    name: '蒸发',
    combo: ['pyro', 'hydro'],
    comboLabel: '火 + 水',
    effect: '火触发 ×1.5 · 水触发 ×2.0 · 附带小范围溅射',
    color: '#FB923C',
    usage: '爆发单体输出，配合苍澜潮湿快速收割高威胁目标',
  },
  {
    id: 'melt',
    name: '融化',
    combo: ['pyro', 'cryo'],
    comboLabel: '火 + 冰',
    effect: '火触发 ×1.5 · 冰触发 ×2.0',
    color: '#FDE047',
    usage: '先挂冰减速再用火系爆发，轻松击穿重装单位',
  },
  {
    id: 'electro_charged',
    name: '感电',
    combo: ['electro', 'hydro'],
    comboLabel: '雷 + 水',
    effect: '雷元素连锁跳跃最多 3 个目标 · 麻痹 0.5 秒',
    color: '#C084FC',
    usage: '应对密集怪群与疾行者，兼顾控场与清杂',
  },
  {
    id: 'frozen',
    name: '冻结',
    combo: ['hydro', 'cryo'],
    comboLabel: '水 + 冰',
    effect: '冻结 2.0 秒（BOSS 0.8 秒），结束后短暂减速',
    color: '#67E8F9',
    usage: '打断冲锋、拖延强敌，为后排争取关键输出时间',
  },
  {
    id: 'overload',
    name: '超载',
    combo: ['pyro', 'electro'],
    comboLabel: '火 + 雷',
    effect: '范围火焰爆炸 · 击退小型敌人 · 额外削盾',
    color: '#F87171',
    usage: '群体爆破与强力破盾，注意击退可能改变阻挡关系',
  },
  {
    id: 'superconduct',
    name: '超导',
    combo: ['electro', 'cryo'],
    comboLabel: '雷 + 冰',
    effect: '范围雷伤 · 降低目标 30% 防御（5 秒）',
    color: '#93C5FD',
    usage: '制造破防窗口，大幅提升狙击与近卫物理输出',
  },
  {
    id: 'swirl',
    name: '扩散',
    combo: ['anemo', 'pyro'],
    comboLabel: '风 + 任意元素',
    effect: '将目标已有附着扩散至周围敌人并延长 1 秒',
    color: '#34D399',
    usage: '把单体元素转为群体附着，成倍放大反应覆盖率',
  },
  {
    id: 'crystallize',
    name: '结晶',
    combo: ['geo', 'pyro'],
    comboLabel: '岩 + 火/水/冰/雷',
    effect: '生成基于攻击力的元素护盾保护前排干员',
    color: '#FBBF24',
    usage: '大幅提高前排重装与先锋的生存与抗压能力',
  },
];

export const REACTION_BY_ID: Record<ReactionId, ReactionMeta> = REACTION_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ReactionId, ReactionMeta>
);

export const OPERATORS: OperatorDef[] = [
  {
    id: 'fengren',
    name: '锋刃',
    codename: 'BLADE',
    role: '先锋',
    element: 'pyro',
    damageType: 'physical',
    cost: 8,
    hp: 700,
    atk: 120,
    def: 60,
    res: 10,
    atkSpeed: 1.0,
    block: 2,
    deployCd: 6,
    redeployCd: 12,
    rangeType: 'around1',
    rangeLabel: '周围 1 格范围近战',
    skillName: '战地补给',
    skillDesc: '8 秒内每秒额外回复 1 点费用，并提升自身攻速',
    traitDesc: '挥砍周围 1 格所有敌人并附带火附着，部署后回费提升',
    skillCd: 18,
    skillDuration: 8,
    accent: '#F97316',
  },
  {
    id: 'panshi',
    name: '磐石',
    codename: 'BASTION',
    role: '重装',
    element: 'geo',
    damageType: 'physical',
    cost: 16,
    hp: 2600,
    atk: 90,
    def: 220,
    res: 20,
    atkSpeed: 0.8,
    block: 3,
    deployCd: 9,
    redeployCd: 20,
    rangeType: 'around1',
    rangeLabel: '周围 1 格范围近战',
    skillName: '岩铠坚守',
    skillDesc: '获得 30% 最大生命的岩盾，阻挡 +1，减伤 25%（10 秒）',
    traitDesc: '高阻挡前排，横扫周围 1 格敌人触发岩附着与结晶护盾',
    skillCd: 22,
    skillDuration: 10,
    accent: '#F59E0B',
  },
  {
    id: 'chiyan',
    name: '赤焰',
    codename: 'EMBER',
    role: '术师',
    element: 'pyro',
    damageType: 'magic',
    cost: 18,
    hp: 650,
    atk: 260,
    def: 40,
    res: 30,
    atkSpeed: 0.7,
    block: 1,
    deployCd: 10,
    redeployCd: 20,
    rangeType: 'row',
    rangeLabel: '一整行法术',
    skillName: '烈焰风暴',
    skillDesc: '5 秒内持续灼烧整行所有敌人并施加火附着',
    traitDesc: '高额整行法术爆发，攻击附带灼烧；可庇护周围 3×3 友军抵御极寒',
    skillCd: 22,
    skillDuration: 5,
    accent: '#EA580C',
  },
  {
    id: 'shuangyu',
    name: '霜语',
    codename: 'FROST',
    role: '术师',
    element: 'cryo',
    damageType: 'magic',
    cost: 17,
    hp: 620,
    atk: 220,
    def: 38,
    res: 30,
    atkSpeed: 0.8,
    block: 1,
    deployCd: 9,
    redeployCd: 20,
    rangeType: 'row',
    rangeLabel: '一整行法术',
    skillName: '寒霜领域',
    skillDesc: '对整行敌人造成冰伤与减速，高概率冻结整行目标',
    traitDesc: '整行寒冰压制附带减速，对潮湿必触发冻结；可庇护周围 3×3 友军抵御炽热',
    skillCd: 20,
    skillDuration: 0,
    accent: '#38BDF8',
  },
  {
    id: 'mingxian',
    name: '鸣弦',
    codename: 'VOLT',
    role: '狙击',
    element: 'electro',
    damageType: 'physical',
    cost: 12,
    hp: 560,
    atk: 180,
    def: 35,
    res: 15,
    atkSpeed: 1.4,
    block: 1,
    deployCd: 8,
    redeployCd: 20,
    rangeType: 'row',
    rangeLabel: '一整行远程',
    skillName: '连锁电弧',
    skillDesc: '释放高能雷弧打击整行最多 4 个目标并施加导电',
    traitDesc: '超远整行高速远程射击，攻击附带雷附着',
    skillCd: 14,
    skillDuration: 0,
    accent: '#A855F7',
  },
  {
    id: 'canglan',
    name: '苍澜',
    codename: 'TIDE',
    role: '医疗',
    element: 'hydro',
    damageType: 'magic',
    isHealer: true,
    cost: 14,
    hp: 600,
    atk: 80,
    def: 35,
    res: 20,
    atkSpeed: 1.0,
    block: 1,
    deployCd: 8,
    redeployCd: 20,
    rangeType: 'around1',
    rangeLabel: '周围 1 格治疗',
    skillName: '潮汐治愈',
    skillDesc: '大幅治疗周围 3×3 友军并对范围内敌人施加潮湿',
    traitDesc: '持续治疗生命最低友军，溅射范围潮湿配合反应',
    skillCd: 16,
    skillDuration: 0,
    accent: '#0EA5E9',
  },
  {
    id: 'jifeng',
    name: '疾风',
    codename: 'GALE',
    role: '近卫',
    element: 'anemo',
    damageType: 'physical',
    cost: 13,
    hp: 900,
    atk: 150,
    def: 80,
    res: 15,
    atkSpeed: 1.1,
    block: 2,
    deployCd: 8,
    redeployCd: 20,
    rangeType: 'around1',
    rangeLabel: '周围 1 格范围近战',
    skillName: '旋风击退',
    skillDesc: '风压击退前方 2 格敌人并触发扩散反应',
    traitDesc: '双阻挡近卫，横扫周围 1 格敌人并触发风元素扩散',
    skillCd: 15,
    skillDuration: 0,
    accent: '#10B981',
  },
  {
    id: 'yingxi',
    name: '影袭',
    codename: 'WRAITH',
    role: '特种',
    element: 'physical',
    damageType: 'physical',
    cost: 10,
    hp: 520,
    atk: 200,
    def: 45,
    res: 10,
    atkSpeed: 1.6,
    block: 1,
    deployCd: 7,
    redeployCd: 9,
    rangeType: 'around1',
    rangeLabel: '周围 1 格范围 / 空降',
    skillName: '空降突袭',
    skillDesc: '对周围 1 格造成爆发物理伤害（部署时自动触发一次）',
    traitDesc: '再部署仅 9 秒，范围斩击周围 1 格敌人，适合切后排与补刀',
    skillCd: 10,
    skillDuration: 0,
    accent: '#94A3B8',
  },
];

export const OPERATOR_BY_ID: Record<string, OperatorDef> = OPERATORS.reduce(
  (acc, op) => {
    acc[op.id] = op;
    return acc;
  },
  {} as Record<string, OperatorDef>
);

export const ENEMIES: Record<EnemyArchetype, EnemyDef> = {
  grunt: {
    id: 'grunt',
    name: '游兵',
    category: '普通',
    hp: 400,
    shield: 0,
    atk: 60,
    def: 20,
    res: 0,
    speed: 0.8,
    atkInterval: 1.25,
    rangeTiles: 0.35,
    reward: 10,
    leakCost: 1,
    knockbackResist: 0,
    radius: 0.34,
    desc: '均衡的基础裂隙步兵，无特殊机制。',
    color: '#94A3B8',
  },
  runner: {
    id: 'runner',
    name: '疾行者',
    category: '快速',
    hp: 260,
    shield: 0,
    atk: 50,
    def: 10,
    res: 0,
    speed: 1.6,
    atkInterval: 0.95,
    rangeTiles: 0.32,
    reward: 12,
    leakCost: 1,
    knockbackResist: 0,
    radius: 0.28,
    desc: '移速极快但生命较低，易突破薄弱防线。',
    color: '#34D399',
  },
  heavy: {
    id: 'heavy',
    name: '重甲兵',
    category: '重装',
    hp: 1400,
    shield: 0,
    atk: 90,
    def: 180,
    res: 20,
    speed: 0.5,
    atkInterval: 1.5,
    rangeTiles: 0.38,
    reward: 25,
    leakCost: 1,
    knockbackResist: 0.55,
    radius: 0.43,
    desc: '极高物理防御，需法术伤害、超导破防或融化爆发。',
    color: '#64748B',
  },
  shielder: {
    id: 'shielder',
    name: '盾卫',
    category: '护盾',
    hp: 600,
    shield: 500,
    shieldElement: 'geo',
    atk: 70,
    def: 60,
    res: 10,
    speed: 0.6,
    atkInterval: 1.4,
    rangeTiles: 0.36,
    reward: 20,
    leakCost: 1,
    knockbackResist: 0.35,
    radius: 0.4,
    desc: '自带 500 点岩元素护盾，超载与高频元素可加速破盾。',
    color: '#D97706',
  },
  caster: {
    id: 'caster',
    name: '术师怪',
    category: '远程法伤',
    hp: 500,
    shield: 0,
    atk: 120,
    def: 20,
    res: 30,
    speed: 0.6,
    atkInterval: 2.0,
    rangeTiles: 2.25,
    reward: 20,
    leakCost: 1,
    knockbackResist: 0,
    radius: 0.34,
    desc: '在射程内停下远程施放法球，威胁后排脆皮与医疗。',
    color: '#A78BFA',
  },
  healer: {
    id: 'healer',
    name: '治愈者',
    category: '辅助',
    hp: 450,
    shield: 0,
    atk: 40,
    def: 20,
    res: 20,
    speed: 0.6,
    atkInterval: 1.6,
    rangeTiles: 1.9,
    reward: 25,
    leakCost: 1,
    knockbackResist: 0,
    radius: 0.32,
    desc: '周期性治疗周围敌人，建议空降特种优先点杀。',
    color: '#2DD4BF',
  },
  breaker: {
    id: 'breaker',
    name: '破阵者',
    category: '精英',
    hp: 3000,
    shield: 0,
    atk: 180,
    def: 120,
    res: 30,
    speed: 0.55,
    atkInterval: 1.4,
    rangeTiles: 0.42,
    reward: 60,
    leakCost: 2,
    isElite: true,
    knockbackResist: 0.75,
    radius: 0.48,
    desc: '周期性猛击并短暂加速冲锋，需重装阻挡配合控制。',
    color: '#EF4444',
  },
  boss_molten: {
    id: 'boss_molten',
    name: '熔核巨像',
    category: 'BOSS',
    element: 'pyro',
    skillName: '熔岩轰击 · 护卫召唤',
    skillDesc: '火属性范围溅射；半血展开 2400 火盾并召唤护卫突袭。',
    hp: 12000,
    shield: 0,
    shieldElement: 'pyro',
    atk: 300,
    def: 150,
    res: 40,
    speed: 0.35,
    atkInterval: 1.9,
    rangeTiles: 1.25,
    reward: 300,
    leakCost: 5,
    isBoss: true,
    knockbackResist: 1.0,
    radius: 0.62,
    desc: '熔岩溅射范围伤害；半血触发狂暴阶段，展开护盾并召唤护卫！',
    color: '#DC2626',
  },
  bomber: {
    id: 'bomber',
    name: '爆裂虫',
    category: '自爆',
    element: 'pyro',
    skillName: '烈焰自爆',
    skillDesc: '接触干员或死亡时引爆 1.25 格火元素溅射。',
    hp: 310,
    shield: 0,
    atk: 260,
    def: 15,
    res: 10,
    speed: 1.25,
    atkInterval: 1.0,
    rangeTiles: 0.35,
    reward: 18,
    leakCost: 1,
    knockbackResist: 0,
    radius: 0.3,
    desc: '高速逼近并在死亡或接触干员时引爆火伤溅射，建议远程提前点杀。',
    color: '#FB923C',
  },
  cryo_archer: {
    id: 'cryo_archer',
    name: '霜箭游侠',
    category: '远程冰伤',
    element: 'cryo',
    skillName: '寒霜箭矢',
    skillDesc: '命中目标后降低其 25% 攻击速度持续 2.8 秒。',
    hp: 520,
    shield: 0,
    atk: 110,
    def: 25,
    res: 25,
    speed: 0.65,
    atkInterval: 1.9,
    rangeTiles: 2.55,
    reward: 24,
    leakCost: 1,
    knockbackResist: 0.1,
    radius: 0.33,
    desc: '超远射程冰霜箭矢，命中会短暂降低干员攻击速度。',
    color: '#67E8F9',
  },
  storm_weaver: {
    id: 'storm_weaver',
    name: '雷鸣织法者',
    category: '精英法术',
    element: 'electro',
    skillName: '连锁电弧',
    skillDesc: '雷电在邻近最多 2 名干员间跳跃传导法伤。',
    hp: 1150,
    shield: 420,
    shieldElement: 'electro',
    atk: 165,
    def: 45,
    res: 35,
    speed: 0.55,
    atkInterval: 2.1,
    rangeTiles: 2.4,
    reward: 48,
    leakCost: 2,
    isElite: true,
    knockbackResist: 0.35,
    radius: 0.4,
    desc: '携带雷元素护盾，施放连锁电弧最多击中 2 名邻近干员。',
    color: '#C084FC',
  },
  splitter: {
    id: 'splitter',
    name: '裂变史莱姆',
    category: '分裂',
    element: 'hydro',
    skillName: '水体裂变',
    skillDesc: '自带潮湿附着，阵亡时分裂出 2 只高速子体。',
    hp: 760,
    shield: 0,
    atk: 75,
    def: 30,
    res: 20,
    speed: 0.62,
    atkInterval: 1.35,
    rangeTiles: 0.35,
    reward: 22,
    leakCost: 1,
    knockbackResist: 0.15,
    radius: 0.39,
    desc: '自带潮湿体表，被击败后会分裂出 2 只高速「分裂子体」。',
    color: '#38BDF8',
  },
  mini_slime: {
    id: 'mini_slime',
    name: '分裂子体',
    category: '快速',
    element: 'hydro',
    skillName: '水漾奔袭',
    skillDesc: '潮湿小型水体，高速冲击防线缺口。',
    hp: 190,
    shield: 0,
    atk: 38,
    def: 8,
    res: 5,
    speed: 1.42,
    atkInterval: 1.0,
    rangeTiles: 0.3,
    reward: 6,
    leakCost: 1,
    knockbackResist: 0,
    radius: 0.23,
    desc: '裂变史莱姆死亡后分裂出的小型水体，需防范围漏怪。',
    color: '#7DD3FC',
  },
  wraith: {
    id: 'wraith',
    name: '影隙幽魂',
    category: '潜行',
    element: 'electro',
    skillName: '相位潜行',
    skillDesc: '周期隐身穿透阻挡；触发元素反应可立即显形。',
    hp: 620,
    shield: 0,
    atk: 115,
    def: 15,
    res: 45,
    speed: 1.05,
    atkInterval: 1.2,
    rangeTiles: 0.34,
    reward: 32,
    leakCost: 2,
    knockbackResist: 0.25,
    radius: 0.35,
    desc: '周期性进入相位潜行并穿透阻挡，触发元素反应或冻结可强行显形！',
    color: '#818CF8',
  },
  glacier_colossus: {
    id: 'glacier_colossus',
    name: '冰晶巨坦',
    category: '精英重甲',
    element: 'cryo',
    skillName: '凛冬震击',
    skillDesc: '每次攻击附带寒雾，迟滞 1.25 格内干员攻速。',
    hp: 2600,
    shield: 1100,
    shieldElement: 'cryo',
    atk: 195,
    def: 165,
    res: 28,
    speed: 0.44,
    atkInterval: 1.65,
    rangeTiles: 0.44,
    reward: 75,
    leakCost: 2,
    isElite: true,
    knockbackResist: 0.85,
    radius: 0.5,
    desc: '厚重冰晶护盾与高额护甲，攻击会释放寒雾迟滞周围干员；火系融化破盾最佳。',
    color: '#22D3EE',
  },
  boss_tempest: {
    id: 'boss_tempest',
    name: '雷暴主宰',
    category: 'BOSS',
    element: 'electro',
    skillName: '雷暴狂潮 · 暗影召唤',
    skillDesc: '范围雷球轰击；半血展开 2800 雷盾并召唤雷鸣织法者与幽魂。',
    hp: 15500,
    shield: 0,
    shieldElement: 'electro',
    atk: 310,
    def: 135,
    res: 45,
    speed: 0.38,
    atkInterval: 1.75,
    rangeTiles: 1.9,
    reward: 420,
    leakCost: 5,
    isBoss: true,
    knockbackResist: 1.0,
    radius: 0.64,
    desc: '雷暴溅射范围电弧；半血展开 2800 雷盾并召唤雷鸣织法者与影隙幽魂突袭！',
    color: '#A855F7',
  },
  pyro_imp: {
    id: 'pyro_imp',
    name: '炎烬魔灵',
    category: '火系突袭',
    element: 'pyro',
    skillName: '燃烬爪击',
    skillDesc: '出生携带火附着，周期性对阻挡干员附加额外法术灼伤。',
    hp: 460,
    shield: 0,
    atk: 105,
    def: 18,
    res: 32,
    speed: 1.18,
    atkInterval: 1.15,
    rangeTiles: 0.35,
    reward: 22,
    leakCost: 1,
    knockbackResist: 0.1,
    radius: 0.31,
    desc: '天生炽热的快速小怪，自带灼烧体表，建议用水/冰干员触发蒸发或融化速清。',
    color: '#F97316',
  },
  hydro_siren: {
    id: 'hydro_siren',
    name: '潮汐妖灵',
    category: '水系辅助',
    element: 'hydro',
    skillName: '净潮涟漪',
    skillDesc: '周期性净化周围友军减速并回复 18% 生命，远程释放水弹。',
    hp: 740,
    shield: 0,
    atk: 98,
    def: 22,
    res: 42,
    speed: 0.56,
    atkInterval: 2.0,
    rangeTiles: 2.35,
    reward: 34,
    leakCost: 1,
    knockbackResist: 0.15,
    radius: 0.36,
    desc: '强化型水系支援怪，会解除同伴寒霜并群疗，需优先使用影袭或雷系点杀。',
    color: '#0EA5E9',
  },
  anemo_harpy: {
    id: 'anemo_harpy',
    name: '疾风斥候',
    category: '飞行加速',
    element: 'anemo',
    isFlying: true,
    skillName: '顺风疾驰',
    skillDesc: '无法被地面阻挡；周期性掀动风环提升周围友军 45% 移速。',
    hp: 560,
    shield: 0,
    atk: 92,
    def: 20,
    res: 30,
    speed: 1.05,
    atkInterval: 1.25,
    rangeTiles: 1.15,
    reward: 28,
    leakCost: 1,
    knockbackResist: 0.2,
    radius: 0.34,
    desc: '低空滑翔的风元素斥候，无法被地面干员阻挡！必须依靠远程狙击/术师及时点杀或冻结击落。',
    color: '#34D399',
  },
  geo_sentinel: {
    id: 'geo_sentinel',
    name: '岩卫哨兵',
    category: '岩系护盾',
    element: 'geo',
    skillName: '岩壁共鸣',
    skillDesc: '出生带岩盾，周期性为自身与最近友军重塑岩盾。',
    hp: 1080,
    shield: 480,
    shieldElement: 'geo',
    atk: 125,
    def: 120,
    res: 26,
    speed: 0.48,
    atkInterval: 1.75,
    rangeTiles: 0.4,
    reward: 40,
    leakCost: 2,
    knockbackResist: 0.7,
    radius: 0.41,
    desc: '会不断刷新岩盾的石构造体，建议利用超载强力破盾或超导降低物防。',
    color: '#F59E0B',
  },
  ember_knight: {
    id: 'ember_knight',
    name: '烬火骑士',
    category: '精英火甲',
    element: 'pyro',
    skillName: '烈焰裂斩',
    skillDesc: '重型火盾护体，周期性释放横向烈焰冲击波灼伤相邻干员。',
    hp: 2950,
    shield: 1250,
    shieldElement: 'pyro',
    atk: 235,
    def: 155,
    res: 38,
    speed: 0.5,
    atkInterval: 1.6,
    rangeTiles: 0.55,
    reward: 88,
    leakCost: 2,
    isElite: true,
    knockbackResist: 0.85,
    radius: 0.5,
    desc: '熔岩锻造的精英重装骑士，烈焰裂斩具备范围法伤，水系蒸发是最佳克制手段。',
    color: '#EA580C',
  },
  sky_scout: {
    id: 'sky_scout',
    name: '裂隙翼蝠',
    category: '飞行突袭',
    element: 'electro',
    isFlying: true,
    skillName: '高空俯冲',
    skillDesc: '高速低空飞行且无视所有地面阻挡，跃过防线直扑基地。',
    hp: 360,
    shield: 0,
    atk: 65,
    def: 12,
    res: 15,
    speed: 1.28,
    atkInterval: 1.15,
    rangeTiles: 0.9,
    reward: 16,
    leakCost: 1,
    knockbackResist: 0.1,
    radius: 0.31,
    desc: '裂隙中呼啸而出的高速飞蝠，无法被任何干员阻挡，需在整行射程内快速拦截。',
    color: '#A855F7',
  },
  frost_gargoyle: {
    id: 'frost_gargoyle',
    name: '寒霜翼妖',
    category: '飞行冰卫',
    element: 'cryo',
    isFlying: true,
    skillName: '凛霜俯射',
    skillDesc: '无法被阻挡；自带冰晶护盾并远程发射寒冰弹迟滞目标。',
    hp: 640,
    shield: 360,
    shieldElement: 'cryo',
    atk: 115,
    def: 35,
    res: 32,
    speed: 0.88,
    atkInterval: 1.75,
    rangeTiles: 2.1,
    reward: 32,
    leakCost: 1,
    knockbackResist: 0.35,
    radius: 0.37,
    desc: '披挂寒冰护盾的空中翼妖，无法被阻挡且会远距离迟滞干员，火系融化破盾效率极高。',
    color: '#38BDF8',
  },
  pyro_drake: {
    id: 'pyro_drake',
    name: '炽翼飞龙',
    category: '精英飞行',
    element: 'pyro',
    isFlying: true,
    isElite: true,
    skillName: '龙息俯冲',
    skillDesc: '精英空中单位，无法被阻挡；喷吐炽热火球轰击前方干员。',
    hp: 1550,
    shield: 520,
    shieldElement: 'pyro',
    atk: 175,
    def: 55,
    res: 36,
    speed: 0.78,
    atkInterval: 1.7,
    rangeTiles: 2.2,
    reward: 68,
    leakCost: 2,
    knockbackResist: 0.65,
    radius: 0.44,
    desc: '凌空盘旋的精英火龙，无法被地面阻挡并喷吐火球压制防线，推荐鸣弦与霜语协同击落。',
    color: '#F97316',
  },
  boss_starforge: {
    id: 'boss_starforge',
    name: '焚星主宰',
    category: 'BOSS',
    element: 'geo',
    skillName: '星陨天罚 · 曜岩护盾',
    skillDesc: '远程抛射星火陨石范围轰击；半血展开 3400 曜岩护盾并召唤烬火骑士与炎烬魔灵。',
    hp: 19500,
    shield: 0,
    shieldElement: 'geo',
    atk: 345,
    def: 165,
    res: 48,
    speed: 0.34,
    atkInterval: 1.85,
    rangeTiles: 2.2,
    reward: 560,
    leakCost: 6,
    isBoss: true,
    knockbackResist: 1.0,
    radius: 0.67,
    desc: '第三章终局首领，掌控熔火与星岩之力！半血触发全路星陨天罚并召唤精锐护卫。',
    color: '#FBBF24',
  },
  pyro_grenadier: {
    id: 'pyro_grenadier',
    name: '炽焰掷弹兵',
    category: '远程爆破',
    element: 'pyro',
    skillName: '爆裂火雷',
    skillDesc: '超远距离抛射火焰手雷，命中目标及周围 1 格干员造成范围爆破伤害。',
    hp: 760,
    shield: 0,
    atk: 135,
    def: 30,
    res: 28,
    speed: 0.48,
    atkInterval: 2.35,
    rangeTiles: 3.1,
    reward: 36,
    leakCost: 1,
    knockbackResist: 0.2,
    radius: 0.36,
    desc: '远程炮手单位，站在后排向干员阵地抛射爆裂火雷，建议用高机动近卫或狙击优先点杀。',
    color: '#F97316',
  },
  cryo_mortar: {
    id: 'cryo_mortar',
    name: '霜晶迫击炮',
    category: '远程寒炮',
    element: 'cryo',
    isElite: true,
    skillName: '极寒榴弹',
    skillDesc: '超远距离发射冰晶迫击弹，造成范围伤害并迟滞落点周围所有干员。',
    hp: 1180,
    shield: 380,
    shieldElement: 'cryo',
    atk: 145,
    def: 52,
    res: 32,
    speed: 0.42,
    atkInterval: 2.7,
    rangeTiles: 3.6,
    reward: 48,
    leakCost: 2,
    knockbackResist: 0.55,
    radius: 0.41,
    desc: '重型远程精英炮手，自带冰晶护盾并以寒霜榴弹覆盖范围减速，推荐火系融化破盾。',
    color: '#38BDF8',
  },
  electro_sniper: {
    id: 'electro_sniper',
    name: '雷霆狙击手',
    category: '远程狙击',
    element: 'electro',
    skillName: '跨路雷弹',
    skillDesc: '极远射程（可瞄准相邻路），发射高速高伤穿甲雷霆弹狙击关键干员。',
    hp: 690,
    shield: 180,
    shieldElement: 'electro',
    atk: 195,
    def: 26,
    res: 36,
    speed: 0.52,
    atkInterval: 2.45,
    rangeTiles: 4.1,
    reward: 42,
    leakCost: 1,
    knockbackResist: 0.25,
    radius: 0.35,
    desc: '远程精准射手，可跨相邻道路锁定干员，单发爆发极高，注意部署重装与医疗保护后排。',
    color: '#C084FC',
  },
};

export const CHAPTER_1_STAGES: StageDef[] = [
  {
    id: '1-1',
    code: '1-1',
    chapter: 1,
    name: '边境哨站',
    subtitle: '六路布防、费用与基础阻挡教学（7 波）',
    theme: 'outpost',
    initialDp: 135,
    baseDurability: 10,
    parTimeSeconds: 140,
    tip: '六路战场正式展开！赤焰、霜语与鸣弦可覆盖一整行，先部署锋刃回费再稳固防线。',
    failureHint: '建议在中路部署锋刃回费，用鸣弦或赤焰守住整行通道并灵活轮换阻挡。',
    mainEnemies: ['grunt', 'runner'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [{ enemyId: 'grunt', count: 4, interval: 1.8 }],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [{ enemyId: 'grunt', count: 5, interval: 1.6 }],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'grunt', count: 4, interval: 1.5 },
          { enemyId: 'runner', count: 2, interval: 1.6 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 6,
        entries: [
          { enemyId: 'grunt', count: 5, interval: 1.4 },
          { enemyId: 'runner', count: 3, interval: 1.4 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'grunt', count: 6, interval: 1.3 },
          { enemyId: 'runner', count: 4, interval: 1.3 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'grunt', count: 6, interval: 1.2 },
          { enemyId: 'runner', count: 5, interval: 1.2 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 8,
        label: '第 7 波 · 全线合围推进',
        entries: [
          { enemyId: 'grunt', count: 8, interval: 1.1 },
          { enemyId: 'runner', count: 5, interval: 1.15 },
        ],
      },
    ],
    reward: { gold: 240, xp: 120, shards: 1 },
  },
  {
    id: '1-2',
    code: '1-2',
    chapter: 1,
    name: '林间通道',
    subtitle: '六路快速突袭与聚能回费实战（7 波）',
    theme: 'forest',
    initialDp: 130,
    baseDurability: 10,
    parTimeSeconds: 155,
    tip: '疾行者会在林间六路间穿插走位，利用聚能晶簇加速回费并配置整行远程压制！',
    failureHint: '疾行者会在未受阻挡时来回穿梭换路，建议多行部署鸣弦或赤焰构建交叉火力网。',
    mainEnemies: ['grunt', 'runner'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    tileFeatures: [
      { row: 1, col: 2, type: 'dp_crystal' },
      { row: 4, col: 2, type: 'dp_crystal' },
      { row: 2, col: 3, type: 'heal_spring' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [{ enemyId: 'grunt', count: 5, interval: 1.7 }],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'runner', count: 4, interval: 1.5 },
          { enemyId: 'grunt', count: 4, interval: 1.5 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'grunt', count: 6, interval: 1.35 },
          { enemyId: 'runner', count: 4, interval: 1.35 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'runner', count: 6, interval: 1.25 },
          { enemyId: 'grunt', count: 5, interval: 1.3 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'runner', count: 7, interval: 1.15 },
          { enemyId: 'shielder', count: 2, interval: 2.2 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'grunt', count: 7, interval: 1.15 },
          { enemyId: 'runner', count: 6, interval: 1.1 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 8,
        label: '第 7 波 · 林间疾行总攻',
        entries: [
          { enemyId: 'runner', count: 9, interval: 1.0 },
          { enemyId: 'shielder', count: 2, interval: 2.0 },
          { enemyId: 'grunt', count: 6, interval: 1.1 },
        ],
      },
    ],
    reward: { gold: 300, xp: 160, shards: 1 },
  },
  {
    id: '1-3',
    code: '1-3',
    chapter: 1,
    name: '裂隙边缘',
    subtitle: '裂谷禁部署地形 · 飞行翼蝠与护盾破防（8 波）',
    theme: 'rift',
    initialDp: 130,
    baseDurability: 10,
    parTimeSeconds: 175,
    tip: '注意紫色裂谷格不可部署干员！空中裂隙翼蝠无视阻挡，务必部署整行远程（鸣弦/赤焰/霜语）击落。',
    failureHint: '绕开裂谷部署防线，同时利用熔焰喷口配合鸣弦超载破除盾卫岩盾并拦截空中翼蝠。',
    mainEnemies: ['grunt', 'shielder', 'heavy', 'sky_scout'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    blockedCells: [
      { row: 1, col: 3 },
      { row: 4, col: 3 },
      { row: 2, col: 5 },
      { row: 3, col: 5 },
    ],
    tileFeatures: [
      { row: 0, col: 5, type: 'pyro_vent' },
      { row: 5, col: 5, type: 'pyro_vent' },
      { row: 2, col: 1, type: 'dp_crystal' },
      { row: 3, col: 1, type: 'dp_crystal' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [{ enemyId: 'grunt', count: 5, interval: 1.6 }],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'shielder', count: 2, interval: 2.1 },
          { enemyId: 'grunt', count: 5, interval: 1.45 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'sky_scout', count: 4, interval: 1.6 },
          { enemyId: 'grunt', count: 5, interval: 1.4 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'heavy', count: 2, interval: 2.4 },
          { enemyId: 'sky_scout', count: 4, interval: 1.5 },
          { enemyId: 'runner', count: 4, interval: 1.3 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'shielder', count: 3, interval: 1.9 },
          { enemyId: 'heavy', count: 2, interval: 2.2 },
          { enemyId: 'sky_scout', count: 5, interval: 1.4 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'heavy', count: 3, interval: 2.1 },
          { enemyId: 'grunt', count: 7, interval: 1.2 },
          { enemyId: 'sky_scout', count: 5, interval: 1.35 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 7,
        entries: [
          { enemyId: 'shielder', count: 4, interval: 1.8 },
          { enemyId: 'heavy', count: 3, interval: 2.0 },
          { enemyId: 'runner', count: 5, interval: 1.15 },
        ],
      },
      {
        waveNumber: 8,
        prepDelay: 8,
        label: '第 8 波 · 空地裂隙总攻',
        entries: [
          { enemyId: 'sky_scout', count: 7, interval: 1.2 },
          { enemyId: 'shielder', count: 4, interval: 1.7 },
          { enemyId: 'heavy', count: 3, interval: 2.0 },
        ],
      },
    ],
    reward: { gold: 380, xp: 210, shards: 2 },
  },
  {
    id: '1-4',
    code: '1-4',
    chapter: 1,
    name: '断桥防线',
    subtitle: '断桥裂谷地形 · 术师治愈与空袭压力测试（8 波）',
    theme: 'bridge',
    initialDp: 135,
    baseDurability: 10,
    parTimeSeconds: 185,
    tip: '断桥四处裂谷不可部署！注意空中疾风斥候与治愈者协同加速推进，善用整行法师与影袭点杀。',
    failureHint: '疾风斥候与裂隙翼蝠均无法被阻挡，建议在 6 条路均布防整行远程输出并辅以影袭切后排。',
    mainEnemies: ['grunt', 'runner', 'shielder', 'heavy', 'caster', 'healer', 'sky_scout', 'anemo_harpy', 'breaker'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    blockedCells: [
      { row: 0, col: 3 },
      { row: 2, col: 4 },
      { row: 3, col: 4 },
      { row: 5, col: 3 },
    ],
    tileFeatures: [
      { row: 1, col: 2, type: 'heal_spring' },
      { row: 4, col: 2, type: 'heal_spring' },
      { row: 0, col: 2, type: 'electro_conduit' },
      { row: 5, col: 2, type: 'electro_conduit' },
      { row: 2, col: 5, type: 'hazard_mine' },
      { row: 3, col: 5, type: 'hazard_mine' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'grunt', count: 6, interval: 1.4 },
          { enemyId: 'runner', count: 4, interval: 1.35 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'caster', count: 3, interval: 2.1 },
          { enemyId: 'sky_scout', count: 4, interval: 1.5 },
          { enemyId: 'grunt', count: 5, interval: 1.3 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'healer', count: 2, interval: 2.2 },
          { enemyId: 'shielder', count: 3, interval: 1.9 },
          { enemyId: 'grunt', count: 5, interval: 1.25 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'anemo_harpy', count: 3, interval: 1.8 },
          { enemyId: 'heavy', count: 3, interval: 2.0 },
          { enemyId: 'caster', count: 2, interval: 2.0 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'sky_scout', count: 6, interval: 1.25 },
          { enemyId: 'runner', count: 5, interval: 1.15 },
          { enemyId: 'healer', count: 2, interval: 2.2 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'heavy', count: 4, interval: 1.9 },
          { enemyId: 'caster', count: 3, interval: 1.9 },
          { enemyId: 'anemo_harpy', count: 3, interval: 1.6 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 7,
        entries: [
          { enemyId: 'breaker', count: 1, interval: 2.5, lane: 2 },
          { enemyId: 'shielder', count: 3, interval: 1.8 },
          { enemyId: 'sky_scout', count: 6, interval: 1.2 },
        ],
      },
      {
        waveNumber: 8,
        prepDelay: 8,
        label: '第 8 波 · 破阵者空地总攻',
        entries: [
          { enemyId: 'breaker', count: 2, interval: 3.2 },
          { enemyId: 'anemo_harpy', count: 4, interval: 1.5 },
          { enemyId: 'grunt', count: 7, interval: 1.0 },
          { enemyId: 'runner', count: 5, interval: 1.05 },
        ],
      },
    ],
    reward: { gold: 460, xp: 280, shards: 2 },
  },
  {
    id: '1-5',
    code: '1-5',
    chapter: 1,
    name: '熔核巨像',
    subtitle: '第一章首领战：阶段护盾与空地协同突防（9 波）',
    theme: 'volcano',
    initialDp: 145,
    baseDurability: 10,
    parTimeSeconds: 225,
    tip: '熔核巨像半血展开熔岩护盾并召唤护卫，整行赤焰/霜语/鸣弦可跨列轰击，善用雷导枢纽爆发！',
    failureHint: '中路建议磐石 + 苍澜扛住熔核巨像，六路均需部署整行远程防范裂隙翼蝠漏怪。',
    mainEnemies: ['shielder', 'heavy', 'caster', 'healer', 'breaker', 'sky_scout', 'boss_molten'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    tileFeatures: [
      { row: 2, col: 0, type: 'dp_crystal' },
      { row: 3, col: 0, type: 'dp_crystal' },
      { row: 2, col: 2, type: 'electro_conduit' },
      { row: 3, col: 2, type: 'heal_spring' },
      { row: 0, col: 5, type: 'pyro_vent' },
      { row: 5, col: 5, type: 'pyro_vent' },
    ],
    hazard: {
      type: 'ash_storm',
      interval: 18,
      label: '余烬风暴',
    },
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'grunt', count: 6, interval: 1.3 },
          { enemyId: 'runner', count: 4, interval: 1.3 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'shielder', count: 3, interval: 1.7 },
          { enemyId: 'sky_scout', count: 4, interval: 1.5 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'caster', count: 3, interval: 2.0 },
          { enemyId: 'heavy', count: 2, interval: 2.1 },
          { enemyId: 'grunt', count: 5, interval: 1.2 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'healer', count: 2, interval: 2.2 },
          { enemyId: 'heavy', count: 3, interval: 1.9 },
          { enemyId: 'sky_scout', count: 5, interval: 1.35 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'breaker', count: 1, interval: 2.5, lane: 2 },
          { enemyId: 'runner', count: 6, interval: 1.1 },
          { enemyId: 'shielder', count: 3, interval: 1.7 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'anemo_harpy', count: 4, interval: 1.5 },
          { enemyId: 'caster', count: 3, interval: 1.8 },
          { enemyId: 'heavy', count: 3, interval: 1.9 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 7,
        entries: [
          { enemyId: 'breaker', count: 1, interval: 2.5, lane: 3 },
          { enemyId: 'sky_scout', count: 6, interval: 1.2 },
          { enemyId: 'shielder', count: 4, interval: 1.6 },
        ],
      },
      {
        waveNumber: 8,
        prepDelay: 8,
        entries: [
          { enemyId: 'breaker', count: 2, interval: 3.0 },
          { enemyId: 'healer', count: 2, interval: 2.0 },
          { enemyId: 'runner', count: 6, interval: 1.05 },
        ],
      },
      {
        waveNumber: 9,
        prepDelay: 9,
        isBossWave: true,
        label: '第 9 波 · 熔核巨像降临',
        entries: [
          { enemyId: 'boss_molten', count: 1, interval: 2.0, lane: 2 },
          { enemyId: 'shielder', count: 3, interval: 2.1 },
          { enemyId: 'sky_scout', count: 5, interval: 1.6 },
          { enemyId: 'grunt', count: 6, interval: 1.5 },
        ],
      },
    ],
    reward: { gold: 720, xp: 420, shards: 3, rareMaterials: 1 },
  },
];

export const CHAPTER_2_STAGES: StageDef[] = [
  {
    id: '2-1',
    code: '2-1',
    chapter: 2,
    name: '极寒前哨',
    subtitle: '极寒环境（需赤焰3×3庇护） · 史莱姆与翼妖登场（8 波）',
    theme: 'glacier',
    initialDp: 145,
    baseDurability: 10,
    parTimeSeconds: 185,
    tip: '【第二章极寒法则】除赤焰外，所有防御塔必须部署在赤焰周围 3×3 范围内，否则每秒受到 1 点寒冷扣血！',
    failureHint: '开局优先放置赤焰并把其他干员围绕赤焰 3×3 部署；可用额外赤焰覆盖更多行清扫裂变子体。',
    mainEnemies: ['grunt', 'splitter', 'mini_slime', 'cryo_archer', 'frost_gargoyle', 'shielder'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    tileFeatures: [
      { row: 1, col: 2, type: 'cryo_glyph' },
      { row: 4, col: 2, type: 'cryo_glyph' },
      { row: 2, col: 1, type: 'heal_spring' },
      { row: 3, col: 1, type: 'dp_crystal' },
      { row: 0, col: 4, type: 'pyro_vent' },
      { row: 5, col: 4, type: 'pyro_vent' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'grunt', count: 5, interval: 1.5 },
          { enemyId: 'splitter', count: 2, interval: 2.4 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'cryo_archer', count: 3, interval: 2.1 },
          { enemyId: 'splitter', count: 3, interval: 2.1 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'frost_gargoyle', count: 2, interval: 2.4 },
          { enemyId: 'runner', count: 5, interval: 1.25 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'shielder', count: 3, interval: 1.9 },
          { enemyId: 'cryo_archer', count: 3, interval: 1.9 },
          { enemyId: 'splitter', count: 3, interval: 1.9 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'frost_gargoyle', count: 3, interval: 2.1 },
          { enemyId: 'sky_scout', count: 5, interval: 1.4 },
          { enemyId: 'heavy', count: 2, interval: 2.2 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'splitter', count: 5, interval: 1.6 },
          { enemyId: 'cryo_archer', count: 4, interval: 1.8 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 7,
        entries: [
          { enemyId: 'heavy', count: 3, interval: 2.0 },
          { enemyId: 'frost_gargoyle', count: 4, interval: 1.9 },
          { enemyId: 'runner', count: 5, interval: 1.15 },
        ],
      },
      {
        waveNumber: 8,
        prepDelay: 8,
        label: '第 8 波 · 寒霜裂变群冲锋',
        entries: [
          { enemyId: 'splitter', count: 6, interval: 1.4 },
          { enemyId: 'frost_gargoyle', count: 4, interval: 1.8 },
          { enemyId: 'cryo_archer', count: 4, interval: 1.7 },
        ],
      },
    ],
    reward: { gold: 560, xp: 340, shards: 2 },
  },
  {
    id: '2-2',
    code: '2-2',
    chapter: 2,
    name: '蚀火矿脉',
    subtitle: '极寒扣血 × 爆裂虫与余烬风暴（9 波）',
    theme: 'volcano',
    initialDp: 150,
    baseDurability: 10,
    parTimeSeconds: 210,
    tip: '保持防线紧贴赤焰周围 3×3 取暖；爆裂虫不会触发空中碰撞，晶爆雷区可快速清扫地面虫群！',
    failureHint: '第 2 章严寒环境下切忌孤立放塔，建议由 2 名赤焰构成南北双热源矩阵庇护全队。',
    mainEnemies: ['bomber', 'splitter', 'heavy', 'shielder', 'caster', 'frost_gargoyle'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    tileFeatures: [
      { row: 0, col: 4, type: 'hazard_mine' },
      { row: 2, col: 5, type: 'hazard_mine' },
      { row: 3, col: 5, type: 'hazard_mine' },
      { row: 5, col: 4, type: 'hazard_mine' },
      { row: 2, col: 3, type: 'pyro_vent' },
      { row: 3, col: 3, type: 'pyro_vent' },
      { row: 1, col: 1, type: 'dp_crystal' },
      { row: 4, col: 1, type: 'dp_crystal' },
    ],
    hazard: {
      type: 'ash_storm',
      interval: 15,
      label: '余烬风暴',
    },
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'grunt', count: 5, interval: 1.4 },
          { enemyId: 'bomber', count: 3, interval: 2.0 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'bomber', count: 5, interval: 1.6 },
          { enemyId: 'splitter', count: 3, interval: 2.1 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'frost_gargoyle', count: 3, interval: 2.1 },
          { enemyId: 'caster', count: 3, interval: 2.0 },
          { enemyId: 'bomber', count: 4, interval: 1.5 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'heavy', count: 3, interval: 1.9 },
          { enemyId: 'shielder', count: 3, interval: 1.8 },
          { enemyId: 'sky_scout', count: 5, interval: 1.35 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'bomber', count: 6, interval: 1.35 },
          { enemyId: 'splitter', count: 4, interval: 1.8 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'caster', count: 4, interval: 1.8 },
          { enemyId: 'frost_gargoyle', count: 4, interval: 1.8 },
          { enemyId: 'heavy', count: 3, interval: 1.9 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 7,
        entries: [
          { enemyId: 'bomber', count: 7, interval: 1.25 },
          { enemyId: 'shielder', count: 4, interval: 1.7 },
          { enemyId: 'runner', count: 5, interval: 1.1 },
        ],
      },
      {
        waveNumber: 8,
        prepDelay: 7,
        entries: [
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.6 },
          { enemyId: 'heavy', count: 4, interval: 1.8 },
          { enemyId: 'bomber', count: 6, interval: 1.2 },
        ],
      },
      {
        waveNumber: 9,
        prepDelay: 8,
        label: '第 9 波 · 爆裂狂潮突袭',
        entries: [
          { enemyId: 'bomber', count: 9, interval: 1.1 },
          { enemyId: 'shielder', count: 4, interval: 1.6 },
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.6 },
        ],
      },
    ],
    reward: { gold: 640, xp: 390, shards: 3 },
  },
  {
    id: '2-3',
    code: '2-3',
    chapter: 2,
    name: '影隙回廊',
    subtitle: '极寒庇护 × 潜行幽魂与裂隙暗门（9 波）',
    theme: 'rift',
    initialDp: 150,
    baseDurability: 10,
    parTimeSeconds: 215,
    tip: '影隙幽魂会潜行穿透阻挡，中段暗门会有伏兵突入；部署赤焰取暖并用雷导枢纽/冻结显形！',
    failureHint: '建议双赤焰保护上下半区阵型，霜语与鸣弦覆盖整行显形并拦截空中疾风斥候。',
    mainEnemies: ['wraith', 'runner', 'bomber', 'cryo_archer', 'anemo_harpy', 'frost_gargoyle', 'breaker'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    tileFeatures: [
      { row: 1, col: 4, type: 'rift_portal' },
      { row: 4, col: 4, type: 'rift_portal' },
      { row: 2, col: 2, type: 'electro_conduit' },
      { row: 3, col: 2, type: 'electro_conduit' },
      { row: 0, col: 1, type: 'cryo_glyph' },
      { row: 5, col: 1, type: 'heal_spring' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'grunt', count: 6, interval: 1.35 },
          { enemyId: 'wraith', count: 2, interval: 2.4 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'wraith', count: 2, interval: 2.2, lane: 1, spawnCol: 4 },
          { enemyId: 'runner', count: 5, interval: 1.25 },
          { enemyId: 'cryo_archer', count: 3, interval: 2.0 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'wraith', count: 3, interval: 2.0, lane: 4, spawnCol: 4 },
          { enemyId: 'bomber', count: 4, interval: 1.5 },
          { enemyId: 'frost_gargoyle', count: 3, interval: 2.0 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'anemo_harpy', count: 4, interval: 1.6 },
          { enemyId: 'cryo_archer', count: 4, interval: 1.8 },
          { enemyId: 'healer', count: 2, interval: 2.1 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'wraith', count: 4, interval: 1.7, lane: 1, spawnCol: 4 },
          { enemyId: 'bomber', count: 5, interval: 1.4 },
          { enemyId: 'shielder', count: 3, interval: 1.8 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'breaker', count: 1, interval: 2.5, lane: 2 },
          { enemyId: 'frost_gargoyle', count: 4, interval: 1.8 },
          { enemyId: 'wraith', count: 3, interval: 1.7, lane: 4, spawnCol: 4 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 7,
        entries: [
          { enemyId: 'anemo_harpy', count: 5, interval: 1.45 },
          { enemyId: 'heavy', count: 3, interval: 2.0 },
          { enemyId: 'bomber', count: 5, interval: 1.3 },
        ],
      },
      {
        waveNumber: 8,
        prepDelay: 7,
        entries: [
          { enemyId: 'wraith', count: 4, interval: 1.6, lane: 1, spawnCol: 4 },
          { enemyId: 'wraith', count: 4, interval: 1.6, lane: 4, spawnCol: 4 },
          { enemyId: 'cryo_archer', count: 4, interval: 1.7 },
        ],
      },
      {
        waveNumber: 9,
        prepDelay: 8,
        label: '第 9 波 · 暗门双路总攻',
        entries: [
          { enemyId: 'breaker', count: 2, interval: 3.0 },
          { enemyId: 'wraith', count: 4, interval: 1.5, lane: 1, spawnCol: 4 },
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.6 },
          { enemyId: 'anemo_harpy', count: 4, interval: 1.4 },
        ],
      },
    ],
    reward: { gold: 700, xp: 430, shards: 3 },
  },
  {
    id: '2-4',
    code: '2-4',
    chapter: 2,
    name: '冰雷交汇',
    subtitle: '极寒扣血 × 冰晶巨坦与雷鸣织法者（10 波）',
    theme: 'storm',
    initialDp: 155,
    baseDurability: 10,
    parTimeSeconds: 245,
    tip: '极寒寒潮加上关卡持续极寒，务必让防线紧依赤焰周围 3×3！赤焰整行融化是对抗冰晶巨坦与寒霜翼妖核心。',
    failureHint: '冰晶巨坦拥有厚重冰盾，多部署赤焰既能护全队免受寒冷扣血，又能整行融化破盾！',
    mainEnemies: ['glacier_colossus', 'storm_weaver', 'frost_gargoyle', 'cryo_archer', 'splitter', 'wraith'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    tileFeatures: [
      { row: 1, col: 2, type: 'electro_conduit' },
      { row: 2, col: 2, type: 'dp_crystal' },
      { row: 3, col: 2, type: 'dp_crystal' },
      { row: 4, col: 2, type: 'electro_conduit' },
      { row: 2, col: 4, type: 'pyro_vent' },
      { row: 3, col: 4, type: 'pyro_vent' },
      { row: 0, col: 0, type: 'heal_spring' },
      { row: 5, col: 0, type: 'heal_spring' },
    ],
    hazard: {
      type: 'frost_snap',
      interval: 17,
      label: '极寒寒潮',
    },
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'splitter', count: 4, interval: 1.8 },
          { enemyId: 'cryo_archer', count: 3, interval: 2.0 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'frost_gargoyle', count: 4, interval: 1.8 },
          { enemyId: 'shielder', count: 3, interval: 1.8 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'storm_weaver', count: 2, interval: 2.5 },
          { enemyId: 'bomber', count: 4, interval: 1.6 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'glacier_colossus', count: 1, interval: 2.5, lane: 2 },
          { enemyId: 'cryo_archer', count: 4, interval: 1.7 },
          { enemyId: 'wraith', count: 3, interval: 2.0 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.6 },
          { enemyId: 'storm_weaver', count: 2, interval: 2.4 },
          { enemyId: 'splitter', count: 4, interval: 1.7 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'glacier_colossus', count: 1, interval: 2.8, lane: 3 },
          { enemyId: 'anemo_harpy', count: 4, interval: 1.5 },
          { enemyId: 'bomber', count: 5, interval: 1.4 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 7,
        entries: [
          { enemyId: 'storm_weaver', count: 3, interval: 2.2 },
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.5 },
          { enemyId: 'wraith', count: 3, interval: 1.8 },
        ],
      },
      {
        waveNumber: 8,
        prepDelay: 7,
        entries: [
          { enemyId: 'glacier_colossus', count: 2, interval: 3.2 },
          { enemyId: 'cryo_archer', count: 4, interval: 1.6 },
          { enemyId: 'splitter', count: 5, interval: 1.5 },
        ],
      },
      {
        waveNumber: 9,
        prepDelay: 8,
        entries: [
          { enemyId: 'storm_weaver', count: 3, interval: 2.0 },
          { enemyId: 'frost_gargoyle', count: 6, interval: 1.4 },
          { enemyId: 'wraith', count: 4, interval: 1.6 },
        ],
      },
      {
        waveNumber: 10,
        prepDelay: 8,
        label: '第 10 波 · 冰雷精英合围',
        entries: [
          { enemyId: 'glacier_colossus', count: 2, interval: 3.0 },
          { enemyId: 'storm_weaver', count: 3, interval: 2.0 },
          { enemyId: 'frost_gargoyle', count: 6, interval: 1.35 },
          { enemyId: 'wraith', count: 4, interval: 1.5 },
        ],
      },
    ],
    reward: { gold: 800, xp: 480, shards: 4, rareMaterials: 1 },
  },
  {
    id: '2-5',
    code: '2-5',
    chapter: 2,
    name: '雷暴主宰',
    subtitle: '第二章终局首领：极寒庇护 × 雷暴狂潮（10 波）',
    theme: 'citadel',
    initialDp: 160,
    baseDurability: 10,
    parTimeSeconds: 265,
    tip: '离子涌动定期回复 8 费用并挂雷；围绕赤焰 3×3 构筑防线抵御极寒，集中整行技能破除雷暴主宰雷盾！',
    failureHint: '全队须处于赤焰 3×3 庇护圈内免受每秒扣血；首领半血时会从暗门召怪并飞来寒霜翼妖，保留技能清场。',
    mainEnemies: ['boss_tempest', 'storm_weaver', 'glacier_colossus', 'frost_gargoyle', 'wraith', 'bomber', 'cryo_archer'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    tileFeatures: [
      { row: 2, col: 0, type: 'dp_crystal' },
      { row: 3, col: 0, type: 'dp_crystal' },
      { row: 1, col: 2, type: 'electro_conduit' },
      { row: 2, col: 2, type: 'heal_spring' },
      { row: 3, col: 2, type: 'heal_spring' },
      { row: 4, col: 2, type: 'cryo_glyph' },
      { row: 0, col: 5, type: 'rift_portal' },
      { row: 5, col: 5, type: 'rift_portal' },
      { row: 2, col: 4, type: 'pyro_vent' },
      { row: 3, col: 4, type: 'hazard_mine' },
    ],
    hazard: {
      type: 'ion_surge',
      interval: 15,
      label: '离子涌动',
    },
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'splitter', count: 5, interval: 1.6 },
          { enemyId: 'bomber', count: 4, interval: 1.6 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'frost_gargoyle', count: 4, interval: 1.8 },
          { enemyId: 'cryo_archer', count: 3, interval: 1.8 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'storm_weaver', count: 2, interval: 2.4 },
          { enemyId: 'wraith', count: 3, interval: 1.9, lane: 0, spawnCol: 5 },
          { enemyId: 'bomber', count: 4, interval: 1.5 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'glacier_colossus', count: 1, interval: 2.5, lane: 2 },
          { enemyId: 'healer', count: 2, interval: 2.2 },
          { enemyId: 'frost_gargoyle', count: 4, interval: 1.7 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'anemo_harpy', count: 5, interval: 1.45 },
          { enemyId: 'storm_weaver', count: 2, interval: 2.3 },
          { enemyId: 'wraith', count: 3, interval: 1.8, lane: 5, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'breaker', count: 2, interval: 2.8 },
          { enemyId: 'cryo_archer', count: 4, interval: 1.7 },
          { enemyId: 'bomber', count: 5, interval: 1.35 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 7,
        entries: [
          { enemyId: 'glacier_colossus', count: 1, interval: 2.6, lane: 4 },
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.5 },
          { enemyId: 'storm_weaver', count: 3, interval: 2.1 },
        ],
      },
      {
        waveNumber: 8,
        prepDelay: 7,
        entries: [
          { enemyId: 'breaker', count: 2, interval: 2.8 },
          { enemyId: 'wraith', count: 4, interval: 1.6, lane: 0, spawnCol: 5 },
          { enemyId: 'anemo_harpy', count: 5, interval: 1.4 },
        ],
      },
      {
        waveNumber: 9,
        prepDelay: 8,
        entries: [
          { enemyId: 'glacier_colossus', count: 2, interval: 3.0 },
          { enemyId: 'frost_gargoyle', count: 6, interval: 1.4 },
          { enemyId: 'storm_weaver', count: 3, interval: 2.0 },
        ],
      },
      {
        waveNumber: 10,
        prepDelay: 9,
        isBossWave: true,
        label: '第 10 波 · 雷暴主宰降临',
        entries: [
          { enemyId: 'boss_tempest', count: 1, interval: 2.0, lane: 2 },
          { enemyId: 'storm_weaver', count: 2, interval: 3.2 },
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.7 },
          { enemyId: 'wraith', count: 3, interval: 2.2, lane: 5, spawnCol: 5 },
        ],
      },
    ],
    reward: { gold: 1050, xp: 600, shards: 5, rareMaterials: 2 },
  },
];

export const CHAPTER_3_STAGES: StageDef[] = [
  {
    id: '3-1',
    code: '3-1',
    chapter: 3,
    name: '炎烬回廊',
    subtitle: '炽热环境（需霜语3×3庇护） · 飞龙与岩卫登场（10 波）',
    theme: 'volcano',
    initialDp: 155,
    baseDurability: 10,
    parTimeSeconds: 245,
    tip: '【第三章炽热法则】除霜语外，所有防御塔必须部署在霜语周围 3×3 范围内，否则每秒受到 1 点炽热扣血！',
    failureHint: '优先部署霜语形成冷却庇护圈，她的一整行冰伤可与炎烬魔灵/炽翼飞龙高频触发融化秒杀。',
    mainEnemies: ['pyro_imp', 'geo_sentinel', 'pyro_drake', 'shielder', 'bomber'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    tileFeatures: [
      { row: 2, col: 0, type: 'dp_crystal' },
      { row: 3, col: 0, type: 'dp_crystal' },
      { row: 1, col: 2, type: 'heal_spring' },
      { row: 4, col: 2, type: 'electro_conduit' },
      { row: 0, col: 5, type: 'pyro_vent' },
      { row: 5, col: 5, type: 'pyro_vent' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'pyro_imp', count: 6, interval: 1.4 },
          { enemyId: 'grunt', count: 5, interval: 1.5 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'geo_sentinel', count: 2, interval: 2.3 },
          { enemyId: 'pyro_imp', count: 6, interval: 1.3 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'sky_scout', count: 5, interval: 1.4 },
          { enemyId: 'bomber', count: 4, interval: 1.5 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'pyro_drake', count: 1, interval: 2.5, lane: 2 },
          { enemyId: 'geo_sentinel', count: 3, interval: 2.1 },
          { enemyId: 'pyro_imp', count: 6, interval: 1.25 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'shielder', count: 4, interval: 1.7 },
          { enemyId: 'bomber', count: 5, interval: 1.35 },
          { enemyId: 'sky_scout', count: 5, interval: 1.3 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'pyro_drake', count: 2, interval: 2.8 },
          { enemyId: 'pyro_imp', count: 8, interval: 1.15 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 7,
        entries: [
          { enemyId: 'geo_sentinel', count: 4, interval: 1.9 },
          { enemyId: 'caster', count: 3, interval: 1.9 },
          { enemyId: 'bomber', count: 5, interval: 1.3 },
        ],
      },
      {
        waveNumber: 8,
        prepDelay: 7,
        entries: [
          { enemyId: 'pyro_drake', count: 2, interval: 2.5 },
          { enemyId: 'heavy', count: 4, interval: 1.8 },
          { enemyId: 'pyro_imp', count: 7, interval: 1.1 },
        ],
      },
      {
        waveNumber: 9,
        prepDelay: 8,
        entries: [
          { enemyId: 'geo_sentinel', count: 4, interval: 1.8 },
          { enemyId: 'sky_scout', count: 6, interval: 1.2 },
          { enemyId: 'bomber', count: 6, interval: 1.2 },
        ],
      },
      {
        waveNumber: 10,
        prepDelay: 8,
        label: '第 10 波 · 飞龙岩火总攻',
        entries: [
          { enemyId: 'pyro_drake', count: 3, interval: 2.4 },
          { enemyId: 'geo_sentinel', count: 4, interval: 1.8 },
          { enemyId: 'pyro_imp', count: 9, interval: 1.05 },
        ],
      },
    ],
    reward: { gold: 780, xp: 460, shards: 3 },
  },
  {
    id: '3-2',
    code: '3-2',
    chapter: 3,
    name: '潮汐暗渠',
    subtitle: '炽热庇护 × 空中加速群与净潮妖灵（10 波）',
    theme: 'abyss',
    initialDp: 160,
    baseDurability: 10,
    parTimeSeconds: 250,
    tip: '潮汐妖灵净化减速并群疗，疾风斥候与寒霜翼妖结队从空中突袭；全阵紧随霜语 3×3 范围防烫伤！',
    failureHint: '建议部署双霜语保护上下两区干员，鸣弦与影袭重点打击空中加速群和后排妖灵。',
    mainEnemies: ['hydro_siren', 'anemo_harpy', 'frost_gargoyle', 'splitter', 'wraith', 'cryo_archer'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    tileFeatures: [
      { row: 2, col: 0, type: 'dp_crystal' },
      { row: 3, col: 0, type: 'dp_crystal' },
      { row: 1, col: 2, type: 'cryo_glyph' },
      { row: 4, col: 2, type: 'cryo_glyph' },
      { row: 2, col: 5, type: 'rift_portal' },
      { row: 3, col: 5, type: 'rift_portal' },
      { row: 0, col: 4, type: 'hazard_mine' },
      { row: 5, col: 4, type: 'hazard_mine' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'anemo_harpy', count: 4, interval: 1.5 },
          { enemyId: 'splitter', count: 3, interval: 1.9 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'hydro_siren', count: 2, interval: 2.3 },
          { enemyId: 'anemo_harpy', count: 4, interval: 1.5 },
          { enemyId: 'wraith', count: 2, interval: 2.1, lane: 2, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'frost_gargoyle', count: 4, interval: 1.7 },
          { enemyId: 'cryo_archer', count: 3, interval: 1.8 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'hydro_siren', count: 3, interval: 2.1 },
          { enemyId: 'anemo_harpy', count: 5, interval: 1.35 },
          { enemyId: 'splitter', count: 4, interval: 1.7 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'sky_scout', count: 6, interval: 1.2 },
          { enemyId: 'wraith', count: 3, interval: 1.8, lane: 3, spawnCol: 5 },
          { enemyId: 'cryo_archer', count: 4, interval: 1.7 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.55 },
          { enemyId: 'hydro_siren', count: 3, interval: 2.0 },
          { enemyId: 'heavy', count: 3, interval: 1.9 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 7,
        entries: [
          { enemyId: 'anemo_harpy', count: 6, interval: 1.25 },
          { enemyId: 'splitter', count: 5, interval: 1.5 },
          { enemyId: 'wraith', count: 3, interval: 1.7, lane: 2, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 8,
        prepDelay: 7,
        entries: [
          { enemyId: 'hydro_siren', count: 3, interval: 2.0 },
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.5 },
          { enemyId: 'cryo_archer', count: 4, interval: 1.6 },
        ],
      },
      {
        waveNumber: 9,
        prepDelay: 8,
        entries: [
          { enemyId: 'anemo_harpy', count: 6, interval: 1.2 },
          { enemyId: 'sky_scout', count: 6, interval: 1.15 },
          { enemyId: 'wraith', count: 4, interval: 1.6, lane: 3, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 10,
        prepDelay: 8,
        label: '第 10 波 · 疾风暗门奇袭',
        entries: [
          { enemyId: 'hydro_siren', count: 4, interval: 1.9 },
          { enemyId: 'anemo_harpy', count: 7, interval: 1.15 },
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.45 },
          { enemyId: 'wraith', count: 4, interval: 1.5, lane: 2, spawnCol: 5 },
        ],
      },
    ],
    reward: { gold: 880, xp: 520, shards: 3, rareMaterials: 1 },
  },
  {
    id: '3-3',
    code: '3-3',
    chapter: 3,
    name: '疾风祭坛',
    subtitle: '炽热环境 × 星陨火雨与炽翼飞龙（11 波）',
    theme: 'abyss',
    initialDp: 160,
    baseDurability: 10,
    parTimeSeconds: 270,
    tip: '星陨火雨与炽热地表并存，务必将团队集中部署在霜语 3×3 寒霜庇护内！利用星陨挂火打出高额融化。',
    failureHint: '烬火骑士裂斩伤及周边，尽量将重装放在霜语庇护圈前侧吸收伤害并靠苍澜群疗稳住血线。',
    mainEnemies: ['ember_knight', 'pyro_drake', 'anemo_harpy', 'pyro_imp', 'geo_sentinel', 'wraith'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    tileFeatures: [
      { row: 2, col: 0, type: 'dp_crystal' },
      { row: 3, col: 0, type: 'dp_crystal' },
      { row: 2, col: 2, type: 'heal_spring' },
      { row: 3, col: 2, type: 'heal_spring' },
      { row: 1, col: 3, type: 'electro_conduit' },
      { row: 4, col: 3, type: 'electro_conduit' },
      { row: 0, col: 4, type: 'hazard_mine' },
      { row: 5, col: 4, type: 'hazard_mine' },
    ],
    hazard: {
      type: 'meteor_rain',
      interval: 14,
      label: '星陨火雨',
    },
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'pyro_imp', count: 6, interval: 1.3 },
          { enemyId: 'anemo_harpy', count: 4, interval: 1.5 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'geo_sentinel', count: 3, interval: 2.1 },
          { enemyId: 'pyro_imp', count: 6, interval: 1.2 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'pyro_drake', count: 2, interval: 2.6 },
          { enemyId: 'wraith', count: 3, interval: 1.9 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'ember_knight', count: 1, interval: 2.5, lane: 2 },
          { enemyId: 'hydro_siren', count: 2, interval: 2.3 },
          { enemyId: 'pyro_imp', count: 6, interval: 1.15 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'anemo_harpy', count: 6, interval: 1.3 },
          { enemyId: 'geo_sentinel', count: 3, interval: 2.0 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'pyro_drake', count: 2, interval: 2.4 },
          { enemyId: 'bomber', count: 6, interval: 1.25 },
          { enemyId: 'wraith', count: 3, interval: 1.7 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 7,
        entries: [
          { enemyId: 'ember_knight', count: 1, interval: 2.5, lane: 3 },
          { enemyId: 'anemo_harpy', count: 5, interval: 1.35 },
          { enemyId: 'hydro_siren', count: 2, interval: 2.1 },
        ],
      },
      {
        waveNumber: 8,
        prepDelay: 7,
        entries: [
          { enemyId: 'pyro_drake', count: 3, interval: 2.2 },
          { enemyId: 'geo_sentinel', count: 4, interval: 1.8 },
        ],
      },
      {
        waveNumber: 9,
        prepDelay: 7,
        entries: [
          { enemyId: 'ember_knight', count: 2, interval: 3.0 },
          { enemyId: 'wraith', count: 4, interval: 1.6 },
          { enemyId: 'pyro_imp', count: 7, interval: 1.05 },
        ],
      },
      {
        waveNumber: 10,
        prepDelay: 8,
        entries: [
          { enemyId: 'pyro_drake', count: 3, interval: 2.1 },
          { enemyId: 'anemo_harpy', count: 6, interval: 1.2 },
          { enemyId: 'geo_sentinel', count: 3, interval: 1.9 },
        ],
      },
      {
        waveNumber: 11,
        prepDelay: 8,
        label: '第 11 波 · 烬火双骑与龙群总攻',
        entries: [
          { enemyId: 'ember_knight', count: 2, interval: 2.9 },
          { enemyId: 'pyro_drake', count: 3, interval: 2.1 },
          { enemyId: 'anemo_harpy', count: 6, interval: 1.2 },
        ],
      },
    ],
    reward: { gold: 980, xp: 600, shards: 4, rareMaterials: 1 },
  },
  {
    id: '3-4',
    code: '3-4',
    chapter: 3,
    name: '熔岩双塔',
    subtitle: '炽热庇护 × 全元素精英联军试炼（11 波）',
    theme: 'volcano',
    initialDp: 165,
    baseDurability: 10,
    parTimeSeconds: 280,
    tip: '全系精英加上双侧空袭与暗门伏兵！务必维持双霜语庇护矩阵，并善用 Q–P 全键盘技能爆发。',
    failureHint: '同时防备地面的烬火骑士/冰晶巨坦与空中的炽翼飞龙/寒霜翼妖，霜语整行技能是稳阵核心。',
    mainEnemies: ['ember_knight', 'glacier_colossus', 'storm_weaver', 'pyro_drake', 'frost_gargoyle', 'geo_sentinel', 'hydro_siren', 'anemo_harpy'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    tileFeatures: [
      { row: 2, col: 0, type: 'dp_crystal' },
      { row: 3, col: 0, type: 'dp_crystal' },
      { row: 1, col: 2, type: 'electro_conduit' },
      { row: 4, col: 2, type: 'cryo_glyph' },
      { row: 2, col: 2, type: 'heal_spring' },
      { row: 3, col: 2, type: 'heal_spring' },
      { row: 0, col: 5, type: 'rift_portal' },
      { row: 5, col: 5, type: 'rift_portal' },
    ],
    hazard: {
      type: 'ash_storm',
      interval: 15,
      label: '余烬风暴',
    },
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'geo_sentinel', count: 3, interval: 2.0 },
          { enemyId: 'pyro_imp', count: 6, interval: 1.2 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'storm_weaver', count: 2, interval: 2.3 },
          { enemyId: 'anemo_harpy', count: 4, interval: 1.4, lane: 0, spawnCol: 5 },
          { enemyId: 'frost_gargoyle', count: 3, interval: 1.8 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'hydro_siren', count: 3, interval: 2.1 },
          { enemyId: 'bomber', count: 5, interval: 1.35 },
          { enemyId: 'pyro_drake', count: 2, interval: 2.4 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'ember_knight', count: 1, interval: 2.6, lane: 1 },
          { enemyId: 'glacier_colossus', count: 1, interval: 2.6, lane: 4 },
          { enemyId: 'wraith', count: 3, interval: 1.8, lane: 5, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'storm_weaver', count: 3, interval: 2.1 },
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.5 },
          { enemyId: 'geo_sentinel', count: 3, interval: 1.9 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'pyro_drake', count: 3, interval: 2.2 },
          { enemyId: 'bomber', count: 6, interval: 1.2 },
          { enemyId: 'anemo_harpy', count: 5, interval: 1.3 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 7,
        entries: [
          { enemyId: 'ember_knight', count: 2, interval: 2.9 },
          { enemyId: 'hydro_siren', count: 3, interval: 2.0 },
          { enemyId: 'wraith', count: 4, interval: 1.6, lane: 0, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 8,
        prepDelay: 7,
        entries: [
          { enemyId: 'glacier_colossus', count: 2, interval: 2.9 },
          { enemyId: 'pyro_drake', count: 2, interval: 2.3 },
          { enemyId: 'storm_weaver', count: 3, interval: 2.0 },
        ],
      },
      {
        waveNumber: 9,
        prepDelay: 7,
        entries: [
          { enemyId: 'anemo_harpy', count: 6, interval: 1.25 },
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.45 },
          { enemyId: 'geo_sentinel', count: 4, interval: 1.8 },
        ],
      },
      {
        waveNumber: 10,
        prepDelay: 8,
        entries: [
          { enemyId: 'ember_knight', count: 2, interval: 2.8 },
          { enemyId: 'glacier_colossus', count: 1, interval: 2.8, lane: 2 },
          { enemyId: 'pyro_drake', count: 3, interval: 2.1 },
        ],
      },
      {
        waveNumber: 11,
        prepDelay: 8,
        label: '第 11 波 · 全元素精英总攻',
        entries: [
          { enemyId: 'ember_knight', count: 2, interval: 2.8 },
          { enemyId: 'glacier_colossus', count: 2, interval: 2.8 },
          { enemyId: 'pyro_drake', count: 3, interval: 2.0 },
          { enemyId: 'storm_weaver', count: 3, interval: 1.9 },
        ],
      },
    ],
    reward: { gold: 1120, xp: 680, shards: 4, rareMaterials: 2 },
  },
  {
    id: '3-5',
    code: '3-5',
    chapter: 3,
    name: '焚星主宰',
    subtitle: '第三章终局首领：炽热庇护 × 星陨天罚（12 波）',
    theme: 'abyss',
    initialDp: 170,
    baseDurability: 10,
    parTimeSeconds: 310,
    tip: '全章最终决战！除霜语外全部干员须在霜语 3×3 庇护内免受炽热扣血；焚星主宰半血展开曜岩护盾与星陨天罚！',
    failureHint: '建议双霜语配合双苍澜保护六路阵型核心，首领半血阶段爆发鸣弦与赤焰触发超载/融化速破 3400 护盾。',
    mainEnemies: ['boss_starforge', 'ember_knight', 'pyro_drake', 'frost_gargoyle', 'geo_sentinel', 'hydro_siren', 'anemo_harpy', 'pyro_imp'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    tileFeatures: [
      { row: 2, col: 0, type: 'dp_crystal' },
      { row: 3, col: 0, type: 'dp_crystal' },
      { row: 1, col: 2, type: 'electro_conduit' },
      { row: 2, col: 2, type: 'heal_spring' },
      { row: 3, col: 2, type: 'heal_spring' },
      { row: 4, col: 2, type: 'cryo_glyph' },
      { row: 2, col: 4, type: 'pyro_vent' },
      { row: 3, col: 4, type: 'pyro_vent' },
      { row: 0, col: 5, type: 'rift_portal' },
      { row: 5, col: 5, type: 'hazard_mine' },
    ],
    hazard: {
      type: 'meteor_rain',
      interval: 13,
      label: '星陨火雨',
    },
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'pyro_imp', count: 6, interval: 1.2 },
          { enemyId: 'anemo_harpy', count: 4, interval: 1.45 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'geo_sentinel', count: 3, interval: 2.1 },
          { enemyId: 'hydro_siren', count: 2, interval: 2.2 },
          { enemyId: 'wraith', count: 2, interval: 1.9, lane: 0, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'frost_gargoyle', count: 4, interval: 1.7 },
          { enemyId: 'bomber', count: 5, interval: 1.35 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'ember_knight', count: 1, interval: 2.5, lane: 2 },
          { enemyId: 'storm_weaver', count: 2, interval: 2.2 },
          { enemyId: 'pyro_imp', count: 6, interval: 1.15 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'pyro_drake', count: 2, interval: 2.4 },
          { enemyId: 'geo_sentinel', count: 3, interval: 1.9 },
          { enemyId: 'anemo_harpy', count: 5, interval: 1.35 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 7,
        entries: [
          { enemyId: 'glacier_colossus', count: 1, interval: 2.5, lane: 3 },
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.5 },
          { enemyId: 'wraith', count: 3, interval: 1.7, lane: 0, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 7,
        entries: [
          { enemyId: 'ember_knight', count: 2, interval: 2.9 },
          { enemyId: 'hydro_siren', count: 3, interval: 2.0 },
          { enemyId: 'bomber', count: 6, interval: 1.2 },
        ],
      },
      {
        waveNumber: 8,
        prepDelay: 7,
        entries: [
          { enemyId: 'pyro_drake', count: 3, interval: 2.2 },
          { enemyId: 'storm_weaver', count: 3, interval: 2.0 },
          { enemyId: 'anemo_harpy', count: 5, interval: 1.3 },
        ],
      },
      {
        waveNumber: 9,
        prepDelay: 7,
        entries: [
          { enemyId: 'glacier_colossus', count: 2, interval: 2.8 },
          { enemyId: 'geo_sentinel', count: 4, interval: 1.8 },
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.4 },
        ],
      },
      {
        waveNumber: 10,
        prepDelay: 8,
        entries: [
          { enemyId: 'ember_knight', count: 2, interval: 2.7 },
          { enemyId: 'pyro_drake', count: 3, interval: 2.0 },
          { enemyId: 'wraith', count: 4, interval: 1.5, lane: 0, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 11,
        prepDelay: 8,
        entries: [
          { enemyId: 'storm_weaver', count: 3, interval: 1.9 },
          { enemyId: 'hydro_siren', count: 3, interval: 1.9 },
          { enemyId: 'anemo_harpy', count: 6, interval: 1.2 },
          { enemyId: 'pyro_imp', count: 8, interval: 1.0 },
        ],
      },
      {
        waveNumber: 12,
        prepDelay: 9,
        isBossWave: true,
        label: '第 12 波 · 焚星主宰终极决战',
        entries: [
          { enemyId: 'boss_starforge', count: 1, interval: 2.0, lane: 2 },
          { enemyId: 'pyro_drake', count: 2, interval: 2.8 },
          { enemyId: 'geo_sentinel', count: 3, interval: 2.5 },
          { enemyId: 'hydro_siren', count: 2, interval: 2.8 },
          { enemyId: 'pyro_imp', count: 5, interval: 1.6, lane: 0, spawnCol: 5 },
        ],
      },
    ],
    reward: { gold: 1600, xp: 1000, shards: 7, rareMaterials: 3 },
  },
];

export const CHAPTER_4_STAGES: StageDef[] = [
  {
    id: '4-1',
    code: '4-1',
    chapter: 4,
    name: '前线炮垒',
    subtitle: '炽焰掷弹兵初登场，注意分散站位规避火雷溅射',
    theme: 'outpost',
    initialDp: 165,
    baseDurability: 10,
    parTimeSeconds: 185,
    tip: '炽焰掷弹兵射程长达 3 格且会造成范围溅射，建议分散部署干员并及时开盾回血。',
    failureHint: '优先用医疗维持前排血量，并错开干员站位避免火雷同时炸到多名单位。',
    mainEnemies: ['pyro_grenadier', 'shielder', 'runner', 'sky_scout'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    tileFeatures: [
      { row: 1, col: 2, type: 'heal_spring' },
      { row: 4, col: 2, type: 'dp_crystal' },
      { row: 2, col: 5, type: 'pyro_vent' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 4,
        entries: [
          { enemyId: 'grunt', count: 6, interval: 1.45 },
          { enemyId: 'pyro_grenadier', count: 2, interval: 2.8, lane: 1 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'shielder', count: 4, interval: 1.6 },
          { enemyId: 'pyro_grenadier', count: 3, interval: 2.5 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'sky_scout', count: 5, interval: 1.35 },
          { enemyId: 'pyro_grenadier', count: 4, interval: 2.2 },
          { enemyId: 'runner', count: 6, interval: 1.1 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'heavy', count: 4, interval: 1.75 },
          { enemyId: 'pyro_grenadier', count: 5, interval: 2.0 },
          { enemyId: 'bomber', count: 4, interval: 1.4 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'geo_sentinel', count: 3, interval: 2.1 },
          { enemyId: 'pyro_grenadier', count: 6, interval: 1.8 },
          { enemyId: 'pyro_imp', count: 7, interval: 1.0 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 8,
        entries: [
          { enemyId: 'ember_knight', count: 2, interval: 3.0, lane: 2 },
          { enemyId: 'pyro_grenadier', count: 6, interval: 1.65 },
          { enemyId: 'hydro_siren', count: 3, interval: 2.2 },
        ],
      },
    ],
    reward: { gold: 980, xp: 620, shards: 4, rareMaterials: 2 },
  },
  {
    id: '4-2',
    code: '4-2',
    chapter: 4,
    name: '霜轨阵地',
    subtitle: '霜晶迫击炮远程范围迟滞，配合暴雪突袭考验火力调度',
    theme: 'glacier',
    initialDp: 175,
    baseDurability: 10,
    parTimeSeconds: 195,
    tip: '霜晶迫击炮自带冰盾并能远程减速一大片干员，用赤焰触发融化能快速击碎冰盾。',
    failureHint: '若攻速被严重拖慢，请把主输出放在迫击炮溅射范围外，或优先清除迫击炮。',
    mainEnemies: ['cryo_mortar', 'pyro_grenadier', 'frost_gargoyle', 'glacier_colossus'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    hazard: { type: 'frost_snap', interval: 20, label: '极寒脉冲' },
    tileFeatures: [
      { row: 1, col: 3, type: 'pyro_vent' },
      { row: 4, col: 3, type: 'electro_conduit' },
      { row: 2, col: 1, type: 'heal_spring' },
      { row: 3, col: 2, type: 'dp_crystal' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 4,
        entries: [
          { enemyId: 'shielder', count: 5, interval: 1.5 },
          { enemyId: 'cryo_mortar', count: 2, interval: 3.1 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'frost_gargoyle', count: 5, interval: 1.45 },
          { enemyId: 'cryo_mortar', count: 3, interval: 2.7 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'pyro_grenadier', count: 4, interval: 2.1 },
          { enemyId: 'cryo_mortar', count: 3, interval: 2.5 },
          { enemyId: 'heavy', count: 4, interval: 1.7 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'glacier_colossus', count: 2, interval: 3.0 },
          { enemyId: 'cryo_mortar', count: 4, interval: 2.4 },
          { enemyId: 'runner', count: 8, interval: 0.9 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'pyro_grenadier', count: 5, interval: 1.85 },
          { enemyId: 'cryo_mortar', count: 4, interval: 2.2 },
          { enemyId: 'anemo_harpy', count: 5, interval: 1.3 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 8,
        entries: [
          { enemyId: 'glacier_colossus', count: 2, interval: 2.8 },
          { enemyId: 'cryo_mortar', count: 5, interval: 2.1 },
          { enemyId: 'frost_gargoyle', count: 6, interval: 1.3 },
        ],
      },
    ],
    reward: { gold: 1100, xp: 700, shards: 5, rareMaterials: 2 },
  },
  {
    id: '4-3',
    code: '4-3',
    chapter: 4,
    name: '雷塔狙击廊',
    subtitle: '雷霆狙击手跨路点名高威胁干员，严防后排减员',
    theme: 'storm',
    initialDp: 185,
    baseDurability: 10,
    parTimeSeconds: 205,
    tip: '雷霆狙击手射程极远且可攻击相邻路，建议前排布置高生命重装吸收火力，并搭配治疗。',
    failureHint: '干员频繁被击倒时，注意补充治疗或用护盾羁绊强化生存。',
    mainEnemies: ['electro_sniper', 'storm_weaver', 'cryo_mortar', 'wraith'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    hazard: { type: 'ion_surge', interval: 18, label: '电离风暴' },
    tileFeatures: [
      { row: 0, col: 4, type: 'hazard_mine' },
      { row: 5, col: 4, type: 'hazard_mine' },
      { row: 2, col: 2, type: 'electro_conduit' },
      { row: 3, col: 1, type: 'heal_spring' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 4,
        entries: [
          { enemyId: 'heavy', count: 4, interval: 1.6 },
          { enemyId: 'electro_sniper', count: 3, interval: 2.6 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'storm_weaver', count: 3, interval: 2.1 },
          { enemyId: 'electro_sniper', count: 4, interval: 2.2 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'wraith', count: 4, interval: 1.6, lane: 0, spawnCol: 5 },
          { enemyId: 'electro_sniper', count: 5, interval: 2.0 },
          { enemyId: 'shielder', count: 5, interval: 1.3 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'cryo_mortar', count: 3, interval: 2.4 },
          { enemyId: 'electro_sniper', count: 5, interval: 1.85 },
          { enemyId: 'pyro_grenadier', count: 4, interval: 2.0 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'geo_sentinel', count: 4, interval: 1.9 },
          { enemyId: 'electro_sniper', count: 6, interval: 1.75 },
          { enemyId: 'hydro_siren', count: 3, interval: 2.0 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 8,
        entries: [
          { enemyId: 'pyro_drake', count: 3, interval: 2.3 },
          { enemyId: 'electro_sniper', count: 6, interval: 1.6 },
          { enemyId: 'cryo_mortar', count: 4, interval: 2.2 },
        ],
      },
    ],
    reward: { gold: 1220, xp: 780, shards: 5, rareMaterials: 2 },
  },
  {
    id: '4-4',
    code: '4-4',
    chapter: 4,
    name: '交叉炮火',
    subtitle: '三类远程炮兵联合压制，裂隙暗门同步突袭',
    theme: 'citadel',
    initialDp: 195,
    baseDurability: 10,
    parTimeSeconds: 215,
    tip: '三大远程敌种会同时从不同道路轰炸阵地，善用大招联动与全队技能爆发抢占先手。',
    failureHint: '若防线吃紧，可提前使用全队技能（E/按钮）清理后排炮兵群。',
    mainEnemies: ['pyro_grenadier', 'cryo_mortar', 'electro_sniper', 'ember_knight'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    hazard: { type: 'ash_storm', interval: 18, label: '灰烬风暴' },
    blockedCells: [
      { row: 2, col: 4 },
      { row: 3, col: 4 },
    ],
    tileFeatures: [
      { row: 1, col: 1, type: 'dp_crystal' },
      { row: 4, col: 1, type: 'heal_spring' },
      { row: 0, col: 5, type: 'rift_portal' },
      { row: 5, col: 5, type: 'rift_portal' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 4,
        entries: [
          { enemyId: 'pyro_grenadier', count: 4, interval: 2.0 },
          { enemyId: 'shielder', count: 5, interval: 1.3 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'cryo_mortar', count: 4, interval: 2.2 },
          { enemyId: 'electro_sniper', count: 4, interval: 2.0 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 6,
        entries: [
          { enemyId: 'ember_knight', count: 3, interval: 2.6 },
          { enemyId: 'pyro_grenadier', count: 5, interval: 1.7 },
          { enemyId: 'wraith', count: 4, interval: 1.5, lane: 0, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'pyro_drake', count: 4, interval: 2.0 },
          { enemyId: 'electro_sniper', count: 5, interval: 1.7 },
          { enemyId: 'cryo_mortar', count: 4, interval: 2.0 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 7,
        entries: [
          { enemyId: 'glacier_colossus', count: 2, interval: 2.6 },
          { enemyId: 'geo_sentinel', count: 4, interval: 1.8 },
          { enemyId: 'pyro_grenadier', count: 6, interval: 1.5 },
          { enemyId: 'electro_sniper', count: 5, interval: 1.7 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 8,
        entries: [
          { enemyId: 'ember_knight', count: 3, interval: 2.4 },
          { enemyId: 'storm_weaver', count: 4, interval: 1.8 },
          { enemyId: 'cryo_mortar', count: 5, interval: 1.9 },
          { enemyId: 'pyro_grenadier', count: 6, interval: 1.45 },
        ],
      },
      {
        waveNumber: 7,
        prepDelay: 8,
        entries: [
          { enemyId: 'pyro_drake', count: 4, interval: 1.8 },
          { enemyId: 'electro_sniper', count: 6, interval: 1.55 },
          { enemyId: 'bomber', count: 7, interval: 1.1 },
          { enemyId: 'anemo_harpy', count: 5, interval: 1.3 },
        ],
      },
    ],
    reward: { gold: 1400, xp: 900, shards: 6, rareMaterials: 3 },
  },
  {
    id: '4-5',
    code: '4-5',
    chapter: 4,
    name: '终末要塞',
    subtitle: '炮兵军团压境，双首领雷暴主宰与焚星主宰联合攻城！',
    theme: 'abyss',
    initialDp: 210,
    baseDurability: 12,
    parTimeSeconds: 260,
    tip: '终局双首领攻坚战！务必优先凑齐元素共鸣与护盾治疗，并利用地雷与涌泉稳守核心。',
    failureHint: '建议先升级主力干员至 10 级以上，或在「无限征途」刷取金币经验与碎片。',
    mainEnemies: ['boss_tempest', 'boss_starforge', 'pyro_grenadier', 'cryo_mortar', 'electro_sniper'],
    activeLanes: [0, 1, 2, 3, 4, 5],
    hazard: { type: 'meteor_rain', interval: 16, label: '天陨轰击' },
    tileFeatures: [
      { row: 1, col: 2, type: 'heal_spring' },
      { row: 4, col: 2, type: 'heal_spring' },
      { row: 2, col: 3, type: 'electro_conduit' },
      { row: 3, col: 3, type: 'cryo_glyph' },
      { row: 0, col: 5, type: 'hazard_mine' },
      { row: 5, col: 5, type: 'hazard_mine' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 5,
        entries: [
          { enemyId: 'pyro_grenadier', count: 5, interval: 1.7 },
          { enemyId: 'shielder', count: 6, interval: 1.2 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 6,
        entries: [
          { enemyId: 'cryo_mortar', count: 4, interval: 2.0 },
          { enemyId: 'electro_sniper', count: 5, interval: 1.75 },
          { enemyId: 'runner', count: 8, interval: 0.85 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 7,
        entries: [
          { enemyId: 'ember_knight', count: 3, interval: 2.4 },
          { enemyId: 'pyro_drake', count: 4, interval: 1.9 },
          { enemyId: 'hydro_siren', count: 3, interval: 2.0 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 7,
        entries: [
          { enemyId: 'glacier_colossus', count: 3, interval: 2.4 },
          { enemyId: 'pyro_grenadier', count: 6, interval: 1.45 },
          { enemyId: 'cryo_mortar', count: 5, interval: 1.85 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 8,
        entries: [
          { enemyId: 'geo_sentinel', count: 5, interval: 1.7 },
          { enemyId: 'electro_sniper', count: 7, interval: 1.45 },
          { enemyId: 'storm_weaver', count: 4, interval: 1.75 },
        ],
      },
      {
        waveNumber: 6,
        prepDelay: 8,
        isBossWave: true,
        label: '第 6 波 · 双首领联合攻城！',
        entries: [
          { enemyId: 'boss_tempest', count: 1, interval: 2.0, lane: 1 },
          { enemyId: 'boss_starforge', count: 1, interval: 2.0, lane: 4 },
          { enemyId: 'pyro_grenadier', count: 5, interval: 1.8 },
          { enemyId: 'cryo_mortar', count: 4, interval: 2.2 },
          { enemyId: 'electro_sniper', count: 5, interval: 1.9 },
        ],
      },
    ],
    reward: { gold: 2200, xp: 1400, shards: 10, rareMaterials: 5 },
  },
];

export const ALL_CAMPAIGN_STAGES: StageDef[] = [
  ...CHAPTER_1_STAGES,
  ...CHAPTER_2_STAGES,
  ...CHAPTER_3_STAGES,
  ...CHAPTER_4_STAGES,
];

const INFINITE_THEMES: StageDef['theme'][] = [
  'outpost',
  'forest',
  'bridge',
  'glacier',
  'storm',
  'volcano',
  'citadel',
  'abyss',
  'rift',
];
const INFINITE_HAZARDS: Array<NonNullable<StageDef['hazard']>> = [
  { type: 'ash_storm', interval: 18, label: '灰烬风暴' },
  { type: 'frost_snap', interval: 19, label: '极寒脉冲' },
  { type: 'ion_surge', interval: 17, label: '电离风暴' },
  { type: 'meteor_rain', interval: 16, label: '天陨轰击' },
];
const INFINITE_FEATURE_POOL: TileFeatureType[] = [
  'dp_crystal',
  'heal_spring',
  'electro_conduit',
  'cryo_glyph',
  'pyro_vent',
  'hazard_mine',
];
const INFINITE_SWARM_POOL: EnemyArchetype[] = [
  'grunt',
  'runner',
  'shielder',
  'heavy',
  'pyro_imp',
  'sky_scout',
  'splitter',
  'bomber',
];
const INFINITE_RANGED_POOL: EnemyArchetype[] = [
  'caster',
  'cryo_archer',
  'pyro_grenadier',
  'cryo_mortar',
  'electro_sniper',
  'storm_weaver',
  'hydro_siren',
];
const INFINITE_ELITE_POOL: EnemyArchetype[] = [
  'breaker',
  'geo_sentinel',
  'glacier_colossus',
  'ember_knight',
  'pyro_drake',
  'frost_gargoyle',
  'anemo_harpy',
  'wraith',
];
const INFINITE_STAGE_NAMES = [
  '边境前哨',
  '迷雾防线',
  '断崖要塞',
  '霜焰回廊',
  '雷云高地',
  '熔火峡谷',
  '星环堡垒',
  '裂隙深渊',
  '暗潮关隘',
  '永昼穹顶',
];

function infHash(seed: number): number {
  let x = (seed * 2654435761) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 2246822507) >>> 0;
  x ^= x >>> 13;
  return (x >>> 0) / 4294967296;
}

export function parseInfiniteStageLevel(stageId: string): number | null {
  if (!stageId.startsWith('inf-')) return null;
  const n = Number.parseInt(stageId.slice(4), 10);
  if (!Number.isFinite(n) || n < 1) return null;
  return n;
}

/**
 * Deterministic classic infinite procedural campaign stage (EX-1, EX-2, EX-3 ... EX-∞).
 * Mirrors popular mobile TD / casual stage-progression games: clear EX-N to unlock EX-(N+1),
 * rotating themes/hazards/artillery squads, and throwing escalating Boss sieges every 5 stages.
 */
export function generateInfiniteStage(level: number): StageDef {
  const lv = Math.max(1, Math.floor(level));
  const theme = INFINITE_THEMES[(lv - 1) % INFINITE_THEMES.length];
  const isBossStage = lv % 5 === 0;
  const waveCount = Math.min(10, 5 + Math.floor((lv - 1) / 3));
  const hazard =
    lv >= 2 && (lv % 2 === 0 || isBossStage)
      ? INFINITE_HAZARDS[lv % INFINITE_HAZARDS.length]
      : undefined;

  const featureCount = Math.min(6, 2 + Math.floor(lv / 4));
  const tileFeatures: StageDef['tileFeatures'] = [];
  for (let i = 0; i < featureCount; i++) {
    const r = Math.floor(infHash(lv * 31 + i * 7) * 6);
    const c = 1 + Math.floor(infHash(lv * 53 + i * 13) * 5);
    if (tileFeatures.some((t) => t.row === r && t.col === c)) continue;
    tileFeatures.push({
      row: r,
      col: c,
      type: INFINITE_FEATURE_POOL[Math.floor(infHash(lv * 17 + i * 19) * INFINITE_FEATURE_POOL.length)],
    });
  }

  const pickSwarm = (idx: number) =>
    INFINITE_SWARM_POOL[Math.floor(infHash(lv * 101 + idx * 29) * INFINITE_SWARM_POOL.length)];
  const pickRanged = (idx: number) =>
    INFINITE_RANGED_POOL[Math.floor(infHash(lv * 131 + idx * 37) * INFINITE_RANGED_POOL.length)];
  const pickElite = (idx: number) =>
    INFINITE_ELITE_POOL[Math.floor(infHash(lv * 157 + idx * 41) * INFINITE_ELITE_POOL.length)];

  const countScale = 1 + Math.min(2.6, (lv - 1) * 0.085);
  const intervalScale = Math.max(0.45, 1 - (lv - 1) * 0.018);

  const mainEnemySet = new Set<EnemyArchetype>();
  const waves: WaveDef[] = [];
  for (let w = 1; w <= waveCount; w++) {
    const isFinalBoss = isBossStage && w === waveCount;
    const entries: WaveDef['entries'] = [];
    const swarmId = pickSwarm(w * 2);
    const rangedId = pickRanged(w * 3);
    const eliteId = pickElite(w * 5);

    entries.push({
      enemyId: swarmId,
      count: Math.round((4 + w * 1.4) * countScale),
      interval: Math.max(0.42, 1.35 * intervalScale),
    });
    mainEnemySet.add(swarmId);

    if (w >= 2 || lv >= 2) {
      entries.push({
        enemyId: rangedId,
        count: Math.max(2, Math.round((1.5 + w * 0.75) * countScale)),
        interval: Math.max(0.75, 2.1 * intervalScale),
      });
      mainEnemySet.add(rangedId);
    }

    if (w >= 3 || lv >= 4) {
      entries.push({
        enemyId: eliteId,
        count: Math.max(1, Math.round((1 + (w - 2) * 0.55) * (1 + (lv - 1) * 0.055))),
        interval: Math.max(0.95, 2.35 * intervalScale),
      });
      mainEnemySet.add(eliteId);
    }

    // Guarantee grenadier / mortar / sniper presence frequently
    if (w === Math.ceil(waveCount / 2)) {
      const gunId: EnemyArchetype =
        lv % 3 === 1 ? 'pyro_grenadier' : lv % 3 === 2 ? 'cryo_mortar' : 'electro_sniper';
      entries.push({
        enemyId: gunId,
        count: Math.max(2, Math.round((2 + lv * 0.16))),
        interval: Math.max(0.85, 1.9 * intervalScale),
      });
      mainEnemySet.add(gunId);
    }

    if (isFinalBoss) {
      const bossCycle = (Math.floor(lv / 5) - 1) % 3;
      const bossId: EnemyArchetype =
        bossCycle === 0 ? 'boss_molten' : bossCycle === 1 ? 'boss_tempest' : 'boss_starforge';
      const bossCount = lv >= 20 ? 3 : lv >= 10 ? 2 : 1;
      entries.unshift({
        enemyId: bossId,
        count: bossCount,
        interval: 3.4,
        lane: 2,
      });
      mainEnemySet.add(bossId);
    }

    waves.push({
      waveNumber: w,
      prepDelay: w === 1 ? 4 : 6,
      isBossWave: isFinalBoss,
      label: isFinalBoss
        ? `第 ${w} 波 · EX-${lv} 首领攻城！`
        : undefined,
      entries,
    });
  }

  const baseName = INFINITE_STAGE_NAMES[(lv - 1) % INFINITE_STAGE_NAMES.length];
  return {
    id: `inf-${lv}`,
    code: `EX-${lv}`,
    infiniteLevel: lv,
    name: `${baseName} · ${lv}阶`,
    subtitle: isBossStage
      ? `首领关卡 · 敌军全面强化，击破首领解锁 EX-${lv + 1}`
      : `无限征途第 ${lv} 关 · 敌军强度与数量持续递增`,
    theme,
    initialDp: Math.min(280, 170 + Math.floor(lv * 2.5)),
    baseDurability: isBossStage ? 12 : 10,
    parTimeSeconds: 180 + waveCount * 16,
    tip: isBossStage
      ? '每 5 关出现强力首领，记得利用地形机关与全队技能抢先击破远程炮兵！'
      : '通关当前无限关卡即可解锁下一阶挑战，敌军将越来越强、越来越多。',
    failureHint: '尝试先强化干员等级，或调整前排重装与治疗覆盖远程炮火。',
    mainEnemies: Array.from(mainEnemySet).slice(0, 5),
    activeLanes: [0, 1, 2, 3, 4, 5],
    hazard,
    tileFeatures,
    waves,
    reward: {
      gold: 420 + lv * 95,
      xp: 260 + lv * 60,
      shards: 2 + Math.floor(lv / 2),
      rareMaterials: 1 + Math.floor(lv / 4),
    },
  };
}

export function resolveStageById(stageId: string): StageDef | null {
  if (stageId === ENDLESS_STAGE.id) return ENDLESS_STAGE;
  const fixed = ALL_CAMPAIGN_STAGES.find((s) => s.id === stageId);
  if (fixed) return fixed;
  const infLv = parseInfiniteStageLevel(stageId);
  if (infLv !== null) return generateInfiniteStage(infLv);
  return null;
}

export function getNextStageFor(stage: StageDef): StageDef | null {
  if (stage.isEndless) return null;
  if (stage.infiniteLevel !== undefined) {
    return generateInfiniteStage(stage.infiniteLevel + 1);
  }
  const idx = ALL_CAMPAIGN_STAGES.findIndex((s) => s.id === stage.id);
  if (idx >= 0 && idx < ALL_CAMPAIGN_STAGES.length - 1) {
    return ALL_CAMPAIGN_STAGES[idx + 1];
  }
  if (idx === ALL_CAMPAIGN_STAGES.length - 1) {
    return generateInfiniteStage(1);
  }
  return null;
}

export function getHighestUnlockedInfiniteLevel(stageStars: Record<string, number>): number {
  let lv = 1;
  while ((stageStars[`inf-${lv}`] ?? 0) >= 1 && lv < 9999) {
    lv++;
  }
  return lv;
}

export const MAX_OPERATOR_LEVEL = 15;

/** Compute scaled operator stats for a given level (+7% HP/ATK, +5% DEF/RES per level) */
export function getScaledOperatorStats(def: OperatorDef, level: number) {
  const lv = Math.max(1, Math.min(MAX_OPERATOR_LEVEL, level));
  const atkHpMult = Math.pow(1.07, lv - 1);
  const defResMult = Math.pow(1.05, lv - 1);
  return {
    hp: Math.round(def.hp * atkHpMult),
    atk: Math.round(def.atk * atkHpMult),
    def: Math.round(def.def * defResMult),
    res: Math.round(def.res * defResMult),
  };
}

/** Upgrade cost for raising operator from current level to next */
export function getUpgradeCost(currentLevel: number) {
  const lv = Math.max(1, currentLevel);
  return {
    gold: 80 + (lv - 1) * 75,
    xp: 40 + (lv - 1) * 35,
    shards: lv >= 10 ? (lv >= 13 ? 2 : 1) : 0,
  };
}

/** Direct shard training cost (upgrades +1 level without spending gold or xp) */
export function getShardTrainCost(currentLevel: number): number {
  return currentLevel >= 10 ? 2 : 1;
}

/** Tiles covered by an operator placed at (row, col) */
export function getOperatorRangeTiles(
  def: OperatorDef,
  row: number,
  col: number,
  maxRows = GRID_ROWS
): Array<{ row: number; col: number }> {
  const tiles: Array<{ row: number; col: number }> = [];
  if (def.rangeType === 'front1') {
    tiles.push({ row, col });
    if (col + 1 < GRID_COLS) tiles.push({ row, col: col + 1 });
  } else if (def.rangeType === 'front3') {
    for (let c = col; c <= Math.min(GRID_COLS - 1, col + 3); c++) {
      tiles.push({ row, col: c });
    }
  } else if (def.rangeType === 'front4') {
    for (let c = col; c <= Math.min(GRID_COLS - 1, col + 4); c++) {
      tiles.push({ row, col: c });
    }
  } else if (def.rangeType === 'row') {
    for (let c = 0; c < GRID_COLS; c++) {
      tiles.push({ row, col: c });
    }
  } else if (def.rangeType === 'around1') {
    for (let r = Math.max(0, row - 1); r <= Math.min(maxRows - 1, row + 1); r++) {
      for (let c = Math.max(0, col - 1); c <= Math.min(GRID_COLS - 1, col + 1); c++) {
        tiles.push({ row: r, col: c });
      }
    }
  }
  return tiles;
}

export const ENEMY_SCORE_VALUES: Record<EnemyArchetype, number> = {
  grunt: 100,
  runner: 130,
  shielder: 220,
  heavy: 260,
  caster: 240,
  healer: 280,
  breaker: 650,
  boss_molten: 2500,
  bomber: 180,
  cryo_archer: 250,
  storm_weaver: 520,
  splitter: 230,
  mini_slime: 70,
  wraith: 320,
  glacier_colossus: 780,
  boss_tempest: 3200,
  pyro_imp: 210,
  hydro_siren: 340,
  anemo_harpy: 270,
  geo_sentinel: 420,
  ember_knight: 880,
  sky_scout: 170,
  frost_gargoyle: 310,
  pyro_drake: 680,
  boss_starforge: 4200,
  pyro_grenadier: 290,
  cryo_mortar: 560,
  electro_sniper: 410,
};

export const ENDLESS_STAGE: StageDef = {
  id: 'endless',
  code: '∞',
  name: '边境无尽裂隙',
  subtitle: '六路无尽波次 · 数量与战力双递增 · 远程炮兵与多首领',
  theme: 'rift',
  isEndless: true,
  initialDp: 165,
  baseDurability: 10,
  parTimeSeconds: 9999,
  tip: '六路无尽模式：波次越高怪越多越强 · 掷弹兵/迫击炮/狙击手参战 · 每 5 波多首领同台压境！',
  failureHint: '无尽裂隙包含全部 28 种元素、远程炮兵与飞行怪兽及三大首领，善用元素地块与全键盘技能释放（Q–P）稳住防线。',
  mainEnemies: [
    'pyro_grenadier',
    'cryo_mortar',
    'electro_sniper',
    'pyro_imp',
    'hydro_siren',
    'anemo_harpy',
    'sky_scout',
    'frost_gargoyle',
    'pyro_drake',
    'geo_sentinel',
    'ember_knight',
    'storm_weaver',
    'glacier_colossus',
    'wraith',
    'boss_molten',
    'boss_tempest',
    'boss_starforge',
  ],
  activeLanes: [0, 1, 2, 3, 4, 5],
  tileFeatures: [
    { row: 2, col: 0, type: 'dp_crystal' },
    { row: 3, col: 0, type: 'dp_crystal' },
    { row: 1, col: 2, type: 'electro_conduit' },
    { row: 4, col: 2, type: 'cryo_glyph' },
    { row: 2, col: 3, type: 'heal_spring' },
    { row: 3, col: 3, type: 'heal_spring' },
    { row: 0, col: 5, type: 'pyro_vent' },
    { row: 5, col: 5, type: 'hazard_mine' },
  ],
  waves: [],
  reward: { gold: 0, xp: 0, shards: 0 },
};

export const ENDLESS_BUFFS: EndlessBuffDef[] = [
  {
    id: 'blade_temper',
    name: '锋刃淬炼',
    rarity: 'common',
    effectLabel: '全员攻击 +15%',
    desc: '本局所有已部署及后续部署干员的攻击力提升 15%。',
    accent: '#F97316',
    atkPct: 0.15,
  },
  {
    id: 'bastion_fortify',
    name: '坚壁协防',
    rarity: 'common',
    effectLabel: '生命上限 +20% · 回血 30%',
    desc: '全员最大生命值提升 20%，并立即恢复 30% 最大生命。',
    accent: '#34D399',
    hpPct: 0.2,
    healPct: 0.3,
  },
  {
    id: 'armor_wall',
    name: '重装壁垒',
    rarity: 'common',
    effectLabel: '防御与法抗 +25%',
    desc: '加固全员防护矩阵，防御与法抗均提升 25%。',
    accent: '#F59E0B',
    defResPct: 0.25,
  },
  {
    id: 'rapid_drill',
    name: '疾速整备',
    rarity: 'rare',
    effectLabel: '全员攻速 +15%',
    desc: '优化战术衔接，所有干员攻击速度提升 15%。',
    accent: '#38BDF8',
    atkSpeedPct: 0.15,
  },
  {
    id: 'field_logistics',
    name: '战地后勤',
    rarity: 'common',
    effectLabel: '回费 +0.4/s · 立即 +20费',
    desc: '部署费用自然回复速率提升 0.4/秒，并立刻补给 20 费用。',
    accent: '#FBBF24',
    dpRateFlat: 0.4,
    instantDp: 20,
  },
  {
    id: 'quick_charge',
    name: '瞬时整训',
    rarity: 'rare',
    effectLabel: '技能冷却 -18%',
    desc: '大幅缩短所有干员的主动技能冷却时间，提升技能覆盖率。',
    accent: '#60A5FA',
    skillCdPct: 0.18,
  },
  {
    id: 'element_resonance',
    name: '元素谐振',
    rarity: 'epic',
    effectLabel: '元素反应倍率 +25%',
    desc: '蒸发、融化、感电、超载、扩散等所有元素反应威力提升 25%。',
    accent: '#C084FC',
    reactionDmgPct: 0.25,
  },
  {
    id: 'pyro_surge',
    name: '烈焰强袭',
    rarity: 'rare',
    effectLabel: '火系与法术伤害 +22%',
    desc: '强化火元素与法术输出干员威力，灼烧持续伤害同步增强。',
    accent: '#FB923C',
    pyroMagicPct: 0.22,
  },
  {
    id: 'frost_harmony',
    name: '极寒共鸣',
    rarity: 'rare',
    effectLabel: '冰/水伤害 +20% · 冻结 +0.6s',
    desc: '增强霜语与苍澜能力，并显著延长冻结控场持续时间。',
    accent: '#67E8F9',
    cryoHydroPct: 0.2,
    freezeBonusSec: 0.6,
  },
  {
    id: 'volt_overload',
    name: '雷弧过载',
    rarity: 'rare',
    effectLabel: '雷伤 +22% · 超载破盾 +30%',
    desc: '提升鸣弦与导电连锁伤害，超载反应削盾效率额外提高 30%。',
    accent: '#A855F7',
    electroPct: 0.22,
    overloadShredPct: 0.3,
  },
  {
    id: 'citadel_repair',
    name: '要塞修缮',
    rarity: 'epic',
    effectLabel: '基地耐久 +2 · 全员护盾 25%',
    desc: '修复指挥基地耐久 2 点（可超过上限），并为全体干员施加 25% 护盾。',
    accent: '#2DD4BF',
    baseHeal: 2,
    shieldAllPct: 0.25,
  },
  {
    id: 'war_spoils',
    name: '嗜战补给',
    rarity: 'epic',
    effectLabel: '击杀 +3费 · 暴击率 +5%',
    desc: '每消灭一名敌人额外获得 3 点部署费用，全员基础暴击率 +5%。',
    accent: '#F87171',
    killDpFlat: 3,
    critRateFlat: 0.05,
  },
];

export const ENDLESS_BUFF_BY_ID: Record<string, EndlessBuffDef> = ENDLESS_BUFFS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, EndlessBuffDef>
);

export function rollEndlessBuffChoices(waveCleared: number): EndlessBuffDef[] {
  // Slightly boost epic odds at higher waves
  const epicWeight = Math.min(2.1, 0.85 + waveCleared * 0.12);
  const pool = ENDLESS_BUFFS.map((buff) => ({
    buff,
    weight: buff.rarity === 'epic' ? epicWeight : buff.rarity === 'rare' ? 1.3 : 1.5,
  }));

  const picks: EndlessBuffDef[] = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const total = pool.reduce((s, p) => s + p.weight, 0);
    let r = Math.random() * total;
    let pickIdx = 0;
    for (let j = 0; j < pool.length; j++) {
      r -= pool[j].weight;
      if (r <= 0) {
        pickIdx = j;
        break;
      }
    }
    picks.push(pool[pickIdx].buff);
    pool.splice(pickIdx, 1);
  }
  return picks;
}

export function generateEndlessWave(waveNumber: number): WaveDef {
  const isBossWave = waveNumber % 5 === 0;
  const tier = Math.floor((waveNumber - 1) / 5);
  const baseInterval = Math.max(0.36, 1.72 - waveNumber * 0.085);
  const swarmBoost = 1 + Math.min(2.2, Math.max(0, waveNumber - 3) * 0.09);
  const entries: WaveDef['entries'] = [];

  if (waveNumber === 1) {
    entries.push({ enemyId: 'grunt', count: 6, interval: 1.65 });
  } else if (waveNumber === 2) {
    entries.push({ enemyId: 'grunt', count: 7, interval: 1.45 });
    entries.push({ enemyId: 'runner', count: 4, interval: 1.35 });
  } else {
    // Ever-escalating enemy counts + tighter spawn intervals for authentic endless horde pressure
    const gruntCount = Math.min(28, Math.round((5 + waveNumber * 0.95) * (waveNumber > 15 ? 0.85 : 1)));
    entries.push({ enemyId: 'grunt', count: gruntCount, interval: baseInterval });

    const runnerCount = Math.min(24, Math.round((3 + waveNumber * 0.78)));
    entries.push({ enemyId: 'runner', count: runnerCount, interval: Math.max(0.34, baseInterval * 0.82) });

    if (waveNumber >= 3) {
      entries.push({
        enemyId: 'shielder',
        count: Math.min(18, Math.round((2 + (waveNumber - 1) * 0.6) * swarmBoost)),
        interval: Math.max(0.56, baseInterval * 1.02),
      });
      entries.push({
        enemyId: 'heavy',
        count: Math.min(18, Math.round((2 + (waveNumber - 1) * 0.55) * swarmBoost)),
        interval: Math.max(0.62, baseInterval * 1.06),
      });
      entries.push({
        enemyId: 'sky_scout',
        count: Math.min(18, 2 + Math.floor((waveNumber - 2) * 0.75)),
        interval: Math.max(0.62, 1.35 - tier * 0.12),
      });
    }
    if (waveNumber >= 4) {
      entries.push({
        enemyId: 'caster',
        count: Math.min(14, 1 + Math.floor((waveNumber - 2) * 0.6)),
        interval: Math.max(0.68, baseInterval * 1.08),
      });
      entries.push({
        enemyId: 'pyro_grenadier',
        count: Math.min(16, 2 + Math.floor((waveNumber - 3) * 0.65)),
        interval: Math.max(0.7, baseInterval * 1.1),
      });
      entries.push({
        enemyId: 'splitter',
        count: Math.min(14, 1 + Math.floor((waveNumber - 3) * 0.58)),
        interval: Math.max(0.72, baseInterval * 1.14),
      });
      entries.push({
        enemyId: 'pyro_imp',
        count: Math.min(20, 3 + Math.floor((waveNumber - 3) * 0.75)),
        interval: Math.max(0.55, baseInterval * 0.92),
      });
      entries.push({
        enemyId: 'frost_gargoyle',
        count: Math.min(14, 1 + Math.floor((waveNumber - 3) * 0.55)),
        interval: Math.max(0.78, 1.65 - tier * 0.14),
      });
    }
    if (waveNumber >= 5) {
      entries.push({
        enemyId: 'healer',
        count: Math.min(10, 1 + Math.floor((waveNumber - 5) / 2.5)),
        interval: Math.max(0.95, 1.9 - tier * 0.14),
        lane: 2,
      });
      entries.push({
        enemyId: 'bomber',
        count: Math.min(18, 2 + Math.floor((waveNumber - 4) * 0.72)),
        interval: Math.max(0.62, baseInterval * 0.95),
      });
      entries.push({
        enemyId: 'anemo_harpy',
        count: Math.min(14, 1 + Math.floor((waveNumber - 4) * 0.5)),
        interval: Math.max(0.75, 1.5 - tier * 0.12),
      });
    }
    if (waveNumber >= 6) {
      entries.push({
        enemyId: 'cryo_mortar',
        count: Math.min(14, 1 + Math.floor((waveNumber - 5) * 0.58)),
        interval: Math.max(0.85, 1.85 - tier * 0.14),
      });
      entries.push({
        enemyId: 'breaker',
        count: Math.min(12, 1 + Math.floor((waveNumber - 6) * 0.48)),
        interval: Math.max(0.95, 2.0 - tier * 0.15),
      });
      entries.push({
        enemyId: 'cryo_archer',
        count: Math.min(14, 2 + Math.floor((waveNumber - 5) * 0.5)),
        interval: Math.max(0.82, 1.75 - tier * 0.14),
      });
      entries.push({
        enemyId: 'geo_sentinel',
        count: Math.min(12, 1 + Math.floor((waveNumber - 5) * 0.46)),
        interval: Math.max(1.0, 2.1 - tier * 0.16),
      });
    }
    if (waveNumber >= 7) {
      entries.push({
        enemyId: 'electro_sniper',
        count: Math.min(14, 2 + Math.floor((waveNumber - 6) * 0.55)),
        interval: Math.max(0.85, 1.85 - tier * 0.14),
      });
      entries.push({
        enemyId: 'wraith',
        count: Math.min(14, 1 + Math.floor((waveNumber - 6) * 0.52)),
        interval: Math.max(0.85, 1.8 - tier * 0.16),
      });
      entries.push({
        enemyId: 'hydro_siren',
        count: Math.min(10, 1 + Math.floor((waveNumber - 6) * 0.45)),
        interval: Math.max(1.0, 2.1 - tier * 0.16),
      });
      entries.push({
        enemyId: 'pyro_drake',
        count: Math.min(12, 1 + Math.floor((waveNumber - 6) * 0.5)),
        interval: Math.max(0.95, 2.0 - tier * 0.16),
      });
    }
    if (waveNumber >= 8) {
      entries.push({
        enemyId: 'storm_weaver',
        count: Math.min(12, 1 + Math.floor((waveNumber - 7) * 0.45)),
        interval: Math.max(1.05, 2.2 - tier * 0.16),
      });
    }
    if (waveNumber >= 9) {
      entries.push({
        enemyId: 'glacier_colossus',
        count: Math.min(10, 1 + Math.floor((waveNumber - 9) * 0.42)),
        interval: Math.max(1.3, 2.7 - tier * 0.2),
      });
    }
    if (waveNumber >= 11) {
      entries.push({
        enemyId: 'ember_knight',
        count: Math.min(10, 1 + Math.floor((waveNumber - 11) * 0.42)),
        interval: Math.max(1.3, 2.75 - tier * 0.2),
      });
    }
    if (isBossWave) {
      const bossCycle = (waveNumber / 5 - 1) % 3;
      const bossId: EnemyArchetype =
        bossCycle === 0 ? 'boss_molten' : bossCycle === 1 ? 'boss_tempest' : 'boss_starforge';
      const bossCount = Math.min(5, 1 + Math.floor((waveNumber - 5) / 5));
      entries.unshift({
        enemyId: bossId,
        count: bossCount,
        interval: bossCount >= 4 ? 2.6 : bossCount >= 3 ? 3.2 : 3.8,
        lane: 2,
      });
    }
  }

  const bossCycle = Math.max(0, Math.floor(waveNumber / 5 - 1) % 3);
  const bossLabel =
    bossCycle === 0 ? '熔核巨像' : bossCycle === 1 ? '雷暴主宰' : '焚星主宰';
  const hpMultLabel = (Math.pow(1.22, Math.max(0, waveNumber - 1)) * (1 + tier * 0.22)).toFixed(1);
  const isTierSurge = waveNumber > 1 && (waveNumber - 1) % 5 === 0;

  return {
    waveNumber,
    prepDelay: waveNumber === 1 ? 3 : 5.5,
    isBossWave,
    label: isBossWave
      ? `第 ${waveNumber} 波 · 首领${bossLabel}狂潮（威胁 ×${hpMultLabel}）`
      : isTierSurge
      ? `无尽第 ${waveNumber} 波 · 裂隙异变 Lv.${tier + 1}（威胁 ×${hpMultLabel}）`
      : `无尽第 ${waveNumber} 波（威胁 ×${hpMultLabel}）`,
    entries,
  };
}

export const ENDLESS_MILESTONES: MilestoneBadgeDef[] = [
  {
    id: 'ch1_first',
    name: '防线初捷',
    tier: 'bronze',
    metric: 'stagesCleared',
    target: 1,
    desc: '在战役章节中首次通关任意关卡。',
    titleReward: '新锐战术官',
    crystalReward: 20,
    accent: '#38BDF8',
  },
  {
    id: 'ch1_boss',
    name: '熔核克星',
    tier: 'silver',
    metric: 'ch1Clear',
    target: 1,
    desc: '击败第一章终局首领，通关「1-5 熔核巨像」。',
    titleReward: '前哨破壁者',
    crystalReward: 45,
    accent: '#FB923C',
  },
  {
    id: 'ch2_boss',
    name: '雷暴平息',
    tier: 'gold',
    metric: 'ch2Clear',
    target: 1,
    desc: '击败第二章终局首领，通关「2-5 雷暴主宰」。',
    titleReward: '极寒镇守使',
    crystalReward: 80,
    accent: '#60A5FA',
  },
  {
    id: 'ch3_boss',
    name: '焚星终结',
    tier: 'mythic',
    metric: 'ch3Clear',
    target: 1,
    desc: '击败第三章终局首领，通关「3-5 焚星主宰」。',
    titleReward: '星陨终结者',
    crystalReward: 150,
    accent: '#F43F5E',
  },
  {
    id: 'stars_30',
    name: '全境精锐',
    tier: 'gold',
    metric: 'totalStars',
    target: 30,
    desc: '在战役章节关卡中累计获得 30 颗星评价。',
    titleReward: '星辉指挥官',
    crystalReward: 100,
    accent: '#FBBF24',
  },
  {
    id: 'stars_45',
    name: '完美防线',
    tier: 'mythic',
    metric: 'totalStars',
    target: 45,
    desc: '达成全战役 15 关满星（45 颗星）评价。',
    titleReward: '传奇大元帅',
    crystalReward: 260,
    accent: '#E879F9',
  },
  {
    id: 'first_rift',
    name: '初临裂隙',
    tier: 'bronze',
    metric: 'runs',
    target: 1,
    desc: '首次完成一局边境无尽裂隙挑战。',
    titleReward: '裂隙探路者',
    crystalReward: 20,
    accent: '#D97706',
  },
  {
    id: 'wave_10',
    name: '十波坚守',
    tier: 'silver',
    metric: 'bestWave',
    target: 10,
    desc: '单局无尽模式突破第 10 波。',
    titleReward: '边境守夜人',
    crystalReward: 50,
    accent: '#38BDF8',
  },
  {
    id: 'wave_20',
    name: '二十波破阵',
    tier: 'gold',
    metric: 'bestWave',
    target: 20,
    desc: '单局无尽模式突破第 20 波。',
    titleReward: '元素统帅',
    crystalReward: 120,
    accent: '#FBBF24',
  },
  {
    id: 'wave_50',
    name: '五十波传奇',
    tier: 'mythic',
    metric: 'bestWave',
    target: 50,
    desc: '单局无尽模式突破第 50 波。',
    titleReward: '永恒防线',
    crystalReward: 300,
    accent: '#C084FC',
  },
  {
    id: 'rx_100',
    name: '反应专家',
    tier: 'silver',
    metric: 'totalReactions',
    target: 100,
    desc: '战斗累计触发 100 次元素反应（章节与无尽通用）。',
    titleReward: '催化学者',
    crystalReward: 60,
    accent: '#60A5FA',
  },
  {
    id: 'rx_500',
    name: '元素风暴',
    tier: 'gold',
    metric: 'totalReactions',
    target: 500,
    desc: '战斗累计触发 500 次元素反应（章节与无尽通用）。',
    titleReward: '元素编织者',
    crystalReward: 180,
    accent: '#E879F9',
  },
  {
    id: 'shield_50',
    name: '破盾铁锤',
    tier: 'silver',
    metric: 'totalShieldsBroken',
    target: 50,
    desc: '战斗累计击破 50 面敌方护盾（章节与无尽通用）。',
    titleReward: '破壁先锋',
    crystalReward: 80,
    accent: '#34D399',
  },
  {
    id: 'score_25k',
    name: '裂隙积分王',
    tier: 'mythic',
    metric: 'bestScore',
    target: 25000,
    desc: '单局边境无尽裂隙积分达到 25,000。',
    titleReward: '穹顶卫士',
    crystalReward: 150,
    accent: '#F97316',
  },
];

export function getMilestoneProgress(
  badge: MilestoneBadgeDef,
  stats: EndlessCareerStats,
  stageStars: Record<string, number> = {}
): number {
  switch (badge.metric) {
    case 'runs':
      return stats.totalRuns;
    case 'bestWave':
      return stats.bestWave;
    case 'bestScore':
      return stats.bestScore;
    case 'totalReactions':
      return stats.totalReactions;
    case 'totalShieldsBroken':
      return stats.totalShieldsBroken;
    case 'stagesCleared':
      return Object.values(stageStars).filter((s) => s >= 1).length;
    case 'ch1Clear':
      return (stageStars['1-5'] ?? 0) >= 1 ? 1 : 0;
    case 'ch2Clear':
      return (stageStars['2-5'] ?? 0) >= 1 ? 1 : 0;
    case 'ch3Clear':
      return (stageStars['3-5'] ?? 0) >= 1 ? 1 : 0;
    case 'totalStars':
      return Object.values(stageStars).reduce((sum, s) => sum + Math.max(0, Math.min(3, s)), 0);
  }
}

export function evaluateNewMilestones(
  stats: EndlessCareerStats,
  alreadyUnlocked: string[],
  stageStars: Record<string, number> = {}
): MilestoneBadgeDef[] {
  const unlockedSet = new Set(alreadyUnlocked);
  return ENDLESS_MILESTONES.filter(
    (b) => !unlockedSet.has(b.id) && getMilestoneProgress(b, stats, stageStars) >= b.target
  );
}

/** Elemental Resonance Matrix: activate when ≥2 operators of the same element are deployed (duplicates count). */
export const ELEMENTAL_RESONANCES: ResonanceDef[] = [
  {
    id: 'res_pyro',
    element: 'pyro',
    name: '炽炎共鸣',
    minCount: 2,
    effectLabel: '全队攻击 +10% · 反应伤害 +18%',
    desc: '场上同时存在 ≥2 名火属性干员（可重复上场同一火干员）时激活。',
    accent: '#F97316',
    atkPct: 0.1,
    reactionDmgPct: 0.18,
  },
  {
    id: 'res_hydro',
    element: 'hydro',
    name: '急流共鸣',
    minCount: 2,
    effectLabel: '全队攻速 +10% · 技能冷缩 +10%',
    desc: '场上同时存在 ≥2 名水属性干员（支持双沧澜）时激活。',
    accent: '#38BDF8',
    atkSpeedPct: 0.1,
    skillCdPct: 0.1,
  },
  {
    id: 'res_cryo',
    element: 'cryo',
    name: '霜晶共鸣',
    minCount: 2,
    effectLabel: '反应伤害 +22% · 冻结 +0.4s',
    desc: '场上同时存在 ≥2 名冰属性干员（支持双霜语）时激活。',
    accent: '#67E8F9',
    reactionDmgPct: 0.22,
    freezeBonusSec: 0.4,
  },
  {
    id: 'res_electro',
    element: 'electro',
    name: '雷鸣共鸣',
    minCount: 2,
    effectLabel: '全队攻速 +14% · 反应伤害 +15%',
    desc: '场上同时存在 ≥2 名雷属性干员（支持双鸣弦）时激活。',
    accent: '#C084FC',
    atkSpeedPct: 0.14,
    reactionDmgPct: 0.15,
  },
  {
    id: 'res_anemo',
    element: 'anemo',
    name: '疾风共鸣',
    minCount: 2,
    effectLabel: '全队攻速 +16% · 回费 +0.25/s',
    desc: '场上同时存在 ≥2 名风属性干员（支持双疾风）时激活。',
    accent: '#34D399',
    atkSpeedPct: 0.16,
    dpRateFlat: 0.25,
  },
  {
    id: 'res_geo',
    element: 'geo',
    name: '磐岩共鸣',
    minCount: 2,
    effectLabel: '全队攻击 +8% · 防御/法抗 +15%',
    desc: '场上同时存在 ≥2 名岩属性干员（支持双磐石）时激活。',
    accent: '#FBBF24',
    atkPct: 0.08,
    defResPct: 0.15,
  },
];

/** Tactical Operator Bonds: activate when every named member is simultaneously on the field. */
export const TACTICAL_BONDS: TacticalBondDef[] = [
  {
    id: 'bond_vapor_trinity',
    name: '蒸腾铁三角',
    members: ['fengren', 'chiyan', 'canglan'],
    effectLabel: '反应伤害 +30% · 全队攻击 +8%',
    desc: '锋刃、炽炎、沧澜协同推进，最大化蒸发与融化爆发收益。',
    accent: '#FB923C',
    reactionDmgPct: 0.3,
    atkPct: 0.08,
  },
  {
    id: 'bond_permafrost_wall',
    name: '永冻防线',
    members: ['panshi', 'shuangyu', 'canglan'],
    effectLabel: '全队攻速 +12% · 反应伤害 +20% · 冻结 +0.5s',
    desc: '磐石承伤，霜语与沧澜持续冻结封锁敌军。',
    accent: '#67E8F9',
    atkSpeedPct: 0.12,
    reactionDmgPct: 0.2,
    freezeBonusSec: 0.5,
  },
  {
    id: 'bond_overload_blast',
    name: '超载爆破',
    members: ['chiyan', 'mingxian'],
    effectLabel: '反应伤害 +28% · 超载破盾 +20%',
    desc: '炽炎挂火与鸣弦链雷瞬发超载爆破，瓦解高盾精英。',
    accent: '#E879F9',
    reactionDmgPct: 0.28,
    overloadShredPct: 0.2,
  },
  {
    id: 'bond_electro_tidal',
    name: '雷水传导',
    members: ['mingxian', 'canglan'],
    effectLabel: '全队攻速 +15% · 反应伤害 +18%',
    desc: '潮湿与雷弧共振形成感电加速矩阵，全队倾泻火力。',
    accent: '#A78BFA',
    atkSpeedPct: 0.15,
    reactionDmgPct: 0.18,
  },
  {
    id: 'bond_gale_ambush',
    name: '极风突袭',
    members: ['jifeng', 'yingxi'],
    effectLabel: '全队攻速 +20% · 暴击率 +8%',
    desc: '疾风推开防线、影袭空降收割，激发极限攻速与暴击。',
    accent: '#34D399',
    atkSpeedPct: 0.2,
    critRateFlat: 0.08,
  },
  {
    id: 'bond_vanguard_bastion',
    name: '先锋壁垒',
    members: ['fengren', 'panshi'],
    effectLabel: '全队攻速 +10% · 回费 +0.3/s',
    desc: '锋刃与磐石构筑稳固前排，加速回费并提升全员出招节奏。',
    accent: '#FBBF24',
    atkSpeedPct: 0.1,
    dpRateFlat: 0.3,
  },
];

export const RESONANCE_BY_ID: Record<string, ResonanceDef> = Object.fromEntries(
  ELEMENTAL_RESONANCES.map((r) => [r.id, r])
);

export const BOND_BY_ID: Record<string, TacticalBondDef> = Object.fromEntries(
  TACTICAL_BONDS.map((b) => [b.id, b])
);

export function computeActiveSynergies(
  deployedCounts: Record<string, number>
): ActiveSynergySummary {
  const elemCounts: Record<string, number> = {};
  for (const [opId, count] of Object.entries(deployedCounts)) {
    if (count <= 0) continue;
    const def = OPERATOR_BY_ID[opId];
    if (!def || def.element === 'physical') continue;
    elemCounts[def.element] = (elemCounts[def.element] ?? 0) + count;
  }

  const summary: ActiveSynergySummary = {
    activeResonanceIds: [],
    activeBondIds: [],
    atkSpeedPct: 0,
    reactionDmgPct: 0,
    atkPct: 0,
    defResPct: 0,
    skillCdPct: 0,
    dpRateFlat: 0,
    critRateFlat: 0,
    freezeBonusSec: 0,
    overloadShredPct: 0,
  };

  for (const r of ELEMENTAL_RESONANCES) {
    if ((elemCounts[r.element] ?? 0) >= r.minCount) {
      summary.activeResonanceIds.push(r.id);
      summary.atkSpeedPct += r.atkSpeedPct ?? 0;
      summary.reactionDmgPct += r.reactionDmgPct ?? 0;
      summary.atkPct += r.atkPct ?? 0;
      summary.defResPct += r.defResPct ?? 0;
      summary.skillCdPct += r.skillCdPct ?? 0;
      summary.dpRateFlat += r.dpRateFlat ?? 0;
      summary.critRateFlat += r.critRateFlat ?? 0;
      summary.freezeBonusSec += r.freezeBonusSec ?? 0;
      summary.overloadShredPct += r.overloadShredPct ?? 0;
    }
  }

  for (const b of TACTICAL_BONDS) {
    if (b.members.every((id) => (deployedCounts[id] ?? 0) > 0)) {
      summary.activeBondIds.push(b.id);
      summary.atkSpeedPct += b.atkSpeedPct ?? 0;
      summary.reactionDmgPct += b.reactionDmgPct ?? 0;
      summary.atkPct += b.atkPct ?? 0;
      summary.dpRateFlat += b.dpRateFlat ?? 0;
      summary.critRateFlat += b.critRateFlat ?? 0;
      summary.freezeBonusSec += b.freezeBonusSec ?? 0;
      summary.overloadShredPct += b.overloadShredPct ?? 0;
    }
  }

  // Cap combined CDR at 45% to preserve healthy tactical skill rhythm
  summary.skillCdPct = Math.min(0.45, summary.skillCdPct);
  return summary;
}

export function getNewSynergiesIfDeployed(
  deployedCounts: Record<string, number>,
  candidateOpId: string
): string[] {
  const before = computeActiveSynergies(deployedCounts);
  const nextCounts = {
    ...deployedCounts,
    [candidateOpId]: (deployedCounts[candidateOpId] ?? 0) + 1,
  };
  const after = computeActiveSynergies(nextCounts);

  const names: string[] = [];
  for (const id of after.activeResonanceIds) {
    if (!before.activeResonanceIds.includes(id)) names.push(RESONANCE_BY_ID[id].name);
  }
  for (const id of after.activeBondIds) {
    if (!before.activeBondIds.includes(id)) names.push(BOND_BY_ID[id].name);
  }
  return names;
}

// ---------- Daily Tactical Bounties ----------

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DAILY_BOUNTY_POOL: DailyBountyTaskDef[] = [
  {
    id: 'bounty_vaporize',
    title: '蒸腾清算',
    desc: '以蒸发反应或其溅射击杀敌军',
    reactionId: 'vaporize',
    target: 6,
    crystalReward: 35,
    rareMaterialReward: 1,
    goldReward: 220,
    accent: '#FB923C',
  },
  {
    id: 'bounty_melt',
    title: '融霜破阵',
    desc: '以融化反应一击终结敌军',
    reactionId: 'melt',
    target: 5,
    crystalReward: 40,
    rareMaterialReward: 1,
    goldReward: 240,
    accent: '#F87171',
  },
  {
    id: 'bounty_overload',
    title: '过载震爆',
    desc: '以超载爆炸击杀敌军',
    reactionId: 'overload',
    target: 6,
    crystalReward: 40,
    rareMaterialReward: 2,
    goldReward: 250,
    accent: '#F472B6',
  },
  {
    id: 'bounty_electro_charged',
    title: '感电连锁',
    desc: '以感电或其链式电弧击杀敌军',
    reactionId: 'electro_charged',
    target: 6,
    crystalReward: 35,
    rareMaterialReward: 1,
    goldReward: 220,
    accent: '#C084FC',
  },
  {
    id: 'bounty_superconduct',
    title: '超导裂甲',
    desc: '以超导冲击击杀敌军',
    reactionId: 'superconduct',
    target: 5,
    crystalReward: 35,
    rareMaterialReward: 1,
    goldReward: 220,
    accent: '#93C5FD',
  },
  {
    id: 'bounty_swirl',
    title: '风卷残云',
    desc: '以扩散风压击杀敌军',
    reactionId: 'swirl',
    target: 5,
    crystalReward: 40,
    rareMaterialReward: 2,
    goldReward: 240,
    accent: '#5EEAD4',
  },
  {
    id: 'bounty_frozen',
    title: '冰封绝杀',
    desc: '以冻结触发击杀敌军',
    reactionId: 'frozen',
    target: 4,
    crystalReward: 45,
    rareMaterialReward: 2,
    goldReward: 260,
    accent: '#67E8F9',
  },
];

export const DAILY_BOUNTY_CAPSTONE: DailyBountyTaskDef = {
  id: 'bounty_any_mastery',
  title: '元素联携大师',
  desc: '以任意元素反应累计击杀敌军',
  reactionId: 'any',
  target: 15,
  crystalReward: 50,
  rareMaterialReward: 2,
  goldReward: 320,
  accent: '#FBBF24',
};

const ALL_DAILY_BOUNTIES: DailyBountyTaskDef[] = [
  ...DAILY_BOUNTY_POOL,
  DAILY_BOUNTY_CAPSTONE,
];

export const DAILY_BOUNTY_BY_ID: Record<string, DailyBountyTaskDef> = ALL_DAILY_BOUNTIES.reduce(
  (acc, b) => {
    acc[b.id] = b;
    return acc;
  },
  {} as Record<string, DailyBountyTaskDef>
);

export function getDailyBountyById(id: string): DailyBountyTaskDef | undefined {
  return DAILY_BOUNTY_BY_ID[id];
}

function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDailyBountyDefsForDate(dateKey: string = getLocalDateKey()): DailyBountyTaskDef[] {
  const seed = hashDateKey(dateKey);
  const len = DAILY_BOUNTY_POOL.length;
  const idxA = seed % len;
  const step = 1 + ((seed >>> 5) % (len - 1));
  const idxB = (idxA + step) % len;
  return [DAILY_BOUNTY_POOL[idxA], DAILY_BOUNTY_POOL[idxB], DAILY_BOUNTY_CAPSTONE];
}

export function createDailyBountyState(dateKey: string = getLocalDateKey()): DailyBountyState {
  return {
    dateKey,
    tasks: getDailyBountyDefsForDate(dateKey).map((def) => ({
      id: def.id,
      progress: 0,
      claimed: false,
    })),
  };
}

export const ELITE_AFFIXES: EliteAffixDef[] = [
  {
    id: 'shield_overload',
    name: '护盾过载',
    short: '盾',
    desc: '护盾+100%（无护盾则获70%生命元素盾），每6秒回复25%最大护盾',
    color: '#FBBF24',
    bg: 'rgba(251, 191, 36, 0.22)',
  },
  {
    id: 'elemental_resist',
    name: '元素抗性',
    short: '抗',
    desc: '法抗+45，常规元素伤害-25%（触发元素反应不受削弱）',
    color: '#C084FC',
    bg: 'rgba(192, 132, 252, 0.22)',
  },
  {
    id: 'split_frenzy',
    name: '分裂狂暴',
    short: '裂',
    desc: '移速攻速+28%，半血狂暴再+20%移速，阵亡分裂2只裂隙史莱姆',
    color: '#FB7185',
    bg: 'rgba(251, 113, 133, 0.22)',
  },
  {
    id: 'swift_vanguard',
    name: '疾风突袭',
    short: '疾',
    desc: '常驻移速+38%，周期性触发疾风加速突进防线',
    color: '#34D399',
    bg: 'rgba(52, 211, 153, 0.22)',
  },
  {
    id: 'vampiric_armor',
    name: '曜岩重甲',
    short: '甲',
    desc: '物防+180，最大生命+35%，需破甲或元素反应强攻',
    color: '#60A5FA',
    bg: 'rgba(96, 165, 250, 0.22)',
  },
];

export const ELITE_AFFIX_BY_ID: Record<EliteAffixId, EliteAffixDef> = ELITE_AFFIXES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<EliteAffixId, EliteAffixDef>
);

export const TEMP_DROP_BUFFS: TempDropBuffDef[] = [
  {
    id: 'overdrive',
    name: '狂热增幅',
    shortLabel: '攻速+35%',
    desc: '全场干员攻速提升35%，持续10秒',
    durationSec: 10,
    color: '#34D399',
  },
  {
    id: 'arcane_surge',
    name: '元素激涌',
    shortLabel: '攻击+30%',
    desc: '全场干员攻击力提升30%，持续10秒',
    durationSec: 10,
    color: '#F97316',
  },
  {
    id: 'dp_flux',
    name: '魔力涌流',
    shortLabel: '+18费·回费+1.5/s',
    desc: '立刻获得18部署费用，并在8秒内回费速度+1.5/s',
    durationSec: 8,
    color: '#FBBF24',
  },
  {
    id: 'aegis_pulse',
    name: '圣盾脉冲',
    shortLabel: '回血35%+护盾·-2sCD',
    desc: '立即为全体干员恢复35%生命、赋予25%护盾并缩减2秒技能冷却',
    durationSec: 0,
    color: '#38BDF8',
  },
];

export const TEMP_DROP_BUFF_BY_ID: Record<TempDropBuffId, TempDropBuffDef> = TEMP_DROP_BUFFS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<TempDropBuffId, TempDropBuffDef>
);

/**
 * Roll random elite affixes into `out` (in-place to stay pool-friendly).
 */
export function rollEliteAffixes(
  out: EliteAffixId[],
  waveNumber: number,
  isEliteArchetype: boolean,
  isBoss: boolean,
  forceOne = false
): void {
  out.length = 0;
  let count = 0;
  if (isBoss) {
    if (waveNumber >= 15) count = 3;
    else if (waveNumber >= 10) count = 2;
    else if (waveNumber >= 5) count = 1;
    else if (forceOne) count = 1;
  } else if (isEliteArchetype) {
    if (waveNumber >= 18) {
      count = Math.random() < Math.min(0.65, 0.28 + (waveNumber - 17) * 0.06) ? 3 : 2;
    } else if (waveNumber >= 12) {
      count = 2;
    } else if (waveNumber >= 6) {
      count = Math.random() < Math.min(0.85, 0.3 + (waveNumber - 5) * 0.09) ? 2 : 1;
    } else if (waveNumber >= 2 || forceOne) {
      count = 1;
    }
  } else if (waveNumber >= 2) {
    const chance = Math.min(0.82, 0.16 + waveNumber * 0.042);
    if (forceOne || Math.random() < chance) {
      count = 1;
      if (waveNumber >= 7 && Math.random() < Math.min(0.6, 0.15 + (waveNumber - 6) * 0.045)) {
        count = 2;
        if (waveNumber >= 20 && Math.random() < Math.min(0.35, (waveNumber - 19) * 0.04)) {
          count = 3;
        }
      }
    }
  } else if (forceOne) {
    count = 1;
  }

  if (count <= 0) return;

  const total = ELITE_AFFIXES.length;
  let attempts = 0;
  while (out.length < count && attempts < 12) {
    attempts++;
    const pick = ELITE_AFFIXES[Math.floor(Math.random() * total)].id;
    if (!out.includes(pick)) {
      out.push(pick);
    }
  }
}

