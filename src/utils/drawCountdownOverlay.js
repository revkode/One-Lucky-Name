export function drawCountdownOverlay(ctx, width, height, text, options = {}) {
  if (!text) return;

  const str = String(text);
  const isGo = !["3", "2", "1"].includes(str);
  const { centerY = height / 2, scale = 1 } = options;

  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
  ctx.fillRect(0, 0, width, height);

  ctx.translate(width / 2, centerY);
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }

  ctx.font = isGo
    ? "900 42px system-ui, sans-serif"
    : "900 56px system-ui, sans-serif";

  ctx.beginPath();
  if (isGo) {
    const textW = ctx.measureText(str).width;
    const boxW = Math.max(192, textW + 56);
    ctx.roundRect(-boxW / 2, -46, boxW, 92, 30);
    ctx.fillStyle = "#10B981";
  } else {
    ctx.arc(0, 0, 68, 0, Math.PI * 2);
    ctx.fillStyle = "#0F172A";
  }
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = "#FDE047";
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(str, 0, 2);
  ctx.restore();
}
