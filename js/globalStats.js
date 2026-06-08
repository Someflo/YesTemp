export function getGlobalStats() {
  const defaultStats = {
    pieTotal: 0, pieTa: 0,
    hndTotal: 0, hndDi: 0,
    maxStreak: 0,
    sessionsPlayed: 0
  };
  try {
    const data = localStorage.getItem('takadimi_global_stats');
    return data ? JSON.parse(data) : defaultStats;
  } catch(e) {
    return defaultStats;
  }
}

export function saveGlobalStats(stats) {
  try {
    localStorage.setItem('takadimi_global_stats', JSON.stringify(stats));
  } catch(e) {}
}

export function addSessionToGlobal(sessionStats) {
  // sessionStats should have: pieTotal, pieTa, hndTotal, hndDi, maxStreak
  const g = getGlobalStats();
  
  // Only add if there was actual activity
  if (sessionStats.pieTotal === 0 && sessionStats.hndTotal === 0) return;

  g.pieTotal += sessionStats.pieTotal;
  g.pieTa    += sessionStats.pieTa;
  g.hndTotal += sessionStats.hndTotal;
  g.hndDi    += sessionStats.hndDi;
  
  if (sessionStats.maxStreak > g.maxStreak) {
    g.maxStreak = sessionStats.maxStreak;
  }
  
  g.sessionsPlayed += 1;
  saveGlobalStats(g);
  renderGlobalStats();
}

export function renderGlobalStats() {
  const g = getGlobalStats();
  
  const piePct = g.pieTotal > 0 ? Math.round((g.pieTa / g.pieTotal) * 100) : 0;
  const hndPct = g.hndTotal > 0 ? Math.round((g.hndDi / g.hndTotal) * 100) : 0;
  const indep = Math.round((piePct * 0.6) + (hndPct * 0.4));

  const indepEl = document.getElementById('global-indep-value');
  const taPctEl = document.getElementById('global-ta-pct');
  const taCountEl = document.getElementById('global-ta-count');
  const diPctEl = document.getElementById('global-di-pct');
  const diCountEl = document.getElementById('global-di-count');
  const streakEl = document.getElementById('global-streak');
  const sessionsEl = document.getElementById('global-sessions');

  if (indepEl) indepEl.textContent = `${indep}%`;
  if (taPctEl) taPctEl.textContent = `${piePct}%`;
  if (taCountEl) taCountEl.textContent = `${g.pieTa} / ${g.pieTotal}`;
  
  if (diPctEl) diPctEl.textContent = `${hndPct}%`;
  if (diCountEl) diCountEl.textContent = `${g.hndDi} / ${g.hndTotal}`;
  
  if (streakEl) streakEl.textContent = g.maxStreak;
  if (sessionsEl) sessionsEl.textContent = `${g.sessionsPlayed} sesiones`;
}

export function initGlobalStats() {
  renderGlobalStats();
}
