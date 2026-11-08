import { appConfig } from '../config/appConfig';
import type { Bounds, Viewport } from '../types/extension';

/** Image helpers that only use worker-safe APIs (no `Image`, `document` or `FileReader`), so they run inside an MV3 service worker. */

export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  return `data:${blob.type};base64,${btoa(binary)}`;
}

export async function dataUrlToBitmap(dataUrl: string): Promise<ImageBitmap> {
  return createImageBitmap(await (await fetch(dataUrl)).blob());
}

/**
 * Converts CSS-pixel bounds into bitmap pixels. `captureVisibleTab` returns device pixels, so on a
 * 150% display (or a zoomed page) the screenshot is wider than `innerWidth`. The ratio is measured from
 * the actual bitmap rather than `devicePixelRatio` so browser zoom is handled too.
 */
export function scaleBounds(bounds: Bounds, viewport: Viewport | undefined, bitmap: { width: number; height: number }): Bounds {
  const scaleX = viewport?.width ? bitmap.width / viewport.width : 1;
  const scaleY = viewport?.height ? bitmap.height / viewport.height : scaleX;
  const x = Math.max(0, Math.round(bounds.x * scaleX));
  const y = Math.max(0, Math.round(bounds.y * scaleY));
  return {
    x, y,
    width: Math.max(1, Math.min(bitmap.width - x, Math.round(bounds.width * scaleX))),
    height: Math.max(1, Math.min(bitmap.height - y, Math.round(bounds.height * scaleY))),
  };
}

async function encode(source: ImageBitmap, crop: Bounds, maxEdge: number, type: string, quality?: number): Promise<string> {
  const scale = Math.min(1, maxEdge / Math.max(crop.width, crop.height));
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(crop.width * scale)), Math.max(1, Math.round(crop.height * scale)));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image processing is not available in this browser.');
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
  return blobToDataUrl(await canvas.convertToBlob({ type, quality }));
}

/** Crops a screenshot and returns a full-size image (PNG, falling back to WebP if too large) plus a small WebP thumbnail. */
export async function processCapture(screenshot: string, bounds?: Bounds, viewport?: Viewport): Promise<{ imageData: string; thumbnailData: string }> {
  const bitmap = await dataUrlToBitmap(screenshot);
  try {
    const crop = bounds ? scaleBounds(bounds, viewport, bitmap) : { x: 0, y: 0, width: bitmap.width, height: bitmap.height };
    const limit = appConfig.storage.maxAttachmentBytes;
    let imageData = await encode(bitmap, crop, Number.POSITIVE_INFINITY, 'image/png');
    if (imageData.length > limit) imageData = await encode(bitmap, crop, Number.POSITIVE_INFINITY, 'image/webp', 0.92);
    if (imageData.length > limit) imageData = await encode(bitmap, crop, 2400, 'image/webp', 0.85);
    const thumbnailData = await encode(bitmap, crop, appConfig.performance.thumbnailMaxEdge, 'image/webp', 0.82);
    return { imageData, thumbnailData };
  } finally {
    bitmap.close();
  }
}
