import {
  ELEMENT_META,
  ELITE_AFFIX_BY_ID,
  ENEMIES,
  GRID_COLS,
  GRID_ROWS,
  OPERATOR_BY_ID,
  SKILL_HOTKEYS,
  TILE_FEATURE_META,
  getOperatorRangeTiles,
} from './data';
import { GameEngine } from './engine';
import { getPixelSpriteCanvas } from './pixelSprites';
import { ActiveEnemy, ActiveOperator, AuraElement, StageDef, TileFeatureDef } from './types';
import battleArenaBgUrl from '../assets/images/battle_arena_bg_1797853464176.jpg';

export interface BoardLayout {
  width: number;
  height: number;
  gridX: number;
  gridY: number;
  tileW: number;
  tileH: number;
  gridW: number;
  gridH: number;
  rows: number;
}

export interface HoverState {
  row: number;
  col: number;
  deployingDefId: string | null;
}

const THEME_PALETTES: Record<
  StageDef['theme'],
  {
    bgTop: string;
    bgBottom: string;
    laneA: string;
    laneB: string;
    tileEdge: string;
    frame: string;
    accent: string;
    riftColor: string;
    baseColor: string;
    decoColor: string;
  }
> = {
  outpost: {
    bgTop: '#16202c',
    bgBottom: '#101822',
    laneA: '#283444',
    laneB: '#2d3b4d',
    tileEdge: 'rgba(148,163,184,0.22)',
    frame: '#1d2735',
    accent: '#F59E0B',
    riftColor: '#A855F7',
    baseColor: '#38BDF8',
    decoColor: 'rgba(203,213,225,0.06)',
  },
  forest: {
    bgTop: '#142220',
    bgBottom: '#0f1a18',
    laneA: '#263631',
    laneB: '#2c3d37',
    tileEdge: 'rgba(110,231,183,0.18)',
    frame: '#1b2925',
    accent: '#34D399',
    riftColor: '#A855F7',
    baseColor: '#38BDF8',
    decoColor: 'rgba(52,211,153,0.07)',
  },
  rift: {
    bgTop: '#1a1829',
    bgBottom: '#11101d',
    laneA: '#2c2940',
    laneB: '#322f49',
    tileEdge: 'rgba(192,132,252,0.2)',
    frame: '#1e1b2f',
    accent: '#C084FC',
    riftColor: '#C084FC',
    baseColor: '#38BDF8',
    decoColor: 'rgba(192,132,252,0.07)',
  },
  bridge: {
    bgTop: '#131d2b',
    bgBottom: '#0c131e',
    laneA: '#2b3646',
    laneB: '#334052',
    tileEdge: 'rgba(125,211,252,0.2)',
    frame: '#1b2534',
    accent: '#38BDF8',
    riftColor: '#F43F5E',
    baseColor: '#38BDF8',
    decoColor: 'rgba(56,189,248,0.06)',
  },
  volcano: {
    bgTop: '#231618',
    bgBottom: '#160d0f',
    laneA: '#362728',
    laneB: '#3e2d2d',
    tileEdge: 'rgba(249,115,22,0.24)',
    frame: '#261a1b',
    accent: '#F97316',
    riftColor: '#EF4444',
    baseColor: '#38BDF8',
    decoColor: 'rgba(249,115,22,0.09)',
  },
  glacier: {
    bgTop: '#12212e',
    bgBottom: '#0c1620',
    laneA: '#223546',
    laneB: '#283e52',
    tileEdge: 'rgba(103,232,249,0.24)',
    frame: '#182836',
    accent: '#67E8F9',
    riftColor: '#38BDF8',
    baseColor: '#7DD3FC',
    decoColor: 'rgba(103,232,249,0.08)',
  },
  storm: {
    bgTop: '#1b1730',
    bgBottom: '#100e1f',
    laneA: '#2b2644',
    laneB: '#332d50',
    tileEdge: 'rgba(192,132,252,0.26)',
    frame: '#1e1933',
    accent: '#C084FC',
    riftColor: '#E879F9',
    baseColor: '#38BDF8',
    decoColor: 'rgba(168,85,247,0.09)',
  },
  citadel: {
    bgTop: '#181828',
    bgBottom: '#0d0e1a',
    laneA: '#292c40',
    laneB: '#30344b',
    tileEdge: 'rgba(129,140,248,0.26)',
    frame: '#1c1e2e',
    accent: '#818CF8',
    riftColor: '#A855F7',
    baseColor: '#38BDF8',
    decoColor: 'rgba(129,140,248,0.09)',
  },
  abyss: {
    bgTop: '#1f1116',
    bgBottom: '#10080b',
    laneA: '#332026',
    laneB: '#3c262c',
    tileEdge: 'rgba(251,191,36,0.28)',
    frame: '#241418',
    accent: '#FBBF24',
    riftColor: '#F97316',
    baseColor: '#38BDF8',
    decoColor: 'rgba(249,115,22,0.1)',
  },
};

export function computeBoardLayout(width: number, height: number, rows = GRID_ROWS): BoardLayout {
  const isCompact = width < 760 || height <= 500;
  // Reserve comfortable space for Base Fortress (left) and Rift Spawn Gate (right)
  const sideMargin = isCompact
    ? Math.max(46, Math.min(74, width * 0.082))
    : Math.max(66, Math.min(118, width * 0.088));
  const topPad = isCompact
    ? Math.max(10, Math.min(22, height * 0.038))
    : Math.max(18, Math.min(40, height * 0.07));
  const bottomPad = isCompact
    ? Math.max(8, Math.min(18, height * 0.032))
    : Math.max(16, Math.min(34, height * 0.06));
  const availW = Math.max(260, width - sideMargin * 2);
  const availH = Math.max(150, height - topPad - bottomPad);

  const idealAspect = isCompact ? 1.16 : 1.12; // slightly wider tiles fit phone landscape comfortably
  let tileH = availH / rows;
  let tileW = tileH * idealAspect;
  if (tileW * GRID_COLS > availW) {
    tileW = availW / GRID_COLS;
    tileH = tileW / idealAspect;
  }

  const gridW = tileW * GRID_COLS;
  const gridH = tileH * rows;
  const gridX = (width - gridW) / 2;
  const gridY = topPad + (availH - gridH) / 2;

  return { width, height, gridX, gridY, tileW, tileH, gridW, gridH, rows };
}

// Cached 48x48 offscreen radial glow canvases to eliminate per-frame createRadialGradient lag
const glowCanvasCache = new Map<string, HTMLCanvasElement>();
function getGlowCanvas(color: string, coreColor?: string): HTMLCanvasElement | null {
  const key = coreColor ? `${color}|${coreColor}` : color;
  const cached = glowCanvasCache.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;
  if (glowCanvasCache.size > 96) {
    let drop = 16;
    for (const k of glowCanvasCache.keys()) {
      glowCanvasCache.delete(k);
      if (--drop <= 0) break;
    }
  }
  const sz = 48;
  const half = sz / 2;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const gctx = c.getContext('2d');
  if (!gctx) return null;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  if (coreColor) {
    grad.addColorStop(0, hexWithAlpha(coreColor, 0.95));
    grad.addColorStop(0.28, hexWithAlpha(color, 0.72));
    grad.addColorStop(0.68, hexWithAlpha(color, 0.2));
    grad.addColorStop(1, hexWithAlpha(color, 0));
  } else {
    grad.addColorStop(0, hexWithAlpha(color, 0.68));
    grad.addColorStop(0.52, hexWithAlpha(color, 0.28));
    grad.addColorStop(1, hexWithAlpha(color, 0));
  }
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, sz, sz);
  glowCanvasCache.set(key, c);
  return c;
}

// Cached offscreen text sprites to eliminate per-frame CJK strokeText/font rasterization stalls
interface TextSpriteEntry {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  pad: number;
}
const textSpriteCache = new Map<string, TextSpriteEntry>();
const TEXT_SPRITE_SCALE = 2;
let sharedMeasureCtx: CanvasRenderingContext2D | null = null;
function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (sharedMeasureCtx) return sharedMeasureCtx;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  sharedMeasureCtx = c.getContext('2d');
  return sharedMeasureCtx;
}

function isDynamicNumericText(text: string): boolean {
  const len = text.length;
  if (len === 0 || len > 8) return false;
  const c0 = text.charCodeAt(0);
  // Starts with digit (48-57), '+' (43), or '-' (45)
  if ((c0 >= 48 && c0 <= 57) || c0 === 43 || c0 === 45) {
    for (let i = 1; i < len; i++) {
      const c = text.charCodeAt(i);
      if (!((c >= 48 && c <= 57) || c === 33 || c === 46)) return false;
    }
    return true;
  }
  return false;
}

function drawCachedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  fontSize: number,
  isBold: boolean,
  align: CanvasTextAlign = 'center',
  baseline: CanvasTextBaseline = 'middle',
  strokeDark = false
) {
  if (!text) return;
  const fs = Math.max(7, Math.round(fontSize));

  // Fast path: dynamic floating damage numbers never allocate offscreen <canvas> or thrash LRU cache!
  if (isDynamicNumericText(text)) {
    ctx.font = `${isBold ? 700 : 600} ${fs}px "JetBrains Mono", "Noto Sans SC", sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    if (strokeDark) {
      ctx.fillStyle = 'rgba(10,14,22,0.92)';
      ctx.fillText(text, x + 1.2, y + 1.4);
      ctx.fillText(text, x - 0.8, y + 0.8);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    return;
  }

  const key = `${text}|${color}|${fs}|${isBold ? 1 : 0}|${strokeDark ? 1 : 0}`;
  let entry = textSpriteCache.get(key);
  if (!entry) {
    if (typeof document === 'undefined') return;
    if (textSpriteCache.size >= 512) {
      // Evict oldest slice only when static label cache genuinely fills
      let drop = 48;
      for (const k of textSpriteCache.keys()) {
        textSpriteCache.delete(k);
        if (--drop <= 0) break;
      }
    }
    const font = `${isBold ? 700 : 600} ${fs}px "Noto Sans SC", "JetBrains Mono", sans-serif`;
    const mctx = getMeasureCtx();
    if (!mctx) return;
    mctx.font = font;
    const textW = Math.ceil(mctx.measureText(text).width);
    const pad = strokeDark ? 4 : 2;
    const w = Math.max(1, textW + pad * 2);
    const h = Math.max(1, Math.ceil(fs * 1.35) + pad * 2);
    const c = document.createElement('canvas');
    c.width = w * TEXT_SPRITE_SCALE;
    c.height = h * TEXT_SPRITE_SCALE;
    const tctx = c.getContext('2d');
    if (!tctx) return;
    tctx.scale(TEXT_SPRITE_SCALE, TEXT_SPRITE_SCALE);
    tctx.font = font;
    tctx.textAlign = 'center';
    tctx.textBaseline = 'middle';
    if (strokeDark) {
      tctx.lineWidth = Math.max(2.4, fs * 0.22);
      tctx.lineJoin = 'round';
      tctx.strokeStyle = 'rgba(10,14,22,0.92)';
      tctx.strokeText(text, w / 2, h / 2);
    }
    tctx.fillStyle = color;
    tctx.fillText(text, w / 2, h / 2);
    entry = { canvas: c, w, h, pad };
    textSpriteCache.set(key, entry);
  }
  let dx = x - entry.w / 2;
  if (align === 'left') dx = x - entry.pad;
  else if (align === 'right') dx = x - entry.w + entry.pad;
  let dy = y - entry.h / 2;
  if (baseline === 'top') dy = y - entry.pad;
  else if (baseline === 'bottom') dy = y - entry.h + entry.pad;
  ctx.drawImage(entry.canvas, dx, dy, entry.w, entry.h);
}

const sortedEnemiesBuf: ActiveEnemy[] = [];
const previewRangeSet = new Set<number>();
const shelteredTileSet = new Set<number>();
const hoverShelterSet = new Set<number>();

let arenaBgImg: HTMLImageElement | null = null;
let arenaBgState: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
function getArenaBgImage(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (arenaBgState === 'idle') {
    arenaBgState = 'loading';
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      arenaBgState = 'ready';
      staticBoardCache = null; // rebuild once with background art baked in
    };
    img.onerror = () => {
      arenaBgState = 'failed';
    };
    img.src = battleArenaBgUrl;
    arenaBgImg = img;
  }
  return arenaBgState === 'ready' ? arenaBgImg : null;
}

let staticBoardCache: { baseKey: string; w: number; h: number; canvas: HTMLCanvasElement } | null = null;

function getStaticBoardCanvas(
  engine: GameEngine,
  layout: BoardLayout,
  pal: (typeof THEME_PALETTES)[StageDef['theme']],
  bgImg: HTMLImageElement | null,
  dpr: number
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const { width, height, gridX, gridY, tileW, tileH, gridW, gridH, rows } = layout;
  const scaleDpr = Math.max(1, dpr);
  const baseKey = `${engine.stage.id}|${rows}|${scaleDpr.toFixed(2)}|${bgImg ? 1 : 0}`;
  if (
    staticBoardCache &&
    staticBoardCache.baseKey === baseKey &&
    Math.abs(staticBoardCache.w - width) < 4 &&
    Math.abs(staticBoardCache.h - height) < 4
  ) {
    return staticBoardCache.canvas;
  }

  const canvas = staticBoardCache?.canvas ?? document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scaleDpr));
  canvas.height = Math.max(1, Math.round(height * scaleDpr));
  const bctx = canvas.getContext('2d');
  if (!bctx) return null;

  bctx.save();
  bctx.scale(scaleDpr, scaleDpr);
  bctx.imageSmoothingEnabled = true;
  bctx.imageSmoothingQuality = 'high';

  // Solid dark base + optional baked arena key art (zero per-frame DOM <img> compositing!)
  bctx.fillStyle = '#0e141c';
  bctx.fillRect(0, 0, width, height);
  if (bgImg && bgImg.naturalWidth > 0 && bgImg.naturalHeight > 0) {
    const scale = Math.max(width / bgImg.naturalWidth, height / bgImg.naturalHeight);
    const dw = bgImg.naturalWidth * scale;
    const dh = bgImg.naturalHeight * scale;
    bctx.save();
    bctx.globalAlpha = 0.65;
    bctx.drawImage(bgImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
    bctx.restore();
  }

  // Theme wash
  bctx.fillStyle = hexWithAlpha(pal.bgTop, 0.38);
  bctx.fillRect(0, 0, width, height);
  bctx.fillStyle = hexWithAlpha(pal.bgBottom, 0.24);
  bctx.fillRect(0, height * 0.55, width, height * 0.45);

  drawEnvironmentBackdrop(bctx, layout, engine.stage.theme, pal, 0);

  // Outer fortress deck frame around 6x8 grid
  const pad = 11;
  bctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(bctx, gridX - pad, gridY - pad + 5, gridW + pad * 2, gridH + pad * 2, 13);
  bctx.fill();

  bctx.fillStyle = hexWithAlpha(pal.frame, 0.95);
  roundRect(bctx, gridX - pad, gridY - pad, gridW + pad * 2, gridH + pad * 2, 12);
  bctx.fill();
  bctx.strokeStyle = hexWithAlpha(pal.accent, 0.38);
  bctx.lineWidth = 1.6;
  bctx.stroke();

  bctx.strokeStyle = pal.tileEdge;
  bctx.lineWidth = 1;
  roundRect(bctx, gridX - 3, gridY - 3, gridW + 6, gridH + 6, 8);
  bctx.stroke();
  const rivets = [
    [gridX - pad + 6, gridY - pad + 6],
    [gridX + gridW + pad - 6, gridY - pad + 6],
    [gridX - pad + 6, gridY + gridH + pad - 6],
    [gridX + gridW + pad - 6, gridY + gridH + pad - 6],
  ];
  for (const [rx, ry] of rivets) {
    bctx.fillStyle = hexWithAlpha(pal.accent, 0.72);
    bctx.beginPath();
    bctx.arc(rx, ry, 2.4, 0, Math.PI * 2);
    bctx.fill();
  }

  // Static dynamic-row tiles + chasm tiles + coordinate labels
  for (let r = 0; r < rows; r++) {
    const ry = gridY + r * tileH;
    for (let c = 0; c < GRID_COLS; c++) {
      const tx = gridX + c * tileW;
      const isBlockedCell = engine.stage.blockedCells?.some((b) => b.row === r && b.col === c);

      if (isBlockedCell) {
        bctx.fillStyle = '#090714';
        roundRect(bctx, tx + 2.5, ry + 2.5, tileW - 5, tileH - 5, 6);
        bctx.fill();
        bctx.strokeStyle = 'rgba(168,85,247,0.52)';
        bctx.lineWidth = 1.4;
        bctx.stroke();

        bctx.strokeStyle = 'rgba(192,132,252,0.7)';
        bctx.lineWidth = 2;
        bctx.beginPath();
        bctx.moveTo(tx + tileW * 0.18, ry + tileH * 0.22);
        bctx.lineTo(tx + tileW * 0.44, ry + tileH * 0.48);
        bctx.lineTo(tx + tileW * 0.36, ry + tileH * 0.62);
        bctx.lineTo(tx + tileW * 0.78, ry + tileH * 0.8);
        bctx.stroke();

        bctx.fillStyle = 'rgba(216,180,254,0.85)';
        bctx.font = `700 ${Math.max(9, Math.round(tileH * 0.18))}px "Noto Sans SC", sans-serif`;
        bctx.textAlign = 'center';
        bctx.textBaseline = 'middle';
        bctx.fillText('裂谷', tx + tileW * 0.66, ry + tileH * 0.32);
      } else {
        const isAlt = (r + c) % 2 === 0;
        bctx.fillStyle = isAlt ? pal.laneA : pal.laneB;
        roundRect(bctx, tx + 2.5, ry + 2.5, tileW - 5, tileH - 5, 6);
        bctx.fill();

        bctx.strokeStyle = 'rgba(255,255,255,0.06)';
        bctx.lineWidth = 1;
        bctx.beginPath();
        bctx.moveTo(tx + 9, ry + 3.5);
        bctx.lineTo(tx + tileW - 9, ry + 3.5);
        bctx.stroke();

        bctx.strokeStyle = 'rgba(226,232,240,0.065)';
        bctx.lineWidth = 2;
        bctx.beginPath();
        const cx = tx + tileW * 0.5;
        const cy = ry + tileH * 0.5;
        bctx.moveTo(cx + 5, cy - 6);
        bctx.lineTo(cx - 3, cy);
        bctx.lineTo(cx + 5, cy + 6);
        bctx.stroke();
      }

      if (r === rows - 1) {
        bctx.fillStyle = 'rgba(148,163,184,0.28)';
        bctx.font = `500 9.5px "JetBrains Mono", monospace`;
        bctx.textAlign = 'center';
        bctx.fillText(`C${c + 1}`, tx + tileW / 2, ry + tileH - 7);
      }
    }
    bctx.fillStyle = 'rgba(148,163,184,0.34)';
    bctx.font = `600 9.5px "JetBrains Mono", monospace`;
    bctx.textAlign = 'right';
    bctx.textBaseline = 'middle';
    bctx.fillText(`L${r + 1}`, gridX - 13, ry + tileH / 2);
  }

  bctx.restore();
  staticBoardCache = { baseKey, w: width, h: height, canvas };
  return canvas;
}

export function pointToCell(layout: BoardLayout, px: number, py: number): { row: number; col: number } | null {
  const col = Math.floor((px - layout.gridX) / layout.tileW);
  const row = Math.floor((py - layout.gridY) / layout.tileH);
  if (row < 0 || row >= layout.rows || col < 0 || col >= GRID_COLS) return null;
  return { row, col };
}

export function renderBattlefield(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  layout: BoardLayout,
  hover: HoverState | null,
  timeSec: number,
  dpr = 1
) {
  const pal = THEME_PALETTES[engine.stage.theme];
  const { width, height, gridX, gridY, tileW, tileH } = layout;

  ctx.save();

  // Micro screen shake
  if (engine.screenShake > 0.1) {
    ctx.fillStyle = '#0e141c';
    ctx.fillRect(0, 0, width, height);
    const mag = engine.screenShake;
    ctx.translate((Math.random() - 0.5) * mag * 1.4, (Math.random() - 0.5) * mag * 1.1);
  }

  // 1. Blit pre-baked static 6x8 board + background + frame in ONE drawImage call
  const bgImg = getArenaBgImage();
  const staticBoard = getStaticBoardCanvas(engine, layout, pal, bgImg, dpr);
  if (staticBoard) {
    ctx.drawImage(staticBoard, 0, 0, width, height);
  } else {
    ctx.fillStyle = '#0e141c';
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Dynamic tile overlays (shelter zones, interactive tile features, range preview, deploy hover)
  const activeDef = hover?.deployingDefId ? OPERATOR_BY_ID[hover.deployingDefId] : null;
  const selectedOp = engine.selectedOpUid !== null ? engine.getOperatorByUid(engine.selectedOpUid) ?? null : null;

  const rows = layout.rows;
  previewRangeSet.clear();
  if (activeDef && hover && hover.row >= 0 && hover.col >= 0) {
    for (const t of getOperatorRangeTiles(activeDef, hover.row, hover.col, rows)) {
      previewRangeSet.add(t.row * GRID_COLS + t.col);
    }
  } else if (selectedOp) {
    const sDef = OPERATOR_BY_ID[selectedOp.defId];
    for (const t of getOperatorRangeTiles(sDef, selectedOp.row, selectedOp.col, rows)) {
      previewRangeSet.add(t.row * GRID_COLS + t.col);
    }
  }

  const envRule = engine.getChapterEnvRule();
  const shelterDefId = envRule === 'cold' ? 'chiyan' : envRule === 'heat' ? 'shuangyu' : null;
  const shelterColor = envRule === 'cold' ? '#FB923C' : '#38BDF8';
  shelteredTileSet.clear();
  if (shelterDefId) {
    for (const op of engine.operators) {
      if (op.defId === shelterDefId) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const rr = op.row + dr;
            const cc = op.col + dc;
            if (rr >= 0 && rr < rows && cc >= 0 && cc < GRID_COLS) {
              shelteredTileSet.add(rr * GRID_COLS + cc);
            }
          }
        }
      }
    }
  }
  hoverShelterSet.clear();
  if (shelterDefId && activeDef?.id === shelterDefId && hover && hover.row >= 0 && hover.col >= 0) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const rr = hover.row + dr;
        const cc = hover.col + dc;
        if (rr >= 0 && rr < rows && cc >= 0 && cc < GRID_COLS) {
          hoverShelterSet.add(rr * GRID_COLS + cc);
        }
      }
    }
  }

  // Interactive tile features (only iterate actual features on this stage & inside active rows!)
  if (engine.stage.tileFeatures) {
    for (const tf of engine.stage.tileFeatures) {
      if (tf.row >= rows) continue;
      const tx = gridX + tf.col * tileW;
      const ry = gridY + tf.row * tileH;
      drawTileFeature(ctx, tx, ry, tileW, tileH, tf, engine.tileCooldowns.get(`${tf.row},${tf.col}`) ?? 0, timeSec);
    }
  }

  // Ch2/Ch3 shelter zones & hover/range overlays (only loop grid if any overlay active)
  const hasTileOverlays =
    shelteredTileSet.size > 0 ||
    hoverShelterSet.size > 0 ||
    previewRangeSet.size > 0 ||
    Boolean(hover?.deployingDefId);

  if (hasTileOverlays) {
    for (let r = 0; r < rows; r++) {
      const ry = gridY + r * tileH;
      const rowBase = r * GRID_COLS;
      for (let c = 0; c < GRID_COLS; c++) {
        const tx = gridX + c * tileW;
        const key = rowBase + c;
        const isBlockedCell = engine.stage.blockedCells?.some((b) => b.row === r && b.col === c);

        if (!isBlockedCell && (shelteredTileSet.has(key) || hoverShelterSet.has(key))) {
          const isHoverZone = hoverShelterSet.has(key);
          ctx.fillStyle = hexWithAlpha(shelterColor, isHoverZone ? 0.16 : 0.09);
          roundRect(ctx, tx + 3, ry + 3, tileW - 6, tileH - 6, 6);
          ctx.fill();
          ctx.strokeStyle = hexWithAlpha(shelterColor, isHoverZone ? 0.62 : 0.34);
          ctx.lineWidth = isHoverZone ? 1.5 : 1;
          ctx.stroke();
        }

        if (previewRangeSet.has(key)) {
          const rangeColor = activeDef
            ? ELEMENT_META[activeDef.element].color
            : selectedOp
            ? ELEMENT_META[OPERATOR_BY_ID[selectedOp.defId].element].color
            : '#38BDF8';
          ctx.fillStyle = hexWithAlpha(rangeColor, activeDef ? 0.19 : 0.12);
          roundRect(ctx, tx + 3, ry + 3, tileW - 6, tileH - 6, 6);
          ctx.fill();
          ctx.strokeStyle = hexWithAlpha(rangeColor, activeDef ? 0.72 : 0.45);
          ctx.lineWidth = activeDef ? 2 : 1.25;
          ctx.stroke();
        }

        if (hover?.deployingDefId && hover.row === r && hover.col === c) {
          const check = engine.canDeployAt(hover.deployingDefId, r, c);
          const unshelteredWarn =
            check.ok &&
            shelterDefId &&
            hover.deployingDefId !== shelterDefId &&
            !shelteredTileSet.has(key);
          ctx.fillStyle = check.ok
            ? unshelteredWarn
              ? 'rgba(245,158,11,0.28)'
              : 'rgba(16,185,129,0.28)'
            : 'rgba(239,68,68,0.3)';
          roundRect(ctx, tx + 3, ry + 3, tileW - 6, tileH - 6, 6);
          ctx.fill();
          ctx.strokeStyle = check.ok ? (unshelteredWarn ? '#FBBF24' : '#34D399') : '#F87171';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          ctx.fillStyle = check.ok ? (unshelteredWarn ? '#FDE68A' : '#A7F3D0') : '#FECACA';
          ctx.font = `600 ${Math.max(9.5, Math.round(tileH * 0.15))}px "Noto Sans SC", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const label = check.ok
            ? unshelteredWarn
              ? envRule === 'cold'
                ? '寒冷-1/s'
                : '炽热-1/s'
              : '可部署'
            : check.reason ?? '不可部署';
          ctx.fillText(label, tx + tileW / 2, ry + tileH * 0.84);
        } else if (hover?.deployingDefId && !isBlockedCell) {
          const check = engine.canDeployAt(hover.deployingDefId, r, c);
          if (check.ok) {
            ctx.strokeStyle = 'rgba(52,211,153,0.22)';
            ctx.lineWidth = 1.1;
            roundRect(ctx, tx + 4, ry + 4, tileW - 8, tileH - 8, 5);
            ctx.stroke();
          }
        }
      }
    }
  }

  // 4. Left Base Fortress & Right Rift Spawn Portals
  drawBaseFortress(ctx, layout, engine, pal.baseColor, timeSec);
  drawRiftPortals(ctx, layout, engine, pal.riftColor, timeSec);

  // 5. Ghost preview of operator being hovered/dragged
  if (activeDef && hover && hover.row >= 0 && hover.col >= 0) {
    const gx = gridX + (hover.col + 0.5) * tileW;
    const gy = gridY + (hover.row + 0.5) * tileH;
    ctx.save();
    ctx.globalAlpha = 0.65;
    drawOperatorShape(ctx, activeDef.id, gx, gy, Math.min(tileW, tileH) * 0.34, activeDef.accent, 0, timeSec);
    ctx.restore();
  }

  // 6. Expanding shockwave ring effects (under entities)
  const unitScale = Math.min(tileW, tileH);
  let compositeAdditive = false;
  for (let i = 0; i < engine.rings.length; i++) {
    const ring = engine.rings[i];
    if (ring.delay && ring.delay > 0) continue;
    const ratio = Math.max(0, ring.life / ring.maxLife);
    const progress = 1 - ratio;
    const alpha = ratio * Math.sqrt(ratio);
    const rx = gridX + ring.x * tileW;
    const ry = gridY + ring.y * tileH;
    const rad = Math.max(1, ring.radius * unitScale);
    const wantAdd = Boolean(ring.additive);
    if (wantAdd !== compositeAdditive) {
      ctx.globalCompositeOperation = wantAdd ? 'lighter' : 'source-over';
      compositeAdditive = wantAdd;
    }
    if (ring.fillAlpha && ring.fillAlpha > 0 && rad > 1) {
      ctx.fillStyle = hexWithAlpha(ring.color, ring.fillAlpha * alpha * 0.42);
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = hexWithAlpha(ring.color, alpha * 0.9);
    ctx.lineWidth = Math.max(1, ring.lineWidth * (1 - progress * 0.45));
    if (ring.dashed) {
      // Fast segmented ring instead of slow setLineDash software tessellation
      const rot = progress * 1.4;
      for (let s = 0; s < 4; s++) {
        const a0 = rot + s * 1.5708;
        ctx.beginPath();
        ctx.arc(rx, ry, rad, a0, a0 + 1.05);
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (compositeAdditive) {
    ctx.globalCompositeOperation = 'source-over';
    compositeAdditive = false;
  }

  // 7. Draw operators with assigned slot keycaps & environmental shelter status
  for (let i = 0; i < engine.operators.length; i++) {
    const op = engine.operators[i];
    const hotkey = i < SKILL_HOTKEYS.length ? SKILL_HOTKEYS[i] : null;
    drawOperator(ctx, layout, op, op.uid === engine.selectedOpUid, hotkey, engine.getOperatorEnvStatus(op), timeSec);
  }

  // 8. Draw enemies (depth sorted by lane then x, reusing buffer to cut GC; set imageSmoothingEnabled once for entire batch)
  const enemyCount = engine.enemies.length;
  sortedEnemiesBuf.length = 0;
  for (let i = 0; i < enemyCount; i++) {
    sortedEnemiesBuf.push(engine.enemies[i]);
  }
  sortedEnemiesBuf.sort((a, b) => a.row - b.row || b.x - a.x);
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < enemyCount; i++) {
    const enemy = sortedEnemiesBuf[i];
    drawEnemy(ctx, layout, enemy, enemy.uid === engine.selectedEnemyUid, timeSec, enemyCount);
  }
  ctx.imageSmoothingEnabled = true;

  // 9. Draw projectiles (save/restore only when rotating cryo shards)
  for (let i = 0; i < engine.projectiles.length; i++) {
    const p = engine.projectiles[i];
    const px = gridX + p.x * tileW;
    const py = gridY + p.y * tileH;
    if (p.kind === 'electro_bolt' || p.kind === 'enemy_electro') {
      ctx.strokeStyle = p.kind === 'enemy_electro' ? '#C084FC' : '#E9D5FF';
      ctx.lineWidth = p.kind === 'enemy_electro' ? 3.5 : 3;
      ctx.beginPath();
      const ang = Math.atan2(p.targetY - p.fromY, p.targetX - p.fromX);
      ctx.moveTo(px - Math.cos(ang) * 16, py - Math.sin(ang) * 16);
      ctx.lineTo(px + Math.cos(ang) * 9, py + Math.sin(ang) * 9);
      ctx.stroke();
    } else if (p.kind === 'cryo_shard') {
      ctx.save();
      ctx.fillStyle = '#CFFAFE';
      ctx.strokeStyle = '#06B6D4';
      ctx.lineWidth = 1.5;
      ctx.translate(px, py);
      const ang = Math.atan2(p.targetY - p.fromY, p.targetX - p.fromX);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'heal_orb') {
      ctx.fillStyle = '#6EE7B7';
      ctx.beginPath();
      ctx.arc(px, py, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px - 3, py);
      ctx.lineTo(px + 3, py);
      ctx.moveTo(px, py - 3);
      ctx.lineTo(px, py + 3);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(px, py, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(px, py, p.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // 10. Draw lightning arcs (single state setup per pass)
  if (engine.arcs.length > 0) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < engine.arcs.length; i++) {
      const arc = engine.arcs[i];
      const alpha = Math.max(0, arc.life / arc.maxLife);
      const pts = arc.points;
      ctx.strokeStyle = hexWithAlpha(arc.color, alpha);
      ctx.lineWidth = arc.width;
      ctx.beginPath();
      for (let j = 0; j < pts.length; j++) {
        const ax = gridX + pts[j].x * tileW;
        const ay = gridY + pts[j].y * tileH;
        if (j === 0) ctx.moveTo(ax, ay);
        else ctx.lineTo(ax, ay);
      }
      ctx.stroke();
      ctx.strokeStyle = hexWithAlpha('#FFFFFF', alpha * 0.8);
      ctx.lineWidth = arc.width * 0.45;
      ctx.stroke();
    }
  }

  // 10b. Radial elemental reaction bloom flashes (cached glow sprite, batched additive pass)
  if (engine.flashes.length > 0) {
    ctx.globalCompositeOperation = 'lighter';
    compositeAdditive = true;
    for (let i = 0; i < engine.flashes.length; i++) {
      const fl = engine.flashes[i];
      const ratio = Math.max(0, fl.life / fl.maxLife);
      const alpha = ratio * ratio * fl.intensity;
      if (alpha <= 0.01) continue;
      const fx = gridX + fl.x * tileW;
      const fy = gridY + fl.y * tileH;
      const rad = Math.max(8, fl.radius * unitScale * (0.72 + (1 - ratio) * 0.55));
      const glow = getGlowCanvas(fl.color, fl.coreColor ?? '#FFFFFF');
      if (!glow) continue;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(glow, fx - rad, fy - rad, rad * 2, rad * 2);
    }
    ctx.globalAlpha = 1;
  }

  // 11. Draw particles (pass 1: soft smoke & mist clouds, pass 2: non-additive crisp, pass 3: additive glow)
  const ptCount = engine.particles.length;
  const highDensityPts = ptCount > 90 || enemyCount >= 80;
  if (ptCount > 0) {
    if (compositeAdditive) {
      ctx.globalCompositeOperation = 'source-over';
      compositeAdditive = false;
    }
    for (let i = 0; i < ptCount; i++) {
      const pt = engine.particles[i];
      if (pt.shape === 'smoke' || pt.shape === 'mist') {
        drawParticle(ctx, pt, gridX + pt.x * tileW, gridY + pt.y * tileH, highDensityPts);
      }
    }
    for (let i = 0; i < ptCount; i++) {
      const pt = engine.particles[i];
      if (pt.shape !== 'smoke' && pt.shape !== 'mist' && !pt.additive) {
        drawParticle(ctx, pt, gridX + pt.x * tileW, gridY + pt.y * tileH, highDensityPts);
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    compositeAdditive = true;
    for (let i = 0; i < ptCount; i++) {
      const pt = engine.particles[i];
      if (pt.shape !== 'smoke' && pt.shape !== 'mist' && pt.additive) {
        drawParticle(ctx, pt, gridX + pt.x * tileW, gridY + pt.y * tileH, highDensityPts);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    compositeAdditive = false;
    ctx.globalAlpha = 1;
  } else if (compositeAdditive) {
    ctx.globalCompositeOperation = 'source-over';
    compositeAdditive = false;
  }

  // 12. Floating damage & reaction texts (cached offscreen sprites — zero per-frame CJK strokeText lag!)
  for (let i = 0; i < engine.texts.length; i++) {
    const t = engine.texts[i];
    const alpha = Math.max(0, Math.min(1, (t.life / t.maxLife) * 1.4));
    if (alpha <= 0.02) continue;
    const tx = gridX + t.x * tileW;
    const ty = gridY + t.y * tileH;
    const fontSize = Math.round((t.isBold ? 15 : 12.5) * t.scale);
    ctx.globalAlpha = alpha;
    drawCachedText(ctx, t.text, tx, ty, t.color, fontSize, Boolean(t.isBold), 'center', 'middle', true);
  }
  ctx.globalAlpha = 1;

  // Red vignette flash on base hit
  if (engine.baseHitFlash > 0.01) {
    ctx.fillStyle = `rgba(239,68,68,${engine.baseHitFlash * 0.22})`;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}

function drawEnvironmentBackdrop(
  ctx: CanvasRenderingContext2D,
  layout: BoardLayout,
  theme: StageDef['theme'],
  pal: (typeof THEME_PALETTES)[StageDef['theme']],
  timeSec: number
) {
  const { width, height, gridY, gridH } = layout;

  // Top & bottom subtle architectural bands
  ctx.fillStyle = pal.decoColor;
  ctx.fillRect(0, 0, width, Math.max(0, gridY - 18));
  ctx.fillRect(0, gridY + gridH + 18, width, Math.max(0, height - (gridY + gridH + 18)));

  // Subtle horizontal structural rails
  ctx.strokeStyle = pal.tileEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, gridY - 18);
  ctx.lineTo(width, gridY - 18);
  ctx.moveTo(0, gridY + gridH + 18);
  ctx.lineTo(width, gridY + gridH + 18);
  ctx.stroke();

  if (theme === 'volcano') {
    // Glowing magma veins along flanks
    ctx.strokeStyle = `rgba(249,115,22,${0.25 + Math.sin(timeSec * 2) * 0.08})`;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      const lx = width * (0.14 + i * 0.22);
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx + 18, gridY * 0.45);
      ctx.lineTo(lx - 10, gridY - 18);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lx + 30, gridY + gridH + 18);
      ctx.lineTo(lx + 12, height);
      ctx.stroke();
    }
  } else if (theme === 'forest') {
    // Subtle minimalist canopy silhouettes outside lanes
    ctx.fillStyle = 'rgba(16,185,129,0.06)';
    for (let i = 0; i < 9; i++) {
      const x = width * (0.08 + i * 0.11);
      ctx.beginPath();
      ctx.arc(x, Math.max(8, gridY * 0.35), 22 + (i % 3) * 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === 'bridge') {
    // Viaduct trusses below grid
    ctx.strokeStyle = 'rgba(148,163,184,0.09)';
    ctx.lineWidth = 2;
    for (let x = 40; x < width; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, gridY + gridH + 18);
      ctx.lineTo(x + 45, height);
      ctx.lineTo(x + 90, gridY + gridH + 18);
      ctx.stroke();
    }
  } else if (theme === 'abyss') {
    // Drifting golden starforge embers along flanks
    for (let i = 0; i < 10; i++) {
      const ex = (width * (0.06 + i * 0.1) + Math.sin(timeSec * 0.9 + i * 2) * 14);
      const ey = i % 2 === 0 ? Math.max(6, gridY * 0.48) : gridY + gridH + 24 + Math.min(20, (height - (gridY + gridH)) * 0.35);
      const a = 0.25 + Math.sin(timeSec * 2.8 + i) * 0.18;
      ctx.fillStyle = `rgba(251,191,36,${a})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 2.2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBaseFortress(
  ctx: CanvasRenderingContext2D,
  layout: BoardLayout,
  engine: GameEngine,
  baseColor: string,
  timeSec: number
) {
  const { gridX, gridY, gridH } = layout;
  const bx = gridX - 48;
  const bw = 34;

  // Main defensive bulkhead bar
  const flash = engine.baseHitFlash > 0.05;
  ctx.fillStyle = flash ? '#7F1D1D' : '#1E293B';
  roundRect(ctx, bx, gridY - 4, bw, gridH + 8, 8);
  ctx.fill();
  ctx.strokeStyle = flash ? '#F87171' : hexWithAlpha(baseColor, 0.72);
  ctx.lineWidth = 2;
  ctx.stroke();

  // Energy barrier line right at col 0 left edge
  const barAlpha = 0.45 + Math.sin(timeSec * 3) * 0.15;
  ctx.fillStyle = flash ? 'rgba(248,113,113,0.7)' : hexWithAlpha(baseColor, barAlpha);
  ctx.fillRect(gridX - 5, gridY + 2, 4, gridH - 4);

  // Durability pips inside fortress gate
  const ratio = Math.max(0, engine.durability / engine.durabilityMax);
  const meterH = gridH - 28;
  ctx.fillStyle = 'rgba(15,23,42,0.7)';
  roundRect(ctx, bx + 11, gridY + 14, 12, meterH, 4);
  ctx.fill();
  const fillH = meterH * ratio;
  ctx.fillStyle = ratio > 0.5 ? baseColor : ratio > 0.25 ? '#F59E0B' : '#EF4444';
  roundRect(ctx, bx + 11, gridY + 14 + (meterH - fillH), 12, fillH, 4);
  ctx.fill();

  // Vertical short label
  ctx.save();
  ctx.translate(bx - 12, gridY + gridH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = 'rgba(203,213,225,0.75)';
  ctx.font = `600 11px "Noto Sans SC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`指挥基地 · ${engine.durability}/${engine.durabilityMax}`, 0, 0);
  ctx.restore();
}

function drawRiftPortals(
  ctx: CanvasRenderingContext2D,
  layout: BoardLayout,
  engine: GameEngine,
  riftColor: string,
  timeSec: number
) {
  const { gridX, gridW, gridY, tileH, rows } = layout;
  const rx = gridX + gridW + 26;
  const activeLanes = engine.getActiveLanes();

  for (let r = 0; r < rows; r++) {
    const cy = gridY + (r + 0.5) * tileH;
    const isActive = activeLanes.includes(r);
    const pulse = 1 + Math.sin(timeSec * 3.2 + r * 1.4) * 0.1;

    ctx.save();
    ctx.translate(rx, cy);
    // Outer ellipse portal
    ctx.fillStyle = hexWithAlpha(riftColor, isActive ? 0.18 : 0.08);
    ctx.beginPath();
    ctx.ellipse(0, 0, 14 * pulse, tileH * 0.34 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = hexWithAlpha(riftColor, isActive ? 0.85 : 0.3);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, tileH * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Inner core
    ctx.fillStyle = hexWithAlpha('#FFFFFF', isActive ? 0.72 : 0.25);
    ctx.beginPath();
    ctx.ellipse(-2, 0, 3.5, tileH * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(rx + 28, gridY + (rows * tileH) / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = 'rgba(203,213,225,0.65)';
  ctx.font = `600 11px "Noto Sans SC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('裂隙入口', 0, 0);
  ctx.restore();
}

function drawTileFeature(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  tileW: number,
  tileH: number,
  tf: TileFeatureDef,
  cooldown: number,
  timeSec: number
) {
  const meta = TILE_FEATURE_META[tf.type];
  const cx = tx + tileW / 2;
  const cy = ty + tileH / 2;
  const pulse = 0.55 + Math.sin(timeSec * 3.1 + tf.row * 1.3 + tf.col) * 0.25;
  const isMineReloading = tf.type === 'hazard_mine' && cooldown > 0.1;

  ctx.save();
  ctx.fillStyle = isMineReloading ? 'rgba(100,116,139,0.12)' : meta.bg;
  roundRect(ctx, tx + 4, ty + 4, tileW - 8, tileH - 8, 6);
  ctx.fill();

  ctx.strokeStyle = isMineReloading ? 'rgba(148,163,184,0.3)' : hexWithAlpha(meta.color, 0.55 + pulse * 0.2);
  ctx.lineWidth = tf.type === 'rift_portal' ? 2.0 : 1.6;
  ctx.stroke();

  // Minimal center emblem
  if (tf.type === 'rift_portal') {
    ctx.strokeStyle = hexWithAlpha('#E879F9', 0.65 + pulse * 0.25);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, tileW * 0.2, tileH * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (tf.type === 'hazard_mine') {
    ctx.fillStyle = isMineReloading ? 'rgba(148,163,184,0.4)' : hexWithAlpha('#F87171', 0.75 + pulse * 0.2);
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(tileW, tileH) * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (tf.type === 'dp_crystal') {
    ctx.fillStyle = hexWithAlpha('#FBBF24', 0.45 + pulse * 0.2);
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11);
    ctx.lineTo(cx + 8, cy);
    ctx.lineTo(cx, cy + 11);
    ctx.lineTo(cx - 8, cy);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp corner label (so mechanics are immediately readable on battlefield)
  ctx.fillStyle = isMineReloading ? '#94A3B8' : meta.color;
  ctx.font = `700 10px "Noto Sans SC", "JetBrains Mono", sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  const label = isMineReloading ? `${Math.ceil(cooldown)}s` : meta.name.slice(0, 2);
  ctx.fillText(label, tx + tileW - 7, ty + 6);
  ctx.restore();
}

function drawOperator(
  ctx: CanvasRenderingContext2D,
  layout: BoardLayout,
  op: ActiveOperator,
  isSelected: boolean,
  hotkey: string | null,
  envStatus: 'cold_dot' | 'heat_dot' | 'cold_sheltered' | 'heat_sheltered' | null,
  timeSec: number
) {
  const def = OPERATOR_BY_ID[op.defId];
  const el = ELEMENT_META[def.element];
  const cx = layout.gridX + (op.col + 0.5) * layout.tileW;
  const cy = layout.gridY + (op.row + 0.5) * layout.tileH;
  const r = Math.min(layout.tileW, layout.tileH) * 0.32;

  ctx.save();

  // Selection tactical ring
  if (isSelected) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.24, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Skill ready golden halo (segmented arcs — no expensive setLineDash)
  if (op.skillCdLeft <= 0 && op.skillActiveLeft <= 0) {
    const p = 1 + Math.sin(timeSec * 5.2) * 0.08;
    const rad = r * 1.15 * p;
    const rot = timeSec * 1.8;
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    for (let s = 0; s < 4; s++) {
      const a0 = rot + s * 1.5708;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, a0, a0 + 1.05);
      ctx.stroke();
    }
  }

  // Active skill aura ring
  if (op.skillActiveLeft > 0) {
    ctx.fillStyle = hexWithAlpha(el.color, 0.22);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = el.color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Ground contact shadow beneath beveled chess token
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.74, r * 0.9, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  // Attack recoil bump (lunge forward for melee AoE, slight recoil for ranged/healer)
  const isMeleeAoE = !def.isHealer && def.rangeType === 'around1';
  const bumpX = Math.sin(op.attackAnim * Math.PI) * (isMeleeAoE ? 7 : -3.5);

  // Operator beveled metallic chess piece token
  drawOperatorShape(ctx, op.defId, cx + bumpX, cy, r, op.hitFlash > 0.2 ? '#FFFFFF' : def.accent, op.attackAnim, timeSec);

  // Mini element pip nestled on bottom-right rim of chess piece
  const pipX = cx + bumpX + r * 0.62;
  const pipY = cy + r * 0.54;
  const pipRad = Math.max(5.5, Math.min(7.2, r * 0.32));
  ctx.fillStyle = '#0B1120';
  ctx.beginPath();
  ctx.arc(pipX, pipY, pipRad, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = el.color;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  drawCachedText(ctx, el.short, pipX, pipY + 0.5, el.text, Math.max(7, Math.round(pipRad * 1.1)), true, 'center', 'middle', false);

  // Chilled overlay ring when slowed by cryo enemy
  if (op.chillLeft && op.chillLeft > 0) {
    ctx.strokeStyle = '#67E8F9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.98, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Geo/crystallize shield ring around operator
  if (op.shield > 0) {
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.08, -Math.PI * 0.7, Math.PI * 0.7);
    ctx.stroke();
  }

  // HP bar
  const barW = Math.min(layout.tileW * 0.74, 52);
  const barX = cx - barW / 2;
  const barY = cy - r * 1.16;

  ctx.fillStyle = 'rgba(15,23,42,0.9)';
  ctx.fillRect(barX - 1, barY - 1, barW + 2, 6);
  const hpRatio = Math.max(0, op.hp / op.maxHp);
  ctx.fillStyle = hpRatio > 0.45 ? '#34D399' : '#F87171';
  ctx.fillRect(barX, barY, barW * hpRatio, 4.5);

  if (op.shield > 0 && op.maxShield > 0) {
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    ctx.fillRect(barX - 1, barY + 5.5, barW + 2, 3.5);
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(barX, barY + 6, barW * Math.min(1, op.shield / op.maxShield), 2.5);
  }

  // Chapter 2/3 environmental DoT warning badge
  if (envStatus === 'cold_dot' || envStatus === 'heat_dot') {
    const pulse = 0.7 + Math.sin(timeSec * 6) * 0.3;
    ctx.globalAlpha = pulse;
    drawCachedText(
      ctx,
      envStatus === 'cold_dot' ? '寒-1' : '灼-1',
      barX + barW + 4,
      barY + 2,
      envStatus === 'cold_dot' ? '#67E8F9' : '#FB923C',
      9,
      true,
      'left',
      'middle',
      false
    );
    ctx.globalAlpha = 1;
  }

  // Assigned skill hotkey badge at top-left of tile
  if (hotkey) {
    const ready = op.skillCdLeft <= 0 && op.skillActiveLeft <= 0;
    const kx = layout.gridX + op.col * layout.tileW + 5;
    const ky = layout.gridY + op.row * layout.tileH + 5;
    ctx.fillStyle = ready ? '#FACC15' : 'rgba(15,23,42,0.9)';
    roundRect(ctx, kx, ky, 14, 13, 3);
    ctx.fill();
    ctx.strokeStyle = ready ? '#FEF08A' : 'rgba(148,163,184,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    drawCachedText(ctx, hotkey, kx + 7, ky + 7, ready ? '#0F172A' : '#E2E8F0', 9, true, 'center', 'middle', false);
  }

  // Subtle level micro-tag at top-right of tile
  drawCachedText(
    ctx,
    `L${op.level}`,
    layout.gridX + (op.col + 1) * layout.tileW - 5,
    layout.gridY + op.row * layout.tileH + 5,
    'rgba(226,232,240,0.75)',
    9,
    false,
    'right',
    'top',
    false
  );

  // Name label below operator feet (cached sprite)
  drawCachedText(
    ctx,
    def.name,
    cx,
    cy + r * 0.74,
    '#F8FAFC',
    Math.max(9, Math.round(r * 0.38)),
    true,
    'center',
    'top',
    true
  );

  // Block dots (bottom left corner of tile)
  const effBlock = op.defId === 'panshi' && op.skillActiveLeft > 0 ? op.block + 1 : op.block;
  const dotStartX = layout.gridX + op.col * layout.tileW + 8;
  const dotY = layout.gridY + (op.row + 1) * layout.tileH - 7;
  for (let b = 0; b < effBlock; b++) {
    ctx.fillStyle = b < op.blockedIds.length ? '#F59E0B' : 'rgba(148,163,184,0.35)';
    ctx.beginPath();
    ctx.arc(dotStartX + b * 7.5, dotY, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawOperatorShape(
  ctx: CanvasRenderingContext2D,
  defId: string,
  cx: number,
  cy: number,
  r: number,
  color: string,
  atkAnim: number,
  timeSec: number
) {
  // Pixel-friendly beveled metallic chess piece base disc (no save/restore/translate churn)
  ctx.fillStyle = '#090E1A';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.42, r * 0.94, r * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = hexWithAlpha(color, 0.85);
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.34, r * 0.88, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#141D2E';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.28, r * 0.78, r * 0.33, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#243248';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.25, r * 0.56, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rotating elemental glow arcs directly via ellipse (eliminates nested save/scale/restore)
  const rot = timeSec * 0.8;
  const erX = r * 0.74;
  const erY = erX * 0.42;
  ctx.strokeStyle = hexWithAlpha(color, 0.65);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.28, erX, erY, 0, rot, rot + 1.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.28, erX, erY, 0, rot + Math.PI, rot + Math.PI + 1.15);
  ctx.stroke();

  // Crisp pixel-art hero standing on the chess piece pedestal
  const bob = Math.sin(timeSec * 3.4) * 1.4 - atkAnim * 2.5;
  const flashWhite = color === '#FFFFFF';
  const sprite = getPixelSpriteCanvas('operator', defId, false, flashWhite);
  if (sprite) {
    const drawSize = Math.round(r * 1.88);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, Math.round(cx - drawSize / 2), Math.round(cy - drawSize * 0.66 + bob), drawSize, drawSize);
    ctx.imageSmoothingEnabled = true;
  } else {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.1, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  layout: BoardLayout,
  e: ActiveEnemy,
  isSelected: boolean,
  timeSec: number,
  enemyCount = 0
) {
  const def = ENEMIES[e.defId];
  const baseScale = Math.min(layout.tileW, layout.tileH);
  const cx = layout.gridX + e.x * layout.tileW;
  const cy = layout.gridY + (e.row + 0.5 + e.yOffset) * layout.tileH;
  const r = baseScale * def.radius;
  const isFlying = Boolean(def.isFlying);
  const ultraCrowd = enemyCount >= 85 && !def.isBoss;
  const flyLift = isFlying
    ? -Math.round(baseScale * 0.24) + (e.frozenLeft > 0 || ultraCrowd ? 0 : Math.sin(timeSec * 4.5 + e.walkPhase) * 2.5)
    : 0;
  const bob = e.frozenLeft > 0 || isFlying || ultraCrowd ? 0 : Math.sin(e.walkPhase) * 2.2;

  // Boss ground aura
  if (def.isBoss) {
    const p = 1 + Math.sin(timeSec * 4) * 0.08;
    ctx.strokeStyle = e.bossPhase === 2 ? 'rgba(249,115,22,0.85)' : 'rgba(239,68,68,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.35, r * 1.1 * p, r * 0.52 * p, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.affixes.length > 0) {
    // Endless elite affix pedestal glow ring
    const afDef = ELITE_AFFIX_BY_ID[e.affixes[0]];
    const pulse = ultraCrowd ? 1 : 1 + Math.sin(timeSec * (e.frenzyTriggered ? 10 : 5)) * 0.07;
    ctx.strokeStyle = e.frenzyTriggered ? 'rgba(251,113,133,0.9)' : hexWithAlpha(afDef.color, 0.85);
    ctx.lineWidth = e.affixes.length >= 2 || e.frenzyTriggered ? 2.4 : 1.9;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.44, r * 1.02 * pulse, r * 0.42 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Selection ring
  if (isSelected) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy + flyLift, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Haste wind aura when buffed by anemo_harpy (solid rotating arcs instead of slow setLineDash)
  if (e.hasteLeft && e.hasteLeft > 0) {
    const p = 1 + Math.sin(timeSec * 12) * 0.08;
    const hRot = timeSec * 4;
    ctx.strokeStyle = 'rgba(52,211,153,0.78)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const a0 = hRot + (k * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.35, r * 0.96 * p, r * 0.42 * p, 0, a0, a0 + 1.0);
      ctx.stroke();
    }
  }

  // Elemental-tinted beveled chess piece pedestal base (or detached ground shadow + wind ring for flying units)
  const elColor = def.element ? ELEMENT_META[def.element].color : def.isBoss ? '#EF4444' : '#64748B';
  if (isFlying) {
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.62, r * 0.68, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexWithAlpha('#38BDF8', 0.42);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.62, r * 0.8, r * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.66, r * 0.94, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.52, r * 0.88, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexWithAlpha(elColor, def.isBoss ? 0.92 : def.isElite ? 0.78 : 0.55);
    ctx.lineWidth = def.isBoss ? 2.6 : 1.6;
    ctx.stroke();
  }

  // Enemy pixel-art sprite (direct offset math — eliminates nested save/translate/restore)
  const lungeX = -Math.sin(e.attackAnim * Math.PI) * 8;
  const ex = cx + lungeX;
  const ey = cy + flyLift + bob;

  const phasing = Boolean(e.phaseLeft && e.phaseLeft > 0);
  if (phasing) {
    ctx.globalAlpha = 0.45 + Math.sin(timeSec * 18) * 0.15;
  }

  const useAltFrame = e.frozenLeft <= 0 && Math.floor(e.walkPhase * 0.9) % 2 === 1;
  const sprite = getPixelSpriteCanvas('enemy', e.defId, useAltFrame, e.hitFlash > 0.25);
  if (sprite) {
    const scaleFactor = def.isBoss ? 2.38 : def.isElite ? 2.18 : def.id === 'mini_slime' ? 1.85 : 2.1;
    const drawSize = Math.round(r * scaleFactor);
    const stretchY = e.frozenLeft > 0 ? 1 : 1 + Math.sin(e.walkPhase * 2) * 0.03;
    const drawW = Math.round(drawSize / stretchY);
    const drawH = Math.round(drawSize * stretchY);
    ctx.drawImage(sprite, Math.round(ex - drawW / 2), Math.round(ey + r * 0.52 - drawH), drawW, drawH);
  } else {
    ctx.fillStyle = e.hitFlash > 0.2 ? '#FFFFFF' : def.color;
    ctx.beginPath();
    ctx.arc(ex, ey, r * 0.68, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle boss phase-2 glowing ring behind silhouette crest
  if (def.isBoss && e.bossPhase === 2) {
    ctx.strokeStyle = 'rgba(253,224,71,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex, ey - r * 0.2, r * 0.95, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle shield arc in front when enemy shield > 0
  if (e.shield > 0) {
    ctx.strokeStyle = e.shieldElement ? ELEMENT_META[e.shieldElement].color : '#FBBF24';
    ctx.lineWidth = def.isBoss ? 3.5 : 2.6;
    ctx.beginPath();
    ctx.arc(ex - r * 0.12, ey - r * 0.12, r * 0.85, Math.PI * 0.62, Math.PI * 1.38);
    ctx.stroke();
  }

  if (phasing) ctx.globalAlpha = 1;

  // Ice block overlay when Frozen
  if (e.frozenLeft > 0) {
    ctx.fillStyle = 'rgba(103,232,249,0.42)';
    ctx.strokeStyle = '#CFFAFE';
    ctx.lineWidth = 2;
    roundRect(ctx, ex - r * 0.85, ey - r * 0.85, r * 1.7, r * 1.7, 6);
    ctx.fill();
    ctx.stroke();
  }

  // Superconduct broken-DEF indicator (3 segmented arcs — no setLineDash)
  if (e.superconductLeft > 0) {
    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = 2;
    const scRad = r * 0.92;
    for (let s = 0; s < 3; s++) {
      const a0 = s * 2.0944;
      ctx.beginPath();
      ctx.arc(ex, ey, scRad, a0, a0 + 1.35);
      ctx.stroke();
    }
  }

  // HP bar & independent Shield bar beneath it
  const barW = def.isBoss ? 72 : Math.max(32, Math.min(48, r * 2.0));
  const barX = cx - barW / 2;
  const barY = cy + flyLift - r * 1.12;

  ctx.fillStyle = 'rgba(10,14,22,0.9)';
  ctx.fillRect(barX - 1, barY - 1, barW + 2, 6);
  const hpRatio = Math.max(0, e.hp / e.maxHp);
  ctx.fillStyle = def.isBoss ? '#EF4444' : def.isElite ? '#F97316' : '#F43F5E';
  ctx.fillRect(barX, barY, barW * hpRatio, 4);

  if (e.shield > 0 && e.maxShield > 0) {
    ctx.fillStyle = 'rgba(10,14,22,0.9)';
    ctx.fillRect(barX - 1, barY + 5, barW + 2, 4);
    ctx.fillStyle = e.shieldElement ? ELEMENT_META[e.shieldElement].color : '#FBBF24';
    ctx.fillRect(barX, barY + 5.5, barW * Math.min(1, e.shield / e.maxShield), 3);
  }

  // Elemental affinity pip beside HP bar when monster carries native element
  if (def.element) {
    const em = ELEMENT_META[def.element];
    ctx.fillStyle = '#0B1120';
    ctx.beginPath();
    ctx.arc(barX - 8, barY + 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = em.color;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    drawCachedText(ctx, em.short, barX - 8, barY + 2.5, em.text, 7, true, 'center', 'middle', false);
  }

  // Sky-blue flying badge beside HP bar so airborne unblocked units are immediately distinct
  let rightPipOffset = 7;
  if (isFlying) {
    const bx = barX + barW + rightPipOffset;
    const by = barY + 2;
    ctx.fillStyle = '#0C2438';
    ctx.beginPath();
    ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    drawCachedText(ctx, '空', bx, by + 0.5, '#BAE6FD', 7, true, 'center', 'middle', false);
    rightPipOffset += 12.5;
  }

  // Compact elite affix pips beside HP bar
  if (e.affixes.length > 0) {
    for (let a = 0; a < e.affixes.length; a++) {
      const af = ELITE_AFFIX_BY_ID[e.affixes[a]];
      const px = barX + barW + rightPipOffset + a * 12.5;
      const py = barY + 2;
      ctx.fillStyle = '#0B1120';
      ctx.beginPath();
      ctx.arc(px, py, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = af.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      drawCachedText(ctx, af.short, px, py + 0.5, af.color, 7, true, 'center', 'middle', false);
    }
  }

  // Active elemental aura badges above HP bar (text + colored emblem for non-hue-only readability)
  if (e.auras.length > 0) {
    const startX = cx - ((e.auras.length - 1) * 18) / 2;
    const ay = barY - 11;
    for (let idx = 0; idx < e.auras.length; idx++) {
      const aura = e.auras[idx];
      drawAuraBadge(ctx, startX + idx * 18, ay, aura.element, aura.remaining / aura.duration);
    }
  }
}

const auraBadgeCache = new Map<string, HTMLCanvasElement>();
const AURA_BADGE_SZ = 22;

function getAuraBadgeCanvas(el: AuraElement, step: number): HTMLCanvasElement | null {
  const key = `${el}|${step}`;
  const cached = auraBadgeCache.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = AURA_BADGE_SZ;
  c.height = AURA_BADGE_SZ;
  const bctx = c.getContext('2d');
  if (!bctx) return null;
  const meta = ELEMENT_META[el];
  const half = AURA_BADGE_SZ / 2;
  bctx.fillStyle = 'rgba(15,23,42,0.92)';
  bctx.beginPath();
  bctx.arc(half, half, 8.5, 0, Math.PI * 2);
  bctx.fill();

  const ratio = Math.max(0.08, step / 8);
  bctx.strokeStyle = meta.color;
  bctx.lineWidth = 2;
  bctx.beginPath();
  bctx.arc(half, half, 8.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
  bctx.stroke();

  bctx.font = '700 9px "Noto Sans SC", "JetBrains Mono", sans-serif';
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillStyle = meta.text;
  bctx.fillText(meta.short, half, half + 0.5);

  auraBadgeCache.set(key, c);
  return c;
}

function drawAuraBadge(ctx: CanvasRenderingContext2D, x: number, y: number, el: AuraElement, ratio: number) {
  const step = Math.max(1, Math.min(8, Math.round(ratio * 8)));
  const sprite = getAuraBadgeCanvas(el, step);
  if (sprite) {
    const half = AURA_BADGE_SZ / 2;
    ctx.drawImage(sprite, Math.round(x - half), Math.round(y - half), AURA_BADGE_SZ, AURA_BADGE_SZ);
  }
}

function drawParticle(
  ctx: CanvasRenderingContext2D,
  pt: GameEngine['particles'][number],
  px: number,
  py: number,
  fastPixel = false
) {
  const t = 1 - Math.max(0, pt.life) / pt.maxLife;
  const sz = pt.sizeEnd !== undefined ? pt.size + (pt.sizeEnd - pt.size) * t : pt.size;
  const isSoft = pt.shape === 'mist' || pt.shape === 'smoke';
  const fade = isSoft ? pt.alpha * pt.alpha * 0.72 : pt.alpha;
  if (fade <= 0.01 || sz <= 0.4) return;

  ctx.globalAlpha = fade;

  // Zero-path-tessellation pixel-crisp fast path under ultra-high wave particle density
  if (fastPixel && !isSoft && sz <= 5.5 && pt.shape !== 'bolt' && pt.shape !== 'leaf') {
    const s = Math.max(2, Math.round(sz));
    ctx.fillStyle = pt.color;
    ctx.fillRect(Math.round(px - s * 0.5), Math.round(py - s * 0.5), s, s);
    return;
  }

  switch (pt.shape) {
    case 'smoke':
    case 'mist': {
      const glow = getGlowCanvas(pt.color);
      if (glow) {
        ctx.drawImage(glow, px - sz, py - sz, sz * 2, sz * 2);
      }
      return;
    }
    case 'spark': {
      const spd = Math.sqrt(pt.vx * pt.vx + pt.vy * pt.vy) || 1;
      const ca = pt.vx / spd;
      const sa = pt.vy / spd;
      const len = sz * 1.45;
      const w = Math.max(1.1, sz * 0.22);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(px + len * ca, py + len * sa);
      ctx.lineTo(px - len * 0.25 * ca + w * sa, py - len * 0.25 * sa - w * ca);
      ctx.lineTo(px - len * 0.9 * ca, py - len * 0.9 * sa);
      ctx.lineTo(px - len * 0.25 * ca - w * sa, py - len * 0.25 * sa + w * ca);
      ctx.closePath();
      ctx.fill();
      return;
    }
    case 'shard': {
      const rot = pt.rotation ?? 0;
      const ca = Math.cos(rot);
      const sa = Math.sin(rot);
      const s95 = sz * 0.95;
      const s36 = sz * 0.36;
      const s75 = sz * 0.75;
      const s10 = sz * 0.1;
      const s34 = sz * 0.34;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(px + s95 * ca, py + s95 * sa);
      ctx.lineTo(px + s36 * sa, py - s36 * ca);
      ctx.lineTo(px - s75 * ca, py - s75 * sa);
      ctx.lineTo(px - s10 * ca - s34 * sa, py - s10 * sa + s34 * ca);
      ctx.closePath();
      ctx.fill();
      return;
    }
    case 'crystal': {
      const rot = pt.rotation ?? 0;
      const ca = Math.cos(rot);
      const sa = Math.sin(rot);
      const s82 = sz * 0.82;
      const s52 = sz * 0.52;
      const s44 = sz * 0.44;
      const s48 = sz * 0.48;
      const s26 = sz * 0.26;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(px + s82 * sa, py - s82 * ca);
      ctx.lineTo(px + s52 * ca + s26 * sa, py + s52 * sa - s26 * ca);
      ctx.lineTo(px + s44 * ca - s48 * sa, py + s44 * sa + s48 * ca);
      ctx.lineTo(px - s82 * sa, py + s82 * ca);
      ctx.lineTo(px - s44 * ca - s48 * sa, py - s44 * sa + s48 * ca);
      ctx.lineTo(px - s52 * ca + s26 * sa, py - s52 * sa - s26 * ca);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      return;
    }
    case 'bolt': {
      const rot = pt.rotation ?? 0;
      const ca = Math.cos(rot);
      const sa = Math.sin(rot);
      const x0 = -sz * 0.75;
      const x1 = -sz * 0.22;
      const y1 = -sz * 0.34;
      const x2 = sz * 0.18;
      const y2 = sz * 0.32;
      const x3 = sz * 0.78;
      const y3 = -sz * 0.08;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = Math.max(1.4, sz * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px + x0 * ca, py + x0 * sa);
      ctx.lineTo(px + x1 * ca - y1 * sa, py + x1 * sa + y1 * ca);
      ctx.lineTo(px + x2 * ca - y2 * sa, py + x2 * sa + y2 * ca);
      ctx.lineTo(px + x3 * ca - y3 * sa, py + x3 * sa + y3 * ca);
      ctx.stroke();
      return;
    }
    case 'leaf': {
      const rot = pt.rotation ?? 0;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = Math.max(1.8, sz * 0.24);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(px, py, sz * 0.72, rot - 0.75, rot + 1.15);
      ctx.stroke();
      return;
    }
    case 'diamond': {
      const rot = pt.rotation ?? 0.7854;
      const h = sz * 0.707;
      const ca = Math.cos(rot) * h;
      const sa = Math.sin(rot) * h;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(px + ca, py + sa);
      ctx.lineTo(px - sa, py + ca);
      ctx.lineTo(px - ca, py - sa);
      ctx.lineTo(px + sa, py - ca);
      ctx.closePath();
      ctx.fill();
      return;
    }
    default: {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(px, py, sz * 0.65, 0, Math.PI * 2);
      ctx.fill();
      if (pt.additive) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(px, py, sz * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

const hexRgbCache = new Map<string, string>();

function hexWithAlpha(hex: string, alpha: number): string {
  let rgb = hexRgbCache.get(hex);
  if (!rgb) {
    const cleaned = hex.replace('#', '');
    if (cleaned.length !== 6) {
      rgb = '255,255,255';
    } else {
      const r = parseInt(cleaned.slice(0, 2), 16);
      const g = parseInt(cleaned.slice(2, 4), 16);
      const b = parseInt(cleaned.slice(4, 6), 16);
      rgb = `${r},${g},${b}`;
    }
    if (hexRgbCache.size > 128) hexRgbCache.clear();
    hexRgbCache.set(hex, rgb);
  }
  return `rgba(${rgb},${alpha})`;
}
