// ============================================================
//  Session Stats — Independence index, per-limb accuracy,
//  DI streak tracking, stats panel toggle.
// ============================================================

import { state } from './state.js';

// DOM refs
const statTaPct    = document.getElementById('stat-ta-pct');
const statTaCount  = document.getElementById('stat-ta-count');
const statDiPct    = document.getElementById('stat-di-pct');
const statDiCount  = document.getElementById('stat-di-count');
const statStreak   = document.getElementById('stat-streak');
const statIndep    = document.getElementById('indep-value');

export function updateSessionStats() {
  // % pie en TA
  const taPct = state.p3PieTotal === 0 ? 0 : Math.round((state.p3PieTa / state.p3PieTotal) * 100);
  statTaPct.textContent   = `${taPct}%`;
  statTaCount.textContent = `${state.p3PieTa} / ${state.p3PieTotal} golpes`;
  statTaPct.classList.toggle('good-ta', taPct >= 70);

  // % manos en DI
  const diPct = state.p3HndTotal === 0 ? 0 : Math.round((state.p3HndDi / state.p3HndTotal) * 100);
  statDiPct.textContent   = `${diPct}%`;
  statDiCount.textContent = `${state.p3HndDi} / ${state.p3HndTotal} golpes`;
  statDiPct.classList.toggle('good-di', diPct >= 60);

  // Racha máx DI
  statStreak.textContent = state.sessStreakMax;
  statStreak.classList.toggle('streak-on', state.sessStreakMax >= 4);

  // Independence index: 60% weight TA, 40% weight DI
  const indep = Math.round(taPct * 0.6 + diPct * 0.4);
  statIndep.textContent = `${indep}%`;
}

/**
 * Initialize stats panel toggle.
 */
export function initStatsPanel() {
  document.getElementById('stats-header').addEventListener('click', () => {
    document.getElementById('stats-panel').classList.toggle('open');
  });
  // Open by default
  document.getElementById('stats-panel').classList.add('open');
}
