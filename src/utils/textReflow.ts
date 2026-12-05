import type { TextElement } from '../types/editor';
import type { DetectedWord, HorizontalLine, VerticalLine } from '../types/pdf';

export type TextWidthMeasurer = (text: string, fontSize: number, element: TextElement) => number;

/**
 * Wrap text to fit inside maxWidth using the supplied width measurer.
 * Breaks on spaces first and falls back to character-level breaks for long unbroken tokens.
 */
export function wrapTextWithMeasurer(
  rawText: string,
  maxWidth: number,
  measureWidth: (s: string) => number
): string[] {
  if (!rawText) return [];
  const lines: string[] = [];
  const rawLines = rawText.split('\n');

  for (const rLine of rawLines) {
    if (rLine === '') {
      lines.push('');
      continue;
    }

    const words = rLine.split(' ');
    let currentLine = '';

    for (const w of words) {
      const testLine = currentLine ? `${currentLine} ${w}` : w;
      if (measureWidth(testLine) <= maxWidth) {
        currentLine = testLine;
        continue;
      }

      if (currentLine) {
        lines.push(currentLine);
        currentLine = '';
      }

      if (measureWidth(w) <= maxWidth) {
        currentLine = w;
        continue;
      }

      // Single unbroken word exceeds column width: break character-by-character
      let chunk = '';
      for (const ch of w) {
        const nextChunk = chunk + ch;
        if (measureWidth(nextChunk) > maxWidth && chunk) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk = nextChunk;
        }
      }
      currentLine = chunk;
    }

    if (currentLine) {
      lines.push(currentLine);
    }
  }

  return lines;
}

/**
 * Browser Canvas 2D text width measurer matching InlineTextEditor / TextDetectionLayer CSS typography.
 */
let cachedMeasureCtx: CanvasRenderingContext2D | null = null;
export function measureCssTextWidth(text: string, fontSize: number, element: TextElement): number {
  if (!text) return 0;
  if (typeof document === 'undefined') {
    return text.length * fontSize * 0.58;
  }
  if (!cachedMeasureCtx) {
    const canvas = document.createElement('canvas');
    cachedMeasureCtx = canvas.getContext('2d');
  }
  const ctx = cachedMeasureCtx;
  if (!ctx) return text.length * fontSize * 0.58;

  const weight = element.isBold ? '700' : '400';
  const style = element.isItalic ? 'italic' : 'normal';
  const family =
    element.cssFontFamily ||
    (element.familyCategory === 'serif'
      ? '"Times New Roman", Times, Georgia, serif'
      : element.familyCategory === 'monospace'
      ? '"Courier New", Courier, monospace'
      : 'Arial, Helvetica, -apple-system, sans-serif');

  ctx.font = `${style} ${weight} ${fontSize}px ${family}`;
  return ctx.measureText(text).width;
}

export interface PageReflowResult {
  shiftByWordId: Map<string, number>;
  linesByEditId: Map<string, string[]>;
}

/**
 * Compute downward Y shifts (in scale-1.0 viewport / PDF points) for all words on a page
 * when edited text items wrap onto extra lines inside a table column or vertical block.
 */
