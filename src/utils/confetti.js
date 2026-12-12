export const CONFETTI_COLORS = [
  "#FF6B6B",
  "#FFD166",
  "#06D6A0",
  "#4EA8DE",
  "#9B5DE5",
  "#F15BB5",
  "#FFFFFF",
];

export function spawnConfettiBurst(width, height, options = {}) {
  const {
    originYRatio = 0.45,
    colors = CONFETTI_COLORS,
    countPerSide = 65,
  } = options;

  const pieces = [];
  const origins = [
    { x: width * 0.28, y: height * originYRatio },
    { x: width * 0.72, y: height * originYRatio },
  ];

  origins.forEach((origin, sideIdx) => {
    for (let i = 0; i < countPerSide; i++) {
      const baseAngle = sideIdx === 0 ? -Math.PI * 0.32 : -Math.PI * 0.68;
      const angle = baseAngle + (Math.random() - 0.5) * 0.95;
      const speed = 220 + Math.random() * 440;
      pieces.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 90,
        size: 6 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 12,
        shape: Math.random() > 0.35 ? "rect" : "circle",
      });
    }
  });

  return pieces;
}

export function updateConfetti(pieces, dt, gravity = 680) {
  if (!pieces || pieces.length === 0) return;
  pieces.forEach((p) => {
    p.vy += gravity * dt;
    p.vx *= 0.99;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rotation += p.rotSpeed * dt;
  });
}

export function drawConfetti(ctx, pieces) {
  if (!pieces || pieces.length === 0) return;

  ctx.save();
  pieces.forEach((p) => {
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
