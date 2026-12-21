import { PixelBoardRenderer } from './pixel-renderer.js';
import { PLAYER_META } from './ludo-engine.js';

export const CLIP_W = 1280;
export const CLIP_H = 720;
const VW = 640;
const VH = 360;

// 12x16 cute pixel chibi character templates
const CHIBI_SPRITE = [
  '...OOOOOO...',
  '..OHHHHHHO..',
  '.OHHHHHHHHO.',
  '.OHSSSSSSHO.',
  '.OSOSWWSOSO.',
  '.OSSSSSSSSO.',
  '..OSSSSSSO..',
  '..OOCCCCOO..',
  '.OCCCCCCCCO.',
  '.OSCCCCCCSO.',
  '..OCCCCCCOO.',
  '..OBBBBBBO..',
  '..OBB..BBO..',
  '..OOO..OOO..'
];

export class PixelClipRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.canvas.width = CLIP_W;
    this.canvas.height = CLIP_H;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;

    this.boardOffscreen = document.createElement('canvas');
    this.boardRenderer = new PixelBoardRenderer(this.boardOffscreen);
    this.pixelCache = new Map();
    this.chibiCache = new Map();
    this.pixelizePhotos = false;
  }

  setPixelizePhotos(enabled) {
    this.pixelizePhotos = Boolean(enabled);
  }

  getChibiSprite(role) {
    if (this.chibiCache.has(role)) return this.chibiCache.get(role);
    const off = document.createElement('canvas');
    off.width = 12;
    off.height = 14;
    const octx = off.getContext('2d');
    const palette =
      role === 'anh'
        ? {
            O: '#2D1B2E',
            H: '#3D2636',
            S: '#FFD8BE',
            W: '#2D1B2E',
            C: '#FF4D6D',
            B: '#3A5A8C'
          }
        : {
            O: '#2D1B2E',
            H: '#5C3A47',
            S: '#FFE3D0',
            W: '#2D1B2E',
            C: '#F59E0B',
            B: '#4EA8DE'
          };

    for (let y = 0; y < CHIBI_SPRITE.length; y++) {
      for (let x = 0; x < CHIBI_SPRITE[y].length; x++) {
        const ch = CHIBI_SPRITE[y][x];
        if (ch !== '.' && palette[ch]) {
          octx.fillStyle = palette[ch];
          octx.fillRect(x, y, 1, 1);
        }
      }
    }
    this.chibiCache.set(role, off);
    return off;
  }

  render(frameInfo, memories, globalTimeSec) {
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(2, 2); // Map 640x360 virtual pixels cleanly onto 1280x720

    const { segment, localTime, localProgress } = frameInfo;

    if (segment.type === 'intro') {
      this.renderIntro(ctx, segment, localTime, localProgress, globalTimeSec);
    } else if (segment.type === 'ludo_turn') {
      this.renderLudoTurn(ctx, segment, localTime, localProgress, globalTimeSec);
    } else if (segment.type === 'photo_scene') {
      this.renderPhotoScene(ctx, segment, localTime, localProgress, globalTimeSec);
    } else if (segment.type === 'finale') {
      this.renderFinale(ctx, segment, memories, localTime, localProgress, globalTimeSec);
    }

    // Subtle retro cinema scanline & vignette border
    ctx.strokeStyle = '#2D1B2E';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, VW - 4, VH - 4);

    ctx.restore();
  }

  renderIntro(ctx, segment, localTime, localProgress, t) {
    this.drawBackdrop(ctx, 'night_sky', t);

    // Floating center pixel banner
    const cardW = 460;
    const cardH = 178;
    const cardX = (VW - cardW) / 2;
    const cardY = 48;

    this.drawPixelPanel(ctx, cardX, cardY, cardW, cardH, '#FFF8EE', '#2D1B2E', '#FF4D6D');

    // Heart emblem
    this.drawMiniPixelHeart(ctx, VW / 2, cardY + 28, '#FF4D6D', 3);

    ctx.fillStyle = '#C9184A';
    ctx.font = 'bold 28px "Pixelify Sans", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(segment.title, VW / 2, cardY + 66);

    ctx.fillStyle = '#6D4C5E';
    ctx.font = 'bold 13px "Pixelify Sans", monospace';
    ctx.fillText(segment.subtitle, VW / 2, cardY + 94);

    // Animated couple walking toward each other
    const walkDist = Math.min(1, localProgress * 1.4);
    const anhX = cardX + 90 + walkDist * 95;
    const emX = cardX + cardW - 90 - walkDist * 95;
    const bobA = Math.abs(Math.sin(t * 7)) * 3;
    const bobE = Math.abs(Math.cos(t * 7)) * 3;

    ctx.drawImage(this.getChibiSprite('anh'), anhX - 18, cardY + 114 - bobA, 36, 42);
    ctx.drawImage(this.getChibiSprite('em'), emX - 18, cardY + 114 - bobE, 36, 42);

    if (walkDist > 0.85) {
      this.drawMiniPixelHeart(ctx, VW / 2, cardY + 124 - Math.sin(t * 5) * 3, '#FF4D6D', 2);
    }

    this.drawSubtitleBar(ctx, segment.caption, localProgress * 1.35);
  }

  renderLudoTurn(ctx, segment, localTime, localProgress, t) {
    this.drawBackdrop(ctx, 'ludo_stage', t);

    // Prepare board state with interpolated hopping token
    const boardState = segment.beforeState;
    if (localProgress < 0.3) {
      // Rolling phase
      this.boardRenderer.activeAnimation = null;
      this.boardRenderer.render(boardState, t * 1000);
    } else if (localProgress < 0.9) {
      // Step-by-step hop along segment.hopCoords
      const moveP = (localProgress - 0.3) / 0.6;
      const hops = segment.hopCoords;
      const totalSegments = Math.max(1, hops.length - 1);
      const scaled = moveP * totalSegments;
      const idx = Math.min(totalSegments - 1, Math.floor(scaled));
      const subP = scaled - idx;

      this.boardRenderer.activeAnimation = {
        color: segment.playerColor,
        tokenIndex: segment.tokenIndex,
        fromCoord: hops[idx],
        toCoord: hops[idx + 1],
        progress01: subP
      };
      this.boardRenderer.render(boardState, t * 1000);
    } else {
      this.boardRenderer.activeAnimation = null;
      this.boardRenderer.render(segment.afterState, t * 1000);
    }

    // Draw 480x480 Ludo board cleanly onto 320x320 box on left
    const bx = 26;
    const by = 20;
    const bSize = 320;
    ctx.fillStyle = '#2D1B2E';
    ctx.fillRect(bx - 4, by - 4, bSize + 8, bSize + 8);
    ctx.drawImage(this.boardOffscreen, bx, by, bSize, bSize);

    // Right Story & Auto-Dice Panel
    const px = 368;
    const py = 24;
    const pw = 248;
    const ph = 312;
    this.drawPixelPanel(ctx, px, py, pw, ph, '#FFF9F2', '#2D1B2E', '#FFD166');

    const pMeta = PLAYER_META[segment.playerColor];
    const pName = segment.playerColor === 'red' ? 'Anh ❤️' : 'Em 💙';

    // Header pill
    ctx.fillStyle = pMeta.light;
    ctx.fillRect(px + 14, py + 14, pw - 28, 30);
    ctx.strokeStyle = '#2D1B2E';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 14, py + 14, pw - 28, 30);
    ctx.fillStyle = '#2D1B2E';
    ctx.font = 'bold 14px "Pixelify Sans", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`LƯỢT TỰ CHƠI: ${pName}`, px + pw / 2, py + 29);

    // Pixel Dice animation (0..0.3 tumbles, >=0.3 shows exact landed roll)
    const shownDice =
      localProgress < 0.3
        ? ((Math.floor(localTime * 14) % 6) + 1)
        : segment.diceValue;
    const shakeX = localProgress < 0.3 ? Math.sin(localTime * 45) * 3 : 0;
    this.drawPixelDie(ctx, px + pw / 2 - 26 + shakeX, py + 64, 52, shownDice);

    // Character avatar cheering
    const role = segment.playerColor === 'red' ? 'anh' : 'em';
    const hopChar = localProgress > 0.3 ? Math.abs(Math.sin(t * 8)) * 4 : 0;
    ctx.drawImage(this.getChibiSprite(role), px + 26, py + 144 - hopChar, 36, 42);

    // Status message
    ctx.fillStyle = '#2D1B2E';
    ctx.font = 'bold 13px "Pixelify Sans", monospace';
    ctx.textAlign = 'left';
    if (segment.isGoalRush) {
      ctx.fillText('Cú tung quyết định!', px + 76, py + 154);
      ctx.fillStyle = '#C9184A';
      ctx.font = '600 11px "Be Vietnam Pro", sans-serif';
      ctx.fillText('Cả hai cùng tiến về đích 2Y ♥', px + 76, py + 174);
    } else {
      ctx.fillText(`Tung được ${segment.diceValue} nút!`, px + 76, py + 154);
      ctx.fillStyle = '#C9184A';
      ctx.font = '600 11px "Be Vietnam Pro", sans-serif';
      const destLabel =
        localProgress > 0.85
          ? `Đã mở khóa ô #${segment.memoryIndex}!`
          : `Đang tiến tới ô kỷ niệm #${segment.memoryIndex}...`;
      ctx.fillText(destLabel, px + 76, py + 174);
    }

    // Mini milestone card preview
    if (segment.memory) {
      ctx.fillStyle = '#FFE4EC';
      ctx.fillRect(px + 14, py + 206, pw - 28, 62);
      ctx.strokeStyle = '#FF4D6D';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 14, py + 206, pw - 28, 62);

      ctx.fillStyle = '#9D174D';
      ctx.font = 'bold 11px "Pixelify Sans", monospace';
      ctx.fillText(`MẢNH GHÉP ${segment.memoryIndex}/15 • ${segment.memory.date}`, px + 24, py + 225);
      ctx.fillStyle = '#2D1B2E';
      ctx.font = 'bold 13px "Pixelify Sans", monospace';
      ctx.fillText(segment.memory.title.slice(0, 26), px + 24, py + 248);
    }

    // Progress bar at bottom of panel
    const doneCount = segment.isGoalRush
      ? 15
      : localProgress > 0.88
        ? segment.memoryIndex
        : Math.max(0, segment.memoryIndex - 1);
    ctx.fillStyle = '#6D4C5E';
    ctx.font = 'bold 11px "Pixelify Sans", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`Tiến trình kỷ niệm: ${doneCount} / 15`, px + pw / 2, py + 286);

    ctx.fillStyle = '#E8D5DE';
    ctx.fillRect(px + 20, py + 296, pw - 40, 8);
    ctx.fillStyle = '#FF4D6D';
    ctx.fillRect(px + 20, py + 296, Math.round(((pw - 40) * doneCount) / 15), 8);
  }

  renderPhotoScene(ctx, segment, localTime, localProgress, t) {
    const mem = segment.memory;
    this.drawBackdrop(ctx, mem.sceneTheme || 'night_sky', t);

    // Smooth Polaroid entrance slide & pop
    const enterP = Math.min(1, localProgress / 0.16);
    const easeOut = 1 - Math.pow(1 - enterP, 3);
    const slideY = (1 - easeOut) * 28;

    // Left: Retro Pixel Polaroid Frame
    const polX = 34;
    const polY = 24 + slideY;
    const polW = 290;
    const polH = 248;

    this.drawPixelPanel(ctx, polX, polY, polW, polH, '#FFFFFF', '#2D1B2E', '#2D1B2E');

    // Photo inner box
    const imgX = polX + 12;
    const imgY = polY + 12;
    const imgW = polW - 24;
    const imgH = 192;

    ctx.fillStyle = '#241427';
    ctx.fillRect(imgX, imgY, imgW, imgH);

    // Draw real photo (with pixel-mosaic transition in first 0.7s, or full pixel filter if toggled)
    if (mem.imageElement) {
      const mosaicDone = localTime >= 0.7;
      let pixelLevel = 0;
      if (this.pixelizePhotos) {
        pixelLevel = 120; // crisp 16-bit pixel art photo mode
      } else if (!mosaicDone) {
        // 24px -> 48px -> 96px -> full crisp
        pixelLevel = Math.round(28 + (localTime / 0.7) * 90);
      }
      this.drawPhotoInBox(ctx, mem.imageElement, imgX, imgY, imgW, imgH, pixelLevel, mem.index);
    }

    ctx.strokeStyle = '#2D1B2E';
    ctx.lineWidth = 2;
    ctx.strokeRect(imgX, imgY, imgW, imgH);

    // Polaroid bottom label
    ctx.fillStyle = '#C9184A';
    ctx.font = 'bold 12px "Pixelify Sans", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${mem.index}/15 • ${mem.date}`, imgX + 2, polY + 225);

    // Right: Title Card & Animated Couple Spectators
    const infoX = 346;
    const infoY = 30 + slideY * 0.6;
    const infoW = 260;
    const infoH = 228;

    this.drawPixelPanel(ctx, infoX, infoY, infoW, infoH, 'rgba(255, 249, 242, 0.94)', '#2D1B2E', mem.color);

    // Month & Tag pill
    ctx.fillStyle = mem.color;
    ctx.fillRect(infoX + 14, infoY + 14, infoW - 28, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 11px "Pixelify Sans", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`KỶ NIỆM THỨ ${mem.index} / 15`, infoX + infoW / 2, infoY + 26);

    // Title (wrapped cleanly)
    ctx.fillStyle = '#2D1B2E';
    ctx.font = 'bold 19px "Pixelify Sans", monospace';
    ctx.textAlign = 'center';
    const titleLines = this.wrapText(ctx, mem.title, infoW - 28);
    titleLines.slice(0, 2).forEach((line, idx) => {
      ctx.fillText(line, infoX + infoW / 2, infoY + 64 + idx * 24);
    });

    // Cute pixel couple bouncing beside a heart
    const charY = infoY + 136;
    const b1 = Math.abs(Math.sin(t * 5.2)) * 5;
    const b2 = Math.abs(Math.cos(t * 5.2)) * 5;
    ctx.drawImage(this.getChibiSprite('anh'), infoX + 64, charY - b1, 36, 42);
    ctx.drawImage(this.getChibiSprite('em'), infoX + infoW - 100, charY - b2, 36, 42);

    const heartBounce = Math.sin(t * 4) * 4;
    this.drawMiniPixelHeart(ctx, infoX + infoW / 2, charY + 12 + heartBounce, '#FF4D6D', 2);

    // Theme stamp
    ctx.fillStyle = '#6D4C5E';
    ctx.font = 'bold 11px "Pixelify Sans", monospace';
    ctx.fillText(mem.date, infoX + infoW / 2, infoY + 206);

    // Bottom Typewriter Subtitle Bar (finishes typing in ~2.5s, leaving ~5s to read & admire)
    const typeProgress = Math.min(1, localProgress / 0.34);
    this.drawSubtitleBar(ctx, mem.caption, typeProgress);
  }

  renderFinale(ctx, segment, memories, localTime, localProgress, t) {
    this.drawBackdrop(ctx, 'fireworks', t);

    // Top Celebration Banner
    const cardW = 568;
    const cardX = (VW - cardW) / 2;
    this.drawPixelPanel(ctx, cardX, 18, cardW, 114, 'rgba(255, 249, 242, 0.96)', '#2D1B2E', '#FFD166');

    this.drawMiniPixelHeart(ctx, cardX + 36, 48, '#FF4D6D', 2);
    this.drawMiniPixelHeart(ctx, cardX + cardW - 36, 48, '#FF4D6D', 2);

    ctx.fillStyle = '#C9184A';
    ctx.font = 'bold 21px "Pixelify Sans", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(segment.title, VW / 2, 42);

    ctx.fillStyle = '#2D1B2E';
    ctx.font = '500 10px "Be Vietnam Pro", sans-serif';
    const letterLines = this.wrapText(ctx, segment.letter, cardW - 44);
    letterLines.slice(0, 3).forEach((line, idx) => {
      ctx.fillText(line, VW / 2, 69 + idx * 16);
    });

    // 5x3 Pixel Collage of all 15 photos!
    const cols = 5;
    const thumbW = 98;
    const thumbH = 60;
    const gapX = 12;
    const gapY = 8;
    const gridW = cols * thumbW + (cols - 1) * gapX;
    const startX = (VW - gridW) / 2;
    const startY = 144;

    memories.forEach((mem, i) => {
      const revealThreshold = (i / 15) * 0.45;
      if (localProgress < revealThreshold) return;

      const r = Math.floor(i / cols);
      const c = i % cols;
      const tx = startX + c * (thumbW + gapX);
      const ty = startY + r * (thumbH + gapY);

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(tx, ty, thumbW, thumbH);
      ctx.strokeStyle = '#2D1B2E';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx, ty, thumbW, thumbH);

      if (mem.imageElement) {
        this.drawPhotoInBox(
          ctx,
          mem.imageElement,
          tx + 3,
          ty + 3,
          thumbW - 6,
          thumbH - 15,
          this.pixelizePhotos ? 64 : 0,
          mem.index
        );
      }
      ctx.fillStyle = '#2D1B2E';
      ctx.font = 'bold 8px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`#${mem.index} ${mem.date.split('•')[0].trim()}`, tx + thumbW / 2, ty + thumbH - 6);
    });
  }

  drawPhotoInBox(ctx, img, bx, by, bw, bh, pixelHeight = 0, cacheId = 0) {
    const iw = img.naturalWidth || img.width || 4;
    const ih = img.naturalHeight || img.height || 3;
    const scale = Math.min(bw / iw, bh / ih);
    const dw = Math.max(1, Math.round(iw * scale));
    const dh = Math.max(1, Math.round(ih * scale));
    const dx = bx + Math.round((bw - dw) / 2);
    const dy = by + Math.round((bh - dh) / 2);

    // Subtle soft-tint mat fill behind portrait photos
    ctx.fillStyle = '#331F36';
    ctx.fillRect(bx, by, bw, bh);

    if (pixelHeight > 0) {
      const pw = Math.max(8, Math.round((dw / dh) * pixelHeight));
      const key = `${cacheId}:${pw}x${pixelHeight}`;
      let pixCanvas = this.pixelCache.get(key);
      if (!pixCanvas) {
        pixCanvas = document.createElement('canvas');
        pixCanvas.width = pw;
        pixCanvas.height = pixelHeight;
        const pctx = pixCanvas.getContext('2d');
        pctx.drawImage(img, 0, 0, pw, pixelHeight);
        this.pixelCache.set(key, pixCanvas);
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(pixCanvas, dx, dy, dw, dh);
    } else {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.imageSmoothingEnabled = false;
    }
  }

  drawPixelPanel(ctx, x, y, w, h, fill, border, accent) {
    // Hard drop shadow
    ctx.fillStyle = 'rgba(22, 10, 24, 0.55)';
    ctx.fillRect(x + 4, y + 4, w, h);

    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = border;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);

    if (accent && accent !== border) {
      ctx.fillStyle = accent;
      ctx.fillRect(x + 3, y + 3, w - 6, 4);
    }
  }

  drawSubtitleBar(ctx, text, progress01) {
    const barW = 576;
    const barH = 58;
    const barX = (VW - barW) / 2;
    const barY = VH - barH - 14;

    ctx.fillStyle = 'rgba(30, 16, 33, 0.92)';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY, barW, barH);

    const visibleCount = Math.max(1, Math.floor(text.length * Math.min(1, progress01)));
    const shownText = text.slice(0, visibleCount);

    ctx.fillStyle = '#FFF8EE';
    ctx.font = '600 12px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const lines = this.wrapText(ctx, shownText, barW - 36);
    const startY = lines.length > 1 ? barY + 20 : barY + 29;
    lines.slice(0, 2).forEach((line, idx) => {
      ctx.fillText(line, VW / 2, startY + idx * 18);
    });
  }

  drawPixelDie(ctx, x, y, size, value) {
    ctx.fillStyle = '#2D1B2E';
    ctx.fillRect(x + 3, y + 3, size, size);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = '#2D1B2E';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, size, size);

    const pipPositions = {
      1: [[0.5, 0.5]],
      2: [[0.28, 0.28], [0.72, 0.72]],
      3: [[0.28, 0.28], [0.5, 0.5], [0.72, 0.72]],
      4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
      5: [[0.28, 0.28], [0.72, 0.28], [0.5, 0.5], [0.28, 0.72], [0.72, 0.72]],
      6: [[0.28, 0.25], [0.72, 0.25], [0.28, 0.5], [0.72, 0.5], [0.28, 0.75], [0.72, 0.75]]
    };

    const pips = pipPositions[value] || pipPositions[1];
    ctx.fillStyle = value === 6 || value === 1 ? '#FF4D6D' : '#2D1B2E';
    for (const [px, py] of pips) {
      ctx.fillRect(Math.round(x + px * size - 4), Math.round(y + py * size - 4), 8, 8);
    }
  }

  drawMiniPixelHeart(ctx, cx, cy, color, unit = 2) {
    const rows = [
      '.XX.XX.',
      'XXXXXXX',
      'XXXXXXX',
      '.XXXXX.',
      '..XXX..',
      '...X...'
    ];
    ctx.fillStyle = color;
    const ox = Math.round(cx - (7 * unit) / 2);
    const oy = Math.round(cy - (6 * unit) / 2);
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        if (rows[r][c] === 'X') {
          ctx.fillRect(ox + c * unit, oy + r * unit, unit, unit);
        }
      }
    }
  }

  drawBackdrop(ctx, theme, t) {
    if (theme === 'ludo_stage') {
      ctx.fillStyle = '#3B2340';
      ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#4B2D52';
      for (let y = 0; y < VH; y += 16) {
        for (let x = 0; x < VW; x += 16) {
          if (((x + y) / 16) % 2 === 0) ctx.fillRect(x, y, 16, 16);
        }
      }
      this.drawTwinklingStars(ctx, t, 18);
      return;
    }

    if (theme === 'concert_cinema') {
      // Dark velvety movie theater watching a patriotic concert on the big screen
      const bands = ['#160B1E', '#241130', '#33163F', '#421B4D'];
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * 68, VW, 69);
      });
      // Projector beam from top center
      ctx.fillStyle = 'rgba(255, 224, 150, 0.10)';
      ctx.beginPath();
      ctx.moveTo(VW / 2 - 14, 0);
      ctx.lineTo(VW / 2 + 14, 0);
      ctx.lineTo(VW - 60, 210);
      ctx.lineTo(60, 210);
      ctx.closePath();
      ctx.fill();
      // Glowing red-gold stage sparkles & musical notes
      for (let i = 0; i < 18; i++) {
        const nx = (i * 67 + Math.sin(t * 2 + i) * 12) % VW;
        const ny = (260 - ((t * 28 + i * 24) % 240));
        ctx.fillStyle = i % 2 === 0 ? '#FF4D6D' : '#FFD166';
        ctx.fillRect(Math.round(nx), Math.round(ny), 4, 4);
      }
      // Two rows of pixel cinema seats along bottom
      for (let row = 0; row < 2; row++) {
        const sy = 272 + row * 40;
        ctx.fillStyle = row === 0 ? '#5C162E' : '#3E0E1F';
        ctx.fillRect(0, sy + 14, VW, 36);
        for (let sx = 12; sx < VW; sx += 34) {
          ctx.fillStyle = row === 0 ? '#9D174D' : '#7A113B';
          ctx.fillRect(sx, sy, 26, 22);
          ctx.fillStyle = '#FFD166';
          if ((sx + row) % 5 === 0) {
            const sway = Math.round(Math.sin(t * 6 + sx) * 2);
            ctx.fillRect(sx + 10 + sway, sy - 8, 3, 8);
          }
        }
      }
      return;
    }

    if (theme === 'beach') {
      const bands = ['#FF9A8B', '#FF6A88', '#FF99AC', '#FFD166'];
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * 52, VW, 53);
      });
      // Sun
      ctx.fillStyle = '#FFF3C4';
      ctx.fillRect(490, 68, 44, 44);
      // Ocean waves
      ctx.fillStyle = '#3A86FF';
      ctx.fillRect(0, 200, VW, 90);
      ctx.fillStyle = '#90E0EF';
      for (let wx = 0; wx < VW; wx += 48) {
        const waveShift = Math.round(Math.sin(t * 2.5 + wx * 0.05) * 3);
        ctx.fillRect(wx + ((Math.floor(t * 20) + wx) % 24), 214 + waveShift, 22, 3);
        ctx.fillRect(wx + 12, 242 - waveShift, 26, 3);
      }
      // Sandy beach
      ctx.fillStyle = '#F4D58D';
      ctx.fillRect(0, 286, VW, 74);
      return;
    }

    if (theme === 'tet') {
      const bands = ['#590D22', '#800F2F', '#A4133C', '#C9184A'];
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * 90, VW, 91);
      });
      // Red lanterns along top
      for (let lx = 48; lx < VW; lx += 130) {
        const swing = Math.round(Math.sin(t * 2 + lx) * 2);
        ctx.fillStyle = '#FFD166';
        ctx.fillRect(lx + 10, 0, 2, 16);
        ctx.fillStyle = '#FF4D6D';
        ctx.fillRect(lx + swing, 16, 22, 26);
        ctx.fillStyle = '#FFD166';
        ctx.fillRect(lx + swing + 3, 16, 16, 4);
        ctx.fillRect(lx + swing + 3, 38, 16, 4);
      }
      // Drifting golden hoa mai petals
      ctx.fillStyle = '#FFD166';
      for (let i = 0; i < 24; i++) {
        const px = ((i * 59 + t * 22) % (VW + 20)) - 10;
        const py = ((i * 37 + t * 32) % VH);
        ctx.fillRect(Math.round(px), Math.round(py), 4, 4);
      }
      return;
    }

    if (theme === 'hoian') {
      const bands = ['#14213D', '#1D3557', '#2A4D69', '#3D5A80'];
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * 62, VW, 63);
      });
      // Ancient roofs silhouette
      ctx.fillStyle = '#0B132B';
      ctx.fillRect(0, 210, VW, 42);
      // Glowing Hoi An lanterns string
      const lanternColors = ['#FF4D6D', '#FFD166', '#4EA8DE', '#52B788', '#FF9F1C'];
      for (let i = 0; i < 10; i++) {
        const lx = 36 + i * 62;
        const ly = 16 + Math.round(Math.sin(i * 0.8 + t * 2) * 3);
        ctx.fillStyle = lanternColors[i % lanternColors.length];
        ctx.fillRect(lx, ly, 14, 18);
        ctx.fillStyle = '#FFF3C4';
        ctx.fillRect(lx + 4, ly + 5, 6, 8);
      }
      // Hoai River with floating flower lanterns
      ctx.fillStyle = '#0F2537';
      ctx.fillRect(0, 250, VW, 110);
      for (let i = 0; i < 12; i++) {
        const fx = ((i * 75 + t * 18) % (VW + 30)) - 15;
        const fy = 266 + (i % 4) * 14;
        ctx.fillStyle = '#FF9F1C';
        ctx.fillRect(Math.round(fx), fy, 8, 6);
        ctx.fillStyle = '#FFF3C4';
        ctx.fillRect(Math.round(fx) + 2, fy - 2, 4, 3);
      }
      return;
    }

    if (theme === 'dalat') {
      const bands = ['#1B263B', '#2B3A67', '#415A77', '#778DA9'];
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * 68, VW, 69);
      });
      this.drawTwinklingStars(ctx, t, 20);
      // Layered pixel pine mountains
      ctx.fillStyle = '#1B4332';
      for (let x = 0; x < VW; x += 28) {
        const h = 75 + ((x * 13) % 45);
        ctx.fillRect(x, 260 - h, 28, h + 100);
        ctx.fillRect(x + 6, 246 - h, 16, 16);
        ctx.fillRect(x + 11, 234 - h, 6, 12);
      }
      // Drifting Dalat mist
      ctx.fillStyle = 'rgba(224, 242, 254, 0.25)';
      for (let i = 0; i < 6; i++) {
        const mx = ((i * 140 + t * 16) % (VW + 120)) - 100;
        ctx.fillRect(Math.round(mx), 232 + (i % 3) * 18, 96, 10);
      }
      return;
    }

    if (theme === 'hotpot' || theme === 'birthday' || theme === 'event') {
      const bands =
        theme === 'birthday'
          ? ['#3C096C', '#5A189A', '#7B2CBF', '#9D4EDD']
          : theme === 'event'
            ? ['#240046', '#3C096C', '#5A189A', '#7209B7']
            : ['#4A1919', '#6B2424', '#8B322C', '#B85042'];
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * 90, VW, 91);
      });

      // Rising steam or festive confetti particles
      for (let i = 0; i < 24; i++) {
        const px = (i * 47 + Math.sin(t * 2 + i) * 14) % VW;
        const py =
          theme === 'hotpot'
            ? VH - ((t * 26 + i * 29) % VH)
            : (t * 36 + i * 31) % VH;
        ctx.fillStyle =
          theme === 'hotpot'
            ? 'rgba(255, 248, 238, 0.35)'
            : ['#FFD166', '#FF4D6D', '#4EA8DE', '#52B788'][i % 4];
        ctx.fillRect(Math.round(px), Math.round(py), 5, 5);
      }
      return;
    }

    if (theme === 'roadtrip') {
      const bands = ['#48CAE4', '#90E0EF', '#ADE8F4', '#CAF0F8'];
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * 62, VW, 63);
      });
      // Clouds scrolling
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 5; i++) {
        const cx = ((i * 160 - t * 18) % (VW + 80) + (VW + 80)) % (VW + 80) - 60;
        ctx.fillRect(Math.round(cx), 34 + (i % 3) * 26, 48, 14);
        ctx.fillRect(Math.round(cx) + 10, 26 + (i % 3) * 26, 28, 10);
      }
      // Rolling green hills & road
      ctx.fillStyle = '#52B788';
      ctx.fillRect(0, 230, VW, 70);
      ctx.fillStyle = '#4A4E69';
      ctx.fillRect(0, 290, VW, 70);
      ctx.fillStyle = '#FFD166';
      for (let dx = 0; dx < VW; dx += 48) {
        const shift = Math.floor(t * 90) % 48;
        ctx.fillRect(dx - shift, 322, 24, 4);
      }
      return;
    }

    // Default: 'night_sky' or 'fireworks'
    const skyBands = ['#140C29', '#231445', '#361E63', '#522B78'];
    skyBands.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, i * 74, VW, 75);
    });
    this.drawTwinklingStars(ctx, t, 26);

    // City / hills silhouette at bottom
    ctx.fillStyle = '#120A21';
    for (let bx = 0; bx < VW; bx += 32) {
      const bh = 36 + ((bx * 17) % 48);
      ctx.fillRect(bx, VH - bh, 30, bh);
    }

    if (theme === 'fireworks') {
      const bursts = [
        { cx: 110, cy: 76, color: '#FF4D6D', offset: 0 },
        { cx: 520, cy: 68, color: '#FFD166', offset: 0.7 },
        { cx: 340, cy: 52, color: '#4EA8DE', offset: 1.4 }
      ];
      for (const b of bursts) {
        const cycle = (t + b.offset) % 2.1;
        if (cycle < 1.2) {
          const radius = cycle * 42;
          ctx.fillStyle = b.color;
          for (let k = 0; k < 12; k++) {
            const ang = (Math.PI * 2 * k) / 12;
            const fx = Math.round(b.cx + Math.cos(ang) * radius);
            const fy = Math.round(b.cy + Math.sin(ang) * radius + cycle * 10);
            ctx.fillRect(fx, fy, 4, 4);
          }
        }
      }
    }
  }

  drawTwinklingStars(ctx, t, count) {
    for (let i = 0; i < count; i++) {
      const sx = (i * 83 + 19) % (VW - 12);
      const sy = (i * 41 + 11) % 190;
      const blink = Math.sin(t * 3 + i * 1.7) > 0.2;
      ctx.fillStyle = blink ? '#FFF3C4' : '#B8A9C9';
      ctx.fillRect(sx, sy, blink ? 3 : 2, blink ? 3 : 2);
    }
  }

  wrapText(ctx, text, maxWidth) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let current = '';
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
    return lines;
  }
}
