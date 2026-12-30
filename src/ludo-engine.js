// Pure deterministic Ludo game engine with 15 Anniversary Memory Tiles (T_1..T_15).
// No DOM dependencies so it can be unit-tested directly in Node.js.

export const PLAYER_ORDER = ['red', 'green', 'yellow', 'blue'];

export const PLAYER_META = {
  red: {
    id: 'red',
    defaultName: 'Anh',
    emoji: '❤️',
    primary: '#FF5C8A',
    light: '#FFE0EA',
    dark: '#A4133C',
    startTrackIndex: 0,
    yardCoords: [
      [1.5, 1.5],
      [1.5, 3.5],
      [3.5, 1.5],
      [3.5, 3.5]
    ],
    homeStretchCoords: [
      [7, 1],
      [7, 2],
      [7, 3],
      [7, 4],
      [7, 5]
    ],
    goalCoord: [7, 6.15]
  },
  green: {
    id: 'green',
    defaultName: 'Bạn Thân 1',
    emoji: '💚',
    primary: '#38B000',
    light: '#DCFCE7',
    dark: '#006400',
    startTrackIndex: 13,
    yardCoords: [
      [1.5, 10.5],
      [1.5, 12.5],
      [3.5, 10.5],
      [3.5, 12.5]
    ],
    homeStretchCoords: [
      [1, 7],
      [2, 7],
      [3, 7],
      [4, 7],
      [5, 7]
    ],
    goalCoord: [6.15, 7]
  },
  yellow: {
    id: 'yellow',
    defaultName: 'Em',
    emoji: '💛',
    primary: '#F59E0B',
    light: '#FEF3C7',
    dark: '#92400E',
    startTrackIndex: 26,
    yardCoords: [
      [10.5, 10.5],
      [10.5, 12.5],
      [12.5, 10.5],
      [12.5, 12.5]
    ],
    homeStretchCoords: [
      [7, 13],
      [7, 12],
      [7, 11],
      [7, 10],
      [7, 9]
    ],
    goalCoord: [7, 7.85]
  },
  blue: {
    id: 'blue',
    defaultName: 'Em',
    emoji: '💙',
    primary: '#3B82F6',
    light: '#DBEAFE',
    dark: '#1E40AF',
    startTrackIndex: 39,
    yardCoords: [
      [10.5, 1.5],
      [10.5, 3.5],
      [12.5, 1.5],
      [12.5, 3.5]
    ],
    homeStretchCoords: [
      [13, 7],
      [12, 7],
      [11, 7],
      [10, 7],
      [9, 7]
    ],
    goalCoord: [7.85, 7]
  }
};

// 52 outer track cells on a 15x15 grid: [row, col]
export const TRACK_COORDS = [
  // 0..4 (Red start at 0 = [6,1])
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  // 5..10
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  // 11
  [0, 7],
  // 12..17 (Green start at 13 = [1,8])
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  // 18..23
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  // 24
  [7, 14],
  // 25..30 (Yellow start at 26 = [8,13])
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  // 31..36
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  // 37
  [14, 7],
  // 38..43 (Blue start at 39 = [13,6])
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  // 44..49
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  // 50..51
  [7, 0], [6, 0]
];

export const START_TRACK_INDICES = new Set([0, 13, 26, 39]);
export const STAR_TRACK_INDICES = new Set([8, 21, 34, 47]);
export const SAFE_TRACK_INDICES = new Set([...START_TRACK_INDICES, ...STAR_TRACK_INDICES]);

// 16 evenly-spaced Memory Tiles around the 52-cell board (4 per leg, avoiding starts & stars)
export const TOTAL_MEMORIES = 16;
export const MEMORY_TRACK_INDICES = [3, 6, 10, 12, 16, 19, 23, 25, 29, 32, 36, 38, 42, 45, 49, 51];

// Map trackIndex -> 1..15 (corresponding to T_1..T_15)
export const TRACK_TO_MEMORY_INDEX = new Map(
  MEMORY_TRACK_INDICES.map((trackIdx, i) => [trackIdx, i + 1])
);

export const GOAL_PROGRESS = 56; // -1 = yard, 0..50 = outer track, 51..55 = home stretch, 56 = goal

/**
 * Create a new Ludo game state.
 * @param {object} options
 * @param {Array<{color:string, name:string, isBot?:boolean, sprite?:string}>} [options.players]
 * @param {'cozy'|'classic'} [options.ruleset] - 'cozy' allows 1 or 6 to leave yard; 'classic' requires 6.
 */
