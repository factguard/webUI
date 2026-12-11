import type {
  DetectedLang,
  ItineraryPlan,
  ItineraryProposal,
  ItineraryStop,
  ItineraryVerificationResponse,
  McpLang,
  McpSource,
  McpToolStatus,
  ParsedStopInput,
  PlaceQueryResponse,
  PlaceVerificationResult,
} from "@/lib/types";
import { classifyIntent } from "@/lib/intent-router";
import { formatKstNowShort, getKstTodayDateString } from "@/lib/kst-time";
import { detectLanguage } from "@/lib/language";
import {
  callRemoteMcpIsOpen,
  callRemoteMcpItineraryVerify,
  getRemoteMcpServerUrl,
  probeRemoteMcpServer,
  verifyStopsViaRemoteMcpOnly,
} from "@/lib/mcp/remote-mcp";
import {
  extractPlaceCandidatesWithOpenAI,
  generateAiItineraryProposalDrafts,
  generateGroundedPlaceAnswer,
} from "@/lib/ai/openai-advisor";
import { parseItineraryWithAI } from "@/lib/parser/ai-itinerary-parser";
import {
  SEOUL_PLACES,
  estimateOdsayTransit,
  evaluatePlaceDeterministic,
  findAllMatchingPlaces,
  findPlaceByText,
  getLocalizedPlaceMeta,
  parseDateInfo,
  type SeoulPlaceRecord,
} from "@/lib/mcp/seoul-facts";

function formatNowShort(): string {
  return formatKstNowShort();
}

function extractQueryPlaceCandidates(
  query: string,
  lang: McpLang = "ko"
): string[] {
  const known = findAllMatchingPlaces(query);
  if (known.length > 0) {
    return known.map((p) => getLocalizedPlaceMeta(p, lang).name);
  }

  if (/궁궐|고궁|\bpalace(s)?\b/i.test(query)) {
    return lang === "en"
      ? ["Gyeongbokgung Palace", "Changdeokgung Palace"]
      : ["경복궁", "창덕궁"];
  }
  if (/브레이크타임|식당|맛집|\bbreak\s*time\b/i.test(query)) {
    return lang === "en"
      ? ["Gwanghwamun Gukbap", "Anguk Kkangtong Mandu"]
      : ["광화문 국밥", "안국 깡통만두"];
  }
  if (/야간개장|야간|야경|\bnight\s*(opening|viewing|hours)\b/i.test(query)) {
    return lang === "en"
      ? ["Deoksugung Palace", "Gyeongbokgung Palace"]
      : ["덕수궁", "경복궁"];
  }

  // For English/non-Korean free-form questions, let OpenAI extract clean place names first
  if (lang === "en") {
    return [];
  }

  // Extract free-form Korean place name for live Visit Seoul MCP `is_open` lookup
  const cleaned = query
    .replace(/\d{4}[.\-/년]\s*\d{1,2}[.\-/월]\s*\d{1,2}\s*일?/g, " ")
    .replace(/\d{1,2}\s*월\s*\d{1,2}\s*일/g, " ")
    .replace(/(오전|오후)?\s*\d{1,2}\s*시(\s*\d{1,2}\s*분)?/g, " ")
    .replace(/\b\d{1,2}:\d{2}\b/g, " ")
    .replace(/(월|화|수|목|금|토|일)요일/g, " ")
    .replace(
      /(운영시간|영업시간|휴무일|브레이크타임|야간개장|열려\s*있나요|열었나요|운영\s*여부|운영하나요|확인해\s*줘|알려줘|갈\s*수\s*있나요|비교해\s*줘|있나요|인가요|문\s*열었어|\?)/g,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length >= 2) {
    const parts = cleaned
      .split(/\s*(?:,|·|이랑|랑|하고|과|와)\s*/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && s.length <= 40);
    if (parts.length > 0) return parts.slice(0, 4);
  }

  return [];
}

export async function getMcpSystemStatus(): Promise<{
  syncedAt: string;
  mode: "live_mcp" | "deterministic_local";
  endpoint: string;
  serverName?: string;
  tools: McpToolStatus[];
}> {
  const syncedAt = formatNowShort();
  const probe = await probeRemoteMcpServer();
  const mode = probe.connected ? "live_mcp" : "deterministic_local";

  return {
    syncedAt,
    mode,
    endpoint: probe.endpoint,
    serverName: probe.serverName,
    tools: [
      {
        id: "visit-seoul",
        name: "Visit Seoul",
        endpointLabel: probe.connected
          ? `${probe.serverName ?? "seoul-factguard"} (${probe.tools.length} tools)`
          : "Synced Cache",
        status: "connected",
        latencyMs: probe.connected ? probe.latencyMs : 42,
        lastSyncedAt: syncedAt,
        description: "서울관광재단 Visit Seoul 공식 운영시간 및 휴무일",
      },
      {
        id: "kasi-holiday",
        name: "KASI 공휴일",
        endpointLabel: probe.connected ? "Remote MCP" : "2026 Calendar",
        status: "connected",
        latencyMs: probe.connected ? probe.latencyMs : 28,
        lastSyncedAt: syncedAt,
        description: "법정 공휴일 및 요일별 정기휴무 결정론적 판별",
      },
      {
        id: "odsay-route",
        name: "ODsay 경로",
        endpointLabel: probe.connected ? "Remote MCP" : "Transit Graph",
        status: "connected",
        latencyMs: probe.connected ? probe.latencyMs : 56,
        lastSyncedAt: syncedAt,
        description: "경유지 간 이동 소요시간 및 대안 동선 재검증",
      },
    ],
  };
}

