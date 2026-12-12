import { encode } from "modern-gif";
import workerUrl from "modern-gif/worker?url";

function downloadWithAnchor(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function isMobileOrTouchDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /Android|iPhone|iPad|iPod/i.test(ua) || navigator.maxTouchPoints > 1;
}

export function downloadMediaFile(blob, filename) {
  downloadWithAnchor(blob, filename);
}

export function canShareMediaFile(file) {
  return (
    isMobileOrTouchDevice() &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  );
}

export function shareMediaFile(file, title = "Recorded Game") {
  return navigator.share({
    files: [file],
    title,
  });
}

async function deliverMediaFile(blob, filename, title = "Recorded Game") {
  const file = new File([blob], filename, {
    type: blob.type || "application/octet-stream",
  });
  const canShare = canShareMediaFile(file);

  if (canShare) {
    try {
      await navigator.share({
        files: [file],
        title,
      });
      return { status: "shared", canShare, blob, file, filename, title };
    } catch (err) {
      if (err && err.name === "AbortError") {
        return { status: "aborted", canShare, blob, file, filename, title };
      }
      // Mobile browsers require transient user activation for navigator.share;
      // when stopped automatically after a round, let the UI prompt a tap.
      return { status: "needs_gesture", canShare, blob, file, filename, title };
    }
  }

  try {
    downloadWithAnchor(blob, filename);
    return { status: "downloaded", canShare, blob, file, filename, title };
  } catch {
    return { status: "download_failed", canShare, blob, file, filename, title };
  }
}

