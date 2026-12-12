export function drawTimerBadge(ctx, width, remainingSec, isFinished, options = {}) {
  const { topY = 16, rightMargin = 18, boxW = 108, boxH = 38, fontSize = 17 } = options;
  const secs = Math.max(0, remainingSec);
  const label = `${secs.toFixed(1)}s`;
  const isUrgent = secs > 0 && secs <= 3.0 && !isFinished;

  const boxX = width - boxW - rightMargin;

  ctx.save();
  ctx.fillStyle = isUrgent
    ? "rgba(220, 38, 38, 0.92)"
    : "rgba(15, 23, 42, 0.82)";
  ctx.beginPath();
  ctx.roundRect(boxX, topY, boxW, boxH, 10);
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = isUrgent ? "#FCA5A5" : "rgba(255, 255, 255, 0.25)";
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, boxX + boxW / 2, topY + boxH / 2 + 0.5);
  ctx.restore();
}