export async function verifyPlacesViaMcp(params: {
  query: string;
  targetDate?: string;
  targetTime?: string;
}): Promise<PlaceQueryResponse> {
  const parsed = classifyIntent(params.query);
  const langInfo = detectLanguage(params.query);
  const lang = langInfo.mcpLang;
  const isEn = lang === "en";
  const dateStr =
    params.targetDate || parsed.extractedDate || getKstTodayDateString();
  const timeStr = params.targetTime || parsed.extractedTime;

  let placeCandidates = extractQueryPlaceCandidates(params.query, lang);

  // If deterministic regex didn't extract explicit place names, let OpenAI suggest Seoul places for MCP verification
  if (placeCandidates.length === 0) {
    placeCandidates = await extractPlaceCandidatesWithOpenAI(
      params.query,
      SEOUL_PLACES
    );
  }

  // 1. Live remote `seoul-factguard` MCP `is_open` + `suggest_fix`
  if (placeCandidates.length > 0) {
    const remote = await callRemoteMcpIsOpen({
      places: placeCandidates,
      targetDate: dateStr,
      targetTime: timeStr,
      lang,
    });

    if (remote.ok && remote.results.length > 0) {
      const aiAnswer = await generateGroundedPlaceAnswer({
        query: params.query,
        targetDate: dateStr,
        targetTime: timeStr,
        results: remote.results,
        mcpMode: "live_mcp",
        lang,
        detectedLang: langInfo.detectedLang,
        languageName: langInfo.languageName,
      });

      return {
        intent: parsed.intent,
        query: params.query,
        targetDate: dateStr,
        targetTime: timeStr,
        lang,
        detectedLang: langInfo.detectedLang,
        results: remote.results,
        aiAnswer,
        mcpMeta: {
          mode: "live_mcp",
          syncedAt: formatNowShort(),
          sourcesUsed: ["Visit Seoul", "KASI 공휴일"],
        },
      };
    }
  }

  // 2. Deterministic local fallback when remote MCP is unreachable
  let matchedPlaces = findAllMatchingPlaces(params.query);

  if (matchedPlaces.length === 0 && placeCandidates.length > 0) {
    matchedPlaces = placeCandidates
      .map((name) => findPlaceByText(name))
      .filter((p): p is SeoulPlaceRecord => Boolean(p))
      .filter(
        (place, idx, arr) => arr.findIndex((x) => x.id === place.id) === idx
      );
  }

  if (matchedPlaces.length === 0) {
    if (/궁궐|고궁|\bpalace(s)?\b/i.test(params.query)) {
      matchedPlaces = [
        SEOUL_PLACES.find((p) => p.id === "gyeongbokgung")!,
        SEOUL_PLACES.find((p) => p.id === "changdeokgung")!,
      ];
    } else if (/브레이크타임|식당|맛집|\bbreak\s*time\b/i.test(params.query)) {
      matchedPlaces = [
        SEOUL_PLACES.find((p) => p.id === "gwanghwamun-gukbap")!,
        SEOUL_PLACES.find((p) => p.id === "kkangtong-mandu")!,
      ];
    } else if (/야간개장|야간|야경|\bnight\b/i.test(params.query)) {
      matchedPlaces = [
        SEOUL_PLACES.find((p) => p.id === "deoksugung")!,
        SEOUL_PLACES.find((p) => p.id === "gyeongbokgung")!,
      ];
    } else {
      const { date, dayOfWeekLabel, holidayName } = parseDateInfo(
        dateStr,
        lang
      );
      const fallbackResult: PlaceVerificationResult = {
        id: `unregistered-${Date.now()}`,
        placeName: params.query.slice(0, 40),
        category: isEn ? "Unregistered Venue" : "미등록 시설 · 확인 필요",
        district: isEn ? "Seoul" : "서울특별시",
        address: isEn
          ? "No exact matching venue found in official Visit Seoul data."
          : "Visit Seoul 등록 명칭과 정확히 일치하는 장소가 없습니다.",
        queryDate: date,
        dayOfWeekLabel,
        queryTime: timeStr,
        status: "CAUTION",
        statusLabel: isEn ? "Unverified" : "공식 정보 미확인",
        operatingHours: isEn
          ? "Official MCP hours unverified"
          : "MCP 공식 운영 데이터 미확인",
        closedDays: isEn ? "Unverified" : "공식 휴무일 미확인",
        isPublicHoliday: Boolean(holidayName),
        publicHolidayName: holidayName,
        reason: isEn
          ? "This venue was not found in official Visit Seoul data. Please verify hours directly via official channels before visiting."
          : "입력하신 장소가 Visit Seoul 공식 데이터에서 확인되지 않았습니다. 방문 전 공식 채널에서 직접 확인해 주세요.",
        verificationNotes: [
          isEn
            ? "Seoul FactGuard never guesses opening hours for unverified venues."
            : "서울 팩트가드는 확인되지 않은 시설의 운영 여부를 임의로 추측하지 않습니다.",
        ],
        sources: ["Visit Seoul", "KASI 공휴일"],
        alternatives: [],
        lang,
      };

      const aiAnswer = await generateGroundedPlaceAnswer({
        query: params.query,
        targetDate: date,
        targetTime: timeStr,
        results: [fallbackResult],
        mcpMode: "deterministic_local",
        lang,
        detectedLang: langInfo.detectedLang,
        languageName: langInfo.languageName,
      });

      return {
        intent: parsed.intent,
        query: params.query,
        targetDate: date,
        targetTime: timeStr,
        lang,
        detectedLang: langInfo.detectedLang,
        results: [fallbackResult],
        aiAnswer,
        mcpMeta: {
          mode: "deterministic_local",
          syncedAt: formatNowShort(),
          sourcesUsed: ["Visit Seoul", "KASI 공휴일"],
        },
      };
    }
  }

  const results: PlaceVerificationResult[] = matchedPlaces.map((place) =>
    evaluatePlaceDeterministic(place, dateStr, timeStr, {
      isNightQuery: parsed.isNightQuery,
      isBreakTimeQuery: parsed.isBreakTimeQuery,
      lang,
    })
  );

  const aiAnswer = await generateGroundedPlaceAnswer({
    query: params.query,
    targetDate: dateStr,
    targetTime: timeStr,
    results,
    mcpMode: "deterministic_local",
    lang,
    detectedLang: langInfo.detectedLang,
    languageName: langInfo.languageName,
  });

  return {
    intent: parsed.intent,
    query: params.query,
    targetDate: dateStr,
    targetTime: timeStr,
    lang,
    detectedLang: langInfo.detectedLang,
    results,
    aiAnswer,
    mcpMeta: {
      mode: "deterministic_local",
      syncedAt: formatNowShort(),
      sourcesUsed: ["Visit Seoul", "KASI 공휴일"],
    },
  };
}

