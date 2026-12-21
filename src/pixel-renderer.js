import {
  PLAYER_META,
  TRACK_COORDS,
  START_TRACK_INDICES,
  STAR_TRACK_INDICES,
  TRACK_TO_MEMORY_INDEX,
  getBoardCoordForToken,
  getTrackIndexForProgress
} from './ludo-engine.js';

export const CELL_SIZE = 32;
export const BOARD_PX = 15 * CELL_SIZE; // 480x480 crisp pixel canvas

// 14x14 pixel-art templates for selectable couple tokens
// Legend: '.' = transparent, 'O' = dark outline, 'C' = primary color, 'L' = light highlight, 'D' = dark shade, 'W' = white, 'P' = blush pink
const SPRITE_TEMPLATES = {
  heart: [
    '..............',
    '..OOO....OOO..',
    '.OLLCO..OCCCO.',
    'OLWWCCOOCCCCCO',
    'OLWCCCCCCCCCCO',
    'OCCCCCCCCCCCCO',
    'OCCOWCCCCOWCCO',
    'OCCPCCCCCCPCCO',
    '.OCCCCCCCCCCO.',
    '..OCCCCCCCCO..',
    '...OCCCCCCOO..',
    '....OCCCCO....',
    '.....OCCO.....',
    '......OO......'
  ],
  bear: [
    '..OOO....OOO..',
    '.OCCO....OCCO.',
    '.OCLOOOOOOLCO.',
    'OOCCCCCCCCCCOO',
    'OCCCCCCCCCCCCO',
    'OCCOWCCCCOWCCO',
    'OCCCOOOOOOCCCO',
    'OCCPCOLLLOPCCO',
    '.OCCCLLLLCCCO.',
    '.OCCDDDDDDCCO.',
    '..OCCCCCCCCO..',
    '..OCCO..OCCO..',
    '..OOO....OOO..',
    '..............'
  ],
  cat: [
    '.OO........OO.',
    '.OCO......OCO.',
    '.OCCOO..OOCCO.',
    '.OCCCCCCCCCCO.',
    'OOCCCCCCCCCCOO',
    'OCCOWCCCCOWCCO',
    'OCCPCCCCCCPCCO',
    'OCCCCOLLOCCCCO',
    '.OCCCCCCCCCCO.',
    '..OCCCDDDCCO..',
    '..OCCCCCCCCO..',
    '..OCCO..OCCO..',
    '..OOO....OOO..',
    '..............'
  ],
  crown: [
    '..............',
    '.OO...OO...OO.',
    '.OLO..OLO..OLO',
    '.OCCO.OCCO.OCC',
    '.OCCCOCCCOCCCO',
    '.OCCCCCCCCCCCO',
    '.OCWCCCCCCWCCO',
    '.OCCCCCCCCCCCO',
    '.ODDDDDDDDDDDO',
    '.OLLLLLLLLLLLO',
    '.OCCCCCCCCCCCO',
    '..OOOOOOOOOOO.',
    '..............',
    '..............'
  ]
};

