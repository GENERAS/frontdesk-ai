import type {
  AnalysisKind,
  DocumentAnalysisResult,
  LanguageCode,
} from "../types";
import { getApiUrl } from "../utils/backendUrl";
import { compressImageFileToJpeg } from "../utils/screenCapture";
import { verifyInvoiceArithmetic } from "./invoiceVerifier";

const MAX_PDF_BYTES = 6 * 1024 * 1024; // 6 MB

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] || "" : "";
      if (!base64) {
        reject(new Error("Could not read file contents."));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Could not read selected file."));
    reader.readAsDataURL(file);
  });
}

export interface AnalyzeDocumentOptions {
  file: File;
  language: LanguageCode;
  dataSaver: boolean;
  simpleLanguage: boolean;
  taskHint?: AnalysisKind;
  question?: string;
}

export async function analyzeUploadedDocument({
  file,
  language,
  dataSaver,
  simpleLanguage,
  taskHint = "general",
  question = "",
}: AnalyzeDocumentOptions): Promise<{
  result: DocumentAnalysisResult;
  previewUrl: string | null;
}> {
  const isPdf =
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  const isImage = file.type.startsWith("image/");

  if (!isPdf && !isImage) {
    throw new Error(
      "Please choose a photo (JPG, PNG, WebP) or a PDF document."
    );
  }

  let base64Data = "";
  let mimeType = file.type;
  let previewUrl: string | null = null;

  if (isPdf) {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error(
        "PDF is larger than 6 MB. Please upload a smaller file or take a photo of the key page."
      );
    }
    base64Data = await fileToBase64(file);
    mimeType = "application/pdf";
  } else {
    const compressed = await compressImageFileToJpeg(file, dataSaver);
    base64Data = compressed.base64;
    previewUrl = compressed.previewUrl;
    mimeType = "image/jpeg";
  }

  const response = await fetch(getApiUrl("/api/analyze"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mimeType,
      base64Data,
      fileName: file.name,
      language,
      simpleLanguage,
      taskHint,
      question: question.trim(),
    }),
  });

  const rawText = await response.text();
  let data: Partial<DocumentAnalysisResult> & { error?: string };
  try {
    data = JSON.parse(rawText);
  } catch {
    throw new Error(
      `Analysis server returned HTTP ${response.status}. Confirm the live backend is running.`
    );
  }

  if (!response.ok) {
    throw new Error(data.error || `Document analysis failed (HTTP ${response.status}).`);
  }

  const lineItems = Array.isArray(data.extractedLineItems)
    ? data.extractedLineItems
    : [];
  const currency = typeof data.currency === "string" && data.currency ? data.currency : "RWF";
  const verification =
    data.verification ??
    verifyInvoiceArithmetic(
      lineItems,
      typeof data.statedTotal === "number" ? data.statedTotal : null,
      typeof data.statedTax === "number" ? data.statedTax : null,
      currency
    );

  const result: DocumentAnalysisResult = {
    kind: data.kind ?? "general",
    title: data.title || file.name,
    observed: Array.isArray(data.observed) ? data.observed : [],
    inferred: Array.isArray(data.inferred) ? data.inferred : [],
    recommended: Array.isArray(data.recommended) ? data.recommended : [],
    missingOrUncertain: Array.isArray(data.missingOrUncertain)
      ? data.missingOrUncertain
      : [],
    warnings: Array.isArray(data.warnings) ? data.warnings : [],
    steps: Array.isArray(data.steps) ? data.steps : [],
    spokenSummary: data.spokenSummary || "",
    extractedLineItems: lineItems,
    statedTotal:
      typeof data.statedTotal === "number" ? data.statedTotal : null,
    statedTax: typeof data.statedTax === "number" ? data.statedTax : null,
    currency,
    verification,
    elapsedMs: typeof data.elapsedMs === "number" ? data.elapsedMs : 0,
    analyzedAt: Date.now(),
    fileName: file.name,
    mimeType,
    model: data.model || "gemini-helium",
  };

  return { result, previewUrl };
}

/**
 * Browser Text-to-Speech helper for Blind / Low-Vision accessibility read-aloud.
 */
export function speakTextAloud(
  text: string,
  language: LanguageCode,
  slowSpeech: boolean
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang =
      language === "fr" ? "fr-FR" : language === "rw" ? "rw-RW" : "en-US";
    utterance.rate = slowSpeech ? 0.78 : 0.98;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore unsupported speechSynthesis edge cases
  }
}

export function stopSpeakingAloud(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