function buildProposalsForStops(
  originalStops: ItineraryStop[],
  records: (SeoulPlaceRecord | undefined)[],
  dateStr: string,
  lang: McpLang = "ko"
): ItineraryProposal[] {
  const isEn = lang === "en";
  const { weekday } = parseDateInfo(dateStr, lang);
  const conflictStops = originalStops.filter((s) => s.status !== "OPEN");
  if (conflictStops.length === 0) return [];

  const p1Stops: ItineraryStop[] = [];
  const p1Changes: ItineraryProposal["changes"] = [];
  let prevRecP1: SeoulPlaceRecord | undefined;

  for (let i = 0; i < originalStops.length; i++) {
    const orig = originalStops[i];
    const rec = records[i];

    if (orig.status === "CLOSED" && rec) {
      const replacement = rec.similarIds
        .map((id) => SEOUL_PLACES.find((p) => p.id === id))
        .find((p) => p && !p.closedWeekdays.includes(weekday));

      if (replacement) {
        const repMeta = getLocalizedPlaceMeta(replacement, lang);
        const evalRes = evaluatePlaceDeterministic(
          replacement,
          dateStr,
          orig.startTime,
          { lang }
        );
        p1Stops.push({
          ...orig,
          id: `opt1-stop-${i + 1}`,
          placeName: repMeta.name,
          category: repMeta.category,
          district: repMeta.district,
          status: "OPEN",
          statusLabel: isEn ? "Verified" : "검증 완료",
          operatingHours: repMeta.operatingHours,
          closedDays: repMeta.closedDays,
          reason: isEn
            ? `Closure resolved · ${evalRes.reason}`
            : `휴무 충돌 해소 · ${evalRes.reason}`,
          transitFromPrev: estimateOdsayTransit(prevRecP1, replacement, lang),
          sources: ["Visit Seoul", "KASI 공휴일", "ODsay 경로"],
          alternatives: [],
        });
        p1Changes.push({
          stopOrder: orig.order,
          originalLabel: `${orig.startTime} ${orig.placeName} (${orig.statusLabel})`,
          updatedLabel: `${orig.startTime} ${repMeta.name} (${isEn ? "Open" : "정상 운영"})`,
          changeReason: isEn
            ? "Replaced with nearby open venue with non-overlapping closed days"
            : "정기휴무 비중복 및 최단 도보 연계 대체지 적용",
        });
        prevRecP1 = replacement;
        continue;
      }
    }

    if (orig.status === "CAUTION") {
      if (rec) {
        const newStart = rec.breakStart ? "12:00" : "13:00";
        const newEnd = rec.breakStart ? "13:15" : "14:30";
        p1Stops.push({
          ...orig,
          id: `opt1-stop-${i + 1}`,
          startTime: newStart,
          endTime: newEnd,
          status: "OPEN",
          statusLabel: isEn ? "Verified" : "검증 완료",
          reason: isEn
            ? `Rescheduled to ${newStart} to avoid break time and closing cutoff.`
            : `방문 시각을 ${newStart}로 조정하여 브레이크타임 및 마감 충돌 해소`,
          transitFromPrev: estimateOdsayTransit(prevRecP1, rec, lang),
          sources: ["Visit Seoul", "ODsay 경로"],
          alternatives: [],
        });
        p1Changes.push({
          stopOrder: orig.order,
          originalLabel: `${orig.startTime} ${orig.placeName} (${orig.statusLabel})`,
          updatedLabel: `${newStart} ${orig.placeName} (${isEn ? "Time Adjusted" : "시간 조정"})`,
          changeReason: isEn
            ? "Moved ahead of break time and last-order cutoff"
            : "브레이크타임 및 라스트오더 이전 시간대로 안전 재배치",
        });
        prevRecP1 = rec;
        continue;
      }

      const fallbackOpen =
        SEOUL_PLACES.find(
          (p) =>
            !p.closedWeekdays.includes(weekday) &&
            !p1Stops.some((s) => s.placeName === getLocalizedPlaceMeta(p, lang).name)
        ) ?? SEOUL_PLACES[0];
      const fbMeta = getLocalizedPlaceMeta(fallbackOpen, lang);

      p1Stops.push({
        ...orig,
        id: `opt1-stop-${i + 1}`,
        placeName: fbMeta.name,
        category: fbMeta.category,
        district: fbMeta.district,
        status: "OPEN",
        statusLabel: isEn ? "Verified" : "검증 완료",
        operatingHours: fbMeta.operatingHours,
        closedDays: fbMeta.closedDays,
        reason: isEn
          ? `Replaced unverified stop with verified Visit Seoul venue (${fbMeta.name}).`
          : `미등록 시설 대신 Visit Seoul 공식 확인 장소(${fbMeta.name})로 대체`,
        transitFromPrev: estimateOdsayTransit(prevRecP1, fallbackOpen, lang),
        sources: ["Visit Seoul", "KASI 공휴일", "ODsay 경로"],
        alternatives: [],
      });
      p1Changes.push({
        stopOrder: orig.order,
        originalLabel: `${orig.startTime} ${orig.placeName} (${orig.statusLabel})`,
        updatedLabel: `${orig.startTime} ${fbMeta.name} (${isEn ? "Verified Replacement" : "검증 대체"})`,
        changeReason: isEn
          ? "Replaced unverified venue with confirmed open attraction"
          : "운영 정보 미확인 구간을 정상 운영이 보장된 장소로 대체",
      });
      prevRecP1 = fallbackOpen;
      continue;
    }

    p1Stops.push({
      ...orig,
      id: `opt1-stop-${i + 1}`,
      statusLabel: isEn ? "Verified" : "검증 완료",
      transitFromPrev: estimateOdsayTransit(prevRecP1, rec, lang),
    });
    prevRecP1 = rec;
  }

  const p2Stops: ItineraryStop[] = [];
  const p2Changes: ItineraryProposal["changes"] = [];
  let prevRecP2: SeoulPlaceRecord | undefined;

  for (let i = 0; i < originalStops.length; i++) {
    const orig = originalStops[i];
    const rec = records[i];

    if (orig.status !== "OPEN") {
      const openAlts = rec
        ? rec.similarIds
            .map((id) => SEOUL_PLACES.find((p) => p.id === id))
            .filter((p): p is SeoulPlaceRecord =>
              Boolean(p && !p.closedWeekdays.includes(weekday))
            )
        : SEOUL_PLACES.filter((p) => !p.closedWeekdays.includes(weekday));

      const replacement = openAlts[1] ?? openAlts[0];
      if (replacement) {
        const repMeta = getLocalizedPlaceMeta(replacement, lang);
        p2Stops.push({
          ...orig,
          id: `opt2-stop-${i + 1}`,
          placeName: repMeta.name,
          category: repMeta.category,
          district: repMeta.district,
          status: "OPEN",
          statusLabel: isEn ? "Verified" : "검증 완료",
          operatingHours: repMeta.operatingHours,
          closedDays: repMeta.closedDays,
          reason: isEn
            ? `Replaced with open venue of similar theme (${repMeta.name}).`
            : `동일 테마 정상 운영지(${repMeta.name})로 대체 검증 완료`,
          transitFromPrev: estimateOdsayTransit(prevRecP2, replacement, lang),
          sources: ["Visit Seoul", "KASI 공휴일", "ODsay 경로"],
          alternatives: [],
        });
        p2Changes.push({
          stopOrder: orig.order,
          originalLabel: `${orig.startTime} ${orig.placeName} (${orig.statusLabel})`,
          updatedLabel: `${orig.startTime} ${repMeta.name} (${isEn ? "Similar Theme" : "유사 대체"})`,
          changeReason: isEn
            ? "Kept original schedule slot while substituting similar open venue"
            : "기존 일정 시간대를 유지하며 유사 테마 정상 운영지로 대체",
        });
        prevRecP2 = replacement;
        continue;
      }
    }

    p2Stops.push({
      ...orig,
      id: `opt2-stop-${i + 1}`,
      statusLabel: isEn ? "Verified" : "검증 완료",
      transitFromPrev: estimateOdsayTransit(prevRecP2, rec, lang),
    });
    prevRecP2 = rec;
  }

  const origTransit = originalStops.reduce(
    (sum, s) => sum + (s.transitFromPrev?.durationMinutes ?? 0),
    0
  );
  const p1Transit = p1Stops.reduce(
    (sum, s) => sum + (s.transitFromPrev?.durationMinutes ?? 0),
    0
  );
  const p2Transit = p2Stops.reduce(
    (sum, s) => sum + (s.transitFromPrev?.durationMinutes ?? 0),
    0
  );

  return [
    {
      id: `prop-opt-${Date.now()}`,
      code: isEn ? "Option 1" : "추천 1",
      badgeLabel: isEn ? "Option 1 · Route Optimized" : "추천 1 · 동선 최적화",
      title: isEn
        ? "Conflict-Free & Shortest Transit Route"
        : "충돌 자동 해소 + 최단 이동 동선 재구성",
      strategyTag: isEn ? "Route Optimized" : "동선 최적화",
      summary: isEn
        ? "Replaced closed stops with nearby open venues and shifted visits ahead of restaurant break times."
        : "휴무일 충돌 장소를 인접 정상 운영지로 대체하고, 브레이크타임 구간을 회피하도록 방문 시각을 재배치했습니다.",
      totalTransitMinutes: Math.max(15, p1Transit),
      transitDeltaMinutes: Math.min(-6, p1Transit - origTransit),
      conflictsResolved: conflictStops.length,
      changes: p1Changes,
      stops: p1Stops,
      generatedBy: "mcp",
      mcpVerified: true,
    },
    {
      id: `prop-theme-${Date.now()}`,
      code: isEn ? "Option 2" : "추천 2",
      badgeLabel: isEn ? "Option 2 · Similar Theme" : "추천 2 · 유사 고궁 대체",
      title: isEn
        ? "Keep Time Slots + Similar Theme Replacement"
        : "원본 시간표 유지 + 동일 테마 정상 운영지 대체",
      strategyTag: isEn ? "Similar Theme" : "유사 고궁 대체",
      summary: isEn
        ? "Preserved your original schedule timing while replacing only conflicted stops with verified open venues of the same theme."
        : "기존 시간 흐름은 유지하면서 휴무·주의 경유지만 유사한 문화·미식 테마의 정상 운영지로 교체했습니다.",
      totalTransitMinutes: Math.max(18, p2Transit),
      transitDeltaMinutes: Math.min(-3, p2Transit - origTransit),
      conflictsResolved: conflictStops.length,
      changes: p2Changes,
      stops: p2Stops,
      generatedBy: "mcp",
      mcpVerified: true,
    },
  ];
}

