import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { useContainerWidth } from "../hooks/useContainerWidth";
import { drawConfetti, spawnConfettiBurst, updateConfetti } from "../utils/confetti";
import { createBaseSoundFX } from "../utils/createBaseSoundFX";
import { drawCountdownOverlay } from "../utils/drawCountdownOverlay";
import { drawTimerBadge } from "../utils/drawTimerBadge";
import { drawWinnerBanner } from "../utils/drawWinnerBanner";
import GameControls from "./GameControls";

const CAT_PALETTES = [
  { fur: "#F97316", stripe: "#C2410C", belly: "#FFEDD5", nose: "#FB7185" }, // Ginger tabby
  { fur: "#64748B", stripe: "#334155", belly: "#E2E8F0", nose: "#F472B6" }, // Slate gray
  { fur: "#FBBF24", stripe: "#B45309", belly: "#FEF3C7", nose: "#FB7185" }, // Golden
  { fur: "#A855F7", stripe: "#6B21A8", belly: "#F3E8FF", nose: "#F472B6" }, // Playful purple
  { fur: "#EC4899", stripe: "#9D174D", belly: "#FCE7F3", nose: "#FDA4AF" }, // Berry
  { fur: "#14B8A6", stripe: "#0F766E", belly: "#CCFBF1", nose: "#FB7185" }, // Teal
  { fur: "#3B82F6", stripe: "#1D4ED8", belly: "#DBEAFE", nose: "#F472B6" }, // Blue
  { fur: "#78716C", stripe: "#44403C", belly: "#F5F5F4", nose: "#FB7185" }, // Tuxedo/stone
];

function createCatSoundFX() {
  const base = createBaseSoundFX();
  return {
    countdownBeep: base.countdownBeep,
    squeak() {
      const audio = base.getContext();
      if (!audio) return;
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1150, now);
      osc.frequency.exponentialRampToValueAtTime(1750, now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.11);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    },
    pounceCatch() {
      const audio = base.getContext();
      if (!audio) return;
      const now = audio.currentTime;
      // Cute meow-like sweep + victory fanfare
      const meow = audio.createOscillator();
      const meowGain = audio.createGain();
      meow.type = "triangle";
      meow.frequency.setValueAtTime(480, now);
      meow.frequency.exponentialRampToValueAtTime(760, now + 0.12);
      meow.frequency.exponentialRampToValueAtTime(420, now + 0.28);
      meowGain.gain.setValueAtTime(0.001, now);
      meowGain.gain.exponentialRampToValueAtTime(0.14, now + 0.03);
      meowGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      meow.connect(meowGain);
      meowGain.connect(audio.destination);
      meow.start(now);
      meow.stop(now + 0.32);

      base.playTone(523.25, 0.16, "triangle", 0.15, 0.14);
      base.playTone(659.25, 0.16, "triangle", 0.15, 0.26);
      base.playTone(783.99, 0.16, "triangle", 0.15, 0.38);
      base.playTone(1046.5, 0.48, "triangle", 0.19, 0.5);
    },
  };
}

function pickMouseTarget(width, height, margin = 72) {
  return {
    x: margin + Math.random() * Math.max(80, width - margin * 2),
    y: margin + 30 + Math.random() * Math.max(80, height - margin * 2 - 30),
  };
}

function createCats(participants, width, height) {
  const valid = participants.filter((p) => p.name.trim());
  const count = valid.length;
  const cols = count <= 4 ? 1 : count <= 10 ? 2 : 3;
  const startBaseX = 82;
  const topPad = 84;
  const bottomPad = 54;
  const usableH = Math.max(120, height - topPad - bottomPad);

  return valid.map((p, idx) => {
    const col = Math.floor(idx / Math.ceil(count / cols));
    const perCol = Math.ceil(count / cols);
    const row = idx % perCol;
    const y =
      perCol === 1
        ? topPad + usableH * 0.5
        : topPad + (row / (perCol - 1)) * usableH;
    const x = startBaseX + col * 58 + (Math.random() - 0.5) * 12;

    return {
      id: p.id,
      name: p.name.trim(),
      palette: CAT_PALETTES[idx % CAT_PALETTES.length],
      avatar: p.avatar || null,
      x,
      y,
      vx: 0,
      vy: 0,
      facing: 1,
      speedMult: 0.88 + Math.random() * 0.24,
      targetOffsetAngle: (Math.random() - 0.5) * 1.4,
      orbitRadius: 48 + Math.random() * 54,
      stridePhase: Math.random() * Math.PI * 2,
      isChosenWinner: false,
      pouncing: false,
      caughtMouse: false,
    };
  });
}

