import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRACK_COORDS,
  MEMORY_TRACK_INDICES,
  START_TRACK_INDICES,
  STAR_TRACK_INDICES,
  GOAL_PROGRESS,
  createGameState,
  getCurrentPlayer,
  getTrackIndexForProgress,
  getBoardCoordForToken,
  rollDice,
  moveToken,
  chooseBestBotToken
} from '../src/ludo-engine.js';

test('board geometry: 52 outer track cells and 15 distinct memory tiles avoiding starts/stars', () => {
  assert.equal(TRACK_COORDS.length, 52);
  assert.equal(MEMORY_TRACK_INDICES.length, 15);

  const uniqueCoords = new Set(TRACK_COORDS.map(([r, c]) => `${r},${c}`));
  assert.equal(uniqueCoords.size, 52);

  for (const idx of MEMORY_TRACK_INDICES) {
    assert.equal(START_TRACK_INDICES.has(idx), false, `Memory tile ${idx} must not overlap start`);
    assert.equal(STAR_TRACK_INDICES.has(idx), false, `Memory tile ${idx} must not overlap star`);
  }
});

test('cozy vs classic ruleset: spawning from yard', () => {
  const cozy = createGameState({ ruleset: 'cozy' });
  const r1 = rollDice(cozy, 1);
  assert.equal(r1.noValidMoves, false);
  assert.deepEqual(r1.validTokenIndices, [0, 1, 2, 3]);

  const classic = createGameState({ ruleset: 'classic' });
  const r2 = rollDice(classic, 1);
  assert.equal(r2.noValidMoves, true);
  assert.equal(getCurrentPlayer(classic).color, 'yellow'); // turn advanced
});

test('memory tile discovery unlocks T_k, grants shield + bonus turn', () => {
  const state = createGameState({ ruleset: 'cozy' });
  // Spawn Red token 0 with roll 1 -> progress 0 (track 0)
  rollDice(state, 1);
  moveToken(state, 0);
  // Turn passed to yellow; advance back to red via yellow rolling 2 (no valid moves)
  rollDice(state, 2);

  // Now Red rolls 3 -> progress 0 + 3 = 3 (track 3 = Memory #1 = T_1!)
  assert.equal(getCurrentPlayer(state).color, 'red');
  rollDice(state, 3);
  const res = moveToken(state, 0);

  assert.equal(res.memoryTriggered, 1);
  assert.equal(res.memoryFirstUnlock, true);
  assert.equal(res.bonusTurnReason, 'memory_unlocked');
  assert.deepEqual(state.unlockedMemories, [1]);
  assert.equal(state.players[0].tokens[0].shielded, true);
  assert.equal(getCurrentPlayer(state).color, 'red');
});

test('capture sends opponent back to yard unless on safe tile or shielded', () => {
  const state = createGameState({ ruleset: 'cozy' });
  // Put Red token 0 at progress 27 (track 27) and Yellow token 0 at progress 1 (track 27)
  // Wait: track 27 is regular tile; Yellow starts at 26, so progress 1 is track 27!
  state.players[0].tokens[0].progress = 25; // track 25
  state.players[1].tokens[0].progress = 1; // track 27

  rollDice(state, 2); // Red moves 25 -> 27
  const res = moveToken(state, 0);
  assert.equal(res.capturedTokens.length, 1);
  assert.equal(res.capturedTokens[0].color, 'yellow');
  assert.equal(state.players[1].tokens[0].progress, -1);
  assert.equal(res.bonusTurnReason, 'capture');
});

test('safe star tile protects opponent from capture', () => {
  const state = createGameState({ ruleset: 'cozy' });
  // Track 8 is a Star safe tile
  state.players[0].tokens[0].progress = 6; // track 6
  state.players[1].tokens[0].progress = 34; // (26 + 34) % 52 = 8 (star!)
  assert.equal(getTrackIndexForProgress('yellow', 34), 8);

  rollDice(state, 2); // Red moves 6 -> 8
  const res = moveToken(state, 0);
  assert.equal(res.capturedTokens.length, 0);
  assert.equal(state.players[1].tokens[0].progress, 34);
});

test('exact roll required for goal & win condition triggers when all 4 tokens finish', () => {
  const state = createGameState({ ruleset: 'cozy' });
  state.players[0].tokens[0].progress = GOAL_PROGRESS;
  state.players[0].tokens[1].progress = GOAL_PROGRESS;
  state.players[0].tokens[2].progress = GOAL_PROGRESS;
  state.players[0].tokens[3].progress = 54; // needs exactly 2

  // Rolling 3 overshoots 54 -> no valid moves
  const overshoot = rollDice(state, 3);
  assert.equal(overshoot.noValidMoves, true);

  // Skip yellow turn
  rollDice(state, 2);

  // Red rolls 2 -> wins!
  rollDice(state, 2);
  const winRes = moveToken(state, 3);
  assert.equal(winRes.reachedGoal, true);
  assert.equal(winRes.playerWon, true);
  assert.equal(state.phase, 'finished');
  assert.equal(state.winnerColor, 'red');
  assert.equal(state.unlockedMemories.length, 15);
});

test('three consecutive sixes forfeits turn', () => {
  const state = createGameState({ ruleset: 'cozy' });
  rollDice(state, 6);
  moveToken(state, 0); // bonus turn
  rollDice(state, 6);
  moveToken(state, 0); // bonus turn
  const third = rollDice(state, 6);
  assert.equal(third.forfeitedThreeSixes, true);
  assert.equal(getCurrentPlayer(state).color, 'yellow');
});

test('bot helper chooses valid token and goal coord resolves properly', () => {
  const state = createGameState({ ruleset: 'cozy' });
  state.players[0].tokens[0].progress = 54;
  rollDice(state, 2);
  const pick = chooseBestBotToken(state);
  assert.equal(pick, 0);
  const coord = getBoardCoordForToken({ color: 'red', index: 0, progress: GOAL_PROGRESS });
  assert.deepEqual(coord, [7, 6.15]);
});
