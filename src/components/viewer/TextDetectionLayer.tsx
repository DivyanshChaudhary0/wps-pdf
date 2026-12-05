import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useEditor } from '../../context/EditorContext';
import type { DetectedWord, HorizontalLine, VerticalLine } from '../../types/pdf';
import type { TextElement } from '../../types/editor';
import { InlineTextEditor } from './InlineTextEditor';
import { computePageTextShifts, measureCssTextWidth } from '../../utils/textReflow';

interface TextDetectionLayerProps {
  pageIndex: number;
  detectedWords: DetectedWord[];
  verticalLines?: VerticalLine[];
  horizontalLines?: HorizontalLine[];
  pageWidth: number;
  pageHeight: number;
  zoom: number;
  canvasRef?: React.RefObject<HTMLCanvasElement | null>;
  renderVersion?: number;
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

/**
 * Renders a crisp high-DPI crop of an unedited PDF word at its shifted vertical position.
 */
const ShiftedWordSnapshot: React.FC<{
  word: DetectedWord;
  zoom: number;
  pageWidth: number;
  canvasRef?: React.RefObject<HTMLCanvasElement | null>;
  renderVersion?: number;
}> = ({ word, zoom, pageWidth, canvasRef, renderVersion = 0 }) => {
  const snapRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const src = canvasRef?.current;
    const dst = snapRef.current;
    if (!src || !dst || src.width === 0 || src.height === 0) return;

    const cssPageWidth = pageWidth * zoom;
    if (cssPageWidth <= 0) return;

    const scale = src.width / cssPageWidth;
    const pad = 1;
    const sx = Math.max(0, Math.floor((word.cx - pad) * zoom * scale));
    const sy = Math.max(0, Math.floor((word.cy - pad) * zoom * scale));
    const sw = Math.min(src.width - sx, Math.max(1, Math.ceil((word.cwidth + pad * 2) * zoom * scale)));
    const sh = Math.min(src.height - sy, Math.max(1, Math.ceil((word.cheight + pad * 2) * zoom * scale)));

    if (sw <= 0 || sh <= 0) return;

    dst.width = sw;
    dst.height = sh;
    dst.style.width = `${sw / scale}px`;
    dst.style.height = `${sh / scale}px`;

    const ctx = dst.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, sw, sh);
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
  }, [word, zoom, pageWidth, canvasRef, renderVersion]);

  if (renderVersion <= 0) {
    return (
      <span
        className="pointer-events-none whitespace-pre block"
        style={{
          fontSize: `${word.fontSize * zoom}px`,
          fontFamily: buildCssFontFamily(word),
          fontWeight: word.isBold ? 700 : 400,
          fontStyle: word.isItalic ? 'italic' : 'normal',
          color: '#000000',
          lineHeight: 1.0,
        }}
      >
        {word.text}
      </span>
    );
  }

  return (
    <canvas
      ref={snapRef}
      className="pointer-events-none block"
      style={{
        mixBlendMode: 'multiply',
        marginLeft: `${-1 * zoom}px`,
        marginTop: `${-1 * zoom}px`,
      }}
    />
  );
};

