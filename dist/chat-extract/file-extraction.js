import "./chunk-MCKGQKYU.js";

// src/utils/file-extraction.ts
var PLAIN_TEXT_EXTENSIONS = /* @__PURE__ */ new Set([
  ".txt",
  ".text",
  ".log",
  ".json",
  ".xml",
  ".yaml",
  ".yml",
  ".tsv",
  ".svg",
  ".md",
  ".markdown",
  ".csv",
  ".html",
  ".htm",
  ".tex",
  ".latex"
]);
var IMAGE_EXTENSIONS = /* @__PURE__ */ new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".bmp",
  ".tif",
  ".tiff"
]);
var OFFICE_EXTENSIONS = /* @__PURE__ */ new Set([
  ".pdf",
  ".docx",
  ".docm",
  ".dotx",
  ".dotm",
  ".xlsx",
  ".xlsm",
  ".xltx",
  ".xltm",
  ".pptx",
  ".pptm",
  ".potx",
  ".potm",
  ".ppsx",
  ".ppsm",
  ".odt",
  ".ods",
  ".odp",
  ".odg",
  ".rtf",
  ".epub",
  ".zip"
]);
async function extractFileContent(file) {
  const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (PLAIN_TEXT_EXTENSIONS.has(extension)) {
    const text = await file.text();
    if (!text.trim()) throw new Error(`No text found in "${file.name}"`);
    return text;
  }
  if (IMAGE_EXTENSIONS.has(extension) || file.type.startsWith("image/")) {
    const { createWorker } = await import("./src-IC4YIXPQ.js");
    const worker = await createWorker("eng");
    try {
      const { data } = await worker.recognize(file);
      if (!data.text.trim()) throw new Error("OCR could not find readable text");
      return data.text.trim();
    } finally {
      await worker.terminate();
    }
  }
  if (!OFFICE_EXTENSIONS.has(extension)) {
    throw new Error(
      `Unsupported file type "${extension || "unknown"}". Try PDF, Office/OpenDocument, text, Markdown, HTML, CSV, EPUB, LaTeX, or an image.`
    );
  }
  try {
    const { OfficeParser } = await import("./officeparser.browser-5RJ5GXDP.js");
    const ast = await OfficeParser.parseOffice(file, {
      extractAttachments: true,
      ocr: true,
      ocrConfig: { language: "eng" }
    });
    const { value } = await ast.to("md");
    if (typeof value !== "string" || !value.trim()) {
      throw new Error("No readable text could be extracted");
    }
    return value.trimEnd();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown extraction error";
    throw new Error(`Could not read "${file.name}": ${message}`);
  }
}
export {
  extractFileContent
};
