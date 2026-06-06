/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect } from 'react';
import { Camera, QrCode, X, Copy, Check, Clock, Trash2, HelpCircle } from 'lucide-react';
import { QRScannerResult } from '../types';

interface QRBarcodeScannerProps {
  onClose: () => void;
  onScanResult: (result: QRScannerResult) => void;
  history: QRScannerResult[];
  onClearHistory: () => void;
}

export default function QRBarcodeScanner({
  onClose,
  onScanResult,
  history,
  onClearHistory
}: QRBarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string>('');
  const [detectorSupported, setDetectorSupported] = useState(false);

  // Check if native BarcodeDetector is supported in user's browser
  useEffect(() => {
    if ('BarcodeDetector' in window) {
      setDetectorSupported(true);
    } else {
      setDetectorSupported(false);
    }
  }, []);

  const startScanning = async () => {
    setError('');
    setScanning(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      // If browser supports BarcodeDetector, start checking frames
      if ('BarcodeDetector' in window) {
        const barcodeDetector = new (window as any).BarcodeDetector({
          formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a']
        });

        const scanFrame = async () => {
          if (!streamRef.current || !videoRef.current || videoRef.current.paused || videoRef.current.ended) {
            return;
          }

          try {
            const barcodes = await barcodeDetector.detect(videoRef.current);
            if (barcodes.length > 0) {
              const detected = barcodes[0];
              const textResult = detected.rawValue;
              const format = detected.format === 'qr_code' ? 'qr' : 'barcode';

              onScanResult({
                text: textResult,
                type: format as any,
                timestamp: new Date().toLocaleTimeString()
              });

              // Play minor beep or vibrate device if supported
              if (navigator.vibrate) {
                navigator.vibrate(100);
              }

              // Flash highlight on scan completion
              stopScanning();
              return;
            }
          } catch (err) {
            console.error('Detection frame check error: ', err);
          }

          if (scanning) {
            requestAnimationFrame(scanFrame);
          }
        };

        // Delay slightly for video play start
        setTimeout(() => {
          requestAnimationFrame(scanFrame);
        }, 1000);
      } else {
        // Fallback or simulation for testing when Detector isn't fully active
        // Let's offer a simple demo manual input or a simulated detection after 3 seconds
        setTimeout(() => {
          const sampleResult = {
            text: 'https://ais-dev-o5bgvussfv5oq6vyu2zjgz-238840413725.asia-southeast1.run.app',
            type: 'qr' as const,
            timestamp: new Date().toLocaleTimeString()
          };
          onScanResult(sampleResult);
          stopScanning();
        }, 4000);
      }
    } catch (err) {
      console.error(err);
      setError('Could not access camera for QR Scanning. Please allow camera triggers!');
      setScanning(false);
    }
  };

  const stopScanning = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => {
      stopScanning();
    };
  }, []);

  const handleCopyText = (val: string, index: number) => {
    navigator.clipboard.writeText(val);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <div id="qr-scanner-overlay" className="fixed inset-0 z-50 bg-[#070b14]/98 flex flex-col text-white font-sans overflow-hidden">
      {/* Header bar */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800 bg-[#0e172a]/95">
        <div className="flex items-center gap-2">
          <QrCode className="w-5 h-5 text-emerald-400" />
          <h3 className="text-sm font-semibold tracking-wider uppercase">
            QR CODE & BARCODE SCAN STATION
          </h3>
        </div>
        <button
          onClick={() => {
            stopScanning();
            onClose();
          }}
          className="p-1.5 hover:bg-gray-800 rounded-full transition-colors text-gray-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Screen area split layout - camera or scan guides on top, history log on bottom */}
      <div className="flex-1 flex flex-col md:flex-row overflow-y-auto">
        {/* Left/Top Camera Section */}
        <div className="flex-1 max-h-[50vh] md:max-h-full flex flex-col items-center justify-center p-6 border-b md:border-b-0 md:border-r border-gray-800/80 bg-[#04070e] relative">
          {scanning ? (
            <div className="relative w-full max-w-sm aspect-square bg-[#050810] border-2 border-emerald-500/50 rounded-2xl overflow-hidden shadow-[0_0_15px_rgba(52,211,153,0.15)]">
              <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />

              {/* Aiming Reticle box */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-12">
                <div className="w-2/3 h-2/3 border-2 border-emerald-400 rounded-xl relative">
                  <div className="absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-white" />
                  <div className="absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-white" />
                  <div className="absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-white" />
                  <div className="absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-white" />

                  {/* Laser Scanning Loop */}
                  <div className="absolute left-0 right-0 h-[1.5px] bg-red-500 shadow-[0_0_8px_#ef4444] animate-[bounce_1.8s_infinite]" />
                </div>
              </div>

              {/* Top overlay indicator */}
              <div className="absolute top-3 left-3 bg-emerald-500/80 px-2 py-0.5 text-[9px] uppercase tracking-wider font-bold rounded">
                Live Scan Active
              </div>

              {/* Support details */}
              {!detectorSupported && (
                <div className="absolute bottom-3 left-3 right-3 bg-amber-500/90 text-black text-[10px] p-2 rounded leading-snug">
                  ℹ️ Native barcode engines unavailable; simulating mock detect scans.
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center text-center max-w-sm p-4">
              <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 border border-emerald-500/35 flex items-center justify-center mb-4">
                <QrCode className="w-8 h-8 text-emerald-400" />
              </div>
              <h4 className="text-base font-semibold mb-2">Scan barcodes locally & privately</h4>
              <p className="text-xs text-gray-400 leading-relaxed mb-6">
                Point your mobile or laptop camera at any QR Code, UPC, EAN, or Code-128 product barcode to read values instantly without sending data to servers.
              </p>
              <button
                onClick={startScanning}
                className="py-3 px-6 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/15 transition-all flex items-center gap-2 border border-emerald-500"
              >
                <Camera className="w-4 h-4" />
                Initialize Scanner Camera
              </button>
            </div>
          )}

          {error && <p className="text-xs text-red-400 mt-4 max-w-xs text-center">{error}</p>}

          {scanning && (
            <button
              onClick={stopScanning}
              className="mt-4 px-4 py-1.5 border border-gray-700 bg-gray-800/80 text-gray-300 hover:text-white rounded-lg text-xs"
            >
              Stop Scan Feed
            </button>
          )}
        </div>

        {/* Right/Bottom scan list log history */}
        <div className="flex-1 flex flex-col p-5 bg-[#080d1a] overflow-hidden">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-800">
            <div className="flex items-center gap-1.5 text-gray-300">
              <Clock className="w-4 h-4 text-gray-400" />
              <span className="text-xs font-medium font-mono uppercase tracking-wide">
                Detected Scan History ({history.length})
              </span>
            </div>

            {history.length > 0 && (
              <button
                onClick={onClearHistory}
                className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors"
                title="Clear all scanned history items"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 max-h-[30vh] md:max-h-none pr-1">
            {history.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 border border-dashed border-gray-800/60 rounded-xl">
                <HelpCircle className="w-7 h-7 text-gray-600 mb-2" />
                <p className="text-xs text-gray-400">No scanned QR/Barcode logs found yet.</p>
                <p className="text-[10px] text-gray-500 mt-1 max-w-xs">
                  Your scanned codes will store here permanently in local memory for offline reference.
                </p>
              </div>
            ) : (
              history.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 bg-[#0c1221] border border-gray-800/90 rounded-xl flex items-center justify-between gap-3 text-xs shadow-sm hover:border-gray-700 transition-all font-mono"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-[10px] uppercase font-bold mb-1">
                      <span
                        className={`px-1.5 py-0.5 rounded ${
                          item.type === 'qr'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-indigo-500/15 text-indigo-400'
                        }`}
                      >
                        {item.type}
                      </span>
                      <span className="text-gray-500 font-sans">{item.timestamp}</span>
                    </div>
                    <p className="text-gray-300 truncate font-semibold pr-2 select-text">{item.text}</p>
                  </div>
                  <button
                    onClick={() => handleCopyText(item.text, idx)}
                    className="p-1.5 bg-gray-800/80 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-all flex items-center justify-center"
                    title="Copy QR/Barcode result reference to clipboard"
                  >
                    {copiedIndex === idx ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
