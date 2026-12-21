import {
  ActiveSynergySummary,
  ElementMeta,
  ElementType,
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
  TileFeatureType,
  WaveDef,
} from './types';

export const GRID_ROWS = 3;
export const GRID_COLS = 8;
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
    redeployCd: 20,
    rangeType: 'front3',
    rangeLabel: '前方 3 格法术',
    skillName: '烈焰风暴',
    skillDesc: '5 秒内持续灼烧前方 3 格所有敌人并施加火附着',
    traitDesc: '高额法术爆发，攻击附带灼烧效果',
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
    redeployCd: 20,
    rangeType: 'front3',
    rangeLabel: '前方 3 格法术',
    skillName: '寒霜领域',
    skillDesc: '对前方范围造成冰伤与减速，高概率冻结敌人',
    traitDesc: '攻击附带寒冷减速，对潮湿目标必触发冻结',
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
    redeployCd: 20,
    rangeType: 'front4',
    rangeLabel: '直线 4 格远程',
    skillName: '连锁电弧',
    skillDesc: '释放高能雷弧在最多 3 个目标间跳跃并施加导电',
    traitDesc: '高速远程射击，攻击附带雷附着',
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
    category: '风系加速',
    element: 'anemo',
    skillName: '顺风疾驰',
    skillDesc: '周期性掀动风环，使自身及周围友军短时间移速提升 45%。',
    hp: 560,
    shield: 0,
    atk: 92,
    def: 20,
    res: 30,
    speed: 1.02,
    atkInterval: 1.25,
    rangeTiles: 0.36,
    reward: 28,
    leakCost: 1,
    knockbackResist: 0.2,
    radius: 0.34,
    desc: '灵动的风元素斥候，会为整队提供群体加速，冻结或击退能有效打断节奏。',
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
};

