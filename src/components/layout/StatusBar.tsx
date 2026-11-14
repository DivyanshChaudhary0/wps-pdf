import React from 'react';
import { useEditor } from '../../context/EditorContext';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const StatusBar: React.FC = () => {
  const { docState, currentPage, setCurrentPage, zoom, setZoom } = useEditor();

  if (docState.numPages === 0) return null;

  return (
    <footer className="h-7 bg-white border-t border-gray-200 flex items-center justify-between px-4 text-xs text-gray-600 select-none z-20">
      {/* Left: Page Navigator */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          className="p-0.5 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
          title="Previous Page"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <span className="font-medium text-gray-700">
          Page {currentPage} of {docState.numPages}
        </span>

        <button
          onClick={() => setCurrentPage(Math.min(docState.numPages, currentPage + 1))}
          disabled={currentPage >= docState.numPages}
          className="p-0.5 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
          title="Next Page"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Right: Quick View Modes & Zoom slider */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => setZoom(1.0)}
          className="text-[11px] text-gray-500 hover:text-orange-600 hover:underline"
        >
          100%
        </button>
        <button
          onClick={() => setZoom(1.35)}
          className="text-[11px] text-gray-500 hover:text-orange-600 hover:underline"
        >
          Fit Width
        </button>

        <div className="flex items-center gap-2">
          <input
            type="range"
            min="0.5"
            max="2.5"
            step="0.05"
            value={zoom}
            onChange={(e) => setZoom(parseFloat(e.target.value))}
            className="w-24 accent-orange-500 cursor-pointer h-1.5"
          />
          <span className="text-[11px] font-semibold text-gray-700 min-w-[36px] text-right">
            {Math.round(zoom * 100)}%
          </span>
        </div>
      </div>
    </footer>
  );
};
