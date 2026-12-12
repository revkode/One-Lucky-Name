import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { useContainerWidth } from "../hooks/useContainerWidth";
import { drawConfetti, spawnConfettiBurst, updateConfetti } from "../utils/confetti";
import { createBaseSoundFX } from "../utils/createBaseSoundFX";
import { drawCountdownOverlay } from "../utils/drawCountdownOverlay";
import { drawTimerBadge } from "../utils/drawTimerBadge";
import { drawWinnerBanner } from "../utils/drawWinnerBanner";
import GameControls from "./GameControls";

const START_X = 140;
const AVG_SPEED = 200;

const SCARF_COLORS = [
  "#EF4444",
  "#F59E0B",
  "#10B981",
  "#3B82F6",
  "#A855F7",
  "#EC4899",
  "#F97316",
  "#14B8A6",
];

function createRacers(participants) {
  return participants
    .filter((p) => p.name.trim())
    .map((p, index) => ({
      id: p.id,
      name: p.name.trim(),
      scarfColor: SCARF_COLORS[index % SCARF_COLORS.length],
      avatar: p.avatar || null,
      x: START_X,
      speed: 170 + Math.random() * 60,
      targetSpeed: 180 + Math.random() * 70,
      skatePhase: Math.random() * Math.PI * 2,
      finishedAt: null,
      isChosenWinner: false,
      maxFinishX: null,
    }));
}

