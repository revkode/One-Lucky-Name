import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { useContainerWidth } from "../hooks/useContainerWidth";
import { drawConfetti, spawnConfettiBurst, updateConfetti } from "../utils/confetti";
import { createBaseSoundFX } from "../utils/createBaseSoundFX";
import { drawCountdownOverlay } from "../utils/drawCountdownOverlay";
import { drawTimerBadge } from "../utils/drawTimerBadge";
import { drawWinnerBanner } from "../utils/drawWinnerBanner";
import GameControls from "./GameControls";

const APRON_COLORS = [
  "#DC2626",
  "#D97706",
  "#059669",
  "#2563EB",
  "#7C3AED",
  "#DB2777",
  "#EA580C",
  "#0D9488",
];

// Deterministic criss-cross chunky fry layout in the bowl
const FRY_PIECES = [
  { dx: -14, dy: -16, rot: -0.65, len: 16 },
  { dx: 12, dy: -16, rot: 0.7, len: 15 },
  { dx: -5, dy: -18, rot: 0.35, len: 17 },
  { dx: 5, dy: -18, rot: -0.4, len: 16 },
  { dx: -11, dy: -22, rot: 0.55, len: 16 },
  { dx: 10, dy: -22, rot: -0.6, len: 16 },
  { dx: 0, dy: -23, rot: -0.15, len: 17 },
  { dx: -8, dy: -26, rot: -0.48, len: 15 },
  { dx: 8, dy: -26, rot: 0.52, len: 15 },
  { dx: -2, dy: -28, rot: 0.28, len: 15 },
  { dx: 3, dy: -29, rot: -0.32, len: 14 },
  { dx: -6, dy: -31, rot: 0.62, len: 14 },
];

const CURD_PIECES = [
  { dx: -11, dy: -23, rx: 4.5, ry: 3.1, rot: 0.2 },
  { dx: 9, dy: -24, rx: 4.8, ry: 3.2, rot: -0.3 },
  { dx: -2, dy: -26, rx: 5.0, ry: 3.4, rot: 0.1 },
  { dx: -13, dy: -29, rx: 4.3, ry: 3.0, rot: -0.4 },
  { dx: 5, dy: -30, rx: 4.7, ry: 3.2, rot: 0.35 },
  { dx: 13, dy: -29, rx: 4.2, ry: 2.9, rot: -0.2 },
  { dx: -6, dy: -33, rx: 4.6, ry: 3.2, rot: 0.15 },
  { dx: 2, dy: -35, rx: 4.8, ry: 3.3, rot: -0.25 },
  { dx: -1, dy: -38, rx: 4.4, ry: 3.0, rot: 0.4 },
];

function createPoutineSoundFX() {
  const base = createBaseSoundFX();
  return {
    countdownBeep: base.countdownBeep,
    winFanfare: base.winFanfare,
    curdSqueak() {
      const audio = base.getContext();
      if (!audio) return;
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(620 + Math.random() * 140, now);
      osc.frequency.exponentialRampToValueAtTime(980 + Math.random() * 160, now + 0.08);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    },
    errorBuzzer() {
      const audio = base.getContext();
      if (!audio) return;
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(125, now + 0.22);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.1, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    },
  };
}

function createChefs(participants) {
  return participants
    .filter((p) => p.name.trim())
    .map((p, index) => ({
      id: p.id,
      name: p.name.trim(),
      apronColor: APRON_COLORS[index % APRON_COLORS.length],
      avatar: p.avatar || null,
      score: 0,
      targetFinalScore: 80,
      friesProgress: 0,
      curdsProgress: 0,
      gravyProgress: 0,
      stageLabel: "",
      midCurveBoost: (Math.random() - 0.5) * 0.24,
      armLift: 0,
      ladleAngle: 0,
      phase: Math.random() * Math.PI * 2,
      isChosenWinner: false,
      willMakeError: false,
      errorStage: 0,
      errorAtNorm: 1,
      errorReason: "",
      eliminated: false,
      lastDropTime: 0,
    }));
}

