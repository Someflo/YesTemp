// ============================================================
//  Phases — Dual meters (TA / DI), bar tracking,
//  4-bar sliding window, advancement, BPM toast, mode selector.
// ============================================================

import { state } from './state.js';

// Phase 3 DOM refs
const taPctEl     = document.getElementById('ta-pct');
const taFillEl    = document.getElementById('ta-fill');
const taCountEl   = document.getElementById('ta-hits-count');
const taCardEl    = document.getElementById('f3-card-ta');
const taDots      = [0,1,2,3].map(i => document.getElementById(`ta-dot-${i}`));

const diPctEl     = document.getElementById('di-pct');
const diFillEl    = document.getElementById('di-fill');
const diCountEl   = document.getElementById('di-hits-count');
const diCardEl    = document.getElementById('f3-card-di');
const diDots      = [0,1,2,3].map(i => document.getElementById(`di-dot-${i}`));

// BPM Toast refs
const bpmToastEl      = document.getElementById('bpm-toast');
const bpmToastValueEl = document.getElementById('bpm-toast-value');

export function updateTaMeter() {
  const pct = state.p3PieTotal === 0 ? 0 : Math.round((state.p3PieTa / state.p3PieTotal) * 100);
  taPctEl.textContent  = `${pct}%`;
  taFillEl.style.width = `${pct}%`;
  taCountEl.textContent = `${state.p3PieTa}/${state.p3PieTotal}`;

  taPctEl.classList.remove('reaching-ta', 'good-ta');
  taFillEl.classList.remove('good-ta');
  taCardEl.classList.remove('reaching-ta', 'good-ta');
  if (pct >= 70) {
    taPctEl.classList.add('good-ta');
    taFillEl.classList.add('good-ta');
    taCardEl.classList.add('good-ta');
  } else if (pct >= 45) {
    taPctEl.classList.add('reaching-ta');
    taCardEl.classList.add('reaching-ta');
  }
}

export function updateDiMeter() {
  const pct = state.p3HndTotal === 0 ? 0 : Math.round((state.p3HndDi / state.p3HndTotal) * 100);
  diPctEl.textContent  = `${pct}%`;
  diFillEl.style.width = `${pct}%`;
  diCountEl.textContent = `${state.p3HndDi}/${state.p3HndTotal}`;

  diPctEl.classList.remove('reaching-di', 'good-di');
  diFillEl.classList.remove('good-di');
  diCardEl.classList.remove('reaching-di', 'good-di');
  if (pct >= 60) {
    diPctEl.classList.add('good-di');
    diFillEl.classList.add('good-di');
    diCardEl.classList.add('good-di');
  } else if (pct >= 38) {
    diPctEl.classList.add('reaching-di');
    diCardEl.classList.add('reaching-di');
  }
}

export function updateF3Dots() {
  const window = state.barHistory.slice(-state.BAR_WINDOW);
  taDots.forEach((dot, i) => {
    dot.classList.remove('used', 'good-ta');
    const bar = window[i];
    if (!bar) return;
    const barPct = bar.pieTotal > 0 ? bar.pieTa / bar.pieTotal : 0;
    dot.classList.add(barPct >= 0.70 ? 'good-ta' : 'used');
  });
  diDots.forEach((dot, i) => {
    dot.classList.remove('used', 'good-di');
    const bar = window[i];
    if (!bar) return;
    const barPct = bar.hndTotal > 0 ? bar.hndDi / bar.hndTotal : 0;
    dot.classList.add(barPct >= 0.60 ? 'good-di' : 'used');
  });
}

/**
 * Called once per completed bar from the visual scheduler.
 */
