import React, { useState } from 'react';
import { UploadCloud, ShieldCheck, Edit3, FileDown } from 'lucide-react';
import { useEditor } from '../../context/EditorContext';

export const EmptyDropzone: React.FC = () => {
  const { loadPDF, isLoading } = useEditor();
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type === 'application/pdf') {
      loadPDF(file);
    } else {
      alert('Please drop a valid PDF file.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      loadPDF(file);
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 bg-gradient-to-b from-gray-50 to-gray-100 select-none overflow-y-auto">
      <div className="max-w-xl w-full">
        {/* Main Upload Box */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all duration-200 bg-white shadow-lg ${
            isDragging
              ? 'border-orange-500 bg-orange-50/50 scale-[1.02]'
              : 'border-gray-300 hover:border-orange-400 hover:shadow-xl'
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="application/pdf"
            className="hidden"
          />

          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-tr from-orange-500 to-red-500 text-white flex items-center justify-center shadow-md">
            <UploadCloud className="w-9 h-9" />
          </div>

          <h2 className="text-xl font-bold text-gray-800 mb-1">
            Drop your PDF here or <span className="text-orange-600 underline">browse</span>
          </h2>
          <p className="text-sm text-gray-500 mb-6">
            Supports any standard PDF document. 100% private, files never leave your computer.
          </p>

          <button
            type="button"
            className="px-6 py-2.5 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-semibold rounded-lg shadow-sm transition active:scale-95 text-sm"
          >
            {isLoading ? 'Loading PDF...' : 'Select PDF File'}
          </button>
        </div>

        {/* Feature Badges */}
        <div className="grid grid-cols-3 gap-4 mt-8">
          <div className="flex items-center gap-2 p-3 bg-white rounded-lg border border-gray-200 shadow-sm">
            <Edit3 className="w-5 h-5 text-orange-500 shrink-0" />
            <div className="text-left">
              <h4 className="text-xs font-bold text-gray-800">In-Place Editing</h4>
              <p className="text-[10px] text-gray-500">Click words to edit or delete</p>
            </div>
          </div>

          <div className="flex items-center gap-2 p-3 bg-white rounded-lg border border-gray-200 shadow-sm">
            <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
            <div className="text-left">
              <h4 className="text-xs font-bold text-gray-800">100% Private</h4>
              <p className="text-[10px] text-gray-500">No server uploads or logins</p>
            </div>
          </div>

          <div className="flex items-center gap-2 p-3 bg-white rounded-lg border border-gray-200 shadow-sm">
            <FileDown className="w-5 h-5 text-blue-500 shrink-0" />
            <div className="text-left">
              <h4 className="text-xs font-bold text-gray-800">Instant Download</h4>
              <p className="text-[10px] text-gray-500">Saves directly to your device</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
