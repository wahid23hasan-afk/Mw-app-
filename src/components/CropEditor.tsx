/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { CropPoint } from '../types';
import { Maximize, RefreshCcw, Crop, Sparkles, Check, CheckCircle } from 'lucide-react';

interface CropEditorProps {
  imageUrl: string;
  points: [CropPoint, CropPoint, CropPoint, CropPoint];
  onChange: (points: [CropPoint, CropPoint, CropPoint, CropPoint]) => void;
  onSave: () => void;
  onCancel: () => void;
}

export default function CropEditor({
  imageUrl,
  points,
  onChange,
  onSave,
  onCancel
}: CropEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [activeHandle, setActiveHandle] = useState<number | null>(null);
  const [dims, setDims] = useState({ width: 0, height: 0, left: 0, top: 0 });

  // Update image layout dimensions on mount or resize to place handles perfectly
  const updateDims = () => {
    if (imageRef.current) {
      setDims({
        width: imageRef.current.clientWidth,
        height: imageRef.current.clientHeight,
        left: imageRef.current.offsetLeft,
        top: imageRef.current.offsetTop
      });
    }
  };

  useEffect(() => {
    window.addEventListener('resize', updateDims);
    // Poll a few times as image loads
    const timer = setInterval(updateDims, 300);
    return () => {
      window.removeEventListener('resize', updateDims);
      clearInterval(timer);
    };
  }, []);

  const handleStart = (index: number) => (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    setActiveHandle(index);
  };

  const handleMove = (e: MouseEvent | TouchEvent) => {
    if (activeHandle === null || !imageRef.current) return;

    let clientX = 0;
    let clientY = 0;

    if ('touches' in e) {
      if (e.touches.length === 0) return;
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const rect = imageRef.current.getBoundingClientRect();
    let x = (clientX - rect.left) / rect.width;
    let y = (clientY - rect.top) / rect.height;

    // Clamp values coordinates between [0, 1]
    x = Math.max(0, Math.min(1, x));
    y = Math.max(0, Math.min(1, y));

    const newPoints = [...points] as [CropPoint, CropPoint, CropPoint, CropPoint];
    newPoints[activeHandle] = { x, y };
    onChange(newPoints);
  };

  const handleEnd = () => {
    setActiveHandle(null);
  };

  useEffect(() => {
    if (activeHandle !== null) {
      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleEnd);
      window.addEventListener('touchmove', handleMove);
      window.addEventListener('touchend', handleEnd);
    }
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [activeHandle, points]);

  // Handle auto-detect document bounds roughly
  const resetToFullBounds = () => {
    onChange([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 }
    ]);
  };

  const suggestCropBounds = () => {
    // Elegant, stylized document scanner inset (simulates AI edge detection)
    onChange([
      { x: 0.05, y: 0.08 },
      { x: 0.95, y: 0.08 },
      { x: 0.93, y: 0.92 },
      { x: 0.07, y: 0.92 }
    ]);
  };

  // Convert normalized crops coordinates to pixel placements
  const getPixelCoord = (pt: CropPoint) => {
    return {
      x: dims.left + pt.x * dims.width,
      y: dims.top + pt.y * dims.height
    };
  };

  const p0_px = getPixelCoord(points[0]);
  const p1_px = getPixelCoord(points[1]);
  const p2_px = getPixelCoord(points[2]);
  const p3_px = getPixelCoord(points[3]);

  return (
    <div id="crop-editor-root" className="flex flex-col h-full bg-slate-950 text-white overflow-hidden animate-fade">
      {/* Header bar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-900 bg-slate-900/90 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-pulse" />
          <h3 className="text-sm font-semibold tracking-wide uppercase text-slate-300 font-sans">
            Smart Crop & Perspective Adjustment
          </h3>
        </div>
        <div className="flex gap-2">
          <button
            onClick={suggestCropBounds}
            title="Auto Detect Document Corners"
            id="btn-auto-crop"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-blue-500/30 rounded-lg text-blue-400 hover:bg-blue-500/10 transition-all font-sans"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Auto-Detect
          </button>
          <button
            onClick={resetToFullBounds}
            title="Full Image Frame"
            id="btn-reset-crop"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-slate-800 border border-slate-700 hover:bg-slate-700 text-gray-300 rounded-lg transition-all font-sans"
          >
            <Maximize className="w-3.5 h-3.5" />
            Full Screen
          </button>
        </div>
      </div>

      {/* Editor region containing interactive SVG overlay overlay */}
      <div
        ref={containerRef}
        className="relative flex-1 flex items-center justify-center p-4 bg-slate-950 overflow-hidden select-none"
      >
        <div className="relative inline-block max-w-full max-h-[70vh]">
          <img
            ref={imageRef}
            src={imageUrl}
            onLoad={updateDims}
            alt="Original Document Source"
            className="max-w-full max-h-[65vh] object-contain select-none rounded shadow-2xl pointer-events-none opacity-85 border border-slate-800"
          />

          {/* Glowing document grid lines */}
          <svg
            className="absolute top-0 left-0 w-full h-full pointer-events-none"
            style={{
              width: dims.width,
              height: dims.height,
              left: dims.left,
              top: dims.top
            }}
          >
            <polygon
              points={`${p0_px.x - dims.left},${p0_px.y - dims.top} ${p1_px.x - dims.left},${p1_px.y - dims.top} ${p2_px.x - dims.left},${p2_px.y - dims.top} ${p3_px.x - dims.left},${p3_px.y - dims.top}`}
              className="fill-blue-500/15 stroke-blue-400 stroke-[3] stroke-linejoin-round"
              style={{ filter: 'drop-shadow(0px 0px 4px rgba(59, 130, 246, 0.5))' }}
            />
            {/* Corner connection crosshairs */}
            <line x1={p0_px.x - dims.left} y1={p0_px.y - dims.top} x2={p2_px.x - dims.left} y2={p2_px.y - dims.top} className="stroke-blue-400/15 stroke-[1] stroke-dasharray-[4,4]" />
            <line x1={p1_px.x - dims.left} y1={p1_px.y - dims.top} x2={p3_px.x - dims.left} y2={p3_px.y - dims.top} className="stroke-blue-400/15 stroke-[1] stroke-dasharray-[4,4]" />
          </svg>

          {/* Draggable handle overlays */}
          {dims.width > 0 && [points[0], points[1], points[2], points[3]].map((pt, i) => {
            const coord = getPixelCoord(pt);
            const label = ['TL', 'TR', 'BR', 'BL'][i];
            return (
              <div
                key={i}
                onMouseDown={handleStart(i)}
                onTouchStart={handleStart(i)}
                style={{
                  left: coord.x,
                  top: coord.y,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute w-7 h-7 flex items-center justify-center rounded-full border-[3px] bg-white cursor-pointer select-none z-35 shadow-xl transition-all ${
                  activeHandle === i
                    ? 'border-blue-450 scale-125 bg-blue-50 ring-4 ring-blue-500/30'
                    : 'border-blue-555 bg-blue-905 text-white hover:scale-115'
                }`}
                title={`Adjust Corner ${label}`}
              >
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                <span className="absolute bottom-6 text-[10px] font-bold py-0.5 px-1 bg-black/75 rounded text-blue-300 font-mono tracking-tight pointer-events-none border border-blue-500/20 shadow">
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Manual Helper Info & Action footer buttons */}
      <div className="px-5 py-4 border-t border-slate-900 bg-slate-900/60 backdrop-blur-md">
        <div className="text-center mb-4">
          <p className="text-xs text-slate-450 max-w-lg mx-auto font-sans leading-relaxed">
            💡 <strong className="text-blue-400">Pro tip:</strong> Drag the four corners of the glowing green grid to align precisely with the paper/book document edges. Our automatic algorithm will warp and correct the document perspective instantly on save.
          </p>
        </div>

        <div className="flex items-center gap-3 justify-end max-w-md mx-auto font-sans">
          <button
            onClick={onCancel}
            id="crop-btn-cancel"
            className="flex-1 py-1.5 px-4 text-xs font-semibold border border-slate-800 bg-slate-900 hover:bg-slate-800 text-gray-300 rounded-xl transition-all"
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            id="crop-btn-apply"
            className="flex-1 py-1.5 px-4 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-xl shadow-lg shadow-blue-600/15 border border-blue-500 hover:shadow-blue-500/35 transition-all flex items-center justify-center gap-1.5"
          >
            <CheckCircle className="w-4 h-4" />
            Apply Warp Scan
          </button>
        </div>
      </div>
    </div>
  );
}