export function onBarComplete() {
  state.barsPlayed++;

  // Free Mode BPM rotation (only in libre mode)
  if (state.freeMode) {
    state.freeBarsElapsed++;
    const barsLeft = state.FREE_BPM_BARS - (state.freeBarsElapsed % state.FREE_BPM_BARS);
    document.getElementById('stat-bars-left').textContent = barsLeft;

    if (barsLeft === 1) {
      showBpmToast(state.freeNextBpm);
    }
    if (state.freeBarsElapsed % state.FREE_BPM_BARS === 0) {
      state.applyBpm(state.freeNextBpm);
      hideBpmToast();
      state.freeNextBpm = state.randomBpm();
    }
  }

  if (state.phase4Unlocked) return;

  // Archive current bar stats
  state.barHistory.push({
    pieTotal: state.curBarPieTotal, pieTa:  state.curBarPieTa,
    hndTotal: state.curBarHndTotal, hndDi: state.curBarHndDi
  });
  if (state.barHistory.length > state.BAR_WINDOW) state.barHistory.shift();

  // Reset current-bar accumulators
  state.curBarPieTotal = 0; state.curBarPieTa  = 0;
  state.curBarHndTotal = 0; state.curBarHndDi  = 0;

  const w = state.barHistory.slice(-state.BAR_WINDOW);

  const taGoodCount = w.filter(b =>
    b.pieTotal > 0 && (b.pieTa  / b.pieTotal) >= 0.70
  ).length;
  const diGoodCount = w.filter(b =>
    b.hndTotal > 0 && (b.hndDi / b.hndTotal) >= 0.60
  ).length;

  updateF3Dots();

  if (w.length === state.BAR_WINDOW && taGoodCount === state.BAR_WINDOW && diGoodCount === state.BAR_WINDOW) {
    state.phase4Unlocked = true;
    document.getElementById('advance-notif').classList.add('visible');
  }
}

// ---- BPM Toast helpers ----
export function showBpmToast(nextBpm) {
  bpmToastValueEl.textContent = nextBpm;
  bpmToastEl.classList.add('show');
}

export function hideBpmToast() {
  bpmToastEl.classList.remove('show');
}

/**
 * Initialize mode selector (Libre / Fijo) toggle.
 */
export function initModeSelector() {
  const tabLibre = document.getElementById('tab-libre');
  const tabFijo  = document.getElementById('tab-fijo');
  const descLibre = document.getElementById('desc-libre');
  const descFijo  = document.getElementById('desc-fijo');
  const modeBadge = document.getElementById('mode-badge');
  const modeBadgeDot = document.getElementById('mode-badge-dot');
  const modeBadgeLabel = document.getElementById('mode-badge-label');
  const statBpmSub = document.getElementById('stat-bpm-sub');
  const bpmSlider  = document.getElementById('bpm-slider');

  function setMode(mode) {
    state.freeMode = (mode === 'libre');

    tabLibre.classList.toggle('active', state.freeMode);
    tabFijo.classList.toggle('active', !state.freeMode);

    descLibre.classList.toggle('visible', state.freeMode);
    descFijo.classList.toggle('visible', !state.freeMode);

    modeBadgeLabel.textContent = state.freeMode ? 'LIBRE' : 'FIJO';
    modeBadge.style.color = state.freeMode ? '#ffb432' : 'var(--accent-di)';
    modeBadgeDot.style.background = state.freeMode ? '#ffb432' : 'var(--accent-di)';
    modeBadgeDot.style.animation = state.freeMode ? 'freePulse 1.2s ease-in-out infinite' : 'none';
    modeBadgeDot.style.opacity = state.freeMode ? '' : '1';

    statBpmSub.innerHTML = state.freeMode
      ? 'cambia en <span id="stat-bars-left">4</span> comp.'
      : 'fijo desde slider';

    bpmSlider.disabled = state.freeMode;
    bpmSlider.style.opacity = state.freeMode ? '0.35' : '1';
    bpmSlider.style.pointerEvents = state.freeMode ? 'none' : 'auto';
  }

  tabLibre.addEventListener('click', () => setMode('libre'));
  tabFijo.addEventListener('click', () => setMode('fijo'));

  // Initialize default mode
  setMode('libre');
}

/**
 * Initialize focus selector (Completo / Solo TA / Solo DI) toggle.
 */
export function initFocusSelector() {
  const tabs = {
    'completo': document.getElementById('tab-completo'),
    'solo_ta': document.getElementById('tab-solo-ta'),
    'solo_di': document.getElementById('tab-solo-di')
  };
  const descs = {
    'completo': document.getElementById('desc-completo'),
    'solo_ta': document.getElementById('desc-solo-ta'),
    'solo_di': document.getElementById('desc-solo-di')
  };

  function setFocus(mode) {
    state.focusMode = mode;
    
    for (const m in tabs) {
      if (tabs[m]) tabs[m].classList.toggle('active', m === mode);
      if (descs[m]) descs[m].classList.toggle('visible', m === mode);
    }
  }

  for (const m in tabs) {
    if (tabs[m]) tabs[m].addEventListener('click', () => setFocus(m));
  }

  setFocus('completo');
}
