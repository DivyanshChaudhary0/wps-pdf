import * as pdfjsLib from 'pdfjs-dist';
import type { PDFPageInfo, DetectedWord } from '../types/pdf';

// Configure worker - prefer local worker from public folder, fallback to CDN
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
}

export class PDFJSService {
  private static cachedDoc: pdfjsLib.PDFDocumentProxy | null = null;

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

      // Extract text content and calculate coordinates
      const textContent = await page.getTextContent();
      const detectedWords = this.extractWords(textContent, viewport);

      pagesInfo.push({
        pageNumber: i,
        pageIndex: i - 1,
        width: viewport.width,
        height: viewport.height,
        rotation: page.rotate,
        detectedWords,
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
    viewport: pdfjsLib.PageViewport
  ): DetectedWord[] {
    const words: DetectedWord[] = [];
    const items = textContent.items as Array<any>;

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

      // Estimate column boundary (does not exceed page right margin)
      const pageRightEdge = viewport.width;
      const maxWidth = Math.max(width + 20, Math.min(pageRightEdge - vx - 15, 450));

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
    });

    return words;
  }
}
