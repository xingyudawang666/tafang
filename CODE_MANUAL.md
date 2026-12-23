# 《元素防线 Element Frontline》代码说明书

> 适用版本：当前工程源码结构  
> 定位：面向开发者的架构说明、核心算法解析、渲染与存档管线及二次开发指南

---

## 1. 技术栈与构建脚本

### 核心依赖（`package.json`）
- **UI 框架**：React `^19.0.1` + React DOM `^19.0.1`
- **语言**：TypeScript `^7.0.2`
- **构建工具**：Vite `^8.3.0` + `@vitejs/plugin-react`
- **样式**：Tailwind CSS `^4.3.3`（`@tailwindcss/vite`）
- **图标**：`lucide-react` `^0.546.0`
- **游戏画面**：原生 HTML5 Canvas 2D（离屏缓存 + 像素精灵渲染）
- **音频**：原生 Web Audio API 程序化合成（`SoundEngine`）
- **持久化**：Web Worker + IndexedDB 异步双缓冲 + `localStorage` 退出兜底
- **桌面端打包**：Electron + `electron-builder`（免安装单文件便携版 `.exe`）
- **持续集成与托管**：GitHub Actions（自动部署 GitHub Pages 网站 + 云端构建 Windows `.exe`）

### 常用命令
```bash
npm run dev          # 启动 Vite 开发服务器（端口 3000，host 0.0.0.0）
npm run build        # 构建生产包（vite build）
npm run build:web    # 同 build，用于网页部署 / GitHub Pages
npm run build:exe    # 构建 dist/ 并使用 electron-builder 打包 Windows 便携版 .exe（需先安装 electron 与 electron-builder）
npm run dev:desktop  # 本地以 Electron 桌面窗口运行 dist/
npm run preview      # 预览构建产物
npm run clean        # 清理 dist/、release/ 与临时文件
npm run lint         # TypeScript 类型检查（tsc --noEmit）
```

---

## 2. 目录结构与模块职责

```text
/
├── index.html                    # HTML 入口与 meta 信息
├── metadata.json                 # 应用名称与能力配置
├── package.json                  # 依赖、Electron 入口与脚本
├── vite.config.ts                # Vite 构建配置（已设置 base: './' 适配子路径与 file://）
├── electron-builder.json         # Windows 便携版 EXE 打包配置（输出至 release/）
├── electron/
│   └── main.cjs                  # Electron 主进程（1280×760 窗口、F11 全屏、安全隔离配置）
├── .github/workflows/
│   ├── deploy-pages.yml          # GitHub Actions 自动构建并部署至 GitHub Pages
│   └── build-windows-exe.yml     # GitHub Actions（windows-latest）自动打包便携版 .exe 并支持 Release
├── public/
│   └── .nojekyll                 # 禁用 GitHub Pages Jekyll 过滤
├── GAME_MANUAL.md                # 玩法说明书（玩家向）
├── CODE_MANUAL.md                # 代码说明书（开发向）
└── src/
    ├── main.tsx                  # React 挂载入口
    ├── index.css                 # Tailwind CSS 入口
    ├── App.tsx                   # 根组件：页面状态机、全局存档防抖、标题背景动效、悬赏/成就调度
    ├── game/                     # 游戏核心逻辑与基础设施（8 个模块）
    │   ├── types.ts              # 全部 TypeScript 数据结构、枚举与序列化快照接口
    │   ├── data.ts               # 常量、8 干员、25 敌人、15 关+无尽、8 反应、共鸣/羁绊、词缀、悬赏、自适应行数检测
    │   ├── engine.ts             # GameEngine 战斗仿真核心（固定步长更新、空间网格、对象池、反应管线、分帧序列化）
    │   ├── renderer.ts           # Canvas 2D 渲染器（动态棋盘布局、离屏静态棋盘/光晕/文字缓存、特效绘制）
    │   ├── pixelSprites.ts       # 干员与敌人的像素矩阵定义与离屏 Canvas/DataURL 缓存
    │   ├── sound.ts              # SoundEngine（Web Audio API 音效与场景 BGM 合成）
    │   ├── storage.ts            # localStorage 同步读写、默认存档结构、无尽排行插入、关卡解锁判断
    │   └── asyncStorage.ts       # Web Worker + IndexedDB 异步存储管线（Transferable ArrayBuffer + 单槽最新覆盖）
    └── components/               # React 视图与通用组件（11 个组件）
        ├── BattleView.tsx        # 战斗主视图：rAF 固定步长循环、指针拖拽、全键盘快捷键、HUD 节流刷新、分帧自动存档
        ├── StageSelectView.tsx   # 章节选关与无尽入口视图
        ├── DailyBountyPanel.tsx  # 每日战术悬赏面板
        ├── EncyclopediaModal.tsx # 图鉴/档案弹窗（干员、羁绊、反应、敌人、个人档案）
        ├── EndlessLeaderboardModal.tsx # 无尽排行榜弹窗
        ├── AudioSettingsModal.tsx# 音量与静音设置弹窗
        ├── AchievementToast.tsx  # 里程碑成就弹出提示
        ├── BadgeEmblem.tsx       # 徽章矢量渲染组件
        ├── OperatorIcon.tsx      # 干员图标与元素徽记组件
        ├── PixelSprite.tsx       # 像素精灵 React 展示封装
        └── ErrorBoundary.tsx     # 全局错误边界
```

