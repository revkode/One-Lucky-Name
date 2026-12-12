export function drawWinnerBanner(ctx, width, height, banner, options = {}) {
  if (!banner) return;

  const {
    subtitle = "Winner",
    runnerUpLabel = "Runner-Up",
    centerY = height * 0.24,
    maxScale = 1,
    titleFontSize = 26,
    runnerUpFontSize = 14,
  } = options;

  ctx.save();
  const scale = Math.min(maxScale, banner.scale ?? 1);
  const centerX = width / 2;
  const hasRunnerUp = Boolean(banner.runnerUpName);

  ctx.translate(centerX, centerY);
  ctx.scale(scale, scale);

  ctx.font = `900 ${titleFontSize}px system-ui, sans-serif`;
  const winnerW = ctx.measureText(banner.name).width;

  ctx.font = `700 ${runnerUpFontSize}px system-ui, sans-serif`;
  const runnerW = hasRunnerUp
    ? ctx.measureText(`${runnerUpLabel}: ${banner.runnerUpName}`).width + 48
    : 0;

  const avatarPad = banner.avatar ? 64 : 0;
  const contentW = Math.max(winnerW + 104 + avatarPad, runnerW);
  const cardW = Math.min(width - 40, Math.max(280, contentW));
  const cardH = hasRunnerUp ? 116 : 84;
  const x = -cardW / 2;
  const y = -cardH / 2;

  ctx.shadowColor = "rgba(15, 23, 42, 0.45)";
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 7;

  const cardGrad = ctx.createLinearGradient(x, y, x, y + cardH);
  cardGrad.addColorStop(0, "#0F172A");
  cardGrad.addColorStop(1, "#1E293B");
  ctx.fillStyle = cardGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, cardH, 18);
  ctx.fill();

  ctx.shadowColor = "transparent";
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "#FDE047";
  ctx.stroke();

  const topOffset = hasRunnerUp ? -13 : 0;
  let textCenterX = 0;

  if (banner.avatar) {
    const avR = 25;
    const avX = x + 42;
    const avY = topOffset;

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
  ctx.fillText(subtitle, textCenterX, topOffset - 20);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `900 ${titleFontSize}px system-ui, sans-serif`;
  ctx.fillText(banner.name, textCenterX, topOffset + 6, cardW - 44 - avatarPad);

  if (hasRunnerUp) {
    const rowY = y + cardH - 18;

    ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 18, rowY - 17);
    ctx.lineTo(x + cardW - 18, rowY - 17);
    ctx.stroke();

    ctx.fillStyle = "#CBD5E1";
    ctx.font = `700 ${runnerUpFontSize}px system-ui, sans-serif`;
    ctx.fillText(
      `${runnerUpLabel}: ${banner.runnerUpName}`,
      0,
      rowY,
      cardW - 36
    );
  }

  ctx.restore();
}