export function createGameState(options = {}) {
  const ruleset = options.ruleset === 'classic' ? 'classic' : 'cozy';
  const playerConfigs = options.players?.length
    ? options.players
    : [
        { color: 'red', name: 'Anh', isBot: false, sprite: 'heart' },
        { color: 'yellow', name: 'Em', isBot: false, sprite: 'bear' }
      ];

  const players = playerConfigs.map((cfg) => ({
    color: cfg.color,
    name: cfg.name || PLAYER_META[cfg.color].defaultName,
    isBot: Boolean(cfg.isBot),
    sprite: cfg.sprite || 'heart',
    tokens: [0, 1, 2, 3].map((idx) => ({
      id: `${cfg.color}-${idx}`,
      color: cfg.color,
      index: idx,
      progress: -1, // -1 in yard, 0..55 on board, 56 finished
      shielded: false
    }))
  }));

  return {
    ruleset,
    players,
    currentTurnIndex: 0,
    phase: 'await_roll', // 'await_roll' | 'await_move' | 'finished'
    diceValue: null,
    consecutiveSixes: 0,
    validTokenIndices: [],
    unlockedMemories: [], // array of memory numbers 1..15
    winnerColor: null,
    turnCount: 1,
    stats: {
      rolls: 0,
      captures: 0,
      memoriesUnlocked: 0
    }
  };
}

export function getCurrentPlayer(state) {
  return state.players[state.currentTurnIndex];
}

export function getTrackIndexForProgress(color, progress) {
  if (progress < 0 || progress > 50) return null;
  const start = PLAYER_META[color].startTrackIndex;
  return (start + progress) % 52;
}

export function getBoardCoordForToken(token) {
  const meta = PLAYER_META[token.color];
  if (token.progress === -1) {
    return meta.yardCoords[token.index];
  }
  if (token.progress >= 0 && token.progress <= 50) {
    const trackIdx = getTrackIndexForProgress(token.color, token.progress);
    return TRACK_COORDS[trackIdx];
  }
  if (token.progress >= 51 && token.progress <= 55) {
    return meta.homeStretchCoords[token.progress - 51];
  }
  return meta.goalCoord;
}

/**
 * Returns the target progress for a token given a dice roll, or null if invalid.
 */
export function getTargetProgress(token, diceValue, ruleset = 'cozy') {
  if (token.progress === GOAL_PROGRESS) return null;
  if (token.progress === -1) {
    const canExit = ruleset === 'cozy' ? diceValue === 1 || diceValue === 6 : diceValue === 6;
    return canExit ? 0 : null;
  }
  const next = token.progress + diceValue;
  if (next > GOAL_PROGRESS) return null;
  return next;
}

export function getValidTokenIndices(state, diceValue) {
  const player = getCurrentPlayer(state);
  const valid = [];
  for (const token of player.tokens) {
    if (getTargetProgress(token, diceValue, state.ruleset) !== null) {
      valid.push(token.index);
    }
  }
  return valid;
}

/**
 * Roll the dice for the current player.
 * Accepts optional forcedValue (1..6) for deterministic tests.
 */
export function rollDice(state, forcedValue = null) {
  if (state.phase !== 'await_roll') {
    return { ok: false, reason: 'not_await_roll' };
  }

  const diceValue =
    forcedValue !== null ? forcedValue : Math.floor(Math.random() * 6) + 1;
  state.diceValue = diceValue;
  state.stats.rolls += 1;

  if (diceValue === 6) {
    state.consecutiveSixes += 1;
  } else {
    state.consecutiveSixes = 0;
  }

  // Three consecutive 6s forfeits the turn (classic fairness rule)
  if (state.consecutiveSixes >= 3) {
    state.consecutiveSixes = 0;
    state.validTokenIndices = [];
    const forfeitedPlayer = getCurrentPlayer(state).color;
    advanceTurn(state);
    return {
      ok: true,
      diceValue,
      forfeitedThreeSixes: true,
      forfeitedPlayer,
      validTokenIndices: []
    };
  }

  const valid = getValidTokenIndices(state, diceValue);
  state.validTokenIndices = valid;

  if (valid.length === 0) {
    advanceTurn(state);
    return {
      ok: true,
      diceValue,
      noValidMoves: true,
      validTokenIndices: []
    };
  }

  state.phase = 'await_move';
  return {
    ok: true,
    diceValue,
    noValidMoves: false,
    validTokenIndices: valid
  };
}

/**
 * Move a token by index for the current player.
 * Returns rich step/event metadata for animations, audio, and Memory Polaroid popups.
 */
