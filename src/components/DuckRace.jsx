import { useEffect, useImperativeHandle, useRef, useState } from "react";

const START_X = 140;
const AVG_SPEED = 200; // ~200 px/sec -> 18s at 3600px

const DURATION_OPTIONS = [
  { label: "5 sec (Quick)", value: 5 },
  { label: "10 sec", value: 10 },
  { label: "15 sec", value: 15 },
  { label: "18 sec (Default)", value: 18 },
];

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

const CONFETTI_COLORS = [
  "#FF6B6B",
  "#FFD166",
  "#06D6A0",
  "#4EA8DE",
  "#9B5DE5",
  "#F15BB5",
  "#FFFFFF",
];

// Lightweight Web Audio API sound effects (no external audio files needed)
function createRaceSoundFX() {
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

  function playTone(freq, duration, type = "sine", gainVal = 0.14, delay = 0) {
    const audio = getContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    countdownBeep(step) {
      if (step > 0) {
        playTone(523.25, 0.18, "triangle", 0.16);
      } else {
        playTone(783.99, 0.35, "triangle", 0.2);
        playTone(1046.5, 0.35, "sine", 0.12, 0.04);
      }
    },
    winFanfare() {
      playTone(523.25, 0.16, "triangle", 0.16, 0.0);
      playTone(659.25, 0.16, "triangle", 0.16, 0.12);
      playTone(783.99, 0.16, "triangle", 0.16, 0.24);
      playTone(1046.5, 0.45, "triangle", 0.2, 0.36);

      // Playful duck quack accent
      const audio = getContext();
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

function spawnConfettiBurst(width, height) {
  const pieces = [];
  const origins = [
    { x: width * 0.28, y: height * 0.45 },
    { x: width * 0.72, y: height * 0.45 },
  ];

  origins.forEach((origin, sideIdx) => {
    for (let i = 0; i < 65; i++) {
      const baseAngle = sideIdx === 0 ? -Math.PI * 0.32 : -Math.PI * 0.68;
      const angle = baseAngle + (Math.random() - 0.5) * 0.95;
      const speed = 220 + Math.random() * 440;
      pieces.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 90,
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
}) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const racersRef = useRef([]);
  const cameraXRef = useRef(0);
  const winnerDeclaredRef = useRef(false);
  const remainingSecRef = useRef(18);
  const countdownTextRef = useRef(null); // "3" | "2" | "1" | "GO!" | null
  const confettiRef = useRef([]);
  const winnerBannerRef = useRef(null); // { name, avatar, scale }
  const soundRef = useRef(null);

  if (!soundRef.current) {
    soundRef.current = createRaceSoundFX();
  }

  const [status, setStatus] = useState("idle"); // idle | countdown | racing | finished
  const [winner, setWinner] = useState(null);
  const [durationSec, setDurationSec] = useState(18);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const validParticipants = participants.filter((p) => p.name.trim());
  const trackLength = Math.max(800, durationSec * AVG_SPEED);
  const finishX = START_X + trackLength;

  function resetRace() {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    racersRef.current = createRacers(validParticipants);
    cameraXRef.current = 0;
    winnerDeclaredRef.current = false;
    remainingSecRef.current = durationSec;
    countdownTextRef.current = null;
    confettiRef.current = [];
    winnerBannerRef.current = null;
    setWinner(null);
    setStatus("idle");
    drawFrame(0);
  }

  function drawRacer(ctx, racer, laneY, timeSec) {
    const bobY = Math.sin(timeSec * 6 + racer.bobPhase) * 4;
    const y = laneY + bobY + racer.laneOffset;
    const x = racer.x;

    // Water wake
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x - 16, y + 10, 18, 6, 0, Math.PI * 0.6, Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();

    // Rubber duck body
    ctx.fillStyle = racer.color;
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 22, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#1E293B";
    ctx.stroke();

    // Orange bill
    ctx.fillStyle = "#F97316";
    ctx.beginPath();
    ctx.ellipse(x + 22, y + 4, 8, 4, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Custom uploaded image badge or default duck head
    const badgeRadius = 21;
    const badgeY = y - 20;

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

    // Name label pill
    ctx.font = "700 13px system-ui, sans-serif";
    const textWidth = ctx.measureText(racer.name).width;
    const pillW = textWidth + 16;
    const pillH = 22;
    const pillX = x - pillW / 2;
    const pillY = y - badgeRadius * 2 - 24;

    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 8);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(racer.name, x, pillY + pillH / 2 + 0.5);
  }

  function drawTimerBadge(ctx, canvasWidth) {
    const secs = Math.max(0, remainingSecRef.current);
    const label = `${secs.toFixed(1)}s`;
    const isUrgent = secs > 0 && secs <= 3.0 && winnerDeclaredRef.current === false;

    const boxW = 108;
    const boxH = 38;
    const boxX = canvasWidth - boxW - 18;
    const boxY = 16;

    ctx.save();
    ctx.fillStyle = isUrgent
      ? "rgba(220, 38, 38, 0.92)"
      : "rgba(15, 23, 42, 0.82)";
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 10);
    ctx.fill();

    ctx.lineWidth = 2;
    ctx.strokeStyle = isUrgent ? "#FCA5A5" : "rgba(255, 255, 255, 0.25)";
    ctx.stroke();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 17px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, boxX + boxW / 2, boxY + boxH / 2 + 0.5);
    ctx.restore();
  }

  function drawCountdownOverlay(ctx, width, height) {
    const text = countdownTextRef.current;
    if (!text) return;

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.fillRect(0, 0, width, height);

    const isGo = text === "GO!";
    const radius = isGo ? 76 : 64;

    ctx.beginPath();
    ctx.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
    ctx.fillStyle = isGo ? "#10B981" : "#0F172A";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#FDE047";
    ctx.stroke();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = isGo
      ? "900 44px system-ui, sans-serif"
      : "900 58px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, width / 2, height / 2 + 2);
    ctx.restore();
  }

  function drawConfetti(ctx) {
    if (confettiRef.current.length === 0) return;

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

  function drawWinnerBanner(ctx, width, height) {
    const banner = winnerBannerRef.current;
    if (!banner) return;

    ctx.save();
    const scale = banner.scale ?? 1;
    const centerX = width / 2;
    const centerY = height * 0.24;

    ctx.translate(centerX, centerY);
    ctx.scale(scale, scale);

    ctx.font = "900 28px system-ui, sans-serif";
    const nameWidth = ctx.measureText(banner.name).width;
    const avatarPad = banner.avatar ? 64 : 0;
    const cardW = Math.min(width - 48, Math.max(300, nameWidth + 110 + avatarPad));
    const cardH = 88;
    const x = -cardW / 2;
    const y = -cardH / 2;

    // Drop shadow & dark gold-rimmed card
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

    // Optional participant avatar badge inside banner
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

    // Subtitle pill
    ctx.fillStyle = "#FDE047";
    ctx.font = "800 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("FIRST ACROSS THE LINE", textCenterX, -20);

    // Winner name
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 28px system-ui, sans-serif";
    ctx.fillText(banner.name, textCenterX, 12, cardW - 44 - avatarPad);

    ctx.restore();
  }

  function drawFrame(timeSec) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const { width, height } = canvas;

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

    // Water ripples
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

    // Start & Finish lines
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
    const topPad = 76;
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

    // HUD overlays (included in GIF/video exports)
    drawTimerBadge(ctx, width);
    drawCountdownOverlay(ctx, width, height);
    drawConfetti(ctx);
    drawWinnerBanner(ctx, width, height);
  }

  useEffect(() => {
    resetRace();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [participants, durationSec]);

  useEffect(() => {
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  function startRace() {
    if (status === "racing" || status === "countdown" || racersRef.current.length === 0) {
      return;
    }

    const freshRacers = createRacers(validParticipants);
    const winningIdx = Math.floor(Math.random() * freshRacers.length);
    freshRacers[winningIdx].isChosenWinner = true;
    freshRacers[winningIdx].maxFinishX = finishX;

    // Assign each non-winner a unique staggered stopping spot behind the finish line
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
    confettiRef.current = [];
    winnerBannerRef.current = null;
    setWinner(null);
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

      // Phase 1: 3-2-1-GO! starting countdown
      if (raceStartTime === null) {
        const cdElapsed = (now - countdownStart) / 1000;
        if (cdElapsed < 2.4) {
          const step = 3 - Math.floor(cdElapsed / 0.8); // 3, 2, 1
          countdownTextRef.current = String(step);
          if (step < lastBeepStep) {
            lastBeepStep = step;
            if (soundEnabled) soundRef.current?.countdownBeep(step);
          }
          drawFrame(cdElapsed);
          animRef.current = requestAnimationFrame(tick);
          return;
        } else {
          raceStartTime = now;
          countdownTextRef.current = "GO!";
          if (soundEnabled) soundRef.current?.countdownBeep(0);
        }
      }

      const elapsedSec = (now - raceStartTime) / 1000;

      if (elapsedSec > 0.55) {
        countdownTextRef.current = null;
      }

      if (!winnerDeclaredRef.current) {
        remainingSecRef.current = Math.max(0, durationSec - elapsedSec);
      }

      // Phase 2: Active race movement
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
                confettiRef.current = spawnConfettiBurst(canvas.width, canvas.height);
              }
              winnerBannerRef.current = {
                name: racer.name,
                avatar: racer.avatar,
                scale: 0.65,
              };
              if (soundEnabled) {
                soundRef.current?.winFanfare();
              }

              setWinner(racer.name);
              setStatus("finished");
              if (onWinner) onWinner(racer);
            }
          }

          if (racer.x > leaderX) {
            leaderX = racer.x;
          }
        });

        const canvas = canvasRef.current;
        const viewWidth = canvas ? canvas.width : 800;
        const maxCameraX = Math.max(finishX + 140 - viewWidth, 0);
        const desiredCameraX = Math.min(
          Math.max(leaderX - viewWidth * 0.42, 0),
          maxCameraX
        );
        cameraXRef.current += (desiredCameraX - cameraXRef.current) * Math.min(dt * 5, 1);
      }

      // Phase 3: Animate confetti & pop-in winner banner after finish
      if (winnerBannerRef.current && winnerBannerRef.current.scale < 1) {
        winnerBannerRef.current.scale = Math.min(
          1,
          winnerBannerRef.current.scale + dt * 4.5
        );
      }

      if (confettiRef.current.length > 0) {
        confettiRef.current.forEach((p) => {
          p.vy += 680 * dt;
          p.vx *= 0.99;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rotation += p.rotSpeed * dt;
        });
      }

      drawFrame(elapsedSec);

      if (!winnerDeclaredRef.current || (celebrationEndTime && now < celebrationEndTime)) {
        animRef.current = requestAnimationFrame(tick);
      }
    }

    animRef.current = requestAnimationFrame(tick);
  }

  const isBusy = status === "racing" || status === "countdown";

  useEffect(() => {
    if (status === "idle" || status === "finished") {
      drawFrame(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [darkMode]);

  useImperativeHandle(ref, () => ({
    start: startRace,
  }));

  return (
    <div className="space-y-4">
      <canvas
        ref={canvasRef}
        width={860}
        height={Math.max(440, validParticipants.length * 64)}
        className="w-full h-auto rounded-xl border border-slate-200 dark:border-slate-700 shadow-md"
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setSoundEnabled((prev) => !prev)}
          className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 font-semibold"
          title="Toggle race sound effects"
        >
          {soundEnabled ? "Sound: On" : "Sound: Muted"}
        </button>

        <div className="relative inline-block">
          <select
            value={durationSec}
            onChange={(e) => setDurationSec(Number(e.target.value))}
            disabled={isBusy}
            aria-label="Race duration"
            className="w-full appearance-none pl-3 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 font-semibold"
          >
            {DURATION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-slate-500 dark:text-slate-400">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
          </div>
        </div>

        <button
          type="button"
          onClick={startRace}
          disabled={isBusy || validParticipants.length === 0}
          className="px-3 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 font-bold text-white"
        >
          {status === "countdown"
            ? "Get Ready..."
            : status === "racing"
            ? "Racing..."
            : status === "finished"
            ? "Race Again"
            : "Start Duck Race"}
        </button>

        <button
          type="button"
          onClick={resetRace}
          className="px-3 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 font-semibold text-white"
        >
          Reset Track
        </button>

        {winner && (
          <span className="px-4 py-2 rounded-lg bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 font-bold">
            First Across: {winner}
          </span>
        )}
      </div>
    </div>
  );
}
