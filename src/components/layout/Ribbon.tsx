import React from 'react';
import {
  MousePointer,
  Hand,
  Type,
  Eraser,
  PenTool,
  Highlighter,
  Image as ImageIcon,
  RotateCw,
  RotateCcw,
  Trash2,
  FileSignature,
  Maximize2,
  PlusSquare,
} from 'lucide-react';
import { useEditor } from '../../context/EditorContext';
import type { RibbonTab } from '../../types/editor';

export const Ribbon: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    activeTool,
    setActiveTool,
    activeFontSize,
    setActiveFontSize,
    activeColor,
    setActiveColor,
    activePenSize,
    setActivePenSize,
    currentPage,
    rotatePage,
    deletePage,
    setIsSignatureModalOpen,
    setIsImageModalOpen,
    setZoom,
    docState,
  } = useEditor();

  const tabs: { id: RibbonTab; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'edit', label: 'Edit Content' },
    { id: 'annotate', label: 'Annotate' },
    { id: 'sign', label: 'Sign Document' },
    { id: 'page', label: 'Page Tools' },
  ];

  const colors = ['#000000', '#dc2626', '#2563eb', '#16a34a', '#ca8a04', '#7c3aed', '#ffffff'];

  return (
    <div className="bg-white border-b border-gray-200 select-none shadow-sm z-20">
      {/* 1. Ribbon Tabs Header */}
      <div className="flex items-center px-4 bg-gray-50 border-b border-gray-200">
        <div className="flex gap-1 -mb-[1px]">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  // Automatically activate appropriate default tool for the tab
                  if (tab.id === 'edit' && activeTool !== 'edit-text' && activeTool !== 'eraser' && activeTool !== 'add-text') {
                    setActiveTool('edit-text');
                  } else if (tab.id === 'annotate' && activeTool !== 'highlighter' && activeTool !== 'pen') {
                    setActiveTool('highlighter');
                  }
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-t-md transition-all ${
                  isActive
                    ? 'bg-white text-orange-600 border-t-2 border-t-orange-500 border-x border-x-gray-200 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Active Tab Ribbon Toolbar */}
      <div className="h-16 px-4 py-1.5 flex items-center gap-6 overflow-x-auto">
        {/* TAB 1: HOME */}
        {activeTab === 'home' && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <ToolButton
                icon={<MousePointer className="w-4 h-4" />}
                label="Select"
                active={activeTool === 'select'}
                onClick={() => setActiveTool('select')}
              />
              <ToolButton
                icon={<Hand className="w-4 h-4" />}
                label="Hand Tool"
                active={activeTool === 'hand'}
                onClick={() => setActiveTool('hand')}
              />
            </div>

            <Divider />

            <div className="flex items-center gap-1">
              <ToolButton
                icon={<Maximize2 className="w-4 h-4" />}
                label="Fit Width"
                onClick={() => setZoom(1.35)}
              />
              <ToolButton
                icon={<Type className="w-4 h-4" />}
                label="Edit Words"
                active={activeTool === 'edit-text'}
                onClick={() => {
                  setActiveTab('edit');
                  setActiveTool('edit-text');
                }}
              />
            </div>
          </div>
        )}

        {/* TAB 2: EDIT (WPS Core Text Editing & Erase) */}
        {activeTab === 'edit' && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <ToolButton
                icon={<Type className="w-4 h-4 text-orange-600" />}
                label="Edit Text"
                description="Click any word to change or delete it"
                active={activeTool === 'edit-text'}
                onClick={() => setActiveTool('edit-text')}
                badge="Click to Edit"
              />
              <ToolButton
                icon={<Eraser className="w-4 h-4 text-rose-500" />}
                label="Eraser / Whiteout"
                description="Drag box over any text or logo to erase"
                active={activeTool === 'eraser'}
                onClick={() => setActiveTool('eraser')}
              />
              <ToolButton
                icon={<PlusSquare className="w-4 h-4 text-blue-600" />}
                label="Add Text"
                description="Click anywhere to type new text"
                active={activeTool === 'add-text'}
                onClick={() => setActiveTool('add-text')}
              />
              <ToolButton
                icon={<ImageIcon className="w-4 h-4 text-emerald-600" />}
                label="Add Image"
                description="Insert a logo, stamp, or photo"
                onClick={() => setIsImageModalOpen(true)}
              />
            </div>

            <Divider />

            {/* Font & Color Inspector */}
            <div className="flex items-center gap-3">
              {/* Font Size Selector */}
              <div className="flex items-center gap-1">
                <span className="text-[11px] text-gray-500 font-medium">Size:</span>
                <select
                  value={activeFontSize}
                  onChange={(e) => setActiveFontSize(Number(e.target.value))}
                  className="text-xs border border-gray-200 rounded px-1.5 py-1 bg-white focus:outline-none focus:border-orange-500 font-medium"
                >
                  {[9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32].map((size) => (
                    <option key={size} value={size}>
                      {size} pt
                    </option>
                  ))}
                </select>
              </div>

              {/* Color Swatches */}
              <div className="flex items-center gap-1">
                <span className="text-[11px] text-gray-500 font-medium">Color:</span>
                <div className="flex items-center gap-1 bg-gray-50 p-1 rounded border border-gray-200">
                  {colors.map((c) => (
                    <button
                      key={c}
                      onClick={() => setActiveColor(c)}
                      className={`w-4 h-4 rounded-full border transition-transform ${
                        activeColor === c ? 'scale-125 ring-2 ring-orange-500' : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: c, borderColor: c === '#ffffff' ? '#cbd5e1' : c }}
                      title={c}
                    />
                  ))}
                </div>
              </div>

              <div className="hidden xl:flex items-center gap-1.5 px-3 py-1 bg-blue-50 border border-blue-200 text-blue-700 text-[11px] rounded-md font-medium ml-2">
                <span>💡 Double-click or click any text to edit or erase in place</span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ANNOTATE */}
        {activeTab === 'annotate' && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <ToolButton
                icon={<Highlighter className="w-4 h-4 text-amber-500" />}
                label="Highlighter"
                active={activeTool === 'highlighter'}
                onClick={() => {
                  setActiveTool('highlighter');
                  setActiveColor('#fef08a'); // soft yellow highlight
                }}
              />
              <ToolButton
                icon={<PenTool className="w-4 h-4 text-purple-600" />}
                label="Pen"
                active={activeTool === 'pen'}
                onClick={() => {
                  setActiveTool('pen');
                  if (activeColor === '#fef08a') setActiveColor('#000000');
                }}
              />
            </div>

            <Divider />

            {/* Stroke & Color control */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-gray-500 font-medium">Thickness:</span>
                <input
                  type="range"
                  min="1"
                  max="12"
                  value={activePenSize}
                  onChange={(e) => setActivePenSize(Number(e.target.value))}
                  className="w-20 accent-orange-500 cursor-pointer"
                />
                <span className="text-xs font-semibold text-gray-700 min-w-[20px]">
                  {activePenSize}px
                </span>
              </div>

              <div className="flex items-center gap-1">
                <span className="text-[11px] text-gray-500 font-medium">Color:</span>
                <div className="flex items-center gap-1 bg-gray-50 p-1 rounded border border-gray-200">
                  {['#fef08a', '#bbf7d0', '#fed7aa', '#fbcfe8', '#000000', '#2563eb', '#dc2626'].map((c) => (
                    <button
                      key={c}
                      onClick={() => setActiveColor(c)}
                      className={`w-4 h-4 rounded-full border transition-transform ${
                        activeColor === c ? 'scale-125 ring-2 ring-orange-500' : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: c, borderColor: '#cbd5e1' }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: SIGN DOCUMENT */}
        {activeTab === 'sign' && (
          <div className="flex items-center gap-4">
            <ToolButton
              icon={<FileSignature className="w-4 h-4 text-blue-600" />}
              label="Create Signature"
              description="Draw, type, or upload your signature"
              onClick={() => setIsSignatureModalOpen(true)}
              badge="Ready"
            />
            <span className="text-xs text-gray-500 max-w-sm">
              Click to generate a transparent digital signature and place it anywhere on your PDF.
            </span>
          </div>
        )}

        {/* TAB 5: PAGE TOOLS */}
        {activeTab === 'page' && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <ToolButton
                icon={<RotateCcw className="w-4 h-4" />}
                label="Rotate Left"
                description="Rotate page 90° CCW"
                onClick={() => rotatePage(currentPage - 1, 'ccw')}
              />
              <ToolButton
                icon={<RotateCw className="w-4 h-4" />}
                label="Rotate Right"
                description="Rotate page 90° CW"
                onClick={() => rotatePage(currentPage - 1, 'cw')}
              />
              <ToolButton
                icon={<Trash2 className="w-4 h-4 text-red-500" />}
                label="Delete Page"
                description="Remove active page"
                onClick={() => {
                  if (confirm(`Are you sure you want to delete page ${currentPage}?`)) {
                    deletePage(currentPage - 1);
                  }
                }}
              />
            </div>
            <span className="text-xs text-gray-500">
              Active Page: <strong className="text-gray-700">{currentPage}</strong> of {docState.numPages}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

const ToolButton: React.FC<{
  icon: React.ReactNode;
  label: string;
  description?: string;
  active?: boolean;
  onClick: () => void;
  badge?: string;
}> = ({ icon, label, description, active, onClick, badge }) => (
  <button
    onClick={onClick}
    title={description || label}
    className={`relative flex flex-col items-center justify-center px-3 py-1.5 rounded-md min-w-[64px] transition-all ${
      active
        ? 'bg-orange-50 text-orange-600 ring-1 ring-orange-400 font-semibold shadow-inner'
        : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
    }`}
  >
    {badge && (
      <span className="absolute -top-1 -right-1 bg-gradient-to-r from-orange-500 to-red-500 text-white text-[9px] font-bold px-1 rounded-full shadow-sm">
        {badge}
      </span>
    )}
    <div className="mb-0.5">{icon}</div>
    <span className="text-[11px] leading-tight text-center">{label}</span>
  </button>
);

const Divider: React.FC = () => <div className="h-8 w-[1px] bg-gray-200" />;
