import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { useContainerWidth } from "../hooks/useContainerWidth";
import { drawConfetti, spawnConfettiBurst, updateConfetti } from "../utils/confetti";
import { drawCountdownOverlay } from "../utils/drawCountdownOverlay";
import { drawWinnerBanner } from "../utils/drawWinnerBanner";
import GameControls from "./GameControls";

const FUR_PALETTES = [
  { body: "#3b2316", dark: "#22120a", belly: "#5c3926", chin: "#f8fafc", nose: "#2b1710" },
  { body: "#543320", dark: "#331c10", belly: "#784c33", chin: "#f8fafc", nose: "#381e15" },
  { body: "#7c5236", dark: "#52331f", belly: "#9e6e4d", chin: "#fffbeb", nose: "#4a281c" },
  { body: "#6b7685", dark: "#47505c", belly: "#8d99ae", chin: "#f8fafc", nose: "#333a45" },
  { body: "#ece8dd", dark: "#cdc6b6", belly: "#ffffff", chin: "#ffffff", nose: "#e5989b" },
];

const BANDANA_COLORS = ["#ef4444", "#10b981", "#f59e0b", "#3b82f6", "#8b5cf6", "#ec4899"];



function createMinkAudio() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof window !== "undefined") {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume();
    }
    return ctx;
  }

  return {
    setMuted: (val) => {
      muted = val;
    },
    playCountdownTick: (isGo = false) => {
      const c = ensureContext();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
      if (isGo) {
        osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.18);
      }

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.28 : 0.16));

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + (isGo ? 0.3 : 0.18));
    },
    playClimb: () => {
      const c = ensureContext();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.16);

      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    },
    playCreak: () => {
      const c = ensureContext();
      if (!c) return;
      const now = c.currentTime;
      [0, 0.25, 0.5].forEach((offset, idx) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = "sawtooth";
        const baseFreq = 95 - idx * 8;
        osc.frequency.setValueAtTime(baseFreq, now + offset);
        osc.frequency.linearRampToValueAtTime(baseFreq - 18, now + offset + 0.16);

        gain.gain.setValueAtTime(0.07, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.17);

        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.18);
      });
    },
    playSnapAndFall: () => {
      const c = ensureContext();
      if (!c) return;
      const now = c.currentTime;

      const bufferSize = c.sampleRate * 0.16;
      const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.04));
      }
      const noise = c.createBufferSource();
      noise.buffer = buffer;

      const filter = c.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(900, now);

      const noiseGain = c.createGain();
      noiseGain.gain.setValueAtTime(0.28, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(c.destination);
      noise.start(now);

      const slide = c.createOscillator();
      const slideGain = c.createGain();
      slide.type = "triangle";
      slide.frequency.setValueAtTime(520, now + 0.1);
      slide.frequency.exponentialRampToValueAtTime(190, now + 0.75);

      slideGain.gain.setValueAtTime(0.09, now + 0.1);
      slideGain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);

      slide.connect(slideGain);
      slideGain.connect(c.destination);
      slide.start(now + 0.1);
      slide.stop(now + 0.8);
    },
    playVictory: () => {
      const c = ensureContext();
      if (!c) return;
      const now = c.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = "triangle";
        const start = now + i * 0.11;
        const dur = i === notes.length - 1 ? 0.55 : 0.18;
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.16, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      });
    },
  };
}



