export const MAX_FILE_BYTES = 15 * 1024 * 1024;

export type Progress = (fraction: number, label: string) => void;

export function isPdf(file: File) {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

async function readPdf(file: File, onProgress: Progress): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  const pages: string[] = [];
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      onProgress((i - 1) / doc.numPages, `Reading page ${i} of ${doc.numPages}`);
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      let line = "";
      for (const item of content.items) {
        if (!("str" in item)) continue;
        line += item.str + (item.hasEOL ? "\n" : " ");
      }
      pages.push(line);
    }
  } finally {
    await task.destroy();
  }
  onProgress(1, "Done");
  return pages.join("\n\n");
}

async function readImage(file: File, onProgress: Progress): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  onProgress(0, "Getting the reader ready");
  const worker = await createWorker("eng", 1, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr",
    langPath: "/ocr",
    workerBlobURL: false,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress(m.progress, "Reading your screenshot");
    },
  });
  try {
    const { data } = await worker.recognize(file);
    onProgress(1, "Done");
    return data.text;
  } finally {
    await worker.terminate();
  }
}

export async function readFileText(file: File, onProgress: Progress): Promise<string> {
  if (file.size > MAX_FILE_BYTES) throw new Error("That file is too big. Use a file under 15 MB.");
  if (isPdf(file)) return readPdf(file, onProgress);
  if (file.type.startsWith("image/")) return readImage(file, onProgress);
  throw new Error("Use a screenshot (image) or a PDF statement.");
}
