/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Scan,
  Sparkles,
  FileText,
  Camera,
  QrCode,
  FileDown,
  Trash2,
  Trash,
  ArrowUp,
  ArrowDown,
  RotateCw,
  Sun,
  Moon,
  Maximize,
  HelpCircle,
  Clock,
  History,
  FileUp,
  Sliders,
  Settings,
  Crop,
  Layers,
  Heart,
  Star,
  Download,
  Share2,
  Lock,
  Maximize2,
  Info
} from 'lucide-react';
import Tesseract from 'tesseract.js';
import { jsPDF } from 'jspdf';

// Custom sub-components
import CropEditor from './components/CropEditor';
import CameraCaptureOverlay from './components/CameraCaptureOverlay';
import RichTextWorkspace from './components/RichTextWorkspace';
import DocumentList from './components/DocumentList';
import QRBarcodeScanner from './components/QRBarcodeScanner';

// Utility scanner filter
import { processScanPage } from './utils/imageProcessor';
import { ScanPage, SavedDocument, QRScannerResult, CropPoint, ScanFilterType } from './types';

export default function App() {
  // Theme state
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');

  // Multi-page document state
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [selectedPageIndex, setSelectedPageIndex] = useState<number | null>(null);
  const [docTitle, setDocTitle] = useState<string>('My Scanned Document');
  const [compiledText, setCompiledText] = useState<string>('');

  // OCR Processing and Workers State
  const [ocrLanguage, setOcrLanguage] = useState<'eng' | 'ben' | 'eng+ben'>('eng');
  const [isProcessingOcr, setIsProcessingOcr] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatusText, setOcrStatusText] = useState('');
  const [confidenceScore, setConfidenceScore] = useState<number>(0);

  // Saved Document log & favorite state
  const [savedDocs, setSavedDocs] = useState<SavedDocument[]>([]);
  const [starredLogs, setStarredLogs] = useState<string[]>([]);

  // Modals / Overlays triggers
  const [isCropping, setIsCropping] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isQrScannerActive, setIsQrScannerActive] = useState(false);
  const [qrScanHistory, setQrScanHistory] = useState<QRScannerResult[]>([]);

  // PDF Export Properties
  const [pdfPageSize, setPdfPageSize] = useState<'a4' | 'letter'>('a4');
  const [pdfMargins, setPdfMargins] = useState<'none' | 'thin' | 'thick'>('thin');
  const [pdfStyle, setPdfStyle] = useState<'images' | 'text' | 'hybrid'>('hybrid');

  // Drag and drop state
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize and restore state from LocalStorage
  useEffect(() => {
    // Theme restore
    const savedTheme = localStorage.getItem('ocr-theme');
    if (savedTheme) {
      setTheme(savedTheme as any);
    } else {
      const matchDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      setTheme(matchDark ? 'dark' : 'light');
    }

    // Document History restore
    const cachedDocs = localStorage.getItem('ocr-saved-docs');
    if (cachedDocs) {
      try {
        setSavedDocs(JSON.parse(cachedDocs));
      } catch (err) {
        console.error('Error recovering document history archive:', err);
      }
    }

    // QR scan log restore
    const cachedQr = localStorage.getItem('ocr-barcode-history');
    if (cachedQr) {
      try {
        setQrScanHistory(JSON.parse(cachedQr));
      } catch (err) {
        console.error('Error rebuilding barcode archive:', err);
      }
    }

    // Restore active workspace draft if exists
    const draftTitle = localStorage.getItem('ocr-draft-title');
    const draftText = localStorage.getItem('ocr-draft-text');
    const draftPages = localStorage.getItem('ocr-draft-pages');
    if (draftTitle) setDocTitle(draftTitle);
    if (draftText) setCompiledText(draftText);
    if (draftPages) {
      try {
        const decodedPages = JSON.parse(draftPages);
        setPages(decodedPages);
        if (decodedPages.length > 0) {
          setSelectedPageIndex(0);
        }
      } catch (err) {
        console.log('No drafts to restore');
      }
    }
  }, []);

  // Sync state changes with dark/light HTML body classes
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('ocr-theme', theme);
  }, [theme]);

  // Draft auto-save persistence
  useEffect(() => {
    localStorage.setItem('ocr-draft-title', docTitle);
    localStorage.setItem('ocr-draft-text', compiledText);
    localStorage.setItem('ocr-draft-pages', JSON.stringify(pages));
  }, [docTitle, compiledText, pages]);

  // Document history persistence
  const saveDocHistoryState = (updatedDocs: SavedDocument[]) => {
    setSavedDocs(updatedDocs);
    localStorage.setItem('ocr-saved-docs', JSON.stringify(updatedDocs));
  };

  // Drag and Drop triggers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      importFiles(e.dataTransfer.files);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      importFiles(e.target.files);
    }
  };

  // Core File Import Handler compiles uploaded files into active pages
  const importFiles = (fileList: FileList) => {
    const newPagesPromises = Array.from(fileList).map((file) => {
      return new Promise<ScanPage>((resolve) => {
        const reader = new FileReader();
        reader.onload = (event) => {
          const imgUrl = event.target?.result as string;
          // Setup default properties
          resolve({
            id: 'page_' + Math.random().toString(36).substr(2, 9),
            originalImageUrl: imgUrl,
            enhancedImageUrl: imgUrl,
            cropPoints: [
              { x: 0.04, y: 0.04 }, // TL
              { x: 0.96, y: 0.04 }, // TR
              { x: 0.96, y: 0.96 }, // BR
              { x: 0.04, y: 0.96 }  // BL
            ],
            rotation: 0,
            filterType: 'original',
            contrast: 0,
            brightness: 0,
            ocrText: '',
            ocrConfidence: 0,
            language: ocrLanguage
          });
        };
        reader.readAsDataURL(file);
      });
    });

    Promise.all(newPagesPromises).then((newPages) => {
      const updated = [...pages, ...newPages];
      setPages(updated);
      if (selectedPageIndex === null && updated.length > 0) {
        setSelectedPageIndex(0);
      }
    });
  };

  // Manual Page Operations
  const deletePage = (index: number) => {
    const updated = pages.filter((_, i) => i !== index);
    setPages(updated);
    if (updated.length === 0) {
      setSelectedPageIndex(null);
    } else {
      setSelectedPageIndex((prev) => {
        if (prev === null) return null;
        if (prev >= updated.length) return updated.length - 1;
        return prev;
      });
    }
  };

  const movePage = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === pages.length - 1) return;

    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    const updated = [...pages];
    const temp = updated[index];
    updated[index] = updated[targetIdx];
    updated[targetIdx] = temp;

    setPages(updated);
    setSelectedPageIndex(targetIdx);
  };

  // Enhanced parameters modification and live canvas render trigger
  const updateActivePageFilters = async (
    filterType: ScanFilterType,
    contrast: number,
    brightness: number
  ) => {
    if (selectedPageIndex === null) return;
    const p = pages[selectedPageIndex];

    const enhanced = await processScanPage(
      p.originalImageUrl,
      p.cropPoints,
      p.rotation,
      filterType,
      contrast,
      brightness
    );

    const updated = [...pages];
    updated[selectedPageIndex] = {
      ...p,
      enhancedImageUrl: enhanced,
      filterType,
      contrast,
      brightness
    };
    setPages(updated);
  };

  const triggerRotation = async () => {
    if (selectedPageIndex === null) return;
    const p = pages[selectedPageIndex];
    const nextRotation = (p.rotation + 90) % 360;

    const enhanced = await processScanPage(
      p.originalImageUrl,
      p.cropPoints,
      nextRotation,
      p.filterType,
      p.contrast,
      p.brightness
    );

    const updated = [...pages];
    updated[selectedPageIndex] = {
      ...p,
      enhancedImageUrl: enhanced,
      rotation: nextRotation
    };
    setPages(updated);
  };

  // Perform OCR locally inside client browser using WebAssembly Tesseract
  const runOCRTextExtraction = async () => {
    if (pages.length === 0) return;

    setIsProcessingOcr(true);
    setOcrProgress(5);
    setOcrStatusText('Booting client OCR sub-engine locally...');

    let compositeText = '';
    let totalConfidence = 0;
    const updatedPages = [...pages];

    try {
      for (let i = 0; i < pages.length; i++) {
        setOcrStatusText(`Decompiling page vectors ${i + 1} of ${pages.length}...`);
        setOcrProgress(Math.round(((i + 1) / pages.length) * 80));

        const page = pages[i];
        
        // Pass the processed/enhanced scan URL to Tesseract rather than original dirty snap!
        const result = await Tesseract.recognize(page.enhancedImageUrl, ocrLanguage, {
          logger: (m) => {
            if (m.status === 'recognizing text') {
              const currentStepProgress = Math.round(m.progress * 100);
              const totalEst = Math.round(
                ((i + m.progress) / pages.length) * 90
              );
              setOcrProgress(totalEst);
              setOcrStatusText(`Reading glyph outlines: page ${i+1} (${currentStepProgress}%)`);
            }
          }
        });

        const text = result.data.text || '';
        const conf = result.data.confidence || 0;

        updatedPages[i] = {
          ...page,
          ocrText: text,
          ocrConfidence: conf
        };

        compositeText += `\n--- Page ${i + 1} ---\n${text}\n`;
        totalConfidence += conf;
      }

      setPages(updatedPages);
      setCompiledText(compositeText.trim());
      setConfidenceScore(Math.round(totalConfidence / pages.length));
      setOcrProgress(100);
      setOcrStatusText('Glyphs recognized successfully!');
    } catch (err: any) {
      console.error(err);
      setOcrStatusText('OCR Error. Check image resolutions!');
    } finally {
      setTimeout(() => {
        setIsProcessingOcr(false);
        setOcrProgress(0);
      }, 2000);
    }
  };

  // Interactive Crop Triggers
  const startTrimming = () => {
    if (selectedPageIndex !== null) {
      setIsCropping(true);
    }
  };

  const applyCropBounds = async (newPoints: [CropPoint, CropPoint, CropPoint, CropPoint]) => {
    if (selectedPageIndex === null) return;
    const p = pages[selectedPageIndex];

    const enhanced = await processScanPage(
      p.originalImageUrl,
      newPoints,
      p.rotation,
      p.filterType,
      p.contrast,
      p.brightness
    );

    const updated = [...pages];
    updated[selectedPageIndex] = {
      ...p,
      cropPoints: newPoints,
      enhancedImageUrl: enhanced
    };

    setPages(updated);
    setIsCropping(false);
  };

  // Camera Overlay Callback
  const handleCameraCapture = (imgUrl: string) => {
    const newPage: ScanPage = {
      id: 'page_' + Math.random().toString(36).substr(2, 9),
      originalImageUrl: imgUrl,
      enhancedImageUrl: imgUrl,
      cropPoints: [
        { x: 0.05, y: 0.05 },
        { x: 0.95, y: 0.05 },
        { x: 0.95, y: 0.95 },
        { x: 0.05, y: 0.95 }
      ],
      rotation: 0,
      filterType: 'original',
      contrast: 0,
      brightness: 0,
      ocrText: '',
      ocrConfidence: 0,
      language: ocrLanguage
    };

    const updated = [...pages, newPage];
    setPages(updated);
    setIsCameraActive(false);
    setSelectedPageIndex(updated.length - 1);
  };

  // Barcode / QR callback
  const handleQrScanResult = (result: QRScannerResult) => {
    const updated = [result, ...qrScanHistory];
    setQrScanHistory(updated);
    localStorage.setItem('ocr-barcode-history', JSON.stringify(updated));
  };

  const clearQrHistory = () => {
    setQrScanHistory([]);
    localStorage.removeItem('ocr-barcode-history');
  };

  // Document management: Save Project
  const commitProjectToHistory = () => {
    if (pages.length === 0) return;
    const activeId = 'doc_' + Math.random().toString(36).substr(2, 9);
    const newDocObj: SavedDocument = {
      id: activeId,
      title: docTitle.trim() || 'Scanned Document',
      createdAt: new Date().toISOString(),
      pages: [...pages],
      isFavorite: false
    };

    const updated = [newDocObj, ...savedDocs];
    saveDocHistoryState(updated);
    alert('Document saved successfully to local archives!');
  };

  // Restore project from archive list
  const loadArchiveDocument = (doc: SavedDocument) => {
    setDocTitle(doc.title);
    setPages(doc.pages);
    
    // Compile stored text
    let restoredText = '';
    doc.pages.forEach((p, i) => {
      if (p.ocrText) {
        restoredText += `\n--- Page ${i + 1} ---\n${p.ocrText}\n`;
      }
    });
    setCompiledText(restoredText.trim());

    if (doc.pages.length > 0) {
      setSelectedPageIndex(0);
    }
  };

  const deleteArchiveDocument = (id: string) => {
    if (confirm('Permanently delete copy from storage?')) {
      const updated = savedDocs.filter((d) => d.id !== id);
      saveDocHistoryState(updated);
    }
  };

  const toggleArchiveFavorite = (id: string) => {
    const updated = savedDocs.map((doc) => {
      if (doc.id === id) {
        return { ...doc, isFavorite: !doc.isFavorite };
      }
      return doc;
    });
    saveDocHistoryState(updated);
  };

  // Custom high quality PDF compilers using jsPDF
  const handleGeneratePDF = async (customDocObj?: SavedDocument) => {
    const docToExportPages = customDocObj ? customDocObj.pages : pages;
    const exportTitle = customDocObj ? customDocObj.title : docTitle;
    const textSnapshot = customDocObj 
      ? customDocObj.pages.map((p, i) => p.ocrText).join('\n') 
      : compiledText;

    if (docToExportPages.length === 0) {
      alert('Upload draft pages first to compile PDF!');
      return;
    }

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: pdfPageSize
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    // Margins offset
    let m = 12;
    if (pdfMargins === 'none') m = 0;
    else if (pdfMargins === 'thick') m = 22;

    const contentWidth = pageWidth - m * 2;
    const contentHeight = pageHeight - m * 2;

    // Output option: Scanned Image compilation
    if (pdfStyle === 'images') {
      for (let i = 0; i < docToExportPages.length; i++) {
        if (i > 0) pdf.addPage();
        const pg = docToExportPages[i];
        pdf.addImage(
          pg.enhancedImageUrl,
          'JPEG',
          m,
          m,
          contentWidth,
          contentHeight
        );
      }
      pdf.save(`${exportTitle || 'scanned_archive'}.pdf`);
    } else if (pdfStyle === 'text') {
      // Flow Text-Only compilation utilizing our High-DPI Bangla system font fallback
      await loadDynamicCanvasPDF(textSnapshot, exportTitle, pdfPageSize);
    } else {
      // Hybrid style: Added image + OCR text as selectable search description or layered below!
      for (let i = 0; i < docToExportPages.length; i++) {
        if (i > 0) pdf.addPage();
        const pg = docToExportPages[i];
        
        // Draw image frame
        pdf.addImage(
          pg.enhancedImageUrl,
          'JPEG',
          m,
          m,
          contentWidth,
          contentHeight / 1.7
        );

        // Add OCR Text below the scan preview beautifully
        pdf.setFillColor(250, 250, 250);
        pdf.rect(m, (contentHeight / 1.7) + m + 5, contentWidth, contentHeight - (contentHeight / 1.7) - 10, 'F');
        
        pdf.setFontSize(10);
        pdf.setTextColor(40, 40, 40);
        
        // Truncate to height limit or split paragraphs
        const textLines = pdf.splitTextToSize(
          pg.ocrText || 'No OCR extracted text on this page.',
          contentWidth - 10
        );
        pdf.text(textLines, m + 5, (contentHeight / 1.7) + m + 14);
      }
      pdf.save(`${exportTitle || 'searchable_archive'}.pdf`);
    }
  };

  // High-DPI Canvas PDF generator to support Bangla and English flawlessly without encoding defects
  const loadDynamicCanvasPDF = async (textVal: string, titleVal: string, paperSize: 'a4' | 'letter') => {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: paperSize
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    // Splitting system paragraphs
    const paragraphs = textVal.split('\n');

    // Create a high resolution canvas
    const canvas = document.createElement('canvas');
    const canvasWidth = 1240;
    const canvasHeight = 1754; // Roughly portrait aspect ratio
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let currentY = 100;
    let pageNum = 1;

    const clearCanvasPage = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);

      // Clean header rule
      ctx.fillStyle = '#10b981';
      ctx.fillRect(60, 45, canvasWidth - 120, 2.5);

      ctx.fillStyle = '#475569';
      ctx.font = "italic 16px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText(titleVal || 'Scanned Document Transcript', 60, 35);

      ctx.font = "16px Inter, sans-serif";
      ctx.fillText(`Page ${pageNum}`, canvasWidth - 120, 35);

      currentY = 100;
    };

    clearCanvasPage();

    const wrapLinesToGrid = (t: string, maxW: number) => {
      const words = t.split(' ');
      const linesArr: string[] = [];
      let currentL = '';

      for (let i = 0; i < words.length; i++) {
        const testText = currentL ? currentL + ' ' + words[i] : words[i];
        ctx.font = "22px 'Inter', 'Kalpurush', 'SolaimanLipi', system-ui, sans-serif";
        const metrics = ctx.measureText(testText);
        if (metrics.width > maxW) {
          linesArr.push(currentL);
          currentL = words[i];
        } else {
          currentL = testText;
        }
      }
      if (currentL) linesArr.push(currentL);
      return linesArr;
    };

    for (const p of paragraphs) {
      if (!p.trim()) {
        currentY += 20;
        continue;
      }

      const lines = wrapLinesToGrid(p, canvasWidth - 160);
      for (const lg of lines) {
        if (currentY > canvasHeight - 120) {
          // Flush canvas Frame to PDF
          const frameImg = canvas.toDataURL('image/jpeg', 0.91);
          if (pageNum > 1) pdf.addPage();
          pdf.addImage(frameImg, 'JPEG', 0, 0, pageWidth, pageHeight);

          // Reset page frame
          pageNum++;
          clearCanvasPage();
        }

        ctx.fillStyle = '#1e293b';
        ctx.font = "22px 'Inter', 'Kalpurush', 'SolaimanLipi', system-ui, sans-serif";
        ctx.fillText(lg, 80, currentY);
        currentY += 34; // Line spacing
      }
      currentY += 14; // Paragraph offset
    }

    // Capture final leftover frame
    const remainingFrame = canvas.toDataURL('image/jpeg', 0.91);
    if (pageNum > 1) pdf.addPage();
    pdf.addImage(remainingFrame, 'JPEG', 0, 0, pageWidth, pageHeight);

    pdf.save(`${titleVal || 'transcript'}.pdf`);
  };

  // Reset the editing dashboard
  const wipeWorkspaceDraft = () => {
    if (confirm('Are you sure you want to discard your current editing project?')) {
      setPages([]);
      setSelectedPageIndex(null);
      setCompiledText('');
      setDocTitle('My Scanned Document');
      localStorage.removeItem('ocr-draft-title');
      localStorage.removeItem('ocr-draft-text');
      localStorage.removeItem('ocr-draft-pages');
    }
  };

  // Active Selected Page Details
  const activePage =
    selectedPageIndex !== null && pages[selectedPageIndex]
      ? pages[selectedPageIndex]
      : null;

  return (
    <div id="app-root-shell" className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-850 dark:text-slate-200 font-sans transition-all pb-12 flex flex-col selection:bg-blue-500/25">
      
      {/* 1. TOP NAV BAR */}
      <header className="sticky top-0 z-40 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-gray-150 dark:border-slate-800/80 px-4 sm:px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 p-0.5 shadow-lg shadow-blue-500/20 flex items-center justify-center">
            <div className="w-full h-full rounded-[10px] bg-slate-900 flex items-center justify-center text-blue-400">
              <Scan className="w-5 h-5 text-blue-400" />
            </div>
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-extrabold tracking-tight bg-gradient-to-r from-blue-400 via-indigo-300 to-teal-300 bg-clip-text text-transparent">
              LUMINA OCR & PDF STATION
            </h1>
            <p className="text-[10px] text-gray-400 dark:text-slate-500 font-semibold tracking-widest uppercase">
              Pro Secure Local Document Suite
            </p>
          </div>
        </div>

        {/* Action Widgets */}
        <div className="flex items-center gap-2">
          {/* Quick stats on security */}
          <div className="hidden md:flex items-center gap-1.5 px-3 py-1 bg-blue-550/10 dark:bg-blue-500/10 border border-blue-500/20 rounded-full text-blue-600 dark:text-blue-400 text-xs font-semibold select-none">
            <Lock className="w-3 h-3 text-blue-400" />
            Security Shield: Offline Sandbox
          </div>

          <button
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            id="theme-toggler"
            className="p-2 sm:p-2.5 rounded-xl border border-gray-150 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:bg-gray-100 dark:hover:bg-slate-800 transition-all text-gray-550 dark:text-slate-300 shadow-sm"
            title="Toggle Light or Dark Preset"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* 2. BODY CONTENT - RESPONSIVE CONTAINER */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 flex-1 flex flex-col gap-6">

        {/* AI Processing Floating Alert (when Tesseract runs) */}
        {isProcessingOcr && (
          <div className="fixed bottom-6 right-6 z-40 bg-slate-900 border border-blue-500/40 text-slate-100 rounded-2xl shadow-2xl p-4 w-78 flex flex-col gap-3 font-sans animate-fade">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-400 animate-spin" />
                <span className="text-xs font-semibold text-blue-300 uppercase tracking-wider">
                  OCR Engine Active
                </span>
              </div>
              <span className="text-[10px] font-mono text-gray-400">{ocrProgress}%</span>
            </div>
            <p className="text-xs text-gray-200 leading-snug">{ocrStatusText}</p>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all duration-300"
                style={{ width: `${ocrProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* 3. HERO FILE DROP ZONE CONTAINER */}
        <section
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative border-2 border-dashed rounded-3xl p-6 sm:p-10 text-center transition-all flex flex-col items-center justify-center bg-white dark:bg-slate-900/40 backdrop-blur-md shadow-sm overflow-hidden ${
            isDragging
              ? 'border-blue-500 bg-blue-500/[0.02] ring-4 ring-blue-500/10'
              : 'border-gray-200 dark:border-slate-850 hover:border-blue-500/40'
          }`}
        >
          {/* Action background shapes */}
          <div className="absolute -top-16 -left-16 w-32 h-32 bg-blue-500/5 dark:bg-blue-500/2 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -right-16 w-32 h-32 bg-indigo-500/5 dark:bg-indigo-500/2 rounded-full blur-3xl pointer-events-none" />

          <div
            className={`w-14 h-14 rounded-2xl bg-gray-50 dark:bg-slate-900 border border-gray-150 dark:border-slate-800 flex items-center justify-center text-gray-500 dark:text-gray-400 mb-4 shadow transition-all ${
              isDragging ? 'scale-110 text-blue-500 border-blue-500' : 'group-hover:scale-105'
            }`}
          >
            <FileUp className="w-7 h-7" />
          </div>

          <h2 className="text-sm sm:text-base font-bold text-gray-800 dark:text-slate-100 leading-snug">
            Drag & Drop Document Images
          </h2>
          <p className="text-[11px] sm:text-xs text-gray-500 dark:text-slate-450 mt-1 max-w-sm leading-relaxed font-sans">
            Upload multiple gallery captures, receipts, or contracts.
            Supports <strong className="text-gray-700 dark:text-slate-350">Bangla & English</strong> printed document parsing beautifully.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
            <button
              onClick={() => fileInputRef.current?.click()}
              id="file-trigger"
              className="py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-blue-600/15 transition-all font-sans border border-blue-500"
            >
              Browse Files
            </button>

            <button
              onClick={() => setIsCameraActive(true)}
              id="camera-trigger"
              className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-white border border-gray-750 dark:border-slate-800 rounded-xl text-xs font-semibold hover:border-gray-600 transition-all font-sans flex items-center gap-1.5"
            >
              <Camera className="w-4 h-4 text-blue-400" />
              Scan with Cam
            </button>

            <button
              onClick={() => setIsQrScannerActive(true)}
              id="qr-trigger"
              className="py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow hover:shadow-indigo-500/10 transition-all font-sans flex items-center gap-1.5"
            >
              <QrCode className="w-4 h-4 py-0.5" />
              QR Code SCAN
            </button>
          </div>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileInput}
            multiple
            accept="image/*"
            className="hidden"
          />
        </section>

        {/* 4. MAIN DOCK - GRID WORKSPACE */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          
          {/* ================ LEFT COL: SCRAPPED IMAGES LIST & ADJUSTMENT SECTION ================ */}
          <div className="flex flex-col gap-6">

             {/* Document Details Title setting */}
            <div className="bg-white dark:bg-slate-900/40 backdrop-blur-md rounded-2xl border border-gray-200 dark:border-slate-800 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <div className="flex-1 min-w-0">
                <label className="text-[10px] uppercase font-bold tracking-wider text-gray-400 dark:text-slate-500 block mb-1 font-mono">
                  Active Document Title
                </label>
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Set Document Title..."
                  className="w-full text-sm font-bold bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 px-3 py-2 rounded-xl text-gray-800 dark:text-slate-100 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex gap-2">
                <button
                  onClick={commitProjectToHistory}
                  disabled={pages.length === 0}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-1 py-1.5 px-3.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white rounded-xl text-xs font-bold shadow hover:shadow-blue-500/15 transition-all font-sans"
                  id="btn-save-project"
                >
                  Save Draft
                </button>
                <button
                  onClick={wipeWorkspaceDraft}
                  disabled={pages.length === 0 && !compiledText}
                  className="flex items-center justify-center p-2 border border-gray-200 dark:border-slate-800 text-gray-400 hover:text-red-500 rounded-xl transition-all hover:bg-slate-100 dark:hover:bg-slate-900"
                  title="Wipe current active edits"
                  id="btn-trash-workspace"
                >
                  <Trash className="w-5.5 h-5.5" />
                </button>
              </div>
            </div>

            {/* Pages Carousel Grid / Ordering Manager */}
            {pages.length > 0 && (
              <div className="bg-white dark:bg-slate-900/40 backdrop-blur-md rounded-2xl border border-gray-200 dark:border-slate-800 p-4 shadow-sm flex flex-col gap-3">
                <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-slate-800">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400 font-mono">
                    Scanned Document Pages ({pages.length})
                  </span>
                  <p className="text-[11px] text-gray-400">Reorder pages using arrow controls</p>
                </div>

                {/* Horizontal slider containing preview slides */}
                <div className="flex items-center gap-3 overflow-x-auto py-1 scrollbar-thin">
                  {pages.map((p, idx) => (
                    <div
                      key={p.id}
                      onClick={() => setSelectedPageIndex(idx)}
                      style={{ contentVisibility: 'auto' }}
                      className={`relative flex-shrink-0 w-24 aspect-[1/1.4] rounded-xl border-2 overflow-hidden cursor-pointer shadow transition-all ${
                        selectedPageIndex === idx
                          ? 'border-blue-500 ring-2 ring-blue-500/30'
                          : 'border-slate-200 dark:border-slate-800 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={p.enhancedImageUrl}
                        alt={`Page ${idx + 1}`}
                        className="w-full h-full object-cover select-none"
                        loading="lazy"
                      />
                      <div className="absolute top-1.5 left-1.5 bg-black/75 px-1.5 py-0.5 rounded text-[9px] font-mono text-blue-400 font-bold">
                        P.{idx + 1}
                      </div>

                      {/* Small inline actions */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePage(idx);
                        }}
                        className="absolute bottom-1 right-1 w-6 h-6 bg-red-600 hover:bg-red-500 text-white rounded-lg flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 peer-hover:opacity-100 hover:scale-105"
                        title="Delete current scan page"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Selected Page Inspector Frame / Active sliders editing */}
            {activePage && selectedPageIndex !== null ? (
              <div className="bg-white dark:bg-slate-900/40 backdrop-blur-md rounded-2xl border border-gray-200 dark:border-slate-800/85 p-5 shadow-sm flex flex-col gap-5">
                <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-ping" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-slate-200 font-mono">
                      Page Editor (No.{selectedPageIndex + 1} of {pages.length})
                    </h4>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => movePage(selectedPageIndex, 'up')}
                      disabled={selectedPageIndex === 0}
                      className="p-1 px-2 border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900 rounded-lg text-gray-500 hover:text-blue-500 disabled:opacity-20 transition-all font-semibold text-xs flex items-center gap-0.5"
                      title="Move Page Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                      Up
                    </button>
                    <button
                      onClick={() => movePage(selectedPageIndex, 'down')}
                      disabled={selectedPageIndex === pages.length - 1}
                      className="p-1 px-2 border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900 rounded-lg text-gray-500 hover:text-blue-500 disabled:opacity-20 transition-all font-semibold text-xs flex items-center gap-0.5"
                      title="Move Page Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                      Down
                    </button>
                  </div>
                </div>

                {/* Inspecting Preview Display */}
                <div className="relative flex items-center justify-center bg-gray-50 dark:bg-slate-950 rounded-2xl p-4 overflow-hidden shadow-inner group aspect-[1/1.37]">
                  <img
                    src={activePage.enhancedImageUrl}
                    alt="Active Inspector Frame"
                    className="max-h-[380px] w-auto object-contain rounded border border-gray-150 dark:border-slate-900 shadow-lg"
                  />

                  {/* Highlight corner controls overlay triggers */}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-all rounded-2xl flex-col gap-3">
                    <button
                      onClick={startTrimming}
                      className="py-2.5 px-5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-lg transition-all flex items-center gap-1.5"
                    >
                      <Crop className="w-4 h-4" />
                      Trim / Quadrilateral Crop
                    </button>
                    <button
                      onClick={triggerRotation}
                      className="py-2 px-4 bg-slate-850 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition-all flex items-center gap-1 border border-slate-750"
                    >
                      <RotateCw className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
                      Rotate Page (90°)
                    </button>
                  </div>
                </div>

                {/* Manual sliders and filters for scanner mode */}
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] uppercase font-bold tracking-wider text-gray-400 dark:text-slate-500 block mb-2 font-mono">
                      Enhancement Modes
                    </label>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                      {(['original', 'sharpen', 'bw', 'color', 'grayscale'] as ScanFilterType[]).map(
                        (f) => (
                          <button
                            key={f}
                            onClick={() =>
                              updateActivePageFilters(f, activePage.contrast, activePage.brightness)
                            }
                            className={`py-2 px-1 text-[11px] font-semibold rounded-lg capitalize border font-sans transition-all truncate text-center ${
                              activePage.filterType === f
                                ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400 font-bold'
                                : 'border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900/40 text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {f === 'bw' ? 'B&W Scan' : f === 'color' ? 'Magic Scan' : f}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Brightness contrast fine-tuning sliders */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex justify-between text-[11px] font-mono text-gray-400 dark:text-slate-550 uppercase font-semibold mb-1">
                        <span>Brightness</span>
                        <span className="text-gray-750 dark:text-slate-200 font-bold">{activePage.brightness}</span>
                      </div>
                      <input
                        type="range"
                        min="-100"
                        max="100"
                        value={activePage.brightness}
                        onChange={(e) =>
                          updateActivePageFilters(
                            activePage.filterType,
                            activePage.contrast,
                            Number(e.target.value)
                          )
                        }
                        className="w-full h-1 bg-gray-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-mono text-gray-400 dark:text-slate-550 uppercase font-semibold mb-1">
                        <span>Contrast</span>
                        <span className="text-gray-750 dark:text-slate-200 font-bold">{activePage.contrast}</span>
                      </div>
                      <input
                        type="range"
                        min="-100"
                        max="100"
                        value={activePage.contrast}
                        onChange={(e) =>
                          updateActivePageFilters(
                            activePage.filterType,
                            Number(e.target.value),
                            activePage.brightness
                          )
                        }
                        className="w-full h-1 bg-gray-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                      />
                    </div>
                  </div>

                  {/* OCR trigger option */}
                  <div className="pt-3 border-t border-gray-100 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold text-gray-600 dark:text-slate-350">
                        Recognition Language:
                      </label>
                      <select
                        value={ocrLanguage}
                        onChange={(e) => setOcrLanguage(e.target.value as any)}
                        className="text-xs font-bold py-1.5 px-2 bg-gray-150 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-lg text-gray-700 dark:text-slate-200 outline-none"
                      >
                        <option value="eng">English Text Only</option>
                        <option value="ben">Bangla Text Only (বাংলা)</option>
                        <option value="eng+ben">English + Bangla Multilang</option>
                      </select>
                    </div>

                    <button
                      onClick={runOCRTextExtraction}
                      disabled={isProcessingOcr}
                      className="w-full sm:w-auto py-2.5 px-5 bg-gradient-to-r from-blue-600 to-indigo-500 hover:from-blue-500 hover:to-indigo-400 text-white rounded-xl text-xs font-bold shadow-lg shadow-blue-500/10 transition-all flex items-center justify-center gap-1.5 border border-blue-500/20 disabled:opacity-40"
                    >
                      <Sparkles className="w-4 h-4 animate-bounce" />
                      RUN OCR EXTRACTION
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-14 text-center border-2 border-dashed border-gray-200 dark:border-slate-800/80 rounded-3xl p-6 bg-white dark:bg-slate-900/20">
                <Scan className="w-9 h-9 text-gray-300 dark:text-slate-700 mx-auto mb-2" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Select page cards
                </h4>
                <p className="text-[11px] text-gray-500 dark:text-slate-450 mt-1 font-sans">
                  Upload or scan files to select pages and modify manual contrast or perspective trimming filters.
                </p>
              </div>
            )}

            {/* Offline document database listing */}
            <DocumentList
              documents={savedDocs}
              onSelectDocument={loadArchiveDocument}
              onToggleFavorite={toggleArchiveFavorite}
              onDeleteDocument={deleteArchiveDocument}
              onQuickDownloadPDF={handleGeneratePDF}
            />

          </div>

          {/* ================ RIGHT COL: RICH TEXT EDIT workspace ================ */}
          <div className="flex flex-col gap-6">
            
            {/* Rich Workspace component */}
            <RichTextWorkspace
              initialText={compiledText}
              onTextChange={(val) => setCompiledText(val)}
              documentTitle={docTitle}
            />

            {/* Config & PDF Exporter Options Panel */}
            <div className="bg-white dark:bg-slate-900/40 backdrop-blur-md rounded-2xl border border-gray-200 dark:border-slate-800 p-4 shadow-sm flex flex-col gap-4">
              <div className="flex items-center gap-2 pb-2 border-b border-gray-100 dark:border-slate-800">
                <Settings className="w-4.5 h-4.5 text-blue-500" />
                <h4 className="text-xs font-bold text-gray-800 dark:text-slate-200 uppercase tracking-wider font-mono">
                  Advanced PDF Layout Builder
                </h4>
              </div>

              {/* Grid styles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] uppercase font-bold text-gray-400 dark:text-slate-500 block mb-1.5 font-mono">
                    Page Size Format
                  </label>
                  <select
                    value={pdfPageSize}
                    onChange={(e) => setPdfPageSize(e.target.value as any)}
                    className="w-full text-xs py-2 px-2.5 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl text-gray-750 dark:text-gray-300 outline-none font-sans font-medium"
                  >
                    <option value="a4">Standard A4 Size (210 x 297mm)</option>
                    <option value="letter">US Letter Size (8.5 x 11in)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold text-gray-400 dark:text-slate-500 block mb-1.5 font-mono">
                    Page Margins
                  </label>
                  <select
                    value={pdfMargins}
                    onChange={(e) => setPdfMargins(e.target.value as any)}
                    className="w-full text-xs py-2 px-2.5 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl text-gray-750 dark:text-gray-300 outline-none font-sans font-medium"
                  >
                    <option value="none">No Margins (Full Borderless)</option>
                    <option value="thin">Thin Margins (12mm)</option>
                    <option value="thick">Thick Margins (22mm)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold text-gray-400 dark:text-slate-500 block mb-1.5 font-mono">
                    Document Exports Mode
                  </label>
                  <select
                    value={pdfStyle}
                    onChange={(e) => setPdfStyle(e.target.value as any)}
                    className="w-full text-xs py-2 px-2.5 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl text-gray-750 dark:text-gray-300 outline-none font-sans font-medium"
                  >
                    <option value="hybrid">Searchable Hybrid (Image + Text)</option>
                    <option value="images">Scanned Images Only (Photo Archive)</option>
                    <option value="text">Formatted Text Only (Unbroken Bangla)</option>
                  </select>
                </div>
              </div>

              {/* Informative info bubble explaining Bangla non-Latin rendering support */}
              <div className="flex items-start gap-2 p-2.5 bg-blue-500/5 border border-blue-500/15 rounded-xl text-[11px] text-blue-600 dark:text-blue-400 leading-normal font-sans">
                <Info className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-500" />
                <p>
                  🌟 <strong className="font-semibold">Unbroken Bangla Render system:</strong> Writing Complex scripts to native PDF is often broken in standard browser modules. Our app implements a high-DPI canvas glyph layout method that generates pixel-perfect Bangla characters dynamically!
                </p>
              </div>

              {/* Exporter triggers */}
              <button
                onClick={() => handleGeneratePDF()}
                disabled={pages.length === 0 && !compiledText}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white rounded-xl text-xs font-bold shadow-lg shadow-blue-600/10 hover:shadow-blue-500/20 transition-all flex items-center justify-center gap-2 border border-blue-500"
                id="btn-trigger-pdf-compilation"
              >
                <FileDown className="w-4 h-4" />
                COMPILE DOCUMENT TO HIGH-QUALITY PDF
              </button>
            </div>

            {/* Offline instructions FAQ */}
            <div className="bg-white dark:bg-slate-900/40 backdrop-blur-md rounded-2xl border border-gray-200 dark:border-slate-800 p-4 shadow-sm flex flex-col gap-2.5">
              <h5 className="text-[11px] uppercase font-bold tracking-wider text-gray-400 dark:text-slate-500 font-mono flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5" />
                Offline Capability & Installation Features
              </h5>
              <p className="text-[11px] text-gray-500 dark:text-slate-450 leading-relaxed font-sans">
                This document assistant uses Service Worker models and LocalStorage state snapshots. Once loaded initially, you can disconnect your ethernet connection or open in complete offline mode. All OCR evaluations run 100% locally on your machine via WebAssembly threads, saving internet bandwidth and protecting absolute layout privacy.
              </p>
            </div>

          </div>

        </div>

      </main>

      {/* ================ MODAL WINDOWS / OVERLAYS ================ */}

      {/* 1. Crop Editor Modal Layer */}
      {isCropping && activePage && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div className="absolute inset-0 bg-[#070b14]/90 backdrop-blur-sm" />
          <div className="absolute inset-x-0 bottom-0 top-0 md:inset-10 md:max-w-4xl md:mx-auto md:my-auto md:h-[85vh] z-10 rounded-none md:rounded-3xl border border-gray-800/80 overflow-hidden shadow-2xl animate-fade">
            <CropEditor
              imageUrl={activePage.originalImageUrl}
              points={activePage.cropPoints}
              onChange={(pts) => {
                const updated = [...pages];
                updated[selectedPageIndex!] = {
                  ...pages[selectedPageIndex!],
                  cropPoints: pts
                };
                setPages(updated);
              }}
              onSave={() => applyCropBounds(activePage.cropPoints)}
              onCancel={() => setIsCropping(false)}
            />
          </div>
        </div>
      )}

      {/* 2. Direct Hardware Camera Snapshot modal */}
      {isCameraActive && (
        <div className="fixed inset-0 z-50 bg-black animate-fade">
          <CameraCaptureOverlay
            onCapture={handleCameraCapture}
            onClose={() => setIsCameraActive(false)}
          />
        </div>
      )}

      {/* 3. Barcode QR Scan engine modal overlay */}
      {isQrScannerActive && (
        <div className="fixed inset-0 z-50 bg-[#070b14] animate-fade">
          <QRBarcodeScanner
            onClose={() => setIsQrScannerActive(false)}
            onScanResult={handleQrScanResult}
            history={qrScanHistory}
            onClearHistory={clearQrHistory}
          />
        </div>
      )}

    </div>
  );
}
