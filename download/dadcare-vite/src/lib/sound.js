let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    const AudioCtxClass =
      typeof window !== "undefined" &&
      (window.AudioContext || window.webkitAudioContext);
    if (AudioCtxClass) {
      audioCtx = new AudioCtxClass();
    }
  }
  return audioCtx;
}

function playTone(frequency, startTime, duration, type, gainValue, ctx) {
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();

  osc.type = type || "sine";
  osc.frequency.setValueAtTime(frequency, startTime);

  gainNode.gain.setValueAtTime(0, startTime);
  gainNode.gain.linearRampToValueAtTime(gainValue, startTime + 0.05);
  gainNode.gain.setValueAtTime(gainValue, startTime + duration * 0.7);
  gainNode.gain.linearRampToValueAtTime(0, startTime + duration);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.01);
}

/**
 * Plays a pleasant two-tone chime using Web Audio API (C5, E5, G5 arpeggio).
 * Falls back to /notification-sound.wav if Web Audio API is unavailable.
 */
export function playNotificationSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) {
      try {
        const audio = new Audio("/notification-sound.wav");
        audio.play().catch(() => {});
      } catch {
        // Audio not supported
      }
      return;
    }

    // Resume context if suspended (autoplay policy)
    if (ctx.state === "suspended") {
      ctx.resume();
    }

    const now = ctx.currentTime;
    const baseGain = 0.3;
    const noteDuration = 0.4;
    const gap = 0.15;

    // C5 = 523.25 Hz
    playTone(523.25, now, noteDuration, "sine", baseGain, ctx);
    // E5 = 659.25 Hz
    playTone(659.25, now + noteDuration + gap, noteDuration, "sine", baseGain, ctx);
    // G5 = 783.99 Hz
    playTone(783.99, now + 2 * (noteDuration + gap), noteDuration * 1.2, "sine", baseGain, ctx);
  } catch {
    try {
      const audio = new Audio("/notification-sound.wav");
      audio.play().catch(() => {});
    } catch {
      // Audio not supported at all
    }
  }
}

/**
 * Plays an urgent three-tone alert using square wave with LFO pulsing.
 * Falls back to /urgent-sound.wav if Web Audio API is unavailable.
 */
export function playUrgentSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) {
      try {
        const audio = new Audio("/urgent-sound.wav");
        audio.play().catch(() => {});
      } catch {
        // Audio not supported
      }
      return;
    }

    if (ctx.state === "suspended") {
      ctx.resume();
    }

    const now = ctx.currentTime;
    const noteDuration = 0.3;
    const gap = 0.1;

    // Create an LFO for pulsing effect
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(6, now); // 6 Hz pulsing
    lfoGain.gain.setValueAtTime(0.15, now);
    lfo.connect(lfoGain);

    // Tone 1: A4 = 440 Hz
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "square";
    osc1.frequency.setValueAtTime(440, now);
    gain1.gain.setValueAtTime(0, now);
    gain1.gain.linearRampToValueAtTime(0.2, now + 0.03);
    gain1.gain.setValueAtTime(0.2, now + noteDuration * 0.6);
    gain1.gain.linearRampToValueAtTime(0, now + noteDuration);
    lfoGain.connect(gain1.gain);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + noteDuration + 0.01);

    // Tone 2: C5 = 523.25 Hz
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    const t2 = now + noteDuration + gap;
    osc2.type = "square";
    osc2.frequency.setValueAtTime(523.25, t2);
    gain2.gain.setValueAtTime(0, t2);
    gain2.gain.linearRampToValueAtTime(0.2, t2 + 0.03);
    gain2.gain.setValueAtTime(0.2, t2 + noteDuration * 0.6);
    gain2.gain.linearRampToValueAtTime(0, t2 + noteDuration);
    lfoGain.connect(gain2.gain);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(t2);
    osc2.stop(t2 + noteDuration + 0.01);

    // Tone 3: E5 = 659.25 Hz
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    const t3 = t2 + noteDuration + gap;
    osc3.type = "square";
    osc3.frequency.setValueAtTime(659.25, t3);
    gain3.gain.setValueAtTime(0, t3);
    gain3.gain.linearRampToValueAtTime(0.2, t3 + 0.03);
    gain3.gain.setValueAtTime(0.2, t3 + noteDuration * 0.6);
    gain3.gain.linearRampToValueAtTime(0, t3 + noteDuration);
    lfoGain.connect(gain3.gain);
    osc3.connect(gain3);
    gain3.connect(ctx.destination);
    osc3.start(t3);
    osc3.stop(t3 + noteDuration + 0.01);

    lfo.start(now);
    lfo.stop(t3 + noteDuration + 0.05);
  } catch {
    try {
      const audio = new Audio("/urgent-sound.wav");
      audio.play().catch(() => {});
    } catch {
      // Audio not supported at all
    }
  }
}

/**
 * Initializes the AudioContext on the first user interaction (click, touch, keydown).
 * This is needed because browsers require a user gesture before creating/resuming an AudioContext.
 *
 * @returns {Function} Cleanup function that removes all event listeners
 */
export function initAudioOnInteraction() {
  function handleInteraction() {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume();
    }
  }

  window.addEventListener("click", handleInteraction);
  window.addEventListener("touchstart", handleInteraction);
  window.addEventListener("keydown", handleInteraction);

  return function cleanup() {
    window.removeEventListener("click", handleInteraction);
    window.removeEventListener("touchstart", handleInteraction);
    window.removeEventListener("keydown", handleInteraction);
  };
}