export default function CatCatch({
  ref,
  participants = [],
  onWinner,
  darkMode = false,
  soundEnabled = true,
  startButtonClass = "bg-orange-600 hover:bg-orange-700",
  winningTag = "First cat to catch the mouse",
  recordingControl = null,
  durationSec = 15,
  onBusyChange,
  onReset,
  isRecording = false,
}) {
  const { containerRef, width: canvasWidth, dpr } = useContainerWidth(860, 320, 960, isRecording);
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const catsRef = useRef([]);
  const mouseRef = useRef(null);
  const cheeseRef = useRef(null);
  const dustRef = useRef([]);
  const confettiRef = useRef([]);
  const winnerBannerRef = useRef(null);
  const countdownTextRef = useRef(null);
  const remainingSecRef = useRef(14);
  const winnerDeclaredRef = useRef(false);
  const soundRef = useRef(null);

  function getSound() {
    if (!soundRef.current) {
      soundRef.current = createCatSoundFX();
    }
    return soundRef.current;
  }

  const [status, setStatus] = useState("idle");

  const validParticipants = participants.filter((p) => p.name.trim());
  const isCompact = canvasWidth < 520;
  const canvasHeight = Math.max(
    isCompact ? 480 : 460,
    Math.min(640, validParticipants.length * (isCompact ? 34 : 28) + 320)
  );

  function initArena() {
    const W = canvasWidth;
    const H = canvasHeight;
    catsRef.current = createCats(validParticipants, W, H);
    const startMouseX = W * 0.72;
    const startMouseY = H * 0.52;
    mouseRef.current = {
      x: startMouseX,
      y: startMouseY,
      vx: 0,
      vy: 0,
      facing: -1,
      target: pickMouseTarget(W, H),
      scurryPhase: 0,
      caught: false,
      jukeTimer: 0,
      exclamation: 0,
    };
    cheeseRef.current = {
      x: Math.min(W - 60, startMouseX + 34),
      y: startMouseY + 8,
    };
    dustRef.current = [];
    confettiRef.current = [];
    winnerBannerRef.current = null;
    countdownTextRef.current = null;
    remainingSecRef.current = durationSec;
    winnerDeclaredRef.current = false;
  }

  function initIdleScene() {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    initArena();
    drawFrame(0);
  }

  function resetGame() {
    initIdleScene();
    setStatus("idle");
  }

  function drawArenaFloor(ctx, width, height) {
    const floorGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (darkMode) {
      floorGrad.addColorStop(0, "#291D16");
      floorGrad.addColorStop(1, "#1C140F");
    } else {
      floorGrad.addColorStop(0, "#F5E1C8");
      floorGrad.addColorStop(1, "#E6C79C");
    }
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle hardwood plank lines
    ctx.strokeStyle = darkMode
      ? "rgba(255, 235, 205, 0.05)"
      : "rgba(120, 72, 24, 0.11)";
    ctx.lineWidth = 1.5;
    const plankH = 44;
    for (let y = plankH; y < height; y += plankH) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();

      const offset = ((y / plankH) % 2) * 90;
      for (let x = offset; x < width; x += 180) {
        ctx.beginPath();
        ctx.moveTo(x, y - plankH);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }

    // Cozy oval living room rug in the center
    const rugRx = width * 0.34;
    const rugRy = height * 0.28;
    const rugCx = width * 0.52;
    const rugCy = height * 0.54;

    ctx.save();
    ctx.fillStyle = darkMode ? "rgba(127, 29, 29, 0.34)" : "rgba(225, 29, 72, 0.12)";
    ctx.beginPath();
    ctx.ellipse(rugCx, rugCy, rugRx, rugRy, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = darkMode
      ? "rgba(251, 191, 36, 0.22)"
      : "rgba(190, 18, 60, 0.22)";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.ellipse(rugCx, rugCy, rugRx - 12, rugRy - 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Cute mouse hole on the right baseboard
    const holeX = width - 26;
    const holeY = height * 0.52;
    ctx.save();
    ctx.fillStyle = darkMode ? "#0F172A" : "#3E2723";
    ctx.beginPath();
    ctx.ellipse(holeX, holeY, 16, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = darkMode ? "#57534E" : "#8D6E63";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  function drawCheese(ctx, cheese) {
    if (!cheese) return;
    ctx.save();
    ctx.translate(cheese.x, cheese.y);
    ctx.fillStyle = "#FACC15";
    ctx.strokeStyle = "#CA8A04";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-12, 6);
    ctx.lineTo(12, 6);
    ctx.lineTo(8, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#EAB308";
    ctx.beginPath();
    ctx.arc(-2, 1, 2.2, 0, Math.PI * 2);
    ctx.arc(5, 2, 1.8, 0, Math.PI * 2);
    ctx.arc(2, -3, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMouse(ctx, mouse, timeSec) {
    if (!mouse) return;
    ctx.save();
    ctx.translate(mouse.x, mouse.y);

    if (mouse.caught) {
      // Spinning little stars above dazed mouse
      for (let i = 0; i < 3; i++) {
        const a = timeSec * 5 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 14;
        const sy = -22 + Math.sin(a) * 4;
        ctx.fillStyle = "#FACC15";
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.scale(mouse.facing, 1);

    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
    ctx.beginPath();
    ctx.ellipse(0, 9, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wiggly pink tail
    const tailWag = Math.sin(timeSec * 18) * 5;
    ctx.strokeStyle = "#F472B6";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-11, 2);
    ctx.quadraticCurveTo(-20, -4 + tailWag, -27, 2 - tailWag * 0.5);
    ctx.stroke();

    // Body
    const scurryBob = mouse.caught ? 0 : Math.sin(mouse.scurryPhase) * 1.8;
    ctx.translate(0, scurryBob);
    ctx.fillStyle = "#94A3B8";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 1, 13, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Round ears
    ctx.fillStyle = "#94A3B8";
    ctx.beginPath();
    ctx.arc(5, -7, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#FDA4AF";
    ctx.beginPath();
    ctx.arc(5.5, -7, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Eye
    ctx.fillStyle = "#0F172A";
    ctx.beginPath();
    ctx.arc(8.5, -1, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Pink nose
    ctx.fillStyle = "#FB7185";
    ctx.beginPath();
    ctx.arc(13.5, 1.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Whiskers
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(11, 1);
    ctx.lineTo(17, -2);
    ctx.moveTo(11, 2.5);
    ctx.lineTo(17, 4);
    ctx.stroke();

    ctx.restore();

    if (mouse.exclamation > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, mouse.exclamation * 2);
      ctx.fillStyle = "#EF4444";
      ctx.font = "900 16px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("!", mouse.x, mouse.y - 22);
      ctx.restore();
    }
  }

  function drawCat(ctx, cat, timeSec) {
    const isMoving = Math.hypot(cat.vx, cat.vy) > 15;
    const bounce = isMoving ? Math.abs(Math.sin(cat.stridePhase)) * 4 : Math.sin(timeSec * 3 + cat.stridePhase) * 1.2;
    const scale = isCompact ? 1.08 : 1;

    ctx.save();
    ctx.translate(cat.x, cat.y);

    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
    ctx.beginPath();
    ctx.ellipse(0, 15, 19 * scale, 6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, -bounce);
    ctx.scale(cat.facing * scale, scale);

    // Swishing tail
    const tailAngle = Math.sin(timeSec * (isMoving ? 10 : 4) + cat.stridePhase) * 0.45;
    ctx.save();
    ctx.translate(-15, 2);
    ctx.rotate(tailAngle);
    ctx.strokeStyle = cat.palette.fur;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-12, -12, -8, -22);
    ctx.stroke();
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Paws (animated stride)
    const pawSwing = isMoving ? Math.sin(cat.stridePhase) * 6 : 0;
    ctx.fillStyle = cat.palette.belly;
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(-8 - pawSwing, 12, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(9 + pawSwing, 12, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Body
    ctx.fillStyle = cat.palette.fur;
    ctx.beginPath();
    ctx.ellipse(-2, 4, 17, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Stripes on back
    ctx.strokeStyle = cat.palette.stripe;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-7, -6);
    ctx.lineTo(-5, 0);
    ctx.moveTo(-1, -7);
    ctx.lineTo(0, -1);
    ctx.stroke();

    // Head
    ctx.fillStyle = cat.palette.fur;
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(10, -5, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pointed cat ears
    ctx.beginPath();
    ctx.moveTo(2, -13);
    ctx.lineTo(4, -23);
    ctx.lineTo(10, -15.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(11, -15.5);
    ctx.lineTo(17, -23);
    ctx.lineTo(19, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner ears
    ctx.fillStyle = cat.palette.nose;
    ctx.beginPath();
    ctx.moveTo(4, -14.5);
    ctx.lineTo(5.2, -20);
    ctx.lineTo(8.5, -15.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(12.5, -15.5);
    ctx.lineTo(16, -20);
    ctx.lineTo(17.2, -13.5);
    ctx.closePath();
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#FEF08A";
    ctx.beginPath();
    ctx.arc(7.5, -6.5, 2.8, 0, Math.PI * 2);
    ctx.arc(14.5, -6.5, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#0F172A";
    ctx.beginPath();
    ctx.ellipse(8, -6.5, 1.1, 2.1, 0, 0, Math.PI * 2);
    ctx.ellipse(15, -6.5, 1.1, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Nose & whiskers
    ctx.fillStyle = cat.palette.nose;
    ctx.beginPath();
    ctx.arc(12, -2.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(16, -2.5);
    ctx.lineTo(23, -4);
    ctx.moveTo(16, -1);
    ctx.lineTo(23, 0.5);
    ctx.stroke();

    // Winner crown
    if (cat.caughtMouse) {
      ctx.fillStyle = "#FACC15";
      ctx.strokeStyle = "#78350F";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(4, -23);
      ctx.lineTo(6, -31);
      ctx.lineTo(10, -26);
      ctx.lineTo(14, -31);
      ctx.lineTo(16, -23);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Custom avatar badge + name pill (unflipped so text & photo stay upright)
    const avR = isCompact ? 15 : 13;
    const avY = -36 * scale - bounce;
    if (cat.avatar) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, avY, avR, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(cat.avatar, -avR, avY - avR, avR * 2, avR * 2);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(0, avY, avR, 0, Math.PI * 2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#FFFFFF";
      ctx.stroke();
    }

    ctx.font = isCompact
      ? "700 13px system-ui, sans-serif"
      : "700 12px system-ui, sans-serif";
    const textW = ctx.measureText(cat.name).width;
    const pillW = textW + 14;
    const pillH = isCompact ? 21 : 19;
    const pillY = cat.avatar ? avY - avR - 16 : -36 * scale - bounce;

    ctx.fillStyle = cat.caughtMouse
      ? "rgba(234, 88, 12, 0.95)"
      : "rgba(15, 23, 42, 0.85)";
    ctx.beginPath();
    ctx.roundRect(-pillW / 2, pillY - pillH / 2, pillW, pillH, 7);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(cat.name, 0, pillY + 0.5);

    ctx.restore();
  }

  function drawDust(ctx) {
    if (dustRef.current.length === 0) return;
    ctx.save();
    dustRef.current.forEach((d) => {
      ctx.globalAlpha = Math.max(0, d.alpha);
      ctx.fillStyle = darkMode ? "#D6D3D1" : "#FFFFFF";
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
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
    drawArenaFloor(ctx, width, height);

    if (catsRef.current.length === 0) {
      ctx.fillStyle = darkMode ? "#F8FAFC" : "#1E293B";
      ctx.font = "700 20px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Add names to start the cat chase", width / 2, height / 2);
      return;
    }

    drawCheese(ctx, cheeseRef.current);
    drawDust(ctx);

    // Draw mouse behind cats unless caught, or sorted by Y for nice depth
    const mouse = mouseRef.current;
    const drawables = [
      ...catsRef.current.map((c) => ({ type: "cat", y: c.y, obj: c })),
      ...(mouse ? [{ type: "mouse", y: mouse.y, obj: mouse }] : []),
    ].sort((a, b) => a.y - b.y);

    drawables.forEach((item) => {
      if (item.type === "mouse") {
        drawMouse(ctx, item.obj, timeSec);
      } else {
        drawCat(ctx, item.obj, timeSec);
      }
    });

    drawTimerBadge(ctx, width, remainingSecRef.current, winnerDeclaredRef.current, { rightMargin: 16, boxW: 104, boxH: 36, fontSize: 16 });
    drawCountdownOverlay(ctx, width, height, countdownTextRef.current);
    drawConfetti(ctx, confettiRef.current);
    drawWinnerBanner(ctx, width, height, winnerBannerRef.current, {
      subtitle: winningTag,
      centerY: height * 0.22,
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

  function startChase() {
    if (status === "chasing" || status === "countdown" || validParticipants.length === 0) {
      return;
    }

    if (animRef.current) cancelAnimationFrame(animRef.current);

    initArena();
    const cats = catsRef.current;
    const winningIdx = Math.floor(Math.random() * cats.length);
    cats[winningIdx].isChosenWinner = true;

    winnerDeclaredRef.current = false;
    remainingSecRef.current = durationSec;
    setStatus("countdown");

    const countdownStart = performance.now();
    let lastBeepStep = 4;
    let chaseStartTime = null;
    let lastTime = countdownStart;
    let celebrationEndTime = null;
    let lastSqueakTime = 0;

    function tick(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (chaseStartTime === null) {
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
          chaseStartTime = now;
          countdownTextRef.current = "POUNCE!";
          setStatus("chasing");
          if (soundEnabled) getSound().countdownBeep(0);
          cheeseRef.current = null; // Mouse bolts away from the cheese!
        }
      }

      const elapsedSec = (now - chaseStartTime) / 1000;
      if (elapsedSec > 0.75) {
        countdownTextRef.current = null;
      }

      const W = canvasWidth;
      const H = canvasHeight;
      const mouse = mouseRef.current;

      if (!winnerDeclaredRef.current) {
        remainingSecRef.current = Math.max(0, durationSec - elapsedSec);
        const progress = Math.min(1, elapsedSec / durationSec);
        const pounceWindow = Math.min(1.4, durationSec * 0.28);
        const finalPounce = elapsedSec >= Math.max(0.6, durationSec - pounceWindow);

        // Move the mouse
        if (mouse && !mouse.caught) {
          const dxM = mouse.target.x - mouse.x;
          const dyM = mouse.target.y - mouse.y;
          const distM = Math.hypot(dxM, dyM);

          if (!finalPounce && (distM < 36 || mouse.jukeTimer <= 0)) {
            mouse.target = pickMouseTarget(W, H, 68);
            mouse.jukeTimer = 0.7 + Math.random() * 0.9;
            mouse.exclamation = 0.5;
            if (soundEnabled && now - lastSqueakTime > 1600 && Math.random() < 0.6) {
              getSound().squeak();
              lastSqueakTime = now;
            }
          } else {
            mouse.jukeTimer -= dt;
          }

          if (mouse.exclamation > 0) {
            mouse.exclamation = Math.max(0, mouse.exclamation - dt);
          }

          const mouseSpeed = finalPounce ? 95 : 275;
          const dirX = distM > 1 ? dxM / distM : 1;
          const dirY = distM > 1 ? dyM / distM : 0;

          mouse.vx += (dirX * mouseSpeed - mouse.vx) * Math.min(dt * 6.5, 1);
          mouse.vy += (dirY * mouseSpeed - mouse.vy) * Math.min(dt * 6.5, 1);
          mouse.x += mouse.vx * dt;
          mouse.y += mouse.vy * dt;
          mouse.x = Math.max(44, Math.min(W - 44, mouse.x));
          mouse.y = Math.max(70, Math.min(H - 40, mouse.y));
          if (Math.abs(mouse.vx) > 8) {
            mouse.facing = mouse.vx >= 0 ? 1 : -1;
          }
          mouse.scurryPhase += dt * (finalPounce ? 16 : 26);

          if (Math.random() < dt * 14) {
            dustRef.current.push({
              x: mouse.x - mouse.facing * 10,
              y: mouse.y + 7,
              r: 2.5 + Math.random() * 2.5,
              alpha: 0.65,
            });
          }
        }

        // Move the cats
        let winningCat = null;
        cats.forEach((cat) => {
          if (Math.random() < dt * 1.6) {
            cat.targetOffsetAngle += (Math.random() - 0.5) * 1.3;
          }

          let goalX = mouse.x;
          let goalY = mouse.y;
          let desiredSpeed = 235 * cat.speedMult;

          if (cat.isChosenWinner) {
            winningCat = cat;
            if (finalPounce) {
              desiredSpeed = 480;
              cat.pouncing = true;
            } else {
              // Stay competitive near the pack until the final pounce
              const angle = cat.targetOffsetAngle + elapsedSec * 1.1;
              goalX = mouse.x + Math.cos(angle) * (cat.orbitRadius * 0.9);
              goalY = mouse.y + Math.sin(angle) * (cat.orbitRadius * 0.9);
              desiredSpeed = 245 + progress * 40;
            }
          } else {
            // Non-winning cats orbit/lunge slightly behind or beside the mouse
            const angle = cat.targetOffsetAngle + elapsedSec * 1.4;
            const keepBack = finalPounce ? cat.orbitRadius + 46 : cat.orbitRadius;
            goalX = mouse.x + Math.cos(angle) * keepBack;
            goalY = mouse.y + Math.sin(angle) * keepBack;
            desiredSpeed = finalPounce ? 185 : 230 * cat.speedMult;
          }

          const dx = goalX - cat.x;
          const dy = goalY - cat.y;
          const dist = Math.hypot(dx, dy);
          const dirX = dist > 1 ? dx / dist : 0;
          const dirY = dist > 1 ? dy / dist : 0;
          const steerRate = cat.pouncing ? 9.5 : 4.5;

          cat.vx += (dirX * desiredSpeed - cat.vx) * Math.min(dt * steerRate, 1);
          cat.vy += (dirY * desiredSpeed - cat.vy) * Math.min(dt * steerRate, 1);
          cat.x += cat.vx * dt;
          cat.y += cat.vy * dt;
          cat.x = Math.max(36, Math.min(W - 36, cat.x));
          cat.y = Math.max(76, Math.min(H - 36, cat.y));

          if (Math.abs(cat.vx) > 6) {
            cat.facing = cat.vx >= 0 ? 1 : -1;
          }
          cat.stridePhase += dt * (cat.pouncing ? 22 : 14);
        });

        // Check catch condition
        const distToMouse = winningCat
          ? Math.hypot(winningCat.x - mouse.x, winningCat.y - mouse.y)
          : Infinity;

        if (
          winningCat &&
          ((finalPounce && distToMouse < 28) || elapsedSec >= durationSec + 0.6)
        ) {
          if (distToMouse >= 28) {
            winningCat.x += (mouse.x - winningCat.x) * 0.5;
            winningCat.y += (mouse.y - winningCat.y) * 0.5;
          }
          winningCat.caughtMouse = true;
          mouse.caught = true;
          mouse.vx = 0;
          mouse.vy = 0;
          remainingSecRef.current = 0;
          winnerDeclaredRef.current = true;
          celebrationEndTime = now + 2600;

          confettiRef.current = spawnConfettiBurst(W, H, { originYRatio: 0.42 });

          const runnerUp = cats
            .filter((c) => !c.isChosenWinner)
            .sort(
              (a, b) =>
                Math.hypot(a.x - mouse.x, a.y - mouse.y) -
                Math.hypot(b.x - mouse.x, b.y - mouse.y)
            )[0];

          winnerBannerRef.current = {
            name: winningCat.name,
            avatar: winningCat.avatar,
            runnerUpName: runnerUp?.name || null,
            scale: 0.65,
          };

          if (soundEnabled) {
            getSound().pounceCatch();
          }

          setStatus("finished");
          if (onWinner) onWinner(winningCat);
        }
      }

      if (dustRef.current.length > 0) {
        dustRef.current.forEach((d) => {
          d.alpha -= dt * 1.8;
          d.r += dt * 4;
        });
        dustRef.current = dustRef.current.filter((d) => d.alpha > 0);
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

  const isBusy = status === "chasing" || status === "countdown";

  useEffect(() => {
    onBusyChange?.(isBusy);
  }, [isBusy, onBusyChange]);

  useImperativeHandle(ref, () => ({
    start: startChase,
    stop: resetGame,
  }));

  return (
    <div className="space-y-4">
      <GameControls
        recordingControl={recordingControl}
        onStart={startChase}
        startLabel={status === "finished" ? "Play Again" : "Start Cat & Mouse"}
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
          className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold transition"
        >
          Reset Room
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
