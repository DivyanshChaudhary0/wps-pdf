import React, { useRef, useState } from 'react';
import { useEditor } from '../../context/EditorContext';
import { X, Eraser, Check, PenTool, Type, Upload } from 'lucide-react';

export const SignatureModal: React.FC = () => {
  const { isSignatureModalOpen, setIsSignatureModalOpen, addSignature, currentPage } = useEditor();
  const [tab, setTab] = useState<'draw' | 'type' | 'upload'>('draw');
  const [typedName, setTypedName] = useState('');
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // Clear canvas
  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDrawing(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const handleMouseUp = () => {
    setIsDrawing(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setUploadedImage(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleApply = () => {
    let dataUrl = '';

    if (tab === 'draw') {
      const canvas = canvasRef.current;
      if (!canvas) return;
      dataUrl = canvas.toDataURL('image/png');
    } else if (tab === 'type') {
      if (!typedName.trim()) return;
      // Generate cursive image from typed name
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = 400;
      tempCanvas.height = 150;
      const ctx = tempCanvas.getContext('2d');
      if (ctx) {
        ctx.font = '48px "Brush Script MT", "Segoe Script", cursive';
        ctx.fillStyle = '#000000';
        ctx.fillText(typedName, 20, 90);
        dataUrl = tempCanvas.toDataURL('image/png');
      }
    } else if (tab === 'upload') {
      if (!uploadedImage) return;
      dataUrl = uploadedImage;
    }

    if (!dataUrl) return;

    // Add signature onto current page at center-bottom
    addSignature({
      id: `sig-${Date.now()}`,
      pageIndex: currentPage - 1,
      dataUrl,
      x: 150,
      y: 120, // 120 pt from bottom
      width: 160,
      height: 60,
    });

    setIsSignatureModalOpen(false);
  };

  if (!isSignatureModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-gray-200 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between bg-gray-50">
          <h3 className="text-sm font-bold text-gray-800">Add Digital Signature</h3>
          <button
            onClick={() => setIsSignatureModalOpen(false)}
            className="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-200 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-gray-100 bg-gray-50/50 px-5 pt-2 gap-4">
          <button
            onClick={() => setTab('draw')}
            className={`pb-2 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition ${
              tab === 'draw'
                ? 'border-orange-500 text-orange-600'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            Draw
          </button>
          <button
            onClick={() => setTab('type')}
            className={`pb-2 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition ${
              tab === 'type'
                ? 'border-orange-500 text-orange-600'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            Type
          </button>
          <button
            onClick={() => setTab('upload')}
            className={`pb-2 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition ${
              tab === 'upload'
                ? 'border-orange-500 text-orange-600'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Upload
          </button>
        </div>

        {/* Body Content */}
        <div className="p-5 flex flex-col items-center">
          {tab === 'draw' && (
            <div className="w-full flex flex-col items-center">
              <div className="w-full h-44 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg relative cursor-crosshair overflow-hidden">
                <canvas
                  ref={canvasRef}
                  width={380}
                  height={170}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onMouseLeave={handleMouseUp}
                  className="w-full h-full block"
                />
                <span className="absolute bottom-2 left-3 text-[10px] text-gray-400 pointer-events-none">
                  Sign above using your mouse or touchpad
                </span>
              </div>
              <div className="w-full flex justify-end mt-2">
                <button
                  onClick={handleClear}
                  className="text-xs text-gray-500 hover:text-red-500 flex items-center gap-1 transition"
                >
                  <Eraser className="w-3 h-3" />
                  Clear Pad
                </button>
              </div>
            </div>
          )}

          {tab === 'type' && (
            <div className="w-full flex flex-col gap-3">
              <input
                type="text"
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                placeholder="Type your full name..."
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-orange-500"
              />
              <div className="w-full h-32 bg-gray-50 border border-gray-200 rounded-lg flex items-center justify-center p-4">
                <span className="text-3xl italic text-gray-800 font-serif">
                  {typedName || 'Your Signature'}
                </span>
              </div>
            </div>
          )}

          {tab === 'upload' && (
            <div className="w-full flex flex-col items-center">
              <label className="w-full h-40 border-2 border-dashed border-gray-300 hover:border-orange-400 rounded-lg flex flex-col items-center justify-center cursor-pointer bg-gray-50 hover:bg-orange-50/20 transition p-4">
                <input
                  type="file"
                  accept="image/png, image/jpeg"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                {uploadedImage ? (
                  <img
                    src={uploadedImage}
                    alt="Uploaded signature"
                    className="max-h-32 object-contain"
                  />
                ) : (
                  <>
                    <Upload className="w-8 h-8 text-gray-400 mb-2" />
                    <span className="text-xs font-semibold text-gray-600">
                      Click to upload image (PNG, JPG)
                    </span>
                    <span className="text-[10px] text-gray-400 mt-1">
                      Transparent PNGs work best
                    </span>
                  </>
                )}
              </label>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-end gap-2 bg-gray-50">
          <button
            onClick={() => setIsSignatureModalOpen(false)}
            className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-200 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleApply}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white shadow-sm flex items-center gap-1.5 transition active:scale-95"
          >
            <Check className="w-3.5 h-3.5" />
            Apply Signature
          </button>
        </div>
      </div>
    </div>
  );
};
