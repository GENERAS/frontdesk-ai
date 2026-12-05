/**
 * Lightweight screen & image JPEG compression utilities.
 * Minimizes mobile data usage (especially in Data-Saver mode) while preserving UI text legibility.
 */

export interface FrameCaptureResult {
  base64: string;
  signature: string;
}

export function captureVideoFrameAsJpeg(
  video: HTMLVideoElement,
  dataSaver: boolean
): FrameCaptureResult | null {
  if (!video.videoWidth || !video.videoHeight) return null;

  const maxWidth = dataSaver ? 640 : 1120;
  const scale = Math.min(1, maxWidth / video.videoWidth);
  const width = Math.max(1, Math.round(video.videoWidth * scale));
  const height = Math.max(1, Math.round(video.videoHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, width, height);

  // Sample a tiny signature to detect whether the screen actually changed
  const sigCanvas = document.createElement("canvas");
  sigCanvas.width = 16;
  sigCanvas.height = 9;
  const sigCtx = sigCanvas.getContext("2d");
  let signature = "";
  if (sigCtx) {
    sigCtx.drawImage(canvas, 0, 0, 16, 9);
    const data = sigCtx.getImageData(0, 0, 16, 9).data;
    const buckets: number[] = [];
    for (let i = 0; i < data.length; i += 16) {
      buckets.push(Math.round((data[i] + data[i + 1] + data[i + 2]) / 48));
    }
    signature = buckets.join(",");
  }

  const quality = dataSaver ? 0.42 : 0.65;
  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  const base64 = dataUrl.split(",")[1] || "";
  return { base64, signature };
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
