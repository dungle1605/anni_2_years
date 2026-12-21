import {
  createGameState,
  rollDice,
  moveToken,
  getBoardCoordForToken,
  GOAL_PROGRESS
} from './ludo-engine.js';

/**
 * Generates a deterministic, chronological Pixel Ludo Movie timeline
 * connecting all 15 uploaded memories (T1 -> T12) with genuine Ludo rolls & hops.
 */
export function buildClipTimeline(memories, config) {
  const state = createGameState({
    players: [
      { color: 'red', name: 'Anh', isBot: false, sprite: 'heart' },
      { color: 'yellow', name: 'Em', isBot: false, sprite: 'bear' }
    ],
    ruleset: 'cozy'
  });

  const segments = [];
  let cursor = 0;

  // 0. Intro Title Card
  const introDuration = 5.5;
  segments.push({
    id: 'intro',
    chapterIndex: 0,
    type: 'intro',
    label: 'Mở đầu',
    startTime: cursor,
    endTime: cursor + introDuration,
    duration: introDuration,
    title: config.title || '2 Năm Bên Nhau',
    subtitle: config.subtitle || '730 Ngày Kỷ Niệm',
    caption:
      config.introLine ||
      'Từ một ván Ludo nhỏ xinh, tụi mình cùng lật mở 15 mảnh ghép ký ức suốt chặng đường 2 năm...',
    ludoState: cloneState(state)
  });
  cursor += introDuration;

  // Scripted Ludo turns so Red (Anh) hits #1..#8 (indices 3..25)
  // and Yellow (Em) hits #9..#15 (indices 29..49) in strict chronological order!
  const memoryMoveScript = [
    // #1..#8 unlocked by Red (Anh)
    { memoryIndex: 1, playerColor: 'red', preMoves: [{ color: 'red', token: 0, roll: 1 }], roll: 3, token: 0 },
    { memoryIndex: 2, playerColor: 'red', preMoves: [{ color: 'yellow', token: 0, roll: 1 }], roll: 3, token: 0 },
    { memoryIndex: 3, playerColor: 'red', preMoves: [], roll: 4, token: 0 },
    { memoryIndex: 4, playerColor: 'red', preMoves: [], roll: 2, token: 0 },
    { memoryIndex: 5, playerColor: 'red', preMoves: [], roll: 4, token: 0 },
    { memoryIndex: 6, playerColor: 'red', preMoves: [], roll: 3, token: 0 },
    { memoryIndex: 7, playerColor: 'red', preMoves: [], roll: 4, token: 0 },
    { memoryIndex: 8, playerColor: 'red', preMoves: [], roll: 2, token: 0 },
    // #9..#15 unlocked by Yellow (Em)
    { memoryIndex: 9, playerColor: 'yellow', preMoves: [], roll: 3, token: 0 },
    { memoryIndex: 10, playerColor: 'yellow', preMoves: [], roll: 3, token: 0 },
    { memoryIndex: 11, playerColor: 'yellow', preMoves: [], roll: 4, token: 0 },
    { memoryIndex: 12, playerColor: 'yellow', preMoves: [], roll: 2, token: 0 },
    { memoryIndex: 13, playerColor: 'yellow', preMoves: [], roll: 4, token: 0 },
    { memoryIndex: 14, playerColor: 'yellow', preMoves: [], roll: 3, token: 0 },
    { memoryIndex: 15, playerColor: 'yellow', preMoves: [], roll: 4, token: 0 }
  ];

  for (const step of memoryMoveScript) {
    // Apply any silent setup moves (e.g., spawning onto start square)
    for (const pm of step.preMoves) {
      forceTurnTo(state, pm.color);
      rollDice(state, pm.roll);
      moveToken(state, pm.token);
    }

    forceTurnTo(state, step.playerColor);
    const beforeState = cloneState(state);
    const activeTokenBefore = beforeState.players
      .find((p) => p.color === step.playerColor)
      .tokens[step.token];
    const startCoord = getBoardCoordForToken(activeTokenBefore);

    rollDice(state, step.roll);
    const moveRes = moveToken(state, step.token);
    const afterState = cloneState(state);

    const hopCoords = [startCoord];
    for (const p of moveRes.stepProgresses) {
      hopCoords.push(
        getBoardCoordForToken({
          color: step.playerColor,
          index: step.token,
          progress: p
        })
      );
    }

    const mem = memories.find((m) => m.index === step.memoryIndex) || memories[step.memoryIndex - 1];
    const ludoDuration = 2.1;
    segments.push({
      id: `ludo-${step.memoryIndex}`,
      chapterIndex: step.memoryIndex,
      type: 'ludo_turn',
      label: `#${step.memoryIndex}`,
      startTime: cursor,
      endTime: cursor + ludoDuration,
      duration: ludoDuration,
      playerColor: step.playerColor,
      tokenIndex: step.token,
      diceValue: step.roll,
      memoryIndex: step.memoryIndex,
      memory: mem,
      beforeState,
      afterState,
      hopCoords
    });
    cursor += ludoDuration;

    const photoDuration = 7.5;
    segments.push({
      id: `photo-${step.memoryIndex}`,
      chapterIndex: step.memoryIndex,
      type: 'photo_scene',
      label: mem.date,
      startTime: cursor,
      endTime: cursor + photoDuration,
      duration: photoDuration,
      playerColor: step.playerColor,
      memoryIndex: step.memoryIndex,
      memory: mem,
      ludoState: afterState
    });
    cursor += photoDuration;
  }

  // Final Goal Rush: bring Red & Yellow tokens into center 2Y goal together
  const finaleLudoDuration = 2.4;
  const preGoalState = cloneState(state);
  preGoalState.players[0].tokens.forEach((t, i) => {
    t.progress = i === 0 ? 53 : GOAL_PROGRESS;
  });
  preGoalState.players[1].tokens.forEach((t, i) => {
    t.progress = i === 0 ? 53 : GOAL_PROGRESS;
  });
  forceTurnTo(preGoalState, 'red');

  const postGoalState = cloneState(preGoalState);
  rollDice(postGoalState, 3);
  moveToken(postGoalState, 0);
  forceTurnTo(postGoalState, 'yellow');
  rollDice(postGoalState, 3);
  moveToken(postGoalState, 0);

  const redHopCoords = [53, 54, 55, 56].map((p) =>
    getBoardCoordForToken({ color: 'red', index: 0, progress: p })
  );

  segments.push({
    id: 'ludo-finale',
    chapterIndex: 16,
    type: 'ludo_turn',
    label: 'Về Đích',
    startTime: cursor,
    endTime: cursor + finaleLudoDuration,
    duration: finaleLudoDuration,
    playerColor: 'red',
    tokenIndex: 0,
    diceValue: 3,
    memoryIndex: null,
    isGoalRush: true,
    beforeState: preGoalState,
    afterState: postGoalState,
    hopCoords: redHopCoords
  });
  cursor += finaleLudoDuration;

  const finaleDuration = 14.0;
  segments.push({
    id: 'finale',
    chapterIndex: 16,
    type: 'finale',
    label: '2 Năm ♥',
    startTime: cursor,
    endTime: cursor + finaleDuration,
    duration: finaleDuration,
    title: config.winLetterTitle || 'Chúc Mừng Kỷ Niệm 2 Năm Yêu Nhau!',
    letter: config.winLetterBody || '',
    ludoState: postGoalState
  });
  cursor += finaleDuration;

  const chapters = [
    { chapterIndex: 0, title: 'Mở đầu', startTime: segments[0].startTime }
  ];
  for (let i = 1; i <= 15; i++) {
    const seg = segments.find((s) => s.id === `ludo-${i}`);
    const mem = memories[i - 1];
    chapters.push({
      chapterIndex: i,
      title: mem ? mem.date : `#${i}`,
      startTime: seg.startTime
    });
  }
  const finSeg = segments.find((s) => s.id === 'ludo-finale');
  chapters.push({
    chapterIndex: 16,
    title: '2 Năm ♥',
    startTime: finSeg.startTime
  });

  return {
    segments,
    chapters,
    totalDuration: cursor
  };
}

