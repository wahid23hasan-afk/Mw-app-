/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface CropPoint {
  x: number; // 0 to 1 relative to width
  y: number; // 0 to 1 relative to height
}

export type ScanFilterType = 'original' | 'sharpen' | 'bw' | 'color' | 'grayscale';

export interface ScanPage {
  id: string;
  originalImageUrl: string;
  enhancedImageUrl: string;
  cropPoints: [CropPoint, CropPoint, CropPoint, CropPoint]; // TopLeft, TopRight, BottomRight, BottomLeft
  rotation: number; // 0, 90, 180, 270
  filterType: ScanFilterType;
  contrast: number; // -100 to 100
  brightness: number; // -100 to 100
  ocrText: string;
  ocrConfidence: number; // 0 to 100
  language: 'eng' | 'ben' | 'eng+ben';
}

export interface SavedDocument {
  id: string;
  title: string;
  createdAt: string;
  pages: ScanPage[];
  isFavorite?: boolean;
}

export interface QRScannerResult {
  text: string;
  type: 'qr' | 'barcode' | 'other';
  timestamp: string;
}
