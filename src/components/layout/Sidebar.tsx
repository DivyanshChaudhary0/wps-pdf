import React from 'react';
import { useEditor } from '../../context/EditorContext';
import { RotateCw, Trash2, Eye } from 'lucide-react';

export const Sidebar: React.FC = () => {
  const {
    docState,
    currentPage,
    setCurrentPage,
    rotatePage,
    deletePage,
  } = useEditor();

  if (docState.numPages === 0) return null;

  return (
    <aside className="w-48 bg-white border-r border-gray-200 flex flex-col h-full select-none z-10 shrink-0">
      <div className="p-2.5 border-b border-gray-100 flex items-center justify-between text-xs font-bold text-gray-600 bg-gray-50/50">
        <span>Page Thumbnails</span>
        <span className="text-[11px] font-normal text-gray-400">
          {docState.numPages} pages
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {docState.pages.map((_, idx) => {
          const isDeleted = docState.deletedPages.has(idx);
          const isCurrent = currentPage === idx + 1;
          const rotation = docState.rotations[idx] || 0;

          if (isDeleted) {
            return (
              <div
                key={idx}
                className="p-2 rounded border border-dashed border-red-300 bg-red-50 text-red-600 text-xs flex items-center justify-between"
              >
                <span>Page {idx + 1} (Deleted)</span>
              </div>
            );
          }

          return (
            <div
              key={idx}
              onClick={() => setCurrentPage(idx + 1)}
              className={`group relative rounded-lg border-2 transition-all p-1 cursor-pointer flex flex-col items-center bg-gray-50 hover:bg-gray-100 ${
                isCurrent
                  ? 'border-orange-500 shadow-md ring-2 ring-orange-200 bg-white'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              {/* Thumbnail Container */}
              <div className="relative w-full aspect-[1/1.4] bg-white border border-gray-200 shadow-sm rounded flex items-center justify-center overflow-hidden">
                <span className="text-gray-300 text-2xl font-bold">{idx + 1}</span>

                {/* Hover Quick Page Actions */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      rotatePage(idx, 'cw');
                    }}
                    className="p-1 rounded bg-white text-gray-800 hover:bg-gray-100 shadow"
                    title="Rotate 90°"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deletePage(idx);
                    }}
                    className="p-1 rounded bg-white text-red-600 hover:bg-red-50 shadow"
                    title="Delete page"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Page Number & info */}
              <div className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-gray-600">
                {isCurrent && <Eye className="w-3 h-3 text-orange-500" />}
                <span>Page {idx + 1}</span>
                {rotation !== 0 && (
                  <span className="text-[9px] bg-gray-200 text-gray-600 px-1 rounded">
                    {rotation}°
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
