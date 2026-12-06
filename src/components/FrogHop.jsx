import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import GameControls from "./GameControls";

const FROG_PALETTES = [
  { skin: "#22c55e", dark: "#15803d", belly: "#bbf7d0", cheek: "#fb7185" },
  { skin: "#84cc16", dark: "#4d7c0f", belly: "#ecfccb", cheek: "#f472b6" },
  { skin: "#10b981", dark: "#047857", belly: "#a7f3d0", cheek: "#fb923c" },
  { skin: "#14b8a6", dark: "#0f766e", belly: "#99f6e4", cheek: "#f43f5e" },
  { skin: "#34d399", dark: "#059669", belly: "#d1fae5", cheek: "#e879f9" },
];

const CONFETTI_COLORS = [
  "#FF6B6B",
  "#FFD166",
  "#06D6A0",
  "#4EA8DE",
  "#9B5DE5",
  "#F15BB5",
  "#FFFFFF",
];

function createFrogAudio() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof window !== "undefined") {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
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
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.28 : 0.16));
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + (isGo ? 0.3 : 0.18));
    },
    playBoingHop: () => {
      const c = ensureContext();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.17);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    },
    playWobble: () => {
      const c = ensureContext();
      if (!c) return;
      const now = c.currentTime;
      [0, 0.22, 0.44].forEach((offset, i) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(130 - i * 12, now + offset);
        osc.frequency.linearRampToValueAtTime(95 - i * 10, now + offset + 0.14);
        gain.gain.setValueAtTime(0.06, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.16);
      });
    },
    playSplash: () => {
      const c = ensureContext();
      if (!c) return;
      const now = c.currentTime;

      const bufferSize = Math.floor(c.sampleRate * 0.28);
      const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.08));
      }
      const noise = c.createBufferSource();
      noise.buffer = buffer;

      const filter = c.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(750, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.25);

      const gain = c.createGain();
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      noise.start(now);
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

function spawnConfettiBurst(width, height) {
  const pieces = [];
  const origins = [
    { x: width * 0.25, y: height * 0.35 },
    { x: width * 0.75, y: height * 0.35 },
  ];

  origins.forEach((origin, sideIdx) => {
    for (let i = 0; i < 65; i++) {
      const baseAngle = sideIdx === 0 ? -Math.PI * 0.32 : -Math.PI * 0.68;
      const angle = baseAngle + (Math.random() - 0.5) * 0.95;
      const speed = 210 + Math.random() * 410;
      pieces.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 80,
        size: 6 + Math.random() * 6,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 12,
        shape: Math.random() > 0.35 ? "rect" : "circle",
      });
    }
  });

  return pieces;
}

function drawLilyPad(ctx, pad, now, darkMode) {
  const isWobbling = !pad.isGoal && pad.state === "wobbling";
  const wobbleAngle = isWobbling ? Math.sin(now * 0.055) * 0.12 : 0;
  const sinkOffsetY = pad.isGoal ? 0 : pad.sinkOffsetY || 0;

  ctx.save();
  ctx.translate(pad.x, pad.y + sinkOffsetY);
  ctx.rotate(wobbleAngle);
  if (!pad.isGoal && (pad.state === "sinking" || pad.state === "rising")) {
    ctx.globalAlpha = Math.max(0.15, Math.min(1, pad.sinkAlpha ?? 1));
  }

  const rx = pad.rx;
  const ry = pad.ry;

  ctx.strokeStyle = darkMode ? "rgba(186, 230, 253, 0.18)" : "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 3, rx + 7, ry + 4, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(2, 44, 34, 0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 5, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  const notchAngle = 0.28;
  const padGrad = ctx.createRadialGradient(-rx * 0.2, -ry * 0.2, 4, 0, 0, rx);
  if (isWobbling) {
    padGrad.addColorStop(0, "#fca5a5");
    padGrad.addColorStop(0.65, "#ef4444");
    padGrad.addColorStop(1, "#991b1b");
  } else if (pad.isGoal) {
    padGrad.addColorStop(0, "#fef08a");
    padGrad.addColorStop(0.65, "#eab308");
    padGrad.addColorStop(1, "#a16207");
  } else if (darkMode) {
    padGrad.addColorStop(0, "#34d399");
    padGrad.addColorStop(1, "#065f46");
  } else {
    padGrad.addColorStop(0, "#4ade80");
    padGrad.addColorStop(1, "#15803d");
  }

  ctx.fillStyle = padGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, rx, notchAngle, Math.PI * 2 - notchAngle);
  ctx.closePath();
  ctx.scale(1, ry / rx);
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = isWobbling ? "#fee2e2" : pad.isGoal ? "#fef9c3" : "#dcfce7";
  ctx.stroke();

  ctx.strokeStyle = "rgba(20, 83, 45, 0.35)";
  ctx.lineWidth = 1.2;
  for (let i = -2; i <= 2; i++) {
    const a = Math.PI + i * 0.36;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * rx * 0.72, Math.sin(a) * rx * 0.72);
    ctx.stroke();
  }

  ctx.restore();
}