export default function PoutineMaster({
  ref,
  participants = [],
  onWinner,
  darkMode = false,
  soundEnabled = true,
  startButtonClass = "bg-amber-700 hover:bg-amber-800",
  winningTag = "Best poutine made",
  recordingControl = null,
  durationSec = 15,
  onBusyChange,
  onReset,
  isRecording = false,
}) {
  const { containerRef, width: canvasWidth, dpr } = useContainerWidth(860, 320, 960, isRecording);
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const chefsRef = useRef([]);
  const dropsRef = useRef([]);
  const winnerDeclaredRef = useRef(false);
  const remainingSecRef = useRef(14);
  const countdownTextRef = useRef(null);
  const confettiRef = useRef([]);
  const winnerBannerRef = useRef(null);
  const soundRef = useRef(null);

  function getSound() {
    if (!soundRef.current) {
      soundRef.current = createPoutineSoundFX();
    }
    return soundRef.current;
  }

  const [status, setStatus] = useState("idle");

  const validParticipants = participants.filter((p) => p.name.trim());
  const isCompact = canvasWidth < 520;
  const count = validParticipants.length;
  const cols = count === 0 ? 1 : isCompact ? Math.min(2, count) : Math.min(4, count);
  const rows = Math.max(1, Math.ceil(count / cols));
  const rowHeight = isCompact ? 225 : 245;
  const topHeaderPad = 68;
  const canvasHeight = Math.max(isCompact ? 440 : 460, topHeaderPad + rows * rowHeight + 24);

  function initIdleScene() {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    chefsRef.current = createChefs(validParticipants);
    dropsRef.current = [];
    winnerDeclaredRef.current = false;
    remainingSecRef.current = durationSec;
    countdownTextRef.current = null;
    confettiRef.current = [];
    winnerBannerRef.current = null;
    drawFrame(0);
  }

  function resetGame() {
    initIdleScene();
    setStatus("idle");
  }

  function drawAwning(ctx, width) {
    const stripeW = 36;
    const awningH = 26;
    const numStripes = Math.ceil(width / stripeW) + 1;

    for (let i = 0; i < numStripes; i++) {
      const sx = i * stripeW;
      ctx.fillStyle = i % 2 === 0 ? "#B91C1C" : "#FEF3C7";
      ctx.fillRect(sx, 0, stripeW, awningH);

      ctx.beginPath();
      ctx.arc(sx + stripeW / 2, awningH, stripeW / 2, 0, Math.PI);
      ctx.fill();
    }

    ctx.strokeStyle = "rgba(15, 23, 42, 0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, awningH + 2);
    ctx.lineTo(width, awningH + 2);
    ctx.stroke();
  }

  function drawPoutineBowl(ctx, x, counterY, chef, timeSec, isLeaderGlow) {
    const scale = isCompact ? 0.88 : 1;
    const bowlX = x + 24 * scale;
    const bowlY = counterY - 4;

    ctx.save();
    ctx.translate(bowlX, bowlY);

    if (isLeaderGlow) {
      ctx.save();
      ctx.shadowColor = "#FDE047";
      ctx.shadowBlur = 18;
      ctx.fillStyle = "rgba(253, 224, 71, 0.22)";
      ctx.beginPath();
      ctx.ellipse(0, -24 * scale, 30 * scale, 22 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 1. Chunky golden-brown French fries piled criss-cross in the bowl
    const fryCount = Math.round(chef.friesProgress * FRY_PIECES.length);
    for (let i = 0; i < fryCount; i++) {
      const f = FRY_PIECES[i];
      ctx.save();
      ctx.translate(f.dx * scale, f.dy * scale);
      ctx.rotate(f.rot);
      ctx.fillStyle = i % 2 === 0 ? "#FACC15" : "#F59E0B";
      ctx.strokeStyle = "#92400E";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(
        (-f.len / 2) * scale,
        -3.5 * scale,
        f.len * scale,
        7 * scale,
        2
      );
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 2. Squeaky white cheese curds piled on top of the fries
    const curdCount = Math.round(chef.curdsProgress * CURD_PIECES.length);
    for (let i = 0; i < curdCount; i++) {
      const c = CURD_PIECES[i];
      ctx.save();
      ctx.translate(c.dx * scale, c.dy * scale);
      ctx.rotate(c.rot);
      ctx.fillStyle = "#FFFBEB";
      ctx.strokeStyle = "#D6D3D1";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, 0, c.rx * scale, c.ry * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3. Rich glossy brown gravy ladled over fries & curds
    if (chef.gravyProgress > 0.05) {
      const g = Math.min(1, chef.gravyProgress);
      ctx.save();
      ctx.fillStyle = "rgba(120, 53, 15, 0.92)";
      ctx.beginPath();
      ctx.ellipse(0, -29 * scale, 18 * scale * g, 7 * scale * g, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glossy highlight on gravy
      ctx.fillStyle = "rgba(217, 119, 6, 0.45)";
      ctx.beginPath();
      ctx.ellipse(-4 * scale, -30 * scale, 8 * scale * g, 2.5 * scale * g, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Gravy drips down the mound
      [-11, -3, 5, 12].forEach((dx, idx) => {
        const dripH = (5 + (idx % 2) * 5) * scale * g;
        ctx.fillStyle = "rgba(120, 53, 15, 0.92)";
        ctx.beginPath();
        ctx.roundRect(dx * scale - 2 * scale, -28 * scale, 4 * scale, dripH, 2);
        ctx.fill();
      });

      // Rising steam wisps
      ctx.strokeStyle = darkMode
        ? "rgba(255, 255, 255, 0.3)"
        : "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      [-8, 6].forEach((sx, i) => {
        const drift = Math.sin(timeSec * 3.5 + i * 2 + chef.phase) * 4;
        const topY = -38 * scale;
        ctx.beginPath();
        ctx.moveTo(sx * scale, topY);
        ctx.quadraticCurveTo(sx * scale + drift, topY - 12, sx * scale - drift, topY - 22);
        ctx.stroke();
      });
      ctx.restore();
    }

    // Classic diner poutine bowl
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-25 * scale, -14 * scale);
    ctx.lineTo(25 * scale, -14 * scale);
    ctx.quadraticCurveTo(21 * scale, 0, 12 * scale, 2);
    ctx.lineTo(-12 * scale, 2);
    ctx.quadraticCurveTo(-21 * scale, 0, -25 * scale, -14 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red diner stripe on bowl
    ctx.fillStyle = "#DC2626";
    ctx.fillRect(-19 * scale, -9 * scale, 38 * scale, 3.5 * scale);

    ctx.restore();
  }

  function drawChefStation(ctx, chef, x, counterY, timeSec, leaderId) {
    const chefScale = isCompact ? 0.88 : 1;
    const isLeader = !chef.eliminated && leaderId !== null && chef.id === leaderId && chef.score > 0;
    const chefX = x - 18 * chefScale;

    ctx.save();
    if (chef.eliminated) {
      ctx.globalAlpha = 0.52;
    }

    // Draw chef body
    ctx.save();
    ctx.translate(chefX, counterY);
    ctx.scale(chefScale, chefScale);

    const bodyBob = chef.eliminated ? 0 : Math.sin(timeSec * 5 + chef.phase) * 1.5;

    // Chef coat
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-17, -42 + bodyBob, 34, 42, [13, 13, 2, 2]);
    ctx.fill();
    ctx.stroke();

    // Apron
    ctx.fillStyle = chef.apronColor;
    ctx.beginPath();
    ctx.roundRect(-11, -28 + bodyBob, 22, 28, 4);
    ctx.fill();

    // Arm holding ladle/tongs toward the bowl
    const armY = -36 - chef.armLift * 10 + bodyBob;
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 5.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(14, -30 + bodyBob);
    ctx.lineTo(26, armY);
    ctx.stroke();

    // Ladle
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(24, armY);
    ctx.lineTo(38, armY - 6 + chef.ladleAngle * 6);
    ctx.stroke();

    ctx.fillStyle = "#64748B";
    ctx.beginPath();
    ctx.arc(39, armY - 4 + chef.ladleAngle * 6, 4.5, 0, Math.PI);
    ctx.fill();

    // Hand
    ctx.fillStyle = "#FDBA74";
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(26, armY, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head / Avatar
    const headY = -56 + bodyBob;
    if (chef.avatar) {
      const avR = 16;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, headY, avR, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(chef.avatar, -avR, headY - avR, avR * 2, avR * 2);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(0, headY, avR, 0, Math.PI * 2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = isLeader ? "#FDE047" : "#FFFFFF";
      ctx.stroke();
    } else {
      ctx.fillStyle = "#FDBA74";
      ctx.strokeStyle = "#1E293B";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, headY, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#0F172A";
      ctx.beginPath();
      ctx.arc(-5, headY - 3, 2, 0, Math.PI * 2);
      ctx.arc(5, headY - 3, 2, 0, Math.PI * 2);
      ctx.fill();

      if (chef.eliminated) {
        ctx.strokeStyle = "#0F172A";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, headY + 6, 4.2, 1.15 * Math.PI, 1.85 * Math.PI);
        ctx.stroke();
      } else {
        ctx.fillStyle = "rgba(244, 63, 94, 0.35)";
        ctx.beginPath();
        ctx.arc(-8, headY + 1, 2.4, 0, Math.PI * 2);
        ctx.arc(8, headY + 1, 2.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#0F172A";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, headY + 3, 4.5, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
      }
    }

    // Chef hat
    const hatY = headY - (chef.avatar ? 14 : 12);
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-6, hatY - 8, 7, 0, Math.PI * 2);
    ctx.arc(6, hatY - 8, 7, 0, Math.PI * 2);
    ctx.arc(0, hatY - 12, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(-11, hatY - 7, 22, 9, 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Draw Poutine Bowl beside chef
    drawPoutineBowl(ctx, x, counterY, chef, timeSec, isLeader);

    ctx.globalAlpha = 1;

    // Score & current step badge above poutine bowl
    if (chef.eliminated) {
      const elimLabel = "ELIMINATED";
      ctx.font = "800 10px ui-monospace, SFMono-Regular, Menlo, monospace";
      const eW = ctx.measureText(elimLabel).width + 14;
      const eH = 20;
      const eX = x + 24 * chefScale - eW / 2;
      const eY = counterY - 62 * chefScale;

      ctx.fillStyle = "#DC2626";
      ctx.beginPath();
      ctx.roundRect(eX, eY, eW, eH, 6);
      ctx.fill();

      ctx.strokeStyle = "#FCA5A5";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(elimLabel, x + 24 * chefScale, eY + eH / 2 + 0.5);

      if (chef.errorReason) {
        ctx.font = "700 10px system-ui, sans-serif";
        ctx.fillStyle = darkMode ? "#FCA5A5" : "#B91C1C";
        ctx.fillText(chef.errorReason, x + 24 * chefScale, eY - 9);
      }
    } else if (chef.score > 0) {
      const label = `${Math.round(chef.score)} pts`;
      ctx.font = "800 11px ui-monospace, SFMono-Regular, Menlo, monospace";
      const hW = ctx.measureText(label).width + (isLeader ? 24 : 14);
      const hH = 20;
      const hX = x + 24 * chefScale - hW / 2;
      const hY = counterY - 62 * chefScale;

      ctx.fillStyle = isLeader
        ? "#FACC15"
        : darkMode
          ? "rgba(30, 41, 59, 0.85)"
          : "rgba(255, 255, 255, 0.92)";
      ctx.beginPath();
      ctx.roundRect(hX, hY, hW, hH, 6);
      ctx.fill();

      ctx.strokeStyle = isLeader ? "#B45309" : "rgba(15, 23, 42, 0.2)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = isLeader ? "#451A03" : darkMode ? "#F8FAFC" : "#0F172A";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(isLeader ? `★ ${label}` : label, x + 24 * chefScale, hY + hH / 2 + 0.5);

      if (chef.stageLabel) {
        ctx.font = "700 10px system-ui, sans-serif";
        ctx.fillStyle = darkMode ? "#FDE68A" : "#78350F";
        ctx.fillText(chef.stageLabel, x + 24 * chefScale, hY - 9);
      }
    }

    // Name pill on counter
    ctx.font = "700 13px system-ui, sans-serif";
    const textWidth = ctx.measureText(chef.name).width;
    const pillW = Math.min(isCompact ? 96 : 140, textWidth + 18);
    const pillH = 22;
    const pillX = x - pillW / 2;
    const pillY = counterY + 7;

    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 8);
    ctx.fill();

    if (isLeader) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#FDE047";
      ctx.stroke();
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(chef.name, x, pillY + pillH / 2 + 0.5, pillW - 10);

    ctx.restore();
  }

  function drawDrops(ctx) {
    if (dropsRef.current.length === 0) return;
    ctx.save();
    dropsRef.current.forEach((d) => {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.globalAlpha = Math.max(0, d.alpha);
      ctx.fillStyle = d.color;
      if (d.kind === "fry") {
        ctx.fillRect(-5, -2.5, 10, 5);
      } else if (d.kind === "curd") {
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
    ctx.restore();
  }



  function drawFrame(timeSec) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const width = canvasWidth;
    const height = canvasHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, width, height);

    const wallGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (darkMode) {
      wallGrad.addColorStop(0, "#241913");
      wallGrad.addColorStop(1, "#160F0B");
    } else {
      wallGrad.addColorStop(0, "#FEF9EE");
      wallGrad.addColorStop(1, "#FDE68A");
    }
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, width, height);

    if (chefsRef.current.length === 0) {
      ctx.fillStyle = darkMode ? "#FDE68A" : "#78350F";
      ctx.font = "600 20px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Add names to start Poutine Master", width / 2, height / 2);
      return;
    }

    ctx.strokeStyle = darkMode
      ? "rgba(255, 255, 255, 0.04)"
      : "rgba(180, 83, 9, 0.07)";
    ctx.lineWidth = 1;
    for (let y = 40; y < height; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    drawAwning(ctx, width);

    let leaderChef = null;
    chefsRef.current.forEach((c) => {
      if (!c.eliminated && (!leaderChef || c.score > leaderChef.score)) {
        leaderChef = c;
      }
    });
    const leaderId = leaderChef && leaderChef.score > 0 ? leaderChef.id : null;

    for (let r = 0; r < rows; r++) {
      const counterY = topHeaderPad + (r + 1) * rowHeight - 36;

      const counterGrad = ctx.createLinearGradient(0, counterY, 0, counterY + 34);
      if (darkMode) {
        counterGrad.addColorStop(0, "#78350F");
        counterGrad.addColorStop(1, "#451A03");
      } else {
        counterGrad.addColorStop(0, "#D97706");
        counterGrad.addColorStop(1, "#92400E");
      }
      ctx.fillStyle = counterGrad;
      ctx.fillRect(0, counterY, width, 34);

      ctx.fillStyle = darkMode ? "#92400E" : "#F59E0B";
      ctx.fillRect(0, counterY, width, 4);

      const rowStart = r * cols;
      const rowItems = chefsRef.current.slice(rowStart, rowStart + cols);
      const slotW = width / Math.max(rowItems.length, 1);

      rowItems.forEach((chef, cIdx) => {
        const stationX = slotW * (cIdx + 0.5);
        drawChefStation(ctx, chef, stationX, counterY, timeSec, leaderId);
      });
    }

    drawDrops(ctx);

    if (leaderChef && leaderChef.score > 0) {
      const leadText = `Best: ${Math.round(leaderChef.score)} pts`;
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
      ctx.beginPath();
      ctx.roundRect(16, 34, 146, 38, 10);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(253, 224, 71, 0.5)";
      ctx.stroke();
      ctx.fillStyle = "#FDE047";
      ctx.font = "800 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(leadText, 16 + 73, 34 + 19);
      ctx.restore();
    }

    drawTimerBadge(ctx, width, remainingSecRef.current, winnerDeclaredRef.current, { topY: 34 });
    drawCountdownOverlay(ctx, width, height, countdownTextRef.current);
    drawConfetti(ctx, confettiRef.current);
    drawWinnerBanner(ctx, width, height, winnerBannerRef.current, {
      subtitle: leaderChef
        ? `${winningTag} (${Math.round(leaderChef.score)} pts)`
        : winningTag,
    });
  }

  useEffect(() => {
    if (status === "idle") {
      initIdleScene();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [participants, durationSec]);

  useEffect(() => {
    if (status === "idle" || status === "finished") {
      drawFrame(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [darkMode, canvasWidth, canvasHeight, dpr]);

  useEffect(() => {
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  function startCooking() {
    if (status === "cooking" || status === "countdown" || validParticipants.length === 0) {
      return;
    }

    if (animRef.current) cancelAnimationFrame(animRef.current);

    const freshChefs = createChefs(validParticipants);
    const winningIdx = Math.floor(Math.random() * freshChefs.length);
    const winnerScore = 94 + Math.floor(Math.random() * 6);

    freshChefs[winningIdx].isChosenWinner = true;
    freshChefs[winningIdx].targetFinalScore = winnerScore;

    const others = freshChefs.filter((_, idx) => idx !== winningIdx);
    const shuffled = [...others].sort(() => Math.random() - 0.5);
    shuffled.forEach((chef, i) => {
      const frac = shuffled.length > 1 ? i / (shuffled.length - 1) : 0.5;
      chef.targetFinalScore = Math.min(
        winnerScore - 3,
        Math.round(68 + frac * (winnerScore - 73))
      );
      if (Math.random() < 0.42) {
        chef.willMakeError = true;
        chef.errorStage = Math.random() < 0.45 ? 1 : 2;
        chef.errorAtNorm =
          chef.errorStage === 1
            ? 0.14 + Math.random() * 0.12
            : 0.48 + Math.random() * 0.14;
        chef.errorReason =
          chef.errorStage === 1 ? "Gravy 1st! ❌" : "Gravy 2nd! ❌";
      }
    });

    chefsRef.current = freshChefs;
    dropsRef.current = [];
    confettiRef.current = [];
    winnerBannerRef.current = null;
    countdownTextRef.current = null;
    winnerDeclaredRef.current = false;
    remainingSecRef.current = durationSec;
    setStatus("countdown");

    const countdownStart = performance.now();
    let lastBeepStep = 4;
    let gameStartTime = null;
    let lastTime = countdownStart;
    let celebrationEndTime = null;
    let lastSqueakTime = 0;

    function tick(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (gameStartTime === null) {
        const cdElapsed = Math.max(0, (now - countdownStart) / 1000);
        if (cdElapsed < 2.4) {
          const step = 3 - Math.floor(cdElapsed / 0.8);
          countdownTextRef.current = String(step);
          if (step < lastBeepStep) {
            lastBeepStep = step;
            if (soundEnabled) getSound().countdownBeep(step);
          }
          drawFrame(cdElapsed);
          animRef.current = requestAnimationFrame(tick);
          return;
        } else {
          gameStartTime = now;
          countdownTextRef.current = "COOK!";
          setStatus("cooking");
          if (soundEnabled) getSound().countdownBeep(0);
        }
      }

      const elapsedSec = (now - gameStartTime) / 1000;
      if (elapsedSec > 0.75) {
        countdownTextRef.current = null;
      }

      const W = canvasWidth;
      const H = canvasHeight;

      if (!winnerDeclaredRef.current) {
        remainingSecRef.current = Math.max(0, durationSec - elapsedSec);
        const norm = Math.min(1, elapsedSec / durationSec);

        // Strict build order: 1) Fries (0..0.35), 2) Cheese Curds (0.35..0.70), 3) Gravy (0.70..1.0)
        const stageKind = norm < 0.35 ? "fry" : norm < 0.7 ? "curd" : "gravy";
        const stageText =
          norm < 0.35 ? "1. Fries" : norm < 0.7 ? "2. Curds" : "3. Gravy";

        chefsRef.current.forEach((chef, idx) => {
          if (chef.eliminated) return;

          if (chef.willMakeError && norm >= chef.errorAtNorm) {
            chef.eliminated = true;
            chef.armLift = 0;
            chef.ladleAngle = 0;
            chef.stageLabel = chef.errorReason;
            if (chef.errorAtNorm < 0.35) {
              chef.friesProgress = 0;
              chef.curdsProgress = 0;
              chef.gravyProgress = 0.65;
            } else if (chef.errorAtNorm < 0.7) {
              chef.curdsProgress = 0;
              chef.gravyProgress = 0.72;
            }
            if (soundEnabled) {
              getSound().errorBuzzer();
            }
            const r = Math.floor(idx / cols);
            const rowItemsCount = Math.min(cols, chefsRef.current.length - r * cols);
            const cIdx = idx % cols;
            const slotW = W / Math.max(rowItemsCount, 1);
            const stationX = slotW * (cIdx + 0.5);
            const counterY = topHeaderPad + (r + 1) * rowHeight - 36;
            const scale = isCompact ? 0.88 : 1;
            for (let k = 0; k < 6; k++) {
              dropsRef.current.push({
                x: stationX + 24 * scale + (Math.random() - 0.5) * 22,
                y: counterY - 46 * scale,
                vy: -40 + Math.random() * 80,
                rot: Math.random() * Math.PI,
                rotSpeed: (Math.random() - 0.5) * 10,
                kind: "gravy",
                color: "#EF4444",
                alpha: 1,
              });
            }
            return;
          }

          const qualityScale = chef.targetFinalScore / 100;
          const isWrongGravyNow =
            chef.willMakeError &&
            ((chef.errorStage === 1 && norm < chef.errorAtNorm) ||
              (chef.errorStage === 2 && norm > 0.35 && norm < chef.errorAtNorm));

          if (chef.willMakeError && chef.errorStage === 1) {
            chef.friesProgress = 0;
            chef.curdsProgress = 0;
            chef.gravyProgress = Math.min(0.65, (norm / chef.errorAtNorm) * 0.65);
          } else if (chef.willMakeError && chef.errorStage === 2 && norm > 0.35) {
            chef.friesProgress = 0.75 + qualityScale * 0.25;
            chef.curdsProgress = 0;
            chef.gravyProgress = Math.min(
              0.72,
              ((norm - 0.35) / Math.max(0.01, chef.errorAtNorm - 0.35)) * 0.72
            );
          } else {
            chef.friesProgress = Math.min(1, norm / 0.35) * (0.75 + qualityScale * 0.25);
            chef.curdsProgress =
              norm <= 0.35
                ? 0
                : Math.min(1, (norm - 0.35) / 0.35) * (0.7 + qualityScale * 0.3);
            chef.gravyProgress =
              norm <= 0.7
                ? 0
                : Math.min(1, (norm - 0.7) / 0.3) * (0.68 + qualityScale * 0.32);
          }
          chef.stageLabel = isWrongGravyNow
            ? chef.errorStage === 1
              ? "1. Gravy"
              : "2. Gravy"
            : stageText;

          const wave = Math.sin(elapsedSec * Math.PI) * chef.midCurveBoost * norm * (1 - norm) * 4;
          const eased = Math.min(1, Math.max(0, norm + wave));
          const targetScoreNow = eased * chef.targetFinalScore;

          chef.score += (targetScoreNow - chef.score) * Math.min(dt * 4.5, 1);
          chef.armLift = Math.max(0, Math.sin(elapsedSec * 7 + chef.phase));
          chef.ladleAngle = Math.sin(elapsedSec * 8 + chef.phase);

          if (now - chef.lastDropTime > 240 && Math.random() < dt * 4.8) {
            chef.lastDropTime = now;
            const r = Math.floor(idx / cols);
            const rowItemsCount = Math.min(cols, chefsRef.current.length - r * cols);
            const cIdx = idx % cols;
            const slotW = W / Math.max(rowItemsCount, 1);
            const stationX = slotW * (cIdx + 0.5);
            const counterY = topHeaderPad + (r + 1) * rowHeight - 36;
            const scale = isCompact ? 0.88 : 1;

            const dropKind = isWrongGravyNow ? "gravy" : stageKind;
            dropsRef.current.push({
              x: stationX + 24 * scale + (Math.random() - 0.5) * 18,
              y: counterY - 56 * scale,
              vy: 40 + Math.random() * 60,
              rot: Math.random() * Math.PI,
              rotSpeed: (Math.random() - 0.5) * 6,
              kind: dropKind,
              color:
                dropKind === "fry"
                  ? "#FACC15"
                  : dropKind === "curd"
                    ? "#FFFBEB"
                    : "#78350F",
              alpha: 1,
            });

            if (
              dropKind === "curd" &&
              soundEnabled &&
              now - lastSqueakTime > 360 &&
              Math.random() < 0.45
            ) {
              getSound().curdSqueak();
              lastSqueakTime = now;
            }
          }
        });

        if (elapsedSec >= durationSec) {
          const champ =
            chefsRef.current.find((c) => c.isChosenWinner) || chefsRef.current[0];

          champ.score = champ.targetFinalScore;
          champ.stageLabel = "Masterpiece!";
          chefsRef.current.forEach((c) => {
            if (!c.isChosenWinner && !c.eliminated) c.stageLabel = "Served!";
          });

          winnerDeclaredRef.current = true;
          remainingSecRef.current = 0;
          celebrationEndTime = now + 2600;

          confettiRef.current = spawnConfettiBurst(W, H);

          const runnerUp = chefsRef.current
            .filter((c) => c.id !== champ.id && !c.eliminated)
            .sort((a, b) => b.score - a.score)[0];

          winnerBannerRef.current = {
            name: champ.name,
            avatar: champ.avatar,
            runnerUpName: runnerUp
              ? `${runnerUp.name} (${Math.round(runnerUp.score)} pts)`
              : null,
            scale: 0.65,
          };

          if (soundEnabled) {
            getSound().winFanfare();
          }

          setStatus("finished");
          if (onWinner) onWinner(champ);
        }
      }

      if (dropsRef.current.length > 0) {
        dropsRef.current.forEach((d) => {
          d.vy += 260 * dt;
          d.y += d.vy * dt;
          d.rot += d.rotSpeed * dt;
          d.alpha -= dt * 1.9;
        });
        dropsRef.current = dropsRef.current.filter((d) => d.alpha > 0);
      }

      if (winnerBannerRef.current && winnerBannerRef.current.scale < 1) {
        winnerBannerRef.current.scale = Math.min(
          1,
          winnerBannerRef.current.scale + dt * 4.5
        );
      }

      updateConfetti(confettiRef.current, dt);

      drawFrame(elapsedSec);

      if (!winnerDeclaredRef.current || (celebrationEndTime && now < celebrationEndTime)) {
        animRef.current = requestAnimationFrame(tick);
      }
    }

    animRef.current = requestAnimationFrame(tick);
  }

  const isBusy = status === "cooking" || status === "countdown";

  useEffect(() => {
    onBusyChange?.(isBusy);
  }, [isBusy, onBusyChange]);

  useImperativeHandle(ref, () => ({
    start: startCooking,
    stop: resetGame,
  }));

  return (
    <div className="space-y-4">
      <GameControls
        recordingControl={recordingControl}
        onStart={startCooking}
        startLabel={status === "finished" ? "Play Again" : "Start Poutine Master"}
        startDisabled={validParticipants.length === 0}
        hideStart={isBusy || isRecording}
        accentClass={startButtonClass}
      >
        <button
          type="button"
          onClick={() => {
            onReset?.();
            resetGame();
          }}
          className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold transition"
        >
          Reset Kitchen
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
