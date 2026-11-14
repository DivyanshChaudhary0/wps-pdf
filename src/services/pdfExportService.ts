import { PDFDocument, rgb, StandardFonts, degrees } from 'pdf-lib';
import type { TextElement, AddedTextBox, WhiteoutRect, FreehandDrawing, PlacedImage, SignatureItem } from '../types/editor';

export interface ExportPDFOptions {
  originalBuffer: ArrayBuffer;
  fileName: string;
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
   * Apply all modifications to the PDF and trigger download to the user's device
   */
  static async exportAndDownload(options: ExportPDFOptions): Promise<void> {
    const {
      originalBuffer,
      fileName,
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

    // 4. Apply In-Place Text Edits and Deletions
    for (const edit of editedTexts) {
      if (edit.pageIndex >= pages.length) continue;
      const page = pages[edit.pageIndex];

      const font = selectFont(edit.isBold, edit.isItalic, edit.fontFamily, edit.familyCategory);
      const fontSize = Math.max(6, edit.fontSize);
      const lineHeight = fontSize * 1.2;

      // Word wrapping logic to stay within column boundaries
      const maxWidth = edit.maxWidth || Math.max(edit.pdfWidth, 250);
      const rawText = edit.currentText || '';
      const rawLines = rawText.split('\n');
      const lines: string[] = [];

      for (const rLine of rawLines) {
        const words = rLine.split(' ');
        let currentLine = '';
        for (const w of words) {
          const testLine = currentLine ? `${currentLine} ${w}` : w;
          const sanitizedTest = this.sanitizeText(testLine);
          let testWidth = 0;
          try {
            testWidth = font.widthOfTextAtSize(sanitizedTest, fontSize);
          } catch {
            testWidth = sanitizedTest.length * fontSize * 0.55;
          }

          if (testWidth > maxWidth && currentLine) {
            lines.push(currentLine);
            currentLine = w;
          } else {
            currentLine = testLine;
          }
        }
        if (currentLine) lines.push(currentLine);
      }

      const totalLines = Math.max(1, lines.length);

      // Measure actual maximum width across lines
      let maxLineWidth = 0;
      for (const line of lines) {
        const sanitized = this.sanitizeText(line);
        let w = 0;
        try {
          w = font.widthOfTextAtSize(sanitized, fontSize);
        } catch {
          w = sanitized.length * fontSize * 0.55;
        }
        if (w > maxLineWidth) maxLineWidth = w;
      }

      // Exact tight bounding box for the whiteout rectangle:
      // Cap height & ascenders reach up to ~0.80 * fontSize above baseline.
      // Descenders reach down to ~0.22 * fontSize below baseline.
      // 2pt horizontal padding ensures bold stroke edges are 100% hidden,
      // while staying strictly clear of lines above or below!
      const padX = 2;
      const coverWidth = Math.max(edit.pdfWidth, maxLineWidth) + padX * 2;

      const bottomDescender = 0.22 * fontSize;
      const topAscender = 0.80 * fontSize;
      const lowestY = edit.pdfY - (totalLines - 1) * lineHeight - bottomDescender;
      const coverHeight = (totalLines - 1) * lineHeight + topAscender + bottomDescender;

      page.drawRectangle({
        x: Math.max(0, edit.pdfX - padX),
        y: Math.max(0, lowestY),
        width: coverWidth,
        height: coverHeight,
        color: rgb(1, 1, 1), // Pure white cover
      });

      // If text was modified (not deleted) and has replacement text
      if (!edit.isDeleted && lines.length > 0 && lines.some((l) => l.trim() !== '')) {
        const color = this.hexToRgb(edit.color || '#000000');

        lines.forEach((line, lineIdx) => {
          const sanitized = this.sanitizeText(line);
          if (!sanitized) return;

          const lineY = edit.pdfY - lineIdx * lineHeight;
          page.drawText(sanitized, {
            x: edit.pdfX,
            y: lineY,
            size: fontSize,
            font,
            color,
          });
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