function drawRealisticBranch(ctx, b, bw, bh, darkMode, isCreaking) {
  const halfW = bw / 2;
  const dir = b.x < 0.5 ? -1 : b.x > 0.5 ? 1 : 0;

  const tipX = dir === 0 ? halfW * 0.85 : dir * halfW * 0.82;
  const leafPalette = darkMode
    ? ["#14532d", "#166534", "#15803d"]
    : ["#15803d", "#16a34a", "#22c55e"];

  const puffs = [
    { ox: tipX, oy: -4, r: 18 },
    { ox: tipX - dir * 18, oy: -9, r: 15 },
    { ox: tipX + dir * 12, oy: 4, r: 14 },
  ];
  if (dir === 0) {
    puffs.push({ ox: -halfW * 0.85, oy: -4, r: 17 });
    puffs.push({ ox: -halfW * 0.72, oy: -9, r: 14 });
  }

  puffs.forEach((p, idx) => {
    ctx.fillStyle = leafPalette[idx % leafPalette.length];
    ctx.beginPath();
    ctx.arc(p.ox, p.oy, p.r, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.strokeStyle = darkMode ? "#3f1d0b" : "#5c2d12";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(dir * halfW * 0.35, 6);
  ctx.quadraticCurveTo(dir * halfW * 0.55, -10, dir * halfW * 0.68, -15);
  ctx.stroke();

  const woodGrad = ctx.createLinearGradient(0, -4, 0, bh + 4);
  if (darkMode) {
    woodGrad.addColorStop(0, "#6b3818");
    woodGrad.addColorStop(0.5, "#4a240e");
    woodGrad.addColorStop(1, "#2b1306");
  } else {
    woodGrad.addColorStop(0, "#924d22");
    woodGrad.addColorStop(0.5, "#6f3714");
    woodGrad.addColorStop(1, "#451f09");
  }

  ctx.fillStyle = woodGrad;
  ctx.beginPath();
  if (dir === -1) {
    ctx.moveTo(halfW + 10, -4);
    ctx.quadraticCurveTo(0, -1, -halfW, 2);
    ctx.quadraticCurveTo(-halfW - 6, 7, -halfW, 12);
    ctx.quadraticCurveTo(0, 15, halfW + 10, 22);
  } else if (dir === 1) {
    ctx.moveTo(-halfW - 10, -4);
    ctx.quadraticCurveTo(0, -1, halfW, 2);
    ctx.quadraticCurveTo(halfW + 6, 7, halfW, 12);
    ctx.quadraticCurveTo(0, 15, -halfW - 10, 22);
  } else {
    ctx.moveTo(-halfW, 2);
    ctx.quadraticCurveTo(0, -3, halfW, 2);
    ctx.quadraticCurveTo(halfW + 5, 8, halfW, 14);
    ctx.quadraticCurveTo(0, 17, -halfW, 14);
    ctx.quadraticCurveTo(-halfW - 5, 8, -halfW, 2);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = darkMode ? "rgba(255,255,255,0.08)" : "rgba(40,18,5,0.28)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-halfW * 0.7, 7);
  ctx.quadraticCurveTo(0, 5, halfW * 0.7, 8);
  ctx.stroke();

  ctx.fillStyle = isCreaking ? "#ef4444" : darkMode ? "#22c55e" : "#4ade80";
  const tuftCount = 6;
  const startX = -halfW * 0.78;
  const span = halfW * 1.56;
  for (let i = 0; i <= tuftCount; i++) {
    const tx = startX + (span * i) / tuftCount;
    const radius = i % 2 === 0 ? 6.5 : 5;
    ctx.beginPath();
    ctx.arc(tx, 1, radius, Math.PI, 0);
    ctx.fill();
  }
}

function drawCanopyShade(ctx, width, height, crownScreenY, now, darkMode) {
  const sway = Math.sin(now * 0.0015) * 4;
  const bannerY = height * 0.24;
  const canopyY = Math.min(bannerY + 6, crownScreenY - 36);
  const centerX = width / 2 + sway;

  const deepLeaves = darkMode
    ? ["#052e16", "#064e3b", "#14532d"]
    : ["#14532d", "#166534", "#15803d"];
  const mainLeaves = darkMode
    ? ["#065f46", "#15803d", "#166534"]
    : ["#15803d", "#16a34a", "#22c55e"];

  const backCluster = [
    [-310, -14, 58], [-255, -34, 66], [-195, -48, 74], [-130, -56, 78],
    [-65, -60, 82], [0, -64, 86], [65, -60, 82], [130, -56, 78],
    [195, -48, 74], [255, -34, 66], [310, -14, 58],
  ];

  const frontCluster = [
    [-280, 4, 48], [-220, -14, 56], [-160, -26, 62], [-100, -34, 66],
    [-35, -38, 68], [35, -38, 68], [100, -34, 66], [160, -26, 62],
    [220, -14, 56], [280, 4, 48],
  ];

  ctx.save();
  ctx.translate(centerX, canopyY);

  const shadeGrad = ctx.createRadialGradient(0, -20, 20, 0, -10, 340);
  shadeGrad.addColorStop(
    0,
    darkMode ? "rgba(5, 46, 22, 0.55)" : "rgba(21, 128, 61, 0.28)"
  );
  shadeGrad.addColorStop(1, "rgba(21, 128, 61, 0)");
  ctx.fillStyle = shadeGrad;
  ctx.fillRect(-width / 2, -130, width, 190);

  backCluster.forEach(([ox, oy, r], i) => {
    ctx.fillStyle = deepLeaves[i % deepLeaves.length];
    ctx.beginPath();
    ctx.arc(ox, oy, r, 0, Math.PI * 2);
    ctx.fill();
  });

  frontCluster.forEach(([ox, oy, r], i) => {
    ctx.fillStyle = mainLeaves[i % mainLeaves.length];
    ctx.beginPath();
    ctx.arc(ox, oy, r, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

function drawSleepingMink(ctx, m, now, scaleBoost = 1) {
  const breathe = Math.sin(now * 0.0035) * 0.6;

  ctx.save();
  ctx.scale(1.22 * scaleBoost, 1.22 * scaleBoost);

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.strokeStyle = "#fef9c3";
  ctx.lineWidth = 2.6;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.ellipse(0, -6.5, 19, 7.5 + breathe * 0.4, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = m.fur.body;
  ctx.beginPath();
  ctx.ellipse(-1, -6.5, 18.5, 7.2 + breathe * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = m.fur.belly;
  ctx.beginPath();
  ctx.ellipse(-2, -4.5, 11, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = m.bandana;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(6.5, -12.5);
  ctx.lineTo(8.5, -2.5);
  ctx.stroke();

  ctx.fillStyle = m.fur.body;
  ctx.beginPath();
  ctx.ellipse(13, -7.5, 7.5, 5.5, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = m.fur.chin;
  ctx.beginPath();
  ctx.ellipse(16, -4.5, 3.8, 1.6, 0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = m.fur.dark;
  ctx.beginPath();
  ctx.arc(10.5, -12, 2.3, Math.PI * 0.85, Math.PI * 2.15);
  ctx.fill();

  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 1.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(14.5, -7.8, 2.1, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.fillStyle = m.fur.nose;
  ctx.beginPath();
  ctx.ellipse(19.8, -6.5, 1.3, 1.0, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = m.fur.dark;
  ctx.beginPath();
  ctx.ellipse(11, -2.2, 4.5, 2.1, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = m.fur.dark;
  ctx.beginPath();
  ctx.moveTo(-16, -5);
  ctx.quadraticCurveTo(-21, 0.5, -8, 0.5);
  ctx.quadraticCurveTo(3, 0.5, 7, -2);
  ctx.quadraticCurveTo(1, -5.5, -10, -5);
  ctx.closePath();
  ctx.fill();

  const zChars = [
    { char: "z", offset: 0.0, size: 9 },
    { char: "z", offset: 0.33, size: 11 },
    { char: "Z", offset: 0.66, size: 14 },
  ];
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  zChars.forEach((item, idx) => {
    const cycle = (now * 0.00055 + item.offset) % 1;
    const zx = 17 + cycle * 12 + Math.sin(cycle * Math.PI * 2 + idx) * 2.5;
    const zy = -14 - cycle * 22;
    const alpha = Math.sin(cycle * Math.PI);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = `900 ${item.size}px system-ui, sans-serif`;
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#0f172a";
    ctx.strokeText(item.char, zx, zy);
    ctx.fillStyle = "#fef08a";
    ctx.fillText(item.char, zx, zy);
    ctx.restore();
  });

  ctx.restore();
}

function drawAmericanMink(ctx, m, now, scaleBoost = 1) {
  if (m.state === "winner") {
    drawSleepingMink(ctx, m, now, scaleBoost);
    return;
  }

  const isJumping = m.state === "jumping";
  const tailWag = Math.sin(now * 0.008 + m.swayPhase) * 2.2;

  ctx.save();
  ctx.scale(1.22 * scaleBoost, 1.22 * scaleBoost);

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.strokeStyle = "#fef9c3";
  ctx.lineWidth = 2.6;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(-11, -13);
  ctx.quadraticCurveTo(-22, -16 + tailWag * 0.5, -31, -11 + tailWag);
  ctx.quadraticCurveTo(-34, -8.5 + tailWag, -30, -6.5 + tailWag);
  ctx.quadraticCurveTo(-20, -5 + tailWag * 0.4, -10.5, -7);

  if (isJumping) {
    ctx.lineTo(-18, -5);
    ctx.lineTo(-18, -9);
    ctx.lineTo(-10, -8);
    ctx.bezierCurveTo(-5, -5, 1, -5, 6, -6);
    ctx.lineTo(12, -7);
    ctx.lineTo(22, -7);
    ctx.lineTo(22, -11);
    ctx.lineTo(15, -11.5);
  } else {
    ctx.lineTo(-10.5, -0.5);
    ctx.lineTo(-2.5, -0.5);
    ctx.lineTo(-5.5, -6.5);
    ctx.bezierCurveTo(-1, -5, 4, -5.5, 8.5, -6.5);
    ctx.lineTo(8.5, -0.5);
    ctx.lineTo(15.5, -0.5);
    ctx.lineTo(13, -7.5);
    ctx.bezierCurveTo(15, -9, 17, -10.5, 19, -11.5);
  }

  ctx.lineTo(26.5, -12.5);
  ctx.quadraticCurveTo(28.5, -13.5, 27.5, -15.5);
  ctx.lineTo(23, -18.5);
  ctx.lineTo(17.5, -19.8);
  ctx.arc(15.2, -19.6, 2.5, Math.PI * 2.1, Math.PI * 0.8, true);
  ctx.bezierCurveTo(12, -19, 9, -15, 5, -16);
  ctx.bezierCurveTo(-2, -19, -11, -19, -13, -11);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = m.fur.dark;
  ctx.beginPath();
  ctx.moveTo(-11, -13);
  ctx.quadraticCurveTo(-22, -16 + tailWag * 0.5, -31, -11 + tailWag);
  ctx.quadraticCurveTo(-34, -8.5 + tailWag, -30, -6.5 + tailWag);
  ctx.quadraticCurveTo(-20, -5 + tailWag * 0.4, -10, -7);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = m.fur.dark;
  if (isJumping) {
    ctx.beginPath();
    ctx.roundRect(-16, -8, 9, 4, 2);
    ctx.roundRect(10, -10, 9, 4, 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.roundRect(-10, -8, 4.5, 8, 2);
    ctx.roundRect(7, -8, 4.5, 8, 2);
    ctx.fill();
  }

  ctx.fillStyle = m.fur.body;
  ctx.beginPath();
  ctx.moveTo(-13, -11);
  ctx.bezierCurveTo(-11, -19, -2, -19, 5, -16);
  ctx.bezierCurveTo(9, -15, 13, -20, 17, -20);
  ctx.lineTo(23, -18.5);
  ctx.lineTo(27.5, -15.5);
  ctx.quadraticCurveTo(28.5, -13.5, 26.5, -12.5);
  ctx.lineTo(19, -11.5);
  ctx.bezierCurveTo(15, -9, 12, -6, 6, -6);
  ctx.bezierCurveTo(-1, -5, -8, -5, -13, -9);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = m.fur.belly;
  ctx.beginPath();
  ctx.ellipse(1, -8.5, 9, 3.2, -0.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = m.fur.chin;
  ctx.beginPath();
  ctx.moveTo(26.5, -12.8);
  ctx.lineTo(19.5, -12);
  ctx.quadraticCurveTo(22.5, -10.5, 26.2, -12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = m.fur.dark;
  ctx.beginPath();
  ctx.arc(16.5, -20.2, 2.3, Math.PI * 0.85, Math.PI * 2.15);
  ctx.fill();

  ctx.fillStyle = m.fur.body;
  ctx.beginPath();
  ctx.arc(15.2, -19.6, 2.5, Math.PI * 0.8, Math.PI * 2.1);
  ctx.fill();

  ctx.strokeStyle = m.bandana;
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(11.5, -16.5);
  ctx.lineTo(14.5, -9.5);
  ctx.stroke();

  ctx.fillStyle = m.bandana;
  ctx.beginPath();
  ctx.moveTo(11.5, -16.5);
  ctx.lineTo(7.5, -18.5);
  ctx.lineTo(8.5, -14.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = m.fur.body;
  if (isJumping) {
    ctx.beginPath();
    ctx.roundRect(12, -11, 10, 4.2, 2);
    ctx.roundRect(-18, -9, 10, 4.2, 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-11, -10);
    ctx.lineTo(-6, -10);
    ctx.lineTo(-5.5, -1.5);
    ctx.lineTo(-2.5, -0.5);
    ctx.lineTo(-10.5, -0.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(8, -9);
    ctx.lineTo(12.5, -9);
    ctx.lineTo(13, -1.5);
    ctx.lineTo(15.5, -0.5);
    ctx.lineTo(8.5, -0.5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "#090d16";
  ctx.beginPath();
  ctx.arc(21.2, -16.2, 1.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(21.7, -16.7, 0.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = m.fur.nose;
  ctx.beginPath();
  ctx.ellipse(27.2, -14.8, 1.4, 1.1, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(25.5, -14.2);
  ctx.lineTo(31, -15);
  ctx.moveTo(25.5, -13.6);
  ctx.lineTo(30.8, -13.2);
  ctx.stroke();

  ctx.restore();
}

export default function MinkClimb({
  ref,
  participants = [],
  onWinner,
  darkMode = false,
  soundEnabled = true,
  startButtonClass = "bg-[#7C4D2B] hover:bg-[#633B1F]",
  winningTag = "Top of the canopy",
  recordingControl = null,
  durationSec = 15,
  onBusyChange,
  onReset,
  isRecording = false,
}) {
  const { containerRef, width: canvasWidth, dpr } = useContainerWidth(800, 320, 900, isRecording);
  const canvasRef = useRef(null);
  const animFrameRef = useRef(null);
  const audioRef = useRef(null);
  const winningTagRef = useRef(winningTag);
  const [status, setStatus] = useState("idle");
  const [displayRemainingSec, setDisplayRemainingSec] = useState(durationSec);
  const roundElapsedRef = useRef(0);
  const lastDisplayedTenthsRef = useRef(Math.round(durationSec * 10));
  const durationSecRef = useRef(durationSec);

  function getAudio() {
    if (!audioRef.current) {
      audioRef.current = createMinkAudio();
    }
    return audioRef.current;
  }

  useEffect(() => {
    winningTagRef.current = winningTag;
    durationSecRef.current = durationSec;
  }, [winningTag, durationSec]);

  useEffect(() => {
    if (status === "idle") {
      roundElapsedRef.current = 0;
      lastDisplayedTenthsRef.current = Math.round(durationSec * 10);
    }
  }, [durationSec, status]);

  useEffect(() => {
    getAudio().setMuted(!soundEnabled);
  }, [soundEnabled]);

  const validParticipants = participants.filter((p) => p.name.trim());
  const isCompact = canvasWidth < 520;
  const canvasHeight = isCompact ? 660 : 600;
  const canvasSizeRef = useRef({ width: canvasWidth, height: canvasHeight, dpr });

  useEffect(() => {
    canvasSizeRef.current = { width: canvasWidth, height: canvasHeight, dpr };
  }, [canvasWidth, canvasHeight, dpr]);

  const simRef = useRef({
    phase: "idle",
    minks: [],
    tiers: [],
    totalTiers: 0,
    tierSpacing: 140,
    currentTier: 0,
    cameraY: 0,
    targetCameraY: 0,
    phaseTimer: 0,
    countdownValue: 3,
    lastBeepedCount: null,
    winner: null,
    confetti: [],
    winnerBanner: null,
  });

  function buildSimulation(activeList) {
    const count = activeList.length;
    const totalTiers = Math.min(6, Math.max(3, Math.ceil(Math.log2(Math.max(2, count))) + 2));
    const tierSpacing = 140;
    const shuffled = [...activeList].sort(() => Math.random() - 0.5);
    const chosenWinner = shuffled[shuffled.length - 1];
    const losers = shuffled.slice(0, -1);

    const dropTierMap = new Map();
    const remainingLosers = [...losers];
    for (let t = 1; t < totalTiers; t++) {
      const roundsLeft = totalTiers - t;
      const dropCount = Math.ceil(remainingLosers.length / roundsLeft);
      const batch = remainingLosers.splice(0, dropCount);
      batch.forEach((p) => dropTierMap.set(p.id, t));
    }

    const tiers = [];
    for (let t = 0; t <= totalTiers; t++) {
      const y = -t * tierSpacing;
      if (t === 0) {
        tiers.push({
          tier: t,
          y,
          weakBranchIdx: -1,
          branches: [{ x: 0.5, width: 0.92, state: "solid", isGround: true }],
        });
      } else if (t === totalTiers) {
        tiers.push({
          tier: t,
          y,
          weakBranchIdx: -1,
          branches: [{ x: 0.5, width: 0.46, state: "solid", isCrown: true }],
        });
      } else {
        const weakBranchIdx = Math.floor(Math.random() * 3);
        tiers.push({
          tier: t,
          y,
          weakBranchIdx,
          branches: [
            { x: 0.21, width: 0.26, state: "solid", snapRotation: 0, snapOffsetY: 0 },
            { x: 0.5, width: 0.25, state: "solid", snapRotation: 0, snapOffsetY: 0 },
            { x: 0.79, width: 0.26, state: "solid", snapRotation: 0, snapOffsetY: 0 },
          ],
        });
      }
    }

    const minks = activeList.map((p, idx) => {
      const spread = count <= 1 ? 0 : (idx / (count - 1) - 0.5) * 0.58;
      return {
        participant: p,
        fur: FUR_PALETTES[idx % FUR_PALETTES.length],
        bandana: BANDANA_COLORS[idx % BANDANA_COLORS.length],
        dropTier: dropTierMap.get(p.id) || null,
        state: "standing",
        x: 0.5 + spread,
        y: 0,
        startX: 0.5 + spread,
        startY: 0,
        targetX: 0.5 + spread,
        targetY: 0,
        jumpProgress: 0,
        fallVy: 0,
        fallAlpha: 1,
        swayPhase: Math.random() * Math.PI * 2,
      };
    });

    let estimatedBaseDuration = 0;
    for (let t = 1; t <= totalTiers; t++) {
      if (t === totalTiers) {
        estimatedBaseDuration += 0.65;
      } else {
        const hasDrops = activeList.some((p) => dropTierMap.get(p.id) === t);
        estimatedBaseDuration += hasDrops ? 2.55 : 1.0;
      }
    }
    const timeScale = estimatedBaseDuration / Math.max(5, durationSecRef.current);

    simRef.current = {
      phase: "idle",
      minks,
      tiers,
      totalTiers,
      tierSpacing,
      currentTier: 0,
      cameraY: 0,
      targetCameraY: 0,
      phaseTimer: 0,
      timeScale,
      countdownValue: 3,
      lastBeepedCount: null,
      winner: chosenWinner,
      eliminatedOrder: [],
      confetti: [],
      winnerBanner: null,
    };
  }

  function startClimb() {
    if (validParticipants.length < 2) return;
    buildSimulation(validParticipants);
    roundElapsedRef.current = 0;
    lastDisplayedTenthsRef.current = Math.round(durationSec * 10);
    setDisplayRemainingSec(durationSec);
    const sim = simRef.current;
    sim.phase = "countdown";
    sim.phaseTimer = 0;
    sim.countdownValue = 3;
    sim.lastBeepedCount = 3;
    getAudio().playCountdownTick(false);
    setStatus("running");
  }

  function resetClimb() {
    buildSimulation(validParticipants);
    roundElapsedRef.current = 0;
    lastDisplayedTenthsRef.current = Math.round(durationSec * 10);
    setDisplayRemainingSec(durationSec);
    setStatus("idle");
    if (onWinner) onWinner(null);
  }

  function beginNextJump() {
    const sim = simRef.current;
    const nextTier = sim.currentTier + 1;
    if (nextTier > sim.totalTiers) return;

    sim.currentTier = nextTier;
    sim.phase = "jumping";
    sim.phaseTimer = 0;
    sim.targetCameraY = Math.max(0, (nextTier - 1) * sim.tierSpacing);
    getAudio().playClimb();

    const tierObj = sim.tiers[nextTier];
    const isFinalCrown = nextTier === sim.totalTiers;
    const weakIdx = tierObj.weakBranchIdx;
    const safeIndices = [0, 1, 2].filter((i) => i !== weakIdx);

    sim.minks.forEach((m, idx) => {
      if (m.state === "eliminated" || m.state === "falling") return;
      m.state = "jumping";
      m.startX = m.x;
      m.startY = m.y;
      m.jumpProgress = 0;

      if (isFinalCrown) {
        m.targetX = 0.5;
        m.targetY = tierObj.y;
      } else {
        const willDropHere = m.dropTier === nextTier;
        const branchIdx = willDropHere
          ? weakIdx
          : safeIndices[(idx + nextTier) % safeIndices.length];
        const branch = tierObj.branches[branchIdx];
        const jitter = ((idx % 5) - 2) * 0.022;
        m.targetX = branch.x + jitter;
        m.targetY = tierObj.y;
      }
    });
  }

  useEffect(() => {
    onBusyChange?.(status === "running");
  }, [status, onBusyChange]);

  useImperativeHandle(ref, () => ({
    start: () => {
      if (status !== "running") startClimb();
    },
    stop: resetClimb,
  }));

  useEffect(() => {
    if (status === "idle") {
      buildSimulation(validParticipants);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [participants]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let lastTime = performance.now();

    function render(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const sim = simRef.current;
      const { width: W, height: H, dpr: activeDpr } = canvasSizeRef.current;
      ctx.setTransform(activeDpr, 0, 0, activeDpr, 0, 0);
      const compactNow = W < 520;
      const minkScale = compactNow ? 1.15 : 1;

      sim.cameraY += (sim.targetCameraY - sim.cameraY) * Math.min(1, dt * 5);

      if (sim.phase !== "idle" && sim.phase !== "countdown" && sim.phase !== "finished") {
        roundElapsedRef.current += dt;
        const nextRem = Math.max(0, durationSecRef.current - roundElapsedRef.current);
        const tenths = Math.round(nextRem * 10);
        if (tenths !== lastDisplayedTenthsRef.current) {
          lastDisplayedTenthsRef.current = tenths;
          setDisplayRemainingSec(tenths / 10);
        }
      }

      const phaseDt = dt * (sim.timeScale || 1);

      if (sim.phase === "countdown") {
        sim.phaseTimer += dt;
        const stepDuration = 0.72;
        const elapsedSteps = Math.max(0, Math.floor(sim.phaseTimer / stepDuration));
        const currentCount = 3 - elapsedSteps;

        if (currentCount >= 1) {
          sim.countdownValue = currentCount;
          if (sim.lastBeepedCount !== currentCount) {
            sim.lastBeepedCount = currentCount;
            getAudio().playCountdownTick(false);
          }
        } else if (currentCount === 0) {
          sim.countdownValue = "CLIMB!";
          if (sim.lastBeepedCount !== 0) {
            sim.lastBeepedCount = 0;
            getAudio().playCountdownTick(true);
          }
        } else {
          beginNextJump();
        }
      } else if (sim.phase === "jumping") {
        sim.phaseTimer += phaseDt;
        const duration = 0.65;
        const t = Math.min(1, sim.phaseTimer / duration);

        sim.minks.forEach((m) => {
          if (m.state !== "jumping") return;
          m.jumpProgress = t;
          m.x = m.startX + (m.targetX - m.startX) * t;
          const arc = Math.sin(t * Math.PI) * 58;
          m.y = m.startY + (m.targetY - m.startY) * t - arc;
        });

        if (t >= 1) {
          sim.minks.forEach((m) => {
            if (m.state === "jumping") {
              m.y = m.targetY;
              m.state = sim.currentTier === sim.totalTiers ? "winner" : "standing";
            }
          });

          if (sim.currentTier === sim.totalTiers) {
            sim.phase = "finished";
            lastDisplayedTenthsRef.current = 0;
            setDisplayRemainingSec(0);
            setStatus("finished");
            getAudio().playVictory();
            sim.confetti = spawnConfettiBurst(W, H, { originYRatio: 0.35 });
            const runnerUp = sim.eliminatedOrder[sim.eliminatedOrder.length - 1];
            if (sim.winner) {
              sim.winnerBanner = {
                name: sim.winner.name.trim(),
                avatar: sim.winner.avatar || null,
                runnerUpName: runnerUp?.name?.trim() || null,
                scale: 0.65,
              };
            }
            if (onWinner && sim.winner) onWinner(sim.winner);
          } else {
            const tierObj = sim.tiers[sim.currentTier];
            const weakIdx = tierObj.weakBranchIdx;
            const hasDrops = sim.minks.some(
              (m) => m.state === "standing" && m.dropTier === sim.currentTier
            );
            if (hasDrops && weakIdx >= 0) {
              sim.phase = "creaking";
              sim.phaseTimer = 0;
              tierObj.branches[weakIdx].state = "creaking";
              getAudio().playCreak();
            } else {
              sim.phase = "pause";
              sim.phaseTimer = 0;
            }
          }
        }
      } else if (sim.phase === "pause") {
        sim.phaseTimer += phaseDt;
        if (sim.phaseTimer >= 0.35) beginNextJump();
      } else if (sim.phase === "creaking") {
        sim.phaseTimer += phaseDt;
        if (sim.phaseTimer >= 0.85) {
          const tierObj = sim.tiers[sim.currentTier];
          const weakIdx = tierObj.weakBranchIdx;
          if (weakIdx >= 0) {
            tierObj.branches[weakIdx].state = "snapped";
          }
          getAudio().playSnapAndFall();
          sim.minks.forEach((m) => {
            if (m.state === "standing" && m.dropTier === sim.currentTier) {
              m.state = "falling";
              m.fallVy = 35;
            }
          });
          sim.phase = "falling";
          sim.phaseTimer = 0;
        }
      } else if (sim.phase === "falling") {
        sim.phaseTimer += phaseDt;
        const tierObj = sim.tiers[sim.currentTier];
        const weakBranch = tierObj?.branches[tierObj.weakBranchIdx];
        if (weakBranch) {
          const rotDir = tierObj.weakBranchIdx === 0 ? -1 : 1;
          weakBranch.snapRotation =
            Math.min(0.65, Math.abs(weakBranch.snapRotation) + phaseDt * 1.6) * rotDir;
          weakBranch.snapOffsetY += phaseDt * 140;
        }

        sim.minks.forEach((m) => {
          if (m.state !== "falling") return;
          m.fallVy = Math.min(165, m.fallVy + phaseDt * 140);
          m.y += m.fallVy * phaseDt;
          m.swayPhase += phaseDt * 6;
          m.x += Math.sin(m.swayPhase) * 0.0025;
          m.fallAlpha = Math.max(0, 1 - sim.phaseTimer / 1.05);
        });

        if (sim.phaseTimer >= 1.05) {
          sim.minks.forEach((m) => {
            if (m.state === "falling") {
              m.state = "eliminated";
              sim.eliminatedOrder.push(m.participant);
            }
          });
          beginNextJump();
        }
      }

      if (sim.winnerBanner && sim.winnerBanner.scale < 1) {
        sim.winnerBanner.scale = Math.min(1, sim.winnerBanner.scale + dt * 4.5);
      }

      updateConfetti(sim.confetti, dt, 650);

      const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
      if (darkMode) {
        skyGrad.addColorStop(0, "#102a22");
        skyGrad.addColorStop(0.55, "#193f32");
        skyGrad.addColorStop(1, "#0d221b");
      } else {
        skyGrad.addColorStop(0, "#bbf7d0");
        skyGrad.addColorStop(0.5, "#6ee7b7");
        skyGrad.addColorStop(1, "#10b981");
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = darkMode ? "rgba(10, 28, 22, 0.55)" : "rgba(6, 95, 70, 0.14)";
      const bgTrees = [0.08, 0.24, 0.76, 0.92];
      bgTrees.forEach((tx, i) => {
        const bw = 42 + (i % 2) * 18;
        ctx.fillRect(tx * W - bw / 2, 0, bw, H);
      });

      ctx.save();
      const beamGrad = ctx.createRadialGradient(W * 0.5, 0, 10, W * 0.5, 0, H * 0.9);
      beamGrad.addColorStop(
        0,
        darkMode ? "rgba(253, 224, 71, 0.15)" : "rgba(255, 255, 225, 0.55)"
      );
      beamGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      const baseGroundScreenY = H - 55 + sim.cameraY;
      const topCrownScreenY = baseGroundScreenY - sim.totalTiers * sim.tierSpacing;

      ctx.save();
      const bottomHalfW = compactNow ? 52 : 72;
      const topHalfW = compactNow ? 34 : 46;
      const trunkTopY = Math.min(0, topCrownScreenY - 40);
      const trunkBottomY = baseGroundScreenY + 25;

      const trunkGrad = ctx.createLinearGradient(W / 2 - bottomHalfW, 0, W / 2 + bottomHalfW, 0);
      if (darkMode) {
        trunkGrad.addColorStop(0, "#382215");
        trunkGrad.addColorStop(0.3, "#543522");
        trunkGrad.addColorStop(0.7, "#472c1c");
        trunkGrad.addColorStop(1, "#2b190f");
      } else {
        trunkGrad.addColorStop(0, "#694127");
        trunkGrad.addColorStop(0.32, "#8c5a38");
        trunkGrad.addColorStop(0.72, "#75492c");
        trunkGrad.addColorStop(1, "#52311c");
      }

      ctx.fillStyle = trunkGrad;
      ctx.beginPath();
      ctx.moveTo(W / 2 - bottomHalfW - 18, trunkBottomY);
      ctx.quadraticCurveTo(
        W / 2 - bottomHalfW,
        trunkBottomY - 35,
        W / 2 - bottomHalfW + 4,
        trunkBottomY - 80
      );
      ctx.lineTo(W / 2 - topHalfW, trunkTopY);
      ctx.lineTo(W / 2 + topHalfW, trunkTopY);
      ctx.lineTo(W / 2 + bottomHalfW - 4, trunkBottomY - 80);
      ctx.quadraticCurveTo(
        W / 2 + bottomHalfW,
        trunkBottomY - 35,
        W / 2 + bottomHalfW + 18,
        trunkBottomY
      );
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = darkMode ? "rgba(22, 11, 5, 0.55)" : "rgba(58, 31, 14, 0.35)";
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      const barkOffsets = [-24, -12, 0, 12, 24];
      barkOffsets.forEach((offset, idx) => {
        ctx.beginPath();
        for (let y = trunkBottomY - 10; y > trunkTopY; y -= 55) {
          const wave = Math.sin(y * 0.02 + idx) * 4;
          if (y === trunkBottomY - 10) {
            ctx.moveTo(W / 2 + offset + wave, y);
          } else {
            ctx.lineTo(W / 2 + offset + wave, y);
          }
        }
        ctx.stroke();
      });

      ctx.strokeStyle = darkMode ? "rgba(22, 11, 5, 0.45)" : "rgba(58, 31, 14, 0.3)";
      ctx.lineWidth = 2;
      [180, 460].forEach((knotOffset, i) => {
        const ky = baseGroundScreenY - knotOffset;
        if (ky > -40 && ky < H + 40) {
          ctx.beginPath();
          ctx.ellipse(W / 2 + (i === 0 ? -12 : 12), ky, 6, 11, 0.1, 0, Math.PI * 2);
          ctx.stroke();
        }
      });
      ctx.restore();

      sim.tiers.forEach((tierObj) => {
        const screenY = baseGroundScreenY + tierObj.y;
        if (screenY < -90 || screenY > H + 90) return;

        tierObj.branches.forEach((b) => {
          const bx = b.x * W;
          const bw = b.width * W;
          const bh = b.isGround ? 36 : b.isCrown ? 26 : 16;

          ctx.save();
          let shakeX = 0;
          if (b.state === "creaking") {
            shakeX = Math.sin(now * 0.06) * 5;
          }
          ctx.translate(bx + shakeX, screenY + (b.snapOffsetY || 0));
          if (b.snapRotation) ctx.rotate(b.snapRotation);
          if (b.state === "snapped") {
            ctx.globalAlpha = Math.max(0, 1 - (b.snapOffsetY || 0) / 140);
          }

          if (b.isCrown) {
            ctx.fillStyle = "#291509";
            ctx.beginPath();
            ctx.arc(0, -14, 26, Math.PI, 0);
            ctx.lineTo(26, 4);
            ctx.lineTo(-26, 4);
            ctx.closePath();
            ctx.fill();

            const hollowGlow = ctx.createRadialGradient(0, -10, 2, 0, -10, 24);
            hollowGlow.addColorStop(0, "#fef08a");
            hollowGlow.addColorStop(1, "rgba(245, 158, 11, 0.2)");
            ctx.fillStyle = hollowGlow;
            ctx.beginPath();
            ctx.arc(0, -12, 21, Math.PI, 0);
            ctx.lineTo(21, 2);
            ctx.lineTo(-21, 2);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = "#d97706";
            ctx.beginPath();
            ctx.roundRect(-bw / 2, 0, bw, bh, 12);
            ctx.fill();

            ctx.fillStyle = "#fde047";
            ctx.beginPath();
            ctx.roundRect(-bw / 2 + 5, 1, bw - 10, 7, 6);
            ctx.fill();

            ctx.fillStyle = "#451a03";
            ctx.font = compactNow ? "bold 10px system-ui, sans-serif" : "bold 12px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("✨ GOLDEN HOLLOW ✨", 0, 19);
          } else if (b.isGround) {
            const groundGrad = ctx.createLinearGradient(0, 0, 0, bh + 20);
            groundGrad.addColorStop(0, darkMode ? "#166534" : "#15803d");
            groundGrad.addColorStop(1, darkMode ? "#052e16" : "#14532d");
            ctx.fillStyle = groundGrad;
            ctx.beginPath();
            ctx.moveTo(-bw / 2, 8);
            ctx.quadraticCurveTo(-bw * 0.25, -4, 0, 2);
            ctx.quadraticCurveTo(bw * 0.25, -4, bw / 2, 8);
            ctx.lineTo(bw / 2, bh + 20);
            ctx.lineTo(-bw / 2, bh + 20);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = darkMode ? "#22c55e" : "#86efac";
            for (let gx = -bw * 0.44; gx <= bw * 0.44; gx += 26) {
              ctx.beginPath();
              ctx.arc(gx, 3, 9, Math.PI, 0);
              ctx.fill();
            }
          } else {
            drawRealisticBranch(ctx, b, bw, bh, darkMode, b.state === "creaking");
          }

          ctx.restore();
        });
      });

      sim.minks.forEach((m, idx) => {
        if (m.state === "eliminated") return;

        const mx = m.x * W;
        const bounce =
          sim.phase === "countdown"
            ? Math.abs(Math.sin(now * 0.014 + idx * 0.7)) * 5
            : 0;
        const my = baseGroundScreenY + m.y - bounce;

        ctx.save();
        ctx.translate(mx, my);
        ctx.globalAlpha = m.state === "falling" ? m.fallAlpha : 1;

        if (m.state === "falling") {
          ctx.save();
          ctx.translate(0, -40);
          ctx.rotate(Math.sin(now * 0.025) * 0.45);
          ctx.fillStyle = "#f97316";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(-12, -4, 14, 5.5, -0.3, 0, Math.PI * 2);
          ctx.ellipse(12, -4, 14, 5.5, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = "#fef3c7";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, 16);
          ctx.stroke();
          ctx.restore();
        }

        drawAmericanMink(ctx, m, now, minkScale);

        if (m.state !== "winner") {
          const hasAvatar = Boolean(m.participant.avatar);
          const avR = compactNow ? 16 : 14;
          const avY = compactNow ? -50 : -44;

          if (hasAvatar) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(0, avY, avR, 0, Math.PI * 2);
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(m.participant.avatar, -avR, avY - avR, avR * 2, avR * 2);
            ctx.restore();

            ctx.beginPath();
            ctx.arc(0, avY, avR, 0, Math.PI * 2);
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = "#FFFFFF";
            ctx.stroke();
          }

          const label = m.participant.name.trim();
          ctx.save();
          ctx.font = compactNow
            ? "bold 14px system-ui, sans-serif"
            : "bold 12px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";

          const padX = compactNow ? 10 : 8;
          const pillH = compactNow ? 22 : 19;
          const maxPillW = Math.max(48, W - 24);
          const rawTextW = ctx.measureText(label).width;
          const pillW = Math.min(maxPillW, rawTextW + padX * 2);
          const maxTextW = Math.max(20, pillW - padX * 2);

          const pillY = hasAvatar
            ? avY - avR - pillH / 2 - 6
            : (compactNow ? -48 : -44) - pillH / 2;

          const minCenterX = -mx + 12 + pillW / 2;
          const maxCenterX = W - mx - 12 - pillW / 2;
          const pillCenterX =
            minCenterX <= maxCenterX ? Math.min(maxCenterX, Math.max(minCenterX, 0)) : 0;

          ctx.fillStyle = darkMode
            ? "rgba(15, 23, 42, 0.92)"
            : "rgba(255, 255, 255, 0.95)";
          ctx.beginPath();
          ctx.roundRect(pillCenterX - pillW / 2, pillY - pillH / 2, pillW, pillH, 7);
          ctx.fill();

          ctx.strokeStyle = darkMode
            ? "rgba(255, 255, 255, 0.25)"
            : "rgba(15, 23, 42, 0.15)";
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.fillStyle = darkMode ? "#f8fafc" : "#0f172a";
          ctx.fillText(label, pillCenterX, pillY + 0.5, maxTextW);
          ctx.restore();
        }

        ctx.restore();
      });

      drawCanopyShade(ctx, W, H, topCrownScreenY, now, darkMode);

      const aliveRemaining = sim.minks.filter((m) => m.state !== "eliminated").length;
      if (sim.minks.length > 0) {
        ctx.save();
        const badgeText = `Minks Left: ${aliveRemaining}`;
        ctx.font = "800 13px system-ui, sans-serif";
        const bw = ctx.measureText(badgeText).width + 24;
        ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
        ctx.beginPath();
        ctx.roundRect(W - bw - 16, 14, bw, 32, 10);
        ctx.fill();
        ctx.fillStyle = "#fef08a";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(badgeText, W - bw / 2 - 16, 30.5);
        ctx.restore();
      }

      drawConfetti(ctx, sim.confetti);
      drawWinnerBanner(ctx, W, H, sim.winnerBanner, {
        subtitle: winningTagRef.current,
      });

      if (sim.phase === "countdown") {
        const stepDuration = 0.72;
        const stepProgress = (sim.phaseTimer % stepDuration) / stepDuration;
        const scale = 1 + Math.sin(stepProgress * Math.PI) * 0.16;
        drawCountdownOverlay(ctx, W, H, sim.countdownValue, { scale });
      }

      animFrameRef.current = requestAnimationFrame(render);
    }

    animFrameRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [darkMode, onWinner]);

  return (
    <div className="space-y-4">
      <GameControls
        recordingControl={recordingControl}
        onStart={startClimb}
        startLabel={status === "finished" ? "Play Again" : "Start Mink Climb"}
        startDisabled={validParticipants.length < 2}
        hideStart={status === "running" || isRecording}
        accentClass={startButtonClass}
        statusBadge={status !== "idle" ? `Time: ${displayRemainingSec.toFixed(1)}s` : null}
      >
        <button
          type="button"
          onClick={() => {
            onReset?.();
            resetClimb();
          }}
          className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold transition"
        >
          Reset Tree
        </button>
      </GameControls>

      <div ref={containerRef} className="w-full">
        <canvas
          ref={canvasRef}
          width={Math.round(canvasWidth * dpr)}
          height={Math.round(canvasHeight * dpr)}
          className="block w-full h-auto rounded-xl border border-slate-200 dark:border-slate-700 shadow-md"
        />
      </div>
    </div>
  );
}