export function computePageTextShifts(params: {
  detectedWords: DetectedWord[];
  editedTexts: TextElement[];
  verticalLines?: VerticalLine[];
  horizontalLines?: HorizontalLine[];
  measureWidth: TextWidthMeasurer;
  draftEdit?: TextElement | null;
}): PageReflowResult {
  const {
    detectedWords,
    editedTexts,
    verticalLines = [],
    horizontalLines = [],
    measureWidth,
    draftEdit = null,
  } = params;

  const shiftByWordId = new Map<string, number>();
  const linesByEditId = new Map<string, string[]>();

  // Merge saved edits with optional live draft edit
  const effectiveEditsMap = new Map<string, TextElement>();
  for (const edit of editedTexts) {
    effectiveEditsMap.set(edit.id, edit);
  }
  if (draftEdit) {
    effectiveEditsMap.set(draftEdit.id, draftEdit);
  }

  const wordById = new Map<string, DetectedWord>();
  for (const w of detectedWords) {
    wordById.set(w.id, w);
  }

  // Sort active edits top-to-bottom so cumulative shifts cascade cleanly
  const activeEdits = Array.from(effectiveEditsMap.values())
    .filter((e) => !e.isDeleted)
    .sort((a, b) => a.screenY - b.screenY);

  for (const edit of activeEdits) {
    const baseWord = wordById.get(edit.id);
    const maxWidth = Math.max(
      edit.screenWidth,
      edit.maxWidth || baseWord?.maxWidth || Math.max(edit.screenWidth, 250)
    );
    const lines = wrapTextWithMeasurer(edit.currentText || '', maxWidth, (s) =>
      measureWidth(s, Math.max(6, edit.fontSize), edit)
    );
    linesByEditId.set(edit.id, lines);

    const lineCount = Math.max(1, lines.length);
    const baseFontSize = baseWord?.fontSize || edit.fontSize;
    const lineHeight = Math.max(6, edit.fontSize) * 1.2;
    const extraFromLines = (lineCount - 1) * lineHeight;
    const extraFromSize = lineCount > 1 ? Math.max(0, (edit.fontSize - baseFontSize) * 0.8) : 0;
    const breathingPad = lineCount > 1 ? 2 : 0;
    const growth = extraFromLines + extraFromSize + breathingPad;

    if (growth <= 0.5) continue;

    // 1. Determine horizontal bounds [colLeftX, colRightX] of this column
    let colLeftX: number | null = null;
    for (const vl of verticalLines) {
      if (
        vl.top <= edit.screenY + edit.screenHeight &&
        vl.bottom >= edit.screenY &&
        vl.x <= edit.screenX + 4
      ) {
        if (colLeftX === null || vl.x > colLeftX) {
          colLeftX = vl.x;
        }
      }
    }

    if (colLeftX === null) {
      // Borderless fallback: stop at any text item to the left on the same row, or nearby margin
      let leftNeighborRight = 0;
      for (const other of detectedWords) {
        if (other.id === edit.id) continue;
        if (
          Math.abs(other.cy - edit.screenY) <= Math.max(edit.screenHeight, other.cheight) * 0.55 &&
          other.cx + other.cwidth < edit.screenX - 4
        ) {
          leftNeighborRight = Math.max(leftNeighborRight, other.cx + other.cwidth + 2);
        }
      }
      colLeftX = Math.max(leftNeighborRight, edit.screenX - 30);
    }

    let colRightX: number | null = null;
    for (const vl of verticalLines) {
      if (
        vl.top <= edit.screenY + edit.screenHeight &&
        vl.bottom >= edit.screenY &&
        vl.x > edit.screenX + 6
      ) {
        if (colRightX === null || vl.x < colRightX) {
          colRightX = vl.x;
        }
      }
    }
    if (colRightX === null) {
      colRightX = edit.screenX + maxWidth + 4;
    }

    // 2. Find nearest horizontal section divider below this edit spanning the column
    const colWidth = Math.max(20, colRightX - colLeftX);
    let maxBlockY = Number.POSITIVE_INFINITY;
    for (const hl of horizontalLines) {
      if (
        hl.y > edit.screenY + edit.screenHeight + 2 &&
        hl.left < colRightX - 4 &&
        hl.right > colLeftX + 4 &&
        hl.right - hl.left >= colWidth * 0.65
      ) {
        if (hl.y < maxBlockY) {
          maxBlockY = hl.y;
        }
      }
    }

    // 3. Collect all words strictly below edit inside [colLeftX, colRightX] and above maxBlockY
    const candidates = detectedWords
      .filter((w) => {
        if (w.id === edit.id) return false;
        const rowTol = Math.max(edit.screenHeight, w.cheight) * 0.55;
        if (w.cy <= edit.screenY + rowTol) return false;
        if (w.cy >= maxBlockY) return false;
        return w.cx >= colLeftX - 2 && w.cx < colRightX - 2;
      })
      .sort((a, b) => a.cy - b.cy);

    if (candidates.length === 0) continue;

    // 4. Group candidates into visual rows and shift until a vertical section break is reached
    const rows: { top: number; bottom: number; words: DetectedWord[] }[] = [];
    for (const w of candidates) {
      const lastRow = rows[rows.length - 1];
      if (lastRow && w.cy - lastRow.top <= Math.max(8, lastRow.bottom - lastRow.top) * 0.55) {
        lastRow.words.push(w);
        lastRow.bottom = Math.max(lastRow.bottom, w.cy + w.cheight);
      } else {
        rows.push({
          top: w.cy,
          bottom: w.cy + w.cheight,
          words: [w],
        });
      }
    }

    let prevBottom = edit.screenY + edit.screenHeight;
    const maxGapBeforeSectionBreak = Math.max(16, edit.fontSize * 1.8);

    for (const row of rows) {
      const gap = row.top - prevBottom;
      if (gap > maxGapBeforeSectionBreak) {
        break;
      }
      for (const w of row.words) {
        shiftByWordId.set(w.id, (shiftByWordId.get(w.id) || 0) + growth);
      }
      prevBottom = Math.max(prevBottom, row.bottom);
    }
  }

  return { shiftByWordId, linesByEditId };
}
