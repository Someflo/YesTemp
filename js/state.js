// ============================================================
//  Shared State — single source of truth for all modules.
//  This module has NO imports to avoid circular dependencies.
// ============================================================

export const state = {
  // Constants
  SLOT_NAMES:     ['ta', 'ka', 'di', 'mi'],
  BEATS_PER_BAR:  4,
  SLOTS_PER_BEAT: 4,
  SCHEDULE_AHEAD_TIME: 0.1,
  LOOKAHEAD_INTERVAL:  25,
  BAR_WINDOW:    4,
  FREE_BPM_MIN:  85,
  FREE_BPM_MAX:  115,
  FREE_BPM_BARS: 4,

  // Key map
  KEY_MAP: {
    ' ':     { label: 'SPACE', limb: 'Pie',   cssClass: 'key-space', kbdId: 'kbd-space', playKbdId: 'play-kbd-space', isPie: true  },
    'f':     { label: 'F',     limb: 'Izq',   cssClass: 'key-f',     kbdId: 'kbd-f',     playKbdId: 'play-kbd-f',     isPie: false },
    'F':     { label: 'F',     limb: 'Izq',   cssClass: 'key-f',     kbdId: 'kbd-f',     playKbdId: 'play-kbd-f',     isPie: false },
    'j':     { label: 'J',     limb: 'Der',   cssClass: 'key-j',     kbdId: 'kbd-j',     playKbdId: 'play-kbd-j',     isPie: false },
    'J':     { label: 'J',     limb: 'Der',   cssClass: 'key-j',     kbdId: 'kbd-j',     playKbdId: 'play-kbd-j',     isPie: false },
  },

  // Audio state
  audioCtx: null,
  isPlaying: false,
  bpm: 100,
  currentSlot: 0,
  nextNoteTime: 0.0,
  schedulerTimer: null,
  rafId: null,

  // Step-bar queue
  stepQueue: [],

  // Hit log
  hitLog: [],

  // Phase 3 scoring
  p3PieTotal: 0,
  p3PieTa:    0,
  p3HndTotal: 0,
  p3HndDi:    0,
  curBarPieTotal: 0,
  curBarPieTa:    0,
  curBarHndTotal: 0,
  curBarHndDi:    0,

  // Duration Options
  roundDuration: 'inf', // 'inf', '16b', '32b', '60s'
  barsPlayed: 0,
  sessionStartTime: 0,
  phase4Unlocked: false,
  barHistory: [],

  // Free Mode
  freeBarsElapsed: 0,
  freeNextBpm:     null,
  freeMode:        true,
  focusMode:       'completo', // 'completo', 'solo_ta', 'solo_di'

  // Session stats
  sessStreakCur: 0,
  sessStreakMax: 0,
  score: 0,

  // Mute & Volume
  mutedSlots: [false, false, false, false],
  slotVolumes: [1.0, 1.0, 1.0, 1.0],
  slotSounds: ['bombo', 'click', 'reftone', 'click'],

  // Countdown
  countdownTimer: null,
  isCountingDown: false,

  // Helper functions
  randomBpm() {
    return state.FREE_BPM_MIN + Math.floor(Math.random() * (state.FREE_BPM_MAX - state.FREE_BPM_MIN + 1));
  },
  applyBpm(newBpm) {
    const bpmDisplay = document.getElementById('bpm-value');
    const bpmSlider  = document.getElementById('bpm-slider');
    state.bpm = newBpm;
    bpmDisplay.textContent = state.bpm;
    bpmSlider.value = state.bpm;
    
    const playBpmDisplay = document.getElementById('play-bpm-display');
    if (playBpmDisplay) playBpmDisplay.textContent = state.bpm;

    bpmDisplay.classList.remove('flash');
    void bpmDisplay.offsetWidth;
    bpmDisplay.classList.add('flash');
    bpmDisplay.addEventListener('animationend', () => bpmDisplay.classList.remove('flash'), { once: true });
    document.getElementById('stat-bpm').textContent = state.bpm;
  },
};
