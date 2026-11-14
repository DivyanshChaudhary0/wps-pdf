import React, { useState } from 'react';
import { useEditor } from '../../context/EditorContext';
import { X, Upload, Check, Image as ImageIcon } from 'lucide-react';

export const ImageModal: React.FC = () => {
  const { isImageModalOpen, setIsImageModalOpen, addImage, currentPage } = useEditor();
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setDataUrl(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleApply = () => {
    if (!dataUrl) return;

    addImage({
      id: `img-${Date.now()}`,
      pageIndex: currentPage - 1,
      dataUrl,
      x: 100,
      y: 300,
      width: 140,
      height: 100,
    });

    setIsImageModalOpen(false);
    setDataUrl(null);
  };

  if (!isImageModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-gray-200 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between bg-gray-50">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-gray-800">Insert Image or Logo</h3>
          </div>
          <button
            onClick={() => setIsImageModalOpen(false)}
            className="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-200 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 flex flex-col items-center">
          <label className="w-full h-48 border-2 border-dashed border-gray-300 hover:border-emerald-500 rounded-lg flex flex-col items-center justify-center cursor-pointer bg-gray-50 hover:bg-emerald-50/20 transition p-4">
            <input
              type="file"
              accept="image/png, image/jpeg"
              onChange={handleFileChange}
              className="hidden"
            />
            {dataUrl ? (
              <img
                src={dataUrl}
                alt="Selected asset"
                className="max-h-40 object-contain rounded"
              />
            ) : (
              <>
                <Upload className="w-9 h-9 text-gray-400 mb-2" />
                <span className="text-xs font-semibold text-gray-700">
                  Click to select image from your device
                </span>
                <span className="text-[10px] text-gray-400 mt-1">
                  Supports PNG and JPG formats
                </span>
              </>
            )}
          </label>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-end gap-2 bg-gray-50">
          <button
            onClick={() => setIsImageModalOpen(false)}
            className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-200 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleApply}
            disabled={!dataUrl}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-sm flex items-center gap-1.5 transition active:scale-95"
          >
            <Check className="w-3.5 h-3.5" />
            Place on Page
          </button>
        </div>
      </div>
    </div>
  );
};
