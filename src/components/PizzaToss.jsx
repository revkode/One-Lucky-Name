import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { useContainerWidth } from "../hooks/useContainerWidth";
import { drawConfetti, spawnConfettiBurst, updateConfetti } from "../utils/confetti";
import { createBaseSoundFX } from "../utils/createBaseSoundFX";
import { drawCountdownOverlay } from "../utils/drawCountdownOverlay";
import { drawTimerBadge } from "../utils/drawTimerBadge";
import { drawWinnerBanner } from "../utils/drawWinnerBanner";
import GameControls from "./GameControls";

const CHEF_COLORS = [
  "#EF4444",
  "#F59E0B",
  "#10B981",
  "#3B82F6",
  "#A855F7",
  "#EC4899",
  "#F97316",
  "#14B8A6",
];

const PX_PER_FT = 2.6;

function createPizzaSoundFX() {
  const base = createBaseSoundFX();
  return {
    countdownBeep: base.countdownBeep,
    winFanfare: base.winFanfare,
    tossPop(isMega = false) {
      const audio = base.getContext();
      if (!audio) return;
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(isMega ? 300 : 250, now);
      osc.frequency.exponentialRampToValueAtTime(isMega ? 720 : 500, now + 0.11);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(isMega ? 0.09 : 0.055, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    },
  };
}

function createChefs(participants) {
  return participants
    .filter((p) => p.name.trim())
    .map((p, index) => ({
      id: p.id,
      name: p.name.trim(),
      scarfColor: CHEF_COLORS[index % CHEF_COLORS.length],
      avatar: p.avatar || null,
      pizzaY: 0,
      pizzaVy: 0,
      pizzaAngle: Math.random() * Math.PI * 2,
      pizzaSpin: (Math.random() > 0.5 ? 1 : -1) * (4.5 + Math.random() * 2.5),
      pizzaTilt: 0,
      armLift: 0,
      catchBounce: 0,
      phase: Math.random() * Math.PI * 2,
      tossCount: 0,
      bestHeightFt: 0,
      targetFinalFt: 25,
      didFinalToss: false,
      finishedFinal: false,
      isChosenWinner: false,
    }));
}

export default function PizzaToss({
  ref,
  participants = [],
  onWinner,
  darkMode = false,
  soundEnabled = true,
  startButtonClass = "bg-[#B40614] hover:bg-[#900410]",
  winningTag = "Highest pizza toss",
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
  const winnerDeclaredRef = useRef(false);
  const remainingSecRef = useRef(18);
  const countdownTextRef = useRef(null);
  const confettiRef = useRef([]);
  const winnerBannerRef = useRef(null);
  const soundRef = useRef(null);

  function getSound() {
    if (!soundRef.current) {
      soundRef.current = createPizzaSoundFX();
    }
    return soundRef.current;
  }

  const [status, setStatus] = useState("idle");

  const validParticipants = participants.filter((p) => p.name.trim());
  const isCompact = canvasWidth < 520;
  const count = validParticipants.length;
  const cols = count === 0 ? 1 : isCompact ? Math.min(3, count) : Math.min(5, count);
  const rows = Math.max(1, Math.ceil(count / cols));
  const rowHeight = isCompact ? 225 : 245;
  const topHeaderPad = 68;
  const canvasHeight = Math.max(isCompact ? 440 : 460, topHeaderPad + rows * rowHeight + 24);

  function initIdleScene() {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    chefsRef.current = createChefs(validParticipants);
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
      ctx.fillStyle = i % 2 === 0 ? "#DC2626" : "#FEF2F2";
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

  function drawPizza(ctx, x, y, angle, tilt, radius, isLeaderGlow) {
    ctx.save();
    ctx.translate(x, y);

    if (isLeaderGlow) {
      ctx.save();
      ctx.shadowColor = "#FDE047";
      ctx.shadowBlur = 20;
      ctx.fillStyle = "rgba(253, 224, 71, 0.24)";
      ctx.beginPath();
      ctx.arc(0, 0, radius + 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const scaleY = Math.max(0.38, 0.62 + Math.cos(tilt) * 0.24);
    ctx.scale(1, scaleY);
    ctx.rotate(angle);

    // Crust rim
    ctx.fillStyle = "#D97706";
    ctx.strokeStyle = "#92400E";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner crust highlight
    ctx.fillStyle = "#F59E0B";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.86, 0, Math.PI * 2);
    ctx.fill();

    // Tomato sauce
    ctx.fillStyle = "#DC2626";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
    ctx.fill();

    // Melted mozzarella
    ctx.fillStyle = "#FEF08A";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.7, 0, Math.PI * 2);
    ctx.fill();

    // Pepperoni slices
    const pepPositions = [
      { px: -radius * 0.34, py: -radius * 0.22 },
      { px: radius * 0.3, py: -radius * 0.28 },
      { px: -radius * 0.12, py: radius * 0.35 },
      { px: radius * 0.34, py: radius * 0.22 },
      { px: 0, py: -radius * 0.02 },
    ];
    ctx.fillStyle = "#B91C1C";
    pepPositions.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.px, p.py, radius * 0.15, 0, Math.PI * 2);
      ctx.fill();
    });

    // Basil leaves
    ctx.fillStyle = "#16A34A";
    ctx.beginPath();
    ctx.ellipse(-radius * 0.28, radius * 0.14, radius * 0.11, radius * 0.05, 0.5, 0, Math.PI * 2);
    ctx.ellipse(radius * 0.14, -radius * 0.36, radius * 0.11, radius * 0.05, -0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawChefStation(ctx, chef, x, counterY, timeSec, leaderId) {
    const chefScale = isCompact ? 0.88 : 1;
    const bounceOffset = chef.catchBounce * 5;
    const handY = counterY - 46 * chefScale - chef.armLift * 14 * chefScale + bounceOffset;
    const pizzaRadius = (isCompact ? 19 : 23) * (chefScale === 1 ? 1 : 0.95);
    const isLeader = leaderId !== null && chef.id === leaderId && chef.bestHeightFt > 0;

    ctx.save();

    // Flour / toss puff when pizza is launched
    if (chef.pizzaY > 4 && chef.pizzaY < 32 && chef.pizzaVy > 0) {
      const alpha = Math.max(0, 1 - chef.pizzaY / 32) * 0.65;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x - 14, handY - 6, 5, 0, Math.PI * 2);
      ctx.arc(x + 14, handY - 8, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chef body
    ctx.save();
    ctx.translate(x, counterY + bounceOffset * 0.5);
    ctx.scale(chefScale, chefScale);

    const bodyBob = Math.sin(timeSec * 5 + chef.phase) * 1.5;

    // Torso / chef coat
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-18, -42 + bodyBob, 36, 42, [14, 14, 2, 2]);
    ctx.fill();
    ctx.stroke();

    // Apron / scarf accent
    ctx.fillStyle = chef.scarfColor;
    ctx.beginPath();
    ctx.roundRect(-11, -28 + bodyBob, 22, 28, 4);
    ctx.fill();

    // Coat buttons
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.arc(-4, -34 + bodyBob, 1.8, 0, Math.PI * 2);
    ctx.arc(4, -34 + bodyBob, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Arms
    const armOffset = -chef.armLift * 15;
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.moveTo(-16, -32 + bodyBob);
    ctx.lineTo(-24, -44 + armOffset + bodyBob);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(16, -32 + bodyBob);
    ctx.lineTo(24, -44 + armOffset + bodyBob);
    ctx.stroke();

    // Hands
    ctx.fillStyle = "#FDBA74";
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-24, -45 + armOffset + bodyBob, 4.5, 0, Math.PI * 2);
    ctx.arc(24, -45 + armOffset + bodyBob, 4.5, 0, Math.PI * 2);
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

      // Happy eyes
      ctx.fillStyle = "#0F172A";
      ctx.beginPath();
      ctx.arc(-5, headY - 3, 2, 0, Math.PI * 2);
      ctx.arc(5, headY - 3, 2, 0, Math.PI * 2);
      ctx.fill();

      // Rosy cheeks
      ctx.fillStyle = "rgba(244, 63, 94, 0.35)";
      ctx.beginPath();
      ctx.arc(-8, headY + 1, 2.4, 0, Math.PI * 2);
      ctx.arc(8, headY + 1, 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Cheerful mustache
      ctx.fillStyle = "#451A03";
      ctx.beginPath();
      ctx.ellipse(-3.5, headY + 3, 4.5, 2.2, -0.15, 0, Math.PI * 2);
      ctx.ellipse(3.5, headY + 3, 4.5, 2.2, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chef toque (hat)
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

    // Spinning Pizza
    const pizzaCenterY = handY - 12 - chef.pizzaY;
    drawPizza(
      ctx,
      x,
      pizzaCenterY,
      chef.pizzaAngle,
      chef.pizzaTilt,
      pizzaRadius,
      isLeader
    );

    // Best height badge above pizza / station
    if (chef.bestHeightFt > 0) {
      const heightLabel = `${chef.bestHeightFt.toFixed(1)} ft`;
      ctx.font = "800 11px ui-monospace, SFMono-Regular, Menlo, monospace";
      const hW = ctx.measureText(heightLabel).width + (isLeader ? 24 : 14);
      const hH = 20;
      const hX = x - hW / 2;
      const hY = Math.max(32, pizzaCenterY - pizzaRadius - 22);

      ctx.fillStyle = isLeader
        ? "#FACC15"
        : darkMode
        ? "rgba(30, 41, 59, 0.85)"
        : "rgba(255, 255, 255, 0.9)";
      ctx.beginPath();
      ctx.roundRect(hX, hY, hW, hH, 6);
      ctx.fill();

      ctx.strokeStyle = isLeader ? "#B45309" : "rgba(15, 23, 42, 0.2)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = isLeader ? "#451A03" : darkMode ? "#F8FAFC" : "#0F172A";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(isLeader ? `★ ${heightLabel}` : heightLabel, x, hY + hH / 2 + 0.5);
    }

    // Name pill on the counter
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
      wallGrad.addColorStop(0, "#261A16");
      wallGrad.addColorStop(1, "#18110E");
    } else {
      wallGrad.addColorStop(0, "#FFFBEB");
      wallGrad.addColorStop(1, "#FEF3C7");
    }
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, width, height);

    if (chefsRef.current.length === 0) {
      ctx.fillStyle = darkMode ? "#FDE68A" : "#78350F";
      ctx.font = "600 20px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Add names to start the pizza toss", width / 2, height / 2);
      return;
    }

    // Subtle tile lines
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

    // Determine current leader
    let leaderChef = null;
    chefsRef.current.forEach((c) => {
      if (!leaderChef || c.bestHeightFt > leaderChef.bestHeightFt) {
        leaderChef = c;
      }
    });
    const leaderId = leaderChef && leaderChef.bestHeightFt > 0 ? leaderChef.id : null;

    // Draw rows, altitude guides & wooden counters
    for (let r = 0; r < rows; r++) {
      const counterY = topHeaderPad + (r + 1) * rowHeight - 36;

      // Altitude guide lines (20 ft, 40 ft)
      [20, 40].forEach((ft) => {
        const lineY = counterY - 58 - ft * PX_PER_FT;
        if (lineY > 36) {
          ctx.save();
          ctx.setLineDash([5, 7]);
          ctx.strokeStyle = darkMode
            ? "rgba(253, 224, 71, 0.14)"
            : "rgba(180, 83, 9, 0.16)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, lineY);
          ctx.lineTo(width, lineY);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = darkMode
            ? "rgba(253, 230, 138, 0.45)"
            : "rgba(146, 64, 14, 0.45)";
          ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.textAlign = "right";
          ctx.fillText(`${ft} ft`, width - 10, lineY - 4);
          ctx.restore();
        }
      });

      // Wooden counter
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
      const itemCountInRow = rowItems.length;
      const slotW = width / Math.max(itemCountInRow, 1);

      rowItems.forEach((chef, cIdx) => {
        const stationX = slotW * (cIdx + 0.5);
        drawChefStation(ctx, chef, stationX, counterY, timeSec, leaderId);
      });
    }

    // Current Leader badge on top-left
    if (leaderChef && leaderChef.bestHeightFt > 0) {
      const leadText = `High: ${leaderChef.bestHeightFt.toFixed(1)} ft`;
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
      ctx.beginPath();
      ctx.roundRect(16, 34, 152, 38, 10);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(253, 224, 71, 0.5)";
      ctx.stroke();
      ctx.fillStyle = "#FDE047";
      ctx.font = "800 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(leadText, 16 + 76, 34 + 19);
      ctx.restore();
    }

    drawTimerBadge(ctx, width, remainingSecRef.current, winnerDeclaredRef.current, { topY: 34 });
    drawCountdownOverlay(ctx, width, height, countdownTextRef.current);
    drawConfetti(ctx, confettiRef.current);
    drawWinnerBanner(ctx, width, height, winnerBannerRef.current, {
      subtitle: leaderChef
        ? `${winningTag} (${leaderChef.bestHeightFt.toFixed(1)} ft)`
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
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  function startGame() {
    if (status === "playing" || status === "countdown" || validParticipants.length === 0) {
      return;
    }

    if (animRef.current) cancelAnimationFrame(animRef.current);

    const freshChefs = createChefs(validParticipants);
    const winningIdx = Math.floor(Math.random() * freshChefs.length);
    const winnerPeakFt = 40 + Math.random() * 6;

    freshChefs[winningIdx].isChosenWinner = true;
    freshChefs[winningIdx].targetFinalFt = winnerPeakFt;

    const others = freshChefs.filter((_, idx) => idx !== winningIdx);
    const shuffledOthers = [...others].sort(() => Math.random() - 0.5);
    shuffledOthers.forEach((chef, i) => {
      const fraction = shuffledOthers.length > 1 ? i / (shuffledOthers.length - 1) : 0.5;
      chef.targetFinalFt = Math.min(
        winnerPeakFt - 1.8,
        22 + fraction * (winnerPeakFt - 24.5) + (Math.random() - 0.5) * 2
      );
    });

    chefsRef.current = freshChefs;
    winnerDeclaredRef.current = false;
    remainingSecRef.current = durationSec;
    countdownTextRef.current = null;
    confettiRef.current = [];
    winnerBannerRef.current = null;
    setStatus("countdown");

    const countdownStart = performance.now();
    let lastBeepStep = 4;
    let gameStartTime = null;
    let lastTime = countdownStart;
    let celebrationEndTime = null;

    const gravity = 520;
    const finalTossWindow = Math.max(1.8, durationSec - 2.2);

    function velocityForFt(ft) {
      return Math.sqrt(2 * gravity * ft * PX_PER_FT);
    }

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
          countdownTextRef.current = "TOSS!";
          if (soundEnabled) getSound().countdownBeep(0);

          chefsRef.current.forEach((chef) => {
            const warmupFt = 14 + Math.random() * 14;
            chef.pizzaVy = velocityForFt(warmupFt);
            chef.armLift = 1;
          });
        }
      }

      const elapsedSec = (now - gameStartTime) / 1000;

      if (elapsedSec > 0.55) {
        countdownTextRef.current = null;
      }

      if (!winnerDeclaredRef.current) {
        remainingSecRef.current = Math.max(0, durationSec - elapsedSec);
      }

      chefsRef.current.forEach((chef) => {
        chef.armLift = Math.max(0, chef.armLift - dt * 3.5);
        chef.catchBounce = Math.max(0, chef.catchBounce - dt * 4.5);

        if (chef.finishedFinal) {
          chef.pizzaY = 0;
          chef.pizzaVy = 0;
          return;
        }

        chef.pizzaVy -= gravity * dt;
        chef.pizzaY += chef.pizzaVy * dt;
        chef.pizzaAngle += chef.pizzaSpin * dt;
        chef.pizzaTilt += dt * 4.2;

        const currentFt = Math.max(0, chef.pizzaY / PX_PER_FT);
        if (currentFt > chef.bestHeightFt) {
          chef.bestHeightFt = currentFt;
        }

        if (chef.pizzaY <= 0) {
          chef.pizzaY = 0;

          if (chef.didFinalToss) {
            chef.finishedFinal = true;
            chef.pizzaVy = 0;
            chef.catchBounce = 1;
          } else if (elapsedSec >= finalTossWindow) {
            chef.didFinalToss = true;
            chef.pizzaVy = velocityForFt(chef.targetFinalFt);
            chef.pizzaSpin = (chef.pizzaSpin >= 0 ? 1 : -1) * 9.5;
            chef.armLift = 1;
            chef.catchBounce = 0.6;
            if (soundEnabled && chef.isChosenWinner) {
              getSound().tossPop(true);
            }
          } else {
            const nextWarmupFt = 16 + Math.random() * 16;
            chef.pizzaVy = velocityForFt(nextWarmupFt);
            chef.pizzaSpin =
              (chef.pizzaSpin >= 0 ? 1 : -1) * (4.8 + Math.random() * 3.2);
            chef.armLift = 1;
            chef.catchBounce = 0.7;
            chef.tossCount += 1;
            if (soundEnabled && chef.tossCount % 2 === 0 && Math.random() < 0.35) {
              getSound().tossPop(false);
            }
          }
        }
      });

      // Declare winner once everyone has completed their final mega toss
      if (
        !winnerDeclaredRef.current &&
        chefsRef.current.every((c) => c.finishedFinal)
      ) {
        const champ =
          chefsRef.current.find((c) => c.isChosenWinner) || chefsRef.current[0];

        winnerDeclaredRef.current = true;
        remainingSecRef.current = 0;
        celebrationEndTime = now + 2600;

        const canvas = canvasRef.current;
        if (canvas) {
          confettiRef.current = spawnConfettiBurst(canvasWidth, canvasHeight);
        }

        const runnerUp = chefsRef.current
          .filter((c) => c.id !== champ.id)
          .sort((a, b) => b.bestHeightFt - a.bestHeightFt)[0];

        winnerBannerRef.current = {
          name: champ.name,
          avatar: champ.avatar,
          runnerUpName: runnerUp
            ? `${runnerUp.name} (${runnerUp.bestHeightFt.toFixed(1)} ft)`
            : null,
          scale: 0.65,
        };

        if (soundEnabled) {
          getSound().winFanfare();
        }

        setStatus("finished");
        if (onWinner) onWinner(champ);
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

  const isBusy = status === "playing" || status === "countdown";

  useEffect(() => {
    onBusyChange?.(isBusy);
  }, [isBusy, onBusyChange]);

  useEffect(() => {
    if (status === "idle" || status === "finished") {
      drawFrame(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [darkMode, canvasWidth, canvasHeight, dpr]);

  useImperativeHandle(ref, () => ({
    start: startGame,
    stop: resetGame,
  }));

  return (
    <div className="space-y-4">
      <GameControls
        recordingControl={recordingControl}
        onStart={startGame}
        startLabel={status === "finished" ? "Play Again" : "Start Pizza Toss"}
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
