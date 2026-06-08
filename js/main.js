// ============================================================
//  Main — Entry point, scheduler, start/stop,
//  rAF loop, visualizer, mute toggles.
// ============================================================

import { state } from './state.js';
import { scheduleNote, runCountdown, playSynth } from './audio.js';
import { onBarComplete, updateF3Dots, hideBpmToast, initModeSelector, initFocusSelector } from './phases.js';
import { initStatsPanel } from './stats.js';
import { initDetector, resetHitLog } from './detector.js';
import { saveRecord, initRecords } from './records.js';
import { addSessionToGlobal, initGlobalStats } from './globalStats.js';

// ============================================================
//  DOM Refs
// ============================================================
const bpmSlider  = document.getElementById('bpm-slider');
const bpmDisplay = document.getElementById('bpm-value');
const playBtn    = document.getElementById('play-btn');
const beatDots     = document.querySelectorAll('.beat-dot');
const playBeatDots = document.querySelectorAll('.play-beat-dot');
const visualizer = document.getElementById('visualizer');
const stepCells  = state.SLOT_NAMES.map(s => document.getElementById(`step-${s}`));
const stepFills  = stepCells.map(c => c.querySelector('.step-fill'));
const playStepCells = state.SLOT_NAMES.map(s => document.getElementById(`play-step-${s}`));
const playStepFills = playStepCells.map(c => c.querySelector('.step-fill'));

// Create visualizer bars
const VIZ_BAR_COUNT = 32;
for (let i = 0; i < VIZ_BAR_COUNT; i++) {
  const bar = document.createElement('div');
  bar.className = 'viz-bar';
  visualizer.appendChild(bar);
}
const vizBars = visualizer.querySelectorAll('.viz-bar');

// ============================================================
//  BPM Control
// ============================================================
bpmSlider.addEventListener('input', () => {
  state.bpm = parseInt(bpmSlider.value, 10);
  bpmDisplay.textContent = state.bpm;
});

