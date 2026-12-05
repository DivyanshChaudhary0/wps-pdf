import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import type {
  RibbonTab,
  ToolMode,
  TextElement,
  AddedTextBox,
  WhiteoutRect,
  FreehandDrawing,
  PlacedImage,
  SignatureItem,
} from '../types/editor';
import type { PDFDocState } from '../types/pdf';
import { PDFJSService } from '../services/pdfjsService';
import { PDFExportService } from '../services/pdfExportService';

interface EditorContextType {
  // Document state
  docState: PDFDocState;
  currentPage: number;
  zoom: number;
  isLoading: boolean;
  isExporting: boolean;

  // UI state
  activeTab: RibbonTab;
  activeTool: ToolMode;
  activeFontSize: number;
  activeColor: string;
  activePenSize: number;

  // Active inline editing
  editingWord: TextElement | null;

  // Modifications
  editedTexts: TextElement[];
  addedTexts: AddedTextBox[];
  whiteouts: WhiteoutRect[];
  drawings: FreehandDrawing[];
  images: PlacedImage[];
  signatures: SignatureItem[];

  // Modals
  isSignatureModalOpen: boolean;
  isImageModalOpen: boolean;
  isDownloadModalOpen: boolean;

  // Actions
  loadPDF: (file: File) => Promise<void>;
  setFileName: (name: string) => void;
  setCurrentPage: (page: number) => void;
  setZoom: (zoom: number | ((prev: number) => number)) => void;
  setActiveTab: (tab: RibbonTab) => void;
  setActiveTool: (tool: ToolMode) => void;
  setActiveFontSize: (size: number) => void;
  setActiveColor: (color: string) => void;
  setActivePenSize: (size: number) => void;

  setEditingWord: (word: TextElement | null) => void;
  saveTextEdit: (element: TextElement) => void;
  deleteTextElement: (element: TextElement) => void;

  addWhiteout: (whiteout: WhiteoutRect) => void;
  addTextBox: (textBox: AddedTextBox) => void;
  addDrawing: (drawing: FreehandDrawing) => void;
  addSignature: (sig: SignatureItem) => void;
  addImage: (img: PlacedImage) => void;

  rotatePage: (pageIndex: number, direction: 'cw' | 'ccw') => void;
  deletePage: (pageIndex: number) => void;

  setIsSignatureModalOpen: (open: boolean) => void;
  setIsImageModalOpen: (open: boolean) => void;
  setIsDownloadModalOpen: (open: boolean) => void;

  undo: () => void;
  canUndo: boolean;
  downloadPDF: (customFileName?: string) => Promise<void>;
}

const EditorContext = createContext<EditorContextType | null>(null);