---

## 3. 核心架构与数据流

```text
App.tsx (全局进度 SaveProgress、选关/标题/战斗切换、4000ms 空闲防抖存档)
   │
   ├─► StageSelectView / DailyBountyPanel / EncyclopediaModal / EndlessLeaderboardModal
   │
   └─► BattleView.tsx (持有 Canvas ref、GameEngine ref、rAF 驱动)
          ├── 输入层：pointer 拖拽/点击、window keydown 快捷键
          ├── 仿真层：GameEngine.update(FIXED_STEP)  ──► SoundEngine (音效触发)
          ├── 渲染层：renderBattlefield(ctx, engine, layout, hover) ──► pixelSprites 缓存
          ├── HUD 层：节流同步 HudSnapshot 到 React 状态（避免每帧 React re-render）
          └── 存档层：engine.createBufferedSnapshotStep(14) 分帧序列化
                        ──► asyncStorage (Transferable Buffer → Worker → IndexedDB)
                        ──► pagehide / beforeunload / visibilitychange:hidden 时 localStorage 兜底
```

关键解耦原则：
1. **仿真与 React 解耦**：战斗内所有实体状态均存放在 `GameEngine` 实例内部，React 仅接收低频快照用于 HUD 显示。
2. **数据与逻辑分离**：静态配置全部集中在 `src/game/data.ts`，`engine.ts` 只负责运行时状态推进与数值计算。

---

## 4. 主循环与固定时间步长（`src/components/BattleView.tsx`）

采用经典“**固定物理步长累加器 + 帧间 dt 钳位 + 单帧最大追赶步数**”防止切后台回跳卡顿和低帧率穿模：

```ts
const FIXED_STEP = 1 / 60;         // 仿真逻辑固定 60Hz
const MAX_FRAME_DT = 0.2;          // 单帧 dt 上限 200ms，防后台恢复雪崩
const MAX_STEPS_PER_FRAME = 4;     // 单帧最多补算 4 次，防螺旋死亡（spiral of death）
```

运行流程：
1. `frameDt = Math.min(MAX_FRAME_DT, Math.max(0, rawDt))`
2. 乘以当前倍速（`1×` / `2×`）累加到 `accumulator`。
3. `while (accumulator >= FIXED_STEP && steps < MAX_STEPS_PER_FRAME)` 调用 `engine.update(FIXED_STEP)` 并递增 `steps`。
4. 若达到 `MAX_STEPS_PER_FRAME` 后仍剩余超过 `FIXED_STEP`，丢弃多余累计时间以保住画面响应性。
5. 每帧执行一次 `renderBattlefield(...)`，并通过独立节流计时器刷新 React HUD。

