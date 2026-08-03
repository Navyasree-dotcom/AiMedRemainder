"use client";

/**
 * Notification sound playback utility.
 * Uses Web Audio API for reliable sound playback even when minimized.
 */

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  }
  // Resume if suspended (required by browser autoplay policy)
  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
  return audioContext;
}

/**
 * Play a notification sound. Works even when app is minimized.
 */
export function playNotificationSound(): void {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    // Create a pleasant two-tone chime using oscillators
    // Tone 1: C5 (523.25 Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(523.25, now);
    gain1.gain.setValueAtTime(0, now);
    gain1.gain.linearRampToValueAtTime(0.3, now + 0.02);
    gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
    osc1.connect(gain1).connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.4);

    // Tone 2: E5 (659.25 Hz) after short pause
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(659.25, now + 0.12);
    gain2.gain.setValueAtTime(0, now + 0.12);
    gain2.gain.linearRampToValueAtTime(0.25, now + 0.14);
    gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.55);
    osc2.connect(gain2).connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.55);

    // Tone 3: G5 (783.99 Hz) soft ending
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    osc3.type = "sine";
    osc3.frequency.setValueAtTime(783.99, now + 0.27);
    gain3.gain.setValueAtTime(0, now + 0.27);
    gain3.gain.linearRampToValueAtTime(0.2, now + 0.29);
    gain3.gain.exponentialRampToValueAtTime(0.01, now + 0.6);
    osc3.connect(gain3).connect(ctx.destination);
    osc3.start(now + 0.27);
    osc3.stop(now + 0.6);
  } catch {
    // Fallback: try playing the WAV file
    try {
      const audio = new Audio("/notification-sound.wav");
      audio.volume = 0.6;
      audio.play().catch(() => {});
    } catch {
      // Silent fail - some environments don't allow audio
    }
  }
}

/**
 * Play an urgent notification sound (for missed medicine alerts).
 */
export function playUrgentSound(): void {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    // Urgent 3-tone pattern with faster rhythm
    const frequencies = [440.0, 523.25, 659.25];
    const durations = [0.25, 0.25, 0.35];
    let offset = 0;

    frequencies.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, now + offset);

      // Pulsing envelope for urgency
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(6, now + offset);
      lfoGain.gain.setValueAtTime(0.15, now + offset);
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      lfo.start(now + offset);
      lfo.stop(now + offset + durations[i]);

      gain.gain.setValueAtTime(0, now + offset);
      gain.gain.linearRampToValueAtTime(0.2, now + offset + 0.01);
      gain.gain.setValueAtTime(0.2, now + offset + durations[i] - 0.05);
      gain.gain.linearRampToValueAtTime(0.01, now + offset + durations[i]);

      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + durations[i] + 0.01);

      offset += durations[i] + 0.05;
    });
  } catch {
    try {
      const audio = new Audio("/urgent-sound.wav");
      audio.volume = 0.7;
      audio.play().catch(() => {});
    } catch {
      // Silent fail
    }
  }
}

/**
 * Initialize audio context on first user interaction (required by browsers).
 */
export function initAudioOnInteraction(): () => void {
  const handler = () => {
    getAudioContext();
    document.removeEventListener("click", handler);
    document.removeEventListener("touchstart", handler);
    document.removeEventListener("keydown", handler);
  };
  document.addEventListener("click", handler);
  document.addEventListener("touchstart", handler);
  document.addEventListener("keydown", handler);
  return () => {
    document.removeEventListener("click", handler);
    document.removeEventListener("touchstart", handler);
    document.removeEventListener("keydown", handler);
  };
}