export const EditorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [docState, setDocState] = useState<PDFDocState>({
    file: null,
    fileName: '',
    arrayBuffer: null,
    numPages: 0,
    pages: [],
    rotations: {},
    deletedPages: new Set<number>(),
  });

  const [currentPage, setCurrentPage] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(1.25);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<RibbonTab>('home');
  const [activeTool, setActiveTool] = useState<ToolMode>('select');
  const [activeFontSize, setActiveFontSize] = useState<number>(14);
  const [activeColor, setActiveColor] = useState<string>('#000000');
  const [activePenSize, setActivePenSize] = useState<number>(3);

  const [editingWord, setEditingWord] = useState<TextElement | null>(null);

  const [editedTexts, setEditedTexts] = useState<TextElement[]>([]);
  const [addedTexts, setAddedTexts] = useState<AddedTextBox[]>([]);
  const [whiteouts, setWhiteouts] = useState<WhiteoutRect[]>([]);
  const [drawings, setDrawings] = useState<FreehandDrawing[]>([]);
  const [images, setImages] = useState<PlacedImage[]>([]);
  const [signatures, setSignatures] = useState<SignatureItem[]>([]);

  // History stack for Undo
  const [history, setHistory] = useState<string[]>([]);

  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState<boolean>(false);
  const [isImageModalOpen, setIsImageModalOpen] = useState<boolean>(false);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState<boolean>(false);

  /**
   * Set custom document / PDF name
   */
  const setFileName = useCallback((name: string) => {
    let clean = name.trim();
    if (!clean) clean = 'document.pdf';
    if (!clean.toLowerCase().endsWith('.pdf')) {
      clean += '.pdf';
    }
    setDocState((prev) => ({
      ...prev,
      fileName: clean,
    }));
  }, []);

  /**
   * Load PDF File into memory and extract text
   */
  const loadPDF = useCallback(async (file: File) => {
    try {
      setIsLoading(true);
      const buffer = await file.arrayBuffer();
      const { numPages, pagesInfo } = await PDFJSService.loadDocument(buffer);

      setDocState({
        file,
        fileName: file.name,
        arrayBuffer: buffer,
        numPages,
        pages: pagesInfo,
        rotations: {},
        deletedPages: new Set<number>(),
      });

      // Reset edits
      setEditedTexts([]);
      setAddedTexts([]);
      setWhiteouts([]);
      setDrawings([]);
      setImages([]);
      setSignatures([]);
      setHistory([]);
      setCurrentPage(1);
      setActiveTool('edit-text'); // Default to edit-text for quick click-to-edit
    } catch (err) {
      console.error('Failed to load PDF file:', err);
      alert('Could not open the PDF file. Please ensure it is a valid, unencrypted PDF.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Save or update an in-place text edit
   */
  const saveTextEdit = useCallback((element: TextElement) => {
    setEditedTexts((prev) => {
      const idx = prev.findIndex((item) => item.id === element.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = element;
        return updated;
      }
      return [...prev, element];
    });
    setHistory((prev) => [...prev, `edit-${element.id}`]);
  }, []);

  /**
   * Mark a text element as deleted (erased)
   */
  const deleteTextElement = useCallback((element: TextElement) => {
    saveTextEdit({
      ...element,
      isDeleted: true,
      currentText: '',
    });
  }, [saveTextEdit]);

  const addWhiteout = useCallback((box: WhiteoutRect) => {
    setWhiteouts((prev) => [...prev, box]);
    setHistory((prev) => [...prev, `whiteout-${box.id}`]);
  }, []);

  const addTextBox = useCallback((box: AddedTextBox) => {
    setAddedTexts((prev) => [...prev, box]);
    setHistory((prev) => [...prev, `addedText-${box.id}`]);
  }, []);

  const addDrawing = useCallback((drawing: FreehandDrawing) => {
    setDrawings((prev) => [...prev, drawing]);
    setHistory((prev) => [...prev, `drawing-${drawing.id}`]);
  }, []);

  const addSignature = useCallback((sig: SignatureItem) => {
    setSignatures((prev) => [...prev, sig]);
    setHistory((prev) => [...prev, `sig-${sig.id}`]);
  }, []);

  const addImage = useCallback((img: PlacedImage) => {
    setImages((prev) => [...prev, img]);
    setHistory((prev) => [...prev, `img-${img.id}`]);
  }, []);

  const rotatePage = useCallback((pageIndex: number, direction: 'cw' | 'ccw') => {
    setDocState((prev) => {
      const current = prev.rotations[pageIndex] || 0;
      const delta = direction === 'cw' ? 90 : -90;
      return {
        ...prev,
        rotations: {
          ...prev.rotations,
          [pageIndex]: (current + delta + 360) % 360,
        },
      };
    });
  }, []);

  const deletePage = useCallback((pageIndex: number) => {
    setDocState((prev) => {
      const updated = new Set(prev.deletedPages);
      updated.add(pageIndex);
      return {
        ...prev,
        deletedPages: updated,
      };
    });
  }, []);

  const undo = useCallback(() => {
    if (history.length === 0) return;
    const lastAction = history[history.length - 1];
    setHistory((prev) => prev.slice(0, prev.length - 1));

    if (lastAction.startsWith('edit-')) {
      const id = lastAction.replace('edit-', '');
      setEditedTexts((prev) => prev.filter((item) => item.id !== id));
    } else if (lastAction.startsWith('whiteout-')) {
      const id = lastAction.replace('whiteout-', '');
      setWhiteouts((prev) => prev.filter((item) => item.id !== id));
    } else if (lastAction.startsWith('addedText-')) {
      const id = lastAction.replace('addedText-', '');
      setAddedTexts((prev) => prev.filter((item) => item.id !== id));
    } else if (lastAction.startsWith('sig-')) {
      const id = lastAction.replace('sig-', '');
      setSignatures((prev) => prev.filter((item) => item.id !== id));
    } else if (lastAction.startsWith('img-')) {
      const id = lastAction.replace('img-', '');
      setImages((prev) => prev.filter((item) => item.id !== id));
    } else if (lastAction.startsWith('drawing-')) {
      const id = lastAction.replace('drawing-', '');
      setDrawings((prev) => prev.filter((item) => item.id !== id));
    }
  }, [history]);

  /**
   * Compile and download to device
   */
  const downloadPDF = useCallback(async (customFileName?: string) => {
    if (!docState.arrayBuffer) return;
    try {
      setIsExporting(true);
      const targetName = customFileName?.trim() || docState.fileName || 'document.pdf';
      await PDFExportService.exportAndDownload({
        originalBuffer: docState.arrayBuffer,
        fileName: targetName,
        pages: docState.pages,
        editedTexts,
        whiteouts,
        addedTexts,
        drawings,
        images,
        signatures,
        rotations: docState.rotations,
        deletedPages: docState.deletedPages,
      });
      setIsDownloadModalOpen(false);
    } catch (err) {
      console.error('Failed to export PDF:', err);
      alert('Error generating the PDF download. Please try again.');
    } finally {
      setIsExporting(false);
    }
  }, [docState, editedTexts, whiteouts, addedTexts, drawings, images, signatures]);

  const value = useMemo(
    () => ({
      docState,
      currentPage,
      zoom,
      isLoading,
      isExporting,
      activeTab,
      activeTool,
      activeFontSize,
      activeColor,
      activePenSize,
      editingWord,
      editedTexts,
      addedTexts,
      whiteouts,
      drawings,
      images,
      signatures,
      isSignatureModalOpen,
      isImageModalOpen,
      isDownloadModalOpen,
      loadPDF,
      setFileName,
      setCurrentPage,
      setZoom,
      setActiveTab,
      setActiveTool,
      setActiveFontSize,
      setActiveColor,
      setActivePenSize,
      setEditingWord,
      saveTextEdit,
      deleteTextElement,
      addWhiteout,
      addTextBox,
      addDrawing,
      addSignature,
      addImage,
      rotatePage,
      deletePage,
      setIsSignatureModalOpen,
      setIsImageModalOpen,
      setIsDownloadModalOpen,
      undo,
      canUndo: history.length > 0,
      downloadPDF,
    }),
    [
      docState,
      currentPage,
      zoom,
      isLoading,
      isExporting,
      activeTab,
      activeTool,
      activeFontSize,
      activeColor,
      activePenSize,
      editingWord,
      editedTexts,
      addedTexts,
      whiteouts,
      drawings,
      images,
      signatures,
      isSignatureModalOpen,
      isImageModalOpen,
      isDownloadModalOpen,
      loadPDF,
      setFileName,
      saveTextEdit,
      deleteTextElement,
      addWhiteout,
      addTextBox,
      addDrawing,
      addSignature,
      addImage,
      rotatePage,
      deletePage,
      undo,
      history.length,
      downloadPDF,
    ]
  );

  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
};

export const useEditor = () => {
  const context = useContext(EditorContext);
  if (!context) {
    throw new Error('useEditor must be used within an EditorProvider');
  }
  return context;
};
