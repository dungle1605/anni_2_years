import {
  PLAYER_META,
  GOAL_PROGRESS,
  TOTAL_MEMORIES,
  createGameState,
  getCurrentPlayer,
  getBoardCoordForToken,
  rollDice,
  moveToken,
  chooseBestBotToken
} from './ludo-engine.js';
import { PixelBoardRenderer, BOARD_PX } from './pixel-renderer.js';
import { PixelAudio } from './pixel-audio.js';
import { MemoryStore } from './memory-store.js';
import { buildClipTimeline, getSegmentAtTime } from './clip-director.js';
import { PixelClipRenderer, CLIP_W, CLIP_H } from './clip-renderer.js';

const SPRITE_OPTIONS = [
  { value: 'heart', label: '❤️ Tim Pixel' },
  { value: 'bear', label: '🧸 Gấu Bông' },
  { value: 'cat', label: '🐱 Mèo Con' },
  { value: 'crown', label: '👑 Vương Miện' }
];

const DEFAULT_PLAYER_PRESETS = {
  '2p_couple': [
    { color: 'red', name: 'Anh', isBot: false, sprite: 'heart' },
    { color: 'yellow', name: 'Em', isBot: false, sprite: 'bear' }
  ],
  '2p_bot': [
    { color: 'red', name: 'Tụi Mình', isBot: false, sprite: 'heart' },
    { color: 'yellow', name: 'Bot Tình Yêu', isBot: true, sprite: 'cat' }
  ],
  '4p_party': [
    { color: 'red', name: 'Anh', isBot: false, sprite: 'heart' },
    { color: 'green', name: 'Bạn 1', isBot: false, sprite: 'cat' },
    { color: 'yellow', name: 'Em', isBot: false, sprite: 'bear' },
    { color: 'blue', name: 'Bạn 2', isBot: false, sprite: 'crown' }
  ]
};

class AnniversaryLudoApp {
  constructor() {
    this.clipCanvas = document.getElementById('clipCanvas');
    this.clipRenderer = new PixelClipRenderer(this.clipCanvas);

    this.ludoCanvas = document.getElementById('ludoCanvas');
    this.boardRenderer = new PixelBoardRenderer(this.ludoCanvas);

    this.audio = new PixelAudio();
    this.memoryStore = new MemoryStore();

    this.activeView = 'clip'; // 'clip' | 'ludo'
    this.isAdminMode = new URLSearchParams(window.location.search).get('admin') === '1';

    // Clip playback state
    this.timeline = null;
    this.clipPlaying = false;
    this.clipTime = 0;
    this.clipSpeed = 1;
    this.lastFrameTs = null;
    this.lastSegmentIndex = -1;
    this.lastHopStep = -1;
    this.lastDiceTriggered = false;
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.isRecording = false;

    // Interactive Ludo state
    this.state = createGameState({
      players: DEFAULT_PLAYER_PRESETS['2p_couple'],
      ruleset: 'cozy'
    });
    this.isAnimating = false;
    this.activePolaroidIndex = 1;
    this.activePolaroidSubIndex = 0;
    this.rafId = null;
    this.toastTimer = null;
    this.botTimer = null;
    this.pageHidden = false;

    this.bindElements();
    this.bindEvents();
  }

  bindElements() {
    this.elHeaderTitle = document.getElementById('headerTitle');
    this.elHeaderSubtitle = document.getElementById('headerSubtitle');
    this.elBtnMusic = document.getElementById('btnMusic');
    this.elBtnSfx = document.getElementById('btnSfx');
    this.elBtnManagePhotos = document.getElementById('btnManagePhotos');

    // Mode tabs & views
    this.elTabClip = document.getElementById('tabClipMode');
    this.elTabLudo = document.getElementById('tabLudoMode');
    this.elClipView = document.getElementById('clipView');
    this.elLudoView = document.getElementById('ludoView');

    // Clip controls
    this.elClipOverlay = document.getElementById('clipStartOverlay');
    this.elBtnStartHero = document.getElementById('btnStartClipHero');
    this.elBtnPlayPause = document.getElementById('btnClipPlayPause');
    this.elBtnRestart = document.getElementById('btnClipRestart');
    this.elBtnSpeed = document.getElementById('btnClipSpeed');
    this.elBtnPixelFilter = document.getElementById('btnClipPixelFilter');
    this.elBtnRecord = document.getElementById('btnRecordClip');
    this.elScrubber = document.getElementById('clipScrubber');
    this.elTimeLabel = document.getElementById('clipTimeLabel');
    this.elChapterStrip = document.getElementById('chapterStrip');
    this.elClipToast = document.getElementById('clipToast');

    // Ludo controls
    this.elTurnBadge = document.getElementById('turnBadge');
    this.elDiceBox = document.getElementById('pixelDice');
    this.elDiceFace = this.elDiceBox.querySelector('.dice-face');
    this.elBtnRoll = document.getElementById('btnRoll');
    this.elActionHint = document.getElementById('actionHint');
    this.elPlayerCards = document.getElementById('playerCards');
    this.elAlbumGrid = document.getElementById('albumGrid');
    this.elAlbumProgress = document.getElementById('albumProgressText');
    this.elBoardToast = document.getElementById('boardToast');
    this.elBtnOpenVictory = document.getElementById('btnOpenVictory');

    if (this.isAdminMode && this.elBtnManagePhotos) {
      this.elBtnManagePhotos.classList.remove('hidden');
    }
  }

