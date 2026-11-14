import React, { useState, useEffect, useRef } from 'react';
import { useEditor } from '../../context/EditorContext';
import { Download, X, FileText, CheckCircle2, Loader2, Sparkles } from 'lucide-react';

export const DownloadModal: React.FC = () => {
  const {
    isDownloadModalOpen,
    setIsDownloadModalOpen,
    downloadPDF,
    docState,
    editedTexts,
    whiteouts,
    addedTexts,
    signatures,
    images,
    isExporting,
    setFileName,
  } = useEditor();

  const [nameInput, setNameInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isDownloadModalOpen) {
      // Derive nice default name: if it doesn't already have _edited, add it
      const current = docState.fileName || 'document.pdf';
      const cleanBase = current.replace(/\.pdf$/i, '');
      const defaultName = cleanBase.endsWith('_edited') ? cleanBase : `${cleanBase}_edited`;
      setNameInput(defaultName);

      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [isDownloadModalOpen, docState.fileName]);

  if (!isDownloadModalOpen) return null;

  const handleDownload = () => {
    let finalName = nameInput.trim();
    if (!finalName) {
      finalName = 'document_edited';
    }
    if (!finalName.toLowerCase().endsWith('.pdf')) {
      finalName += '.pdf';
    }
    // Update active document title
    setFileName(finalName);
    // Trigger download
    downloadPDF(finalName);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !isExporting) {
      e.preventDefault();
      handleDownload();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsDownloadModalOpen(false);
    }
  };

  const modifiedCount = editedTexts.length + whiteouts.length + addedTexts.length + signatures.length + images.length;
  const activePages = docState.numPages - docState.deletedPages.size;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={() => setIsDownloadModalOpen(false)}
      onKeyDown={handleKeyDown}
    >
      <div
        className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-100 transform transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-500 to-red-500 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-white/20 rounded-lg">
              <Download className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold">Download Modified PDF</h2>
              <p className="text-xs text-orange-100">Set the file name and export to your device</p>
            </div>
          </div>
          <button
            onClick={() => setIsDownloadModalOpen(false)}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/20 transition"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* File Name Field */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
              Save As File Name
            </label>
            <div className="flex items-center rounded-lg border-2 border-orange-400 focus-within:border-orange-500 bg-white shadow-xs overflow-hidden">
              <div className="pl-3 pr-2 py-2 text-gray-400">
                <FileText className="w-4 h-4 text-orange-500" />
              </div>
              <input
                ref={inputRef}
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Enter file name"
                className="w-full py-2 text-sm text-gray-800 font-medium outline-none bg-transparent"
                spellCheck={false}
              />
              <span className="px-3 py-2 text-xs font-bold text-gray-400 bg-gray-50 border-l border-gray-200 select-none">
                .pdf
              </span>
            </div>
            <p className="text-[11px] text-gray-500 mt-1.5">
              The modified PDF will be downloaded directly to your Downloads folder.
            </p>
          </div>

          {/* Document Summary Badge */}
          <div className="bg-gray-50 rounded-lg p-3.5 border border-gray-200/80 space-y-2">
            <div className="flex items-center justify-between text-xs text-gray-600">
              <span className="font-medium flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-orange-500" />
                Edits & Modifications:
              </span>
              <span className="font-bold text-gray-800">
                {modifiedCount > 0 ? `${modifiedCount} applied` : 'None'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-gray-600">
              <span className="font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                Total Pages:
              </span>
              <span className="font-bold text-gray-800">{activePages} pages</span>
            </div>
            <div className="flex items-center justify-between text-xs text-gray-600">
              <span className="font-medium">Original Document:</span>
              <span className="font-medium text-gray-500 truncate max-w-[200px]" title={docState.fileName}>
                {docState.fileName}
              </span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-gray-50 px-6 py-3.5 border-t border-gray-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setIsDownloadModalOpen(false)}
            disabled={isExporting}
            className="px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-200/70 rounded-lg transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={isExporting}
            className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 rounded-lg shadow-sm shadow-orange-500/25 active:scale-95 transition"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download PDF</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};