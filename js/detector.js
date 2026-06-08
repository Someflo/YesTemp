// ============================================================
//  Hit Detector — Keyboard capture, nearest-slot detection,
//  hit logging, and hit row rendering.
// ============================================================

import { state } from './state.js';
import { updateTaMeter, updateDiMeter, updateF3Dots } from './phases.js';
import { updateSessionStats } from './stats.js';

// Prevent key repeat
const keysDown = new Set();

/**
 * Find the nearest slot to `hitTime` from the stepQueue.
 * Returns { slotInBeat, offsetMs } where offsetMs is signed
 * (negative = early, positive = late) relative to slot center.
 */
export function findNearestSlot(hitTime) {
  if (state.stepQueue.length === 0) return null;

  let bestDist = Infinity;
  let bestResult = null;

  for (const ev of state.stepQueue) {
    const center = (ev.startTime + ev.endTime) / 2;
    const dist = Math.abs(hitTime - center);
    if (dist < bestDist) {
      bestDist = dist;
      bestResult = {
        slotInBeat: ev.slotInBeat,
        offsetMs: Math.round((hitTime - center) * 1000),
      };
    }
  }

  // Check previous slot (might be closer if the hit was late)
  if (state.stepQueue.length > 0) {
    const first = state.stepQueue[0];
    const slotDur = first.endTime - first.startTime;
    const prevStart = first.startTime - slotDur;
    const prevEnd = first.startTime;
    const prevCenter = (prevStart + prevEnd) / 2;
    const prevSlotInBeat = (first.slotInBeat + 3) % 4;
    const dist = Math.abs(hitTime - prevCenter);
    if (dist < bestDist) {
      bestResult = {
        slotInBeat: prevSlotInBeat,
        offsetMs: Math.round((hitTime - prevCenter) * 1000),
      };
    }
  }

  return bestResult;
}

function showFloatingFeedback(text, typeClass) {
  if (!state.isPlaying) return;
  const container = document.getElementById('play-feedback-container');
  if (!container) return;

  const el = document.createElement('div');
  el.className = `play-feedback-text ${typeClass}`;
  el.textContent = text;

  container.appendChild(el);

  setTimeout(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, 800);
}

function triggerErrorFlash() {
  if (!state.isPlaying) return;
  const playScreen = document.getElementById('play-screen');
  if (!playScreen) return;

  playScreen.classList.remove('flash-error');
  void playScreen.offsetWidth;
  playScreen.classList.add('flash-error');
}

const MAX_PLAY_LOG = 5;

function renderPlayHitRow(hit, accClass, sign, points) {
  const container = document.getElementById('play-log-panel');
  if (!container) return;

  // Fade out existing items slightly
  Array.from(container.children).forEach(c => c.classList.add('fading'));

  const ptsLabel = points > 0 ? `+${points}` : points < 0 ? `${points}` : '0';
  const el = document.createElement('div');
  el.className = 'play-log-item';
  el.innerHTML = [
    `<span class="hit-slot slot-${hit.slot.toLowerCase()}">${hit.slot}</span>`,
    `<span class="hit-key ${hit.cssClass}" style="opacity:0.5;font-size:0.7rem;">${hit.key}</span>`,
    `<span class="hit-offset ${accClass}">${sign}${hit.offsetMs}ms</span>`,
    `<span class="play-log-pts ${accClass}">${ptsLabel}pts</span>`,
  ].join('');

  container.prepend(el);

  // Keep only MAX_PLAY_LOG items
  while (container.children.length > MAX_PLAY_LOG) {
    container.removeChild(container.lastChild);
  }
}

/**
 * Initialize keyboard listeners for hit detection.
 */
