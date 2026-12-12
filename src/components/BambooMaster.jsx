import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { useContainerWidth } from "../hooks/useContainerWidth";
import { drawConfetti, spawnConfettiBurst, updateConfetti } from "../utils/confetti";
import { createBaseSoundFX } from "../utils/createBaseSoundFX";
import { drawCountdownOverlay } from "../utils/drawCountdownOverlay";
import { drawTimerBadge } from "../utils/drawTimerBadge";
import { drawWinnerBanner } from "../utils/drawWinnerBanner";
import GameControls from "./GameControls";

const BANDANA_COLORS = [
  "#EF4444",
  "#3B82F6",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
  "#F97316",
];

function createBambooSoundFX() {
  const base = createBaseSoundFX();
  return {
    countdownBeep: base.countdownBeep,
    winFanfare: base.winFanfare,
    crunch() {
      const audio = base.getContext();
      if (!audio) return;
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(220 + Math.random() * 90, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.065);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.065, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    },
    snapBreak() {
      base.playTone(320, 0.08, "square", 0.15, 0.0);
      base.playTone(620, 0.12, "triangle", 0.18, 0.03);
      base.playTone(880, 0.18, "sine", 0.14, 0.07);
    },
  };
}

function createPandas(participants) {
  return participants
    .filter((p) => p.name.trim())
    .map((p, index) => ({
      id: p.id,
      name: p.name.trim(),
      accentColor: BANDANA_COLORS[index % BANDANA_COLORS.length],
      avatar: p.avatar || null,
      progress: 0,
      targetFinalProgress: 0.8,
      midCurveBoost: (Math.random() - 0.5) * 0.24,
      chompPhase: Math.random() * Math.PI * 2,
      chompRate: 11 + Math.random() * 4,
      isChosenWinner: false,
      snapped: false,
      lastChipTime: 0,
    }));
}