  async init() {
    await this.memoryStore.init();
    this.applyHeaderConfig();
    this.rebuildTimeline();
    this.renderSetupPlayers('2p_couple');
    this.refreshAllUI();
    this.startLoop();
  }

  rebuildTimeline() {
    this.timeline = buildClipTimeline(this.memoryStore.memories, this.memoryStore.config);
    this.elScrubber.max = String(this.timeline.totalDuration.toFixed(2));
    this.renderChapterStrip();
    this.updateClipHud(0);
  }

  renderChapterStrip() {
    this.elChapterStrip.innerHTML = '';
    for (const ch of this.timeline.chapters) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chapter-chip';
      btn.dataset.chapter = String(ch.chapterIndex);
      btn.textContent =
        ch.chapterIndex === 0 || ch.chapterIndex === TOTAL_MEMORIES + 1
          ? ch.title
          : `${ch.chapterIndex}. ${ch.title.split('•')[0].trim()}`;
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.playClick();
        this.elClipOverlay.classList.add('hidden');
        this.seekClip(ch.startTime);
        this.setClipPlaying(true);
      });
      this.elChapterStrip.appendChild(btn);
    }
  }

  applyHeaderConfig() {
    this.elHeaderTitle.textContent = this.memoryStore.config.title;
    this.elHeaderSubtitle.textContent = this.memoryStore.config.subtitle;
  }

  startLoop() {
    const tick = (now) => {
      if (!this.pageHidden) {
        if (this.activeView === 'clip' && this.timeline) {
          if (this.clipPlaying) {
            if (this.lastFrameTs !== null) {
              const dt = Math.min(0.1, (now - this.lastFrameTs) / 1000) * this.clipSpeed;
              this.clipTime += dt;
              if (this.clipTime >= this.timeline.totalDuration) {
                this.clipTime = this.timeline.totalDuration;
                this.setClipPlaying(false);
                if (this.isRecording) {
                  this.stopClipRecording();
                }
              }
            }
          }
          this.lastFrameTs = now;
          const frameInfo = getSegmentAtTime(this.timeline, this.clipTime);
          this.syncClipAudioCues(frameInfo);
          this.clipRenderer.render(frameInfo, this.memoryStore.memories, now / 1000);
          this.updateClipHud(frameInfo.segment.chapterIndex);
        } else if (this.activeView === 'ludo') {
          this.boardRenderer.render(this.state, now);
        }
      } else {
        this.lastFrameTs = now;
      }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  syncClipAudioCues(frameInfo) {
    if (!this.clipPlaying) return;
    const { segment, segmentIndex, localProgress } = frameInfo;

    if (segmentIndex !== this.lastSegmentIndex) {
      this.lastSegmentIndex = segmentIndex;
      this.lastHopStep = -1;
      this.lastDiceTriggered = false;

      if (segment.type === 'ludo_turn') {
        this.audio.playDiceTick(0);
      } else if (segment.type === 'photo_scene') {
        this.audio.playShutter();
      } else if (segment.type === 'finale') {
        this.audio.playVictory();
      }
    }

    if (segment.type === 'ludo_turn') {
      if (localProgress >= 0.3 && !this.lastDiceTriggered) {
        this.lastDiceTriggered = true;
        this.audio.playDiceLand(segment.diceValue);
      }
      if (localProgress >= 0.3 && localProgress < 0.9) {
        const hops = Math.max(1, segment.hopCoords.length - 1);
        const step = Math.floor(((localProgress - 0.3) / 0.6) * hops);
        if (step > this.lastHopStep && step < hops) {
          this.lastHopStep = step;
          this.audio.playHop(step);
        }
      }
    }
  }

  updateClipHud(activeChapterIndex) {
    if (!this.timeline) return;
    this.elScrubber.value = String(this.clipTime.toFixed(2));
    this.elTimeLabel.textContent = `${formatTime(this.clipTime)} / ${formatTime(
      this.timeline.totalDuration
    )}`;

    this.elChapterStrip.querySelectorAll('.chapter-chip').forEach((chip) => {
      const idx = Number(chip.dataset.chapter);
      chip.classList.toggle('active', idx === activeChapterIndex);
    });
  }

  setClipPlaying(playing) {
    this.clipPlaying = Boolean(playing);
    this.lastFrameTs = performance.now();
    this.elBtnPlayPause.textContent = this.clipPlaying ? '⏸ Tạm dừng' : '▶ Phát';
    if (this.clipPlaying) {
      this.elClipOverlay.classList.add('hidden');
      this.audio.unlock();
    }
  }

  seekClip(timeSec) {
    if (!this.timeline) return;
    this.clipTime = Math.max(0, Math.min(this.timeline.totalDuration, timeSec));
    const frameInfo = getSegmentAtTime(this.timeline, this.clipTime);
    this.lastSegmentIndex = frameInfo.segmentIndex;
    this.lastHopStep = -1;
    this.lastDiceTriggered = frameInfo.localProgress >= 0.3;
    this.updateClipHud(frameInfo.segment.chapterIndex);
  }

  switchView(view) {
    this.activeView = view;
    const isClip = view === 'clip';
    this.elClipView.classList.toggle('hidden', !isClip);
    this.elLudoView.classList.toggle('hidden', isClip);

    this.elTabClip.className = `pixel-btn ${isClip ? 'btn-rose' : 'btn-cream'}`;
    this.elTabLudo.className = `pixel-btn ${!isClip ? 'btn-rose' : 'btn-cream'}`;
    this.elTabClip.setAttribute('aria-selected', String(isClip));
    this.elTabLudo.setAttribute('aria-selected', String(!isClip));

    if (!isClip) {
      this.setClipPlaying(false);
      this.refreshAllUI();
    }
  }

  bindEvents() {
    document.addEventListener('visibilitychange', () => {
      this.pageHidden = document.hidden;
    });

    this.elTabClip.addEventListener('click', () => {
      this.audio.playClick();
      this.switchView('clip');
    });

    this.elTabLudo.addEventListener('click', () => {
      this.audio.playClick();
      this.switchView('ludo');
    });

    this.elBtnMusic.addEventListener('click', () => {
      this.audio.unlock();
      const next = !this.audio.musicEnabled;
      this.audio.setMusicEnabled(next);
      this.elBtnMusic.textContent = `🎵 Nhạc: ${next ? 'BẬT' : 'TẮT'}`;
    });

    this.elBtnSfx.addEventListener('click', () => {
      this.audio.unlock();
      const next = !this.audio.sfxEnabled;
      this.audio.setSfxEnabled(next);
      this.elBtnSfx.textContent = `🔊 SFX: ${next ? 'BẬT' : 'TẮT'}`;
    });

    // Clip transport controls
    this.elBtnStartHero.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playMemoryUnlock();
      if (this.clipTime >= this.timeline.totalDuration - 0.1) {
        this.seekClip(0);
      }
      this.setClipPlaying(true);
    });

    this.elBtnPlayPause.addEventListener('click', () => {
      this.audio.unlock();
      if (!this.clipPlaying && this.clipTime >= this.timeline.totalDuration - 0.1) {
        this.seekClip(0);
      }
      this.setClipPlaying(!this.clipPlaying);
    });

    this.elBtnRestart.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playClick();
      this.seekClip(0);
      this.setClipPlaying(true);
    });

    this.elBtnSpeed.addEventListener('click', () => {
      this.audio.playClick();
      const speeds = [1, 0.75, 1.5];
      const nextIdx = (speeds.indexOf(this.clipSpeed) + 1) % speeds.length;
      this.clipSpeed = speeds[nextIdx];
      this.elBtnSpeed.textContent = `⏩ ${this.clipSpeed}x`;
    });

    this.elBtnPixelFilter.addEventListener('click', () => {
      this.audio.playClick();
      const next = !this.clipRenderer.pixelizePhotos;
      this.clipRenderer.setPixelizePhotos(next);
      this.elBtnPixelFilter.textContent = `🎨 Ảnh Pixel: ${next ? 'BẬT' : 'TẮT'}`;
      this.elBtnPixelFilter.className = `pixel-btn ${next ? 'btn-gold' : 'btn-cream'} btn-sm`;
    });

    this.elScrubber.addEventListener('input', (e) => {
      this.elClipOverlay.classList.add('hidden');
      this.seekClip(Number(e.target.value));
    });

    this.elBtnRecord.addEventListener('click', () => {
      if (this.isRecording) {
        this.stopClipRecording();
      } else {
        this.startClipRecording();
      }
    });

    // Click any chapter card in the Finale recap collage to jump directly to it
    this.clipCanvas.addEventListener('click', (e) => {
      if (this.activeView !== 'clip' || !this.timeline) return;
      const frame = getSegmentAtTime(this.timeline, this.clipTime);
      if (frame.segment.type !== 'finale') return;
      const rect = this.clipCanvas.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / rect.width) * CLIP_W;
      const cy = ((e.clientY - rect.top) / rect.height) * CLIP_H;
      const chapterIdx = this.clipRenderer.hitTestFinaleChapter(cx, cy);
      if (chapterIdx !== null) {
        const ch = this.timeline.chapters.find((c) => c.chapterIndex === chapterIdx);
        if (ch) {
          this.audio.unlock();
          this.audio.playClick();
          this.seekClip(ch.startTime);
          this.setClipPlaying(true);
        }
      }
    });

    // Interactive Ludo events
    this.elBtnRoll.addEventListener('click', () => this.handleRollClick());

    this.ludoCanvas.addEventListener('click', (e) => {
      if (this.isAnimating || this.activeView !== 'ludo') return;
      const rect = this.ludoCanvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * BOARD_PX;
      const y = ((e.clientY - rect.top) / rect.height) * BOARD_PX;
      const hit = this.boardRenderer.hitTest(x, y, this.state);
      if (!hit) return;

      if (hit.type === 'token') {
        const current = getCurrentPlayer(this.state);
        if (!current.isBot && hit.token.color === current.color) {
          this.handleTokenMove(hit.token.index);
        }
      } else if (hit.type === 'memory') {
        this.audio.playClick();
        this.openMemoryModal(hit.memoryIndex, false);
      }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;

      if (e.key === 'Escape') {
        this.closeAllModals();
        this.scheduleBotTurnIfNeeded();
        return;
      }

      if (this.hasOpenModal()) return;

      if (this.activeView === 'clip') {
        if (e.code === 'Space') {
          e.preventDefault();
          this.elBtnPlayPause.click();
        }
        return;
      }

      if (this.isAnimating) return;
      const current = getCurrentPlayer(this.state);
      if (current.isBot) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (this.state.phase === 'await_roll') {
          this.handleRollClick();
        } else if (
          this.state.phase === 'await_move' &&
          this.state.validTokenIndices.length === 1
        ) {
          this.handleTokenMove(this.state.validTokenIndices[0]);
        }
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (
          this.state.phase === 'await_move' &&
          this.state.validTokenIndices.includes(idx)
        ) {
          this.handleTokenMove(idx);
        }
      }
    });

    this.elBtnOpenVictory.addEventListener('click', () => {
      this.audio.playClick();
      if (this.state.phase === 'finished') {
        document.getElementById('victoryModal').classList.remove('hidden');
      }
    });

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        const targetId = btn.getAttribute('data-close');
        document.getElementById(targetId).classList.add('hidden');
        if (targetId === 'memoryModal') {
          this.scheduleBotTurnIfNeeded();
        }
      });
    });

    document.getElementById('btnNewGame').addEventListener('click', () => {
      this.audio.playClick();
      document.getElementById('setupModal').classList.remove('hidden');
    });

    document.getElementById('setupMode').addEventListener('change', (e) => {
      this.renderSetupPlayers(e.target.value);
    });

    document.getElementById('btnStartConfiguredGame').addEventListener('click', () => {
      this.audio.playClick();
      this.startNewConfiguredGame();
    });

    document.getElementById('btnPrevMemory').addEventListener('click', () => {
      this.audio.playClick();
      const list = this.getViewableMemoryIndices();
      if (list.length <= 1) return;
      const pos = list.indexOf(this.activePolaroidIndex);
      const prev = pos <= 0 ? list[list.length - 1] : list[pos - 1];
      this.openMemoryModal(prev, false);
    });

    document.getElementById('btnNextMemory').addEventListener('click', () => {
      this.audio.playClick();
      const list = this.getViewableMemoryIndices();
      if (list.length <= 1) return;
      const pos = list.indexOf(this.activePolaroidIndex);
      const next = pos === -1 || pos >= list.length - 1 ? list[0] : list[pos + 1];
      this.openMemoryModal(next, false);
    });

    document.getElementById('btnSubPrev').addEventListener('click', () => {
      this.audio.playClick();
      this.stepSubPhoto(-1);
    });

    document.getElementById('btnSubNext').addEventListener('click', () => {
      this.audio.playClick();
      this.stepSubPhoto(1);
    });

    if (this.elBtnManagePhotos) {
      this.elBtnManagePhotos.addEventListener('click', () => {
        this.audio.playClick();
        this.openManagerModal();
      });
    }

    document.getElementById('btnSaveManager').addEventListener('click', () => {
      this.audio.playClick();
      this.saveManagerEdits();
    });

    document.getElementById('btnExportJson').addEventListener('click', () => {
      this.audio.playClick();
      this.downloadMemoriesConfigFile();
    });

    const bulkInput = document.getElementById('bulkFileInput');
    bulkInput.addEventListener('change', (e) => {
      if (e.target.files?.length) {
        this.handleBulkFiles(e.target.files);
        e.target.value = '';
      }
    });

    const dropzone = document.getElementById('bulkDropzone');
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    });
    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('drag-over');
    });
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
      if (e.dataTransfer?.files?.length) {
        this.handleBulkFiles(e.dataTransfer.files);
      }
    });

    document.getElementById('btnReplayFromVictory').addEventListener('click', () => {
      this.audio.playClick();
      document.getElementById('victoryModal').classList.add('hidden');
      document.getElementById('setupModal').classList.remove('hidden');
    });
  }

  startClipRecording() {
    if (typeof MediaRecorder === 'undefined' || !this.clipCanvas.captureStream) {
      this.showClipToast('Trình duyệt hiện tại không hỗ trợ quay video WebM trực tiếp.');
      return;
    }

    this.audio.unlock();
    const videoStream = this.clipCanvas.captureStream(30);
    const audioStream = this.audio.getRecordingStream();
    const tracks = [...videoStream.getVideoTracks()];
    if (audioStream) {
      tracks.push(...audioStream.getAudioTracks());
    }
    const combined = new MediaStream(tracks);

    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm'
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    this.recordedChunks = [];
    this.mediaRecorder = mimeType
      ? new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 4_500_000 })
      : new MediaRecorder(combined);

    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.recordedChunks.push(e.data);
    };
    this.mediaRecorder.onstop = () => {
      const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'KyNiem_2Nam_PixelLudo.webm';
      a.click();
      URL.revokeObjectURL(url);
      this.isRecording = false;
      this.elBtnRecord.textContent = '📹 Xuất Video';
      this.elBtnRecord.className = 'pixel-btn btn-gold btn-sm';
      this.showClipToast('✓ Đã xuất xong file video KyNiem_2Nam_PixelLudo.webm!');
    };

    this.isRecording = true;
    this.elBtnRecord.textContent = '⏹ Dừng & Lưu';
    this.elBtnRecord.className = 'pixel-btn btn-rose btn-sm';
    this.seekClip(0);
    this.setClipPlaying(true);
    this.mediaRecorder.start(250);
    this.showClipToast('🔴 Đang quay clip từ đầu đến cuối — giữ tab mở nhé!');
  }

  stopClipRecording() {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
  }

  showClipToast(msg, duration = 2800) {
    this.elClipToast.textContent = msg;
    this.elClipToast.classList.remove('hidden');
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.elClipToast.classList.add('hidden');
    }, duration);
  }

  hasOpenModal() {
    return Array.from(document.querySelectorAll('.modal-backdrop')).some(
      (m) => !m.classList.contains('hidden')
    );
  }

  closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
  }

  showToast(msg, duration = 2400) {
    this.elBoardToast.textContent = msg;
    this.elBoardToast.classList.remove('hidden');
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.elBoardToast.classList.add('hidden');
    }, duration);
  }

  async handleRollClick() {
    if (this.isAnimating || this.state.phase !== 'await_roll') return;
    const current = getCurrentPlayer(this.state);
    if (current.isBot) return;
    await this.performRollFlow();
  }

  async performRollFlow() {
    if (this.isAnimating || this.state.phase !== 'await_roll') return;
    this.isAnimating = true;
    this.elBtnRoll.disabled = true;
    this.audio.unlock();

    this.elDiceBox.classList.add('rolling');
    for (let i = 0; i < 7; i++) {
      this.elDiceFace.setAttribute('data-val', String(((i * 2 + Math.floor(Math.random() * 6)) % 6) + 1));
      this.audio.playDiceTick(i);
      await wait(65);
    }
    this.elDiceBox.classList.remove('rolling');

    const res = rollDice(this.state);
    this.elDiceFace.setAttribute('data-val', String(res.diceValue));
    this.audio.playDiceLand(res.diceValue);

    if (res.forfeitedThreeSixes) {
      this.showToast('3 lần ra 6 liên tiếp! Nhường lượt cho đối phương nhé 😅');
      this.isAnimating = false;
      this.refreshAllUI();
      this.scheduleBotTurnIfNeeded();
      return;
    }

    if (res.noValidMoves) {
      const ruleTip =
        this.state.ruleset === 'cozy' ? 'cần 1 hoặc 6 để ra quân' : 'cần 6 để ra quân';
      this.showToast(`Tung được ${res.diceValue} — chưa có quân đi được (${ruleTip}).`);
      this.isAnimating = false;
      this.refreshAllUI();
      this.scheduleBotTurnIfNeeded();
      return;
    }

    this.isAnimating = false;
    this.refreshAllUI();

    const active = getCurrentPlayer(this.state);
    if (active.isBot) {
      await wait(420);
      const botPick = chooseBestBotToken(this.state);
      if (botPick !== null) {
        await this.handleTokenMove(botPick);
      }
    } else if (res.validTokenIndices.length === 1) {
      this.elActionHint.textContent = `Ra ${res.diceValue}! Nhấn vào quân phát sáng (hoặc phím Space / ${res.validTokenIndices[0] + 1}).`;
    }
  }

  async handleTokenMove(tokenIndex) {
    if (this.isAnimating || this.state.phase !== 'await_move') return;
    if (!this.state.validTokenIndices.includes(tokenIndex)) return;

    this.isAnimating = true;
    const player = getCurrentPlayer(this.state);
    const tokenSnapshot = { ...player.tokens[tokenIndex] };
    const result = moveToken(this.state, tokenIndex);

    let prevCoord = getBoardCoordForToken(tokenSnapshot);
    for (let i = 0; i < result.stepProgresses.length; i++) {
      const nextToken = { ...tokenSnapshot, progress: result.stepProgresses[i] };
      const nextCoord = getBoardCoordForToken(nextToken);
      this.audio.playHop(i);
      await this.animateSingleHop(player.color, tokenIndex, prevCoord, nextCoord, 145);
      prevCoord = nextCoord;
    }

    const [landR, landC] = prevCoord;
    if (result.capturedTokens.length > 0) {
      this.audio.playCapture();
      this.boardRenderer.spawnParticles(landR, landC, '#FF4D6D', 18);
      const names = result.capturedTokens.map((c) => c.playerName).join(', ');
      this.showToast(`😘 Hôn trộm quân của ${names} về chuồng! (+1 lượt)`);
    }

    if (result.reachedGoal) {
      this.audio.playGoal();
      this.boardRenderer.spawnParticles(landR, landC, '#FFD166', 24);
      this.showToast(`🎉 ${player.name} đưa 1 quân về đích 2 Năm! (+1 lượt)`);
    }

    if (result.memoryFirstUnlock && result.memoryTriggered) {
      this.audio.playMemoryUnlock();
      this.boardRenderer.spawnParticles(landR, landC, '#FF6B8B', 24);
    } else if (result.bonusTurnReason === 'rolled_six' && !result.playerWon) {
      this.showToast(`🎲 Tung được 6! ${player.name} được thêm 1 lượt!`);
    }

    this.isAnimating = false;
    this.refreshAllUI();

    if (result.playerWon) {
      this.triggerVictory(player);
      return;
    }

    if (result.memoryFirstUnlock && result.memoryTriggered) {
      this.openMemoryModal(result.memoryTriggered, true);
      return;
    }

    this.scheduleBotTurnIfNeeded();
  }

  animateSingleHop(color, tokenIndex, fromCoord, toCoord, durationMs) {
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / durationMs);
        this.boardRenderer.activeAnimation = {
          color,
          tokenIndex,
          fromCoord,
          toCoord,
          progress01: t
        };
        if (t < 1) {
          window.requestAnimationFrame(step);
        } else {
          this.boardRenderer.activeAnimation = null;
          resolve();
        }
      };
      window.requestAnimationFrame(step);
    });
  }

  scheduleBotTurnIfNeeded() {
    if (this.botTimer) {
      window.clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    if (
      this.activeView !== 'ludo' ||
      this.hasOpenModal() ||
      this.isAnimating ||
      this.state.phase === 'finished'
    ) {
      return;
    }
    const current = getCurrentPlayer(this.state);
    if (current && current.isBot && this.state.phase === 'await_roll') {
      this.botTimer = window.setTimeout(() => {
        this.performRollFlow();
      }, 600);
    }
  }

  refreshAllUI() {
    const active = getCurrentPlayer(this.state);
    const meta = PLAYER_META[active.color];

    this.elTurnBadge.textContent = `${meta.emoji} ${active.name}`;
    this.elTurnBadge.style.background = meta.light;

    this.elBtnRoll.disabled =
      this.state.phase !== 'await_roll' || active.isBot || this.isAnimating;

    if (this.state.phase === 'finished') {
      const winner = this.state.players.find((p) => p.color === this.state.winnerColor);
      this.elActionHint.textContent = `🏆 ${winner?.name || ''} đã chiến thắng!`;
    } else if (active.isBot) {
      this.elActionHint.textContent = `🤖 ${active.name} đang suy nghĩ...`;
    } else if (this.state.phase === 'await_roll') {
      this.elActionHint.textContent = `Lượt của ${active.name}: nhấn Tung xúc xắc (hoặc Space)!`;
    } else {
      const keys = this.state.validTokenIndices.map((i) => i + 1).join(', ');
      this.elActionHint.textContent = `Chọn quân đang phát sáng trên bàn cờ (hoặc phím ${keys}).`;
    }

    this.elPlayerCards.innerHTML = '';
    for (const p of this.state.players) {
      const pMeta = PLAYER_META[p.color];
      const finishedCount = p.tokens.filter((t) => t.progress === GOAL_PROGRESS).length;
      const card = document.createElement('div');
      card.className = `player-pill ${p.color === active.color && this.state.phase !== 'finished' ? 'active' : ''}`;
      card.innerHTML = `
        <span class="player-pill-name">
          <span class="player-dot" style="background:${pMeta.primary}"></span>
          ${escapeHtml(p.name)}
        </span>
        <span>${finishedCount}/4 ♥</span>
      `;
      this.elPlayerCards.appendChild(card);
    }

    this.renderAlbumGrid();
  }

  getViewableMemoryIndices() {
    if (this.state.phase === 'finished') {
      return Array.from({ length: TOTAL_MEMORIES }, (_, i) => i + 1);
    }
    return [...this.state.unlockedMemories].sort((a, b) => a - b);
  }

  renderAlbumGrid() {
    const gameCompleted = this.state.phase === 'finished';
    const unlockedSet = new Set(this.state.unlockedMemories);
    const shownCount = gameCompleted ? TOTAL_MEMORIES : unlockedSet.size;

    this.elAlbumProgress.textContent = gameCompleted
      ? `🎉 Hoàn thành! Đã mở toàn bộ ${TOTAL_MEMORIES} / ${TOTAL_MEMORIES} chương kỷ niệm`
      : `Đã mở khóa: ${shownCount} / ${TOTAL_MEMORIES} • Hoàn thành ván để mở toàn bộ`;

    this.elBtnOpenVictory.classList.toggle('hidden', !gameCompleted);
    this.elAlbumGrid.innerHTML = '';

    for (const mem of this.memoryStore.memories) {
      const isVisible = gameCompleted || unlockedSet.has(mem.index);
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = `album-tile ${isVisible ? '' : 'locked'}`;
      tile.title = isVisible
        ? `Xem #${mem.index}: ${mem.title}`
        : `Ô #${mem.index} (Đáp vào ô ♥ #${mem.index} hoặc hoàn thành ván để mở!)`;

      if (isVisible) {
        const img = document.createElement('img');
        img.className = 'album-thumb';
        img.src = this.memoryStore.getDisplayPhoto(mem.index, 0);
        img.alt = mem.title;
        tile.appendChild(img);
        tile.addEventListener('click', () => {
          this.audio.playClick();
          this.openMemoryModal(mem.index, false);
        });
      } else {
        const lock = document.createElement('div');
        lock.className = 'album-lock-icon';
        lock.textContent = '🔒';
        tile.appendChild(lock);
      }

      const num = document.createElement('span');
      num.className = 'album-num';
      const photoCount = mem.photos?.length || 1;
      num.textContent = isVisible && photoCount > 1 ? `#${mem.index} (${photoCount})` : `#${mem.index}`;
      tile.appendChild(num);

      this.elAlbumGrid.appendChild(tile);
    }
  }

  openMemoryModal(memoryIndex, isFirstUnlock = false) {
    const viewable = this.getViewableMemoryIndices();
    if (!viewable.includes(memoryIndex)) return;

    this.activePolaroidIndex = memoryIndex;
    this.activePolaroidSubIndex = 0;
    this.renderPolaroidPhoto();

    document.getElementById('btnPrevMemory').disabled = viewable.length <= 1;
    document.getElementById('btnNextMemory').disabled = viewable.length <= 1;

    const bonusBanner = document.getElementById('memoryBonusBanner');
    bonusBanner.classList.toggle('hidden', !isFirstUnlock);

    document.getElementById('memoryModal').classList.remove('hidden');
  }

  stepSubPhoto(delta) {
    const mem = this.memoryStore.getMemory(this.activePolaroidIndex);
    const total = Math.max(1, mem.photos?.length || 1);
    if (total <= 1) return;
    this.activePolaroidSubIndex = (this.activePolaroidSubIndex + delta + total) % total;
    this.renderPolaroidPhoto();
  }

  renderPolaroidPhoto() {
    const mem = this.memoryStore.getMemory(this.activePolaroidIndex);
    const photos = mem.photos || [];
    const total = Math.max(1, photos.length);
    const subIdx = Math.max(0, Math.min(total - 1, this.activePolaroidSubIndex));
    const activePhoto = photos[subIdx];

    document.getElementById('memoryTag').textContent = `CHƯƠNG #${mem.index} • ${mem.date}`;
    document.getElementById('memoryPhotoImg').src = this.memoryStore.getDisplayPhoto(mem.index, subIdx);
    document.getElementById('memoryDate').textContent = mem.date;
    document.getElementById('memoryModalTitle').textContent = mem.title;
    document.getElementById('memoryCaption').textContent = mem.caption;

    const subNav = document.getElementById('memorySubNav');
    subNav.classList.toggle('hidden', total <= 1);
    document.getElementById('memorySubCount').textContent = `Ảnh ${subIdx + 1} / ${total}`;

    const noteEl = document.getElementById('memorySubNote');
    if (activePhoto?.note) {
      noteEl.textContent = activePhoto.note;
      noteEl.classList.remove('hidden');
    } else {
      noteEl.classList.add('hidden');
    }
  }

  renderSetupPlayers(mode) {
    const container = document.getElementById('setupPlayersContainer');
    const presets = DEFAULT_PLAYER_PRESETS[mode] || DEFAULT_PLAYER_PRESETS['2p_couple'];
    container.innerHTML = '';

    presets.forEach((p, idx) => {
      const meta = PLAYER_META[p.color];
      const row = document.createElement('div');
      row.className = 'setup-player-row';
      row.dataset.color = p.color;
      row.dataset.isBot = p.isBot ? '1' : '0';

      const dot = document.createElement('span');
      dot.className = 'player-dot';
      dot.style.background = meta.primary;
      dot.style.width = '24px';
      dot.style.height = '24px';

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'pixel-input setup-name';
      nameInput.value = p.name;
      nameInput.maxLength = 16;
      nameInput.placeholder = `Tên người chơi ${idx + 1}`;

      const spriteSelect = document.createElement('select');
      spriteSelect.className = 'pixel-input setup-sprite';
      for (const opt of SPRITE_OPTIONS) {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        if (opt.value === p.sprite) o.selected = true;
        spriteSelect.appendChild(o);
      }

      row.appendChild(dot);
      row.appendChild(nameInput);
      row.appendChild(spriteSelect);
      container.appendChild(row);
    });
  }

  startNewConfiguredGame() {
    const ruleset = document.getElementById('setupRuleset').value;
    const rows = document.querySelectorAll('#setupPlayersContainer .setup-player-row');
    const players = Array.from(rows).map((row) => ({
      color: row.dataset.color,
      isBot: row.dataset.isBot === '1',
      name: row.querySelector('.setup-name').value.trim() || PLAYER_META[row.dataset.color].defaultName,
      sprite: row.querySelector('.setup-sprite').value
    }));

    this.state = createGameState({ players, ruleset });
    this.boardRenderer.invalidateStaticBoard();
    this.elDiceFace.setAttribute('data-val', '6');
    document.getElementById('setupModal').classList.add('hidden');
    this.refreshAllUI();
    this.showToast('🎲 Hành trình kỷ niệm 2 năm bắt đầu!');
  }

  openManagerModal() {
    document.getElementById('cfgTitle').value = this.memoryStore.config.title;
    document.getElementById('cfgSubtitle').value = this.memoryStore.config.subtitle;
    document.getElementById('cfgWinLetter').value = this.memoryStore.config.winLetterBody;

    const list = document.getElementById('managerList');
    list.innerHTML = '';

    for (const mem of this.memoryStore.memories) {
      const item = document.createElement('div');
      item.className = 'manager-item';
      item.dataset.index = String(mem.index);

      const thumbBox = document.createElement('div');
      thumbBox.className = 'manager-thumb-box';

      const img = document.createElement('img');
      img.src = this.memoryStore.getDisplayPhoto(mem.index);
      img.alt = mem.id;
      img.id = `mgr-img-${mem.index}`;

      const uploadLabel = document.createElement('label');
      uploadLabel.className = 'pixel-btn btn-gold btn-sm';
      uploadLabel.textContent = `Đổi #${mem.index}`;

      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'image/*';
      fileInput.hidden = true;
      fileInput.addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        await this.memoryStore.setCustomPhoto(mem.index, f);
        img.src = this.memoryStore.getDisplayPhoto(mem.index);
        this.rebuildTimeline();
        this.renderAlbumGrid();
      });
      uploadLabel.appendChild(fileInput);

      thumbBox.appendChild(img);
      thumbBox.appendChild(uploadLabel);

      if (mem.photoSource === 'uploaded') {
        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'pixel-btn btn-cream btn-sm';
        clearBtn.textContent = 'Gỡ ảnh';
        clearBtn.addEventListener('click', async () => {
          await this.memoryStore.clearCustomPhoto(mem.index);
          img.src = this.memoryStore.getDisplayPhoto(mem.index);
          this.rebuildTimeline();
          this.renderAlbumGrid();
        });
        thumbBox.appendChild(clearBtn);
      }

      const fields = document.createElement('div');
      fields.className = 'manager-fields';
      fields.innerHTML = `
        <input class="pixel-input mgr-title" type="text" value="${escapeAttr(mem.title)}" placeholder="Tiêu đề #${mem.index}" />
        <input class="pixel-input mgr-date" type="text" value="${escapeAttr(mem.date)}" placeholder="Ngày / Mốc" />
        <textarea class="pixel-input mgr-caption" rows="2" placeholder="Lời nhắn kỷ niệm...">${escapeHtml(mem.caption)}</textarea>
      `;

      item.appendChild(thumbBox);
      item.appendChild(fields);
      list.appendChild(item);
    }

    document.getElementById('managerModal').classList.remove('hidden');
  }

  async handleBulkFiles(fileList) {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;

    let slot = 1;
    for (const file of files) {
      if (slot > 15) break;
      await this.memoryStore.setCustomPhoto(slot, file);
      const imgEl = document.getElementById(`mgr-img-${slot}`);
      if (imgEl) imgEl.src = this.memoryStore.getDisplayPhoto(slot);
      slot++;
    }

    this.rebuildTimeline();
    this.renderAlbumGrid();
  }

  saveManagerEdits() {
    this.memoryStore.config.title =
      document.getElementById('cfgTitle').value.trim() || '2 Năm Bên Nhau';
    this.memoryStore.config.subtitle =
      document.getElementById('cfgSubtitle').value.trim() || '730 Ngày Kỷ Niệm • Pixel Ludo Movie';
    this.memoryStore.config.winLetterBody =
      document.getElementById('cfgWinLetter').value.trim() || this.memoryStore.config.winLetterBody;

    document.querySelectorAll('#managerList .manager-item').forEach((item) => {
      const idx = Number(item.dataset.index);
      const mem = this.memoryStore.getMemory(idx);
      mem.title = item.querySelector('.mgr-title').value.trim() || mem.title;
      mem.date = item.querySelector('.mgr-date').value.trim() || mem.date;
      mem.caption = item.querySelector('.mgr-caption').value.trim() || mem.caption;
    });

    this.memoryStore.saveMetadata();
    this.applyHeaderConfig();
    this.rebuildTimeline();
    this.renderAlbumGrid();
    document.getElementById('managerModal').classList.add('hidden');
  }

  downloadMemoriesConfigFile() {
    this.saveManagerEdits();
    const cleanMemories = this.memoryStore.memories.map(
      ({ id, index, filename, title, date, caption, sceneTheme, color }) => ({
        id,
        index,
        filename,
        date,
        title,
        caption,
        sceneTheme,
        color
      })
    );
    const content = `export const ANNIVERSARY_CONFIG = ${JSON.stringify(
      this.memoryStore.config,
      null,
      2
    )};\n\nexport const DEFAULT_MEMORIES = ${JSON.stringify(cleanMemories, null, 2)};\n`;

    const blob = new Blob([content], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'memories.js';
    a.click();
    URL.revokeObjectURL(url);
  }

  triggerVictory(winner) {
    this.audio.playVictory();
    for (let i = 0; i < 6; i++) {
      window.setTimeout(() => {
        this.boardRenderer.spawnParticles(
          4 + Math.random() * 7,
          4 + Math.random() * 7,
          ['#FF4D6D', '#FFD166', '#4EA8DE', '#52B788'][i % 4],
          22
        );
      }, i * 240);
    }

    const meta = PLAYER_META[winner.color];
    document.getElementById('victoryWinnerTag').textContent =
      `${meta.emoji} ${winner.name} đã đưa cả 4 quân về đích!`;
    document.getElementById('victoryLetter').textContent =
      this.memoryStore.config.winLetterBody;

    const gallery = document.getElementById('victoryGallery');
    gallery.innerHTML = '';
    for (const mem of this.memoryStore.memories) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'victory-thumb';
      card.innerHTML = `
        <img src="${this.memoryStore.getDisplayPhoto(mem.index)}" alt="${escapeAttr(mem.title)}" />
        <span>#${mem.index}</span>
      `;
      card.addEventListener('click', () => {
        this.openMemoryModal(mem.index, false);
      });
      gallery.appendChild(card);
    }

    document.getElementById('victoryModal').classList.remove('hidden');
  }
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function wait(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, '&quot;');
}

const app = new AnniversaryLudoApp();
app.init();