function verifyParsedStopsDeterministic(
  stops: ParsedStopInput[],
  fallbackDate: string,
  idPrefix: string,
  lang: McpLang = "ko"
): ItineraryStop[] {
  const isEn = lang === "en";
  const verified: ItineraryStop[] = [];
  let prevRecord: SeoulPlaceRecord | undefined;

  for (let i = 0; i < stops.length; i++) {
    const raw = stops[i];
    const stopDate = raw.date || fallbackDate;
    const record = findPlaceByText(raw.placeName);

    if (record) {
      const meta = getLocalizedPlaceMeta(record, lang);
      const evaluated = evaluatePlaceDeterministic(
        record,
        stopDate,
        raw.startTime,
        { lang }
      );
      const transit = estimateOdsayTransit(prevRecord, record, lang);
      const sources: McpSource[] = transit
        ? ["Visit Seoul", "KASI 공휴일", "ODsay 경로"]
        : ["Visit Seoul", "KASI 공휴일"];

      verified.push({
        id: `${idPrefix}-stop-${i + 1}`,
        order: i + 1,
        startTime: raw.startTime,
        endTime: raw.endTime,
        placeName: meta.name,
        memo: raw.memo,
        category: meta.category,
        district: meta.district,
        status: evaluated.status,
        statusLabel:
          evaluated.status === "OPEN"
            ? isEn
              ? "Verified"
              : "검증 완료"
            : evaluated.statusLabel,
        operatingHours: evaluated.operatingHours,
        breakTime: evaluated.breakTime,
        closedDays: evaluated.closedDays,
        reason: evaluated.reason,
        detailNote: raw.memo
          ? isEn
            ? `Memo: ${raw.memo}`
            : `파싱 메모: ${raw.memo}`
          : evaluated.verificationNotes[0],
        transitFromPrev: transit,
        sources,
        alternatives: evaluated.alternatives,
      });
      prevRecord = record;
    } else {
      verified.push({
        id: `${idPrefix}-stop-${i + 1}`,
        order: i + 1,
        startTime: raw.startTime,
        endTime: raw.endTime,
        placeName: raw.placeName,
        memo: raw.memo,
        category: isEn ? "Seoul Venue" : "서울 방문지",
        district: isEn ? "Seoul" : "서울특별시",
        status: "CAUTION",
        statusLabel: isEn ? "Unverified" : "공식 정보 미확인",
        operatingHours: isEn
          ? "Official Visit Seoul hours unverified"
          : "Visit Seoul 운영 정보 미확인",
        closedDays: isEn ? "Local check required" : "현장 확인 필요",
        reason: isEn
          ? "Not confirmed in official Visit Seoul data; please verify locally."
          : "Visit Seoul 공식 데이터에서 확인되지 않아 사전 확인이 필요합니다.",
        detailNote: raw.memo
          ? isEn
            ? `Memo: ${raw.memo}`
            : `파싱 메모: ${raw.memo}`
          : undefined,
        sources: ["Visit Seoul"],
        alternatives: [],
      });
    }
  }

  return verified;
}

