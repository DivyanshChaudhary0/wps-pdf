import React, { useEffect } from 'react';
import { EditorProvider, useEditor } from './context/EditorContext';
import { Header } from './components/layout/Header';
import { Ribbon } from './components/layout/Ribbon';
import { Sidebar } from './components/layout/Sidebar';
import { StatusBar } from './components/layout/StatusBar';
import { PDFViewer } from './components/viewer/PDFViewer';
import { EmptyDropzone } from './components/common/EmptyDropzone';
import { SignatureModal } from './components/modals/SignatureModal';
import { ImageModal } from './components/modals/ImageModal';
import { DownloadModal } from './components/modals/DownloadModal';

const EditorApp: React.FC = () => {
  const { docState, undo } = useEditor();

  // Global keyboard shortcuts (Ctrl+Z for Undo)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo]);

  return (
    <div className="flex flex-col h-screen w-screen bg-[#eef2f6] overflow-hidden">
      {/* Top Application Header */}
      <Header />

      {docState.arrayBuffer ? (
        <>
          {/* WPS Office Ribbon Navigation & Toolbars */}
          <Ribbon />

          {/* Main Editing Workspace */}
          <div className="flex-1 flex overflow-hidden relative">
            <Sidebar />
            <PDFViewer />
          </div>

          {/* Bottom Status & Zoom Bar */}
          <StatusBar />

          {/* Modals */}
          <SignatureModal />
          <ImageModal />
          <DownloadModal />
        </>
      ) : (
        <EmptyDropzone />
      )}
    </div>
  );
};

export default function App() {
  return (
    <EditorProvider>
      <EditorApp />
    </EditorProvider>
  );
}