export default function BambooMaster({
  ref,
  participants = [],
  onWinner,
  darkMode = false,
  soundEnabled = true,
  startButtonClass = "bg-emerald-600 hover:bg-emerald-700",
  winningTag = "First to break through their bamboo",
  recordingControl = null,
  durationSec = 15,
  onBusyChange,
  onReset,
  isRecording = false,
}) {
  const { containerRef, width: canvasWidth, dpr } = useContainerWidth(860, 320, 960, isRecording);
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const pandasRef = useRef([]);
  const chipsRef = useRef([]);
  const winnerDeclaredRef = useRef(false);
  const remainingSecRef = useRef(14);
  const countdownTextRef = useRef(null);
  const confettiRef = useRef([]);
  const winnerBannerRef = useRef(null);
  const soundRef = useRef(null);

  function getSound() {
    if (!soundRef.current) {
      soundRef.current = createBambooSoundFX();
    }
    return soundRef.current;
  }

  const [status, setStatus] = useState("idle");

  const validParticipants = participants.filter((p) => p.name.trim());
  const isCompact = canvasWidth < 520;
  const count = validParticipants.length;
  const cols = count === 0 ? 1 : isCompact ? Math.min(2, count) : Math.min(4, count);
  const rows = Math.max(1, Math.ceil(count / cols));
  const rowHeight = isCompact ? 228 : 248;
  const topHeaderPad = 66;
  const canvasHeight = Math.max(isCompact ? 440 : 460, topHeaderPad + rows * rowHeight + 24);

  function initIdleScene() {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    pandasRef.current = createPandas(validParticipants);
    chipsRef.current = [];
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

  function drawBambooForestBackground(ctx, width, height) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (darkMode) {
      bgGrad.addColorStop(0, "#052E16");
      bgGrad.addColorStop(0.6, "#064E3B");
      bgGrad.addColorStop(1, "#0F172A");
    } else {
      bgGrad.addColorStop(0, "#DCFCE7");
      bgGrad.addColorStop(0.6, "#BBF7D0");
      bgGrad.addColorStop(1, "#ECFCCB");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle vertical background bamboo stalks
    const stalkPositions = [0.06, 0.19, 0.33, 0.51, 0.67, 0.82, 0.94];
    stalkPositions.forEach((rx, idx) => {
      const sx = width * rx;
      const sw = idx % 2 === 0 ? 10 : 7;
      ctx.fillStyle = darkMode
        ? "rgba(16, 185, 129, 0.14)"
        : "rgba(22, 163, 74, 0.14)";
      ctx.fillRect(sx - sw / 2, 0, sw, height);

      // Node rings
      ctx.fillStyle = darkMode
        ? "rgba(5, 46, 22, 0.4)"
        : "rgba(21, 128, 61, 0.18)";
      for (let y = 32 + (idx % 3) * 18; y < height; y += 54) {
        ctx.fillRect(sx - sw / 2 - 1, y, sw + 2, 3);
      }
    });
  }

  function drawBambooSegment(ctx, x1, y1, x2, y2, thickness) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(angle);

    // Main green bamboo stalk
    const stalkGrad = ctx.createLinearGradient(0, -thickness / 2, 0, thickness / 2);
    stalkGrad.addColorStop(0, "#4ADE80");
    stalkGrad.addColorStop(0.45, "#22C55E");
    stalkGrad.addColorStop(1, "#15803D");

    ctx.fillStyle = stalkGrad;
    ctx.strokeStyle = "#14532D";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(0, -thickness / 2, len, thickness, 3);
    ctx.fill();
    ctx.stroke();

    // Node ridges along the segment
    ctx.strokeStyle = "#14532D";
    ctx.lineWidth = 2;
    for (let nx = 14; nx < len - 8; nx += 18) {
      ctx.beginPath();
      ctx.moveTo(nx, -thickness / 2 - 1);
      ctx.lineTo(nx, thickness / 2 + 1);
      ctx.stroke();

      ctx.strokeStyle = "#BBF7D0";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(nx + 2, -thickness / 2 + 1);
      ctx.lineTo(nx + 2, thickness / 2 - 1);
      ctx.stroke();
      ctx.strokeStyle = "#14532D";
      ctx.lineWidth = 2;
    }

    ctx.restore();
  }

  function drawPandaStation(ctx, panda, x, ledgeY, timeSec, leaderId) {
    const scale = isCompact ? 0.88 : 1;
    const isLeader = leaderId !== null && panda.id === leaderId && panda.progress > 0;
    const isChewing = status === "running" && !panda.snapped;
    const chompOsc = isChewing ? Math.max(0, Math.sin(timeSec * panda.chompRate + panda.chompPhase)) : 0;
    const headBob = isChewing ? Math.sin(timeSec * panda.chompRate * 0.5 + panda.chompPhase) * 1.8 : 0;

    ctx.save();
    ctx.translate(x, ledgeY);
    ctx.scale(scale, scale);

    // Winner glow
    if (panda.snapped || isLeader) {
      ctx.save();
      ctx.shadowColor = "#FACC15";
      ctx.shadowBlur = panda.snapped ? 22 : 14;
      ctx.fillStyle = panda.snapped
        ? "rgba(250, 204, 21, 0.28)"
        : "rgba(250, 204, 21, 0.14)";
      ctx.beginPath();
      ctx.ellipse(0, -40, 44, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
    ctx.beginPath();
    ctx.ellipse(0, 2, 34, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sitting legs / feet (black)
    ctx.fillStyle = "#1E293B";
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 1.8;
    [-19, 19].forEach((lx) => {
      ctx.beginPath();
      ctx.ellipse(lx, -7, 11, 8, lx < 0 ? -0.25 : 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cute pink/grey paw pad
      ctx.fillStyle = "#475569";
      ctx.beginPath();
      ctx.ellipse(lx, -6, 5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1E293B";
    });

    // Plump sitting panda belly (white/cream)
    ctx.fillStyle = "#FAF8F5";
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -24, 25, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Black shoulder & chest band
    ctx.fillStyle = "#1E293B";
    ctx.beginPath();
    ctx.ellipse(0, -39, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Colored bandana / collar accent so each panda is distinct
    ctx.fillStyle = panda.accentColor;
    ctx.beginPath();
    ctx.moveTo(-12, -43);
    ctx.lineTo(12, -43);
    ctx.lineTo(0, -34);
    ctx.closePath();
    ctx.fill();

    // Black ears (behind head)
    const headY = -58 + headBob;
    ctx.fillStyle = "#1E293B";
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 1.8;
    [-16, 16].forEach((ex) => {
      ctx.beginPath();
      ctx.arc(ex, headY - 14, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Head (or custom avatar)
    if (panda.avatar) {
      const avR = 19;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, headY, avR, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(panda.avatar, -avR, headY - avR, avR * 2, avR * 2);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(0, headY, avR, 0, Math.PI * 2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = isLeader || panda.snapped ? "#FDE047" : "#FFFFFF";
      ctx.stroke();
    } else {
      // Fluffy white panda head
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = "#0F172A";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, headY, 20, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Characteristic tilted oval black eye patches
      ctx.fillStyle = "#1E293B";
      ctx.save();
      ctx.translate(-7.5, headY - 2);
      ctx.rotate(-0.32);
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.5, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(7.5, headY - 2);
      ctx.rotate(0.32);
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.5, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Eyes with bright catchlights
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(-6.8, headY - 3, 2.1, 0, Math.PI * 2);
      ctx.arc(6.8, headY - 3, 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0F172A";
      ctx.beginPath();
      ctx.arc(-6.6, headY - 2.8, 1.0, 0, Math.PI * 2);
      ctx.arc(6.6, headY - 2.8, 1.0, 0, Math.PI * 2);
      ctx.fill();

      // Little black nose
      ctx.fillStyle = "#0F172A";
      ctx.beginPath();
      ctx.ellipse(0, headY + 4, 3.6, 2.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft rosy cheeks
      ctx.fillStyle = "rgba(244, 114, 182, 0.35)";
      ctx.beginPath();
      ctx.ellipse(-10.5, headY + 4.5, 3.2, 2.0, 0, 0, Math.PI * 2);
      ctx.ellipse(10.5, headY + 4.5, 3.2, 2.0, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute panda ":3" munching mouth
      if (panda.snapped || chompOsc > 0.28) {
        ctx.fillStyle = "#FB7185";
        ctx.beginPath();
        ctx.arc(0, headY + 8.5, panda.snapped ? 3.2 : 1.8 + chompOsc * 1.6, 0, Math.PI);
        ctx.fill();
      }
      ctx.strokeStyle = "#1E293B";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(-2.6, headY + 7.2, 2.6, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(2.6, headY + 7.2, 2.6, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    }

    // Horizontal bamboo stalk held in front of chest/mouth with BOTH paws!
    const bambooY = -43 + chompOsc * 1.4;
    const stalkHalfW = 46;
    const thickness = 8.5;

    if (panda.snapped) {
      // Bamboo broken in half! Left and right halves angle outward
      drawBambooSegment(ctx, -stalkHalfW, bambooY + 5, -6, bambooY - 8, thickness);
      drawBambooSegment(ctx, 6, bambooY - 8, stalkHalfW, bambooY + 5, thickness);

      // Jagged splinters at the break
      ctx.strokeStyle = "#FEF08A";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, bambooY - 10);
      ctx.lineTo(-2, bambooY - 14);
      ctx.moveTo(6, bambooY - 10);
      ctx.lineTo(2, bambooY - 14);
      ctx.stroke();
    } else {
      // Single horizontal bamboo stalk across chest
      drawBambooSegment(ctx, -stalkHalfW, bambooY, stalkHalfW, bambooY, thickness);

      // Progressive bite notch / crack in the center as panda chews through!
      if (panda.progress > 0.06) {
        const notchDepth = Math.min(thickness * 0.88, panda.progress * thickness * 0.9);
        const notchWidth = 4 + panda.progress * 9;

        // Inner chewed cream bamboo wood
        ctx.fillStyle = "#FEF3C7";
        ctx.beginPath();
        ctx.moveTo(-notchWidth / 2, bambooY - thickness / 2 - 0.5);
        ctx.lineTo(0, bambooY - thickness / 2 + notchDepth);
        ctx.lineTo(notchWidth / 2, bambooY - thickness / 2 - 0.5);
        ctx.closePath();
        ctx.fill();

        // Dark bite outline
        ctx.strokeStyle = "#78350F";
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }

    // Left & Right front arms + paws gripping the bamboo stalk!
    const pawWiggle = isChewing ? Math.sin(timeSec * panda.chompRate + panda.chompPhase) * 1.5 : 0;
    [
      { sx: -20, px: -28, py: panda.snapped ? bambooY + 1 : bambooY },
      { sx: 20, px: 28, py: panda.snapped ? bambooY + 1 : bambooY },
    ].forEach(({ sx, px, py }) => {
      // Arm
      ctx.strokeStyle = "#1E293B";
      ctx.lineWidth = 9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(sx, -35);
      ctx.lineTo(px, py + pawWiggle);
      ctx.stroke();

      // Gripping paw
      ctx.fillStyle = "#1E293B";
      ctx.strokeStyle = "#0F172A";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(px, py + pawWiggle, 6.2, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cute white claw tips gripping the bamboo
      ctx.fillStyle = "#E2E8F0";
      [-2.4, 0, 2.4].forEach((cx) => {
        ctx.beginPath();
        ctx.arc(px + cx, py + pawWiggle - 3.5, 1, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    // Floating progress bar & percentage well above panda's ears (no "top hat" overlap)
    if (panda.progress > 0) {
      const pct = Math.min(100, Math.round(panda.progress * 100));
      const label = panda.snapped ? "SNAP! 100%" : isLeader ? `★ ${pct}%` : `${pct}%`;
      const barW = 58;
      const barH = 7;
      const barX = -barW / 2;
      const barY = headY - 38;

      ctx.fillStyle = darkMode ? "rgba(15, 23, 42, 0.72)" : "rgba(15, 23, 42, 0.18)";
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 4);
      ctx.fill();

      ctx.fillStyle = panda.snapped || isLeader ? "#FACC15" : "#22C55E";
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(4, barW * Math.min(1, panda.progress)), barH, 4);
      ctx.fill();

      ctx.strokeStyle = panda.snapped || isLeader ? "#CA8A04" : "rgba(15, 23, 42, 0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 4);
      ctx.stroke();

      ctx.font = "800 11px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillStyle =
        panda.snapped || isLeader
          ? darkMode
            ? "#FDE047"
            : "#92400E"
          : darkMode
            ? "#ECFDF5"
            : "#064E3B";
      ctx.fillText(label, 0, barY - 3);
    }

    // Name pill on the mossy ledge
    ctx.font = "700 13px system-ui, sans-serif";
    const textWidth = ctx.measureText(panda.name).width;
    const pillW = Math.min(isCompact ? 102 : 142, textWidth + 18);
    const pillH = 22;
    const pillX = -pillW / 2;
    const pillY = 8;

    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 8);
    ctx.fill();

    if (isLeader || panda.snapped) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#FDE047";
      ctx.stroke();
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(panda.name, 0, pillY + pillH / 2 + 0.5, pillW - 10);

    ctx.restore();
  }

  function drawChips(ctx) {
    if (chipsRef.current.length === 0) return;
    ctx.save();
    chipsRef.current.forEach((c) => {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = Math.max(0, c.alpha);
      ctx.fillStyle = c.color;
      ctx.fillRect(-3, -1.5, 6, 3);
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
    drawBambooForestBackground(ctx, width, height);

    if (pandasRef.current.length === 0) {
      ctx.fillStyle = darkMode ? "#ECFDF5" : "#064E3B";
      ctx.font = "700 20px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Add names to start Bamboo Master", width / 2, height / 2);
      return;
    }

    let leaderPanda = null;
    pandasRef.current.forEach((p) => {
      if (!leaderPanda || p.progress > leaderPanda.progress) {
        leaderPanda = p;
      }
    });
    const leaderId = leaderPanda && leaderPanda.progress > 0 ? leaderPanda.id : null;

    for (let r = 0; r < rows; r++) {
      const ledgeY = topHeaderPad + (r + 1) * rowHeight - 38;

      // Mossy bamboo grove platform for this row
      const ledgeGrad = ctx.createLinearGradient(0, ledgeY, 0, ledgeY + 34);
      if (darkMode) {
        ledgeGrad.addColorStop(0, "#14532D");
        ledgeGrad.addColorStop(1, "#052E16");
      } else {
        ledgeGrad.addColorStop(0, "#65A30D");
        ledgeGrad.addColorStop(1, "#3F6212");
      }
      ctx.fillStyle = ledgeGrad;
      ctx.fillRect(0, ledgeY, width, 34);

      ctx.fillStyle = darkMode ? "#22C55E" : "#84CC16";
      ctx.fillRect(0, ledgeY, width, 4);

      const rowStart = r * cols;
      const rowItems = pandasRef.current.slice(rowStart, rowStart + cols);
      const slotW = width / Math.max(rowItems.length, 1);

      rowItems.forEach((panda, cIdx) => {
        const stationX = slotW * (cIdx + 0.5);
        drawPandaStation(ctx, panda, stationX, ledgeY, timeSec, leaderId);
      });
    }

    drawChips(ctx);

    if (leaderPanda && leaderPanda.progress > 0) {
      const leadText = `Leading: ${Math.min(100, Math.round(leaderPanda.progress * 100))}%`;
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
      ctx.beginPath();
      ctx.roundRect(16, 16, 148, 38, 10);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(250, 204, 21, 0.5)";
      ctx.stroke();
      ctx.fillStyle = "#FDE047";
      ctx.font = "800 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(leadText, 16 + 74, 16 + 19);
      ctx.restore();
    }

    drawTimerBadge(ctx, width, remainingSecRef.current, winnerDeclaredRef.current);
    drawCountdownOverlay(ctx, width, height, countdownTextRef.current);
    drawConfetti(ctx, confettiRef.current);
    drawWinnerBanner(ctx, width, height, winnerBannerRef.current, {
      subtitle: winningTag,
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

  function startChomping() {
    if (status === "running" || status === "countdown" || validParticipants.length === 0) {
      return;
    }

    if (animRef.current) cancelAnimationFrame(animRef.current);

    const freshPandas = createPandas(validParticipants);
    const winningIdx = Math.floor(Math.random() * freshPandas.length);
    freshPandas[winningIdx].isChosenWinner = true;
    freshPandas[winningIdx].targetFinalProgress = 1.0;

    const others = freshPandas.filter((_, idx) => idx !== winningIdx);
    const shuffled = [...others].sort(() => Math.random() - 0.5);
    shuffled.forEach((panda, i) => {
      const frac = shuffled.length > 1 ? i / (shuffled.length - 1) : 0.5;
      panda.targetFinalProgress = Math.min(0.95, 0.68 + frac * 0.25);
    });

    pandasRef.current = freshPandas;
    chipsRef.current = [];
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
    let lastCrunchTime = 0;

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
          countdownTextRef.current = "CHOMP!";
          setStatus("running");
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

        pandasRef.current.forEach((panda, idx) => {
          const wave =
            Math.sin(elapsedSec * Math.PI) *
            panda.midCurveBoost *
            norm *
            (1 - norm) *
            4;
          const eased = Math.min(1, Math.max(0, norm + wave));
          const targetNow = eased * panda.targetFinalProgress;
          panda.progress += (targetNow - panda.progress) * Math.min(dt * 4.5, 1);

          // Spawn bamboo splinters/chips as panda chews
          if (now - panda.lastChipTime > 260 && Math.random() < dt * 4.2) {
            panda.lastChipTime = now;
            const r = Math.floor(idx / cols);
            const rowItemsCount = Math.min(cols, pandasRef.current.length - r * cols);
            const cIdx = idx % cols;
            const slotW = W / Math.max(rowItemsCount, 1);
            const stationX = slotW * (cIdx + 0.5);
            const ledgeY = topHeaderPad + (r + 1) * rowHeight - 38;
            const scale = isCompact ? 0.88 : 1;

            chipsRef.current.push({
              x: stationX + (Math.random() - 0.5) * 14,
              y: ledgeY - 46 * scale,
              vx: (Math.random() - 0.5) * 95,
              vy: -55 - Math.random() * 55,
              rot: Math.random() * Math.PI,
              rotSpeed: (Math.random() - 0.5) * 10,
              color: Math.random() > 0.45 ? "#4ADE80" : "#FEF3C7",
              alpha: 1,
            });
          }
        });

        if (soundEnabled && now - lastCrunchTime > 320 && Math.random() < dt * 5) {
          getSound().crunch();
          lastCrunchTime = now;
        }

        if (elapsedSec >= durationSec) {
          const champ =
            pandasRef.current.find((p) => p.isChosenWinner) || pandasRef.current[0];

          champ.progress = 1.0;
          champ.snapped = true;

          // Burst of splinters from the winning snap!
          const winIdx = pandasRef.current.indexOf(champ);
          const r = Math.floor(winIdx / cols);
          const rowItemsCount = Math.min(cols, pandasRef.current.length - r * cols);
          const cIdx = winIdx % cols;
          const slotW = W / Math.max(rowItemsCount, 1);
          const stationX = slotW * (cIdx + 0.5);
          const ledgeY = topHeaderPad + (r + 1) * rowHeight - 38;
          const scale = isCompact ? 0.88 : 1;

          for (let k = 0; k < 14; k++) {
            chipsRef.current.push({
              x: stationX + (Math.random() - 0.5) * 12,
              y: ledgeY - 45 * scale,
              vx: (Math.random() - 0.5) * 200,
              vy: -90 - Math.random() * 110,
              rot: Math.random() * Math.PI,
              rotSpeed: (Math.random() - 0.5) * 14,
              color: k % 2 === 0 ? "#4ADE80" : "#FDE047",
              alpha: 1,
            });
          }

          winnerDeclaredRef.current = true;
          remainingSecRef.current = 0;
          celebrationEndTime = now + 2600;

          confettiRef.current = spawnConfettiBurst(W, H);

          const runnerUp = pandasRef.current
            .filter((p) => p.id !== champ.id)
            .sort((a, b) => b.progress - a.progress)[0];

          winnerBannerRef.current = {
            name: champ.name,
            avatar: champ.avatar,
            runnerUpName: runnerUp
              ? `${runnerUp.name} (${Math.round(runnerUp.progress * 100)}%)`
              : null,
            scale: 0.65,
          };

          if (soundEnabled) {
            getSound().snapBreak();
            getSound().winFanfare();
          }

          setStatus("finished");
          if (onWinner) onWinner(champ);
        }
      }

      if (chipsRef.current.length > 0) {
        chipsRef.current.forEach((c) => {
          c.vy += 280 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.rot += c.rotSpeed * dt;
          c.alpha -= dt * 1.8;
        });
        chipsRef.current = chipsRef.current.filter((c) => c.alpha > 0);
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

  const isBusy = status === "running" || status === "countdown";

  useEffect(() => {
    onBusyChange?.(isBusy);
  }, [isBusy, onBusyChange]);

  useImperativeHandle(ref, () => ({
    start: startChomping,
    stop: resetGame,
  }));

  return (
    <div className="space-y-4">
      <GameControls
        recordingControl={recordingControl}
        onStart={startChomping}
        startLabel={status === "finished" ? "Play Again" : "Start Bamboo Master"}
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
          className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold transition"
        >
          Reset Grove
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