export const TextDetectionLayer: React.FC<TextDetectionLayerProps> = ({
  pageIndex,
  detectedWords,
  verticalLines = [],
  horizontalLines = [],
  pageWidth,
  pageHeight: _pageHeight,
  zoom,
  canvasRef,
  renderVersion = 0,
}) => {
  const {
    activeTool,
    setActiveTool,
    editedTexts,
    saveTextEdit,
    deleteTextElement,
  } = useEditor();

  const [activeEditingElement, setActiveEditingElement] = useState<TextElement | null>(null);
  const [draftEdit, setDraftEdit] = useState<TextElement | null>(null);

  const pageEdits = useMemo(
    () => editedTexts.filter((item) => item.pageIndex === pageIndex),
    [editedTexts, pageIndex]
  );

  const { shiftByWordId } = useMemo(
    () =>
      computePageTextShifts({
        detectedWords,
        editedTexts: pageEdits,
        verticalLines,
        horizontalLines,
        measureWidth: measureCssTextWidth,
        draftEdit,
      }),
    [detectedWords, pageEdits, verticalLines, horizontalLines, draftEdit]
  );

  const handleWordTrigger = (e: React.MouseEvent, word: DetectedWord) => {
    e.stopPropagation();

    if (activeTool !== 'edit-text') {
      setActiveTool('edit-text');
    }

    // If already edited, re-open the editor with existing values
    const existing = pageEdits.find((item) => item.id === word.id);
    if (existing) {
      setActiveEditingElement(existing);
      setDraftEdit(existing);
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
    setDraftEdit(newElement);
  };

  /*
   * Clean padding around the whiteout cover so it 100% hides all anti-aliased edges
   * without encroaching into adjacent rows.
   */
  const padX = 2;
  const padY = 1;

  return (
    <div className="absolute inset-0 z-30 pointer-events-auto">
      {/* ─────────────────────────────────────────────────────────────
          PASS 1: Whiteout covers at ORIGINAL positions (below shifted text)
          ───────────────────────────────────────────────────────────── */}
      {detectedWords.map((word) => {
        const isCurrentlyEditing = activeEditingElement?.id === word.id;
        const edit = pageEdits.find((item) => item.id === word.id);
        const shiftY = shiftByWordId.get(word.id) || 0;
        const isDeleted = edit?.isDeleted;
        const isModified = edit && !edit.isDeleted && edit.currentText !== word.text;
        const needsOriginalCover = isDeleted || isModified || isCurrentlyEditing || shiftY > 0.5;

        if (!needsOriginalCover) return null;

        return (
          <div
            key={`cover-${word.id}`}
            className="absolute pointer-events-none"
            style={{
              left: `${word.cx * zoom - padX}px`,
              top: `${word.cy * zoom - padY}px`,
              width: `${word.cwidth * zoom + padX * 2}px`,
              height: `${word.cheight * zoom + padY * 2}px`,
              background: '#ffffff',
              zIndex: 32,
            }}
          />
        );
      })}

      {/* ─────────────────────────────────────────────────────────────
          PASS 2: Word hit-targets, shifted words, and modified wrapped text
          ───────────────────────────────────────────────────────────── */}
      {detectedWords.map((word) => {
        const isCurrentlyEditing = activeEditingElement?.id === word.id;
        const edit = pageEdits.find((item) => item.id === word.id);
        const shiftY = shiftByWordId.get(word.id) || 0;
        const isDeleted = edit?.isDeleted;
        const isModified = edit && !edit.isDeleted && edit.currentText !== word.text;
        const isShiftedUnedited = !isDeleted && !isModified && !isCurrentlyEditing && shiftY > 0.5;

        if (isDeleted || isCurrentlyEditing) {
          return null;
        }

        // Position and size at zoom (offset vertically when shifted by wrapped text above)
        const editFontSize = edit?.fontSize || word.fontSize;
        const sizeRatio = editFontSize / word.fontSize;
        const extraH = sizeRatio > 1 ? (sizeRatio - 1) * word.cheight * zoom : 0;

        const shiftedCy = word.cy + shiftY;
        const left = word.cx * zoom - padX;
        const top = shiftedCy * zoom - padY;

        // Column-constrained max width so whiteout & wrapped text never cross into adjacent columns
        const maxColWidthPx = Math.max(
          word.cwidth * zoom,
          (edit?.maxWidth || word.maxWidth || Math.max(word.cwidth, 250)) * zoom
        );
        const minW = word.cwidth * zoom + padX * 2;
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
              isModified ? '' : 'cursor-text hover:bg-blue-400/15 hover:ring-1 hover:ring-blue-400 rounded-xs'
            }`}
            style={{
              left:      `${isModified ? left : word.cx * zoom}px`,
              top:       `${isModified ? top  : shiftedCy * zoom}px`,
              minWidth:  `${isModified ? minW : Math.max(8, word.cwidth * zoom)}px`,
              maxWidth:  isModified ? `${maxColWidthPx + padX * 2}px` : undefined,
              minHeight: `${isModified ? minH : Math.max(10, word.cheight * zoom)}px`,
              width:     isModified ? 'fit-content' : undefined,
              height:    isModified ? 'fit-content' : undefined,
              zIndex:    isModified ? 34 : 35,
              ...(isModified ? { background: '#ffffff' } : {}),
            }}
            title={isModified ? undefined : 'Double-click to edit'}
          >
            {/* When text was modified, render the NEW text wrapped inside the same column */}
            {isModified && (
              <div
                style={{
                  padding: `${padY}px ${padX}px`,
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'break-word',
                  wordBreak: 'break-word',
                  fontSize: `${fontSize * zoom}px`,
                  fontFamily: cssFontFamily,
                  fontWeight: isBold ? 700 : 400,
                  fontStyle: isItalic ? 'italic' : 'normal',
                  color: textColor,
                  lineHeight: 1.2,
                  maxWidth: `${maxColWidthPx}px`,
                }}
              >
                {edit.currentText}
              </div>
            )}

            {/* When unedited word shifted down due to wrapping above, draw crisp snapshot */}
            {isShiftedUnedited && (
              <ShiftedWordSnapshot
                word={word}
                zoom={zoom}
                pageWidth={pageWidth}
                canvasRef={canvasRef}
                renderVersion={renderVersion}
              />
            )}
          </div>
        );
      })}

      {/* ──────────────────────────────────
          3.  Direct on-page inline editor
          ────────────────────────────────── */}
      {activeEditingElement && (
        <InlineTextEditor
          element={activeEditingElement}
          zoom={zoom}
          displayOffsetY={shiftByWordId.get(activeEditingElement.id) || 0}
          onDraftChange={setDraftEdit}
          onSave={(updated) => {
            saveTextEdit(updated);
            setActiveEditingElement(null);
            setDraftEdit(null);
          }}
          onDelete={(el) => {
            deleteTextElement(el);
            setActiveEditingElement(null);
            setDraftEdit(null);
          }}
          onClose={() => {
            setActiveEditingElement(null);
            setDraftEdit(null);
          }}
        />
      )}
    </div>
  );
};
