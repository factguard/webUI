import type { IntentType } from "@/lib/types";
import { findAllMatchingPlaces } from "@/lib/mcp/seoul-facts";
import {
  getKstCurrentYear,
  getKstDateOffsetString,
  getKstTodayDateString,
  getKstWeekdayDateString,
} from "@/lib/kst-time";

export interface ParsedIntentResult {
  intent: IntentType;
  confidenceReason: string;
  extractedDate?: string;
  extractedTime?: string;
  extractedPlaces: string[];
  isNightQuery: boolean;
  isBreakTimeQuery: boolean;
}

/**
 * 자연어 입력 또는 첨부 파일 여부에 따라 결정론적으로 의도를 분기합니다.
 * - 일정표 파일(PDF/TXT/이미지) 첨부 -> itinerary_verify
 * - 다중 시간대(2개 이상) 또는 화살표/코스/일정 검증 구문 + 다중 경유지 -> itinerary_verify
 * - 단일 장소 또는 장소 간 운영 비교 질의 -> place_query
 */
export function classifyIntent(
  rawText: string,
  options?: { hasAttachment?: boolean }
): ParsedIntentResult {
  const text = rawText.trim();
  const matchedPlaces = findAllMatchingPlaces(text);

  // Extract date in KST (e.g. 2026-12-14, 12월 14일, 오늘, 내일, 월요일 등)
  let extractedDate: string | undefined;
  const kstYear = getKstCurrentYear();
  const isoMatch = text.match(/(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    extractedDate = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  } else {
    const krDateMatch = text.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
    if (krDateMatch) {
      const [, m, d] = krDateMatch;
      extractedDate = `${kstYear}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    } else if (/오늘|\btoday\b/i.test(text)) {
      extractedDate = getKstTodayDateString();
    } else if (/내일|\btomorrow\b/i.test(text)) {
      extractedDate = getKstDateOffsetString(1);
    } else if (/모레/.test(text)) {
      extractedDate = getKstDateOffsetString(2);
    } else if (/월요일|월요|\bmonday\b/i.test(text)) {
      extractedDate = getKstWeekdayDateString(1);
    } else if (/화요일|화요|\btuesday\b/i.test(text)) {
      extractedDate = getKstWeekdayDateString(2);
    } else if (/수요일|수요|\bwednesday\b/i.test(text)) {
      extractedDate = getKstWeekdayDateString(3);
    } else if (/목요일|목요|\bthursday\b/i.test(text)) {
      extractedDate = getKstWeekdayDateString(4);
    } else if (/금요일|금요|\bfriday\b/i.test(text)) {
      extractedDate = getKstWeekdayDateString(5);
    } else if (/토요일|토요|\bsaturday\b/i.test(text)) {
      extractedDate = getKstWeekdayDateString(6);
    } else if (/일요일|일요|\bsunday\b/i.test(text)) {
      extractedDate = getKstWeekdayDateString(0);
    } else if (/크리스마스|성탄절/.test(text)) {
      extractedDate = `${kstYear}-12-25`;
    }
  }

  // Extract time (e.g. 14:40, 오후 2시 40분, 15시, 오전 10시)
  let extractedTime: string | undefined;
  const colonTimes = [...text.matchAll(/\b(\d{1,2}):(\d{2})\b/g)];
  if (colonTimes.length > 0) {
    const h = colonTimes[0][1].padStart(2, "0");
    const m = colonTimes[0][2];
    extractedTime = `${h}:${m}`;
  } else {
    const krTime = text.match(/(오전|오후)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/);
    if (krTime) {
      const meridiem = krTime[1];
      let hour = Number(krTime[2]);
      const min = krTime[3] ? Number(krTime[3]) : 0;
      if (meridiem === "오후" && hour < 12) hour += 12;
      if (meridiem === "오전" && hour === 12) hour = 0;
      extractedTime = `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
    }
  }

  const isNightQuery = /야간|야경|밤|저녁 개장|달빛기행|연장개관/.test(text);
  const isBreakTimeQuery = /브레이크타임|브레이크 타임|라스트오더|쉬는\s*시간/.test(text);

  if (options?.hasAttachment) {
    return {
      intent: "itinerary_verify",
      confidenceReason:
        "일정표(TXT, PDF, MD) 파일이 첨부되어 AI 파싱 후 MCP 전체 코스 자동 검증을 실행했습니다.",
      extractedDate: extractedDate ?? getKstTodayDateString(),
      extractedTime,
      extractedPlaces: matchedPlaces.map((p) => p.name),
      isNightQuery,
      isBreakTimeQuery,
    };
  }

  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const hasArrowRoute = /->|→|▶|⇒/.test(text);
  const hasItineraryKeywords = /(일정|코스|동선|스케줄|루트|타임라인).*(검증|확인|짜|수정|체크)?/.test(
    text
  );
  const krTimeMatches = [...text.matchAll(/(오전|오후)?\s*\d{1,2}\s*시/g)];
  const totalTimeTokens = colonTimes.length + krTimeMatches.length;

  const isMultiStopItinerary =
    totalTimeTokens >= 2 ||
    (hasArrowRoute && matchedPlaces.length >= 2) ||
    (lines.length >= 3 && matchedPlaces.length >= 2) ||
    (hasItineraryKeywords && matchedPlaces.length >= 2) ||
    matchedPlaces.length >= 3;

  if (isMultiStopItinerary) {
    return {
      intent: "itinerary_verify",
      confidenceReason: "다중 시간대·경유지 코스가 감지되어 여행 일정 검증 타임라인 모드로 분기합니다.",
      extractedDate: extractedDate ?? getKstTodayDateString(),
      extractedTime,
      extractedPlaces: matchedPlaces.map((p) => p.name),
      isNightQuery,
      isBreakTimeQuery,
    };
  }

  return {
    intent: "place_query",
    confidenceReason: "장소 운영 정보 실시간 질의 모드로 처리합니다.",
    extractedDate: extractedDate ?? getKstTodayDateString(),
    extractedTime,
    extractedPlaces: matchedPlaces.map((p) => p.name),
    isNightQuery,
    isBreakTimeQuery,
  };
}
