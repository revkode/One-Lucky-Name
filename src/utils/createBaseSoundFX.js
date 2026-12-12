let sharedCtx = null;

export function createBaseSoundFX() {
  function getContext() {
    if (typeof window === "undefined") return null;
    if (!sharedCtx || sharedCtx.state === "closed") {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) sharedCtx = new AudioCtx();
    }
    if (sharedCtx && sharedCtx.state === "suspended") {
      sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  }

  function playTone(freq, duration, type = "sine", gainVal = 0.14, delay = 0) {
    const audio = getContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function countdownBeep(step) {
    if (step > 0) {
      playTone(523.25, 0.18, "triangle", 0.16);
    } else {
      playTone(783.99, 0.35, "triangle", 0.2);
      playTone(1046.5, 0.35, "sine", 0.12, 0.04);
    }
  }

  function winFanfare() {
    playTone(523.25, 0.16, "triangle", 0.16, 0.0);
    playTone(659.25, 0.16, "triangle", 0.16, 0.12);
    playTone(783.99, 0.16, "triangle", 0.16, 0.24);
    playTone(1046.5, 0.45, "triangle", 0.2, 0.36);
    playTone(680, 0.09, "sine", 0.1, 0.42);
    playTone(880, 0.12, "sine", 0.1, 0.52);
  }

  return {
    getContext,
    playTone,
    countdownBeep,
    winFanfare,
  };
}