---

## 5. `GameEngine` 关键算法与数据结构（`src/game/engine.ts`）

### 5.1 空间网格分区（`6×8` / 动态行 `gridRows × 8`）
避免 AOE、投射物、地块和元素反应每帧全量扫描 `O(N²)` 敌人列表：
- **`gridBuckets`**：按 `r * GRID_COLS + c` 映射的二维桶数组。
- **`rowBuckets`**：按行组织的快速索引，用于整行射程（如赤焰、霜语、鸣弦）查询。
- **`rebuildSpatialGrid()`**：每 tick 清空桶长度（`length = 0`，复用数组零分配）并按 `e.row` 与 `Math.floor(e.x)` 重新分桶。
- **`forEachEnemyInBox(minRow, maxRow, minX, maxX, fn)`**：只遍历包围盒命中的网格桶，再做 `e.x` 精确边界判断后回调。

### 5.2 对象池与零/低 GC 设计
预先在 `prewarmPools()` 中分配并复用高频实体对象，配合 swap-and-pop 回收与上限保护，消除高频战斗中的垃圾回收卡顿：

| 实体类型 | 预热基准 | 池上限（`POOL_CAP_*`） |
| --- | ---: | ---: |
| 敌人 (`enemies`) | `32` | `96` |
| 粒子 (`particles`) | `MAX_PARTICLES = 64` | `96` |
| 投射物 (`projectiles`) | `MAX_PROJECTILES = 48` | `72` |
| 冲击环 (`rings`) | `MAX_RINGS = 10` | `20` |
| 反应闪光 (`flashes`) | `MAX_FLASHES = 8` | `16` |
| 电弧 (`arcs`) | `MAX_ARCS = 10` | `20` |
| 飘字 (`texts`) | `MAX_TEXTS = 18` | `32` |

配套索引优化：
- `enemyByUid` / `opByUid`：`O(1)` 哈希查找。
- `spawnQueueHead`：出怪队列游标，避免每次出怪调用 `Array.shift()` 导致 `O(N)` 搬移。

### 5.3 无尽复利缩放与词缀系统
- **`getEndlessScaling()`**（`src/game/engine.ts`）：按 `w = endlessWaveIndex`、`n = w - 1`、`tier = Math.floor(n / 5)` 返回 `hpMult`、`atkMult`、`shieldMult`、`defAdd`、`resAdd`、`speedMult`、`atkIntervalMult`、`tier`。
- **`generateEndlessWave(waveNumber)`**（`src/game/data.ts`）：生成动态波次配置，随波次裁剪低阶炮灰、提升精英与首领密度（每 5 波轮换首领）。
- **`rollEliteAffixes(out, ...)`**（`src/game/data.ts`）：原地写入 `out` 数组（保持池化友好、零临时分配），最多赋予 `3` 个随机精英词缀。

---

## 6. 自适应布局与 Canvas 2D 渲染优化（`src/game/renderer.ts`）

### 6.1 自适应 6 路 / 5 路
- **`detectPreferredGridRows(viewportW?, viewportH?)`**（`src/game/data.ts`）：当 `w < 920 || h <= 520` 返回 `5`，否则返回 `GRID_ROWS (6)`。
- **`computeBoardLayout(width, height, rows)`**：根据当前视口宽高与 `rows` 计算居中的 `BoardLayout`（`gridX`, `gridY`, `tileW`, `tileH`, `gridW`, `gridH`, `rows`）。
- **`pointToCell(...)`**：将指针 CSS 像素坐标反算到网格 `(row, col)`。
- **跨端存档行号迁移**：`GameEngine.restoreSnapshot()` 会在恢复时把干员钳制到当前 `gridRows` 范围，若发生格位冲突则自动搜寻最近可用格。

