import test from 'node:test';
import assert from 'node:assert/strict';
import { ANNIVERSARY_CONFIG, DEFAULT_MEMORIES } from '../memories.js';
import { buildClipTimeline, getSegmentAtTime } from '../src/clip-director.js';

test('clip timeline covers intro, all 15 chronological Ludo+Photo chapters, and finale', () => {
  const timeline = buildClipTimeline(DEFAULT_MEMORIES, ANNIVERSARY_CONFIG);

  assert.equal(timeline.chapters.length, 17); // Intro + 15 memories + Finale
  assert.ok(timeline.totalDuration > 90);

  // Verify every single memory 1..15 has a ludo_turn followed by photo_scene
  for (let i = 1; i <= 15; i++) {
    const ludoSeg = timeline.segments.find((s) => s.id === `ludo-${i}`);
    const photoSeg = timeline.segments.find((s) => s.id === `photo-${i}`);
    assert.ok(ludoSeg, `Missing ludo-${i}`);
    assert.ok(photoSeg, `Missing photo-${i}`);
    assert.ok(ludoSeg.hopCoords.length >= 2, `ludo-${i} should hop on the board`);
    assert.equal(photoSeg.memory.filename, DEFAULT_MEMORIES[i - 1].filename);
    assert.ok(ludoSeg.afterState.unlockedMemories.includes(i));
  }

  // Verify finale brings tokens to goal
  const finale = timeline.segments.find((s) => s.id === 'finale');
  assert.ok(finale);
  assert.equal(finale.ludoState.unlockedMemories.length, 15);
});

test('getSegmentAtTime returns valid deterministic frames across whole timeline', () => {
  const timeline = buildClipTimeline(DEFAULT_MEMORIES, ANNIVERSARY_CONFIG);
  const start = getSegmentAtTime(timeline, 0);
  assert.equal(start.segment.type, 'intro');

  const mid = getSegmentAtTime(timeline, timeline.totalDuration * 0.5);
  assert.ok(['ludo_turn', 'photo_scene'].includes(mid.segment.type));
  assert.ok(mid.localProgress >= 0 && mid.localProgress <= 1);

  const end = getSegmentAtTime(timeline, timeline.totalDuration + 10);
  assert.equal(end.segment.type, 'finale');
  assert.equal(end.localProgress, 1);
});
