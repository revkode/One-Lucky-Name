import GameControls from "./GameControls";
import { useEffect, useImperativeHandle, useRef, useState } from "react";

const SLICE_COLORS = [
  "#FF6B6B",
  "#FFD166",
  "#06D6A0",
  "#4EA8DE",
  "#9B5DE5",
  "#F15BB5",
  "#FF9F1C",
  "#2EC4B6",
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

const SPEED_PRESETS = {
  slow: { turns: 4, duration: 6000 },
  normal: { turns: 7, duration: 4200 },
  turbo: { turns: 14, duration: 2800 },
};

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function normalizeAngle(angle) {
  const twoPi = Math.PI * 2;
  return ((angle % twoPi) + twoPi) % twoPi;
}

// Lightweight Web Audio API tick & celebration fanfare
function createWheelSoundFX() {
  let ctx = null;

  function getContext() {
    if (typeof window === "undefined") return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type = "sine", gainVal = 0.12, delay = 0) {
    const audio = getContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  return {
    tick() {
      playTone(620, 0.045, "triangle", 0.1);
    },
    winFanfare() {
      playTone(523.25, 0.16, "triangle", 0.16, 0.0);
      playTone(659.25, 0.16, "triangle", 0.16, 0.12);
      playTone(783.99, 0.16, "triangle", 0.16, 0.24);
      playTone(1046.5, 0.45, "triangle", 0.2, 0.36);
    },
  };
}

function spawnWheelConfetti(size) {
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

export default function NameWheel({
  ref,
  participants = [],
  onWinner,
  darkMode = false,
  soundEnabled = true,
}) {
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const rotationRef = useRef(0);
  const confettiRef = useRef([]);
  const winnerBannerRef = useRef(null); // { name, avatar, scale }
  const soundRef = useRef(null);

  if (!soundRef.current) {
    soundRef.current = createWheelSoundFX();
  }

  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState(null);
  const [speedMode, setSpeedMode] = useState("normal");

  const validParticipants = participants.filter((p) => p.name.trim());

  function getWinningIndex(finalRotation, count) {
    if (count === 0) return -1;
    const twoPi = Math.PI * 2;
    const sliceAngle = twoPi / count;
    const pointerAngleOnWheel = normalizeAngle(-Math.PI / 2 - finalRotation);
    return Math.floor(pointerAngleOnWheel / sliceAngle) % count;
  }

  function drawWinnerBanner(ctx, size) {
    const banner = winnerBannerRef.current;
    if (!banner) return;

    ctx.save();
    const scale = banner.scale ?? 1;
    ctx.translate(size / 2, size * 0.76);
    ctx.scale(scale, scale);

    ctx.font = "900 24px system-ui, sans-serif";
    const nameWidth = ctx.measureText(banner.name).width;
    const avatarPad = banner.avatar ? 54 : 0;
    const cardW = Math.min(size - 32, Math.max(250, nameWidth + 90 + avatarPad));
    const cardH = 78;
    const x = -cardW / 2;
    const y = -cardH / 2;

    ctx.shadowColor = "rgba(15, 23, 42, 0.45)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;

    const cardGrad = ctx.createLinearGradient(x, y, x, y + cardH);
    cardGrad.addColorStop(0, "#0F172A");
    cardGrad.addColorStop(1, "#1E293B");
    ctx.fillStyle = cardGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 16);
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "#FDE047";
    ctx.stroke();

    let textCenterX = 0;
    if (banner.avatar) {
      const avR = 23;
      const avX = x + 40;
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
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#FDE047";
      ctx.stroke();

      textCenterX = 24;
    }

    ctx.fillStyle = "#FDE047";
    ctx.font = "800 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SELECTED WINNER", textCenterX, -17);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 24px system-ui, sans-serif";
    ctx.fillText(banner.name, textCenterX, 11, cardW - 36 - avatarPad);

    ctx.restore();
  }

  function drawWheel(rotation) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const size = canvas.width;
    const center = size / 2;
    const radius = center - 16;

    // Paint an opaque background so GIF/Video encoders never leave transparent corners
    ctx.fillStyle = darkMode ? "#0F172A" : "#FFFFFF";
    ctx.fillRect(0, 0, size, size);

    if (validParticipants.length === 0) {
      ctx.fillStyle = darkMode ? "#1E293B" : "#E5E7EB";
      ctx.beginPath();
      ctx.arc(center, center, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = darkMode ? "#CBD5E1" : "#374151";
      ctx.font = "600 20px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Add names to spin", center, center);
      return;
    }

    const sliceAngle = (Math.PI * 2) / validParticipants.length;

    validParticipants.forEach((participant, index) => {
      const name = participant.name.trim();
      const startAngle = rotation + index * sliceAngle;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.arc(center, center, radius, startAngle, endAngle);
      ctx.closePath();

      ctx.fillStyle = SLICE_COLORS[index % SLICE_COLORS.length];
      ctx.fill();

      ctx.lineWidth = 2;
      ctx.strokeStyle = darkMode ? "#0F172A" : "#FFFFFF";
      ctx.stroke();

      ctx.save();
      ctx.translate(center, center);
      ctx.rotate(startAngle + sliceAngle / 2);
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#111827";
      ctx.font = "700 18px system-ui, sans-serif";

      const hasAvatar = Boolean(participant.avatar);
      const avatarRadius = sliceAngle < 0.32 ? 12 : 16;
      const avatarCenterX = radius - avatarRadius - 14;
      const labelRightX = hasAvatar
        ? avatarCenterX - avatarRadius - 8
        : radius - 18;
      const maxLabelWidth = Math.max(40, labelRightX - 42);

      if (hasAvatar && radius > 75) {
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
        ctx.strokeStyle = "#FFFFFF";
        ctx.stroke();
      }

      const label = name.length > 18 ? `${name.slice(0, 17)}…` : name;
      ctx.fillText(label, labelRightX, 0, maxLabelWidth);
      ctx.restore();
    });

    // Center hub cap
    ctx.beginPath();
    ctx.arc(center, center, 28, 0, Math.PI * 2);
    ctx.fillStyle = "#111827";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#FFFFFF";
    ctx.stroke();

    // Top pointer
    ctx.beginPath();
    ctx.moveTo(center - 16, 4);
    ctx.lineTo(center + 16, 4);
    ctx.lineTo(center, 34);
    ctx.closePath();
    ctx.fillStyle = "#111827";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#FFFFFF";
    ctx.stroke();

    // Draw confetti overlay if active
    if (confettiRef.current.length > 0) {
      ctx.save();
      confettiRef.current.forEach((p) => {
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

    // Draw winner card overlay (captured in GIF/video recordings)
    drawWinnerBanner(ctx, size);
  }

  useEffect(() => {
    confettiRef.current = [];
    winnerBannerRef.current = null;
    drawWheel(rotationRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [participants, darkMode]);

  useEffect(() => {
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, []);

  function handleSpin() {
    if (isSpinning || validParticipants.length === 0) return;

    setIsSpinning(true);
    setWinner(null);
    confettiRef.current = [];
    winnerBannerRef.current = null;

    const preset = SPEED_PRESETS[speedMode] || SPEED_PRESETS.normal;
    const startRotation = rotationRef.current;
    const extraSpins = preset.turns + Math.floor(Math.random() * 3);
    const randomOffset = Math.random() * Math.PI * 2;
    const totalDelta = extraSpins * Math.PI * 2 + randomOffset;
    const duration = preset.duration;
    const startTime = performance.now();

    let lastSliceIdx = getWinningIndex(startRotation, validParticipants.length);
    let lastFrameTime = startTime;
    let celebrationEndTime = null;

    function animate(now) {
      const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
      lastFrameTime = now;

      const elapsed = now - startTime;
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
        if (soundEnabled) soundRef.current?.tick();
      }

      if (progress >= 1 && celebrationEndTime === null) {
        const chosen = validParticipants[currentSliceIdx];
        celebrationEndTime = now + 2400;

        const canvas = canvasRef.current;
        if (canvas) {
          confettiRef.current = spawnWheelConfetti(canvas.width);
        }
        if (chosen) {
          winnerBannerRef.current = {
            name: chosen.name.trim(),
            avatar: chosen.avatar || null,
            scale: 0.65,
          };
        }
        if (soundEnabled) soundRef.current?.winFanfare();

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

      if (confettiRef.current.length > 0) {
        confettiRef.current.forEach((p) => {
          p.vy += 640 * dt;
          p.vx *= 0.99;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rotation += p.rotSpeed * dt;
        });
      }

      drawWheel(currentRotation);

      if (progress < 1 || (celebrationEndTime && now < celebrationEndTime)) {
        animationRef.current = requestAnimationFrame(animate);
      }
    }

    animationRef.current = requestAnimationFrame(animate);
  }

  useImperativeHandle(ref, () => ({
    start: handleSpin,
  }));

  function resetWheel() {
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    rotationRef.current = 0;
    confettiRef.current = [];
    winnerBannerRef.current = null;
    setIsSpinning(false);
    setWinner(null);
    drawWheel(0);
  }

  return (
    <div className="space-y-4">
      <GameControls
        onStart={handleSpin}
        startLabel={isSpinning ? "Spinning..." : "Spin Wheel"}
        startDisabled={isSpinning || validParticipants.length === 0}
        accentClass="bg-sky-600 hover:bg-sky-700"
        statusBadge={winner ? `Winner: ${winner}` : null}
        badgeClass="bg-emerald-100 dark:bg-emerald-950/80 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800"
      >
        <div className="relative inline-block">
          <select
            value={speedMode}
            onChange={(e) => setSpeedMode(e.target.value)}
            disabled={isSpinning}
            aria-label="Spin speed"
            className="appearance-none pl-3 pr-9 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold"
          >
            <option value="slow">Slow Spin</option>
            <option value="normal">Normal Speed</option>
            <option value="turbo">Turbo Speed</option>
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-500 dark:text-slate-400">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>

        <button
          type="button"
          onClick={resetWheel}
          className="px-3.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold transition"
        >
          Reset Wheel
        </button>
      </GameControls>

      <div className="flex justify-center">
        <canvas
          ref={canvasRef}
          width={480}
          height={480}
          className="max-w-full h-auto rounded-full shadow-md"
        />
      </div>
    </div>
  );
}