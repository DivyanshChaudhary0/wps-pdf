import React, { useEffect, useRef, useState } from 'react';
import { useEditor } from '../../context/EditorContext';
import { PDFJSService } from '../../services/pdfjsService';
import type { PDFPageInfo } from '../../types/pdf';
import { TextDetectionLayer } from './TextDetectionLayer';
import { DrawingCanvas } from './DrawingCanvas';

interface PageViewProps {
  pageInfo: PDFPageInfo;
}

export const PageView: React.FC<PageViewProps> = ({ pageInfo }) => {
  const {
    zoom,
    docState,
    whiteouts,
    addedTexts,
    signatures,
    images,
  } = useEditor();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [renderVersion, setRenderVersion] = useState(0);

  const pageIndex = pageInfo.pageIndex;
  const rotation = docState.rotations[pageIndex] || 0;
  const isDeleted = docState.deletedPages.has(pageIndex);

  // Render the PDF page canvas on mount, zoom change, or rotation change
  useEffect(() => {
    let isCancelled = false;
    const canvas = canvasRef.current;
    if (!canvas || isDeleted) return;

    PDFJSService.renderPage(pageIndex, canvas, zoom, rotation)
      .then(() => {
        if (!isCancelled) {
          setRenderVersion((v) => v + 1);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          console.error('Error rendering page:', err);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [pageIndex, zoom, rotation, isDeleted]);

  if (isDeleted) {
    return (
      <div className="w-[500px] h-32 border-2 border-dashed border-red-300 bg-red-50/50 rounded-lg flex items-center justify-center text-red-500 font-medium text-sm my-6">
        <span>Page {pageIndex + 1} has been removed</span>
      </div>
    );
  }

  // Filter modifications belonging to this page
  const pageWhiteouts = whiteouts.filter((w) => w.pageIndex === pageIndex);
  const pageAddedTexts = addedTexts.filter((t) => t.pageIndex === pageIndex);
  const pageSignatures = signatures.filter((s) => s.pageIndex === pageIndex);
  const pageImages = images.filter((img) => img.pageIndex === pageIndex);

  const displayWidth = pageInfo.width * zoom;
  const displayHeight = pageInfo.height * zoom;

  return (
    <div
      ref={containerRef}
      className="relative bg-white pdf-page-shadow my-6 transition-all duration-150 select-none group"
      style={{
        width: `${displayWidth}px`,
        height: `${displayHeight}px`,
      }}
    >
      {/* 1. Underlying PDF Canvas */}
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* 2. Whiteout Rectangles (Erased sections) */}
      {pageWhiteouts.map((box) => (
        <div
          key={box.id}
          className="absolute bg-white z-10 shadow-sm pointer-events-none"
          style={{
            left: `${box.x * zoom}px`,
            top: `${(pageInfo.height - (box.y + box.height)) * zoom}px`,
            width: `${box.width * zoom}px`,
            height: `${box.height * zoom}px`,
          }}
        />
      ))}

      {/* 3. Signatures */}
      {pageSignatures.map((sig) => (
        <div
          key={sig.id}
          className="absolute z-15 cursor-move group/sig hover:ring-1 hover:ring-blue-400 p-0.5"
          style={{
            left: `${sig.x * zoom}px`,
            top: `${(pageInfo.height - (sig.y + sig.height)) * zoom}px`,
            width: `${sig.width * zoom}px`,
            height: `${sig.height * zoom}px`,
          }}
        >
          <img
            src={sig.dataUrl}
            alt="Signature"
            className="w-full h-full object-contain pointer-events-none"
          />
        </div>
      ))}

      {/* 4. Images */}
      {pageImages.map((img) => (
        <div
          key={img.id}
          className="absolute z-15 cursor-move group/img hover:ring-1 hover:ring-emerald-400 p-0.5"
          style={{
            left: `${img.x * zoom}px`,
            top: `${(pageInfo.height - (img.y + img.height)) * zoom}px`,
            width: `${img.width * zoom}px`,
            height: `${img.height * zoom}px`,
          }}
        >
          <img
            src={img.dataUrl}
            alt="Placed asset"
            className="w-full h-full object-contain pointer-events-none"
          />
        </div>
      ))}

      {/* 5. Added Text Boxes */}
      {pageAddedTexts.map((txt) => (
        <div
          key={txt.id}
          className="absolute z-15 p-1 rounded hover:ring-1 hover:ring-orange-400 bg-white/70 backdrop-blur-xs"
          style={{
            left: `${txt.x * zoom}px`,
            top: `${(pageInfo.height - txt.y) * zoom}px`,
          }}
        >
          <span
            className="font-medium whitespace-pre"
            style={{
              fontSize: `${txt.fontSize * zoom}px`,
              color: txt.color,
              fontFamily: txt.fontFamily || 'Helvetica',
            }}
          >
            {txt.text}
          </span>
        </div>
      ))}

      {/* 6. Text Detection & In-Place Editing Layer */}
      <TextDetectionLayer
        pageIndex={pageIndex}
        detectedWords={pageInfo.detectedWords}
        verticalLines={pageInfo.verticalLines}
        horizontalLines={pageInfo.horizontalLines}
        pageWidth={pageInfo.width}
        pageHeight={pageInfo.height}
        zoom={zoom}
        canvasRef={canvasRef}
        renderVersion={renderVersion}
      />

      {/* 7. Drawing / Eraser / Tool Interaction Layer */}
      <DrawingCanvas
        pageIndex={pageIndex}
        width={pageInfo.width}
        height={pageInfo.height}
        zoom={zoom}
      />

      {/* Page Number indicator */}
      <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[11px] font-semibold text-gray-500 bg-gray-200/80 px-2 py-0.5 rounded-full shadow-xs">
        Page {pageIndex + 1}
      </div>
    </div>
  );
};
