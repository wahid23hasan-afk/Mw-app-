/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CropPoint, ScanFilterType } from '../types';

/**
 * Loads an image URL into an HTMLImageElement
 */
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(new Error('Failed to load image for scanning'));
    img.src = url;
  });
}

/**
 * Performs bilinear warping of 4 points to a flat destination rectangle
 */
function warpImage(
  img: HTMLImageElement,
  points: [CropPoint, CropPoint, CropPoint, CropPoint],
  targetWidth = 800,
  targetHeight = 1130 // A4 Aspect Ratio roughly (1 : 1.41)
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Draw original image on a source canvas to read pixels
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = img.naturalWidth;
  srcCanvas.height = img.naturalHeight;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) return canvas;
  srcCtx.drawImage(img, 0, 0);

  const sw = img.naturalWidth;
  const sh = img.naturalHeight;

  const srcData = srcCtx.getImageData(0, 0, sw, sh);
  const dstData = ctx.createImageData(targetWidth, targetHeight);

  // Crop coordinates in absolute pixels
  const p0 = { x: points[0].x * sw, y: points[0].y * sh };
  const p1 = { x: points[1].x * sw, y: points[1].y * sh };
  const p2 = { x: points[2].x * sw, y: points[2].y * sh };
  const p3 = { x: points[3].x * sw, y: points[3].y * sh };

  const srcPixels = srcData.data;
  const dstPixels = dstData.data;

  // Warp loop using bilinear mapping
  for (let y = 0; y < targetHeight; y++) {
    const v = y / (targetHeight - 1);
    for (let x = 0; x < targetWidth; x++) {
      const u = x / (targetWidth - 1);

      const o = (1 - u) * (1 - v);
      const a = u * (1 - v);
      const b = u * v;
      const c = (1 - u) * v;

      // Coordinate in the source image
      const sx = Math.round(o * p0.x + a * p1.x + b * p2.x + c * p3.x);
      const sy = Math.round(o * p0.y + a * p1.y + b * p2.y + c * p3.y);

      if (sx >= 0 && sx < sw && sy >= 0 && sy < sh) {
        const srcIdx = (sy * sw + sx) * 4;
        const dstIdx = (y * targetWidth + x) * 4;

        dstPixels[dstIdx] = srcPixels[srcIdx];
        dstPixels[dstIdx + 1] = srcPixels[srcIdx + 1];
        dstPixels[dstIdx + 2] = srcPixels[srcIdx + 2];
        dstPixels[dstIdx + 3] = srcPixels[srcIdx + 3];
      } else {
        // Fallback to transparent or white if outside
        const dstIdx = (y * targetWidth + x) * 4;
        dstPixels[dstIdx] = 255;
        dstPixels[dstIdx + 1] = 255;
        dstPixels[dstIdx + 2] = 255;
        dstPixels[dstIdx + 3] = 255;
      }
    }
  }

  ctx.putImageData(dstData, 0, 0);
  return canvas;
}

/**
 * Rotates a canvas by specified degrees
 */
function rotateCanvas(srcCanvas: HTMLCanvasElement, degrees: number): HTMLCanvasElement {
  if (degrees === 0) return srcCanvas;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return srcCanvas;

  const angle = (degrees * Math.PI) / 180;
  const is90or270 = degrees % 180 !== 0;

  canvas.width = is90or270 ? srcCanvas.height : srcCanvas.width;
  canvas.height = is90or270 ? srcCanvas.width : srcCanvas.height;

  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(angle);
  ctx.drawImage(srcCanvas, -srcCanvas.width / 2, -srcCanvas.height / 2);

  return canvas;
}

/**
 * Applies sharpening to an image data buffer using a convolution matrix
 */
