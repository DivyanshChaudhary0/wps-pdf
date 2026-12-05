import * as pdfjsLib from 'pdfjs-dist';
import type { PDFPageInfo, DetectedWord, VerticalLine, HorizontalLine } from '../types/pdf';

// Configure worker - prefer local worker from public folder, fallback to CDN
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
}

const DRAW_OPS = {
  MOVE_TO: 0,
  LINE_TO: 1,
  CURVE_TO: 2,
  QUADRATIC_CURVE_TO: 3,
  CLOSE_PATH: 4,
} as const;

export class PDFJSService {
  private static cachedDoc: pdfjsLib.PDFDocumentProxy | null = null;

  /**
   * Multiply two 2D affine transformation matrices [a, b, c, d, e, f]
   */
  private static multiplyMatrix(m1: number[], m2: number[]): number[] {
    return [
      m1[0] * m2[0] + m1[2] * m2[1],
      m1[1] * m2[0] + m1[3] * m2[1],
      m1[0] * m2[2] + m1[2] * m2[3],
      m1[1] * m2[2] + m1[3] * m2[3],
      m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
      m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
    ];
  }

  /**
   * Extract vertical and horizontal table/border lines in viewport coordinates (scale 1.0)
   * so text wrapping and vertical reflow stay strictly inside column/section boundaries.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private static extractTableLines(
    operatorList: any,
    viewport: pdfjsLib.PageViewport
  ): { verticalLines: VerticalLine[]; horizontalLines: HorizontalLine[] } {
    const verticalLines: VerticalLine[] = [];
    const horizontalLines: HorizontalLine[] = [];
    if (!operatorList?.fnArray || !operatorList?.argsArray) {
      return { verticalLines, horizontalLines };
    }

    const { fnArray, argsArray } = operatorList;
    const { OPS } = pdfjsLib;

    let ctm = [1, 0, 0, 1, 0, 0];
    const ctmStack: number[][] = [];

    const addSegment = (x1: number, y1: number, x2: number, y2: number) => {
      const ux1 = ctm[0] * x1 + ctm[2] * y1 + ctm[4];
      const uy1 = ctm[1] * x1 + ctm[3] * y1 + ctm[5];
      const ux2 = ctm[0] * x2 + ctm[2] * y2 + ctm[4];
      const uy2 = ctm[1] * x2 + ctm[3] * y2 + ctm[5];

      const [vx1, vy1] = viewport.convertToViewportPoint(ux1, uy1);
      const [vx2, vy2] = viewport.convertToViewportPoint(ux2, uy2);

      // Vertical line segment (at least 12pt tall)
      if (Math.abs(vx1 - vx2) <= 1.5 && Math.abs(vy1 - vy2) >= 12) {
        verticalLines.push({
          x: (vx1 + vx2) / 2,
          top: Math.min(vy1, vy2),
          bottom: Math.max(vy1, vy2),
        });
      }

      // Horizontal line segment (at least 12pt wide)
      if (Math.abs(vy1 - vy2) <= 1.5 && Math.abs(vx1 - vx2) >= 12) {
        horizontalLines.push({
          y: (vy1 + vy2) / 2,
          left: Math.min(vx1, vx2),
          right: Math.max(vx1, vx2),
        });
      }
    };

    for (let idx = 0; idx < fnArray.length; idx++) {
      const fn = fnArray[idx];
      const args = argsArray[idx];

      if (fn === OPS.save) {
        ctmStack.push([...ctm]);
      } else if (fn === OPS.restore) {
        if (ctmStack.length > 0) ctm = ctmStack.pop()!;
      } else if (fn === OPS.transform && Array.isArray(args) && args.length >= 6) {
        ctm = this.multiplyMatrix(ctm, args);
      } else if (fn === OPS.paintFormXObjectBegin) {
        ctmStack.push([...ctm]);
        if (Array.isArray(args) && Array.isArray(args[0]) && args[0].length >= 6) {
          ctm = this.multiplyMatrix(ctm, args[0]);
        }
      } else if (fn === OPS.paintFormXObjectEnd) {
        if (ctmStack.length > 0) ctm = ctmStack.pop()!;
      } else if (fn === OPS.constructPath && Array.isArray(args)) {
        const [drawOp, data] = args;
        // Skip clipping-only paths
        if (drawOp === OPS.clip || drawOp === OPS.eoClip || drawOp === OPS.endPath) {
          continue;
        }
        const pathData = data?.[0];
        if (!pathData || typeof pathData.length !== 'number') continue;

        let curX = 0;
        let curY = 0;
        let startX = 0;
        let startY = 0;

        for (let i = 0; i < pathData.length; ) {
          const op = pathData[i++];
          if (op === DRAW_OPS.MOVE_TO) {
            curX = pathData[i++];
            curY = pathData[i++];
            startX = curX;
            startY = curY;
          } else if (op === DRAW_OPS.LINE_TO) {
            const nx = pathData[i++];
            const ny = pathData[i++];
            addSegment(curX, curY, nx, ny);
            curX = nx;
            curY = ny;
          } else if (op === DRAW_OPS.CURVE_TO) {
            i += 4;
            curX = pathData[i++];
            curY = pathData[i++];
          } else if (op === DRAW_OPS.QUADRATIC_CURVE_TO) {
            i += 2;
            curX = pathData[i++];
            curY = pathData[i++];
          } else if (op === DRAW_OPS.CLOSE_PATH) {
            addSegment(curX, curY, startX, startY);
            curX = startX;
            curY = startY;
          } else {
            break;
          }
        }
      } else if (fn === OPS.rectangle && Array.isArray(args) && args.length >= 4) {
        const [rx, ry, rw, rh] = args;
        addSegment(rx, ry, rx, ry + rh);
        addSegment(rx + rw, ry, rx + rw, ry + rh);
        addSegment(rx, ry, rx + rw, ry);
        addSegment(rx, ry + rh, rx + rw, ry + rh);
      }
    }

    return { verticalLines, horizontalLines };
  }

  /**
   * Load a PDF document from an ArrayBuffer
   */
  static async loadDocument(arrayBuffer: ArrayBuffer): Promise<{
    doc: pdfjsLib.PDFDocumentProxy;
    numPages: number;
    pagesInfo: PDFPageInfo[];
  }> {
    // Clone arrayBuffer so PDF.js worker transfer does NOT detach the original buffer!
    const bufferForWorker = arrayBuffer.slice(0);
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(bufferForWorker),
      cMapUrl: 'https://unpkg.com/pdfjs-dist@latest/cmaps/',
      cMapPacked: true,
    });

    const doc = await loadingTask.promise;
    this.cachedDoc = doc;

    const pagesInfo: PDFPageInfo[] = [];

    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const viewport = page.getViewport({ scale: 1.0 });

      // Extract text content and table borders
      const [textContent, operatorList] = await Promise.all([
        page.getTextContent(),
        page.getOperatorList().catch(() => null),
      ]);
      const { verticalLines, horizontalLines } = operatorList
        ? this.extractTableLines(operatorList, viewport)
        : { verticalLines: [], horizontalLines: [] };
      const detectedWords = this.extractWords(textContent, viewport, verticalLines);

      pagesInfo.push({
        pageNumber: i,
        pageIndex: i - 1,
        width: viewport.width,
        height: viewport.height,
        rotation: page.rotate,
        detectedWords,
        verticalLines,
        horizontalLines,
      });
    }

    return {
      doc,
      numPages: doc.numPages,
      pagesInfo,
    };
  }

  /**
   * Render a specific page onto an HTML5 Canvas at the requested zoom scale
   */
  static async renderPage(
    pageIndex: number,
    canvas: HTMLCanvasElement,
    scale: number,
    rotation: number = 0
  ): Promise<{ width: number; height: number }> {
    if (!this.cachedDoc) {
      throw new Error('PDF document not loaded');
    }

    const page = await this.cachedDoc.getPage(pageIndex + 1);
    const effectiveRotation = (page.rotate + rotation) % 360;
    const viewport = page.getViewport({ scale, rotation: effectiveRotation });

    const outputScale = Math.max(window.devicePixelRatio || 1, 2); // crisp 2x retina rendering
    canvas.width = Math.floor(viewport.width * outputScale);
    canvas.height = Math.floor(viewport.height * outputScale);
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return { width: viewport.width, height: viewport.height };

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

    const renderContext = {
      canvasContext: ctx,
      transform,
      viewport,
      annotationMode: pdfjsLib.AnnotationMode.ENABLE,
    };

    // @ts-expect-error PDF.js render options
    await page.render(renderContext).promise;

    return {
      width: viewport.width,
      height: viewport.height,
    };
  }

  /**
   * Extract words and lines with both canvas (viewport) coordinates and native PDF point coordinates
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private static extractWords(
    textContent: any,
    viewport: pdfjsLib.PageViewport,
    verticalLines: VerticalLine[] = []
  ): DetectedWord[] {
    const words: DetectedWord[] = [];
    const items = textContent.items as Array<any>;

    interface RawTextEntry {
      index: number;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      item: any;
      text: string;
      tx: number;
      ty: number;
      vx: number;
      vy: number;
      scaleX: number;
      scaleY: number;
      fontSize: number;
      fontHeight: number;
      width: number;
    }

    const entries: RawTextEntry[] = [];
    items.forEach((item, index) => {
      const text = item.str;
      if (!text || text.trim() === '') return;

      const transform = item.transform; // [scaleX, skewY, skewX, scaleY, tx, ty]
      const tx = transform[4];
      const ty = transform[5];

      // Convert PDF points (bottom-left) to viewport points (top-left) at scale 1.0
      const [vx, vy] = viewport.convertToViewportPoint(tx, ty);

      // Estimate item height & true font size: scaleY is the vertical font size in points!
      const scaleX = Math.hypot(transform[0], transform[1]);
      const scaleY = Math.hypot(transform[2], transform[3]);
      const rawFontSize = Math.max(scaleY, (item.height && item.height > 0) ? item.height : scaleY);
      const fontSize = Math.max(8, Math.round(rawFontSize * 10) / 10);
      const fontHeight = (item.height && item.height > 0) ? item.height : fontSize;
      const width = (item.width && item.width > 0) ? item.width : Math.max(10, text.length * fontSize * 0.6);

      entries.push({
        index,
        item,
        text,
        tx,
        ty,
        vx,
        vy,
        scaleX,
        scaleY,
        fontSize,
        fontHeight,
        width,
      });
    });

    for (const entry of entries) {
      const { index, item, text, tx, ty, vx, vy, scaleX, scaleY, fontSize, fontHeight, width } = entry;
      const transform = item.transform;

      // Extract font metadata from PDF.js styles dictionary & item fontName
      const styleObj = textContent.styles ? textContent.styles[item.fontName] : null;
      const rawFont = (item.fontName || '').replace(/^[A-Z]{6}\+/, '');
      const fn = (rawFont + ' ' + (item.fontName || '')).toLowerCase();
      const styleFamily = (styleObj?.fontFamily || '').toLowerCase();

      // Bold detection – PDFs encode bold in font names, styles, or synthetic wide transforms
      const isBold =
        fn.includes('bold') ||
        fn.includes('black') ||
        fn.includes('heavy') ||
        fn.includes('semibold') ||
        fn.includes('demi') ||
        fn.includes('medium') ||
        fn.includes('-b') ||
        fn.includes('_b') ||
        fn.includes('bd') ||
        fn.includes('bld') ||
        fn.includes('w6') ||
        fn.includes('w7') ||
        fn.includes('w8') ||
        fn.includes('w9') ||
        fn.includes('700') ||
        fn.includes('800') ||
        styleFamily.includes('bold') ||
        styleFamily.includes('black') ||
        (scaleX > scaleY * 1.04); // synthetic bold uses wider scaleX vs scaleY

      // Italic detection
      const isItalic =
        fn.includes('italic') ||
        fn.includes('oblique') ||
        fn.includes('-i') ||
        fn.includes('_i') ||
        fn.includes('it') ||
        styleFamily.includes('italic') ||
        (transform[2] !== 0); // non-zero skew = synthetic italic

      // Family Category & CSS Font
      let familyCategory: 'sans-serif' | 'serif' | 'monospace' = 'sans-serif';
      let cssFontFamily = 'Arial, Helvetica, sans-serif';

      if (fn.includes('courier') || fn.includes('mono') || fn.includes('consolas') || styleFamily.includes('monospace')) {
        familyCategory = 'monospace';
        cssFontFamily = '"Courier New", Courier, monospace';
      } else if (
        fn.includes('times') ||
        fn.includes('serif') ||
        fn.includes('roman') ||
        fn.includes('georgia') ||
        fn.includes('garamond') ||
        (styleFamily.includes('serif') && !styleFamily.includes('sans'))
      ) {
        familyCategory = 'serif';
        cssFontFamily = '"Times New Roman", Times, Georgia, serif';
      } else if (fn.includes('calibri')) {
        familyCategory = 'sans-serif';
        cssFontFamily = 'Calibri, "Segoe UI", Arial, sans-serif';
      } else if (fn.includes('verdana')) {
        familyCategory = 'sans-serif';
        cssFontFamily = 'Verdana, Geneva, sans-serif';
      } else if (fn.includes('tahoma')) {
        familyCategory = 'sans-serif';
        cssFontFamily = 'Tahoma, "Segoe UI", sans-serif';
      } else if (fn.includes('trebuchet')) {
        familyCategory = 'sans-serif';
        cssFontFamily = '"Trebuchet MS", sans-serif';
      } else if (styleObj?.fontFamily) {
        cssFontFamily = `${styleObj.fontFamily}, -apple-system, BlinkMacSystemFont, Arial, sans-serif`;
      }

      // Detect column right boundary from vertical table borders & neighboring column text on the same row
      let rightBoundX = viewport.width - 15;

      for (const line of verticalLines) {
        if (line.top <= vy + 4 && line.bottom >= vy - fontSize && line.x > vx + 6) {
          rightBoundX = Math.min(rightBoundX, line.x - 4);
        }
      }

      const minColumnGap = Math.max(10, fontSize * 1.2);
      for (const other of entries) {
        if (other.index === index) continue;
        if (
          Math.abs(other.vy - vy) <= Math.max(fontSize, other.fontSize) * 0.55 &&
          other.vx >= vx + width + minColumnGap
        ) {
          rightBoundX = Math.min(rightBoundX, other.vx - 4);
        }
      }

      const maxWidth = Math.max(width + 2, rightBoundX - vx);

      // In viewport coords, vy is the text baseline (y increases downwards).
      // Ascenders/cap-height reach up to ~0.78 * fontSize above baseline.
      // Descenders reach down to ~0.20 * fontSize below baseline.
      const cy = vy - fontSize * 0.78;
      const cheight = fontSize * 0.98;

      words.push({
        id: `word-${index}-${Math.round(tx)}-${Math.round(ty)}`,
        text,
        cx: vx,
        cy,
        cwidth: Math.max(10, width),
        cheight,
        pdfX: tx,
        pdfY: ty,
        pdfWidth: width,
        pdfHeight: fontHeight,
        fontSize,
        fontName: rawFont || 'Helvetica',
        isBold,
        isItalic,
        fontFamily: familyCategory,
        cssFontFamily,
        familyCategory,
        maxWidth,
      });
    }

    return words;
  }
}
