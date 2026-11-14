export type RibbonTab = 'home' | 'edit' | 'annotate' | 'page' | 'sign';

export type ToolMode =
  | 'select'       // default cursor
  | 'hand'         // pan document
  | 'edit-text'    // click existing text to edit/delete
  | 'add-text'     // click anywhere to insert new text
  | 'eraser'       // drag rectangle to erase/whiteout content
  | 'pen'          // freehand draw
  | 'highlighter'  // transparent highlighter
  | 'shape-rect'   // rectangle shape
  | 'signature'    // place signature
  | 'image';       // place image

export interface TextElement {
  id: string;
  pageIndex: number;
  originalText: string;
  currentText: string;
  isDeleted: boolean;
  // Screen/viewport coordinates (at scale 1.0, top-left origin)
  screenX: number;
  screenY: number;
  screenWidth: number;
  screenHeight: number;
  // Native PDF coordinates (points, bottom-left origin) for pdf-lib export
  pdfX: number;
  pdfY: number;
  pdfWidth: number;
  pdfHeight: number;
  fontSize: number;
  fontFamily?: string;
  cssFontFamily?: string;
  familyCategory?: 'sans-serif' | 'serif' | 'monospace';
  color?: string;
  isBold?: boolean;
  isItalic?: boolean;
  maxWidth?: number;
}

export interface AddedTextBox {
  id: string;
  pageIndex: number;
  text: string;
  x: number; // normalized or page points
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily: string;
  color: string;
  isBold?: boolean;
  isItalic?: boolean;
}

export interface WhiteoutRect {
  id: string;
  pageIndex: number;
  x: number; // PDF points
  y: number;
  width: number;
  height: number;
  fillColor: string; // usually #FFFFFF
}

export interface FreehandDrawing {
  id: string;
  pageIndex: number;
  type: 'pen' | 'highlighter';
  color: string;
  size: number;
  opacity: number;
  points: { x: number; y: number }[]; // canvas coordinates or normalized
}

export interface PlacedImage {
  id: string;
  pageIndex: number;
  dataUrl: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SignatureItem {
  id: string;
  pageIndex: number;
  dataUrl: string;
  x: number;
  y: number;
  width: number;
  height: number;
}
