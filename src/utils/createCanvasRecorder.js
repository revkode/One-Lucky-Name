import { encode } from "modern-gif";
import workerUrl from "modern-gif/worker?url";

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
    const fps = options.fps || 12;
    const delayMs = Math.round(1000 / fps);
    const maxFrames = options.maxFrames || 300;
    const maxColors = options.maxColors || 256;
    const scale = options.scale || 0.7;

    const width = Math.max(1, Math.round(canvas.width * scale));
    const height = Math.max(1, Math.round(canvas.height * scale));

    const offscreen = document.createElement("canvas");
    offscreen.width = width;
    offscreen.height = height;
    const offCtx = offscreen.getContext("2d", { willReadFrequently: true });

    const frames = [];
    let stopped = false;

    const captureFrame = () => {
      if (stopped || frames.length >= maxFrames) return;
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
      stop: async () => {
        stopped = true;
        clearInterval(intervalId);

        if (frames.length === 0) {
          return null;
        }

        const output = await encode({
          workerUrl,
          width,
          height,
          maxColors,
          frames,
        });

        const blob = new Blob([output], { type: "image/gif" });
        const filename = `${baseName}.gif`;
        triggerDownload(blob, filename);
        return { filename, size: blob.size };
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

  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  const stoppedPromise = new Promise((resolve) => {
    recorder.onstop = () => {
      const resolvedType = recorder.mimeType || mimeType || "video/webm";
      const ext = resolvedType.includes("mp4") ? "mp4" : "webm";
      const blob = new Blob(chunks, { type: resolvedType });
      const filename = `${baseName}.${ext}`;
      triggerDownload(blob, filename);
      stream.getTracks().forEach((track) => track.stop());
      resolve({ filename, size: blob.size });
    };
  });

  recorder.start(200);

  return {
    format: "video",
    stop: async () => {
      if (recorder.state !== "inactive") {
        recorder.stop();
      }
      return stoppedPromise;
    },
  };
}
