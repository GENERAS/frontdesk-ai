/**
 * Lightweight screen & image JPEG compression utilities.
 * Minimizes mobile data usage (especially in Data-Saver mode) while preserving UI text legibility.
 */

export interface FrameCaptureResult {
  base64: string;
  signature: string;
  avgLuma: number;
  isLowLight: boolean;
}

let cachedFrameCanvas: HTMLCanvasElement | null = null;
let cachedSigCanvas: HTMLCanvasElement | null = null;

export function captureVideoFrameAsJpeg(
  video: HTMLVideoElement,
  dataSaver: boolean,
  sourceKind: "webcam" | "screen" = "screen"
): FrameCaptureResult | null {
  if (!video.videoWidth || !video.videoHeight) return null;

  const maxWidth =
    sourceKind === "webcam"
      ? dataSaver
        ? 360
        : 512
      : dataSaver
        ? 640
        : 960;
  const scale = Math.min(1, maxWidth / video.videoWidth);
  const width = Math.max(1, Math.round(video.videoWidth * scale));
  const height = Math.max(1, Math.round(video.videoHeight * scale));

  if (!cachedFrameCanvas) cachedFrameCanvas = document.createElement("canvas");
  if (cachedFrameCanvas.width !== width) cachedFrameCanvas.width = width;
  if (cachedFrameCanvas.height !== height) cachedFrameCanvas.height = height;
  const ctx = cachedFrameCanvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, width, height);

  // Sample a tiny signature & average brightness on the 16x9 thumbnail
  if (!cachedSigCanvas) {
    cachedSigCanvas = document.createElement("canvas");
    cachedSigCanvas.width = 16;
    cachedSigCanvas.height = 9;
  }
  const sigCtx = cachedSigCanvas.getContext("2d", { willReadFrequently: true });
  let signature = "";
  let avgLuma = 128;
  if (sigCtx) {
    sigCtx.drawImage(cachedFrameCanvas, 0, 0, 16, 9);
    const data = sigCtx.getImageData(0, 0, 16, 9).data;
    const buckets: number[] = [];
    let lumaSum = 0;
    let lumaCount = 0;
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      lumaSum += 0.299 * r + 0.587 * g + 0.114 * b;
      lumaCount += 1;
      buckets.push(Math.round((r + g + b) / 48));
    }
    signature = buckets.join(",");
    if (lumaCount > 0) {
      avgLuma = Math.round(lumaSum / lumaCount);
    }
  }

  const quality =
    sourceKind === "webcam"
      ? dataSaver
        ? 0.4
        : 0.54
      : dataSaver
        ? 0.45
        : 0.64;
  const dataUrl = cachedFrameCanvas.toDataURL("image/jpeg", quality);
  const base64 = dataUrl.split(",")[1] || "";
  return {
    base64,
    signature,
    avgLuma,
    isLowLight: sourceKind === "webcam" && avgLuma < 45,
  };
}

export async function compressImageFileToJpeg(
  file: File,
  dataSaver: boolean
): Promise<{ base64: string; previewUrl: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Could not read image file."));
      image.src = objectUrl;
    });

    const maxWidth = dataSaver ? 800 : 1200;
    const scale = Math.min(1, maxWidth / img.naturalWidth);
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas context unavailable.");
    }
    ctx.drawImage(img, 0, 0, width, height);
    const quality = dataSaver ? 0.5 : 0.72;
    const previewUrl = canvas.toDataURL("image/jpeg", quality);
    const base64 = previewUrl.split(",")[1] || "";
    return { base64, previewUrl };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
