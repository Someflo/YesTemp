// ============================================================
//  Records — LocalStorage handling for High Scores
// ============================================================

const STORAGE_KEY = 'takadimi_records';

export function getRecords() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    console.error("Error reading records", e);
    return [];
  }
}

export function saveRecord(score, stats) {
  if (score <= 0 && stats.totalHits === 0) return; // Ignore empty/zero score sessions

  const records = getRecords();
  
  const newRecord = {
    id: Date.now(),
    date: new Date().toLocaleDateString(),
    score: score,
    indep: stats.indep,
    streak: stats.streak,
    mode: stats.mode
  };

  records.push(newRecord);
  // Sort descending by score
  records.sort((a, b) => b.score - a.score);
  
  // Keep up to 100 overall to prevent infinite growth
  const savedRecords = records.slice(0, 100);
  
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedRecords));
  } catch(e) {
    console.error("Error saving records", e);
  }

  renderRecords();
}

export function clearRecords() {
  localStorage.removeItem(STORAGE_KEY);
  renderRecords();
}

export function renderRecords() {
  const container = document.getElementById('records-list');
  const emptyEl = document.getElementById('records-empty');
  if (!container) return;

  const records = getRecords();

  // Clear existing items except the empty element
  Array.from(container.children).forEach(child => {
    if (child.id !== 'records-empty') child.remove();
  });

  let displayRecords = records;
  const filterSelect = document.getElementById('records-filter');
  if (filterSelect && filterSelect.value !== 'all') {
    displayRecords = records.filter(r => r.mode.includes(filterSelect.value));
  }

  // Take only top 3 of the filtered list
  displayRecords = displayRecords.slice(0, 3);

  if (displayRecords.length === 0) {
    if (emptyEl) emptyEl.style.display = 'block';
    return;
  }

  if (emptyEl) emptyEl.style.display = 'none';

  displayRecords.forEach((rec, idx) => {
    const el = document.createElement('div');
    el.className = 'record-item';
    
    // Top 3 get special styling/medals
    let rankHtml = `<span class="record-rank">#${idx + 1}</span>`;
    if (idx === 0) rankHtml = `<span class="record-rank gold">&#129351;</span>`;
    else if (idx === 1) rankHtml = `<span class="record-rank silver">&#129352;</span>`;
    else if (idx === 2) rankHtml = `<span class="record-rank bronze">&#129353;</span>`;

    el.innerHTML = `
      ${rankHtml}
      <div class="record-details">
        <div class="record-score">${rec.score.toLocaleString()} <span style="font-size:0.55rem; color:var(--text-muted);">PTS</span></div>
        <div class="record-sub">
          ${rec.date} &middot; ${rec.mode} &middot; Racha: ${rec.streak}
        </div>
      </div>
      <div class="record-indep">
        ${rec.indep}%<br><span>Indep.</span>
      </div>
    `;
    container.appendChild(el);
  });
}

export function initRecords() {
  const filterSelect = document.getElementById('records-filter');
  if (filterSelect) {
    filterSelect.addEventListener('change', () => renderRecords());
  }

  renderRecords();
  const clearBtn = document.getElementById('clear-records-btn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      if (confirm('¿Estás seguro de borrar todos los récords?')) {
        clearRecords();
      }
    });
  }
}