function pickVideoMimeType() {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates = [
    "video/mp4;codecs=avc1.42E01E",
    "video/mp4",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

function createFooterCanvas(width, height, options = {}) {
  if (typeof document === "undefined" || width <= 0 || height <= 0) return null;

  const brandText = options.footerBrand || "One Lucky Name";
  const urlText = options.footerUrl || "one-lucky-name.rkproject.workers.dev";

  const footerCanvas = document.createElement("canvas");
  footerCanvas.width = width;
  footerCanvas.height = height;
  const ctx = footerCanvas.getContext("2d");
  if (!ctx) return null;

  // Background bar matching header dark slate theme
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, width, height);

  // Subtle top divider line
  ctx.fillStyle = "#334155";
  ctx.fillRect(0, 0, width, Math.max(1, Math.round(height * 0.03)));

  const padX = Math.max(10, Math.round(width * 0.025));
  const centerY = height / 2;

  // Scale typography proportionally to bar height
  const badgeFontSize = Math.max(10, Math.round(height * 0.34));
  const urlFontSize = Math.max(9, Math.round(height * 0.3));

  ctx.textBaseline = "middle";

  // Measure URL first to ensure badge + URL never overlap on narrow canvases
  ctx.font = `600 ${urlFontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  const urlMetrics = ctx.measureText(urlText);

  ctx.font = `800 ${badgeFontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  let displayBrand = brandText;
  let badgeTextMetrics = ctx.measureText(displayBrand);
  const badgePadX = Math.max(8, Math.round(height * 0.24));
  const badgeHeight = Math.round(height * 0.68);
  const gap = Math.max(8, Math.round(width * 0.02));

  if (
    padX * 2 +
      badgeTextMetrics.width +
      badgePadX * 2 +
      gap +
      urlMetrics.width >
    width
  ) {
    displayBrand = "1LN";
    badgeTextMetrics = ctx.measureText(displayBrand);
  }

  const badgeWidth = Math.round(badgeTextMetrics.width + badgePadX * 2);
  const badgeX = padX;
  const badgeY = Math.round((height - badgeHeight) / 2);
  const badgeRadius = Math.max(6, Math.round(badgeHeight * 0.28));
  const borderWidth = Math.max(1.5, Math.round(height * 0.04));

  // Yellow-bordered dark pill badge (matches site header logo)
  ctx.fillStyle = "#020617";
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeWidth, badgeHeight, badgeRadius);
  ctx.fill();

  ctx.lineWidth = borderWidth;
  ctx.strokeStyle = "#facc15";
  ctx.stroke();

  // Brand text inside badge
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.fillText(displayBrand, badgeX + badgePadX, centerY + 0.5);

  // Website URL on the right
  ctx.font = `600 ${urlFontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = "#cbd5e1";
  ctx.textAlign = "right";
  ctx.fillText(urlText, width - padX, centerY + 0.5);

  return footerCanvas;
}

/**
 * Records either a GIF (via modern-gif) or Video (via MediaRecorder) from a <canvas>.
 */
export function createCanvasRecorder(canvas, format = "video", options = {}) {
  if (!canvas) {
    throw new Error("Canvas element is required for recording.");
  }

  const baseName = options.fileBaseName || "one-lucky-name";
  const showFooter = options.showFooter !== false;

  if (format === "gif") {
    const fps = options.fps || 20;
    // GIF delays are stored in 10ms centiseconds; 50ms = 5cs = exact 20fps
    const delayMs = Math.max(20, Math.round(100 / fps) * 10);
    const maxFrames = options.maxFrames || 550;
    const maxColors = options.maxColors || 255;
    const maxWidth = options.maxWidth || 720;

    const logicalW = canvas.clientWidth || canvas.width;
    const logicalH = canvas.clientHeight || canvas.height;
    const targetScale =
      options.scale || (logicalW > maxWidth ? maxWidth / logicalW : 1);

    const width = Math.max(1, Math.round(logicalW * targetScale));
    const gameHeight = Math.max(1, Math.round(logicalH * targetScale));
    const footerHeight = showFooter
      ? Math.max(36, Math.min(54, Math.round(width * 0.065)))
      : 0;
    const height = gameHeight + footerHeight;

    const footerCanvas = showFooter
      ? createFooterCanvas(width, footerHeight, options)
      : null;

    const offscreen = document.createElement("canvas");
    offscreen.width = width;
    offscreen.height = height;
    const offCtx = offscreen.getContext("2d", { willReadFrequently: true });
    if (!offCtx) {
      throw new Error("2D canvas context is unavailable for GIF recording.");
    }
    offCtx.imageSmoothingEnabled = true;
    offCtx.imageSmoothingQuality = "high";

    const frames = [];
    let stopped = false;

    const captureFrame = () => {
      if (stopped || frames.length >= maxFrames) return;
      if (typeof document !== "undefined" && document.hidden) return;
      offCtx.clearRect(0, 0, width, height);
      offCtx.drawImage(canvas, 0, 0, width, gameHeight);
      if (footerCanvas) {
        offCtx.drawImage(footerCanvas, 0, gameHeight);
      }
      const imageData = offCtx.getImageData(0, 0, width, height);
      frames.push({
        data: imageData.data,
        delay: delayMs,
      });
    };

    captureFrame();
    const intervalId = setInterval(captureFrame, delayMs);

    return {
      format: "gif",
      cancel: () => {
        stopped = true;
        clearInterval(intervalId);
        frames.length = 0;
      },
      stop: async () => {
        stopped = true;
        clearInterval(intervalId);

        if (frames.length === 0) {
          return null;
        }

        const blob = await encode({
          workerUrl,
          format: "blob",
          width,
          height,
          maxColors,
          ...(options.dither ? { dither: options.dither } : {}),
          frames,
        });

        const filename = `${baseName}.gif`;
        const delivery = await deliverMediaFile(blob, filename, baseName);
        return { ...delivery, size: blob.size };
      },
    };
  }

  // Video export via MediaRecorder
  const fps = options.fps || 30;
  let captureTarget = canvas;
  let rafId = null;

  if (showFooter) {
    const rawW = canvas.width || canvas.clientWidth || 720;
    const rawH = canvas.height || canvas.clientHeight || 480;
    const width = rawW % 2 === 0 ? rawW : rawW + 1;
    let footerHeight = Math.max(36, Math.min(110, Math.round(width * 0.062)));
    const totalHeight = rawH + footerHeight;
    if (totalHeight % 2 !== 0) {
      footerHeight += 1;
    }

    const composite = document.createElement("canvas");
    composite.width = width;
    composite.height = rawH + footerHeight;
    const compCtx = composite.getContext("2d");
    const footerCanvas = createFooterCanvas(width, footerHeight, options);

    if (compCtx && footerCanvas) {
      const drawComposite = () => {
        compCtx.clearRect(0, 0, width, composite.height);
        compCtx.drawImage(canvas, 0, 0, width, rawH);
        compCtx.drawImage(footerCanvas, 0, rawH);
      };
      drawComposite();

      const tick = () => {
        drawComposite();
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      captureTarget = composite;
    }
  }

  const stream = captureTarget.captureStream(fps);
  const mimeType = pickVideoMimeType();

  if (mimeType === null) {
    if (rafId !== null) cancelAnimationFrame(rafId);
    throw new Error("MediaRecorder is not supported in this browser.");
  }

  const recorder = new MediaRecorder(
    stream,
    mimeType ? { mimeType } : undefined
  );
  const chunks = [];
  let cancelled = false;

  recorder.ondataavailable = (event) => {
    if (!cancelled && event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  const stoppedPromise = new Promise((resolve) => {
    recorder.onstop = async () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      stream.getTracks().forEach((track) => track.stop());
      if (cancelled) {
        resolve(null);
        return;
      }
      const resolvedType = recorder.mimeType || mimeType || "video/webm";
      const ext = resolvedType.includes("mp4") ? "mp4" : "webm";
      const blob = new Blob(chunks, { type: resolvedType });
      const filename = `${baseName}.${ext}`;
      const delivery = await deliverMediaFile(blob, filename, baseName);
      resolve({ ...delivery, size: blob.size });
    };
  });

  recorder.start(200);

  return {
    format: "video",
    cancel: () => {
      cancelled = true;
      chunks.length = 0;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (recorder.state !== "inactive") {
        recorder.stop();
      } else {
        stream.getTracks().forEach((track) => track.stop());
      }
    },
    stop: async () => {
      if (recorder.state !== "inactive") {
        recorder.stop();
      }
      return stoppedPromise;
    },
  };
}