### 6.2 渲染性能优化清单
- **静态棋盘离屏缓存 (`getStaticBoardCanvas`)**：仅在视口尺寸、关卡主题或行数变化时重绘背景、网格线、基地/裂隙底图与地块静态底色；每帧只需一次 `drawImage` 合成。
- **像素精灵缓存 (`getPixelSpriteCanvas`)**：在 `src/game/pixelSprites.ts` 中把干员/敌人像素矩阵预先栅格化至离屏 Canvas。
- **动态数字绕过文字缓存 (`isDynamicNumericText`)**：伤害数字等高频变化文本直绘，避免不断撑爆静态文字纹理缓存；固定提示/标签走缓存。
- **禁用高开销状态**：热路径避免 `shadowBlur` 与频繁 `setLineDash`，`<canvas>` 启用 `transform-gpu` 加速合成。

---

## 7. 分帧双缓冲异步存档体系

为彻底消除战斗中途自动存档导致的黑屏与主线程阻塞，工程实现了三层缓冲管线：

1. **分帧切片序列化（`engine.createBufferedSnapshotStep(chunkSize = 14)`）**
   - 将快照分为 `header`、`spawnQueue`、`operators`、`enemies` 几个阶段，每次 rAF 仅序列化 `14` 条元素（单次耗时 `< 0.25ms`），直到返回完整 JSON 字符串。
2. **零拷贝 Worker + IndexedDB（`src/game/asyncStorage.ts`）**
   - 使用内联 Blob Worker 执行 JSON 解码与 IndexedDB 读写（DB Key：`save_progress_v1`、`active_battle_v1`）。
   - 字符串经 `TextEncoder` 编码为 `ArrayBuffer` 后通过 **Transferable** 零拷贝移交 Worker；同一 key 的连续写入采用最新覆盖策略，避免队列堆积。
   - 若环境限制 Blob Worker（如 CSP），自动降级为主线程异步 IndexedDB。
3. **全局防抖与退出兜底（`src/App.tsx` / `src/components/BattleView.tsx` / `src/game/storage.ts`）**
   - `App.tsx` 对全局进度落盘使用 **`4000ms` 防抖**，并优先调度在 `requestIdleCallback` 中执行。
   - 在 `pagehide`、`beforeunload`、`visibilitychange (hidden)` 事件下同步写入 `localStorage`（Key：`element_frontline_save_v1`、`element_frontline_active_battle_v1`）兜底，保证不丢档。

---

## 8. 音频与像素精灵

- **`src/game/sound.ts`（`SoundEngine`）**：完全基于 Web Audio API 实时合成音效与场景 BGM（无外部大音频文件依赖），提供 `unlock()`、`setMuted()`、`setBgmScene()`、`playDeploy()`、`playRetreat()`、`playHit(element)`、`playReaction(id)`、`playShieldBreak()`、`playSkill()`、`playHeal()`、`playLeak()`、`playBossWarn()`、`playVictory()`、`playDefeat()`、`playAchievement(tier)`、`playSelect()` 等接口。
- **`src/game/pixelSprites.ts`**：通过字符矩阵定义 `OPERATOR_SPRITES` 与 `ENEMY_SPRITES`，提供 `getPixelSpriteCanvas()`（Canvas 2D 绘制用）和 `getPixelSpriteDataUrl()`（React UI 卡片展示用）。

---

## 9. 二次开发扩展指南

### 新增一名干员
1. 在 `src/game/data.ts` 的 `OPERATORS` 数组中添加 `OperatorDef`（配置 `id`, `name`, `codename`, `role`, `element`, 基础属性、`rangeType`, 技能参数）。
2. 在 `src/game/pixelSprites.ts` 的 `OPERATOR_SPRITES` 中补充对应像素矩阵。
3. 如需专属技能机制，在 `src/game/engine.ts` 的技能触发分支中添加对应 `id` 处理。
4. 如需纳入新羁绊，在 `src/game/data.ts` 的 `TACTICAL_BONDS` 中追加定义。