function drawFrog(ctx, frog, now) {
  const isJumping = frog.state === "jumping";
  const isWinner = frog.state === "winner";
  const stretchX = isJumping ? 1.22 : isWinner ? 1.12 : 1;
  const stretchY = isJumping ? 0.82 : isWinner ? 1.06 : 1;

  ctx.save();
  ctx.scale(stretchX * 1.15, stretchY * 1.15);

  ctx.fillStyle = frog.palette.dark;
  ctx.beginPath();
  ctx.ellipse(-9, 2, 8, 5.5, isJumping ? -0.45 : -0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = frog.palette.dark;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(7, 2);
  ctx.lineTo(13, isJumping ? -2 : 5);
  ctx.lineTo(17, isJumping ? -4 : 5);
  ctx.stroke();

  ctx.fillStyle = frog.palette.skin;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -1, 14, 9.5, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = frog.palette.belly;
  ctx.beginPath();
  ctx.ellipse(3, 3.5, 8.5, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = frog.palette.cheek;
  ctx.globalAlpha *= 0.65;
  ctx.beginPath();
  ctx.ellipse(7, -1.5, 3.2, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const blink = Math.sin(now * 0.004 + frog.phase) > 0.985;
  ctx.fillStyle = frog.palette.skin;
  ctx.beginPath();
  ctx.arc(6.5, -10.5, 5.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (blink) {
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, -10.5);
    ctx.lineTo(9, -10.5);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(7.2, -10.8, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(8.4, -10.8, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isWinner) {
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(1, -15);
    ctx.lineTo(3, -22);
    ctx.lineTo(6.5, -17.5);
    ctx.lineTo(10, -22);
    ctx.lineTo(12, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawSplashRings(ctx, splashes) {
  if (!splashes || splashes.length === 0) return;
  splashes.forEach((s) => {
    const progress = 1 - s.alpha;
    const radius = 8 + progress * 28;
    ctx.save();
    ctx.globalAlpha = Math.max(0, s.alpha);
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, radius * 1.35, radius * 0.65, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });
}

function drawConfetti(ctx, confettiList) {
  if (!confettiList || confettiList.length === 0) return;
  ctx.save();
  confettiList.forEach((p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    if (p.shape === "rect") {
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size / 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
  ctx.restore();
}

function drawWinnerBanner(ctx, width, height, banner) {
  if (!banner) return;
  ctx.save();
  const scale = banner.scale ?? 1;
  const centerX = width / 2;
  const centerY = height * 0.22;
  ctx.translate(centerX, centerY);
  ctx.scale(scale, scale);

  ctx.font = "900 28px system-ui, sans-serif";
  const nameWidth = ctx.measureText(banner.name).width;
  const avatarPad = banner.avatar ? 64 : 0;
  const cardW = Math.min(width - 48, Math.max(300, nameWidth + 110 + avatarPad));
  const cardH = 88;
  const x = -cardW / 2;
  const y = -cardH / 2;

  ctx.shadowColor = "rgba(15, 23, 42, 0.45)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;

  const cardGrad = ctx.createLinearGradient(x, y, x, y + cardH);
  cardGrad.addColorStop(0, "#0F172A");
  cardGrad.addColorStop(1, "#1E293B");
  ctx.fillStyle = cardGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, cardH, 18);
  ctx.fill();

  ctx.shadowColor = "transparent";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#FDE047";
  ctx.stroke();

  let textCenterX = 0;
  if (banner.avatar) {
    const avR = 28;
    const avX = x + 46;
    const avY = 0;
    ctx.save();
    ctx.beginPath();
    ctx.arc(avX, avY, avR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(banner.avatar, avX - avR, avY - avR, avR * 2, avR * 2);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(avX, avY, avR, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#FDE047";
    ctx.stroke();
    textCenterX = 28;
  }

  ctx.fillStyle = "#FDE047";
  ctx.font = "800 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("LAST FROG STANDING", textCenterX, -20);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 28px system-ui, sans-serif";
  ctx.fillText(banner.name, textCenterX, 12, cardW - 44 - avatarPad);

  ctx.restore();
}

function pickRandomTrapIndices(padCount) {
  if (padCount <= 1) return [];
  const maxTraps = Math.max(1, padCount - 1);
  const trapTotal = 1 + Math.floor(Math.random() * maxTraps);
  const indices = Array.from({ length: padCount }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices.slice(0, trapTotal);
}

const FrogHop = forwardRef(function FrogHop(
  { participants = [], onWinner, darkMode = false, soundEnabled = true },
  ref
) {
  const canvasRef = useRef(null);
  const animFrameRef = useRef(null);
  const audioRef = useRef(null);
  const [status, setStatus] = useState("idle");

  if (!audioRef.current) {
    audioRef.current = createFrogAudio();
  }

  useEffect(() => {
    audioRef.current?.setMuted(!soundEnabled);
  }, [soundEnabled]);

  const validParticipants = participants.filter((p) => p.name.trim());

  const simRef = useRef({
    phase: "idle", // "idle" | "countdown" | "jumping" | "pause" | "wobbling" | "sinking" | "rising" | "finished"
    frogs: [],
    columns: [],
    totalSteps: 8,
    cameraX: 0,
    targetCameraX: 0,
    phaseTimer: 0,
    countdownValue: 3,
    lastBeepedCount: null,
    winner: null,
    splashes: [],
    confetti: [],
    winnerBanner: null,
  });

  function buildSimulation(activeList, canvasW = 860, canvasH = 480) {
    const count = activeList.length;
    const totalSteps = Math.max(7, Math.min(18, count + 4));
    const startX = 95;
    const stepSpacing = 145;
    const goalX = startX + totalSteps * stepSpacing;

    const shuffled = [...activeList].sort(() => Math.random() - 0.5);
    const chosenWinner = shuffled[0] || null;
    const losers = shuffled.slice(1);

    const maxDropStep = Math.max(2, totalSteps - 2);
    const dropStepMap = new Map();
    const availableSteps = [];
    for (let s = 1; s <= maxDropStep; s++) {
      availableSteps.push(s);
    }
    for (let i = availableSteps.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [availableSteps[i], availableSteps[j]] = [availableSteps[j], availableSteps[i]];
    }

    losers.forEach((p, idx) => {
      const step = availableSteps[idx % availableSteps.length];
      dropStepMap.set(p.id, step);
    });

    const topPad = 85;
    const bottomPad = 65;
    const usableH = Math.max(180, canvasH - topPad - bottomPad);

    const columns = [];
    for (let s = 0; s <= totalSteps; s++) {
      const x = startX + s * stepSpacing;
      if (s === 0) {
        const pads = activeList.map((_, idx) => {
          const y =
            count === 1
              ? topPad + usableH * 0.5
              : topPad + (idx / (count - 1)) * usableH;
          return {
            id: `c0-p${idx}`,
            x,
            y,
            rx: 34,
            ry: 21,
            state: "solid",
            sinkOffsetY: 0,
            sinkAlpha: 1,
            isGoal: false,
            willCollapse: false,
          };
        });
        columns.push({ step: s, x, pads, trapPadIndices: [] });
      } else if (s === totalSteps) {
        columns.push({
          step: s,
          x: goalX,
          pads: [
            {
              id: `goal`,
              x: goalX,
              y: topPad + usableH * 0.5,
              rx: 48,
              ry: 30,
              state: "solid",
              sinkOffsetY: 0,
              sinkAlpha: 1,
              isGoal: true,
              willCollapse: false,
            },
          ],
          trapPadIndices: [],
        });
      } else {
        const rows = count > 18 ? 6 : count > 10 ? 5 : 4;
        const trapPadIndices = pickRandomTrapIndices(rows);
        const pads = Array.from({ length: rows }, (_, rIdx) => {
          const y = topPad + ((rIdx + 0.5) / rows) * usableH + (Math.random() - 0.5) * 12;
          return {
            id: `c${s}-p${rIdx}`,
            x,
            y,
            rx: 32,
            ry: 19,
            state: "solid",
            sinkOffsetY: 0,
            sinkAlpha: 1,
            isGoal: false,
            willCollapse: false,
          };
        });
        columns.push({ step: s, x, pads, trapPadIndices });
      }
    }

    const frogs = activeList.map((p, idx) => {
      const startPad = columns[0].pads[idx];
      const hopReach = Math.random() < 0.45 ? 2 : 1;
      const arcBoost = 44 + Math.random() * 28;
      return {
        participant: p,
        palette: FROG_PALETTES[idx % FROG_PALETTES.length],
        dropStep: dropStepMap.get(p.id) ?? null,
        hopReach,
        arcBoost,
        stepIndex: 0,
        state: "idle",
        x: startPad.x,
        y: startPad.y,
        startX: startPad.x,
        startY: startPad.y,
        targetX: startPad.x,
        targetY: startPad.y,
        landedPad: null,
        hopArc: 0,
        sinkOffsetY: 0,
        sinkAlpha: 1,
        phase: Math.random() * Math.PI * 2,
      };
    });

    simRef.current = {
      phase: "idle",
      frogs,
      columns,
      totalSteps,
      cameraX: 0,
      targetCameraX: 0,
      phaseTimer: 0,
      countdownValue: 3,
      lastBeepedCount: null,
      winner: chosenWinner,
      splashes: [],
      confetti: [],
      winnerBanner: null,
    };
  }

  function startHopGame() {
    if (validParticipants.length < 2) return;
    const canvas = canvasRef.current;
    buildSimulation(validParticipants, canvas?.width || 860, canvas?.height || 480);
    const sim = simRef.current;
    sim.phase = "countdown";
    sim.phaseTimer = 0;
    sim.countdownValue = 3;
    sim.lastBeepedCount = 3;
    audioRef.current.playCountdownTick(false);
    setStatus("running");
  }

  function resetHopGame() {
    const canvas = canvasRef.current;
    buildSimulation(validParticipants, canvas?.width || 860, canvas?.height || 480);
    setStatus("idle");
    if (onWinner) onWinner(null);
  }

  function finishWithWinner(sim, winnerFrog, canvas) {
    sim.phase = "finished";
    setStatus("finished");
    if (winnerFrog) {
      winnerFrog.state = "winner";
      sim.winner = winnerFrog.participant;
      const W = canvas?.width || 860;
      const H = canvas?.height || 480;
      sim.confetti = spawnConfettiBurst(W, H);
      sim.winnerBanner = {
        name: winnerFrog.participant.name.trim(),
        avatar: winnerFrog.participant.avatar || null,
        scale: 0.65,
      };
      audioRef.current.playVictory();
      if (onWinner) onWinner(winnerFrog.participant);
    }
  }

  function beginNextHop() {
    const sim = simRef.current;
    const alive = sim.frogs.filter(
      (f) => f.state !== "eliminated" && f.state !== "sinking"
    );

    if (alive.length === 0) {
      finishWithWinner(sim, null, canvasRef.current);
      return;
    }

    const isLastFrogSolo = alive.length === 1;
    if (isLastFrogSolo && alive[0].stepIndex >= sim.totalSteps) {
      finishWithWinner(sim, alive[0], canvasRef.current);
      return;
    }

    sim.phase = "jumping";
    sim.phaseTimer = 0;
    audioRef.current.playBoingHop();

    let furthestX = 0;

    sim.frogs.forEach((f, idx) => {
      if (f.state === "eliminated" || f.state === "sinking") return;

      const maxAllowedStep = isLastFrogSolo ? sim.totalSteps : sim.totalSteps - 1;
      const desiredReach = isLastFrogSolo
        ? Math.min(2, sim.totalSteps - f.stepIndex)
        : Math.random() < 0.45
          ? f.hopReach
          : f.hopReach === 2
            ? 1
            : 2;

      let nextStep = Math.min(maxAllowedStep, f.stepIndex + Math.max(1, desiredReach));
      if (!isLastFrogSolo && f.dropStep !== null && f.stepIndex < f.dropStep && nextStep > f.dropStep) {
        nextStep = f.dropStep;
      }

      const col = sim.columns[nextStep];
      f.stepIndex = nextStep;
      f.state = "jumping";
      f.startX = f.x;
      f.startY = f.y;
      f.hopArc = 0;

      if (nextStep === sim.totalSteps && col.pads[0]?.isGoal) {
        const goalPad = col.pads[0];
        f.targetX = goalPad.x;
        f.targetY = goalPad.y;
        f.landedPad = goalPad;
        goalPad.willCollapse = false;
      } else {
        const trapSet = new Set(col.trapPadIndices || []);
        const trapPads = col.pads.filter((_, i) => trapSet.has(i));
        const safePads = col.pads.filter((_, i) => !trapSet.has(i));

        const shouldDropNow =
          !isLastFrogSolo && f.dropStep !== null && f.dropStep <= nextStep;

        if (shouldDropNow && trapPads.length > 0) {
          const pad = trapPads[(idx + nextStep) % trapPads.length];
          const jitterY = ((idx % 3) - 1) * 4;
          f.targetX = pad.x;
          f.targetY = pad.y + jitterY;
          f.landedPad = pad;
          pad.willCollapse = true;
        } else {
          const pool = safePads.length > 0 ? safePads : col.pads;
          const pad = pool[(idx + nextStep) % pool.length];
          const jitterY = ((idx % 3) - 1) * 5;
          f.targetX = pad.x;
          f.targetY = pad.y + jitterY;
          f.landedPad = pad;
        }
      }

      if (f.targetX > furthestX) furthestX = f.targetX;
    });

    const canvas = canvasRef.current;
    const viewW = canvas ? canvas.width : 860;
    sim.targetCameraX = Math.max(0, furthestX - viewW * 0.62);
  }

  useImperativeHandle(ref, () => ({
    start: () => {
      if (status !== "running") startHopGame();
    },
  }));

  useEffect(() => {
    if (status !== "running") {
      const canvas = canvasRef.current;
      buildSimulation(validParticipants, canvas?.width || 860, canvas?.height || 480);
      setStatus("idle");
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
      const W = canvas.width;
      const H = canvas.height;

      sim.cameraX += (sim.targetCameraX - sim.cameraX) * Math.min(1, dt * 5);

      if (sim.phase === "countdown") {
        sim.phaseTimer += dt;
        const stepDuration = 0.72;
        const elapsedSteps = Math.floor(sim.phaseTimer / stepDuration);
        const currentCount = 3 - elapsedSteps;

        if (currentCount >= 1) {
          sim.countdownValue = currentCount;
          if (sim.lastBeepedCount !== currentCount) {
            sim.lastBeepedCount = currentCount;
            audioRef.current.playCountdownTick(false);
          }
        } else if (currentCount === 0) {
          sim.countdownValue = "HOP!";
          if (sim.lastBeepedCount !== 0) {
            sim.lastBeepedCount = 0;
            audioRef.current.playCountdownTick(true);
          }
        } else {
          beginNextHop();
        }
      } else if (sim.phase === "jumping") {
        sim.phaseTimer += dt;
        const duration = 0.65;
        const t = Math.min(1, sim.phaseTimer / duration);

        sim.frogs.forEach((f) => {
          if (f.state !== "jumping") return;
          const easedT = Math.min(1, t * (0.92 + (f.hopReach - 1) * 0.14));
          f.x = f.startX + (f.targetX - f.startX) * easedT;
          const baseY = f.startY + (f.targetY - f.startY) * easedT;
          f.hopArc = Math.sin(easedT * Math.PI) * f.arcBoost;
          f.y = baseY;
        });

        if (t >= 1) {
          sim.frogs.forEach((f) => {
            if (f.state === "jumping") {
              f.x = f.targetX;
              f.y = f.targetY;
              f.hopArc = 0;
              f.state = "idle";
            }
          });

          const collapsingPads = new Set();
          const droppingFrogs = [];

          sim.frogs.forEach((f) => {
            if (f.state === "idle" && f.landedPad?.willCollapse && !f.landedPad.isGoal) {
              collapsingPads.add(f.landedPad);
              droppingFrogs.push(f);
            }
          });

          if (collapsingPads.size > 0 && droppingFrogs.length > 0) {
            sim.phase = "wobbling";
            sim.phaseTimer = 0;
            collapsingPads.forEach((pad) => {
              pad.state = "wobbling";
            });
            audioRef.current.playWobble();
          } else {
            const remaining = sim.frogs.filter((f) => f.state !== "eliminated");
            if (remaining.length === 1 && remaining[0].stepIndex >= sim.totalSteps) {
              finishWithWinner(sim, remaining[0], canvas);
            } else {
              sim.phase = "pause";
              sim.phaseTimer = 0.25;
            }
          }
        }
      } else if (sim.phase === "pause") {
        sim.phaseTimer -= dt;
        if (sim.phaseTimer <= 0) {
          beginNextHop();
        }
      } else if (sim.phase === "wobbling") {
        sim.phaseTimer += dt;
        if (sim.phaseTimer >= 0.78) {
          const sinkingPads = new Set();
          sim.frogs.forEach((f) => {
            if (f.state === "idle" && f.landedPad?.willCollapse && !f.landedPad.isGoal) {
              f.state = "sinking";
              f.sinkOffsetY = 0;
              f.sinkAlpha = 1;
              sinkingPads.add(f.landedPad);
              sim.splashes.push({ x: f.x, y: f.y + 6, alpha: 1 });
            }
          });
          sinkingPads.forEach((pad) => {
            pad.state = "sinking";
          });
          audioRef.current.playSplash();
          sim.phase = "sinking";
          sim.phaseTimer = 0;
        }
      } else if (sim.phase === "sinking") {
        sim.phaseTimer += dt;
        const sinkingPads = new Set();

        sim.frogs.forEach((f) => {
          if (f.state !== "sinking") return;
          f.sinkOffsetY += dt * 58;
          f.sinkAlpha = Math.max(0, 1 - sim.phaseTimer / 0.75);
          if (f.landedPad && !f.landedPad.isGoal) sinkingPads.add(f.landedPad);
        });

        sinkingPads.forEach((pad) => {
          pad.sinkOffsetY = (pad.sinkOffsetY || 0) + dt * 55;
          pad.sinkAlpha = Math.max(0.15, 1 - sim.phaseTimer / 0.75);
        });

        if (sim.phaseTimer >= 0.75) {
          sim.frogs.forEach((f) => {
            if (f.state === "sinking") {
              f.state = "eliminated";
            }
          });

          const remaining = sim.frogs.filter((f) => f.state !== "eliminated");
          if (remaining.length === 1 && remaining[0].stepIndex >= sim.totalSteps) {
            finishWithWinner(sim, remaining[0], canvas);
          } else {
            // Lily pads bob back up to the surface for the next round
            sim.columns.forEach((col) => {
              col.pads.forEach((pad) => {
                if (!pad.isGoal && pad.state === "sinking") {
                  pad.state = "rising";
                  pad.willCollapse = false;
                }
              });
            });
            sim.phase = "rising";
            sim.phaseTimer = 0;
          }
        }
      } else if (sim.phase === "rising") {
        sim.phaseTimer += dt;
        const riseDuration = 0.4;
        const rProgress = Math.min(1, sim.phaseTimer / riseDuration);

        sim.columns.forEach((col) => {
          col.pads.forEach((pad) => {
            if (!pad.isGoal && pad.state === "rising") {
              pad.sinkOffsetY = (pad.sinkOffsetY || 0) * (1 - rProgress);
              pad.sinkAlpha = 0.15 + rProgress * 0.85;
            }
          });
        });

        if (rProgress >= 1) {
          sim.columns.forEach((col) => {
            col.pads.forEach((pad) => {
              if (!pad.isGoal) {
                pad.state = "solid";
                pad.sinkOffsetY = 0;
                pad.sinkAlpha = 1;
                pad.willCollapse = false;
              }
            });
          });
          beginNextHop();
        }
      }

      if (sim.splashes.length > 0) {
        sim.splashes.forEach((s) => {
          s.alpha -= dt * 1.6;
        });
        sim.splashes = sim.splashes.filter((s) => s.alpha > 0);
      }

      if (sim.winnerBanner && sim.winnerBanner.scale < 1) {
        sim.winnerBanner.scale = Math.min(1, sim.winnerBanner.scale + dt * 4.5);
      }

      if (sim.confetti.length > 0) {
        sim.confetti.forEach((p) => {
          p.vy += 650 * dt;
          p.vx *= 0.99;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rotation += p.rotSpeed * dt;
        });
      }

      const pondGrad = ctx.createLinearGradient(0, 0, W, H);
      if (darkMode) {
        pondGrad.addColorStop(0, "#083344");
        pondGrad.addColorStop(0.5, "#0e7490");
        pondGrad.addColorStop(1, "#164e63");
      } else {
        pondGrad.addColorStop(0, "#38bdf8");
        pondGrad.addColorStop(0.5, "#0ea5e9");
        pondGrad.addColorStop(1, "#0284c7");
      }
      ctx.fillStyle = pondGrad;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.translate(-sim.cameraX, 0);

      const maxWorldX = (sim.totalSteps + 2) * 155;
      ctx.strokeStyle = darkMode
        ? "rgba(224, 242, 254, 0.08)"
        : "rgba(255, 255, 255, 0.18)";
      ctx.lineWidth = 1.6;
      for (let wx = 40; wx < maxWorldX; wx += 180) {
        for (let wy = 50; wy < H - 30; wy += 95) {
          const drift = Math.sin(now * 0.002 + wx * 0.02 + wy) * 12;
          ctx.beginPath();
          ctx.moveTo(wx + drift, wy);
          ctx.lineTo(wx + 44 + drift, wy);
          ctx.stroke();
        }
      }

      sim.columns.forEach((col) => {
        col.pads.forEach((pad) => {
          drawLilyPad(ctx, pad, now, darkMode);
        });
      });

      drawSplashRings(ctx, sim.splashes);

      sim.frogs.forEach((f) => {
        if (f.state === "eliminated") return;

        const idleBob =
          f.state === "idle" ? Math.sin(now * 0.006 + f.phase) * 2 : 0;
        const drawX = f.x;
        const drawY = f.y + (f.sinkOffsetY || 0) - f.hopArc + idleBob;

        ctx.save();
        ctx.translate(drawX, drawY);
        ctx.globalAlpha = f.state === "sinking" ? f.sinkAlpha : 1;

        drawFrog(ctx, f, now);

        if (f.state !== "winner") {
          const hasAvatar = Boolean(f.participant.avatar);
          const avR = 13;
          const avY = -36;

          if (hasAvatar) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(0, avY, avR, 0, Math.PI * 2);
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(f.participant.avatar, -avR, avY - avR, avR * 2, avR * 2);
            ctx.restore();

            ctx.beginPath();
            ctx.arc(0, avY, avR, 0, Math.PI * 2);
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = "#FFFFFF";
            ctx.stroke();
          }

          const label = f.participant.name;
          ctx.font = "bold 12px system-ui, sans-serif";
          const textW = ctx.measureText(label).width;
          const pillY = hasAvatar ? avY - avR - 14 : -32;

          ctx.fillStyle = darkMode
            ? "rgba(15, 23, 42, 0.92)"
            : "rgba(255, 255, 255, 0.94)";
          ctx.beginPath();
          ctx.roundRect(-textW / 2 - 7, pillY - 10, textW + 14, 17, 7);
          ctx.fill();

          ctx.fillStyle = darkMode ? "#f8fafc" : "#0f172a";
          ctx.textAlign = "center";
          ctx.fillText(label, 0, pillY + 2);
        }

        ctx.restore();
      });

      ctx.restore();

      const aliveRemaining = sim.frogs.filter((f) => f.state !== "eliminated").length;
      if (sim.frogs.length > 0) {
        ctx.save();
        const badgeText = `Frogs Left: ${aliveRemaining}`;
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
      drawWinnerBanner(ctx, W, H, sim.winnerBanner);

      if (sim.phase === "countdown") {
        const stepDuration = 0.72;
        const stepProgress = (sim.phaseTimer % stepDuration) / stepDuration;
        const scale = 1 + Math.sin(stepProgress * Math.PI) * 0.22;
        const isGo = sim.countdownValue === "HOP!";

        ctx.save();
        ctx.translate(W / 2, H * 0.45);
        ctx.scale(scale, scale);

        ctx.fillStyle = darkMode
          ? "rgba(15, 23, 42, 0.88)"
          : "rgba(255, 255, 255, 0.94)";
        ctx.strokeStyle = isGo ? "#10b981" : "#f59e0b";
        ctx.lineWidth = 5;
        ctx.beginPath();
        if (isGo) {
          ctx.roundRect(-92, -44, 184, 88, 28);
        } else {
          ctx.arc(0, 0, 54, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isGo ? "#10b981" : darkMode ? "#fbbf24" : "#d97706";
        ctx.font = isGo
          ? "900 44px system-ui, sans-serif"
          : "900 56px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(sim.countdownValue), 0, 3);
        ctx.restore();
      }

      animFrameRef.current = requestAnimationFrame(render);
    }

    animFrameRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animFrameRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [darkMode, onWinner]);

  const winnerName = simRef.current.winner?.name?.trim();
  const canvasHeight = Math.max(440, Math.min(620, validParticipants.length * 56 + 140));

  return (
    <div className="space-y-4">
      <GameControls
        onStart={startHopGame}
        startLabel={
          status === "idle"
            ? "Start Frog Hop"
            : status === "running"
              ? "Hopping..."
              : "Hop Again"
        }
        startDisabled={validParticipants.length < 2 || status === "running"}
        accentClass="bg-emerald-600 hover:bg-emerald-700"
        statusBadge={status === "finished" && winnerName ? `Winner: ${winnerName}` : null}
        badgeClass="bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800"
      >
        <button
          type="button"
          onClick={resetHopGame}
          className="px-3.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold transition"
        >
          Reset Pond
        </button>
      </GameControls>

      <canvas
        ref={canvasRef}
        width={860}
        height={canvasHeight}
        className="w-full h-auto rounded-xl border border-slate-200 dark:border-slate-700 shadow-md"
      />
    </div>
  );
});

export default FrogHop;