export const CHAPTER_1_STAGES: StageDef[] = [
  {
    id: '1-1',
    code: '1-1',
    name: '边境哨站',
    subtitle: '部署、费用与基础阻挡教学',
    theme: 'outpost',
    initialDp: 120,
    baseDurability: 10,
    parTimeSeconds: 95,
    tip: '点击下方干员卡或拖拽到格子即可部署；先放锋刃回费，再补充输出。',
    failureHint: '建议开局先部署锋刃与鸣弦覆盖主通道，及时释放战地补给维持费用。',
    mainEnemies: ['grunt', 'runner'],
    activeLanes: [0, 1, 2],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [{ enemyId: 'grunt', count: 4, interval: 2.0, lane: 1 }],
      },
      {
        waveNumber: 2,
        prepDelay: 10,
        entries: [{ enemyId: 'grunt', count: 5, interval: 1.8 }],
      },
      {
        waveNumber: 3,
        prepDelay: 10,
        label: '最后一波 · 大规模敌人来袭',
        entries: [
          { enemyId: 'grunt', count: 5, interval: 1.6 },
          { enemyId: 'runner', count: 1, interval: 1.6, lane: 1 },
        ],
      },
    ],
    reward: { gold: 200, xp: 100, shards: 0 },
  },
  {
    id: '1-2',
    code: '1-2',
    chapter: 1,
    name: '林间通道',
    subtitle: '快速敌人突袭，考验远程与阻挡',
    theme: 'forest',
    initialDp: 110,
    baseDurability: 10,
    parTimeSeconds: 110,
    tip: '疾行者移速极快，务必在三条通道布置阻挡或利用聚能晶簇加速回费。',
    failureHint: '可用锋刃、疾风守住关键路线，搭配鸣弦远程点杀漏网疾行者。',
    mainEnemies: ['grunt', 'runner'],
    activeLanes: [0, 1, 2],
    tileFeatures: [
      { row: 1, col: 2, type: 'dp_crystal' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [{ enemyId: 'grunt', count: 5, interval: 1.8 }],
      },
      {
        waveNumber: 2,
        prepDelay: 9,
        entries: [
          { enemyId: 'runner', count: 4, interval: 1.5 },
          { enemyId: 'grunt', count: 3, interval: 1.5 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 9,
        entries: [
          { enemyId: 'grunt', count: 6, interval: 1.4 },
          { enemyId: 'runner', count: 3, interval: 1.4 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 10,
        label: '最后一波 · 疾行者突击',
        entries: [
          { enemyId: 'runner', count: 6, interval: 1.2 },
          { enemyId: 'grunt', count: 4, interval: 1.2 },
        ],
      },
    ],
    reward: { gold: 260, xp: 140, shards: 1 },
  },
  {
    id: '1-3',
    code: '1-3',
    chapter: 1,
    name: '裂隙边缘',
    subtitle: '护盾与高甲登场，元素破盾实战',
    theme: 'rift',
    initialDp: 110,
    baseDurability: 10,
    parTimeSeconds: 120,
    tip: '盾卫护盾吸收全部伤害，可借熔焰喷口挂火或触发超导/超载破防！',
    failureHint: '需要法术与元素反应破盾：推荐火+雷（超载）破盾、火+冰（融化）击杀重甲。',
    mainEnemies: ['grunt', 'shielder', 'heavy'],
    activeLanes: [0, 1, 2],
    tileFeatures: [
      { row: 0, col: 5, type: 'pyro_vent' },
      { row: 2, col: 5, type: 'pyro_vent' },
      { row: 1, col: 1, type: 'dp_crystal' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [{ enemyId: 'grunt', count: 5, interval: 1.7 }],
      },
      {
        waveNumber: 2,
        prepDelay: 9,
        entries: [
          { enemyId: 'shielder', count: 2, interval: 2.2 },
          { enemyId: 'grunt', count: 4, interval: 1.5 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 9,
        entries: [
          { enemyId: 'heavy', count: 2, interval: 2.6 },
          { enemyId: 'grunt', count: 5, interval: 1.5 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 10,
        label: '最后一波 · 盾甲联合推进',
        entries: [
          { enemyId: 'shielder', count: 3, interval: 1.8 },
          { enemyId: 'heavy', count: 2, interval: 2.4 },
          { enemyId: 'grunt', count: 4, interval: 1.2 },
        ],
      },
    ],
    reward: { gold: 320, xp: 180, shards: 1 },
  },
  {
    id: '1-4',
    code: '1-4',
    chapter: 1,
    name: '断桥防线',
    subtitle: '远程术师与治愈者压力测试',
    theme: 'bridge',
    initialDp: 120,
    baseDurability: 10,
    parTimeSeconds: 135,
    tip: '术师怪与治愈者会在后排施法，潮汐涌泉可持续治疗前排，影袭可重复空降切后排。',
    failureHint: '治愈者会持续回血，务必使用影袭（空降突袭）优先清除辅助并搭配磐石承伤。',
    mainEnemies: ['grunt', 'runner', 'shielder', 'heavy', 'caster', 'healer', 'breaker'],
    activeLanes: [0, 1, 2],
    tileFeatures: [
      { row: 1, col: 2, type: 'heal_spring' },
      { row: 0, col: 2, type: 'electro_conduit' },
      { row: 2, col: 4, type: 'hazard_mine' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'grunt', count: 6, interval: 1.4 },
          { enemyId: 'runner', count: 3, interval: 1.4 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 9,
        entries: [
          { enemyId: 'caster', count: 2, interval: 2.5 },
          { enemyId: 'grunt', count: 5, interval: 1.4 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 9,
        entries: [
          { enemyId: 'healer', count: 1, interval: 2.0, lane: 1 },
          { enemyId: 'shielder', count: 2, interval: 2.0 },
          { enemyId: 'grunt', count: 5, interval: 1.3 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 9,
        entries: [
          { enemyId: 'heavy', count: 3, interval: 2.1 },
          { enemyId: 'runner', count: 4, interval: 1.2 },
          { enemyId: 'caster', count: 2, interval: 2.2 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 10,
        label: '最后一波 · 破阵者突袭',
        entries: [
          { enemyId: 'breaker', count: 1, interval: 2.5, lane: 1 },
          { enemyId: 'grunt', count: 6, interval: 1.0 },
          { enemyId: 'runner', count: 3, interval: 1.1 },
        ],
      },
    ],
    reward: { gold: 400, xp: 240, shards: 2 },
  },
  {
    id: '1-5',
    code: '1-5',
    chapter: 1,
    name: '熔核巨像',
    subtitle: '第一章首领战：阶段护盾与召唤',
    theme: 'volcano',
    initialDp: 130,
    baseDurability: 10,
    parTimeSeconds: 180,
    tip: '熔核巨像会在 50% 血量展开熔岩护盾并召唤护卫，善用聚能晶簇与雷导枢纽集火！',
    failureHint: '中路建议安排磐石 + 苍澜扛住熔核巨像，用霜语/赤焰/鸣弦连携融化与超载快速破盾。',
    mainEnemies: ['shielder', 'heavy', 'caster', 'healer', 'breaker', 'boss_molten'],
    activeLanes: [0, 1, 2],
    tileFeatures: [
      { row: 1, col: 0, type: 'dp_crystal' },
      { row: 1, col: 2, type: 'electro_conduit' },
      { row: 0, col: 5, type: 'pyro_vent' },
      { row: 2, col: 5, type: 'pyro_vent' },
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
        prepDelay: 9,
        entries: [
          { enemyId: 'shielder', count: 3, interval: 1.6 },
          { enemyId: 'caster', count: 2, interval: 2.2 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 9,
        entries: [
          { enemyId: 'heavy', count: 3, interval: 2.0 },
          { enemyId: 'healer', count: 1, interval: 1.8, lane: 1 },
          { enemyId: 'grunt', count: 5, interval: 1.2 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 10,
        entries: [
          { enemyId: 'breaker', count: 1, interval: 2.2, lane: 1 },
          { enemyId: 'runner', count: 5, interval: 1.1 },
          { enemyId: 'shielder', count: 2, interval: 1.8 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 12,
        isBossWave: true,
        label: '首领来袭 · 熔核巨像登场',
        entries: [
          { enemyId: 'boss_molten', count: 1, interval: 2.0, lane: 1 },
          { enemyId: 'grunt', count: 4, interval: 2.2 },
          { enemyId: 'runner', count: 2, interval: 2.8 },
        ],
      },
    ],
    reward: { gold: 600, xp: 350, shards: 3, rareMaterials: 1 },
  },
];

export const CHAPTER_2_STAGES: StageDef[] = [
  {
    id: '2-1',
    code: '2-1',
    chapter: 2,
    name: '极寒前哨',
    subtitle: '霜箭游侠与裂变史莱姆登场',
    theme: 'glacier',
    initialDp: 130,
    baseDurability: 10,
    parTimeSeconds: 130,
    tip: '裂变史莱姆死亡会分裂出两只子体；站上寒霜符文可加快技能冷却。',
    failureHint: '建议部署赤焰或鸣弦清理分裂子体，利用潮汐涌泉抵消霜箭游侠压制。',
    mainEnemies: ['grunt', 'splitter', 'mini_slime', 'cryo_archer', 'shielder'],
    activeLanes: [0, 1, 2],
    tileFeatures: [
      { row: 0, col: 2, type: 'cryo_glyph' },
      { row: 2, col: 2, type: 'cryo_glyph' },
      { row: 1, col: 1, type: 'heal_spring' },
      { row: 1, col: 4, type: 'dp_crystal' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'grunt', count: 5, interval: 1.5 },
          { enemyId: 'splitter', count: 2, interval: 2.8 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 9,
        entries: [
          { enemyId: 'cryo_archer', count: 2, interval: 2.4 },
          { enemyId: 'splitter', count: 3, interval: 2.2 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 9,
        entries: [
          { enemyId: 'shielder', count: 2, interval: 2.0 },
          { enemyId: 'cryo_archer', count: 3, interval: 2.1 },
          { enemyId: 'runner', count: 4, interval: 1.2 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 10,
        label: '最后一波 · 潮汐裂变群',
        entries: [
          { enemyId: 'splitter', count: 5, interval: 1.6 },
          { enemyId: 'cryo_archer', count: 3, interval: 1.9 },
          { enemyId: 'heavy', count: 2, interval: 2.4 },
        ],
      },
    ],
    reward: { gold: 480, xp: 280, shards: 2 },
  },
  {
    id: '2-2',
    code: '2-2',
    chapter: 2,
    name: '蚀火矿脉',
    subtitle: '爆裂虫与余烬风暴双重压迫',
    theme: 'volcano',
    initialDp: 135,
    baseDurability: 10,
    parTimeSeconds: 140,
    tip: '爆裂虫死亡会自爆灼伤干员；善用晶爆雷区与远程火力在中段拦截！',
    failureHint: '尽量不要让爆裂虫贴近低血量输出干员，重复部署多名鸣弦可轻松拦截虫群。',
    mainEnemies: ['bomber', 'splitter', 'heavy', 'shielder', 'caster'],
    activeLanes: [0, 1, 2],
    tileFeatures: [
      { row: 0, col: 4, type: 'hazard_mine' },
      { row: 1, col: 5, type: 'hazard_mine' },
      { row: 2, col: 4, type: 'hazard_mine' },
      { row: 1, col: 3, type: 'pyro_vent' },
      { row: 0, col: 1, type: 'dp_crystal' },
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
          { enemyId: 'bomber', count: 3, interval: 2.2 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 9,
        entries: [
          { enemyId: 'bomber', count: 5, interval: 1.7 },
          { enemyId: 'splitter', count: 2, interval: 2.4 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 9,
        entries: [
          { enemyId: 'heavy', count: 3, interval: 2.0 },
          { enemyId: 'bomber', count: 4, interval: 1.6 },
          { enemyId: 'caster', count: 2, interval: 2.2 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 10,
        label: '最后一波 · 爆裂狂潮',
        entries: [
          { enemyId: 'bomber', count: 7, interval: 1.3 },
          { enemyId: 'shielder', count: 3, interval: 1.8 },
          { enemyId: 'splitter', count: 3, interval: 2.0 },
        ],
      },
    ],
    reward: { gold: 540, xp: 320, shards: 2 },
  },
  {
    id: '2-3',
    code: '2-3',
    chapter: 2,
    name: '影隙回廊',
    subtitle: '潜行幽魂与中段裂隙暗门奇袭',
    theme: 'rift',
    initialDp: 140,
    baseDurability: 10,
    parTimeSeconds: 145,
    tip: '影隙幽魂会潜行穿透阻挡，触发任意元素反应可显形；留意中段裂隙暗门伏兵！',
    failureHint: '在暗门左侧提前布置雷导枢纽与冰/火控制，利用冻结与扩散打断幽魂潜行。',
    mainEnemies: ['wraith', 'runner', 'bomber', 'cryo_archer', 'breaker'],
    activeLanes: [0, 1, 2],
    tileFeatures: [
      { row: 0, col: 4, type: 'rift_portal' },
      { row: 2, col: 4, type: 'rift_portal' },
      { row: 1, col: 2, type: 'electro_conduit' },
      { row: 0, col: 1, type: 'cryo_glyph' },
      { row: 2, col: 1, type: 'heal_spring' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'grunt', count: 5, interval: 1.4 },
          { enemyId: 'wraith', count: 2, interval: 2.8, lane: 1 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 9,
        entries: [
          { enemyId: 'wraith', count: 2, interval: 2.2, lane: 0, spawnCol: 4 },
          { enemyId: 'runner', count: 4, interval: 1.3 },
          { enemyId: 'cryo_archer', count: 2, interval: 2.2 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 9,
        entries: [
          { enemyId: 'wraith', count: 3, interval: 2.0, lane: 2, spawnCol: 4 },
          { enemyId: 'bomber', count: 4, interval: 1.7 },
          { enemyId: 'healer', count: 1, interval: 2.0, lane: 1 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 10,
        label: '最后一波 · 暗门联合突袭',
        entries: [
          { enemyId: 'breaker', count: 1, interval: 2.5, lane: 1 },
          { enemyId: 'wraith', count: 3, interval: 1.6, lane: 0, spawnCol: 4 },
          { enemyId: 'wraith', count: 3, interval: 1.6, lane: 2, spawnCol: 4 },
          { enemyId: 'runner', count: 4, interval: 1.1 },
        ],
      },
    ],
    reward: { gold: 600, xp: 360, shards: 3 },
  },
  {
    id: '2-4',
    code: '2-4',
    chapter: 2,
    name: '冰雷交汇',
    subtitle: '冰晶巨坦与雷鸣织法者强阵',
    theme: 'storm',
    initialDp: 145,
    baseDurability: 10,
    parTimeSeconds: 165,
    tip: '极寒寒潮会为全场敌人挂冰，部署多名火系干员即可连锁触发高倍融化！',
    failureHint: '冰晶巨坦拥有 1100 冰盾，优先火系破盾并搭配苍澜应对雷鸣织法者连锁电弧。',
    mainEnemies: ['glacier_colossus', 'storm_weaver', 'cryo_archer', 'splitter', 'wraith'],
    activeLanes: [0, 1, 2],
    tileFeatures: [
      { row: 0, col: 2, type: 'electro_conduit' },
      { row: 1, col: 2, type: 'dp_crystal' },
      { row: 2, col: 2, type: 'electro_conduit' },
      { row: 1, col: 4, type: 'pyro_vent' },
      { row: 1, col: 0, type: 'heal_spring' },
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
          { enemyId: 'splitter', count: 4, interval: 1.9 },
          { enemyId: 'cryo_archer', count: 2, interval: 2.2 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 9,
        entries: [
          { enemyId: 'storm_weaver', count: 2, interval: 2.8 },
          { enemyId: 'shielder', count: 2, interval: 1.8 },
          { enemyId: 'bomber', count: 3, interval: 1.9 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 9,
        entries: [
          { enemyId: 'glacier_colossus', count: 1, interval: 2.5, lane: 1 },
          { enemyId: 'cryo_archer', count: 3, interval: 1.8 },
          { enemyId: 'wraith', count: 2, interval: 2.2 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 10,
        entries: [
          { enemyId: 'storm_weaver', count: 2, interval: 2.5 },
          { enemyId: 'glacier_colossus', count: 1, interval: 3.0, lane: 0 },
          { enemyId: 'splitter', count: 4, interval: 1.6 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 10,
        label: '最后一波 · 双巨坦合围',
        entries: [
          { enemyId: 'glacier_colossus', count: 2, interval: 3.5 },
          { enemyId: 'storm_weaver', count: 2, interval: 2.2 },
          { enemyId: 'wraith', count: 3, interval: 1.6 },
        ],
      },
    ],
    reward: { gold: 700, xp: 420, shards: 3, rareMaterials: 1 },
  },
  {
    id: '2-5',
    code: '2-5',
    chapter: 2,
    name: '雷暴主宰',
    subtitle: '第二章终局首领：雷暴狂潮与暗门增援',
    theme: 'citadel',
    initialDp: 150,
    baseDurability: 10,
    parTimeSeconds: 210,
    tip: '离子涌动会定期为你补充 8 费用并挂雷；雷暴主宰半血展开雷盾并召唤暗门伏兵！',
    failureHint: '重复部署赤焰与霜语配合离子涌动触发超载/超导，雷暴主宰半血时务必保留全体大招。',
    mainEnemies: ['boss_tempest', 'storm_weaver', 'glacier_colossus', 'wraith', 'bomber', 'cryo_archer'],
    activeLanes: [0, 1, 2],
    tileFeatures: [
      { row: 1, col: 0, type: 'dp_crystal' },
      { row: 0, col: 2, type: 'electro_conduit' },
      { row: 1, col: 2, type: 'heal_spring' },
      { row: 2, col: 2, type: 'cryo_glyph' },
      { row: 0, col: 5, type: 'rift_portal' },
      { row: 2, col: 5, type: 'hazard_mine' },
      { row: 1, col: 4, type: 'pyro_vent' },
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
          { enemyId: 'splitter', count: 4, interval: 1.7 },
          { enemyId: 'bomber', count: 4, interval: 1.6 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 9,
        entries: [
          { enemyId: 'storm_weaver', count: 2, interval: 2.6 },
          { enemyId: 'cryo_archer', count: 3, interval: 1.8 },
          { enemyId: 'wraith', count: 2, interval: 2.0, lane: 0, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 10,
        entries: [
          { enemyId: 'glacier_colossus', count: 1, interval: 2.5, lane: 1 },
          { enemyId: 'healer', count: 2, interval: 2.5 },
          { enemyId: 'bomber', count: 4, interval: 1.5 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 10,
        entries: [
          { enemyId: 'breaker', count: 1, interval: 2.2, lane: 2 },
          { enemyId: 'storm_weaver', count: 2, interval: 2.4 },
          { enemyId: 'wraith', count: 3, interval: 1.7, lane: 0, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 12,
        isBossWave: true,
        label: '终局首领 · 雷暴主宰降临',
        entries: [
          { enemyId: 'boss_tempest', count: 1, interval: 2.0, lane: 1 },
          { enemyId: 'storm_weaver', count: 1, interval: 3.5, lane: 0 },
          { enemyId: 'bomber', count: 4, interval: 2.1 },
          { enemyId: 'wraith', count: 2, interval: 2.6, lane: 0, spawnCol: 5 },
        ],
      },
    ],
    reward: { gold: 900, xp: 520, shards: 5, rareMaterials: 2 },
  },
];

export const CHAPTER_3_STAGES: StageDef[] = [
  {
    id: '3-1',
    code: '3-1',
    chapter: 3,
    name: '炎烬回廊',
    subtitle: '炎烬魔灵与岩卫哨兵协防登场',
    theme: 'volcano',
    initialDp: 140,
    baseDurability: 10,
    parTimeSeconds: 140,
    tip: '炎烬魔灵自带火附着，岩卫哨兵会持续补岩盾；水/冰配合超载可高效破局。',
    failureHint: '建议搭配霜语与苍澜触发蒸发/融化，并利用雷导枢纽加快破盾节奏。',
    mainEnemies: ['pyro_imp', 'geo_sentinel', 'shielder', 'bomber'],
    activeLanes: [0, 1, 2],
    tileFeatures: [
      { row: 1, col: 0, type: 'dp_crystal' },
      { row: 0, col: 2, type: 'heal_spring' },
      { row: 2, col: 2, type: 'electro_conduit' },
      { row: 1, col: 5, type: 'pyro_vent' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'pyro_imp', count: 5, interval: 1.5 },
          { enemyId: 'grunt', count: 4, interval: 1.6 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 9,
        entries: [
          { enemyId: 'geo_sentinel', count: 2, interval: 2.5 },
          { enemyId: 'pyro_imp', count: 5, interval: 1.4 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 9,
        entries: [
          { enemyId: 'bomber', count: 4, interval: 1.5 },
          { enemyId: 'geo_sentinel', count: 2, interval: 2.4 },
          { enemyId: 'pyro_imp', count: 4, interval: 1.3 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 10,
        label: '最后一波 · 岩火联军突进',
        entries: [
          { enemyId: 'geo_sentinel', count: 3, interval: 2.2 },
          { enemyId: 'pyro_imp', count: 8, interval: 1.1 },
          { enemyId: 'bomber', count: 4, interval: 1.4 },
        ],
      },
    ],
    reward: { gold: 680, xp: 400, shards: 3 },
  },
  {
    id: '3-2',
    code: '3-2',
    chapter: 3,
    name: '潮汐暗渠',
    subtitle: '潮汐妖灵净化群疗 · 疾风斥候加速',
    theme: 'abyss',
    initialDp: 145,
    baseDurability: 10,
    parTimeSeconds: 150,
    tip: '潮汐妖灵会净化减速并群疗，疾风斥候会给同伴加速；影袭空降切后排最有效。',
    failureHint: '重复部署影袭与鸣弦打断水妖与风斥候的辅助链，寒霜符文可加速技能周转。',
    mainEnemies: ['hydro_siren', 'anemo_harpy', 'splitter', 'wraith', 'cryo_archer'],
    activeLanes: [0, 1, 2],
    tileFeatures: [
      { row: 1, col: 0, type: 'dp_crystal' },
      { row: 0, col: 2, type: 'cryo_glyph' },
      { row: 2, col: 2, type: 'cryo_glyph' },
      { row: 1, col: 5, type: 'rift_portal' },
      { row: 2, col: 4, type: 'hazard_mine' },
    ],
    waves: [
      {
        waveNumber: 1,
        prepDelay: 3,
        entries: [
          { enemyId: 'anemo_harpy', count: 4, interval: 1.6 },
          { enemyId: 'splitter', count: 3, interval: 2.0 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 9,
        entries: [
          { enemyId: 'hydro_siren', count: 2, interval: 2.4 },
          { enemyId: 'anemo_harpy', count: 4, interval: 1.5 },
          { enemyId: 'wraith', count: 2, interval: 2.2, lane: 1, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 9,
        entries: [
          { enemyId: 'hydro_siren', count: 2, interval: 2.4 },
          { enemyId: 'cryo_archer', count: 3, interval: 1.9 },
          { enemyId: 'anemo_harpy', count: 5, interval: 1.3 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 10,
        label: '最后一波 · 疾风暗门奇袭',
        entries: [
          { enemyId: 'hydro_siren', count: 3, interval: 2.1 },
          { enemyId: 'anemo_harpy', count: 6, interval: 1.2 },
          { enemyId: 'wraith', count: 3, interval: 1.8, lane: 1, spawnCol: 5 },
        ],
      },
    ],
    reward: { gold: 760, xp: 450, shards: 3, rareMaterials: 1 },
  },
  {
    id: '3-3',
    code: '3-3',
    chapter: 3,
    name: '疾风祭坛',
    subtitle: '星陨火雨降临 · 烬火骑士破阵',
    theme: 'abyss',
    initialDp: 150,
    baseDurability: 10,
    parTimeSeconds: 165,
    tip: '星陨火雨会定期轰击敌人并附着火元素，配合冰/水/雷干员疯狂触发连锁反应！',
    failureHint: '烬火骑士裂斩威胁邻近干员，尽量分散站位或用苍澜在涌泉处提供群疗。',
    mainEnemies: ['ember_knight', 'anemo_harpy', 'pyro_imp', 'geo_sentinel', 'wraith'],
    activeLanes: [0, 1, 2],
    tileFeatures: [
      { row: 1, col: 0, type: 'dp_crystal' },
      { row: 1, col: 2, type: 'heal_spring' },
      { row: 0, col: 3, type: 'electro_conduit' },
      { row: 2, col: 4, type: 'hazard_mine' },
      { row: 0, col: 5, type: 'hazard_mine' },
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
          { enemyId: 'anemo_harpy', count: 4, interval: 1.6 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 9,
        entries: [
          { enemyId: 'ember_knight', count: 1, interval: 2.5, lane: 1 },
          { enemyId: 'geo_sentinel', count: 2, interval: 2.5 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 10,
        entries: [
          { enemyId: 'wraith', count: 3, interval: 1.9 },
          { enemyId: 'hydro_siren', count: 2, interval: 2.4 },
          { enemyId: 'pyro_imp', count: 6, interval: 1.1 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 10,
        label: '最后一波 · 烬火双骑冲锋',
        entries: [
          { enemyId: 'ember_knight', count: 2, interval: 3.2 },
          { enemyId: 'anemo_harpy', count: 5, interval: 1.4 },
          { enemyId: 'geo_sentinel', count: 2, interval: 2.4 },
        ],
      },
    ],
    reward: { gold: 860, xp: 520, shards: 4, rareMaterials: 1 },
  },
  {
    id: '3-4',
    code: '3-4',
    chapter: 3,
    name: '熔岩双塔',
    subtitle: '全元素精英联军高强度试炼',
    theme: 'volcano',
    initialDp: 150,
    baseDurability: 10,
    parTimeSeconds: 185,
    tip: '四系精英轮番压境，余烬风暴与暗门夹击并行，合理使用全键盘技能（Q–P）轮转。',
    failureHint: '建议双路各置重装与奶妈，保留赤焰和鸣弦爆发应对烬火骑士与冰晶巨坦。',
    mainEnemies: ['ember_knight', 'glacier_colossus', 'storm_weaver', 'geo_sentinel', 'hydro_siren', 'anemo_harpy'],
    activeLanes: [0, 1, 2],
    tileFeatures: [
      { row: 1, col: 0, type: 'dp_crystal' },
      { row: 0, col: 2, type: 'electro_conduit' },
      { row: 2, col: 2, type: 'cryo_glyph' },
      { row: 1, col: 2, type: 'heal_spring' },
      { row: 0, col: 5, type: 'rift_portal' },
      { row: 2, col: 5, type: 'rift_portal' },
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
        prepDelay: 9,
        entries: [
          { enemyId: 'storm_weaver', count: 2, interval: 2.5 },
          { enemyId: 'hydro_siren', count: 2, interval: 2.4 },
          { enemyId: 'anemo_harpy', count: 4, interval: 1.4, lane: 0, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 10,
        entries: [
          { enemyId: 'ember_knight', count: 1, interval: 2.8, lane: 0 },
          { enemyId: 'glacier_colossus', count: 1, interval: 2.8, lane: 2 },
          { enemyId: 'wraith', count: 3, interval: 1.8, lane: 2, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 10,
        entries: [
          { enemyId: 'storm_weaver', count: 2, interval: 2.2 },
          { enemyId: 'geo_sentinel', count: 2, interval: 2.2 },
          { enemyId: 'bomber', count: 5, interval: 1.3 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 11,
        label: '最后一波 · 三系精英总攻',
        entries: [
          { enemyId: 'ember_knight', count: 2, interval: 3.2 },
          { enemyId: 'glacier_colossus', count: 1, interval: 3.0, lane: 1 },
          { enemyId: 'hydro_siren', count: 2, interval: 2.4 },
          { enemyId: 'anemo_harpy', count: 4, interval: 1.5, lane: 0, spawnCol: 5 },
        ],
      },
    ],
    reward: { gold: 980, xp: 600, shards: 4, rareMaterials: 2 },
  },
  {
    id: '3-5',
    code: '3-5',
    chapter: 3,
    name: '焚星主宰',
    subtitle: '第三章终局首领：星陨天罚与曜岩护盾',
    theme: 'abyss',
    initialDp: 150,
    baseDurability: 10,
    parTimeSeconds: 230,
    tip: '焚星主宰半血会触发全路星陨天罚并展开 3400 曜岩护盾，集中火力触发超载/融化破盾！',
    failureHint: '全路星陨会造成高额溅射，请务必多部署苍澜并善用潮汐涌泉与雷导枢纽反击。',
    mainEnemies: ['boss_starforge', 'ember_knight', 'geo_sentinel', 'hydro_siren', 'anemo_harpy', 'pyro_imp'],
    activeLanes: [0, 1, 2],
    tileFeatures: [
      { row: 1, col: 0, type: 'dp_crystal' },
      { row: 0, col: 2, type: 'electro_conduit' },
      { row: 1, col: 2, type: 'heal_spring' },
      { row: 2, col: 2, type: 'cryo_glyph' },
      { row: 1, col: 4, type: 'pyro_vent' },
      { row: 0, col: 5, type: 'rift_portal' },
      { row: 2, col: 5, type: 'hazard_mine' },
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
          { enemyId: 'anemo_harpy', count: 4, interval: 1.5 },
        ],
      },
      {
        waveNumber: 2,
        prepDelay: 9,
        entries: [
          { enemyId: 'geo_sentinel', count: 2, interval: 2.3 },
          { enemyId: 'hydro_siren', count: 2, interval: 2.3 },
          { enemyId: 'wraith', count: 2, interval: 1.9, lane: 0, spawnCol: 5 },
        ],
      },
      {
        waveNumber: 3,
        prepDelay: 10,
        entries: [
          { enemyId: 'ember_knight', count: 1, interval: 2.6, lane: 1 },
          { enemyId: 'storm_weaver', count: 2, interval: 2.4 },
          { enemyId: 'pyro_imp', count: 5, interval: 1.2 },
        ],
      },
      {
        waveNumber: 4,
        prepDelay: 10,
        entries: [
          { enemyId: 'glacier_colossus', count: 1, interval: 2.5, lane: 0 },
          { enemyId: 'anemo_harpy', count: 5, interval: 1.4 },
          { enemyId: 'bomber', count: 4, interval: 1.5 },
        ],
      },
      {
        waveNumber: 5,
        prepDelay: 12,
        isBossWave: true,
        label: '终局首领 · 焚星主宰降临',
        entries: [
          { enemyId: 'boss_starforge', count: 1, interval: 2.0, lane: 1 },
          { enemyId: 'hydro_siren', count: 1, interval: 3.5, lane: 0 },
          { enemyId: 'geo_sentinel', count: 2, interval: 3.0 },
          { enemyId: 'pyro_imp', count: 4, interval: 1.9, lane: 0, spawnCol: 5 },
        ],
      },
    ],
    reward: { gold: 1300, xp: 800, shards: 6, rareMaterials: 3 },
  },
];

export const ALL_CAMPAIGN_STAGES: StageDef[] = [
  ...CHAPTER_1_STAGES,
  ...CHAPTER_2_STAGES,
  ...CHAPTER_3_STAGES,
];

/** Compute scaled operator stats for a given level (doc: +7% HP/ATK, +5% DEF/RES per level) */
export function getScaledOperatorStats(def: OperatorDef, level: number) {
  const lv = Math.max(1, Math.min(10, level));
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
  return {
    gold: 80 + (currentLevel - 1) * 75,
    xp: 40 + (currentLevel - 1) * 35,
  };
}

/** Tiles covered by an operator placed at (row, col) */
export function getOperatorRangeTiles(def: OperatorDef, row: number, col: number): Array<{ row: number; col: number }> {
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
  } else if (def.rangeType === 'around1') {
    for (let r = Math.max(0, row - 1); r <= Math.min(GRID_ROWS - 1, row + 1); r++) {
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
  boss_starforge: 4200,
};

export const ENDLESS_STAGE: StageDef = {
  id: 'endless',
  code: '∞',
  name: '边境无尽裂隙',
  subtitle: '波次无限递增 · 临时战场强化 · 三首领轮换',
  theme: 'rift',
  isEndless: true,
  initialDp: 145,
  baseDurability: 10,
  parTimeSeconds: 9999,
  tip: '无尽模式：每波三选一临时强化 · 干员可重复部署 · 每 5 波轮换熔核巨像、雷暴主宰与焚星主宰！',
  failureHint: '无尽裂隙包含全部 22 种元素怪兽与三大首领，善用元素地块与全键盘技能释放（Q–P）稳住防线。',
  mainEnemies: [
    'pyro_imp',
    'hydro_siren',
    'anemo_harpy',
    'geo_sentinel',
    'ember_knight',
    'storm_weaver',
    'glacier_colossus',
    'wraith',
    'boss_molten',
    'boss_tempest',
    'boss_starforge',
  ],
  activeLanes: [0, 1, 2],
  tileFeatures: [
    { row: 1, col: 0, type: 'dp_crystal' },
    { row: 0, col: 2, type: 'electro_conduit' },
    { row: 2, col: 2, type: 'cryo_glyph' },
    { row: 1, col: 3, type: 'heal_spring' },
    { row: 0, col: 5, type: 'pyro_vent' },
    { row: 2, col: 5, type: 'hazard_mine' },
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
  const baseInterval = Math.max(0.75, 1.85 - waveNumber * 0.075);
  const entries: WaveDef['entries'] = [];

  if (waveNumber === 1) {
    entries.push({ enemyId: 'grunt', count: 5, interval: 1.8 });
  } else if (waveNumber === 2) {
    entries.push({ enemyId: 'grunt', count: 5, interval: 1.6 });
    entries.push({ enemyId: 'runner', count: 3, interval: 1.5 });
  } else {
    const gruntCount = 4 + Math.min(10, Math.floor(waveNumber * 0.75));
    entries.push({ enemyId: 'grunt', count: gruntCount, interval: baseInterval });

    const runnerCount = 2 + Math.min(8, Math.floor(waveNumber * 0.55));
    entries.push({ enemyId: 'runner', count: runnerCount, interval: Math.max(0.72, baseInterval * 0.92) });

    if (waveNumber >= 3) {
      entries.push({
        enemyId: 'shielder',
        count: 1 + Math.min(5, Math.floor((waveNumber - 1) / 2)),
        interval: Math.max(1.15, baseInterval * 1.15),
      });
    }
    if (waveNumber >= 3) {
      entries.push({
        enemyId: 'heavy',
        count: 1 + Math.min(5, Math.floor((waveNumber - 1) / 2)),
        interval: Math.max(1.25, baseInterval * 1.2),
      });
    }
    if (waveNumber >= 4) {
      entries.push({
        enemyId: 'caster',
        count: 1 + Math.min(4, Math.floor((waveNumber - 2) / 2)),
        interval: Math.max(1.3, baseInterval * 1.25),
      });
      entries.push({
        enemyId: 'splitter',
        count: 1 + Math.min(4, Math.floor((waveNumber - 3) / 2)),
        interval: Math.max(1.4, baseInterval * 1.3),
      });
      entries.push({
        enemyId: 'pyro_imp',
        count: 2 + Math.min(6, Math.floor((waveNumber - 3) / 2)),
        interval: Math.max(1.1, baseInterval * 1.05),
      });
    }
    if (waveNumber >= 5) {
      entries.push({
        enemyId: 'healer',
        count: Math.min(3, 1 + Math.floor((waveNumber - 5) / 4)),
        interval: 2.0,
        lane: 1,
      });
      entries.push({
        enemyId: 'bomber',
        count: 2 + Math.min(5, Math.floor((waveNumber - 4) / 2)),
        interval: Math.max(1.15, baseInterval * 1.1),
      });
      entries.push({
        enemyId: 'anemo_harpy',
        count: 1 + Math.min(4, Math.floor((waveNumber - 4) / 3)),
        interval: 1.65,
      });
    }
    if (waveNumber >= 6) {
      entries.push({
        enemyId: 'breaker',
        count: Math.min(4, 1 + Math.floor((waveNumber - 6) / 3)),
        interval: 2.2,
      });
      entries.push({
        enemyId: 'cryo_archer',
        count: 1 + Math.min(4, Math.floor((waveNumber - 5) / 3)),
        interval: 1.9,
      });
      entries.push({
        enemyId: 'geo_sentinel',
        count: 1 + Math.min(4, Math.floor((waveNumber - 5) / 3)),
        interval: 2.3,
      });
    }
    if (waveNumber >= 7) {
      entries.push({
        enemyId: 'wraith',
        count: 1 + Math.min(4, Math.floor((waveNumber - 6) / 3)),
        interval: 2.0,
      });
      entries.push({
        enemyId: 'hydro_siren',
        count: 1 + Math.min(3, Math.floor((waveNumber - 6) / 4)),
        interval: 2.4,
      });
    }
    if (waveNumber >= 8) {
      entries.push({
        enemyId: 'storm_weaver',
        count: 1 + Math.min(3, Math.floor((waveNumber - 7) / 4)),
        interval: 2.5,
      });
    }
    if (waveNumber >= 9) {
      entries.push({
        enemyId: 'glacier_colossus',
        count: 1 + Math.min(3, Math.floor((waveNumber - 9) / 5)),
        interval: 3.0,
      });
    }
    if (waveNumber >= 11) {
      entries.push({
        enemyId: 'ember_knight',
        count: 1 + Math.min(3, Math.floor((waveNumber - 11) / 5)),
        interval: 3.1,
      });
    }
    if (isBossWave) {
      const bossCycle = (waveNumber / 5 - 1) % 3;
      const bossId: EnemyArchetype =
        bossCycle === 0 ? 'boss_molten' : bossCycle === 1 ? 'boss_tempest' : 'boss_starforge';
      const bossCount = waveNumber >= 20 ? 2 : 1;
      entries.unshift({
        enemyId: bossId,
        count: bossCount,
        interval: 4.5,
        lane: 1,
      });
    }
  }

  const bossCycle = Math.max(0, Math.floor(waveNumber / 5 - 1) % 3);
  const bossLabel =
    bossCycle === 0 ? '熔核巨像' : bossCycle === 1 ? '雷暴主宰' : '焚星主宰';

  return {
    waveNumber,
    prepDelay: waveNumber === 1 ? 3 : 6,
    isBossWave,
    label: isBossWave
      ? `第 ${waveNumber} 波 · 首领${bossLabel}来袭`
      : `无尽第 ${waveNumber} 波`,
    entries,
  };
}

export const ENDLESS_MILESTONES: MilestoneBadgeDef[] = [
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
    desc: '无尽模式累计触发 100 次元素反应。',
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
    desc: '无尽模式累计触发 500 次元素反应。',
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
    desc: '无尽模式累计击破 50 面敌方护盾。',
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

export function getMilestoneProgress(badge: MilestoneBadgeDef, stats: EndlessCareerStats): number {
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
  }
}

export function evaluateNewMilestones(
  stats: EndlessCareerStats,
  alreadyUnlocked: string[]
): MilestoneBadgeDef[] {
  const unlockedSet = new Set(alreadyUnlocked);
  return ENDLESS_MILESTONES.filter(
    (b) => !unlockedSet.has(b.id) && getMilestoneProgress(b, stats) >= b.target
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



