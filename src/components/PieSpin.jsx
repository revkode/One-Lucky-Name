import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { useContainerWidth } from "../hooks/useContainerWidth";
import { CONFETTI_COLORS, drawConfetti, updateConfetti } from "../utils/confetti";
import { createBaseSoundFX } from "../utils/createBaseSoundFX";
import { drawCountdownOverlay } from "../utils/drawCountdownOverlay";
import { drawWinnerBanner } from "../utils/drawWinnerBanner";
import GameControls from "./GameControls";

const PIE_FILLINGS = [
  { fill: "#E11D48", speck: "#9F1239", text: "#FFF1F2" }, // Cherry
  { fill: "#F59E0B", speck: "#B45309", text: "#1C1917" }, // Golden Apple
  { fill: "#3B82F6", speck: "#1D4ED8", text: "#EFF6FF" }, // Blueberry
  { fill: "#FB923C", speck: "#C2410C", text: "#1C1917" }, // Peach
  { fill: "#A855F7", speck: "#6B21A8", text: "#FAF5FF" }, // Blackberry
  { fill: "#EC4899", speck: "#9D174D", text: "#FDF2F8" }, // Raspberry
  { fill: "#10B981", speck: "#047857", text: "#ECFDF5" }, // Key Lime
  { fill: "#D97706", speck: "#78350F", text: "#FFFBEB" }, // Caramel Pecan
];

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function normalizeAngle(angle) {
  const twoPi = Math.PI * 2;
  return ((angle % twoPi) + twoPi) % twoPi;
}

function createPieSoundFX() {
  const base = createBaseSoundFX();
  return {
    countdownBeep: base.countdownBeep,
    tick() {
      base.playTone(620, 0.045, "triangle", 0.1);
    },
    winFanfare: base.winFanfare,
  };
}

function spawnPieConfetti(size) {
  const pieces = [];
  const centerX = size / 2;
  const centerY = size * 0.42;

  for (let i = 0; i < 110; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
    const speed = 180 + Math.random() * 380;
    pieces.push({
      x: centerX,
      y: centerY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      size: 6 + Math.random() * 6,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 12,
      shape: Math.random() > 0.35 ? "rect" : "circle",
    });
  }
  return pieces;
}

