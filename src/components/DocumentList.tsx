/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { SavedDocument } from '../types';
import { FileText, Star, Calendar, Trash2, ArrowUpRight, Search, FileDown, Eye } from 'lucide-react';

interface DocumentListProps {
  documents: SavedDocument[];
  onSelectDocument: (doc: SavedDocument) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteDocument: (id: string) => void;
  onQuickDownloadPDF: (doc: SavedDocument) => void;
}

export default function DocumentList({
  documents,
  onSelectDocument,
  onToggleFavorite,
  onDeleteDocument,
  onQuickDownloadPDF
}: DocumentListProps) {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'favorites'>('all');

  // Filter list based on queries and tabs
  const filteredDocs = documents.filter((doc) => {
    const matchesSearch = doc.title.toLowerCase().includes(search.toLowerCase());
    const matchesFavorite = filterMode === 'all' || doc.isFavorite;
    return matchesSearch && matchesFavorite;
  });

  return (
    <div id="document-list-root" className="flex flex-col gap-4 bg-white dark:bg-slate-900/40 backdrop-blur-md rounded-2xl border border-gray-200 dark:border-slate-800 p-4 shadow-md overflow-hidden animate-fade">
      {/* List Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-slate-800">
        <div>
          <h4 className="text-sm font-semibold text-gray-800 dark:text-slate-200 uppercase tracking-wider font-sans">
            File History Manager
          </h4>
          <p className="text-[11px] text-gray-500 dark:text-slate-450 mt-1 font-sans">
            Access recent scans and favorite projects offline
          </p>
        </div>

        {/* Tab triggers */}
        <div className="flex bg-gray-100 dark:bg-slate-900 p-0.5 rounded-lg text-xs font-semibold border dark:border-slate-800">
          <button
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1 rounded-md transition-all ${
              filterMode === 'all'
                ? 'bg-white dark:bg-slate-800 text-gray-800 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-slate-400 hover:text-gray-800'
            }`}
            id="tab-all-scans"
          >
            All Scans
          </button>
          <button
            onClick={() => setFilterMode('favorites')}
            className={`px-3 py-1 rounded-md transition-all flex items-center gap-1 ${
              filterMode === 'favorites'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-gray-500 dark:text-slate-400 hover:text-gray-800'
            }`}
            id="tab-favorites"
          >
            <Star className="w-3 h-3 fill-amber-400 stroke-amber-400" />
            Favorites
          </button>
        </div>
      </div>

      {/* Elegant search input bar */}
      <div className="relative">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search items by document title..."
          className="w-full text-xs py-2 pl-8 pr-3 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl outline-none text-gray-750 dark:text-gray-300 focus:border-blue-500 transition-all font-sans"
        />
        <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-3" />
      </div>

      {/* Listing Content Grid layout */}
      <div className="flex-1 space-y-2.5 max-h-[350px] overflow-y-auto pr-1">
        {filteredDocs.length === 0 ? (
          <div className="py-8 flex flex-col items-center justify-center text-center border border-dashed border-gray-150 dark:border-slate-800/60 rounded-2xl p-4 bg-gray-50/30 dark:bg-slate-900/10">
            <FileText className="w-8 h-8 text-gray-300 dark:text-slate-700 mb-1.5" />
            <p className="text-xs text-gray-500 dark:text-slate-450 font-medium">No documents matching filter</p>
            <p className="text-[10px] text-gray-500 mt-1">Create or upload document pages above to populate!</p>
          </div>
        ) : (
          filteredDocs.map((doc) => {
            const dateStr = new Date(doc.createdAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            });

            return (
              <div
                key={doc.id}
                className="group flex items-center justify-between gap-3 p-3 bg-gray-50/60 dark:bg-slate-900/30 border border-gray-200/80 dark:border-slate-800/60 rounded-xl hover:border-blue-500/30 dark:hover:border-blue-400/20 hover:bg-blue-500/[0.01] transition-all"
              >
                {/* File summary detail */}
                <div className="flex-1 min-w-0 flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h5 className="text-xs font-semibold text-gray-800 dark:text-slate-200 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors font-sans">
                      {doc.title || 'Untitled Document scan'}
                    </h5>
                    <div className="flex items-center gap-2 mt-1 text-[10px] text-gray-400 font-medium font-sans">
                      <span className="flex items-center gap-1 font-mono">
                        <Calendar className="w-3 h-3" />
                        {dateStr}
                      </span>
                      <span>•</span>
                      <span className="bg-gray-150 dark:bg-slate-800 px-1.5 py-0.5 rounded-full dark:text-slate-400">
                        {doc.pages.length} page{doc.pages.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Operations column */}
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onToggleFavorite(doc.id)}
                    className="p-1.5 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg text-gray-400 hover:text-amber-500 transition-all"
                    title={doc.isFavorite ? 'Unfavorite Document' : 'Favorite Document'}
                  >
                    <Star
                      className={`w-4 h-4 ${
                        doc.isFavorite
                          ? 'fill-amber-400 stroke-amber-400 text-amber-500'
                          : ''
                      }`}
                    />
                  </button>

                  <button
                    onClick={() => onSelectDocument(doc)}
                    className="p-1.5 hover:bg-blue-500/10 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg text-gray-400 transition-all flex items-center gap-0.5 text-xs font-semibold"
                    title="Open Document in editing panel"
                    id={`doc-select-${doc.id}`}
                  >
                    <Eye className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => onQuickDownloadPDF(doc)}
                    className="p-1.5 hover:bg-blue-500/10 hover:text-blue-500 rounded-lg text-gray-400 transition-all"
                    title="Quick Download Document as PDF"
                  >
                    <FileDown className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => onDeleteDocument(doc.id)}
                    className="p-1.5 hover:bg-red-500/10 hover:text-red-500 rounded-lg text-gray-400 transition-all"
                    title="Permantly delete trace document from system"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