### 新增关卡
1. 在 `src/game/data.ts` 的 `CHAPTER_1_STAGES` / `CHAPTER_2_STAGES` / `CHAPTER_3_STAGES` 中新增 `StageDef`（包含 `activeLanes`、`tileFeatures`、`hazard`、`waves`、`reward`）。
2. 无需改动 `StageSelectView` 选关逻辑，`ALL_CAMPAIGN_STAGES` 会自动汇总。

### 新增元素反应
1. 在 `src/game/types.ts` 的 `ReactionId` 中新增枚举值。
2. 在 `src/game/data.ts` 的 `REACTION_LIST` 中添加展示元数据。
3. 在 `src/game/engine.ts` 的元素反应结算与粒子爆炸分支中补充效果、伤害与特效配色。
4. 在 `src/game/sound.ts` 的 `playReaction()` 中补充专属合成音效（可选）。

### 新增无尽精英词缀或临时掉落增益
1. 在 `src/game/types.ts` 扩展 `EliteAffixId` 或 `TempDropBuffId`。
2. 在 `src/game/data.ts` 的 `ELITE_AFFIXES` 或 `TEMP_DROP_BUFFS` 中追加定义。
3. 在 `src/game/engine.ts` 的 `spawnEnemy()`、敌人更新循环或增益触发方法中接入对应数值与视觉标记。

### 提交前检查
每次修改代码后建议执行：
```bash
npm run lint && npm run build
```
确保 TypeScript 类型检查（`tsc --noEmit`）与 Vite 生产打包均零错误通过。

---

## 10. 桌面端 `.exe` 打包与 GitHub Pages 托管

### 10.1 静态资源相对路径策略
为同时兼容 **GitHub Pages 子路径**（`https://<user>.github.io/<repo>/`）和 **Electron `file://` 本地协议**：
- `vite.config.ts` 已开启 `base: './'`。
- `src/game/renderer.ts`、`src/components/StageSelectView.tsx`、`src/App.tsx` 中的 6 张背景/横幅图已全部改为 ES Module `import`，由 Vite 自动打包为相对路径资源，杜绝 404。

### 10.2 Electron 桌面包装（`electron/main.cjs` & `electron-builder.json`）
- `electron/main.cjs` 使用 `.cjs` 后缀以兼容根目录 `"type": "module"`。
- 安全配置：`contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`，拦截非本地导航并通过 `shell.openExternal` 安全打开外部 http/https 链接。
- 窗口体验：默认 `1280×760`（最小 `800×500`）、底色 `#0e141c` 防白屏闪烁、隐藏菜单栏、支持 `F11` 全屏切换与 `Esc` 退出全屏。
- 打包目标：`portable`（`x64`），输出免安装单文件 `release/ElementFrontline-${version}-portable.exe`。

### 10.3 GitHub Actions 自动化流程
1. **GitHub Pages 托管**（`.github/workflows/deploy-pages.yml`）
   - 推送至 `main` / `master` 或手动触发时，自动执行 `npm install --legacy-peer-deps` → `npm run build:web` → `actions/upload-pages-artifact` → `actions/deploy-pages`。
   - 首次开启需在 GitHub 仓库 **Settings → Pages → Source** 选择 **GitHub Actions**。
2. **Windows 便携版 `.exe` 云端构建**（`.github/workflows/build-windows-exe.yml`）
   - 在 `windows-latest` runner 上执行网页构建，临时安装 `electron` 与 `electron-builder`（`--no-save`，不污染主工程依赖），打包输出 `release/*.exe`。
   - 产物自动上传为 Actions Artifact（`ElementFrontline-Windows-Portable-EXE`）；推送 `v*` 标签时会自动创建/附带到 GitHub Releases。
3. **本地手动打包 `.exe`（Windows 环境）**
   ```bash
   npm install --legacy-peer-deps
   npm install --no-save --legacy-peer-deps electron electron-builder
   npm run build:exe
   ```
   完成后可在 `release/` 目录取得 `ElementFrontline-1.0.0-portable.exe`。

