import React, { useRef, useState } from 'react';
import { useEditor } from '../../context/EditorContext';

interface DrawingCanvasProps {
  pageIndex: number;
  width: number;
  height: number;
  zoom: number;
}

export const DrawingCanvas: React.FC<DrawingCanvasProps> = ({
  pageIndex,
  width,
  height,
  zoom,
}) => {
  const {
    activeTool,
    activeColor,
    activePenSize,
    addWhiteout,
    addDrawing,
    addTextBox,
    activeFontSize,
  } = useEditor();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [currentBox, setCurrentBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const currentStroke = useRef<{ x: number; y: number }[]>([]);

  const isInteractive =
    activeTool === 'pen' ||
    activeTool === 'highlighter' ||
    activeTool === 'eraser' ||
    activeTool === 'add-text';

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isInteractive) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (activeTool === 'add-text') {
      // Place new text box at click
      const pdfX = x / zoom;
      const pdfY = height - y / zoom; // convert to PDF bottom-left points
      addTextBox({
        id: `text-${Date.now()}`,
        pageIndex,
        text: 'New Text',
        x: pdfX,
        y: pdfY,
        width: 100,
        height: 20,
        fontSize: activeFontSize,
        fontFamily: 'Helvetica',
        color: activeColor,
      });
      return;
    }

    setIsDrawing(true);
    setDragStart({ x, y });

    if (activeTool === 'pen' || activeTool === 'highlighter') {
      currentStroke.current = [{ x, y }];
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !dragStart) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;

    if (activeTool === 'eraser') {
      // Calculate drag rectangle
      const x = Math.min(dragStart.x, currentX);
      const y = Math.min(dragStart.y, currentY);
      const w = Math.abs(currentX - dragStart.x);
      const h = Math.abs(currentY - dragStart.y);
      setCurrentBox({ x, y, w, h });
    } else if (activeTool === 'pen' || activeTool === 'highlighter') {
      currentStroke.current.push({ x: currentX, y: currentY });

      // Draw real-time stroke on canvas
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = activeTool === 'highlighter' ? activePenSize * 4 : activePenSize;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = activeTool === 'highlighter' ? 0.35 : 1.0;

      const pts = currentStroke.current;
      if (pts.length > 1) {
        ctx.beginPath();
        ctx.moveTo(pts[pts.length - 2].x, pts[pts.length - 2].y);
        ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  const handleMouseUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);

    if (activeTool === 'eraser' && currentBox && currentBox.w > 4 && currentBox.h > 4) {
      // Commit whiteout rectangle
      // Convert canvas pixels to native PDF points (PDF coordinate system origin is bottom-left)
      const pdfX = currentBox.x / zoom;
      const pdfY = height - (currentBox.y + currentBox.h) / zoom;
      const pdfW = currentBox.w / zoom;
      const pdfH = currentBox.h / zoom;

      addWhiteout({
        id: `whiteout-${Date.now()}`,
        pageIndex,
        x: pdfX,
        y: pdfY,
        width: pdfW,
        height: pdfH,
        fillColor: '#FFFFFF',
      });
      setCurrentBox(null);
    } else if (activeTool === 'pen' || activeTool === 'highlighter') {
      if (currentStroke.current.length > 1) {
        addDrawing({
          id: `draw-${Date.now()}`,
          pageIndex,
          type: activeTool,
          color: activeColor,
          size: activePenSize,
          opacity: activeTool === 'highlighter' ? 0.35 : 1.0,
          points: [...currentStroke.current],
        });
      }
      currentStroke.current = [];
    }

    setDragStart(null);
  };

  return (
    <div
      className={`absolute inset-0 ${
        isInteractive ? 'z-40 pointer-events-auto' : 'z-10 pointer-events-none'
      }`}
    >
      <canvas
        ref={canvasRef}
        width={width * zoom}
        height={height * zoom}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`w-full h-full ${
          isInteractive
            ? activeTool === 'eraser'
              ? 'cursor-crosshair pointer-events-auto'
              : activeTool === 'add-text'
              ? 'cursor-text pointer-events-auto'
              : 'cursor-crosshair pointer-events-auto'
            : 'pointer-events-none'
        }`}
      />

      {/* Visual drag box for Eraser */}
      {currentBox && (
        <div
          className="absolute border-2 border-dashed border-red-500 bg-white/80 shadow-md pointer-events-none transition-none"
          style={{
            left: `${currentBox.x}px`,
            top: `${currentBox.y}px`,
            width: `${currentBox.w}px`,
            height: `${currentBox.h}px`,
          }}
        >
          <span className="text-[10px] font-bold text-red-600 bg-white px-1 shadow-sm absolute -top-5 left-0">
            Erasing
          </span>
        </div>
      )}
    </div>
  );
};