export function initDetector() {
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    const mapping = state.KEY_MAP[e.key];
    if (!mapping) return;

    if (state.focusMode === 'solo_ta' && !mapping.isPie) return;
    if (state.focusMode === 'solo_di' && mapping.isPie) return;

    e.preventDefault();
    if (keysDown.has(e.key)) return;
    keysDown.add(e.key);

    // Visual feedback on kbd
    const kbdEl = document.getElementById(mapping.kbdId);
    if (kbdEl) kbdEl.classList.add('pressed');

    const playKbdEl = document.getElementById(mapping.playKbdId);
    if (playKbdEl) playKbdEl.classList.add('pressed');

    if (!state.isPlaying || !state.audioCtx) return;

    const hitTime = state.audioCtx.currentTime;
    const result  = findNearestSlot(hitTime);
    if (!result) {
      triggerErrorFlash();
      return;
    }

    // ── Slot enforcement ──────────────────────────────────────
    // SPACE must land on TA (slotInBeat 0), F/J must land on DI (slotInBeat 2).
    // Landing on ANY other slot is an immediate MISS regardless of timing.
    const correctSlot = mapping.isPie ? 0 : 2;
    const isWrongSlot = result.slotInBeat !== correctSlot;

    const absOffset = Math.abs(result.offsetMs);
    let accClass, points;

    if (isWrongSlot) {
      // Wrong slot → always MISS
      accClass = 'miss';
      points   = -50;
      triggerErrorFlash();
    } else {
      // Correct slot → judge by timing
      if      (absOffset <= 15) { accClass = 'perfect'; points = 300; }
      else if (absOffset <= 35) { accClass = 'good';    points = 200; }
      else if (absOffset <= 60) { accClass = 'ok';      points = 100; }
      else                      { accClass = 'miss';    points = -50; triggerErrorFlash(); }
    }

    // Floating feedback text
    let feedbackText = isWrongSlot ? 'MISS' : accClass.toUpperCase();
    if (accClass === 'perfect') feedbackText = 'PERFECT!';
    showFloatingFeedback(feedbackText, accClass);

    // ── Score ──────────────────────────────────────────────────
    state.score += points;
    const scoreEl = document.getElementById('play-score-value');
    if (scoreEl) scoreEl.textContent = state.score.toLocaleString();

    // ── Dual meter scoring ─────────────────────────────────────
    // Only count hit in the meter if it landed on the correct slot
    if (mapping.isPie) {
      state.p3PieTotal++;
      state.curBarPieTotal++;
      if (!isWrongSlot) { state.p3PieTa++; state.curBarPieTa++; }
      updateTaMeter();
    } else {
      state.p3HndTotal++;
      state.curBarHndTotal++;
      if (!isWrongSlot && accClass !== 'miss') {
        state.p3HndDi++;
        state.curBarHndDi++;
        state.sessStreakCur++;
        if (state.sessStreakCur > state.sessStreakMax) state.sessStreakMax = state.sessStreakCur;
      } else {
        state.sessStreakCur = 0;
      }
      updateDiMeter();
    }
    updateSessionStats();

    const hit = {
      index:      state.hitLog.length + 1,
      key:        mapping.label,
      cssClass:   mapping.cssClass,
      slot:       isWrongSlot
                    ? state.SLOT_NAMES[result.slotInBeat].toUpperCase()
                    : state.SLOT_NAMES[correctSlot].toUpperCase(),
      slotInBeat: result.slotInBeat,
      offsetMs:   result.offsetMs,
      points,
    };
    state.hitLog.push(hit);

    const sign = hit.offsetMs >= 0 ? '+' : '';
    renderPlayHitRow(hit, accClass, sign, points);
  });

  document.addEventListener('keyup', (e) => {
    keysDown.delete(e.key);
    const kMap = state.KEY_MAP[e.key];
    if (!kMap) return;

    if (state.focusMode === 'solo_ta' && !kMap.isPie) return;
    if (state.focusMode === 'solo_di' && kMap.isPie) return;

    // Visual press
    const kbdEl = document.getElementById(kMap.kbdId);
    if (kbdEl) kbdEl.classList.remove('pressed');
    const playKbdEl = document.getElementById(kMap.playKbdId);
    if (playKbdEl) playKbdEl.classList.remove('pressed');
  });
}

// Exported so main.js can call it to clear state at stop
export function resetHitLog() {
  state.hitLog.length = 0;
  state.p3PieTotal = 0; state.p3PieTa    = 0;
  state.p3HndTotal = 0; state.p3HndDi    = 0;
  state.curBarPieTotal = 0; state.curBarPieTa  = 0;
  state.curBarHndTotal = 0; state.curBarHndDi  = 0;
  state.barHistory.length = 0;
  state.phase4Unlocked = false;
  state.sessStreakCur = 0;
  state.sessStreakMax = 0;
  state.score = 0;

  const scoreEl = document.getElementById('play-score-value');
  if (scoreEl) scoreEl.textContent = '0';

  document.getElementById('advance-notif').classList.remove('visible');
  updateTaMeter();
  updateDiMeter();
  updateF3Dots();
  updateSessionStats();

  const playLogPanel = document.getElementById('play-log-panel');
  if (playLogPanel) playLogPanel.innerHTML = '';
}