export function getSegmentAtTime(timeline, timeSec) {
  if (timeSec >= timeline.totalDuration) {
    const last = timeline.segments[timeline.segments.length - 1];
    return {
      segment: last,
      segmentIndex: timeline.segments.length - 1,
      localTime: last.duration,
      localProgress: 1
    };
  }
  const clamped = Math.max(0, timeSec);
  for (let i = 0; i < timeline.segments.length; i++) {
    const seg = timeline.segments[i];
    if (clamped >= seg.startTime && clamped < seg.endTime) {
      return {
        segment: seg,
        segmentIndex: i,
        localTime: clamped - seg.startTime,
        localProgress: Math.max(0, Math.min(1, (clamped - seg.startTime) / seg.duration))
      };
    }
  }
  const last = timeline.segments[timeline.segments.length - 1];
  return {
    segment: last,
    segmentIndex: timeline.segments.length - 1,
    localTime: last.duration,
    localProgress: 1
  };
}

function forceTurnTo(state, color) {
  const idx = state.players.findIndex((p) => p.color === color);
  if (idx !== -1) {
    state.currentTurnIndex = idx;
    state.phase = 'await_roll';
    state.validTokenIndices = [];
    state.consecutiveSixes = 0;
  }
}

function cloneState(obj) {
  return JSON.parse(JSON.stringify(obj));
}