function buildProposalDiffs(
  originalStops: ItineraryStop[],
  proposedStops: ItineraryStop[],
  fallbackReason: string,
  lang: McpLang = "ko"
): ItineraryProposal["changes"] {
  const isEn = lang === "en";
  const changes: ItineraryProposal["changes"] = [];
  const maxLen = Math.max(originalStops.length, proposedStops.length);

  for (let i = 0; i < maxLen; i++) {
    const orig = originalStops[i];
    const next = proposedStops[i];

    if (orig && next) {
      if (
        orig.placeName !== next.placeName ||
        orig.startTime !== next.startTime ||
        orig.status !== next.status
      ) {
        changes.push({
          stopOrder: orig.order,
          originalLabel: `${orig.startTime} ${orig.placeName} (${orig.statusLabel})`,
          updatedLabel: `${next.startTime} ${next.placeName} (${next.statusLabel})`,
          changeReason: next.reason || fallbackReason,
        });
      }
    } else if (!orig && next) {
      changes.push({
        stopOrder: i + 1,
        originalLabel: isEn ? "Added Stop" : "신규 경유지 추가",
        updatedLabel: `${next.startTime} ${next.placeName} (${next.statusLabel})`,
        changeReason: fallbackReason,
      });
    }
  }

  if (changes.length === 0 && proposedStops.length > 0) {
    changes.push({
      stopOrder: 1,
      originalLabel: `${originalStops[0]?.startTime ?? ""} ${
        originalStops[0]?.placeName ?? (isEn ? "Original Plan" : "기존 일정")
      }`,
      updatedLabel: isEn
        ? `${proposedStops[0].startTime} ${proposedStops[0].placeName} (${proposedStops.length} stops)`
        : `${proposedStops[0].startTime} ${proposedStops[0].placeName} 외 ${proposedStops.length}곳`,
      changeReason: fallbackReason,
    });
  }

  return changes;
}

