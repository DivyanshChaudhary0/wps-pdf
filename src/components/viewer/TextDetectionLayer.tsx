import React, { useState } from 'react';
import { useEditor } from '../../context/EditorContext';
import type { DetectedWord } from '../../types/pdf';
import type { TextElement } from '../../types/editor';
import { InlineTextEditor } from './InlineTextEditor';

interface TextDetectionLayerProps {
  pageIndex: number;
  detectedWords: DetectedWord[];
  pageHeight: number;
  zoom: number;
  canvasRef?: React.RefObject<HTMLCanvasElement | null>;
}

/**
 * Sample the dominant non-white ink color AND stroke density from the rendered canvas
 * at the bounding box of a word to automatically detect font color and bold weight.
 */
function sampleWordColorAndBold(
  canvas: HTMLCanvasElement | null,
  cx: number,
  cy: number,
  cwidth: number,
  cheight: number,
  zoom: number,
  initialBold: boolean
): { color: string; isBold: boolean } {
  if (!canvas) return { color: '#000000', isBold: initialBold };
  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return { color: '#000000', isBold: initialBold };

    const dpr = window.devicePixelRatio || 1;
    const sx = Math.max(0, Math.floor(cx * zoom * dpr));
    const sy = Math.max(0, Math.floor(cy * zoom * dpr));
    const sw = Math.min(canvas.width - sx, Math.max(1, Math.floor(cwidth * zoom * dpr)));
    const sh = Math.min(canvas.height - sy, Math.max(1, Math.floor(cheight * zoom * dpr)));
    if (sw <= 0 || sh <= 0) return { color: '#000000', isBold: initialBold };

    const imgData = ctx.getImageData(sx, sy, sw, sh);
    const data = imgData.data;

    let minBrightness = 765;
    let bestR = 0, bestG = 0, bestB = 0;
    let inkPixelCount = 0;
    let validPixels = 0;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
      if (a < 80) continue;
      validPixels++;
      const brightness = r + g + b;
      if (brightness > 600) continue; // skip white/near-white background

      inkPixelCount++;
      if (brightness < minBrightness) {
        minBrightness = brightness;
        bestR = r; bestG = g; bestB = b;
      }
    }

    // Heavy bold strokes fill 18%+ of character bounding box
    const inkRatio = validPixels > 0 ? inkPixelCount / validPixels : 0;
    const isBold = initialBold || inkRatio >= 0.18;

    const hexColor = `#${bestR.toString(16).padStart(2, '0')}${bestG.toString(16).padStart(2, '0')}${bestB.toString(16).padStart(2, '0')}`;
    return { color: hexColor, isBold };
  } catch {
    return { color: '#000000', isBold: initialBold };
  }
}

/**
 * Build the CSS fontFamily string from a DetectedWord's metadata.
 */
function buildCssFontFamily(word: DetectedWord): string {
  if (word.cssFontFamily) return word.cssFontFamily;
  const cat = word.familyCategory || word.fontFamily || 'sans-serif';
  if (cat === 'serif') return '"Times New Roman", Times, Georgia, serif';
  if (cat === 'monospace') return '"Courier New", Courier, monospace';
  return 'Arial, Helvetica, -apple-system, sans-serif';
}

