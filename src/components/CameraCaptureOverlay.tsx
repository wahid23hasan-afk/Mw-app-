/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect } from 'react';
import { Camera, X, RotateCw, Sparkles, Check, Play } from 'lucide-react';

interface CameraCaptureOverlayProps {
  onCapture: (imageUrl: string) => void;
  onClose: () => void;
}

export default function CameraCaptureOverlay({
  onCapture,
  onClose
}: CameraCaptureOverlayProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [error, setError] = useState<string>('');
  const [isReady, setIsReady] = useState(false);

  // Initialize and list cameras on startup
  useEffect(() => {
    async function initCamera() {
      try {
        // Enforce listing media devices
        let stream: MediaStream;
        try {
          // Attempt backward environment facing camera first
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: facingMode }
          });
        } catch {
          // Fallback to any video device
          stream = await navigator.mediaDevices.getUserMedia({ video: true });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setIsReady(true);

        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter((d) => d.kind === 'videoinput');
        setCameras(videoDevices);
        if (videoDevices.length > 0 && !selectedCameraId) {
          setSelectedCameraId(videoDevices[0].deviceId);
        }
      } catch (err: any) {
        console.error(err);
        setError(
          'Failed to access hardware camera. Please ensure permissions are granted or use file upload!'
        );
      }
    }

    initCamera();

    return () => {
      stopCamera();
    };
  }, [facingMode]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const switchCameraFacing = () => {
    stopCamera();
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const triggerCapture = () => {
    if (!videoRef.current || !isReady) return;

    const canvas = document.createElement('canvas');
    const video = videoRef.current;
    
    // Set canvas dimensions to match video content layout
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw video frame on canvas
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Convert canvas content to data url
    const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
    onCapture(dataUrl);
    stopCamera();
  };

  return (
    <div id="camera-overlay-root" className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      {/* Top action header bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#0a0a0f] border-b border-gray-800 z-10">
        <div className="flex items-center gap-2">
          <Camera className="w-5 h-5 text-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-300 font-sans">
            AI Smart Doc Cam Scanner ({facingMode === 'environment' ? 'Rear Cam' : 'Selfie Cam'})
          </span>
        </div>
        <button
          onClick={() => {
            stopCamera();
            onClose();
          }}
          id="camera-close-btn"
          className="p-1.5 hover:bg-gray-800 rounded-full transition-colors text-gray-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main viewport overlay viewport containing guide outline */}
      <div className="relative flex-1 flex items-center justify-center bg-black overflow-hidden">
        {error ? (
          <div className="max-w-md p-6 text-center">
            <p className="text-red-400 font-semibold mb-3">⚠️ Camera Access Error</p>
            <p className="text-sm text-gray-400 leading-relaxed mb-4">{error}</p>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-800 border border-gray-700 hover:bg-gray-700 rounded-lg text-xs"
            >
              Back to Gallery
            </button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover max-h-[80vh]"
            />

            {/* Simulated smart page edge outline */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-8">
              <div className="w-full max-w-sm aspect-[1/1.41] border-[3px] border-dashed border-emerald-400/60 rounded-xl relative flex flex-col justify-between p-4 shadow-[0_0_0_1000px_rgba(0,0,0,0.5)]">
                <div className="absolute top-2 left-2 w-6 h-6 border-t-[3px] border-l-[3px] border-emerald-400" />
                <div className="absolute top-2 right-2 w-6 h-6 border-t-[3px] border-r-[3px] border-emerald-400" />
                <div className="absolute bottom-2 left-2 w-6 h-6 border-b-[3px] border-l-[3px] border-emerald-400" />
                <div className="absolute bottom-2 right-2 w-6 h-6 border-b-[3px] border-r-[3px] border-emerald-400" />

                {/* Live horizontal alignment scan line animation */}
                <div className="w-full h-[2px] bg-emerald-400 animate-bounce shadow-[0_0_8px_#34d399]" />

                <div className="text-center bg-black/75 py-1 px-3 border border-emerald-500/20 rounded-md max-w-xs mx-auto self-center select-none backdrop-blur-md">
                  <p className="text-[11px] font-sans text-emerald-300 font-medium tracking-wide">
                    Align your document page inside this box
                  </p>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Bottom control trigger bar */}
      <div className="px-6 py-6 pb-8 bg-[#0a0a0f] flex items-center justify-around z-10 border-t border-gray-900">
        <button
          onClick={switchCameraFacing}
          disabled={!!error}
          id="camera-flip-btn"
          className="flex flex-col items-center gap-1.5 p-3 text-gray-400 hover:text-white hover:bg-white/5 rounded-xl transition-all disabled:opacity-30"
          title="Flip Facing Mode Camera"
        >
          <RotateCw className="w-5 h-5 text-gray-300" />
          <span className="text-[10px] font-semibold uppercase tracking-wider font-sans">
            Flip Cam
          </span>
        </button>

        <button
          onClick={triggerCapture}
          disabled={!isReady || !!error}
          id="camera-snapshot-btn"
          className="w-18 h-18 rounded-full border-4 border-white flex items-center justify-center bg-emerald-500 hover:bg-emerald-400 active:scale-95 transition-all shadow-[0_0_15px_rgba(16,185,129,0.4)] disabled:opacity-45"
          title="Snap document picture Page"
        >
          <div className="w-14 h-14 rounded-full bg-white flex items-center justify-center">
            <Camera className="w-6 h-6 text-emerald-600" />
          </div>
        </button>

        <div className="flex flex-col items-center gap-1.5 opacity-0 pointer-events-none">
          <div className="w-5 h-5" />
          <span className="text-[10px]">Placeholder</span>
        </div>
      </div>
    </div>
  );
}