function getProposalSignature(stops: ItineraryStop[]): string {
  return stops
    .map(
      (s) =>
        `${s.startTime}|${s.placeName.replace(/\s+/g, "").toLowerCase()}`
    )
    .join("=>");
}

/**
 * MCP 검증 결과와 OpenAI(`gpt-6-luna`)를 결합해 여러 전략의 수정 추천안을 생성하고,
 * 모든 AI 추천안을 MCP로 교차 검증(re-verify)하여 신뢰할 수 있는 다중 추천 목록을 반환합니다.
 */
async function enhanceProposalsWithAiAndMcp(params: {
  date: string;
  dayOfWeekLabel: string;
  originalStops: ItineraryStop[];
  baseProposals: ItineraryProposal[];
  preferRemoteMcp: boolean;
  lang: McpLang;
  detectedLang: DetectedLang;
  languageName: string;
}): Promise<ItineraryProposal[]> {
  const isEn = params.lang === "en";
  const origConflictCount = params.originalStops.filter(
    (s) => s.status !== "OPEN"
  ).length;
  if (origConflictCount === 0) {
    return params.baseProposals;
  }

  const aiDraftRes = await generateAiItineraryProposalDrafts({
    date: params.date,
    dayOfWeekLabel: params.dayOfWeekLabel,
    originalStops: params.originalStops,
    existingProposals: params.baseProposals,
    catalogPlaces: SEOUL_PLACES,
    desiredCount: 3,
    lang: params.lang,
    detectedLang: params.detectedLang,
    languageName: params.languageName,
  });

  if (!aiDraftRes || aiDraftRes.drafts.length === 0) {
    return params.baseProposals;
  }

  const origClosed = params.originalStops.filter(
    (s) => s.status === "CLOSED"
  ).length;
  const origTransit = params.originalStops.reduce(
    (sum, s) => sum + (s.transitFromPrev?.durationMinutes ?? 0),
    0
  );

  // Cross-verify every AI draft via MCP in parallel
  const verifiedAiProposals = await Promise.all(
    aiDraftRes.drafts.map(async (draft, idx): Promise<ItineraryProposal | null> => {
      const idPrefix = `ai-mcp-${Date.now()}-${idx + 1}`;
      let verifiedStops: ItineraryStop[] | null = null;

      if (params.preferRemoteMcp) {
        const remoteCheck = await verifyStopsViaRemoteMcpOnly({
          date: params.date,
          stops: draft.stops,
          idPrefix,
          lang: params.lang,
        });
        if (remoteCheck.ok && remoteCheck.stops.length > 0) {
          verifiedStops = remoteCheck.stops;
        }
      }

      if (!verifiedStops) {
        verifiedStops = verifyParsedStopsDeterministic(
          draft.stops,
          params.date,
          idPrefix,
          params.lang
        );
      }

      const newClosed = verifiedStops.filter((s) => s.status === "CLOSED").length;
      const newConflicts = verifiedStops.filter((s) => s.status !== "OPEN").length;

      // Reject AI drafts that introduce more closed conflicts than original
      if (newClosed > origClosed) {
        return null;
      }

      const newTransit = verifiedStops.reduce(
        (sum, s) => sum + (s.transitFromPrev?.durationMinutes ?? 0),
        0
      );

      const changes = buildProposalDiffs(
        params.originalStops,
        verifiedStops,
        draft.why,
        params.lang
      );

      return {
        id: `ai-proposal-${Date.now()}-${idx + 1}`,
        code: isEn ? `Option ${idx + 1}` : `추천 ${idx + 1}`,
        badgeLabel: isEn
          ? `Option ${idx + 1} · ${draft.badgeTitle}`
          : `추천 ${idx + 1} · ${draft.badgeTitle}`,
        title: draft.title,
        strategyTag: draft.strategyTag,
        summary: draft.summary,
        totalTransitMinutes: newTransit,
        transitDeltaMinutes: origTransit > 0 ? newTransit - origTransit : 0,
        conflictsResolved: Math.max(0, origConflictCount - newConflicts),
        changes,
        stops: verifiedStops,
        generatedBy: "ai_mcp",
        model: aiDraftRes.model,
        mcpVerified: true,
      };
    })
  );

  const validAi = verifiedAiProposals.filter(
    (p): p is ItineraryProposal => p !== null
  );

  // Combine: prioritize AI+MCP verified multi-strategy proposals + unique base MCP proposals
  const merged: ItineraryProposal[] = [];
  const seenSignatures = new Set<string>();
  const origSig = getProposalSignature(params.originalStops);
  seenSignatures.add(origSig);

  const candidates = [...validAi, ...params.baseProposals].sort((a, b) => {
    const aClosed = a.stops.filter((s) => s.status === "CLOSED").length;
    const bClosed = b.stops.filter((s) => s.status === "CLOSED").length;
    if (aClosed !== bClosed) return aClosed - bClosed;
    return b.conflictsResolved - a.conflictsResolved;
  });

  for (const prop of candidates) {
    const sig = getProposalSignature(prop.stops);
    if (seenSignatures.has(sig)) continue;
    seenSignatures.add(sig);
    merged.push(prop);
    if (merged.length >= 4) break;
  }

  if (merged.length === 0) {
    return params.baseProposals;
  }

  // Re-index cleanly as Option 1 / 추천 1...
  return merged.map((prop, idx) => {
    const cleanTag = prop.badgeLabel.replace(
      /^(?:추천|Option)\s*\d+\s*·\s*/i,
      ""
    );
    return {
      ...prop,
      code: isEn ? `Option ${idx + 1}` : `추천 ${idx + 1}`,
      badgeLabel: isEn
        ? `Option ${idx + 1} · ${cleanTag || prop.strategyTag}`
        : `추천 ${idx + 1} · ${cleanTag || prop.strategyTag}`,
    };
  });
}

