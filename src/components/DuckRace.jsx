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

const DUCK_COLORS = [
  "#FFD166",
  "#FF6B6B",
  "#06D6A0",
  "#4EA8DE",
  "#9B5DE5",
  "#FF9F1C",
  "#F15BB5",
  "#2EC4B6",
];

function createRaceSoundFX() {
  const base = createBaseSoundFX();
  return {
    countdownBeep: base.countdownBeep,
    winFanfare() {
      base.playTone(523.25, 0.16, "triangle", 0.16, 0.0);
      base.playTone(659.25, 0.16, "triangle", 0.16, 0.12);
      base.playTone(783.99, 0.16, "triangle", 0.16, 0.24);
      base.playTone(1046.5, 0.45, "triangle", 0.2, 0.36);

      const audio = base.getContext();
      if (!audio) return;
      const now = audio.currentTime + 0.42;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.18);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    },
  };
}

function createRacers(participants) {
  return participants
    .filter((p) => p.name.trim())
    .map((p, index) => ({
      id: p.id,
      name: p.name.trim(),
      color: DUCK_COLORS[index % DUCK_COLORS.length],
      avatar: p.avatar || null,
      x: START_X,
      speed: 170 + Math.random() * 60,
      targetSpeed: 180 + Math.random() * 70,
      bobPhase: Math.random() * Math.PI * 2,
      laneOffset: 0,
      finishedAt: null,
      isChosenWinner: false,
      maxFinishX: null,
    }));
}

export default function DuckRace({
  ref,
  participants = [],
  onWinner,
  darkMode = false,
  soundEnabled = true,
  startButtonClass = "bg-yellow-600 hover:bg-yellow-700",
  winningTag = "Fastest duck across",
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
      soundRef.current = createRaceSoundFX();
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

  function drawRacer(ctx, racer, laneY, timeSec) {
    const bobY = Math.sin(timeSec * 6 + racer.bobPhase) * 4;
    const y = laneY + bobY + racer.laneOffset;
    const x = racer.x;

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x - 16, y + 10, 18, 6, 0, Math.PI * 0.6, Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = racer.color;
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 22, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#1E293B";
    ctx.stroke();

    ctx.fillStyle = "#F97316";
    ctx.beginPath();
    ctx.ellipse(x + 22, y + 4, 8, 4, -0.1, 0, Math.PI * 2);
    ctx.fill();

    const badgeRadius = isCompact ? 24 : 21;
    const badgeY = y - (isCompact ? 22 : 20);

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
      ctx.fillStyle = racer.color;
      ctx.beginPath();
      ctx.arc(x + 6, y - 8, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#0F172A";
      ctx.beginPath();
      ctx.arc(x + 10, y - 10, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.font = isCompact
      ? "700 15px system-ui, sans-serif"
      : "700 13px system-ui, sans-serif";
    const textWidth = ctx.measureText(racer.name).width;
    const pillW = textWidth + (isCompact ? 20 : 16);
    const pillH = isCompact ? 25 : 22;
    const pillX = x - pillW / 2;
    const pillY = y - badgeRadius * 2 - (isCompact ? 26 : 24);

    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 8);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(racer.name, x, pillY + pillH / 2 + 0.5);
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
      ctx.fillStyle = darkMode ? "#0F172A" : "#E0F2FE";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = darkMode ? "#E2E8F0" : "#0F172A";
      ctx.font = "600 20px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Add names to start the duck race", width / 2, height / 2);
      return;
    }

    const riverGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (darkMode) {
      riverGrad.addColorStop(0, "#0C4A6E");
      riverGrad.addColorStop(1, "#082F49");
    } else {
      riverGrad.addColorStop(0, "#38BDF8");
      riverGrad.addColorStop(1, "#0284C7");
    }
    ctx.fillStyle = riverGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(-cameraXRef.current, 0);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
    ctx.lineWidth = 2;
    for (let wx = START_X; wx < finishX + 300; wx += 220) {
      for (let wy = 70; wy < height - 40; wy += 110) {
        const shift = Math.sin(timeSec * 2.5 + wx * 0.01) * 14;
        ctx.beginPath();
        ctx.moveTo(wx + shift, wy);
        ctx.lineTo(wx + 48 + shift, wy);
        ctx.stroke();
      }
    }

    ctx.strokeStyle = "#FFFFFF";
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(START_X, 24);
    ctx.lineTo(START_X, height - 24);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.strokeStyle = "#FDE047";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(finishX, 24);
    ctx.lineTo(finishX, height - 24);
    ctx.stroke();

    ctx.fillStyle = "#FDE047";
    ctx.font = "800 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("FINISH", finishX, 16);

    const count = racersRef.current.length;
    const topPad = isCompact ? 86 : 76;
    const bottomPad = 36;
    const usableH = Math.max(height - topPad - bottomPad, 80);
    const laneSpacing = usableH / Math.max(count, 1);

    racersRef.current.forEach((racer, idx) => {
      const laneY = topPad + laneSpacing * (idx + 0.5);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(START_X, laneY + laneSpacing / 2);
      ctx.lineTo(finishX, laneY + laneSpacing / 2);
      ctx.stroke();

      drawRacer(ctx, racer, laneY, timeSec);
    });

    ctx.restore();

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
          countdownTextRef.current = "SWIM!";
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
        startLabel={status === "finished" ? "Play Again" : "Start Duck Race"}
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
          Reset Track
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