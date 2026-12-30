import { PixelBoardRenderer } from './pixel-renderer.js';
import { PLAYER_META } from './ludo-engine.js';

export const CLIP_W = 1280;
export const CLIP_H = 720;
const VW = 640;
const VH = 360;
const TOTAL_CHAPTERS = 16;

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
    this.finaleTileBounds = [];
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
      ctx.fillText(`CHƯƠNG ${segment.memoryIndex}/${TOTAL_CHAPTERS} • ${segment.memory.date}`, px + 24, py + 225);
      ctx.fillStyle = '#2D1B2E';
      ctx.font = 'bold 13px "Pixelify Sans", monospace';
      ctx.fillText(segment.memory.title.slice(0, 26), px + 24, py + 248);
    }

    // Progress bar at bottom of panel
    const doneCount = segment.isGoalRush
      ? TOTAL_CHAPTERS
      : localProgress > 0.88
        ? segment.memoryIndex
        : Math.max(0, segment.memoryIndex - 1);
    ctx.fillStyle = '#6D4C5E';
    ctx.font = 'bold 11px "Pixelify Sans", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`Tiến trình kỷ niệm: ${doneCount} / ${TOTAL_CHAPTERS}`, px + pw / 2, py + 286);

    ctx.fillStyle = '#E8D5DE';
    ctx.fillRect(px + 20, py + 296, pw - 40, 8);
    ctx.fillStyle = '#FF4D6D';
    ctx.fillRect(px + 20, py + 296, Math.round(((pw - 40) * doneCount) / TOTAL_CHAPTERS), 8);
  }

  renderPhotoScene(ctx, segment, localTime, localProgress, t) {
    const mem = segment.memory;
    this.drawBackdrop(ctx, mem.sceneTheme || 'night_sky', t);

    // Multi-photo slideshow inside the chapter
    const photos = mem.photos && mem.photos.length ? mem.photos : [{ imageElement: mem.imageElement, note: '' }];
    const count = photos.length;
    const perPhotoDur = segment.duration / count;
    const subIndex = Math.min(count - 1, Math.floor(localTime / perPhotoDur));
    const subLocalTime = localTime - subIndex * perPhotoDur;
    const activePhoto = photos[subIndex] || photos[0];
    const activeImg = activePhoto.imageElement || mem.imageElement;

    // Smooth Polaroid entrance slide & subtle bounce on photo switch
    const enterP = Math.min(1, localProgress / 0.12);
    const easeOut = 1 - Math.pow(1 - enterP, 3);
    const switchPop = subLocalTime < 0.25 ? (1 - subLocalTime / 0.25) * 6 : 0;
    const slideY = (1 - easeOut) * 26 + switchPop;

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

    // Draw active photo (with pixel-mosaic reveal in first 0.55s of each photo, or full pixel filter)
    if (activeImg && activeImg.complete && activeImg.naturalWidth > 0) {
      const mosaicDone = subLocalTime >= 0.55;
      let pixelLevel = 0;
      if (this.pixelizePhotos) {
        pixelLevel = 120;
      } else if (!mosaicDone) {
        pixelLevel = Math.round(28 + (subLocalTime / 0.55) * 90);
      }
      this.drawPhotoInBox(
        ctx,
        activeImg,
        imgX,
        imgY,
        imgW,
        imgH,
        pixelLevel,
        `${mem.index}-${subIndex}`
      );
    } else {
      ctx.fillStyle = '#FFF3C4';
      ctx.font = 'bold 11px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Đang tải ảnh...', imgX + imgW / 2, imgY + imgH / 2);
    }

    ctx.strokeStyle = '#2D1B2E';
    ctx.lineWidth = 2;
    ctx.strokeRect(imgX, imgY, imgW, imgH);

    // Multi-photo counter badge top-right of photo
    if (count > 1) {
      ctx.fillStyle = 'rgba(45, 27, 46, 0.85)';
      ctx.fillRect(imgX + imgW - 46, imgY + 6, 40, 16);
      ctx.fillStyle = '#FFD166';
      ctx.font = 'bold 10px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${subIndex + 1}/${count}`, imgX + imgW - 26, imgY + 14);
    }

    // Polaroid bottom label (shows per-photo note if present, e.g. Wedding 1/2/3!)
    ctx.fillStyle = '#C9184A';
    ctx.font = 'bold 11px "Pixelify Sans", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const bottomText = activePhoto.note
      ? activePhoto.note.slice(0, 34)
      : `#${mem.index}/${TOTAL_CHAPTERS} • ${mem.date}`;
    ctx.fillText(bottomText, imgX + 2, polY + 225);

    // Right: Title Card & Animated Couple Spectators
    const infoX = 346;
    const infoY = 30 + (1 - easeOut) * 16;
    const infoW = 260;
    const infoH = 228;

    this.drawPixelPanel(ctx, infoX, infoY, infoW, infoH, 'rgba(255, 249, 242, 0.94)', '#2D1B2E', mem.color);

    // Month & Tag pill
    ctx.fillStyle = mem.color;
    ctx.fillRect(infoX + 14, infoY + 14, infoW - 28, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 11px "Pixelify Sans", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`CHƯƠNG ${mem.index} / ${TOTAL_CHAPTERS}`, infoX + infoW / 2, infoY + 26);

    // Title (wrapped cleanly)
    ctx.fillStyle = '#2D1B2E';
    ctx.font = 'bold 17px "Pixelify Sans", monospace';
    ctx.textAlign = 'center';
    const titleLines = this.wrapText(ctx, mem.title, infoW - 28);
    titleLines.slice(0, 2).forEach((line, idx) => {
      ctx.fillText(line, infoX + infoW / 2, infoY + 62 + idx * 22);
    });

    // Cute pixel couple bouncing beside a heart
    const charY = infoY + 134;
    const b1 = Math.abs(Math.sin(t * 5.2)) * 5;
    const b2 = Math.abs(Math.cos(t * 5.2)) * 5;
    ctx.drawImage(this.getChibiSprite('anh'), infoX + 64, charY - b1, 36, 42);
    ctx.drawImage(this.getChibiSprite('em'), infoX + infoW - 100, charY - b2, 36, 42);

    const heartBounce = Math.sin(t * 4) * 4;
    this.drawMiniPixelHeart(ctx, infoX + infoW / 2, charY + 12 + heartBounce, '#FF4D6D', 2);

    // Photo progress dots if multiple photos
    if (count > 1) {
      const dotW = 8;
      const gap = 5;
      const totalDotsW = count * dotW + (count - 1) * gap;
      const startDX = infoX + (infoW - totalDotsW) / 2;
      for (let d = 0; d < count; d++) {
        ctx.fillStyle = d === subIndex ? '#FF4D6D' : '#D8C7CE';
        ctx.fillRect(Math.round(startDX + d * (dotW + gap)), infoY + 190, dotW, 5);
      }
    }

    // Theme stamp
    ctx.fillStyle = '#6D4C5E';
    ctx.font = 'bold 11px "Pixelify Sans", monospace';
    ctx.fillText(mem.date, infoX + infoW / 2, infoY + 210);

    // Bottom Typewriter Subtitle Bar
    const typeProgress = Math.min(1, localTime / 2.5);
    this.drawSubtitleBar(ctx, mem.caption, typeProgress);
  }

  renderFinale(ctx, segment, memories, localTime, localProgress, t) {
    this.drawBackdrop(ctx, 'fireworks', t);
    this.finaleTileBounds = [];

    // Left Panel: Full 2-Year Anniversary Letter (zero text cut-off!)
    const leftX = 18;
    const leftY = 18;
    const leftW = 236;
    const leftH = 324;
    this.drawPixelPanel(ctx, leftX, leftY, leftW, leftH, 'rgba(255, 249, 242, 0.96)', '#2D1B2E', '#FFD166');

    ctx.fillStyle = '#C9184A';
    ctx.font = 'bold 14px "Pixelify Sans", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleLines = this.wrapText(ctx, segment.title, leftW - 24);
    titleLines.slice(0, 2).forEach((line, idx) => {
      ctx.fillText(line, leftX + leftW / 2, leftY + 26 + idx * 17);
    });

    // Divider line
    ctx.fillStyle = '#FFD166';
    ctx.fillRect(leftX + 20, leftY + 56, leftW - 40, 2);

    // Full letter body
    ctx.fillStyle = '#2D1B2E';
    ctx.font = '500 8.5px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'left';
    const letterLines = this.wrapText(ctx, segment.letter, leftW - 26);
    letterLines.slice(0, 16).forEach((line, idx) => {
      ctx.fillText(line, leftX + 13, leftY + 68 + idx * 12.5);
    });

    // Animated couple & heart at bottom of letter card
    const charY = leftY + leftH - 50;
    const b1 = Math.abs(Math.sin(t * 5)) * 4;
    const b2 = Math.abs(Math.cos(t * 5)) * 4;
    ctx.drawImage(this.getChibiSprite('anh'), leftX + 48, charY - b1, 30, 35);
    ctx.drawImage(this.getChibiSprite('em'), leftX + leftW - 78, charY - b2, 30, 35);
    this.drawMiniPixelHeart(ctx, leftX + leftW / 2, charY + 14 + Math.sin(t * 4) * 3, '#FF4D6D', 2);

    // Right Panel: 4x4 Interactive Pixel Recap Collage of all 16 Chapters
    const cols = 4;
    const thumbW = 83;
    const thumbH = 75;
    const gapX = 8;
    const gapY = 8;
    const startX = 266;
    const startY = 18;

    memories.slice(0, 16).forEach((mem, i) => {
      const revealThreshold = (i / 16) * 0.18;
      if (localProgress < revealThreshold) return;

      const r = Math.floor(i / cols);
      const c = i % cols;
      const tx = startX + c * (thumbW + gapX);
      const ty = startY + r * (thumbH + gapY);

      this.finaleTileBounds.push({ index: mem.index, x: tx, y: ty, w: thumbW, h: thumbH });

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(tx, ty, thumbW, thumbH);
      ctx.strokeStyle = '#2D1B2E';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx, ty, thumbW, thumbH);

      const photos = mem.photos?.length ? mem.photos : [{ imageElement: mem.imageElement }];
      const pIdx = Math.floor((localTime + i * 0.4) / 2.2) % photos.length;
      const chosen = photos[pIdx]?.imageElement;
      const img =
        chosen && chosen.complete && chosen.naturalWidth > 0 ? chosen : mem.imageElement;

      if (img && img.complete && img.naturalWidth > 0) {
        this.drawPhotoInBox(
          ctx,
          img,
          tx + 3,
          ty + 3,
          thumbW - 6,
          thumbH - 18,
          this.pixelizePhotos ? 56 : 0,
          `fin-${mem.index}-${pIdx}`
        );
      }
      ctx.fillStyle = '#2D1B2E';
      ctx.font = 'bold 7.5px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const shortDate = mem.date.split('•')[0].trim().slice(0, 12);
      ctx.fillText(`#${mem.index} ${shortDate}`, tx + thumbW / 2, ty + thumbH - 7);
    });
  }

  hitTestFinaleChapter(canvasX, canvasY) {
    // Convert 1280x720 canvas coords to 640x360 virtual coords
    const vx = canvasX / 2;
    const vy = canvasY / 2;
    for (const box of this.finaleTileBounds) {
      if (vx >= box.x && vx <= box.x + box.w && vy >= box.y && vy <= box.y + box.h) {
        return box.index;
      }
    }
    return null;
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
    const barW = 584;
    const barH = 68;
    const barX = (VW - barW) / 2;
    const barY = VH - barH - 10;

    ctx.fillStyle = 'rgba(30, 16, 33, 0.92)';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY, barW, barH);

    const visibleCount = Math.max(1, Math.floor(text.length * Math.min(1, progress01)));
    const shownText = text.slice(0, visibleCount);

    ctx.fillStyle = '#FFF8EE';
    ctx.font = '600 11px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const lines = this.wrapText(ctx, shownText, barW - 34).slice(0, 3);
    const lineHeight = 16;
    const blockH = (lines.length - 1) * lineHeight;
    const startY = barY + barH / 2 - blockH / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, VW / 2, startY + idx * lineHeight);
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

    if (theme === 'wedding' || theme === 'flowers') {
      const bands =
        theme === 'wedding'
          ? ['#3D152B', '#6A2347', '#A43B64', '#E57A93']
          : ['#2B4C3B', '#407958', '#68A377', '#A8D5A2'];
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * 74, VW, 75);
      });
      // Floating blossom petals & sparkles
      for (let i = 0; i < 26; i++) {
        const px = ((i * 53 + t * 20) % (VW + 20)) - 10;
        const py = ((i * 41 + t * 26) % VH);
        ctx.fillStyle = i % 3 === 0 ? '#FFD166' : '#FFE0EA';
        ctx.fillRect(Math.round(px), Math.round(py), 4, 4);
      }
      if (theme === 'flowers') {
        ctx.fillStyle = '#2D6A4F';
        ctx.fillRect(0, 290, VW, 70);
        for (let fx = 24; fx < VW; fx += 52) {
          ctx.fillStyle = '#FF6B8B';
          ctx.fillRect(fx, 280, 8, 8);
          ctx.fillStyle = '#FFD166';
          ctx.fillRect(fx + 2, 282, 4, 4);
        }
      }
      return;
    }

    if (theme === 'museum' || theme === 'ballet') {
      const bands =
        theme === 'ballet'
          ? ['#1D0B2B', '#311247', '#4B1D6B', '#6C2C91']
          : ['#2B2118', '#443426', '#5C4633', '#7A5F47'];
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * 80, VW, 81);
      });
      // Gallery or theater spotlight beams
      ctx.fillStyle = 'rgba(255, 240, 180, 0.11)';
      for (const sx of [160, 480]) {
        ctx.beginPath();
        ctx.moveTo(sx - 10, 0);
        ctx.lineTo(sx + 10, 0);
        ctx.lineTo(sx + 90, VH);
        ctx.lineTo(sx - 90, VH);
        ctx.closePath();
        ctx.fill();
      }
      if (theme === 'ballet') {
        for (let i = 0; i < 20; i++) {
          const sx = (i * 63 + Math.sin(t * 2 + i) * 14) % VW;
          const sy = (t * 24 + i * 33) % VH;
          ctx.fillStyle = i % 2 === 0 ? '#FFD166' : '#FFF8EE';
          ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3);
        }
      }
      return;
    }

    if (theme === 'metro') {
      const bands = ['#0F172A', '#1E293B', '#334155', '#475569'];
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * 65, VW, 66);
      });
      this.drawTwinklingStars(ctx, t, 18);
      // Viaduct track
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, 278, VW, 18);
      // Sliding pixel metro train
      const trainX = ((t * 95) % (VW + 220)) - 180;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(Math.round(trainX), 248, 160, 30);
      ctx.fillStyle = '#3B82F6';
      ctx.fillRect(Math.round(trainX), 268, 160, 6);
      ctx.fillStyle = '#FFD166';
      for (let w = 12; w < 148; w += 24) {
        ctx.fillRect(Math.round(trainX) + w, 254, 14, 10);
      }
      return;
    }

    if (theme === 'airport') {
      const bands = ['#1B1443', '#3E206D', '#8338EC', '#FF9F1C'];
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * 68, VW, 69);
      });
      this.drawTwinklingStars(ctx, t, 16);
      // Pixel airplane climbing across twilight sky
      const ax = ((t * 48) % (VW + 120)) - 60;
      const ay = 92 - Math.round((ax / VW) * 32);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(Math.round(ax), ay, 28, 6);
      ctx.fillRect(Math.round(ax) + 8, ay - 6, 6, 18);
      ctx.fillRect(Math.round(ax) - 4, ay - 4, 6, 4);
      // Runway lights
      ctx.fillStyle = '#0B132B';
      ctx.fillRect(0, 290, VW, 70);
      for (let lx = 20; lx < VW; lx += 44) {
        ctx.fillStyle = Math.sin(t * 5 + lx) > 0 ? '#FFD166' : '#FF4D6D';
        ctx.fillRect(lx, 316, 6, 4);
      }
      return;
    }

    if (theme === 'cafe') {
      const bands = ['#3D2314', '#5C341F', '#7C482B', '#A3653E'];
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * 80, VW, 81);
      });
      // Warm cafe string bulbs
      for (let bx = 30; bx < VW; bx += 54) {
        ctx.fillStyle = '#FFD166';
        ctx.fillRect(bx, 18 + (bx % 12), 6, 8);
      }
      // Rising coffee steam puffs
      ctx.fillStyle = 'rgba(255, 248, 238, 0.3)';
      for (let i = 0; i < 16; i++) {
        const sx = (i * 53 + Math.sin(t * 2 + i) * 10) % VW;
        const sy = VH - ((t * 24 + i * 31) % VH);
        ctx.fillRect(Math.round(sx), Math.round(sy), 5, 5);
      }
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