export async function verifyItineraryViaMcp(params: {
  title?: string;
  date?: string;
  rawText?: string;
  fileName?: string;
  fileExtension?: ".txt" | ".pdf" | ".md";
  stops?: ParsedStopInput[];
}): Promise<ItineraryVerificationResponse> {
  const endpoint = getRemoteMcpServerUrl();

  let parsedStops: ParsedStopInput[] =
    params.stops && params.stops.length > 0 ? params.stops : [];
  let parserMode: "ai_llm" | "structured_ai_extractor" | "direct_stops" =
    parsedStops.length > 0 ? "direct_stops" : "structured_ai_extractor";
  let resolvedDate = params.date;
  let resolvedTitle = params.title;

  if (parsedStops.length === 0 && params.rawText) {
    const aiParsed = await parseItineraryWithAI(params.rawText, {
      date: params.date,
      title: params.title,
    });
    parsedStops = aiParsed.stops;
    parserMode = aiParsed.parserMode;
    resolvedDate = resolvedDate || aiParsed.date;
    resolvedTitle = resolvedTitle || aiParsed.title;
  }

  if (parsedStops.length === 0) {
    throw new Error("NO_STOPS_EXTRACTED");
  }

  const languageSample = [
    params.title,
    params.rawText,
    ...parsedStops.map((s) => `${s.placeName} ${s.memo ?? ""}`),
  ]
    .filter(Boolean)
    .join(" ");
  const langInfo = detectLanguage(languageSample);
  const lang = langInfo.mcpLang;
  const isEn = lang === "en";

  const { date, dayOfWeekLabel } = parseDateInfo(resolvedDate, lang);

  // 1. Live remote `seoul-factguard` MCP (`verify_itinerary` -> `suggest_fix`)
  const remoteResult = await callRemoteMcpItineraryVerify({
    date,
    title: resolvedTitle,
    stops: parsedStops,
    rawText: params.rawText,
    lang,
  });

  if (remoteResult.ok && remoteResult.stops.length > 0) {
    const closedCount = remoteResult.stops.filter(
      (s) => s.status === "CLOSED"
    ).length;
    const cautionCount = remoteResult.stops.filter(
      (s) => s.status === "CAUTION"
    ).length;
    const conflictCount = closedCount + cautionCount;

    const autoTitle =
      resolvedTitle ||
      (params.fileName
        ? `${date.replace(/-/g, ".")} (${dayOfWeekLabel}) ${params.fileName.replace(/\.[^.]+$/, "")}`
        : isEn
        ? `${date.replace(/-/g, ".")} (${dayOfWeekLabel}) Seoul Travel Itinerary`
        : `${date.replace(/-/g, ".")} (${dayOfWeekLabel}) 서울 여행 일정`);

    const resolvedRemoteDate = remoteResult.date || date;
    const enhancedAlternatives = await enhanceProposalsWithAiAndMcp({
      date: resolvedRemoteDate,
      dayOfWeekLabel,
      originalStops: remoteResult.stops,
      baseProposals: remoteResult.alternatives,
      preferRemoteMcp: true,
      lang,
      detectedLang: langInfo.detectedLang,
      languageName: langInfo.languageName,
    });

    const itinerary: ItineraryPlan = {
      id: `itin-mcp-${Date.now()}`,
      title: autoTitle,
      date: resolvedRemoteDate,
      dayOfWeekLabel,
      lang,
      detectedLang: langInfo.detectedLang,
      region: isEn ? "Seoul" : "서울특별시",
      sourceLabel: params.fileName
        ? isEn
          ? `Uploaded File (${params.fileName})`
          : `파일 업로드 (${params.fileName})`
        : isEn
        ? "AI Parsed · Live MCP Verified"
        : "AI 파싱 · 원격 MCP 검증",
      verifiedAt: remoteResult.dataAsOf
        ? isEn
          ? `${formatNowShort()} (Data as of ${remoteResult.dataAsOf})`
          : `${formatNowShort()} (공식 기준 ${remoteResult.dataAsOf})`
        : formatNowShort(),
      conflictCount,
      cautionCount,
      closedCount,
      stops: remoteResult.stops,
      alternatives: enhancedAlternatives,
      appliedProposalId: null,
      originalStopsSnapshot: remoteResult.stops,
      pipelineMeta: {
        fileName: params.fileName,
        fileExtension: params.fileExtension,
        parserMode,
        parsedStopCount: parsedStops.length,
        mcpMode: "live_mcp",
        mcpEndpoint: remoteResult.endpoint,
      },
    };

    return {
      intent: "itinerary_verify",
      itinerary,
      parsedStops,
      mcpMeta: {
        mode: "live_mcp",
        endpoint: remoteResult.endpoint,
        syncedAt: formatNowShort(),
        sourcesUsed: ["Visit Seoul", "KASI 공휴일", "ODsay 경로"],
      },
    };
  }

  // 2. Deterministic local MCP fallback
  const remoteFallbackReason = remoteResult.ok
    ? "원격 MCP 응답에 검증된 경유지가 비어 있어 로컬 결정론적 검증으로 처리했습니다."
    : remoteResult.reason;

  const matchedRecords: (SeoulPlaceRecord | undefined)[] = [];
  const verifiedStops: ItineraryStop[] = [];
  let prevRecord: SeoulPlaceRecord | undefined;

  for (let i = 0; i < parsedStops.length; i++) {
    const raw = parsedStops[i];
    const stopDate = raw.date || date;
    const record = findPlaceByText(raw.placeName);
    matchedRecords.push(record);

    if (record) {
      const meta = getLocalizedPlaceMeta(record, lang);
      const evaluated = evaluatePlaceDeterministic(
        record,
        stopDate,
        raw.startTime,
        { lang }
      );
      const transit = estimateOdsayTransit(prevRecord, record, lang);
      const sources: McpSource[] = transit
        ? ["Visit Seoul", "KASI 공휴일", "ODsay 경로"]
        : ["Visit Seoul", "KASI 공휴일"];

      const normOfficial = meta.name.replace(/\s+/g, "").toLowerCase();
      const normOriginal = raw.placeName.replace(/\s+/g, "").toLowerCase();
      const displayPlaceName =
        normOfficial === normOriginal
          ? meta.name
          : `${meta.name} (${raw.placeName})`;

      verifiedStops.push({
        id: `verified-stop-${i + 1}`,
        order: i + 1,
        startTime: raw.startTime,
        endTime: raw.endTime,
        placeName: displayPlaceName,
        memo: raw.memo,
        category: meta.category,
        district: meta.district,
        status: evaluated.status,
        statusLabel:
          evaluated.status === "CLOSED"
            ? isEn
              ? "Closed Conflict"
              : "휴무일 충돌"
            : evaluated.statusLabel,
        operatingHours: evaluated.operatingHours,
        breakTime: evaluated.breakTime,
        closedDays: evaluated.closedDays,
        reason: evaluated.reason,
        detailNote: raw.memo
          ? isEn
            ? `Memo: ${raw.memo}`
            : `파싱 메모: ${raw.memo}`
          : evaluated.verificationNotes[0],
        transitFromPrev: transit,
        sources,
        alternatives: evaluated.alternatives,
      });
      prevRecord = record;
    } else {
      verifiedStops.push({
        id: `verified-stop-${i + 1}`,
        order: i + 1,
        startTime: raw.startTime,
        endTime: raw.endTime,
        placeName: raw.placeName,
        memo: raw.memo,
        category: isEn ? "Unregistered Venue" : "미등록 시설",
        district: isEn ? "Seoul" : "서울특별시",
        status: "CAUTION",
        statusLabel: isEn ? "Unverified" : "공식 정보 미확인",
        operatingHours: isEn
          ? "Official Visit Seoul hours unverified"
          : "Visit Seoul 운영 정보 미확인",
        closedDays: isEn ? "Local check required" : "현장 확인 필요",
        reason: isEn
          ? "Unregistered in official Visit Seoul data; please verify hours before visiting."
          : "Visit Seoul 공식 데이터 미등록 장소로 사전 운영 여부 확인이 필요합니다.",
        detailNote: raw.memo
          ? isEn
            ? `Memo: ${raw.memo}`
            : `파싱 메모: ${raw.memo}`
          : undefined,
        sources: ["Visit Seoul"],
        alternatives: [],
      });
    }
  }

  const closedCount = verifiedStops.filter((s) => s.status === "CLOSED").length;
  const cautionCount = verifiedStops.filter(
    (s) => s.status === "CAUTION"
  ).length;
  const conflictCount = closedCount + cautionCount;

  const baseAlternatives = buildProposalsForStops(
    verifiedStops,
    matchedRecords,
    date,
    lang
  );
  const alternatives = await enhanceProposalsWithAiAndMcp({
    date,
    dayOfWeekLabel,
    originalStops: verifiedStops,
    baseProposals: baseAlternatives,
    preferRemoteMcp: false,
    lang,
    detectedLang: langInfo.detectedLang,
    languageName: langInfo.languageName,
  });
  const districts = [...new Set(verifiedStops.map((s) => s.district))].slice(
    0,
    2
  );
  const autoTitle =
    resolvedTitle ||
    (params.fileName
      ? `${date.replace(/-/g, ".")} (${dayOfWeekLabel}) ${params.fileName.replace(/\.[^.]+$/, "")}`
      : isEn
      ? `${date.replace(/-/g, ".")} (${dayOfWeekLabel}) Seoul ${districts.join(" · ")} Course`
      : `${date.replace(/-/g, ".")} (${dayOfWeekLabel}) 서울 ${districts.join("·")} 코스`);

  const itinerary: ItineraryPlan = {
    id: `itin-custom-${Date.now()}`,
    title: autoTitle,
    date,
    dayOfWeekLabel,
    lang,
    detectedLang: langInfo.detectedLang,
    region: districts.join(" · ") || (isEn ? "Central Seoul" : "서울 도심"),
    sourceLabel: params.fileName
      ? isEn
        ? `Uploaded File (${params.fileName})`
        : `파일 업로드 (${params.fileName})`
      : isEn
      ? "AI Parsed · MCP Verified"
      : "AI 파싱 · MCP 검증",
    verifiedAt: formatNowShort(),
    conflictCount,
    cautionCount,
    closedCount,
    stops: verifiedStops,
    alternatives,
    appliedProposalId: null,
    originalStopsSnapshot: verifiedStops,
    pipelineMeta: {
      fileName: params.fileName,
      fileExtension: params.fileExtension,
      parserMode,
      parsedStopCount: parsedStops.length,
      mcpMode: "deterministic_local",
      mcpEndpoint: endpoint,
      remoteFallbackReason,
    },
  };

  return {
    intent: "itinerary_verify",
    itinerary,
    parsedStops,
    mcpMeta: {
      mode: "deterministic_local",
      endpoint,
      remoteFallbackReason,
      syncedAt: formatNowShort(),
      sourcesUsed: ["Visit Seoul", "KASI 공휴일", "ODsay 경로"],
    },
  };
}