function applySharpen(data: Uint8ClampedArray, width: number, height: number) {
  const weights = [
    0, -0.5, 0,
    -0.5, 3.0, -0.5,
    0, -0.5, 0
  ];
  const side = Math.round(Math.sqrt(weights.length));
  const halfSide = Math.floor(side / 2);
  const output = new Uint8ClampedArray(data.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dstIdx = (y * width + x) * 4;
      let r = 0, g = 0, b = 0;

      for (let cy = 0; cy < side; cy++) {
        for (let cx = 0; cx < side; cx++) {
          const scy = Math.min(height - 1, Math.max(0, y + cy - halfSide));
          const scx = Math.min(width - 1, Math.max(0, x + cx - halfSide));
          const srcIdx = (scy * width + scx) * 4;
          const wt = weights[cy * side + cx];

          r += data[srcIdx] * wt;
          g += data[srcIdx + 1] * wt;
          b += data[srcIdx + 2] * wt;
        }
      }

      output[dstIdx] = Math.min(255, Math.max(0, r));
      output[dstIdx + 1] = Math.min(255, Math.max(0, g));
      output[dstIdx + 2] = Math.min(255, Math.max(0, b));
      output[dstIdx + 3] = data[dstIdx + 3];
    }
  }

  // Copy sharpened data back
  for (let i = 0; i < data.length; i++) {
    data[i] = output[i];
  }
}

/**
 * Main function to warp, rotate and enhance image with filters
 */
export async function processScanPage(
  originalUrl: string,
  cropPoints: [CropPoint, CropPoint, CropPoint, CropPoint],
  rotation: number,
  filterType: ScanFilterType,
  contrast: number, // range -100 to 100
  brightness: number // range -100 to 100
): Promise<string> {
  const img = await loadImage(originalUrl);

  // 1. Warp image based on quad points
  let canvas = warpImage(img, cropPoints);

  // 2. Rotate canvas if needed
  canvas = rotateCanvas(canvas, rotation);

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas.toDataURL('image/jpeg', 0.95);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  // 3. Apply Filters and Enhancements
  if (filterType === 'grayscale') {
    // Elegant grayscale scanner mode
    for (let i = 0; i < data.length; i += 4) {
      const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      data[i] = g;
      data[i + 1] = g;
      data[i + 2] = g;
    }
  } else if (filterType === 'bw') {
    // High-contrast clean Black & White Document scanner mode
    // Using adaptive or contrast-boosted dynamic local thresholding
    for (let i = 0; i < data.length; i += 4) {
      const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      // Boost white/black pixels with threshold
      const val = g > 125 ? 255 : 0;
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
    }
  } else if (filterType === 'color') {
    // Colorful document enhancer (boost saturation and clear gray noise)
    for (let i = 0; i < data.length; i += 4) {
      // Lighten whites and darken text to amplify document contrast
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];
      
      const v = 0.299 * r + 0.587 * g + 0.114 * b;
      if (v > 190) {
        // Bleach light background pixels to clean white
        data[i] = Math.min(255, r * 1.15);
        data[i + 1] = Math.min(255, g * 1.15);
        data[i + 2] = Math.min(255, b * 1.15);
      } else {
        // Boost color vibrancy
        const avg = (r + g + b) / 3;
        data[i] = Math.min(255, Math.max(0, avg + (r - avg) * 1.3));
        data[i + 1] = Math.min(255, Math.max(0, avg + (g - avg) * 1.3));
        data[i + 2] = Math.min(255, Math.max(0, avg + (b - avg) * 1.3));
      }
    }
  } else if (filterType === 'sharpen') {
    // Apply sharpen convolution filter
    applySharpen(data, canvas.width, canvas.height);
  }

  // 4. Apply manual contrast and brightness
  if (contrast !== 0 || brightness !== 0) {
    const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));
    for (let i = 0; i < data.length; i += 4) {
      data[i] = factor * (data[i] - 128) + 128 + brightness;
      data[i + 1] = factor * (data[i + 1] - 128) + 128 + brightness;
      data[i + 2] = factor * (data[i + 2] - 128) + 128 + brightness;
      
      // Keep colors within boundary
      data[i] = Math.min(255, Math.max(0, data[i]));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1]));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2]));
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.92);
}
