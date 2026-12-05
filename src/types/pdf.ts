export interface DetectedWord {
  id: string;
  text: string;
  // Canvas coordinate space for display
  cx: number;
  cy: number;
  cwidth: number;
  cheight: number;
  // Original PDF coordinate space (points, bottom-left origin in PDF spec, converted to top-left or standard points)
  pdfX: number;
  pdfY: number; // PDF points from bottom
  pdfWidth: number;
  pdfHeight: number;
  fontSize: number;
  fontName: string;
  isBold?: boolean;
  isItalic?: boolean;
  fontFamily?: string;
  cssFontFamily?: string;
  familyCategory?: 'sans-serif' | 'serif' | 'monospace';
  maxWidth?: number;
}

export interface VerticalLine {
  x: number;
  top: number;
  bottom: number;
}

export interface HorizontalLine {
  y: number;
  left: number;
  right: number;
}

export interface PDFPageInfo {
  pageNumber: number;
  pageIndex: number;
  width: number;       // Viewport width at scale 1.0 (points)
  height: number;      // Viewport height at scale 1.0 (points)
  rotation: number;
  detectedWords: DetectedWord[];
  verticalLines?: VerticalLine[];
  horizontalLines?: HorizontalLine[];
}

export interface PDFDocState {
  file: File | null;
  fileName: string;
  arrayBuffer: ArrayBuffer | null;
  numPages: number;
  pages: PDFPageInfo[];
  rotations: Record<number, number>; // pageIndex -> rotation angle (0, 90, 180, 270)
  deletedPages: Set<number>;         // set of pageIndices marked for deletion
}
