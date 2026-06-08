// ============================================================
//  Audio Engine — Web Audio API sound synthesis
//  All note scheduling uses audioContext.currentTime.
// ============================================================

import { state } from './state.js';

/**
 * TA — Bombo (bass drum)
 * Sine oscillator at 80 Hz with rapid pitch & amplitude decay.
 */
export function playBombo(time, volume = 1.0) {
  const osc = state.audioCtx.createOscillator();
  const gain = state.audioCtx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(80, time);
  osc.frequency.exponentialRampToValueAtTime(40, time + 0.12);

  gain.gain.setValueAtTime(0.9 * volume, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

  osc.connect(gain);
  gain.connect(state.audioCtx.destination);

  osc.start(time);
  osc.stop(time + 0.16);
}

/**
 * KA / MI — Soft click
 * Very short noise-like burst using a high-frequency sine.
 */
export function playSoftClick(time, volume = 1.0) {
  const osc = state.audioCtx.createOscillator();
  const gain = state.audioCtx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(1200, time);
  osc.frequency.exponentialRampToValueAtTime(800, time + 0.02);

  gain.gain.setValueAtTime(0.15 * volume, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);

  osc.connect(gain);
  gain.connect(state.audioCtx.destination);

  osc.start(time);
  osc.stop(time + 0.05);
}

/**
 * DI — Reference tone (mid frequency)
 * More audible, slightly sustained sine tone.
 */
export function playRefTone(time, volume = 1.0) {
  const osc = state.audioCtx.createOscillator();
  const gain = state.audioCtx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(660, time);

  gain.gain.setValueAtTime(0.35 * volume, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);

  osc.connect(gain);
  gain.connect(state.audioCtx.destination);

  osc.start(time);
  osc.stop(time + 0.12);
}

export function playHihat(time, volume = 1.0) {
  const osc = state.audioCtx.createOscillator();
  const gain = state.audioCtx.createGain();
  
  // Simulate high-frequency metallic burst
  osc.type = 'square';
  osc.frequency.setValueAtTime(4000, time);
  
  gain.gain.setValueAtTime(0.1 * volume, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
  
  osc.connect(gain);
  gain.connect(state.audioCtx.destination);
  
  osc.start(time);
  osc.stop(time + 0.06);
}

export function playClave(time, volume = 1.0) {
  const osc = state.audioCtx.createOscillator();
  const gain = state.audioCtx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(2500, time);

  gain.gain.setValueAtTime(0.4 * volume, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);

  osc.connect(gain);
  gain.connect(state.audioCtx.destination);

  osc.start(time);
  osc.stop(time + 0.1);
}

export function playCowbell(time, volume = 1.0) {
  const osc1 = state.audioCtx.createOscillator();
  const osc2 = state.audioCtx.createOscillator();
  const gain = state.audioCtx.createGain();

  osc1.type = 'square';
  osc1.frequency.setValueAtTime(540, time);
  osc2.type = 'square';
  osc2.frequency.setValueAtTime(800, time);

  gain.gain.setValueAtTime(0.2 * volume, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

  osc1.connect(gain);
  osc2.connect(gain);
  gain.connect(state.audioCtx.destination);

  osc1.start(time);
  osc2.start(time);
  osc1.stop(time + 0.16);
  osc2.stop(time + 0.16);
}

export function playSnare(time, volume = 1.0) {
  const osc = state.audioCtx.createOscillator();
  const gain = state.audioCtx.createGain();

  // Tone punch
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(250, time);
  
  gain.gain.setValueAtTime(0.4 * volume, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

  osc.connect(gain);
  gain.connect(state.audioCtx.destination);

  osc.start(time);
  osc.stop(time + 0.2);
}

export function playSynth(type, time, volume = 1.0) {
  switch (type) {
    case 'bombo':   playBombo(time, volume); break;
    case 'click':   playSoftClick(time, volume); break;
    case 'reftone': playRefTone(time, volume); break;
    case 'hihat':   playHihat(time, volume); break;
    case 'clave':   playClave(time, volume); break;
    case 'cowbell': playCowbell(time, volume); break;
    case 'snare':   playSnare(time, volume); break;
    default:        playSoftClick(time, volume); break;
  }
}

/**
 * Schedule the correct sound for a given slot.
 * Checks mute state before playing.
 */
export function scheduleNote(slot, time) {
  const slotInBeat = slot % state.SLOTS_PER_BEAT;

  // Skip sound if this slot is muted
  if (state.mutedSlots[slotInBeat]) return;

  const vol = state.slotVolumes[slotInBeat];
  const soundType = state.slotSounds[slotInBeat];

  playSynth(soundType, time, vol);
}

/**
 * Countdown tick sound (used in 3-2-1 countdown).
 */
export function playCountdownTick(isLast) {
  if (!state.audioCtx) return;
  const osc  = state.audioCtx.createOscillator();
  const gain = state.audioCtx.createGain();
  const now  = state.audioCtx.currentTime;

  osc.type = 'sine';
  osc.frequency.setValueAtTime(isLast ? 880 : 660, now);
  gain.gain.setValueAtTime(0.3, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

  osc.connect(gain);
  gain.connect(state.audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}

/**
 * Run 3-2-1 countdown overlay, then call onDone.
 */
export function runCountdown(onDone) {
  const overlay = document.getElementById('countdown-overlay');
  const numEl   = document.getElementById('countdown-number');
  state.isCountingDown = true;
  overlay.classList.add('active');

  const beatInterval = 60000 / state.bpm;
  let count = 3;

  function showNumber() {
    numEl.textContent = count;
    // Re-trigger animation
    numEl.classList.remove('countdown-number');
    void numEl.offsetWidth;
    numEl.className = 'countdown-number';

    playCountdownTick(count === 1);

    count--;
    if (count > 0) {
      state.countdownTimer = setTimeout(showNumber, beatInterval);
    } else {
      state.countdownTimer = setTimeout(() => {
        overlay.classList.remove('active');
        state.isCountingDown = false;
        onDone();
      }, beatInterval);
    }
  }

  showNumber();
}
