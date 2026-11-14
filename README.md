# WPS Office Web PDF Editor 📑

A desktop-class, 100% client-side PDF editing web application inspired by **WPS Office**.
No login, no database, no server uploads, and completely free to host.

---

## ✨ Features

- **📑 WPS Office Ribbon UI:** Tabbed ribbon navigation (**Home**, **Edit Content**, **Annotate**, **Sign Document**, **Page Tools**).
- **✏️ Click-to-Edit Any Word:** Hovering over words highlights them. Click on any text block to change the text in place or press backspace/delete to erase it.
- **🧹 Precision Eraser / Whiteout Tool:** Drag a rectangle over any text, graphic, or logo to erase it cleanly.
- **✍️ Digital Signatures:** Draw signatures with smoothing, type in cursive font, or upload an existing signature image.
- **🖼️ Image Insertion:** Place logos, stamps, and images anywhere on the document.
- **🖊️ Annotation Tools:** Highlighters (yellow, green, pink, orange) and freehand vector pen with stroke size controls.
- **🔄 Page Management:** Visual thumbnail sidebar with page jump, 90° rotation (clockwise & counter-clockwise), and page deletion.
- **💾 Instant Download to Device:** Compiles the modified PDF in seconds using `pdf-lib` and triggers an immediate download to your computer.
- **🔒 100% Privacy:** The PDF never leaves your browser. Works completely offline.

---

## 🏗️ Industry-Grade Folder Structure

```
wps-pdf-editor/
├── dist/                     # Production-ready static output (drag & drop to Netlify)
├── public/                   # Static assets & PDF.js web worker
│   └── pdf.worker.min.mjs
├── src/
│   ├── components/
│   │   ├── common/           # Shared UI components (EmptyDropzone, tooltips)
│   │   ├── layout/           # Application shell (Header, Ribbon, Sidebar, StatusBar)
│   │   ├── viewer/           # PDF display engine (PDFViewer, PageView, TextDetectionLayer, DrawingCanvas)
│   │   └── modals/           # Dialogs (SignatureModal, ImageModal)
│   ├── context/
│   │   └── EditorContext.tsx # Centralized reactive state, undo stack, active tools
│   ├── services/
│   │   ├── pdfjsService.ts   # Mozilla PDF.js canvas renderer & word coordinate extractor
│   │   └── pdfExportService.ts # pdf-lib binary compiler, whiteout cover patches, & exporter
│   ├── types/
│   │   ├── editor.ts         # Editor tool types, annotations, text elements
│   │   └── pdf.ts            # PDF document state & detected word metrics
│   ├── App.tsx               # Main layout & keyboard shortcut listener
│   ├── main.tsx              # React DOM entry point
│   └── index.css             # Tailwind CSS & custom styling
├── index.html
├── package.json
├── tailwind.config.js
└── vite.config.ts
```

---

## 🚀 Running Locally

1. Open PowerShell or Terminal inside this folder:
   ```bash
   cd "C:\Users\HP\OneDrive\Desktop\wps-pdf-editor"
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
3. Open the URL shown (e.g. `http://localhost:5173`) in your browser.

---

## 🌐 How to Deploy to Netlify (100% Free Forever)

### Method 1: Instant Drag & Drop (Takes 10 Seconds)
1. In your project terminal, run:
   ```bash
   npm run build
   ```
   *(This creates/updates the `dist` folder)*.
2. Go to **[app.netlify.com/drop](https://app.netlify.com/drop)** in your web browser.
3. Sign in or create a free account (no credit card needed).
4. Drag and drop the **`dist`** folder from your project into the Netlify drop zone.
5. Your WPS PDF Editor is now live with a free `https://your-app-name.netlify.app` link!

### Method 2: GitHub Automatic Deploy
1. Push this folder to a GitHub repository.
2. Go to [Netlify](https://netlify.com) and click **"Add new site" -> "Import an existing project"**.
3. Choose your repository. Netlify will detect Vite automatically (Build command: `npm run build`, Publish directory: `dist`).
4. Click **Deploy**. Any future code updates will deploy automatically!