// ============================================================
//  Play / Stop
// ============================================================
playBtn.addEventListener('click', () => {
  if (!state.audioCtx) {
    state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (state.audioCtx.state === 'suspended') {
    state.audioCtx.resume();
  }
  state.isPlaying ? stop() : start();
});

document.getElementById('play-stop-btn').addEventListener('click', () => {
  if (state.isPlaying) stop();
});

// ============================================================
//  Session Summary
// ============================================================
function showSummary() {
  const taTotal = state.p3PieTotal;
  const taPct   = taTotal ? Math.round(state.p3PieTa / taTotal * 100) : 0;
  const diTotal = state.p3HndTotal;
  const diPct   = diTotal ? Math.round(state.p3HndDi / diTotal * 100) : 0;
  const indep   = Math.round(taPct * 0.6 + diPct * 0.4);

  const avgOffset = state.hitLog.length
    ? Math.round(state.hitLog.reduce((s, h) => s + Math.abs(h.offsetMs), 0) / state.hitLog.length)
    : null;

  document.getElementById('sum-ta-pct').textContent   = `${taPct}%`;
  document.getElementById('sum-ta-count').textContent  = `${state.p3PieTa} / ${taTotal}`;
  document.getElementById('sum-di-pct').textContent   = `${diPct}%`;
  document.getElementById('sum-di-count').textContent  = `${state.p3HndDi} / ${diTotal}`;
  document.getElementById('sum-streak').textContent   = state.sessStreakMax;
  document.getElementById('sum-indep').textContent    = `${indep}%`;
  document.getElementById('sum-score').textContent    = state.score.toLocaleString();
  document.getElementById('sum-total').textContent    = state.hitLog.length;
  document.getElementById('sum-avg-offset').textContent = avgOffset !== null ? `±${avgOffset}ms` : '—';
  
  document.getElementById('summary-overlay').classList.add('visible');

  let modeLabel = state.freeMode ? 'Libre' : `Fijo (${state.bpm} BPM)`;
  if (state.focusMode === 'solo_ta') modeLabel += ' [Solo TA]';
  if (state.focusMode === 'solo_di') modeLabel += ' [Solo DI]';

  // Save the record
  saveRecord(state.score, {
    indep: indep,
    streak: state.sessStreakMax,
    mode: modeLabel,
    totalHits: state.hitLog.length
  });

  // Save to global stats
  addSessionToGlobal({
    pieTotal: taTotal,
    pieTa: state.p3PieTa,
    hndTotal: diTotal,
    hndDi: state.p3HndDi,
    maxStreak: state.sessStreakMax
  });
}

document.getElementById('summary-close-btn').addEventListener('click', () => {
  document.getElementById('summary-overlay').classList.remove('visible');
  resetHitLog();
});

function start() {
  state.isPlaying = true;
  state.currentSlot = 0;
  state.nextNoteTime = state.audioCtx.currentTime + 0.05;
  state.stepQueue.length = 0;
  playBtn.classList.add('playing');
  visualizer.classList.add('active');
  document.getElementById('config-screen').classList.remove('active');
  document.getElementById('play-screen').classList.add('active');

  if (state.freeMode) {
    state.freeBarsElapsed = 0;
    state.freeNextBpm = state.randomBpm();
    state.applyBpm(state.freeNextBpm);
    state.freeNextBpm = state.randomBpm();
    document.getElementById('stat-bars-left').textContent = state.FREE_BPM_BARS;
  } else {
    state.bpm = parseInt(bpmSlider.value, 10);
    bpmDisplay.textContent = state.bpm;
    const playBpmEl = document.getElementById('play-bpm-display');
    if (playBpmEl) playBpmEl.textContent = state.bpm;
    document.getElementById('stat-bpm').textContent = state.bpm;
  }

  runCountdown(() => {
    state.nextNoteTime = state.audioCtx.currentTime + 0.05;
    state.sessionStartTime = state.audioCtx.currentTime;
    state.barsPlayed = 0;
    scheduler();
    state.schedulerTimer = setInterval(scheduler, state.LOOKAHEAD_INTERVAL);
    rafLoop();
  });
}

function stop() {
  state.isPlaying = false;
  if (state.isCountingDown) {
    clearTimeout(state.countdownTimer);
    state.isCountingDown = false;
    document.getElementById('countdown-overlay').classList.remove('active');
  }
  clearInterval(state.schedulerTimer);
  state.schedulerTimer = null;
  if (state.rafId) { cancelAnimationFrame(state.rafId); state.rafId = null; }
  state.stepQueue.length = 0;
  playBtn.classList.remove('playing');
  visualizer.classList.remove('active');
  document.getElementById('config-screen').classList.add('active');
  document.getElementById('play-screen').classList.remove('active');
  beatDots.forEach(d => d.classList.remove('active'));
  playBeatDots.forEach(d => d.classList.remove('active'));
  vizBars.forEach(b => b.style.height = '4px');
  stepCells.forEach(c => { c.classList.remove('active', 'past'); });
  stepFills.forEach(f => { f.style.width = '0%'; });
  playStepCells.forEach(c => { c.classList.remove('active', 'past'); });
  playStepFills.forEach(f => { f.style.width = '0%'; });
  prevActiveStep = -1;
  state.curBarPieTotal = 0; state.curBarPieTa  = 0;
  state.curBarHndTotal = 0; state.curBarHndDi  = 0;
  state.barHistory.length = 0;
  updateF3Dots();
  state.freeBarsElapsed = 0;
  state.freeNextBpm = null;
  hideBpmToast();

  // Show session summary before returning to config
  showSummary();
}

// ============================================================
//  Lookahead Scheduler
// ============================================================
function scheduler() {
  while (state.nextNoteTime < state.audioCtx.currentTime + state.SCHEDULE_AHEAD_TIME) {
    scheduleNote(state.currentSlot, state.nextNoteTime);
    scheduleVisual(state.currentSlot, state.nextNoteTime);
    const sixteenthDur = 60.0 / state.bpm / state.SLOTS_PER_BEAT;
    state.stepQueue.push({
      slot: state.currentSlot,
      slotInBeat: state.currentSlot % state.SLOTS_PER_BEAT,
      beatIndex: Math.floor(state.currentSlot / state.SLOTS_PER_BEAT),
      startTime: state.nextNoteTime,
      endTime: state.nextNoteTime + sixteenthDur
    });
    advanceSlot();
  }
}

function advanceSlot() {
  const sixteenthDuration = 60.0 / state.bpm / state.SLOTS_PER_BEAT;
  state.nextNoteTime += sixteenthDuration;
  state.currentSlot = (state.currentSlot + 1) % (state.BEATS_PER_BAR * state.SLOTS_PER_BEAT);
}

// ============================================================
//  Visual Feedback
// ============================================================
function scheduleVisual(slot, time) {
  const delay = Math.max(0, (time - state.audioCtx.currentTime) * 1000);
  setTimeout(() => {
    if (!state.isPlaying) return;

    const slotInBeat = slot % state.SLOTS_PER_BEAT;
    const beatIndex  = Math.floor(slot / state.SLOTS_PER_BEAT);

    if (slot === 0) {
      onBarComplete();
    }

    beatDots.forEach(d => d.classList.remove('active'));
    if (beatDots[beatIndex]) beatDots[beatIndex].classList.add('active');

    playBeatDots.forEach(d => d.classList.remove('active'));
    if (playBeatDots[beatIndex]) playBeatDots[beatIndex].classList.add('active');

    animateViz(slotInBeat);
  }, delay);
}

function animateViz(slotInBeat) {
  const center = VIZ_BAR_COUNT / 2;
  const intensity = slotInBeat === 0 ? 1.0 : slotInBeat === 2 ? 0.6 : 0.3;
  const hue = slotInBeat === 0 ? '348, 100%, 65%' :
              slotInBeat === 2 ? '160, 100%, 44%' :
                                 '225, 100%, 68%';

  vizBars.forEach((bar, i) => {
    const dist = Math.abs(i - center) / center;
    const h = Math.max(4, (1 - dist) * 44 * intensity * (0.5 + Math.random() * 0.5));
    bar.style.height = `${h}px`;
    bar.style.background = `hsla(${hue}, ${1 - dist * 0.5})`;
  });

  setTimeout(() => {
    vizBars.forEach(bar => {
      bar.style.height = `${4 + Math.random() * 6}px`;
    });
  }, 60);
}

// ============================================================
//  Step-Bar — rAF loop
// ============================================================
let prevActiveStep = -1;

function rafLoop() {
  if (!state.isPlaying) return;
  const now = state.audioCtx.currentTime;

  while (state.stepQueue.length > 1 && state.stepQueue[0].endTime <= now) {
    state.stepQueue.shift();
  }

  const ev = state.stepQueue[0];
  if (ev) {
    const slotIdx = ev.slotInBeat;
    const progress = Math.min(1, Math.max(0, (now - ev.startTime) / (ev.endTime - ev.startTime)));

    playStepFills[slotIdx].style.width = `${progress * 100}%`;
    stepFills[slotIdx].style.width = `${progress * 100}%`;

    if (slotIdx !== prevActiveStep) {
      if (prevActiveStep !== -1) {
        playStepCells[prevActiveStep].classList.remove('active');
        playStepCells[prevActiveStep].classList.add('past');
        stepCells[prevActiveStep].classList.remove('active');
        stepCells[prevActiveStep].classList.add('past');
      }
      playStepCells[slotIdx].classList.remove('past');
      playStepCells[slotIdx].classList.add('active');
      stepCells[slotIdx].classList.remove('past');
      stepCells[slotIdx].classList.add('active');
      prevActiveStep = slotIdx;
    }

    stepFills[slotIdx].style.width = `${progress * 100}%`;
    playStepFills[slotIdx].style.width = `${progress * 100}%`;

    for (let i = 0; i < slotIdx; i++) {
      stepFills[i].style.width = '100%';
      playStepFills[i].style.width = '100%';
    }
    for (let i = slotIdx + 1; i < 4; i++) {
      stepFills[i].style.width = '0%';
      playStepFills[i].style.width = '0%';
    }
  }

  // Duration Updates & Auto-Stop
  const durEl = document.getElementById('play-duration-display');
  if (state.roundDuration === 'inf') {
    if (durEl) durEl.textContent = 'Infinito';
  } else if (state.roundDuration === '60s') {
    const elapsed = now - state.sessionStartTime;
    const remain = Math.max(0, 60 - elapsed);
    if (durEl) durEl.textContent = `${Math.ceil(remain)}s`;
    if (remain <= 0) { stop(); return; }
  } else if (state.roundDuration === '16b') {
    if (durEl) durEl.textContent = `${Math.min(16, state.barsPlayed)}/16 compases`;
    if (state.barsPlayed >= 16) { stop(); return; }
  } else if (state.roundDuration === '32b') {
    if (durEl) durEl.textContent = `${Math.min(32, state.barsPlayed)}/32 compases`;
    if (state.barsPlayed >= 32) { stop(); return; }
  }

  state.rafId = requestAnimationFrame(rafLoop);
}

// ============================================================
//  Mute Toggles
// ============================================================
document.querySelectorAll('.mute-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const slotName = btn.dataset.slot;
    const slotIdx = state.SLOT_NAMES.indexOf(slotName);
    if (slotIdx === -1) return;

    state.mutedSlots[slotIdx] = !state.mutedSlots[slotIdx];
    
    document.querySelectorAll(`.mute-btn[data-slot="${slotName}"]`).forEach(syncBtn => {
      syncBtn.classList.toggle('muted', state.mutedSlots[slotIdx]);
      const icon = syncBtn.querySelector('.mute-icon');
      icon.innerHTML = state.mutedSlots[slotIdx] ? '&#10005;' : '&#9834;';
    });
  });
});

