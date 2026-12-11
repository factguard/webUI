import { extractText } from "unpdf";
import type { ItineraryErrorCode } from "@/lib/types";
import { validateItineraryFile } from "@/lib/upload-validation";

export interface FileExtractionSuccess {
  ok: true;
  fileName: string;
  extension: ".txt" | ".pdf" | ".md";
  text: string;
  pageCount?: number;
}

export interface FileExtractionFailure {
  ok: false;
  errorCode: ItineraryErrorCode;
  error: string;
  suggestion: string;
  allowManualInput: boolean;
}

export type FileExtractionResult = FileExtractionSuccess | FileExtractionFailure;

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\u0000/g, "")
    .trim();
}

function countMeaningfulChars(text: string): number {
  const matches = text.match(/[가-힣A-Za-z0-9]/g);
  return matches ? matches.length : 0;
}

/**
 * 업로드된 일정표 파일(.txt, .pdf, .md)을 서버에서 검증하고 텍스트를 추출합니다.
 * 판독 불가능하거나 텍스트가 비어 있는 PDF는 추측하지 않고 명확한 안내를 반환합니다.
 */
export async function extractTextFromUploadedFile(
  file: File
): Promise<FileExtractionResult> {
  const validation = validateItineraryFile({
    name: file.name,
    size: file.size,
    type: file.type,
  });

  if (!validation.valid || !validation.extension) {
    const isTooLarge = file.size > 5 * 1024 * 1024;
    return {
      ok: false,
      errorCode: isTooLarge ? "FILE_TOO_LARGE" : "INVALID_FILE_TYPE",
      error:
        validation.error ??
        "지원하지 않는 파일 형식입니다. .txt, .pdf, .md 파일만 지원합니다.",
      suggestion:
        ".txt, .pdf, .md 형식의 일정표 파일을 선택하거나 텍스트로 직접 일정을 입력해 주세요.",
      allowManualInput: true,
    };
  }

  if (validation.extension === ".txt" || validation.extension === ".md") {
    const raw = await file.text();
    const cleaned = normalizeExtractedText(raw);
    if (countMeaningfulChars(cleaned) < 4) {
      return {
        ok: false,
        errorCode: "NO_STOPS_EXTRACTED",
        error: "업로드한 파일에서 읽을 수 있는 일정 텍스트를 찾지 못했습니다.",
        suggestion:
          "방문 시간과 장소명이 포함된 일정 내용을 텍스트 입력창에 직접 입력해 주세요.",
        allowManualInput: true,
      };
    }

    return {
      ok: true,
      fileName: file.name,
      extension: validation.extension,
      text: cleaned,
    };
  }

  // .pdf extraction via unpdf
  try {
    const arrayBuffer = await file.arrayBuffer();
    const uint8 = new Uint8Array(arrayBuffer);

    // Quick PDF signature check (%PDF-)
    const header = new TextDecoder("ascii").decode(uint8.slice(0, 8));
    if (!header.includes("%PDF")) {
      return {
        ok: false,
        errorCode: "UNREADABLE_PDF",
        error:
          "유효한 PDF 문서가 아니거나 파일이 손상되어 텍스트를 추출할 수 없습니다.",
        suggestion:
          "정상적인 텍스트 기반 PDF를 업로드하거나, 일정 내용을 복사해 텍스트로 직접 입력해 주세요.",
        allowManualInput: true,
      };
    }

    const extracted = await extractText(uint8, { mergePages: true });
    const rawText = Array.isArray(extracted.text)
      ? extracted.text.join("\n")
      : String(extracted.text ?? "");
    const cleaned = normalizeExtractedText(rawText);

    if (countMeaningfulChars(cleaned) < 6) {
      return {
        ok: false,
        errorCode: "UNREADABLE_PDF",
        error:
          "PDF에서 읽을 수 있는 텍스트가 추출되지 않았습니다. 스캔된 이미지 형태의 PDF이거나 내용이 비어 있을 수 있습니다.",
        suggestion:
          "서울 팩트가드는 판독 불가한 PDF의 일정을 임의로 추측하지 않습니다. 일정 텍스트를 직접 입력하거나 텍스트가 포함된 .txt / .md / .pdf 파일을 업로드해 주세요.",
        allowManualInput: true,
      };
    }

    return {
      ok: true,
      fileName: file.name,
      extension: ".pdf",
      text: cleaned,
      pageCount: extracted.totalPages,
    };
  } catch {
    return {
      ok: false,
      errorCode: "UNREADABLE_PDF",
      error:
        "PDF 문서를 판독하는 중 오류가 발생했습니다. 암호화되었거나 지원되지 않는 PDF 형식일 수 있습니다.",
      suggestion:
        "암호가 해제된 텍스트 PDF를 업로드하거나, 일정 내용을 복사해 텍스트로 직접 입력해 주세요.",
      allowManualInput: true,
    };
  }
}
