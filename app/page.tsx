"use client";

import { useState, useRef } from "react";
import { PDFDocument, rgb } from "pdf-lib";
import { saveAs } from "file-saver";
import fontkit from "@pdf-lib/fontkit";

export default function Home() {
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Helpers
  const isPDF = (f: File) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

  const addFiles = (newFiles: FileList | File[]) => {
    const arr = Array.from(newFiles).filter(isPDF);
    // avoid duplicates by name+size
    const map = new Map<string, File>();
    [...files, ...arr].forEach((f) => {
      map.set(`${f.name}-${f.size}`, f);
    });
    setFiles(Array.from(map.values()));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addFiles(e.target.files);
    if (inputRef.current) inputRef.current.value = "";
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const clearAll = () => setFiles([]);

  // Drag & drop handlers
  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
      e.dataTransfer.clearData();
    }
  };

  // Main processing
  const processPDFs = async () => {
    if (files.length === 0) return;

    try {
      setProcessing(true);

      const mergedPdf = await PDFDocument.create();
      mergedPdf.registerFontkit(fontkit);

      // Load Comic Sans Bold
      const fontBytes = await fetch("/fonts/comicbd.ttf").then((res) => res.arrayBuffer());
      const customFont = await mergedPdf.embedFont(fontBytes);

      for (const file of files) {
        const bytes = await file.arrayBuffer();
        const pdf = await PDFDocument.load(bytes);

        if (pdf.getPageCount() === 0) continue;

        // Copy first page only
        const [firstPage] = await mergedPdf.copyPages(pdf, [0]);
        mergedPdf.addPage(firstPage);

        const page = mergedPdf.getPages().at(-1)!;
        const { width, height } = page.getSize();

        const name = file.name.replace(/\.pdf$/i, "");
        const fontSize = 12;
        const margin = 28.8; // 0.4 inch

        const textWidth = customFont.widthOfTextAtSize(name, fontSize);
        const x = width - textWidth - margin;
        const y = height - margin - fontSize;

        // White background box (no border)
        page.drawRectangle({
          x: x - 4,
          y: y - 2,
          width: textWidth + 8,
          height: fontSize + 4,
          color: rgb(1, 1, 1),
        });

        // Text
        page.drawText(name, {
          x,
          y,
          size: fontSize,
          font: customFont,
          color: rgb(0, 0, 0),
        });
      }

      const out = await mergedPdf.save();
      const ab = out.buffer as ArrayBuffer;
      saveAs(new Blob([ab]), "FINAL_MERGED.pdf");
    } catch (err) {
      console.error(err);
      alert("Something went wrong while processing PDFs.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <main style={{ maxWidth: 900, margin: "40px auto", padding: "0 20px", fontFamily: "system-ui, sans-serif" }}>
      <h1 style={{ marginBottom: 8, color: "#000", fontSize: 28, fontWeight: 600 }}>PDF Processor</h1>
      <p style={{ marginTop: 0, marginBottom: 28, color: "#333", fontSize: 14, lineHeight: 1.5 }}>
        Drop PDFs below or click to select. We will keep page 1, add the filename label, and merge everything.
      </p>

      {/* Drop Zone */}
      <div
        onDragOver={onDragOver}
        onDragEnter={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        style={{
          border: "2px dashed #999",
          borderRadius: 8,
          padding: "48px 24px",
          textAlign: "center",
          cursor: "pointer",
          background: isDragging ? "#f3f4f6" : "#f9fafb",
          transition: "background 0.2s, border-color 0.2s",
          borderColor: isDragging ? "#2563eb" : "#999",
        }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="application/pdf"
          onChange={handleInputChange}
          style={{ display: "none" }}
        />
        <div style={{ fontSize: 18, marginBottom: 8, fontWeight: 500, color: "#000" }}>
          {isDragging ? "Drop files here…" : "Drag & drop PDFs here"}
        </div>
        <div style={{ color: "#555", fontSize: 13 }}>or click to browse</div>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: "#000" }}>Files ({files.length})</h3>
            <button
              onClick={clearAll}
              style={{
                border: "1px solid #ccc",
                background: "#f3f4f6",
                color: "#333",
                padding: "8px 12px",
                borderRadius: 6,
                cursor: "pointer",
                fontSize: 13,
                fontWeight: 500,
                transition: "background 0.2s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#e5e7eb")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "#f3f4f6")}
            >
              Clear All
            </button>
          </div>

          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {files.map((f, i) => (
              <li
                key={`${f.name}-${f.size}-${i}`}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "12px 14px",
                  border: "1px solid #ddd",
                  borderRadius: 6,
                  marginBottom: 8,
                  background: "#fff",
                }}
              >
                <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#000", fontSize: 14 }}>
                  {f.name}
                </div>
                <button
                  onClick={() => removeFile(i)}
                  style={{
                    marginLeft: 12,
                    border: "1px solid #fca5a5",
                    background: "#fee2e2",
                    color: "#991b1b",
                    padding: "6px 10px",
                    borderRadius: 5,
                    cursor: "pointer",
                    fontSize: 12,
                    fontWeight: 500,
                    transition: "background 0.2s",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#fecaca")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "#fee2e2")}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Actions */}
      <div style={{ marginTop: 32, display: "flex", gap: 12 }}>
        <button
          onClick={processPDFs}
          disabled={files.length === 0 || processing}
          style={{
            padding: "12px 20px",
            borderRadius: 6,
            border: "none",
            background: files.length === 0 ? "#d1d5db" : "#2563eb",
            color: "#fff",
            cursor: files.length === 0 ? "not-allowed" : "pointer",
            fontSize: 14,
            fontWeight: 500,
            transition: "background 0.2s",
            opacity: files.length === 0 ? 0.7 : 1,
          }}
          onMouseEnter={(e) => {
            if (files.length > 0) e.currentTarget.style.background = "#1d4ed8";
          }}
          onMouseLeave={(e) => {
            if (files.length > 0) e.currentTarget.style.background = "#2563eb";
          }}
        >
          {processing ? "Processing…" : "Process & Merge PDFs"}
        </button>
      </div>
    </main>
  );
}