document.querySelectorAll('.vol-slider').forEach(slider => {
  slider.addEventListener('input', (e) => {
    const slotName = slider.dataset.slot;
    const slotIdx = state.SLOT_NAMES.indexOf(slotName);
    if (slotIdx === -1) return;

    const val = parseFloat(e.target.value);
    state.slotVolumes[slotIdx] = val;

    // Sync other sliders for the same slot
    document.querySelectorAll(`.vol-slider[data-slot="${slotName}"]`).forEach(syncSlider => {
      if (syncSlider !== slider) {
        syncSlider.value = val;
      }
    });
  });
});

document.querySelectorAll('.sound-select').forEach(select => {
  select.addEventListener('change', (e) => {
    const slotName = select.dataset.slot;
    const slotIdx = state.SLOT_NAMES.indexOf(slotName);
    if (slotIdx === -1) return;
    state.slotSounds[slotIdx] = e.target.value;
  });
});

document.querySelectorAll('.preview-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const slotName = btn.dataset.slot;
    const slotIdx = state.SLOT_NAMES.indexOf(slotName);
    if (slotIdx === -1) return;
    
    if (!state.audioCtx) {
      state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (state.audioCtx.state === 'suspended') {
      state.audioCtx.resume();
    }
    
    const soundType = state.slotSounds[slotIdx];
    const vol = state.slotVolumes[slotIdx];
    playSynth(soundType, state.audioCtx.currentTime, vol);
  });
});

const durationSelect = document.getElementById('duration-select');
if (durationSelect) {
  durationSelect.addEventListener('change', (e) => {
    state.roundDuration = e.target.value;
  });
}

// ============================================================
//  Initialize all modules
// ============================================================
initStatsPanel();
initDetector();
initModeSelector();
initFocusSelector();
initRecords();
initGlobalStats();