export function moveToken(state, tokenIndex) {
  if (state.phase !== 'await_move') {
    return { ok: false, reason: 'not_await_move' };
  }
  if (!state.validTokenIndices.includes(tokenIndex)) {
    return { ok: false, reason: 'invalid_token' };
  }

  const player = getCurrentPlayer(state);
  const token = player.tokens[tokenIndex];
  const fromProgress = token.progress;
  const toProgress = getTargetProgress(token, state.diceValue, state.ruleset);

  // Build step-by-step path for hopping animation
  const stepProgresses = [];
  if (fromProgress === -1) {
    stepProgresses.push(0);
  } else {
    for (let p = fromProgress + 1; p <= toProgress; p++) {
      stepProgresses.push(p);
    }
  }

  token.progress = toProgress;
  // Moving strips temporary shield unless earned on this landing
  token.shielded = false;

  const landedTrackIndex = getTrackIndexForProgress(player.color, toProgress);
  const capturedTokens = [];

  // Check opponent captures on non-safe outer track squares
  if (landedTrackIndex !== null && !SAFE_TRACK_INDICES.has(landedTrackIndex)) {
    for (const otherPlayer of state.players) {
      if (otherPlayer.color === player.color) continue;
      for (const otherToken of otherPlayer.tokens) {
        const otherTrack = getTrackIndexForProgress(otherPlayer.color, otherToken.progress);
        if (otherTrack === landedTrackIndex && !otherToken.shielded) {
          otherToken.progress = -1;
          otherToken.shielded = false;
          capturedTokens.push({
            color: otherPlayer.color,
            tokenIndex: otherToken.index,
            playerName: otherPlayer.name
          });
          state.stats.captures += 1;
        }
      }
    }
  }

  // Check if landed on one of the 15 Memory Tiles (T_1..T_15)
  let memoryTriggered = null;
  let memoryFirstUnlock = false;
  if (landedTrackIndex !== null && TRACK_TO_MEMORY_INDEX.has(landedTrackIndex)) {
    const memoryIndex = TRACK_TO_MEMORY_INDEX.get(landedTrackIndex);
    memoryTriggered = memoryIndex;
    if (!state.unlockedMemories.includes(memoryIndex)) {
      state.unlockedMemories.push(memoryIndex);
      state.unlockedMemories.sort((a, b) => a - b);
      state.stats.memoriesUnlocked = state.unlockedMemories.length;
      memoryFirstUnlock = true;
      token.shielded = true; // Cozy Love Shield when discovering a new memory!
    }
  }

  const reachedGoal = toProgress === GOAL_PROGRESS;
  const playerWon = player.tokens.every((t) => t.progress === GOAL_PROGRESS);

  let bonusTurnReason = null;
  if (playerWon) {
    state.phase = 'finished';
    state.winnerColor = player.color;
    state.validTokenIndices = [];
    // Unlock all 16 album memories once the match is completed
    state.unlockedMemories = Array.from({ length: TOTAL_MEMORIES }, (_, i) => i + 1);
  } else {
    if (state.diceValue === 6) bonusTurnReason = 'rolled_six';
    else if (capturedTokens.length > 0) bonusTurnReason = 'capture';
    else if (reachedGoal) bonusTurnReason = 'reached_goal';
    else if (memoryFirstUnlock) bonusTurnReason = 'memory_unlocked';

    if (bonusTurnReason) {
      state.phase = 'await_roll';
      state.validTokenIndices = [];
    } else {
      advanceTurn(state);
    }
  }

  return {
    ok: true,
    playerColor: player.color,
    tokenIndex,
    fromProgress,
    toProgress,
    stepProgresses,
    landedTrackIndex,
    capturedTokens,
    memoryTriggered,
    memoryFirstUnlock,
    reachedGoal,
    bonusTurnReason,
    playerWon
  };
}

export function advanceTurn(state) {
  state.currentTurnIndex = (state.currentTurnIndex + 1) % state.players.length;
  state.phase = 'await_roll';
  state.diceValue = null;
  state.consecutiveSixes = 0;
  state.validTokenIndices = [];
  state.turnCount += 1;
}

/**
 * Heuristic AI pick for a bot turn so solo play feels lively and smart.
 */
export function chooseBestBotToken(state) {
  if (state.validTokenIndices.length === 0) return null;
  const player = getCurrentPlayer(state);
  let bestIdx = state.validTokenIndices[0];
  let bestScore = -Infinity;

  for (const idx of state.validTokenIndices) {
    const token = player.tokens[idx];
    const target = getTargetProgress(token, state.diceValue, state.ruleset);
    if (target === null) continue;

    let score = target * 0.4;
    if (token.progress === -1) score += 25; // Leave yard!
    if (target === GOAL_PROGRESS) score += 60; // Finish token!
    if (target >= 51) score += 20; // Safe home stretch!

    const targetTrack = getTrackIndexForProgress(player.color, target);
    if (targetTrack !== null) {
      // Bonus for capturing an opponent
      if (!SAFE_TRACK_INDICES.has(targetTrack)) {
        for (const other of state.players) {
          if (other.color === player.color) continue;
          const hits = other.tokens.some(
            (ot) => getTrackIndexForProgress(other.color, ot.progress) === targetTrack && !ot.shielded
          );
          if (hits) score += 50;
        }
      }
      // Bonus for discovering an unlocked Memory Tile!
      if (TRACK_TO_MEMORY_INDEX.has(targetTrack)) {
        const memId = TRACK_TO_MEMORY_INDEX.get(targetTrack);
        if (!state.unlockedMemories.includes(memId)) {
          score += 35;
        }
      }
      if (SAFE_TRACK_INDICES.has(targetTrack)) score += 12;
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }
  return bestIdx;
}
