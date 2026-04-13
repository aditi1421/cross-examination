"use client";

import { useState, useCallback } from "react";

interface FileUploadProps {
  matterId: string;
  onUploadComplete: () => void;
}

export default function FileUpload({ matterId, onUploadComplete }: FileUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [progress, setProgress] = useState<string[]>([]);

  const uploadFile = async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("matter_id", matterId);

    setProgress((p) => [...p, `Uploading ${file.name}...`]);

    const res = await fetch("/api/documents", {
      method: "POST",
      body: formData,
    });

    const data = await res.json();
    if (res.ok) {
      setProgress((p) => [
        ...p,
        `${file.name}: ${data.doc_type} (${data.page_count} pages, ${Math.round(data.text_length / 1000)}k chars)`,
      ]);
    } else {
      setProgress((p) => [...p, `Error: ${data.error}`]);
    }
  };

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      setUploading(true);
      setProgress([]);

      for (const file of Array.from(files)) {
        await uploadFile(file);
      }

      setUploading(false);
      onUploadComplete();
    },
    [matterId, onUploadComplete]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (e.dataTransfer.files.length > 0) {
        handleFiles(e.dataTransfer.files);
      }
    },
    [handleFiles]
  );

  return (
    <div className="space-y-4">
      <div
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
          dragOver
            ? "border-blue-500 bg-blue-50"
            : "border-gray-300 hover:border-gray-400"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => {
          const input = document.createElement("input");
          input.type = "file";
          input.multiple = true;
          input.accept = ".pdf,.docx,.doc,.txt";
          input.onchange = (e) => {
            const files = (e.target as HTMLInputElement).files;
            if (files) handleFiles(files);
          };
          input.click();
        }}
      >
        {uploading ? (
          <div className="space-y-2">
            <div className="animate-spin inline-block w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full" />
            <p className="text-sm text-gray-600">Processing documents...</p>
          </div>
        ) : (
          <>
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            <p className="mt-2 text-sm text-gray-600">
              Drop PDFs here or click to upload
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Witness affidavits, SOC, SOD, expert reports, depositions, correspondence
            </p>
          </>
        )}
      </div>

      {progress.length > 0 && (
        <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1 max-h-40 overflow-y-auto">
          {progress.map((line, i) => (
            <p key={i} className={line.startsWith("Error") ? "text-red-600" : "text-gray-700"}>
              {line}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
