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

/**
 * Records either a GIF (via modern-gif) or Video (via MediaRecorder) from a <canvas>.
 */
export function createCanvasRecorder(canvas, format = "video", options = {}) {
  if (!canvas) {
    throw new Error("Canvas element is required for recording.");
  }

  const baseName = options.fileBaseName || "one-lucky-name";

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
    const height = Math.max(1, Math.round(logicalH * targetScale));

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
      offCtx.drawImage(canvas, 0, 0, width, height);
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
  const stream = canvas.captureStream(fps);
  const mimeType = pickVideoMimeType();

  if (mimeType === null) {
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