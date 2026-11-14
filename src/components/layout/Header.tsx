import React, { useState, useRef, useEffect } from 'react';
import {
  FileText,
  Undo2,
  ZoomIn,
  ZoomOut,
  Download,
  Loader2,
  Upload,
  Pencil,
  Check,
  X,
} from 'lucide-react';
import { useEditor } from '../../context/EditorContext';

export const Header: React.FC = () => {
  const {
    docState,
    zoom,
    setZoom,
    undo,
    canUndo,
    isExporting,
    loadPDF,
    setFileName,
    setIsDownloadModalOpen,
  } = useEditor();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState('');
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTempName(docState.fileName || '');
  }, [docState.fileName]);

  const handleStartRename = () => {
    setTempName(docState.fileName.replace(/\.pdf$/i, ''));
    setIsEditingName(true);
    requestAnimationFrame(() => {
      nameInputRef.current?.focus();
      nameInputRef.current?.select();
    });
  };

  const handleSaveRename = () => {
    let clean = tempName.trim();
    if (!clean) clean = 'document';
    if (!clean.toLowerCase().endsWith('.pdf')) {
      clean += '.pdf';
    }
    setFileName(clean);
    setIsEditingName(false);
  };

  const handleCancelRename = () => {
    setTempName(docState.fileName || '');
    setIsEditingName(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      loadPDF(file);
    }
  };

  return (
    <header className="h-12 bg-white border-b border-gray-200 flex items-center justify-between px-4 select-none z-30 shadow-sm">
      {/* Left: Branding & File Info */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 font-bold text-gray-800 text-sm">
          <div className="w-7 h-7 rounded bg-gradient-to-tr from-orange-600 to-red-500 flex items-center justify-center text-white shadow-sm">
            <FileText className="w-4 h-4" />
          </div>
          <span className="hidden sm:inline bg-gradient-to-r from-red-600 to-orange-500 bg-clip-text text-transparent font-extrabold text-base">
            WPS PDF
          </span>
        </div>

        <div className="h-4 w-[1px] bg-gray-300 mx-1 hidden sm:block" />

        {/* File name display & In-Place Rename */}
        {docState.fileName ? (
          <div className="flex items-center gap-2">
            {isEditingName ? (
              <div className="flex items-center gap-1 bg-white border-2 border-orange-400 rounded px-1.5 py-0.5 shadow-sm">
                <input
                  ref={nameInputRef}
                  type="text"
                  value={tempName}
                  onChange={(e) => setTempName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveRename();
                    if (e.key === 'Escape') handleCancelRename();
                  }}
                  className="text-xs font-semibold text-gray-800 outline-none w-44 sm:w-60 bg-transparent"
                  placeholder="Enter PDF name"
                />
                <span className="text-[11px] font-bold text-gray-400 select-none">.pdf</span>
                <button
                  onClick={handleSaveRename}
                  className="p-0.5 text-emerald-600 hover:bg-emerald-50 rounded"
                  title="Save name (Enter)"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleCancelRename}
                  className="p-0.5 text-gray-400 hover:bg-gray-100 rounded"
                  title="Cancel (Esc)"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div
                onClick={handleStartRename}
                className="group/filename flex items-center gap-1.5 px-2 py-1 rounded hover:bg-gray-100 cursor-pointer transition border border-transparent hover:border-gray-200"
                title="Click to rename document"
              >
                <span className="text-xs font-semibold text-gray-800 group-hover/filename:text-orange-600 max-w-[180px] sm:max-w-[280px] truncate">
                  {docState.fileName}
                </span>
                <Pencil className="w-3 h-3 text-gray-400 group-hover/filename:text-orange-500 opacity-60 group-hover/filename:opacity-100 transition" />
              </div>
            )}

            <button
              onClick={() => fileInputRef.current?.click()}
              className="text-[11px] text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-1 ml-1"
              title="Open different PDF"
            >
              <Upload className="w-3 h-3" />
              Open Another
            </button>
          </div>
        ) : (
          <span className="text-xs text-gray-400">No document open</span>
        )}

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="application/pdf"
          className="hidden"
        />
      </div>

      {/* Middle: Undo & Quick Zoom */}
      <div className="flex items-center gap-1 sm:gap-2">
        <button
          onClick={undo}
          disabled={!canUndo}
          className={`p-1.5 rounded transition ${
            canUndo
              ? 'text-gray-700 hover:bg-gray-100 active:scale-95'
              : 'text-gray-300 cursor-not-allowed'
          }`}
          title="Undo last change (Ctrl+Z)"
        >
          <Undo2 className="w-4 h-4" />
        </button>

        <div className="h-4 w-[1px] bg-gray-200 mx-1" />

        <div className="flex items-center bg-gray-50 border border-gray-200 rounded px-1">
          <button
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
            className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded transition"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-medium text-gray-700 px-2 min-w-[45px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
            className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded transition"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Right: Download PDF with file-name option */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setIsDownloadModalOpen(true)}
          disabled={!docState.arrayBuffer || isExporting}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold shadow-sm transition-all ${
            docState.arrayBuffer && !isExporting
              ? 'bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600 text-white shadow-orange-500/20 hover:shadow active:scale-95'
              : 'bg-gray-200 text-gray-400 cursor-not-allowed'
          }`}
          title="Export and save PDF to your device (with custom name)"
        >
          {isExporting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};
