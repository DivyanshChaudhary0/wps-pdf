import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { TextElement } from '../../types/editor';
import { Bold, Italic, Minus, Plus, Trash2, Check, X } from 'lucide-react';

interface InlineTextEditorProps {
  element: TextElement;
  zoom: number;
  displayOffsetY?: number;
  onDraftChange?: (draft: TextElement) => void;
  onSave: (updated: TextElement) => void;
  onDelete: (element: TextElement) => void;
  onClose: () => void;
}

function buildCssFontFamily(el: TextElement, customFamily?: string): string {
  const cat = customFamily || el.familyCategory || el.fontFamily || 'sans-serif';
  if (cat === 'serif') return '"Times New Roman", Times, Georgia, serif';
  if (cat === 'monospace') return '"Courier New", Courier, monospace';
  return 'Arial, Helvetica, -apple-system, sans-serif';
}

const COLORS = ['#000000', '#dc2626', '#2563eb', '#16a34a', '#ca8a04', '#7c3aed', '#6b7280'];
const FONT_SIZES = [7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 32];

export const InlineTextEditor: React.FC<InlineTextEditorProps> = ({
  element,
  zoom,
  displayOffsetY = 0,
  onDraftChange,
  onSave,
  onDelete,
  onClose,
}) => {
  const [text, setText] = useState(element.currentText);
  const [isBold, setIsBold] = useState(!!element.isBold);
  const [isItalic, setIsItalic] = useState(!!element.isItalic);
  const [fontSize, setFontSize] = useState(element.fontSize);
  const [fontFamilyCategory, setFontFamilyCategory] = useState<'sans-serif' | 'serif' | 'monospace'>(
    (element.familyCategory as 'sans-serif' | 'serif' | 'monospace') || 'sans-serif'
  );
  const [color, setColor] = useState(element.color || '#000000');
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setText(element.currentText);
    setIsBold(!!element.isBold);
    setIsItalic(!!element.isItalic);
    setFontSize(element.fontSize);
    setFontFamilyCategory(
      (element.familyCategory as 'sans-serif' | 'serif' | 'monospace') || 'sans-serif'
    );
    setColor(element.color || '#000000');
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }, [element]);

  useEffect(() => {
    if (!onDraftChange) return;
    onDraftChange({
      ...element,
      currentText: text,
      isDeleted: false,
      isBold,
      isItalic,
      fontSize,
      fontFamily: fontFamilyCategory,
      familyCategory: fontFamilyCategory,
      cssFontFamily: buildCssFontFamily(element, fontFamilyCategory),
      color,
    });
  }, [text, isBold, isItalic, fontSize, fontFamilyCategory, color, element, onDraftChange]);

  const commitEdit = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed) {
      onDelete(element);
    } else {
      onSave({
        ...element,
        currentText: text,
        isDeleted: false,
        isBold,
        isItalic,
        fontSize,
        fontFamily: fontFamilyCategory,
        familyCategory: fontFamilyCategory,
        cssFontFamily: buildCssFontFamily(element, fontFamilyCategory),
        color,
      });
    }
  }, [text, element, onSave, onDelete, isBold, isItalic, fontSize, fontFamilyCategory, color]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      commitEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'b' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      setIsBold((b) => !b);
    } else if (e.key === 'i' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      setIsItalic((i) => !i);
    }
  };

  const fontSizePx = Math.max(8, fontSize * zoom);
  const cssFontFamily = buildCssFontFamily(element, fontFamilyCategory);

  const typoStyle: React.CSSProperties = {
    fontSize: `${fontSizePx}px`,
    fontFamily: cssFontFamily,
    fontWeight: isBold ? 700 : 400,
    fontStyle: isItalic ? 'italic' : 'normal',
    color: color,
    lineHeight: 1.2,
    letterSpacing: '0px',
  };

  const maxColWidthPx = Math.max(
    element.screenWidth * zoom,
    (element.maxWidth || Math.max(element.screenWidth, 250)) * zoom
  );
  const minBoxWidthPx = Math.min(maxColWidthPx, Math.max(element.screenWidth * zoom, 20));

  const padX = 2;
  const padY = 1;

  return (
    <div
      className="absolute z-50"
      style={{
        left: `${element.screenX * zoom - padX}px`,
        top: `${(element.screenY + displayOffsetY) * zoom - padY}px`,
      }}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {/* ──── Floating Format Toolbar (above) ──── */}
      <div
        className="absolute flex items-center gap-1 bg-white border border-gray-300 rounded-md shadow-xl px-1.5 py-1 whitespace-nowrap"
        style={{ bottom: '100%', left: 0, marginBottom: '6px', zIndex: 60 }}
        onMouseDown={(e) => e.preventDefault()} // prevent blur
      >
        {/* Bold Toggle */}
        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); setIsBold((b) => !b); }}
          className={`p-1 rounded font-bold transition ${
            isBold
              ? 'bg-blue-600 text-white ring-1 ring-blue-700'
              : 'text-gray-700 hover:bg-gray-100'
          }`}
          title="Bold (Ctrl+B)"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>

        {/* Italic Toggle */}
        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); setIsItalic((i) => !i); }}
          className={`p-1 rounded transition ${
            isItalic
              ? 'bg-blue-600 text-white ring-1 ring-blue-700'
              : 'text-gray-700 hover:bg-gray-100'
          }`}
          title="Italic (Ctrl+I)"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>

        {/* Separator */}
        <div className="w-px h-4 bg-gray-300 mx-0.5" />

        {/* Font Family Selector */}
        <select
          value={fontFamilyCategory}
          onChange={(e) => setFontFamilyCategory(e.target.value as 'sans-serif' | 'serif' | 'monospace')}
          className="text-[11px] font-medium border border-gray-200 rounded px-1 py-0.5 bg-white text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
          title="Font Family"
        >
          <option value="sans-serif">Arial / Sans</option>
          <option value="serif">Times / Serif</option>
          <option value="monospace">Courier / Mono</option>
        </select>

        {/* Separator */}
        <div className="w-px h-4 bg-gray-300 mx-0.5" />

        {/* Font Size Controls */}
        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); setFontSize((s) => Math.max(6, s - 1)); }}
          className="p-1 rounded text-gray-600 hover:bg-gray-100 transition"
          title="Decrease font size"
        >
          <Minus className="w-3 h-3" />
        </button>

        <select
          value={Math.round(fontSize)}
          onChange={(e) => setFontSize(Number(e.target.value))}
          className="text-[11px] font-semibold border border-gray-200 rounded px-1 py-0.5 bg-white text-gray-700 focus:outline-none"
        >
          {FONT_SIZES.map((sz) => (
            <option key={sz} value={sz}>
              {sz} pt
            </option>
          ))}
          {!FONT_SIZES.includes(Math.round(fontSize)) && (
            <option value={Math.round(fontSize)}>{Math.round(fontSize)} pt</option>
          )}
        </select>

        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); setFontSize((s) => Math.min(72, s + 1)); }}
          className="p-1 rounded text-gray-600 hover:bg-gray-100 transition"
          title="Increase font size"
        >
          <Plus className="w-3 h-3" />
        </button>

        {/* Separator */}
        <div className="w-px h-4 bg-gray-300 mx-0.5" />

        {/* Color Swatches */}
        {COLORS.map((c) => (
          <button
            key={c}
            type="button"
            onMouseDown={(e) => { e.preventDefault(); setColor(c); }}
            className={`w-3.5 h-3.5 rounded-full border transition-transform ${
              color === c
                ? 'scale-125 ring-2 ring-blue-500 ring-offset-1'
                : 'hover:scale-110'
            }`}
            style={{ backgroundColor: c, borderColor: c === '#000000' ? '#6b7280' : c }}
            title={`Color ${c}`}
          />
        ))}

        {/* Separator */}
        <div className="w-px h-4 bg-gray-300 mx-0.5" />

        {/* Save Checkmark */}
        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); commitEdit(); }}
          className="p-1 rounded bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition font-medium"
          title="Save edit (Enter)"
        >
          <Check className="w-3.5 h-3.5" />
        </button>

        {/* Cancel X */}
        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); onClose(); }}
          className="p-1 rounded text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition"
          title="Cancel (Esc)"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        {/* Delete */}
        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); onDelete(element); }}
          className="p-1 rounded text-red-500 hover:bg-red-50 transition ml-0.5"
          title="Delete this text completely"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* ──── Solid White Cover + Input ──── */}
      <div
        style={{
          background: '#ffffff',
          padding: `${padY}px ${padX}px`,
          boxShadow: '0 0 0 1.5px #2563eb',
          borderRadius: '1px',
        }}
      >
        <div
          className="inline-grid items-stretch bg-white"
          style={{
            gridTemplateColumns: 'minmax(0, 1fr)',
            minWidth: `${minBoxWidthPx}px`,
            maxWidth: `${maxColWidthPx}px`,
          }}
        >
          {/* Invisible mirror div for auto-width & multi-line auto-height within column */}
          <div
            aria-hidden
            className="invisible pointer-events-none select-none"
            style={{
              ...typoStyle,
              gridArea: '1/1/2/2',
              whiteSpace: 'pre-wrap',
              overflowWrap: 'break-word',
              wordBreak: 'break-word',
              paddingRight: '2px',
            }}
          >
            {(text || '\u00a0') + (text.endsWith('\n') ? '\u200b' : '')}
          </div>

          {/* Actual multi-line column-constrained textarea */}
          <textarea
            ref={inputRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            className="bg-white border-0 outline-none p-0 m-0 w-full h-full resize-none overflow-hidden"
            style={{
              ...typoStyle,
              gridArea: '1/1/2/2',
              whiteSpace: 'pre-wrap',
              overflowWrap: 'break-word',
              wordBreak: 'break-word',
            }}
          />
        </div>

        {/* Corner handles */}
        <div className="absolute -top-[2px] -left-[2px] w-[4px] h-[4px] bg-blue-600 rounded-full pointer-events-none" />
        <div className="absolute -top-[2px] -right-[2px] w-[4px] h-[4px] bg-blue-600 rounded-full pointer-events-none" />
        <div className="absolute -bottom-[2px] -left-[2px] w-[4px] h-[4px] bg-blue-600 rounded-full pointer-events-none" />
        <div className="absolute -bottom-[2px] -right-[2px] w-[4px] h-[4px] bg-blue-600 rounded-full pointer-events-none" />

        {/* Shortcut hint */}
        <div className="absolute -bottom-[18px] left-0 text-[9px] bg-gray-800 text-white px-1.5 py-0.5 rounded shadow pointer-events-none whitespace-nowrap opacity-90 z-50">
          Enter ↵ save · Shift+Enter newline · Esc cancel · Ctrl+B bold · Ctrl+I italic
        </div>
      </div>
    </div>
  );
};
