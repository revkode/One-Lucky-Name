export async function createCircularAvatar(file, size = 96, borderColor = "#FFFFFF") {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });

    const offscreen = document.createElement("canvas");
    offscreen.width = size;
    offscreen.height = size;
    const ctx = offscreen.getContext("2d");

    const radius = size / 2;
    const innerRadius = radius - 4;

    // Cover-crop image into a centered circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(radius, radius, innerRadius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    const scale = Math.max(size / img.width, size / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const dx = (size - drawW) / 2;
    const dy = (size - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.restore();

    // Outer badge ring
    ctx.beginPath();
    ctx.arc(radius, radius, innerRadius, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    return offscreen;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}