export default function PenguinSkate({
  ref,
  participants = [],
  onWinner,
  darkMode = false,
  soundEnabled = true,
  startButtonClass = "bg-slate-700 hover:bg-slate-800",
  winningTag = "Fastest skater on the ice",
  recordingControl = null,
  durationSec = 15,
  onBusyChange,
  onReset,
  isRecording = false,
}) {
  const { containerRef, width: canvasWidth, dpr } = useContainerWidth(860, 320, 960, isRecording);
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const racersRef = useRef([]);
  const cameraXRef = useRef(0);
  const winnerDeclaredRef = useRef(false);
  const remainingSecRef = useRef(18);
  const countdownTextRef = useRef(null);
  const confettiRef = useRef([]);
  const winnerBannerRef = useRef(null);
  const soundRef = useRef(null);

  function getSound() {
    if (!soundRef.current) {
      soundRef.current = createBaseSoundFX();
    }
    return soundRef.current;
  }

  const [status, setStatus] = useState("idle");

  const validParticipants = participants.filter((p) => p.name.trim());
  const isCompact = canvasWidth < 520;
  const canvasHeight = Math.max(
    isCompact ? 500 : 440,
    validParticipants.length * (isCompact ? 74 : 64)
  );
  const trackLength = Math.max(800, durationSec * AVG_SPEED);
  const finishX = START_X + trackLength;

  function initIdleScene() {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    racersRef.current = createRacers(validParticipants);
    cameraXRef.current = 0;
    winnerDeclaredRef.current = false;
    remainingSecRef.current = durationSec;
    countdownTextRef.current = null;
    confettiRef.current = [];
    winnerBannerRef.current = null;
    drawFrame(0);
  }

  function resetRace() {
    initIdleScene();
    setStatus("idle");
  }

  function drawSkateFoot(ctx, x, y, swingOffset, bladeLength = 15) {
    ctx.save();
    ctx.translate(x + swingOffset, y);

    ctx.fillStyle = "#F59E0B";
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(2, -2, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-bladeLength / 2, 3);
    ctx.lineTo(bladeLength / 2, 3);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(bladeLength / 2 - 2, 1, 2.5, 0, Math.PI / 2);
    ctx.stroke();

    ctx.restore();
  }

  function drawRacer(ctx, racer, laneY, timeSec) {
    const speedRatio = Math.max(0.35, racer.speed / AVG_SPEED);
    const cycle = timeSec * 11 * speedRatio + racer.skatePhase;
    const skateTilt = Math.sin(cycle) * 0.16;
    const hopY = Math.abs(Math.cos(cycle)) * -3.5;
    const footSwing = Math.sin(cycle) * 7;

    const x = racer.x;
    const y = laneY + hopY;

    ctx.save();
    ctx.strokeStyle = darkMode
      ? "rgba(224, 242, 254, 0.32)"
      : "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = 1.8;
    const trailLen = Math.min(85, Math.max(14, racer.x - START_X));
    ctx.beginPath();
    ctx.moveTo(x - 8, laneY + 13);
    ctx.lineTo(x - 8 - trailLen, laneY + 13);
    ctx.moveTo(x - 8, laneY + 17);
    ctx.lineTo(x - 8 - trailLen, laneY + 17);
    ctx.stroke();

    if (racer.speed > 40) {
      for (let i = 0; i < 5; i++) {
        const progress = (timeSec * 4.2 + racer.skatePhase + i * 0.2) % 1;
        const cx = x - 11 - progress * 32;
        const cy = y + 14 - Math.sin(progress * Math.PI) * 11;
        const puffR = (1 - progress * 0.55) * 3.4;

        ctx.fillStyle = `rgba(255, 255, 255, ${0.9 - progress * 0.65})`;
        ctx.beginPath();
        ctx.arc(cx, cy, puffR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    drawSkateFoot(ctx, x - 4, y + 12, -footSwing);
    drawSkateFoot(ctx, x + 5, y + 13, footSwing);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(skateTilt);

    ctx.fillStyle = "#1E293B";
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-4, 2, 11, 5, -0.45 - Math.sin(cycle) * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#1E293B";
    ctx.beginPath();
    ctx.ellipse(0, 2, 16, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath();
    ctx.ellipse(6, 4, 10, 10, 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = racer.scarfColor;
    ctx.beginPath();
    ctx.roundRect(-2, -10, 15, 6, 3);
    ctx.fill();
    ctx.stroke();

    const tailWave = Math.sin(cycle * 1.4) * 3;
    ctx.beginPath();
    ctx.moveTo(-1, -7);
    ctx.lineTo(-14, -9 + tailWave);
    ctx.lineTo(-12, -3 + tailWave);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    const badgeRadius = isCompact ? 24 : 21;
    const badgeY = y - (isCompact ? 26 : 24);

    if (racer.avatar) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x + 2, badgeY, badgeRadius, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(
        racer.avatar,
        x + 2 - badgeRadius,
        badgeY - badgeRadius,
        badgeRadius * 2,
        badgeRadius * 2
      );
      ctx.restore();

      ctx.beginPath();
      ctx.arc(x + 2, badgeY, badgeRadius, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#FFFFFF";
      ctx.stroke();
    } else {
      ctx.save();
      ctx.translate(x + 4, y - 16);
      ctx.rotate(skateTilt * 0.7);

      ctx.fillStyle = "#1E293B";
      ctx.strokeStyle = "#0F172A";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(4, -2, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0F172A";
      ctx.beginPath();
      ctx.arc(5, -2, 1.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#F59E0B";
      ctx.beginPath();
      ctx.moveTo(9, -2);
      ctx.lineTo(18, 1);
      ctx.lineTo(9, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    ctx.font = isCompact
      ? "700 15px system-ui, sans-serif"
      : "700 13px system-ui, sans-serif";
    const textWidth = ctx.measureText(racer.name).width;
    const pillW = textWidth + (isCompact ? 20 : 16);
    const pillH = isCompact ? 25 : 22;
    const pillX = x - pillW / 2;
    const pillY = y - badgeRadius * 2 - (isCompact ? 30 : 28);

    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 8);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(racer.name, x, pillY + pillH / 2 + 0.5);
  }

  function drawSnowflakes(ctx, width, height, timeSec) {
    ctx.save();
    const flakeCount = 38;
    for (let i = 0; i < flakeCount; i++) {
      const seedX = (i * 197.3) % 1;
      const seedY = (i * 83.7) % 1;
      const speed = 18 + (i % 5) * 7;
      const radius = 1.6 + (i % 3) * 0.9;
      const drift = Math.sin(timeSec * 1.4 + i * 1.7) * 16;

      const x = ((seedX * width + drift) % width + width) % width;
      const y = (seedY * height + timeSec * speed) % height;

      ctx.fillStyle = darkMode
        ? "rgba(241, 245, 249, 0.55)"
        : "rgba(255, 255, 255, 0.85)";
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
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

    if (racersRef.current.length === 0) {
      ctx.fillStyle = darkMode ? "#0F172A" : "#F0F9FF";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = darkMode ? "#E2E8F0" : "#0F172A";
      ctx.font = "600 20px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Add names to start the penguin skate", width / 2, height / 2);
      return;
    }

    const iceGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (darkMode) {
      iceGrad.addColorStop(0, "#1E3A5F");
      iceGrad.addColorStop(0.5, "#1E4976");
      iceGrad.addColorStop(1, "#17375E");
    } else {
      iceGrad.addColorStop(0, "#E0F2FE");
      iceGrad.addColorStop(0.5, "#CBE9FD");
      iceGrad.addColorStop(1, "#B4E0FC");
    }
    ctx.fillStyle = iceGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(-cameraXRef.current, 0);

    for (let ix = START_X - 80; ix < finishX + 320; ix += 240) {
      ctx.fillStyle = darkMode
        ? "rgba(224, 242, 254, 0.05)"
        : "rgba(255, 255, 255, 0.45)";
      ctx.beginPath();
      ctx.moveTo(ix, 0);
      ctx.lineTo(ix + 90, 0);
      ctx.lineTo(ix + 20, height);
      ctx.lineTo(ix - 70, height);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = darkMode
        ? "rgba(226, 232, 240, 0.14)"
        : "rgba(255, 255, 255, 0.72)";
      ctx.beginPath();
      ctx.ellipse(ix + 70, 95, 44, 13, -0.08, 0, Math.PI * 2);
      ctx.ellipse(ix + 165, height - 85, 52, 15, 0.06, 0, Math.PI * 2);
      ctx.ellipse(ix + 125, height * 0.52, 36, 10, -0.04, 0, Math.PI * 2);
      ctx.fill();

      for (let iy = 75; iy < height - 45; iy += 120) {
        const offsetX = ((iy * 17) % 50) - 25;
        ctx.strokeStyle = darkMode
          ? "rgba(186, 230, 253, 0.16)"
          : "rgba(255, 255, 255, 0.82)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ix + offsetX, iy);
        ctx.lineTo(ix + offsetX + 16, iy + 8);
        ctx.lineTo(ix + offsetX + 30, iy + 3);
        ctx.stroke();
      }
    }

    const bankBase = 24;
    ctx.fillStyle = darkMode ? "#CBD5E1" : "#FFFFFF";
    ctx.fillRect(START_X - 180, 0, finishX + 460, bankBase);
    ctx.fillRect(START_X - 180, height - bankBase, finishX + 460, bankBase);

    for (let sx = START_X - 160; sx < finishX + 440; sx += 72) {
      const moundR = 26 + ((sx / 72) % 3) * 5;

      ctx.fillStyle = darkMode ? "#94A3B8" : "#CBD5E1";
      ctx.beginPath();
      ctx.arc(sx, bankBase - 4, moundR + 2, 0, Math.PI);
      ctx.fill();

      ctx.fillStyle = darkMode ? "#E2E8F0" : "#FFFFFF";
      ctx.beginPath();
      ctx.arc(sx, bankBase - 6, moundR, 0, Math.PI);
      ctx.fill();

      ctx.fillStyle = darkMode ? "#94A3B8" : "#CBD5E1";
      ctx.beginPath();
      ctx.arc(sx + 36, height - bankBase + 4, moundR + 2, Math.PI, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = darkMode ? "#E2E8F0" : "#FFFFFF";
      ctx.beginPath();
      ctx.arc(sx + 36, height - bankBase + 6, moundR, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = darkMode ? "#38BDF8" : "#0284C7";
    ctx.setLineDash([10, 6]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(START_X, bankBase + 8);
    ctx.lineTo(START_X, height - bankBase - 8);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(finishX, bankBase + 8);
    ctx.lineTo(finishX, height - bankBase - 8);
    ctx.stroke();

    ctx.fillStyle = darkMode ? "#FDE047" : "#B45309";
    ctx.font = "800 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("FINISH", finishX, bankBase + 22);

    const count = racersRef.current.length;
    const topPad = isCompact ? 100 : 90;
    const bottomPad = 48;
    const usableH = Math.max(height - topPad - bottomPad, 80);
    const laneSpacing = usableH / Math.max(count, 1);

    racersRef.current.forEach((racer, idx) => {
      const laneY = topPad + laneSpacing * (idx + 0.5);

      ctx.strokeStyle = darkMode
        ? "rgba(226, 232, 240, 0.16)"
        : "rgba(255, 255, 255, 0.72)";
      ctx.setLineDash([4, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(START_X, laneY + laneSpacing / 2);
      ctx.lineTo(finishX, laneY + laneSpacing / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      drawRacer(ctx, racer, laneY, timeSec);
    });

    ctx.restore();

    drawSnowflakes(ctx, width, height, timeSec);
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
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  function startRace() {
    if (status === "racing" || status === "countdown" || validParticipants.length === 0) {
      return;
    }

    if (animRef.current) cancelAnimationFrame(animRef.current);

    const freshRacers = createRacers(validParticipants);
    const winningIdx = Math.floor(Math.random() * freshRacers.length);
    freshRacers[winningIdx].isChosenWinner = true;
    freshRacers[winningIdx].maxFinishX = finishX;

    const losers = freshRacers.filter((_, idx) => idx !== winningIdx);
    const shuffledSlots = losers
      .map((_, i) => i)
      .sort(() => Math.random() - 0.5);

    const maxSpread = Math.min(560, trackLength * 0.65);
    const minBehindFinish = 135;

    losers.forEach((racer, i) => {
      const slot = shuffledSlots[i];
      const fraction = losers.length > 1 ? slot / (losers.length - 1) : 0.3;
      const jitter = (Math.random() - 0.5) * 45;
      const gap = minBehindFinish + fraction * (maxSpread - minBehindFinish) + jitter;
      racer.maxFinishX = Math.max(START_X + 60, finishX - gap);
    });

    racersRef.current = freshRacers;
    cameraXRef.current = 0;
    winnerDeclaredRef.current = false;
    remainingSecRef.current = durationSec;
    countdownTextRef.current = null;
    confettiRef.current = [];
    winnerBannerRef.current = null;
    setStatus("countdown");

    const countdownStart = performance.now();
    let lastBeepStep = 4;
    let raceStartTime = null;
    let lastTime = countdownStart;
    let celebrationEndTime = null;
    const finalStretchStart = START_X + trackLength * 0.72;

    function tick(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (raceStartTime === null) {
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
          raceStartTime = now;
          countdownTextRef.current = "SKATE!";
          if (soundEnabled) getSound().countdownBeep(0);
        }
      }

      const elapsedSec = (now - raceStartTime) / 1000;

      if (elapsedSec > 0.55) {
        countdownTextRef.current = null;
      }

      if (!winnerDeclaredRef.current) {
        remainingSecRef.current = Math.max(0, durationSec - elapsedSec);
      }

      if (!winnerDeclaredRef.current) {
        let leaderX = START_X;

        racersRef.current.forEach((racer) => {
          if (racer.finishedAt === null) {
            if (Math.random() < dt * 1.8) {
              racer.targetSpeed = 140 + Math.random() * 140;
            }

            if (racer.isChosenWinner) {
              if (racer.x >= finalStretchStart) {
                racer.targetSpeed = 265;
              }
            } else {
              const distToSpot = racer.maxFinishX - racer.x;
              if (distToSpot < 220) {
                racer.targetSpeed = Math.max(25, distToSpot * 0.95);
              }
            }

            racer.speed += (racer.targetSpeed - racer.speed) * Math.min(dt * 3.5, 1);
            racer.x += racer.speed * dt;

            if (!racer.isChosenWinner && racer.x > racer.maxFinishX) {
              racer.x = racer.maxFinishX;
            }

            if (racer.isChosenWinner && racer.x >= finishX) {
              racer.x = finishX;
              racer.finishedAt = elapsedSec;
              remainingSecRef.current = 0;
              winnerDeclaredRef.current = true;
              celebrationEndTime = now + 2600;

              const canvas = canvasRef.current;
              if (canvas) {
                confettiRef.current = spawnConfettiBurst(canvasWidth, canvasHeight);
              }

              const runnerUp = racersRef.current
                .filter((r) => !r.isChosenWinner)
                .sort((a, b) => (b.maxFinishX ?? 0) - (a.maxFinishX ?? 0))[0];

              winnerBannerRef.current = {
                name: racer.name,
                avatar: racer.avatar,
                runnerUpName: runnerUp?.name || null,
                scale: 0.65,
              };

              if (soundEnabled) {
                getSound().winFanfare();
              }

              setStatus("finished");
              if (onWinner) onWinner(racer);
            }
          }

          if (racer.x > leaderX) {
            leaderX = racer.x;
          }
        });

        const viewWidth = canvasWidth;
        const maxCameraX = Math.max(finishX + 140 - viewWidth, 0);
        const leadRatio = isCompact ? 0.28 : 0.42;
        const desiredCameraX = Math.min(
          Math.max(leaderX - viewWidth * leadRatio, 0),
          maxCameraX
        );
        cameraXRef.current += (desiredCameraX - cameraXRef.current) * Math.min(dt * 5, 1);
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

  const isBusy = status === "racing" || status === "countdown";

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
    start: startRace,
    stop: resetRace,
  }));

  return (
    <div className="space-y-4">
      <GameControls
        recordingControl={recordingControl}
        onStart={startRace}
        startLabel={status === "finished" ? "Play Again" : "Start Penguin Skate"}
        startDisabled={validParticipants.length === 0}
        hideStart={isBusy || isRecording}
        accentClass={startButtonClass}
      >
        <button
          type="button"
          onClick={() => {
            onReset?.();
            resetRace();
          }}
          className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold transition"
        >
          Reset Ice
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