import React, { useRef } from 'react';
import { useEditor } from '../../context/EditorContext';
import { PageView } from './PageView';

export const PDFViewer: React.FC = () => {
  const { docState, activeTool } = useEditor();
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={containerRef}
      className={`flex-1 overflow-auto bg-[#eef2f6] flex flex-col items-center py-8 px-4 ${
        activeTool === 'hand' ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
    >
      <div className="flex flex-col items-center gap-6">
        {docState.pages.map((pageInfo) => (
          <PageView key={pageInfo.pageIndex} pageInfo={pageInfo} />
        ))}
      </div>
    </div>
  );
};