export class PixelBoardRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.canvas.width = BOARD_PX;
    this.canvas.height = BOARD_PX;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;

    this.particles = [];
    this.activeAnimation = null; // { color, tokenIndex, fromCoord, toCoord, progress01, scaleX, scaleY }
    this.hoveredTokenKey = null;
    this.spriteCache = new Map();
    this.staticBoardCanvas = null;
  }

  invalidateStaticBoard() {
    this.staticBoardCanvas = null;
  }

  getSpriteCanvas(spriteName, colorKey) {
    const cacheKey = `${spriteName}:${colorKey}`;
    if (this.spriteCache.has(cacheKey)) return this.spriteCache.get(cacheKey);

    const template = SPRITE_TEMPLATES[spriteName] || SPRITE_TEMPLATES.heart;
    const meta = PLAYER_META[colorKey];
    const off = document.createElement('canvas');
    off.width = 14;
    off.height = 14;
    const octx = off.getContext('2d');

    const palette = {
      O: '#2D1B2E',
      C: meta.primary,
      L: meta.light,
      D: meta.dark,
      W: '#FFFFFF',
      P: '#FFA6C1'
    };

    for (let y = 0; y < template.length; y++) {
      const row = template[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || !palette[ch]) continue;
        octx.fillStyle = palette[ch];
        octx.fillRect(x, y, 1, 1);
      }
    }

    this.spriteCache.set(cacheKey, off);
    return off;
  }

  spawnParticles(boardRow, boardCol, color, count = 12, kind = 'heart') {
    const cx = (boardCol + 0.5) * CELL_SIZE;
    const cy = (boardRow + 0.5) * CELL_SIZE;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 0.6 + Math.random() * 1.9;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.8,
        life: 1,
        decay: 0.018 + Math.random() * 0.014,
        color,
        size: Math.random() > 0.4 ? 3 : 2,
        kind
      });
    }
    if (this.particles.length > 180) {
      this.particles.splice(0, this.particles.length - 180);
    }
  }

  updateParticles() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.035;
      p.life -= p.decay;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  buildStaticBoardLayer(state) {
    const off = document.createElement('canvas');
    off.width = BOARD_PX;
    off.height = BOARD_PX;
    const ctx = off.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    // Warm pixel parchment base
    ctx.fillStyle = '#FFF6EA';
    ctx.fillRect(0, 0, BOARD_PX, BOARD_PX);

    // Draw all 52 track cells
    for (let i = 0; i < TRACK_COORDS.length; i++) {
      const [r, c] = TRACK_COORDS[i];
      const x = c * CELL_SIZE;
      const y = r * CELL_SIZE;

      let fill = '#FFFDF9';
      if (i === 0) fill = PLAYER_META.red.light;
      else if (i === 13) fill = PLAYER_META.green.light;
      else if (i === 26) fill = PLAYER_META.yellow.light;
      else if (i === 39) fill = PLAYER_META.blue.light;
      else if (STAR_TRACK_INDICES.has(i)) fill = '#FFF3C4';

      ctx.fillStyle = fill;
      ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);

      // Subtle inner pixel highlight
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(x + 2, y + 2, CELL_SIZE - 4, 2);

      // Cell border
      ctx.strokeStyle = '#6D4C5E';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, CELL_SIZE - 1, CELL_SIZE - 1);

      // Start arrows
      if (START_TRACK_INDICES.has(i)) {
        const owner =
          i === 0 ? 'red' : i === 13 ? 'green' : i === 26 ? 'yellow' : 'blue';
        this.drawPixelStartBadge(ctx, x, y, PLAYER_META[owner].primary, owner);
      } else if (STAR_TRACK_INDICES.has(i)) {
        this.drawPixelStar(ctx, x + 16, y + 16, '#F59E0B');
      }
    }

    // Draw 4 Home Stretches
    for (const color of ['red', 'green', 'yellow', 'blue']) {
      const meta = PLAYER_META[color];
      for (const [r, c] of meta.homeStretchCoords) {
        const x = c * CELL_SIZE;
        const y = r * CELL_SIZE;
        ctx.fillStyle = meta.primary;
        ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);
        ctx.fillStyle = meta.light;
        ctx.fillRect(x + 4, y + 4, CELL_SIZE - 8, CELL_SIZE - 8);
        ctx.strokeStyle = '#3D2636';
        ctx.strokeRect(x + 0.5, y + 0.5, CELL_SIZE - 1, CELL_SIZE - 1);
      }
    }

    // Draw 4 Corner Home Yards (6x6 cells)
    const yards = [
      { color: 'red', r: 0, c: 0 },
      { color: 'green', r: 0, c: 9 },
      { color: 'yellow', r: 9, c: 9 },
      { color: 'blue', r: 9, c: 0 }
    ];

    for (const yInfo of yards) {
      const meta = PLAYER_META[yInfo.color];
      const activePlayer = state.players.find((p) => p.color === yInfo.color);
      const x = yInfo.c * CELL_SIZE;
      const y = yInfo.r * CELL_SIZE;
      const size = 6 * CELL_SIZE;

      // Outer yard color
      ctx.fillStyle = activePlayer ? meta.primary : '#D8C7CE';
      ctx.fillRect(x, y, size, size);

      // Checkerboard pixel pattern on yard frame
      ctx.fillStyle = activePlayer ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.22)';
      for (let py = 0; py < 6; py++) {
        for (let px = 0; px < 6; px++) {
          if ((px + py) % 2 === 0) {
            ctx.fillRect(x + px * CELL_SIZE, y + py * CELL_SIZE, CELL_SIZE, CELL_SIZE);
          }
        }
      }

      // Inner cream yard pad (4x4)
      const padX = x + CELL_SIZE;
      const padY = y + CELL_SIZE;
      const padSize = 4 * CELL_SIZE;
      ctx.fillStyle = '#FFFDF8';
      ctx.fillRect(padX, padY, padSize, padSize);
      ctx.strokeStyle = '#2D1B2E';
      ctx.lineWidth = 2;
      ctx.strokeRect(padX + 1, padY + 1, padSize - 2, padSize - 2);

      // 4 token home cushions
      for (const [tr, tc] of meta.yardCoords) {
        const cx = (tc + 0.5) * CELL_SIZE;
        const cy = (tr + 0.5) * CELL_SIZE;
        ctx.fillStyle = activePlayer ? meta.light : '#ECE4E7';
        ctx.fillRect(cx - 12, cy - 12, 24, 24);
        ctx.strokeStyle = activePlayer ? meta.primary : '#9E8B95';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - 12, cy - 12, 24, 24);
      }

      // Outer frame border
      ctx.strokeStyle = '#2D1B2E';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);

      // Player nameplate inside bottom/top of yard
      if (activePlayer) {
        const label = activePlayer.name.slice(0, 11);
        ctx.fillStyle = '#2D1B2E';
        ctx.fillRect(padX + 14, y + 6, padSize - 28, 18);
        ctx.fillStyle = '#FFF8EE';
        ctx.font = 'bold 11px "Pixelify Sans", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + size / 2, y + 15);
      }
    }

    // Center 3x3 Home Goal
    const gx = 6 * CELL_SIZE;
    const gy = 6 * CELL_SIZE;
    const gs = 3 * CELL_SIZE;
    const cx = gx + gs / 2;
    const cy = gy + gs / 2;

    const triangles = [
      { pts: [[gx, gy], [gx, gy + gs], [cx, cy]], color: PLAYER_META.red.primary },
      { pts: [[gx, gy], [gx + gs, gy], [cx, cy]], color: PLAYER_META.green.primary },
      { pts: [[gx + gs, gy], [gx + gs, gy + gs], [cx, cy]], color: PLAYER_META.yellow.primary },
      { pts: [[gx, gy + gs], [gx + gs, gy + gs], [cx, cy]], color: PLAYER_META.blue.primary }
    ];

    for (const tri of triangles) {
      ctx.beginPath();
      ctx.moveTo(tri.pts[0][0], tri.pts[0][1]);
      ctx.lineTo(tri.pts[1][0], tri.pts[1][1]);
      ctx.lineTo(tri.pts[2][0], tri.pts[2][1]);
      ctx.closePath();
      ctx.fillStyle = tri.color;
      ctx.fill();
      ctx.strokeStyle = '#2D1B2E';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Center 2Y Anniversary Pixel Medallion
    ctx.fillStyle = '#2D1B2E';
    ctx.fillRect(cx - 18, cy - 16, 36, 32);
    ctx.fillStyle = '#FFD166';
    ctx.fillRect(cx - 16, cy - 14, 32, 28);
    ctx.fillStyle = '#2D1B2E';
    ctx.font = 'bold 11px "Pixelify Sans", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2Y♥', cx, cy + 1);

    this.staticBoardCanvas = off;
  }

  drawPixelStartBadge(ctx, x, y, color, dir) {
    ctx.fillStyle = color;
    ctx.fillRect(x + 4, y + 4, 24, 24);
    ctx.fillStyle = '#FFFFFF';
    // Simple 2px-block directional pixel arrow
    if (dir === 'red') {
      ctx.fillRect(x + 10, y + 14, 10, 4);
      ctx.fillRect(x + 16, y + 10, 4, 12);
    } else if (dir === 'green') {
      ctx.fillRect(x + 14, y + 10, 4, 10);
      ctx.fillRect(x + 10, y + 16, 12, 4);
    } else if (dir === 'yellow') {
      ctx.fillRect(x + 12, y + 14, 10, 4);
      ctx.fillRect(x + 12, y + 10, 4, 12);
    } else {
      ctx.fillRect(x + 14, y + 12, 4, 10);
      ctx.fillRect(x + 10, y + 12, 12, 4);
    }
  }

  drawPixelStar(ctx, cx, cy, color) {
    const pts = [
      [0, -8], [2, -3], [8, -3], [3, 1], [5, 7],
      [0, 3], [-5, 7], [-3, 1], [-8, -3], [-2, -3]
    ];
    ctx.beginPath();
    pts.forEach(([dx, dy], idx) => {
      if (idx === 0) ctx.moveTo(cx + dx, cy + dy);
      else ctx.lineTo(cx + dx, cy + dy);
    });
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  drawMemoryTiles(ctx, state, timeMs) {
    const pulse = Math.sin(timeMs * 0.005) > 0 ? 1 : 0;
    for (const [trackIdx, memNum] of TRACK_TO_MEMORY_INDEX.entries()) {
      const [r, c] = TRACK_COORDS[trackIdx];
      const x = c * CELL_SIZE;
      const y = r * CELL_SIZE;
      const unlocked = state.unlockedMemories.includes(memNum);

      // Memory tile background tint
      ctx.fillStyle = unlocked ? '#FFE4EC' : '#FFF0F5';
      ctx.fillRect(x + 2, y + 2, CELL_SIZE - 4, CELL_SIZE - 4);

      // Tiny pixel heart icon
      const hx = x + 16;
      const hy = y + 11 - (unlocked ? 0 : pulse);
      ctx.fillStyle = unlocked ? '#FF4D6D' : '#FF8FAB';
      // 7x6 mini pixel heart (2px blocks)
      ctx.fillRect(hx - 6, hy - 4, 4, 4);
      ctx.fillRect(hx + 2, hy - 4, 4, 4);
      ctx.fillRect(hx - 8, hy - 2, 16, 4);
      ctx.fillRect(hx - 6, hy + 2, 12, 2);
      ctx.fillRect(hx - 4, hy + 4, 8, 2);
      ctx.fillRect(hx - 2, hy + 6, 4, 2);

      // Number badge (1..15)
      ctx.fillStyle = unlocked ? '#9D174D' : '#6D4C5E';
      ctx.font = 'bold 9px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`#${memNum}`, x + 16, y + 25);
    }
  }

  /**
   * Computes pixel center & scale for every token, handling shared-tile stacking.
   */
  computeTokenDrawList(state, timeMs) {
    const groups = new Map();
    const list = [];

    for (const player of state.players) {
      for (const token of player.tokens) {
        const isAnimatingThis =
          this.activeAnimation &&
          this.activeAnimation.color === token.color &&
          this.activeAnimation.tokenIndex === token.index;

        let coord;
        let hopLift = 0;
        let squashX = 1;
        let squashY = 1;

        if (isAnimatingThis) {
          const { fromCoord, toCoord, progress01 } = this.activeAnimation;
          const ease = progress01;
          coord = [
            fromCoord[0] + (toCoord[0] - fromCoord[0]) * ease,
            fromCoord[1] + (toCoord[1] - fromCoord[1]) * ease
          ];
          hopLift = Math.sin(progress01 * Math.PI) * 10;
          if (progress01 < 0.2 || progress01 > 0.85) {
            squashX = 1.15;
            squashY = 0.86;
          } else {
            squashX = 0.92;
            squashY = 1.1;
          }
        } else {
          coord = getBoardCoordForToken(token);
        }

        const key = isAnimatingThis
          ? `anim-${token.id}`
          : `${coord[0].toFixed(2)},${coord[1].toFixed(2)}`;
        if (!groups.has(key)) groups.set(key, []);
        const entry = { player, token, coord, hopLift, squashX, squashY, isAnimatingThis };
        groups.get(key).push(entry);
        list.push(entry);
      }
    }

    const activePlayer = state.players[state.currentTurnIndex];

    // Assign sub-offsets when multiple tokens occupy the exact same tile
    for (const group of groups.values()) {
      const n = group.length;
      group.forEach((item, idx) => {
        let ox = 0;
        let oy = 0;
        let baseScale = 2.0; // 14px * 2 = 28px inside 32px cell
        if (n > 1) {
          baseScale = 1.45;
          const offsets = [
            [-6, -6],
            [6, -6],
            [-6, 6],
            [6, 6]
          ];
          const [dx, dy] = offsets[idx % offsets.length];
          ox = dx;
          oy = dy;
        }
        const isValid =
          state.phase === 'await_move' &&
          activePlayer &&
          activePlayer.color === item.token.color &&
          state.validTokenIndices.includes(item.token.index);

        const bob = isValid
          ? Math.abs(Math.sin(timeMs * 0.008 + item.token.index)) * -4
          : Math.sin(timeMs * 0.003 + item.token.index * 1.4) * 1;

        item.cx = (item.coord[1] + 0.5) * CELL_SIZE + ox;
        item.cy = (item.coord[0] + 0.5) * CELL_SIZE + oy - item.hopLift + bob;
        item.shadowCy = (item.coord[0] + 0.5) * CELL_SIZE + oy + 8;
        item.scale = baseScale;
        item.isValid = isValid;
      });
    }

    // Draw non-valid first, valid/animating on top so active tokens are unmistakable
    list.sort((a, b) => {
      if (a.isAnimatingThis !== b.isAnimatingThis) return a.isAnimatingThis ? 1 : -1;
      if (a.isValid !== b.isValid) return a.isValid ? 1 : -1;
      return 0;
    });

    return list;
  }

  render(state, timeMs = performance.now()) {
    if (!this.staticBoardCanvas) {
      this.buildStaticBoardLayer(state);
    }

    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.staticBoardCanvas, 0, 0);

    // Dynamic Memory Tiles layer
    this.drawMemoryTiles(ctx, state, timeMs);

    // Tokens layer
    const drawList = this.computeTokenDrawList(state, timeMs);
    this._lastDrawList = drawList;

    for (const item of drawList) {
      const { player, token, cx, cy, shadowCy, scale, squashX, squashY, isValid } = item;
      const w = Math.round(14 * scale * squashX);
      const h = Math.round(14 * scale * squashY);

      // Drop shadow
      ctx.fillStyle = 'rgba(45, 27, 46, 0.25)';
      ctx.fillRect(Math.round(cx - w * 0.35), Math.round(shadowCy), Math.round(w * 0.7), 4);

      // Valid move pulsing pixel halo
      if (isValid) {
        const pulseSize = Math.sin(timeMs * 0.01) > 0 ? 4 : 2;
        ctx.strokeStyle = '#FFD166';
        ctx.lineWidth = 2;
        ctx.strokeRect(
          Math.round(cx - w / 2 - pulseSize),
          Math.round(cy - h / 2 - pulseSize),
          w + pulseSize * 2,
          h + pulseSize * 2
        );
      }

      // Draw pixel sprite
      const sprite = this.getSpriteCanvas(player.sprite || 'heart', token.color);
      ctx.drawImage(sprite, Math.round(cx - w / 2), Math.round(cy - h / 2), w, h);

      // Token number 1-4 badge (handy for keyboard shortcuts 1-4!)
      if (isValid) {
        ctx.fillStyle = '#2D1B2E';
        ctx.fillRect(Math.round(cx + w / 2 - 8), Math.round(cy - h / 2 - 4), 10, 10);
        ctx.fillStyle = '#FFD166';
        ctx.font = 'bold 8px "Pixelify Sans", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(token.index + 1), Math.round(cx + w / 2 - 3), Math.round(cy - h / 2 + 1));
      }

      // Shield badge if token holds a Cozy Love Shield
      if (token.shielded) {
        ctx.fillStyle = '#FF4D6D';
        ctx.fillRect(Math.round(cx - w / 2 - 2), Math.round(cy - h / 2 - 2), 7, 7);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(Math.round(cx - w / 2), Math.round(cy - h / 2), 3, 3);
      }
    }

    // Particles layer
    this.updateParticles();
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Maps a click/tap in canvas logical coordinates (0..480) to a token or memory tile.
   */
  hitTest(canvasX, canvasY, state) {
    // 1. Check valid tokens first (top-down reverse order)
    const list = this._lastDrawList || [];
    for (let i = list.length - 1; i >= 0; i--) {
      const item = list[i];
      const half = (14 * item.scale) / 2 + 4;
      if (
        Math.abs(canvasX - item.cx) <= half &&
        Math.abs(canvasY - item.cy) <= half
      ) {
        if (item.isValid) {
          return { type: 'token', token: item.token };
        }
      }
    }

    // 2. Check if user clicked an unlocked Memory Tile to inspect its Polaroid!
    const col = Math.floor(canvasX / CELL_SIZE);
    const row = Math.floor(canvasY / CELL_SIZE);
    for (const [trackIdx, memNum] of TRACK_TO_MEMORY_INDEX.entries()) {
      const [mr, mc] = TRACK_COORDS[trackIdx];
      if (mr === row && mc === col && state.unlockedMemories.includes(memNum)) {
        return { type: 'memory', memoryIndex: memNum };
      }
    }

    return null;
  }
}