export const TextDetectionLayer: React.FC<TextDetectionLayerProps> = ({
  pageIndex,
  detectedWords,
  pageHeight: _pageHeight,
  zoom,
  canvasRef,
}) => {
  const {
    activeTool,
    setActiveTool,
    editedTexts,
    saveTextEdit,
    deleteTextElement,
  } = useEditor();

  const [activeEditingElement, setActiveEditingElement] = useState<TextElement | null>(null);

  const handleWordTrigger = (e: React.MouseEvent, word: DetectedWord) => {
    e.stopPropagation();

    if (activeTool !== 'edit-text') {
      setActiveTool('edit-text');
    }

    // If already edited, re-open the editor with existing values
    const existing = editedTexts.find((item) => item.id === word.id);
    if (existing) {
      setActiveEditingElement(existing);
      return;
    }

    // Sample the exact ink color AND real bold stroke weight from the rendered canvas
    const { color: detectedColor, isBold: detectedBold } = sampleWordColorAndBold(
      canvasRef?.current || null,
      word.cx, word.cy, word.cwidth, word.cheight,
      zoom,
      !!word.isBold
    );

    const newElement: TextElement = {
      id: word.id,
      pageIndex,
      originalText: word.text,
      currentText: word.text,
      isDeleted: false,
      screenX: word.cx,
      screenY: word.cy,
      screenWidth: word.cwidth,
      screenHeight: word.cheight,
      pdfX: word.pdfX,
      pdfY: word.pdfY,
      pdfWidth: word.pdfWidth,
      pdfHeight: word.pdfHeight,
      fontSize: word.fontSize,
      fontFamily: word.fontFamily || 'sans-serif',
      cssFontFamily: word.cssFontFamily,
      familyCategory: word.familyCategory,
      isBold: detectedBold,
      isItalic: word.isItalic,
      maxWidth: word.maxWidth,
      color: detectedColor,
    };

    setActiveEditingElement(newElement);
  };

  /*
   * Clean padding around the whiteout cover so it 100% hides all anti-aliased edges
   * without encroaching into adjacent rows.
   */
  const padX = 2;
  const padY = 1;

  return (
    <div className="absolute inset-0 z-30 pointer-events-auto">
      {/* ──────────────────────────────────
          1.  Word hit-targets & cover patches
          ────────────────────────────────── */}
      {detectedWords.map((word) => {
        const isCurrentlyEditing = activeEditingElement?.id === word.id;
        const edit = editedTexts.find((item) => item.id === word.id);
        const isDeleted = edit?.isDeleted;
        const isModified = edit && !edit.isDeleted && edit.currentText !== word.text;
        const needsCover = isDeleted || isModified || isCurrentlyEditing;

        // Position and size at zoom
        const editFontSize = edit?.fontSize || word.fontSize;
        const sizeRatio = editFontSize / word.fontSize;
        const extraH = sizeRatio > 1 ? (sizeRatio - 1) * word.cheight * zoom : 0;

        const left = word.cx * zoom - padX;
        const top  = word.cy * zoom - padY;

        // Cover width covers whichever is wider: original word or replacement text
        const currentTextLen = (edit?.currentText || word.text).length;
        const estimatedTextW = currentTextLen * (editFontSize * zoom * 0.62);
        const minW = Math.max(word.cwidth * zoom, estimatedTextW) + padX * 2;
        const minH = word.cheight * zoom + padY * 2 + extraH;

        const cssFontFamily = edit?.cssFontFamily || buildCssFontFamily(word);
        const isBold   = edit?.isBold   ?? word.isBold;
        const isItalic = edit?.isItalic  ?? word.isItalic;
        const fontSize = edit?.fontSize  || word.fontSize;
        const textColor = edit?.color || '#000000';

        return (
          <div
            key={word.id}
            onClick={(e) => {
              if (activeTool === 'edit-text') handleWordTrigger(e, word);
            }}
            onDoubleClick={(e) => handleWordTrigger(e, word)}
            className={`absolute select-none ${
              needsCover ? '' : 'cursor-text hover:bg-blue-400/15 hover:ring-1 hover:ring-blue-400 rounded-xs'
            }`}
            style={{
              left:      `${needsCover ? left : word.cx * zoom}px`,
              top:       `${needsCover ? top  : word.cy * zoom}px`,
              minWidth:  `${needsCover ? minW : Math.max(8, word.cwidth * zoom)}px`,
              minHeight: `${needsCover ? minH : Math.max(10, word.cheight * zoom)}px`,
              width:     needsCover ? 'max-content' : undefined,
              height:    needsCover ? 'max-content' : undefined,
              ...(needsCover
                ? { background: '#ffffff', zIndex: 35 }   // solid white covers old canvas text
                : {}),
            }}
            title={needsCover ? undefined : 'Double-click to edit'}
          >
            {/* When text was modified, render the NEW text on the white cover (NEVER while currently editing it!) */}
            {isModified && !isCurrentlyEditing && (
              <div
                style={{
                  padding: `${padY}px ${padX}px`,
                  whiteSpace: 'pre',
                  fontSize: `${fontSize * zoom}px`,
                  fontFamily: cssFontFamily,
                  fontWeight: isBold ? 700 : 400,
                  fontStyle: isItalic ? 'italic' : 'normal',
                  color: textColor,
                  lineHeight: 1.0,
                  width: 'max-content',
                }}
              >
                {edit.currentText}
              </div>
            )}

            {/* When deleted, the solid white div alone is enough */}
          </div>
        );
      })}

      {/* ──────────────────────────────────
          2.  Direct on-page inline editor
          ────────────────────────────────── */}
      {activeEditingElement && (
        <InlineTextEditor
          element={activeEditingElement}
          zoom={zoom}
          onSave={(updated) => {
            saveTextEdit(updated);
            setActiveEditingElement(null);
          }}
          onDelete={(el) => {
            deleteTextElement(el);
            setActiveEditingElement(null);
          }}
          onClose={() => setActiveEditingElement(null)}
        />
      )}
    </div>
  );
};
