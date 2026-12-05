import { PDFDocument, rgb, StandardFonts, degrees, type PDFFont } from 'pdf-lib';
import type { TextElement, AddedTextBox, WhiteoutRect, FreehandDrawing, PlacedImage, SignatureItem } from '../types/editor';
import type { PDFPageInfo } from '../types/pdf';
import { computePageTextShifts } from '../utils/textReflow';

export interface ExportPDFOptions {
  originalBuffer: ArrayBuffer;
  fileName: string;
  pages?: PDFPageInfo[];
  editedTexts: TextElement[];
  whiteouts: WhiteoutRect[];
  addedTexts: AddedTextBox[];
  drawings: FreehandDrawing[];
  images: PlacedImage[];
  signatures: SignatureItem[];
  rotations: Record<number, number>;
  deletedPages: Set<number>;
}

export class PDFExportService {
  /**
   * Sanitize text to avoid WinAnsi encoding crashes in pdf-lib
   */
  private static sanitizeText(text: string): string {
    if (!text) return '';
    return text
      .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015]/g, '-') // en-dash, em-dash, hyphens
      .replace(/[\u2018\u2019\u201A]/g, "'") // curly single quotes
      .replace(/[\u201C\u201D\u201E]/g, '"') // curly double quotes
      .replace(/\u2022/g, '*') // bullet
      .replace(/\u2026/g, '...') // ellipsis
      .replace(/\u00A0/g, ' ') // non-breaking space
      .replace(/[^\x00-\xFF]/g, ''); // strip characters outside Latin-1
  }

  /**
   * Parse hex color (#RRGGBB) to pdf-lib rgb values (0.0 to 1.0)
   */
  private static hexToRgb(hex: string = '#000000') {
    const cleanHex = hex.replace('#', '');
    const r = parseInt(cleanHex.substring(0, 2) || '00', 16) / 255;
    const g = parseInt(cleanHex.substring(2, 4) || '00', 16) / 255;
    const b = parseInt(cleanHex.substring(4, 6) || '00', 16) / 255;
    return rgb(r, g, b);
  }

  /**
   * Measure text width safely in PDF points
   */
  private static measureTextWidth(text: string, font: PDFFont, fontSize: number): number {
    const sanitized = this.sanitizeText(text);
    try {
      return font.widthOfTextAtSize(sanitized, fontSize);
    } catch {
      return sanitized.length * fontSize * 0.55;
    }
  }

  /**
   * Apply all modifications to the PDF and trigger download to the user's device
   */
  static async exportAndDownload(options: ExportPDFOptions): Promise<void> {
    const {
      originalBuffer,
      fileName,
      pages: pageInfos = [],
      editedTexts,
      whiteouts,
      addedTexts,
      images,
      signatures,
      rotations,
      deletedPages,
    } = options;

    // 1. Load the original document with a fresh clone of the buffer
    const clonedBuffer = originalBuffer.slice(0);
    const pdfDoc = await PDFDocument.load(clonedBuffer);

    // Embed standard fonts for faithful typography
    const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const helveticaOblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);
    const helveticaBoldOblique = await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique);

    const timesRoman = await pdfDoc.embedFont(StandardFonts.TimesRoman);
    const timesRomanBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
    const timesRomanItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
    const timesRomanBoldItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanBoldItalic);

    const courier = await pdfDoc.embedFont(StandardFonts.Courier);
    const courierBold = await pdfDoc.embedFont(StandardFonts.CourierBold);
    const courierOblique = await pdfDoc.embedFont(StandardFonts.CourierOblique);
    const courierBoldOblique = await pdfDoc.embedFont(StandardFonts.CourierBoldOblique);

    const selectFont = (isBold?: boolean, isItalic?: boolean, family?: string, familyCategory?: string) => {
      const fam = (familyCategory || family || '').toLowerCase();
      if (fam.includes('serif') || fam.includes('times') || fam.includes('roman')) {
        if (isBold && isItalic) return timesRomanBoldItalic;
        if (isBold) return timesRomanBold;
        if (isItalic) return timesRomanItalic;
        return timesRoman;
      }
      if (fam.includes('monospace') || fam.includes('courier') || fam.includes('mono')) {
        if (isBold && isItalic) return courierBoldOblique;
        if (isBold) return courierBold;
        if (isItalic) return courierOblique;
        return courier;
      }
      if (isBold && isItalic) return helveticaBoldOblique;
      if (isBold) return helveticaBold;
      if (isItalic) return helveticaOblique;
      return helvetica;
    };

    // 2. Handle page deletions (delete from end to beginning so indices don't shift)
    const sortedDeleted = Array.from(deletedPages).sort((a, b) => b - a);
    for (const pageIdx of sortedDeleted) {
      if (pageIdx >= 0 && pageIdx < pdfDoc.getPageCount()) {
        pdfDoc.removePage(pageIdx);
      }
    }

    const pages = pdfDoc.getPages();

    // 3. Apply rotations
    Object.entries(rotations).forEach(([idxStr, angle]) => {
      const idx = parseInt(idxStr, 10);
      if (idx >= 0 && idx < pages.length && angle !== 0) {
        const page = pages[idx];
        const currentRotation = page.getRotation().angle;
        page.setRotation(degrees((currentRotation + angle) % 360));
      }
    });

    // 4. Apply In-Place Text Edits, Deletions, and Column Reflow (2-pass: whiteouts first, then text)
    const editsByPage = new Map<number, TextElement[]>();
    for (const edit of editedTexts) {
      const list = editsByPage.get(edit.pageIndex) || [];
      list.push(edit);
      editsByPage.set(edit.pageIndex, list);
    }

    for (const [pageIdx, pageEdits] of editsByPage.entries()) {
      if (pageIdx >= pages.length) continue;
      const page = pages[pageIdx];
      const pageInfo = pageInfos.find((p) => p.pageIndex === pageIdx);
      const detectedWords = pageInfo?.detectedWords || [];

      const { shiftByWordId, linesByEditId } = computePageTextShifts({
        detectedWords,
        editedTexts: pageEdits,
        verticalLines: pageInfo?.verticalLines || [],
        horizontalLines: pageInfo?.horizontalLines || [],
        measureWidth: (text, fontSize, element) => {
          const f = selectFont(element.isBold, element.isItalic, element.fontFamily, element.familyCategory);
          return this.measureTextWidth(text, f, fontSize);
        },
      });

      const padX = 2;
      const editIdSet = new Set(pageEdits.map((e) => e.id));

      // PASS 1: Draw all whiteout rectangles at original positions (and wrapped areas)
      for (const edit of pageEdits) {
        const font = selectFont(edit.isBold, edit.isItalic, edit.fontFamily, edit.familyCategory);
        const fontSize = Math.max(6, edit.fontSize);
        const lineHeight = fontSize * 1.2;
        const bottomDescender = 0.22 * fontSize;
        const topAscender = 0.80 * fontSize;
        const shiftY = shiftByWordId.get(edit.id) || 0;

        // Cover original text position
        page.drawRectangle({
          x: Math.max(0, edit.pdfX - padX),
          y: Math.max(0, edit.pdfY - bottomDescender),
          width: edit.pdfWidth + padX * 2,
          height: topAscender + bottomDescender,
          color: rgb(1, 1, 1),
        });

        // Cover wrapped multi-line footprint at shifted position
        if (!edit.isDeleted) {
          const lines = linesByEditId.get(edit.id) || [];
          const totalLines = Math.max(1, lines.length);
          let maxLineWidth = 0;
          for (const line of lines) {
            const w = this.measureTextWidth(line, font, fontSize);
            if (w > maxLineWidth) maxLineWidth = w;
          }

          const lowestY = edit.pdfY - shiftY - (totalLines - 1) * lineHeight - bottomDescender;
          const coverHeight = (totalLines - 1) * lineHeight + topAscender + bottomDescender;
          page.drawRectangle({
            x: Math.max(0, edit.pdfX - padX),
            y: Math.max(0, lowestY),
            width: Math.max(edit.pdfWidth, maxLineWidth) + padX * 2,
            height: coverHeight,
            color: rgb(1, 1, 1),
          });
        }
      }

      // Cover original positions of unedited words that shifted down
      for (const word of detectedWords) {
        if (editIdSet.has(word.id)) continue;
        const shiftY = shiftByWordId.get(word.id) || 0;
        if (shiftY <= 0.5) continue;

        const bottomDescender = 0.22 * word.fontSize;
        const topAscender = 0.80 * word.fontSize;
        page.drawRectangle({
          x: Math.max(0, word.pdfX - padX),
          y: Math.max(0, word.pdfY - bottomDescender),
          width: word.pdfWidth + padX * 2,
          height: topAscender + bottomDescender,
          color: rgb(1, 1, 1),
        });
      }

      // PASS 2: Draw all modified texts and shifted unedited words at their new Y positions
      for (const edit of pageEdits) {
        if (edit.isDeleted) continue;
        const lines = linesByEditId.get(edit.id) || [];
        if (lines.length === 0 || !lines.some((l) => l.trim() !== '')) continue;

        const font = selectFont(edit.isBold, edit.isItalic, edit.fontFamily, edit.familyCategory);
        const fontSize = Math.max(6, edit.fontSize);
        const lineHeight = fontSize * 1.2;
        const shiftY = shiftByWordId.get(edit.id) || 0;
        const color = this.hexToRgb(edit.color || '#000000');

        lines.forEach((line, lineIdx) => {
          const sanitized = this.sanitizeText(line);
          if (!sanitized) return;

          const lineY = edit.pdfY - shiftY - lineIdx * lineHeight;
          page.drawText(sanitized, {
            x: edit.pdfX,
            y: lineY,
            size: fontSize,
            font,
            color,
          });
        });
      }

      for (const word of detectedWords) {
        if (editIdSet.has(word.id)) continue;
        const shiftY = shiftByWordId.get(word.id) || 0;
        if (shiftY <= 0.5) continue;

        const sanitized = this.sanitizeText(word.text);
        if (!sanitized) continue;

        const font = selectFont(word.isBold, word.isItalic, word.fontFamily, word.familyCategory);
        page.drawText(sanitized, {
          x: word.pdfX,
          y: word.pdfY - shiftY,
          size: Math.max(6, word.fontSize),
          font,
          color: rgb(0, 0, 0),
        });
      }
    }

    // 5. Apply User-Drawn Whiteout / Eraser Rectangles
    for (const box of whiteouts) {
      if (box.pageIndex >= pages.length) continue;
      const page = pages[box.pageIndex];
      const fillColor = this.hexToRgb(box.fillColor || '#FFFFFF');

      page.drawRectangle({
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        color: fillColor,
      });
    }

    // 6. Apply Newly Added Text Boxes
    for (const txt of addedTexts) {
      if (txt.pageIndex >= pages.length || !txt.text) continue;
      const page = pages[txt.pageIndex];
      const font = txt.isBold ? helveticaBold : helvetica;
      const color = this.hexToRgb(txt.color || '#000000');
      const sanitized = this.sanitizeText(txt.text);

      page.drawText(sanitized, {
        x: txt.x,
        y: txt.y,
        size: Math.max(8, txt.fontSize),
        font,
        color,
      });
    }

    // 7. Embed & Place Signatures
    for (const sig of signatures) {
      if (sig.pageIndex >= pages.length || !sig.dataUrl) continue;
      try {
        const page = pages[sig.pageIndex];
        const pngImage = await pdfDoc.embedPng(sig.dataUrl);
        page.drawImage(pngImage, {
          x: sig.x,
          y: sig.y,
          width: sig.width,
          height: sig.height,
        });
      } catch (err) {
        console.warn('Could not embed signature PNG:', err);
      }
    }

    // 8. Embed & Place Images
    for (const img of images) {
      if (img.pageIndex >= pages.length || !img.dataUrl) continue;
      try {
        const page = pages[img.pageIndex];
        const isPng = img.dataUrl.startsWith('data:image/png');
        const embeddedImg = isPng
          ? await pdfDoc.embedPng(img.dataUrl)
          : await pdfDoc.embedJpg(img.dataUrl);

        page.drawImage(embeddedImg, {
          x: img.x,
          y: img.y,
          width: img.width,
          height: img.height,
        });
      } catch (err) {
        console.warn('Could not embed image:', err);
      }
    }

    // 9. Save PDF binary
    const pdfBytes = await pdfDoc.save();

    // 10. Instant Download to device
    const blob = new Blob([new Uint8Array(pdfBytes) as unknown as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;

    // Format download file name: honor user's customized name
    let downloadName = (fileName || 'document.pdf').trim();
    if (!downloadName.toLowerCase().endsWith('.pdf')) {
      downloadName += '.pdf';
    }
    link.download = downloadName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Clean up memory
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}
