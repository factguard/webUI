export const ALLOWED_ITINERARY_EXTENSIONS = [".txt", ".pdf", ".md"] as const;

export const ALLOWED_ITINERARY_MIME_TYPES = [
  "text/plain",
  "text/markdown",
  "text/x-markdown",
  "application/pdf",
] as const;

export const ITINERARY_FILE_ACCEPT =
  ".txt,.pdf,.md,text/plain,text/markdown,application/pdf";

export const MAX_ITINERARY_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export const ITINERARY_UPLOAD_HELPER_TEXT =
  "일정표(TXT, PDF, MD) 첨부 시 AI 분석 후 MCP 자동 검증";

export const UNSUPPORTED_FILE_ERROR_MESSAGE =
  "지원하지 않는 파일 형식입니다. .txt, .pdf, .md 파일만 지원합니다.";

export const FILE_TOO_LARGE_ERROR_MESSAGE =
  "파일 용량이 5MB를 초과했습니다. 5MB 이하의 .txt, .pdf, .md 파일만 지원합니다.";

export interface FileValidationResult {
  valid: boolean;
  extension?: ".txt" | ".pdf" | ".md";
  error?: string;
}

export function getLowerExtension(fileName: string): string {
  const dotIdx = fileName.lastIndexOf(".");
  if (dotIdx < 0) return "";
  return fileName.slice(dotIdx).toLowerCase();
}

export function validateItineraryFile(file: {
  name: string;
  size: number;
  type?: string;
}): FileValidationResult {
  const ext = getLowerExtension(file.name);
  if (
    ext !== ".txt" &&
    ext !== ".pdf" &&
    ext !== ".md"
  ) {
    return {
      valid: false,
      error: UNSUPPORTED_FILE_ERROR_MESSAGE,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: "파일 내용이 비어 있습니다. 일정 내용이 담긴 .txt, .pdf, .md 파일만 지원합니다.",
    };
  }

  if (file.size > MAX_ITINERARY_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: FILE_TOO_LARGE_ERROR_MESSAGE,
    };
  }

  return {
    valid: true,
    extension: ext,
  };
}