export default function PieSpin({
  ref,
  participants = [],
  onWinner,
  darkMode = false,
  soundEnabled = true,
  startButtonClass = "bg-[#C99145] hover:bg-[#AE7A35]",
  winningTag = "Luckiest pie slice",
  recordingControl = null,
  durationSec = 15,
  onBusyChange,
  onReset,
  isRecording = false,
}) {
  const { containerRef, width: measuredWidth, dpr } = useContainerWidth(480, 300, 560, isRecording);
  const pieSize = Math.min(measuredWidth, 520);
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const rotationRef = useRef(0);
  const confettiRef = useRef([]);
  const winnerBannerRef = useRef(null);
  const countdownTextRef = useRef(null);
  const soundRef = useRef(null);

  function getSound() {
    if (!soundRef.current) {
      soundRef.current = createPieSoundFX();
    }
    return soundRef.current;
  }

  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState(null);

  const validParticipants = participants.filter((p) => p.name.trim());

  function getWinningIndex(finalRotation, count) {
    if (count === 0) return -1;
    const twoPi = Math.PI * 2;
    const sliceAngle = twoPi / count;
    const pointerAngleOnPie = normalizeAngle(-Math.PI / 2 - finalRotation);
    return Math.floor(pointerAngleOnPie / sliceAngle) % count;
  }

  function drawPie(rotation) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const size = pieSize;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const center = size / 2;
    const crustOuterRadius = center - 10;
    const crustWidth = Math.max(14, Math.round(size * 0.042));
    const fillingRadius = crustOuterRadius - crustWidth;

    ctx.fillStyle = darkMode ? "#0F172A" : "#FFFBEB";
    ctx.fillRect(0, 0, size, size);

    // Outer baked pastry crust base
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, crustOuterRadius, 0, Math.PI * 2);
    ctx.fillStyle = "#D97706";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#92400E";
    ctx.stroke();

    // Crimped crust ridges around the perimeter
    const crimpCount = 36;
    for (let i = 0; i < crimpCount; i++) {
      const a = rotation + (i / crimpCount) * Math.PI * 2;
      const cx = center + Math.cos(a) * (crustOuterRadius - crustWidth * 0.45);
      const cy = center + Math.sin(a) * (crustOuterRadius - crustWidth * 0.45);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(2.5, crustWidth * 0.22), 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? "#FBBF24" : "#B45309";
      ctx.fill();
    }
    ctx.restore();

    if (validParticipants.length === 0) {
      ctx.fillStyle = darkMode ? "#1E293B" : "#FDE68A";
      ctx.beginPath();
      ctx.arc(center, center, fillingRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = darkMode ? "#FDE68A" : "#78350F";
      ctx.font = "700 18px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Add names for Pie Spin", center, center);
      return;
    }

    const sliceAngle = (Math.PI * 2) / validParticipants.length;

    validParticipants.forEach((participant, index) => {
      const name = participant.name.trim();
      const startAngle = rotation + index * sliceAngle;
      const endAngle = startAngle + sliceAngle;
      const palette = PIE_FILLINGS[index % PIE_FILLINGS.length];

      // Pie slice wedge
      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.arc(center, center, fillingRadius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = palette.fill;
      ctx.fill();

      // Subtle filling speckles / fruit bits inside slice
      ctx.save();
      ctx.clip();
      const midAngle = startAngle + sliceAngle / 2;
      for (let s = 1; s <= 3; s++) {
        const rDist = fillingRadius * (0.35 + s * 0.16);
        const spread = sliceAngle * 0.22 * (s % 2 === 0 ? 1 : -1);
        const sx = center + Math.cos(midAngle + spread) * rDist;
        const sy = center + Math.sin(midAngle + spread) * rDist;
        ctx.beginPath();
        ctx.arc(sx, sy, 3, 0, Math.PI * 2);
        ctx.fillStyle = palette.speck;
        ctx.globalAlpha = 0.45;
        ctx.fill();
      }
      ctx.restore();

      // Slice cut line
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#FEF3C7";
      ctx.stroke();

      // Label & optional avatar along slice midline
      ctx.save();
      ctx.translate(center, center);
      ctx.rotate(midAngle);
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillStyle = palette.text;
      const fontPx = size < 380 ? 14 : size < 440 ? 16 : 18;
      ctx.font = `700 ${fontPx}px system-ui, sans-serif`;

      const hasAvatar = Boolean(participant.avatar);
      const avatarRadius = sliceAngle < 0.32 ? 11 : size < 400 ? 13 : 16;
      const avatarCenterX = fillingRadius - avatarRadius - 10;
      const labelRightX = hasAvatar
        ? avatarCenterX - avatarRadius - 7
        : fillingRadius - 14;
      const maxLabelWidth = Math.max(36, labelRightX - 38);

      if (hasAvatar && fillingRadius > 68) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(avatarCenterX, 0, avatarRadius, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(
          participant.avatar,
          avatarCenterX - avatarRadius,
          -avatarRadius,
          avatarRadius * 2,
          avatarRadius * 2
        );
        ctx.restore();

        ctx.beginPath();
        ctx.arc(avatarCenterX, 0, avatarRadius, 0, Math.PI * 2);
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#FEF3C7";
        ctx.stroke();
      }

      const label = name.length > 18 ? `${name.slice(0, 17)}…` : name;
      ctx.fillText(label, labelRightX, 0, maxLabelWidth);
      ctx.restore();
    });

    // Center pastry medallion
    ctx.beginPath();
    ctx.arc(center, center, 26, 0, Math.PI * 2);
    ctx.fillStyle = "#92400E";
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "#FDE68A";
    ctx.stroke();

    // Top pie-server pointer
    ctx.beginPath();
    ctx.moveTo(center - 16, 2);
    ctx.lineTo(center + 16, 2);
    ctx.lineTo(center, 34);
    ctx.closePath();
    ctx.fillStyle = "#B45309";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#FFFBEB";
    ctx.stroke();

    drawConfetti(ctx, confettiRef.current);

    drawWinnerBanner(ctx, size, size, winnerBannerRef.current, {
      subtitle: winningTag,
      centerY: size * 0.52,
      titleFontSize: size < 400 ? 18 : 22,
    });

    drawCountdownOverlay(ctx, size, size, countdownTextRef.current);
  }

  useEffect(() => {
    if (!isSpinning && !winner) {
      confettiRef.current = [];
      winnerBannerRef.current = null;
      countdownTextRef.current = null;
      drawPie(rotationRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [participants]);

  useEffect(() => {
    if (!isSpinning) {
      drawPie(rotationRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [darkMode, pieSize, dpr]);

  useEffect(() => {
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, []);

  function handleSpin() {
    if (isSpinning || validParticipants.length === 0) return;

    if (animationRef.current) cancelAnimationFrame(animationRef.current);

    setIsSpinning(true);
    setWinner(null);
    confettiRef.current = [];
    winnerBannerRef.current = null;
    countdownTextRef.current = "3";

    const startRotation = rotationRef.current;
    const extraSpins =
      Math.max(4, Math.round(durationSec * 1.4)) + Math.floor(Math.random() * 3);
    const randomOffset = Math.random() * Math.PI * 2;
    const totalDelta = extraSpins * Math.PI * 2 + randomOffset;
    const duration = durationSec * 1000;

    const countdownStart = performance.now();
    const countdownDuration = 2400;
    let lastCountdownStep = 3;
    if (soundEnabled) getSound().countdownBeep(3);

    let spinStartTime = null;
    let lastSliceIdx = getWinningIndex(startRotation, validParticipants.length);
    let lastFrameTime = countdownStart;
    let celebrationEndTime = null;

    function animate(now) {
      const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
      lastFrameTime = now;

      if (spinStartTime === null) {
        const cdElapsed = Math.max(0, now - countdownStart);
        if (cdElapsed < countdownDuration) {
          const step = Math.ceil((countdownDuration - cdElapsed) / 800);
          countdownTextRef.current = String(step);
          if (step !== lastCountdownStep) {
            lastCountdownStep = step;
            if (soundEnabled) getSound().countdownBeep(step);
          }
          drawPie(startRotation);
          animationRef.current = requestAnimationFrame(animate);
          return;
        }
        spinStartTime = now;
        countdownTextRef.current = "SPIN!";
        if (soundEnabled) getSound().countdownBeep(0);
      }

      const elapsed = now - spinStartTime;
      if (elapsed > 550) {
        countdownTextRef.current = null;
      }

      const progress = Math.min(elapsed / duration, 1);
      const eased = easeOutCubic(progress);

      const currentRotation = startRotation + totalDelta * eased;
      rotationRef.current = currentRotation;

      const currentSliceIdx = getWinningIndex(
        currentRotation,
        validParticipants.length
      );
      if (progress < 1 && currentSliceIdx !== lastSliceIdx) {
        lastSliceIdx = currentSliceIdx;
        if (soundEnabled) getSound().tick();
      }

      if (progress >= 1 && celebrationEndTime === null) {
        const chosen = validParticipants[currentSliceIdx];
        celebrationEndTime = now + 2400;

        const canvas = canvasRef.current;
        if (canvas) {
          confettiRef.current = spawnPieConfetti(pieSize);
        }

        const runnerUpIdx =
          validParticipants.length > 1
            ? (currentSliceIdx + 1) % validParticipants.length
            : -1;
        const runnerUp = runnerUpIdx >= 0 ? validParticipants[runnerUpIdx] : null;

        if (chosen) {
          winnerBannerRef.current = {
            name: chosen.name.trim(),
            avatar: chosen.avatar || null,
            runnerUpName: runnerUp?.name?.trim() || null,
            scale: 0.65,
          };
        }

        if (soundEnabled) getSound().winFanfare();

        setIsSpinning(false);
        setWinner(chosen?.name || null);
        if (onWinner && chosen) onWinner(chosen);
      }

      if (winnerBannerRef.current && winnerBannerRef.current.scale < 1) {
        winnerBannerRef.current.scale = Math.min(
          1,
          winnerBannerRef.current.scale + dt * 4.5
        );
      }

      updateConfetti(confettiRef.current, dt, 640);

      drawPie(currentRotation);

      if (progress < 1 || (celebrationEndTime && now < celebrationEndTime)) {
        animationRef.current = requestAnimationFrame(animate);
      }
    }

    animationRef.current = requestAnimationFrame(animate);
  }

  useEffect(() => {
    onBusyChange?.(isSpinning);
  }, [isSpinning, onBusyChange]);

  useImperativeHandle(ref, () => ({
    start: handleSpin,
    stop: resetPie,
  }));

  function resetPie() {
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    rotationRef.current = 0;
    confettiRef.current = [];
    winnerBannerRef.current = null;
    countdownTextRef.current = null;
    setIsSpinning(false);
    setWinner(null);
    drawPie(0);
  }

  return (
    <div className="space-y-4">
      <GameControls
        recordingControl={recordingControl}
        onStart={handleSpin}
        startLabel={winner ? "Play Again" : "Start Pie Spin"}
        startDisabled={validParticipants.length === 0}
        hideStart={isSpinning || isRecording}
        accentClass={startButtonClass}
      >
        <button
          type="button"
          onClick={() => {
            onReset?.();
            resetPie();
          }}
          className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold transition"
        >
          Reset Pie
        </button>
      </GameControls>

      <div ref={containerRef} className="w-full flex justify-center">
        <canvas
          ref={canvasRef}
          width={Math.round(pieSize * dpr)}
          height={Math.round(pieSize * dpr)}
          style={{ width: pieSize }}
          className="max-w-full h-auto rounded-full shadow-md"
        />
      </div>
    </div>
  );
}