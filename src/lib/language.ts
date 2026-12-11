import type { DetectedLang, McpLang } from "@/lib/types";

export interface LanguageDetectionResult {
  detectedLang: DetectedLang;
  mcpLang: McpLang;
  languageName: string;
}

/**
 * 시간(09:30, 2:00 PM), 전화번호(02-1234-5678, +82-2-...), 날짜(2026-12-14),
 * URL 및 숫자를 제외한 순수 자연어 문자를 기준으로 입력 언어를 감지합니다.
 */
export function detectLanguage(text: string): LanguageDetectionResult {
  const cleaned = text
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\+?\d[\d\s\-().]{5,}\d/g, " ")
    .replace(/\b\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2}\b/g, " ")
    .replace(/\b\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?)?\b/gi, " ")
    .replace(/\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?)\b/gi, " ")
    .replace(/\b(?:kst|utc|mcp|pdf|txt|md)\b/gi, " ")
    .replace(/\d+/g, " ");

  const hangulCount = (cleaned.match(/[가-힣ㄱ-ㅎㅏ-ㅣ]/g) ?? []).length;
  const kanaCount = (cleaned.match(/[\u3040-\u30ff]/g) ?? []).length;
  const cjkCount = (cleaned.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const latinCount = (cleaned.match(/[A-Za-z]/g) ?? []).length;

  if (
    hangulCount === 0 &&
    kanaCount === 0 &&
    cjkCount === 0 &&
    latinCount === 0
  ) {
    return {
      detectedLang: "ko",
      mcpLang: "ko",
      languageName: "Korean",
    };
  }

  // 한국어 문장에 영문 브랜드/약어가 일부 섞여 있어도 한국어로 감지
  if (hangulCount > 0 && hangulCount >= latinCount * 0.25) {
    return {
      detectedLang: "ko",
      mcpLang: "ko",
      languageName: "Korean",
    };
  }

  if (kanaCount > 0) {
    return {
      detectedLang: "ja",
      mcpLang: "en",
      languageName: "Japanese",
    };
  }

  if (cjkCount > 0 && cjkCount >= latinCount) {
    return {
      detectedLang: "zh",
      mcpLang: "en",
      languageName: "Chinese",
    };
  }

  if (latinCount > 0) {
    return {
      detectedLang: "en",
      mcpLang: "en",
      languageName: "English",
    };
  }

  return {
    detectedLang: "ko",
    mcpLang: "ko",
    languageName: "Korean",
  };
}
