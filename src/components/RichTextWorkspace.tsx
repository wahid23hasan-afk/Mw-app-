/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Copy, Sparkles, Check, Download, Share2, Printer, Search, Replace, AlignLeft, RefreshCw, Layers } from 'lucide-react';

interface RichTextWorkspaceProps {
  initialText: string;
  onTextChange: (newText: string) => void;
  documentTitle: string;
}

export default function RichTextWorkspace({
  initialText,
  onTextChange,
  documentTitle
}: RichTextWorkspaceProps) {
  const [text, setText] = useState(initialText);
  const [findStr, setFindStr] = useState('');
  const [replaceStr, setReplaceStr] = useState('');
  const [copied, setCopied] = useState(false);
  const [showSearchReplace, setShowSearchReplace] = useState(false);
  const [fontSize, setFontSize] = useState<number>(14);

  useEffect(() => {
    setText(initialText);
  }, [initialText]);

  const handleLocalChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setText(val);
    onTextChange(val);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSelectAll = (e: React.MouseEvent) => {
    const el = document.getElementById('text-workspace-area') as HTMLTextAreaElement;
    if (el) {
      el.select();
      el.focus();
    }
  };

  const handleSearchAndReplace = () => {
    if (!findStr) return;
    // Replace all occurrences
    const escapedFind = findStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escapedFind, 'g');
    const updatedText = text.replace(regex, replaceStr);
    setText(updatedText);
    onTextChange(updatedText);
  };

  // Convert text formats helper
  const transformText = (type: 'upper' | 'lower' | 'title' | 'clean') => {
    let result = text;
    if (type === 'upper') {
      result = text.toUpperCase();
    } else if (type === 'lower') {
      result = text.toLowerCase();
    } else if (type === 'title') {
      result = text.replace(/\b\w/g, (c) => c.toUpperCase());
    } else if (type === 'clean') {
      // Remove multiple empty lines and trim
      result = text
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
        .join('\n\n');
    }
    setText(result);
    onTextChange(result);
  };

  // Export option: Download plain TXT text
  const downloadTxtFile = () => {
    const element = document.createElement('a');
    const file = new Blob([text], { type: 'text/plain;charset=utf-8' });
    element.href = URL.createObjectURL(file);
    element.download = `${documentTitle || 'scanned_document'}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  // Export option: Download Microsoft Word DOC file (with standard doc wrapper so it opens natively)
  const downloadDocFile = () => {
    const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><title>Document</title><style>body { font-family: 'SolaimanLipi', 'Kalpurush', 'Arial', sans-serif; }</style></head><body>";
    const footer = "</body></html>";
    const html = header + text.replace(/\n/g, '<br>') + footer;

    const element = document.createElement('a');
    const file = new Blob(['\ufeff' + html], { type: 'application/msword' });
    element.href = URL.createObjectURL(file);
    element.download = `${documentTitle || 'scanned_document'}.doc`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: documentTitle || 'Scanned OCR Text',
          text: text
        });
      } catch (err) {
        console.error('Sharing failed', err);
      }
    } else {
      // Fallback
      handleCopy();
      alert('Share not supported on this browser. Content copied to clipboard!');
    }
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>${documentTitle || 'Scanned OCR Text'}</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              padding: 40px;
              line-height: 1.6;
              color: #333;
            }
            h1 { text-align: center; border-bottom: 2px solid #333; padding-bottom: 10px; }
            pre { white-space: pre-wrap; font-size: 14px; }
          </style>
        </head>
        <body>
          <h1>${documentTitle || 'Scanned OCR Text'}</h1>
          <pre>${text}</pre>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const charCount = text.length;

  return (
    <div id="text-workspace-root" className="flex flex-col gap-3 h-full bg-white dark:bg-slate-900/40 backdrop-blur-md rounded-2xl border border-gray-200 dark:border-slate-800 shadow-md p-4 overflow-hidden animate-fade">
      {/* Workspace Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <AlignLeft className="w-5 h-5 text-blue-500" />
          <h4 className="text-sm font-semibold text-gray-800 dark:text-slate-200 uppercase tracking-wider font-sans">
            Text Editor Workspace
          </h4>
        </div>

        {/* Font resize utilities */}
        <div className="flex items-center gap-1.5 bg-gray-100 dark:bg-slate-950 p-0.5 rounded-lg border dark:border-slate-800/60">
          <button
            onClick={() => setFontSize((sz) => Math.max(10, sz - 1))}
            className="px-2 py-1 text-xs text-gray-500 dark:text-gray-400 font-bold hover:bg-gray-250 dark:hover:bg-slate-800 rounded transition-all"
            id="font-minus-btn"
          >
            A-
          </button>
          <span className="text-[10px] font-mono font-bold px-1.5 text-gray-600 dark:text-gray-300">
            {fontSize}px
          </span>
          <button
            onClick={() => setFontSize((sz) => Math.min(24, sz + 1))}
            className="px-2 py-1 text-xs text-gray-500 dark:text-gray-400 font-bold hover:bg-gray-250 dark:hover:bg-slate-800 rounded transition-all"
            id="font-plus-btn"
          >
            A+
          </button>
        </div>
      </div>

      {/* Transform Options Row */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          onClick={() => setShowSearchReplace(!showSearchReplace)}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg border transition-all ${
            showSearchReplace
              ? 'border-blue-500 bg-blue-500/10 text-blue-500 font-bold'
              : 'border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900/40 text-gray-600 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800'
          }`}
          id="btn-toggle-find"
        >
          <Search className="w-3.5 h-3.5" />
          Find & Replace
        </button>

        <div className="flex gap-1 items-center bg-gray-50 dark:bg-slate-900/40 p-1 rounded-lg border border-gray-100 dark:border-slate-800/80">
          <button
            onClick={() => transformText('upper')}
            className="px-2 py-1 hover:bg-gray-200 dark:hover:bg-slate-800 text-[10px] text-gray-500 dark:text-slate-400 rounded transition-all"
            title="Uppercase"
          >
            A-Z
          </button>
          <button
            onClick={() => transformText('lower')}
            className="px-2 py-1 hover:bg-gray-200 dark:hover:bg-slate-800 text-[10px] text-gray-500 dark:text-slate-400 rounded transition-all"
            title="Lowercase"
          >
            a-z
          </button>
          <button
            onClick={() => transformText('title')}
            className="px-2 py-1 hover:bg-gray-200 dark:hover:bg-slate-800 text-[10px] text-gray-500 dark:text-slate-400 rounded transition-all"
            title="Titlecase"
          >
            Aa
          </button>
          <button
            onClick={() => transformText('clean')}
            className="px-2 py-1 hover:bg-gray-200 dark:hover:bg-slate-800 text-[10px] text-blue-600 dark:text-blue-400 rounded transition-all font-bold"
            title="Clean spaces & linebreaks"
          >
            Format Paragraphs
          </button>
        </div>
      </div>

      {/* Embedded Find and Replace Workspace Panel */}
      {showSearchReplace && (
        <div className="p-3 bg-gray-50 dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-xl flex flex-col gap-2 transition-all">
          <div className="grid grid-cols-2 gap-2">
            <div className="relative">
              <input
                type="text"
                value={findStr}
                onChange={(e) => setFindStr(e.target.value)}
                placeholder="Find text..."
                className="w-full text-xs py-1.5 pl-7 pr-3 bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-lg outline-none text-gray-755 dark:text-gray-300 focus:border-blue-500"
              />
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
            </div>

            <div className="relative">
              <input
                type="text"
                value={replaceStr}
                onChange={(e) => setReplaceStr(e.target.value)}
                placeholder="Replace with..."
                className="w-full text-xs py-1.5 pl-7 pr-3 bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-lg outline-none text-gray-755 dark:text-gray-300 focus:border-blue-500"
              />
              <Replace className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
            </div>
          </div>
          <button
            onClick={handleSearchAndReplace}
            className="w-full py-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-all shadow-md shadow-blue-550/10 border border-blue-500/20"
            id="find-replace-submit-btn"
          >
            Replace All
          </button>
        </div>
      )}

      {/* Content Textarea with Bangla fonts fallback configuration */}
      <div className="flex-1 min-h-[220px] relative">
        <textarea
          id="text-workspace-area"
          value={text}
          onChange={handleLocalChange}
          style={{ fontSize: `${fontSize}px` }}
          className="w-full h-full p-4 bg-gray-50 dark:bg-slate-950 text-gray-800 dark:text-slate-200 border border-gray-200 dark:border-slate-800 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/80 overflow-y-auto leading-relaxed font-sans"
          placeholder="OCR extracted text will load here. You can manually type, edit, paste, or translate both Bangla (বাংলা) and English text here directly..."
        />
      </div>

      {/* Meta counters & action triggers */}
      <div className="flex flex-wrap items-center justify-between text-xs text-gray-500 dark:text-gray-400 pt-1">
        <div className="flex gap-4 font-mono select-none">
          <span>Words: <strong className="text-gray-700 dark:text-slate-350">{wordCount}</strong></span>
          <span>Chars: <strong className="text-gray-700 dark:text-slate-350">{charCount}</strong></span>
        </div>
        <div className="text-[10px] text-blue-500 dark:text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full font-bold select-none">
          Auto-Saved in browser storage
        </div>
      </div>

      {/* Downloader / Exporter row */}
      <div className="grid grid-cols-2 sm:flex items-center gap-2 pt-3 border-t border-gray-100 dark:border-slate-800 mt-1">
        <button
          onClick={handleCopy}
          className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 py-2 px-3 bg-gray-150 dark:bg-slate-900 border dark:border-slate-800 hover:bg-gray-200 dark:hover:bg-slate-800 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-semibold transition-all"
          title="Copy Entire text to clipboard"
          id="copy-text-btn"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-blue-500" />
              Copied!
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              Copy All
            </>
          )}
        </button>

        <button
          onClick={handleSelectAll}
          className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 py-2 px-3 bg-gray-150 dark:bg-slate-900 border dark:border-slate-800 hover:bg-gray-200 dark:hover:bg-slate-800 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-semibold transition-all"
          title="Select all text inside editor"
        >
          <Layers className="w-3.5 h-3.5" />
          Select All
        </button>

        <button
          onClick={downloadTxtFile}
          className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-800 hover:bg-slate-700 dark:bg-slate-900 dark:hover:bg-slate-850 text-white border dark:border-slate-800 rounded-xl text-xs font-semibold transition-all shadow-sm"
          id="btn-download-txt"
        >
          <Download className="w-3.5 h-3.5" />
          Save TXT
        </button>

        <button
          onClick={downloadDocFile}
          className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 py-2 px-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow hover:shadow-blue-500/10 transition-all border border-blue-500/10"
          id="btn-download-doc"
        >
          <Download className="w-3.5 h-3.5" />
          DOC Format
        </button>

        <button
          onClick={handleShare}
          className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 py-2 px-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold shadow hover:shadow-purple-500/10 transition-all"
          title="Share document directly using mobile Share popup"
        >
          <Share2 className="w-3.5 h-3.5" />
          Share
        </button>

        <button
          onClick={handlePrint}
          className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 py-2 px-3 bg-gray-600 hover:bg-gray-500 text-white rounded-xl text-xs font-semibold shadow/10 transition-all"
          title="Print Text Directly to standard Printer"
        >
          <Printer className="w-3.5 h-3.5" />
          Print
        </button>
      </div>
    </div>
  );
}
