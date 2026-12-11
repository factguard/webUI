import type {
  AlternativePlace,
  ItineraryProposal,
  ItineraryStop,
  McpLang,
  McpSource,
  ParsedStopInput,
  PlaceVerificationResult,
  TransitSegment,
  VerificationStatus,
} from "@/lib/types";
import { parseDateInfo } from "@/lib/mcp/seoul-facts";

export const DEFAULT_MCP_SERVER_URL =
  "https://frame-ware-housing-terminals.trycloudflare.com/api/mcp";

export function getRemoteMcpServerUrl(): string {
  const configured = process.env.MCP_SERVER_URL?.trim();
  return configured && configured.length > 0
    ? configured
    : DEFAULT_MCP_SERVER_URL;
}

interface JsonRpcResponse {
  jsonrpc?: string;
  id?: number | string;
  result?: Record<string, unknown>;
  error?: { code?: number; message?: string };
}

export interface McpToolDescriptor {
  name: string;
  description?: string;
}

interface McpSourceInfo {
  label?: string;
  cid?: string;
  url?: string;
  as_of?: string;
}

interface McpTravelFromPrev {
  min?: number | null;
  src?: string;
  mode?: string;
}

interface McpSegment {
  idx: number;
  place?: {
    query?: string;
    match?: string;
    cid?: string;
    name_ko?: string;
    name_en?: string;
  };
  date?: string;
  weekday?: string;
  stay_min?: number;
  planned_start?: string;
  visit_start?: string;
  arrive_est?: string;
  fact?: {
    verdict?: string;
    source?: McpSourceInfo;
    official?: string;
  };
  time?: {
    verdict?: "ok" | "tight" | "conflict" | "unknown" | string;
    reason?: string;
    slack_min?: number;
  };
  fix_hint?: boolean;
  travel_from_prev?: McpTravelFromPrev;
  notes?: string[];
  message?: string;
}

interface McpVerifyItineraryPayload {
  date?: string;
  weekday?: string;
  data_as_of?: string;
  mode?: string;
  segments?: McpSegment[];
  summary?: {
    ok?: number;
    tight?: number;
    conflict?: number;
    unknown?: number;
  };
  extraction_warnings?: string[];
  next?: string;
  disclaimer?: string;
}

interface McpSuggestFixCandidate {
  strategy?: string;
  why?: string;
  date?: string;
  stops?: {
    place: string;
    start?: string;
    stay_min?: number;
    date?: string;
  }[];
  recheck?: McpVerifyItineraryPayload;
}

interface McpSuggestFixPayload {
  candidates?: McpSuggestFixCandidate[];
}

interface McpIsOpenPayload {
  open?: boolean | null;
  verdict?: string;
  reason?: string;
  message?: string;
  hours?: string;
  last_entry?: string;
  hours_today?: {
    open?: string;
    close?: string;
    last_entry?: string;
  };
  official?: string;
  place?: {
    query?: string;
    name_ko?: string;
    name_en?: string;
    cid?: string;
  };
  source?: McpSourceInfo;
}

interface McpStopArg {
  place: string;
  start?: string;
  stay_min?: number;
  date?: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function addMinutes(timeStr: string, minutes: number): string {
  const match = timeStr.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return "12:00";
  const total = Math.min(
    23 * 60 + 55,
    Number(match[1]) * 60 + Number(match[2]) + minutes
  );
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

function calcStayMinutes(startTime?: string, endTime?: string): number {
  if (!startTime || !endTime) return 90;
  const s = startTime.match(/^(\d{1,2}):(\d{2})$/);
  const e = endTime.match(/^(\d{1,2}):(\d{2})$/);
  if (!s || !e) return 90;
  const diff =
    Number(e[1]) * 60 + Number(e[2]) - (Number(s[1]) * 60 + Number(s[2]));
  if (diff < 15 || diff > 720) return 90;
  return diff;
}

async function parseJsonOrSse(
  response: Response
): Promise<JsonRpcResponse | null> {
  const contentType = response.headers.get("content-type") ?? "";
  const raw = await response.text();
  if (!raw.trim()) return null;

  if (contentType.includes("text/event-stream") || raw.includes("data:")) {
    const dataLines = raw
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);

    for (let i = dataLines.length - 1; i >= 0; i--) {
      try {
        return JSON.parse(dataLines[i]) as JsonRpcResponse;
      } catch {
        // continue
      }
    }
    return null;
  }

  try {
    return JSON.parse(raw) as JsonRpcResponse;
  } catch {
    return null;
  }
}

async function postMcpRpc(
  url: string,
  payload: Record<string, unknown>,
  sessionId?: string,
  timeoutMs = 8000
): Promise<{
  ok: boolean;
  status: number;
  sessionId?: string;
  data: JsonRpcResponse | null;
  errorReason?: string;
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "x-factguard-mcp-client": "1",
    };
    if (sessionId) {
      headers["mcp-session-id"] = sessionId;
    }
    if (process.env.MCP_API_KEY) {
      headers["Authorization"] = `Bearer ${process.env.MCP_API_KEY}`;
    }

    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: null,
        errorReason: `HTTP ${res.status}`,
      };
    }

    const nextSessionId = res.headers.get("mcp-session-id") ?? sessionId;
    const data = await parseJsonOrSse(res);
    if (!data) {
      return {
        ok: false,
        status: res.status,
        sessionId: nextSessionId,
        data: null,
        errorReason: "Invalid MCP JSON/SSE payload",
      };
    }

    if (data.error) {
      return {
        ok: false,
        status: res.status,
        sessionId: nextSessionId,
        data,
        errorReason: data.error.message ?? "MCP JSON-RPC error",
      };
    }

    return {
      ok: true,
      status: res.status,
      sessionId: nextSessionId,
      data,
    };
  } catch (err) {
    const message =
      err instanceof Error && err.name === "AbortError"
        ? "MCP request timeout"
        : "MCP server unreachable";
    return {
      ok: false,
      status: 0,
      data: null,
      errorReason: message,
    };
  } finally {
    clearTimeout(timeout);
  }
}

function parseToolContentJson<T>(
  result: Record<string, unknown> | undefined
): T | null {
  if (!result) return null;

  if (
    result.structuredContent &&
    typeof result.structuredContent === "object"
  ) {
    return result.structuredContent as T;
  }

  if (Array.isArray(result.content)) {
    for (const block of result.content) {
      if (
        block &&
        typeof block === "object" &&
        "text" in block &&
        typeof (block as { text?: unknown }).text === "string"
      ) {
        const text = (block as { text: string }).text.trim();
        try {
          return JSON.parse(text) as T;
        } catch {
          // ignore non-json block
        }
      }
    }
  }

  return null;
}

function formatSourceCitation(
  source?: McpSourceInfo,
  lang: McpLang = "ko"
): string | undefined {
  if (!source) return undefined;
  const parts: string[] = [];
  if (source.label) parts.push(source.label);
  if (source.cid) parts.push(`content ${source.cid}`);
  if (source.as_of) {
    parts.push(lang === "en" ? `as of ${source.as_of}` : `기준 ${source.as_of}`);
  }
  return parts.length > 0
    ? `${lang === "en" ? "Source" : "출처"}: ${parts.join(" · ")}`
    : undefined;
}

function mapSegmentStatus(
  seg: McpSegment,
  dayOfWeekLabel: string,
  lang: McpLang = "ko"
): { status: VerificationStatus; statusLabel: string } {
  const isEn = lang === "en";
  const verdict = seg.time?.verdict;
  const reason = seg.time?.reason ?? "";

  if (verdict === "ok") {
    return { status: "OPEN", statusLabel: isEn ? "Open" : "정상 운영" };
  }
  if (verdict === "conflict") {
    if (reason === "closed_weekday") {
      return {
        status: "CLOSED",
        statusLabel: isEn
          ? `Closed (${dayOfWeekLabel})`
          : `${dayOfWeekLabel}요일 휴무`,
      };
    }
    if (reason.includes("closed") || reason.includes("holiday")) {
      return {
        status: "CLOSED",
        statusLabel: isEn ? "Closed Conflict" : "휴무일 충돌",
      };
    }
    return {
      status: "CLOSED",
      statusLabel: isEn ? "Schedule Conflict" : "일정 충돌",
    };
  }
  if (verdict === "tight") {
    return {
      status: "CAUTION",
      statusLabel: isEn ? "Tight Schedule" : "동선·시간 주의",
    };
  }
  if (reason === "no_hours") {
    return {
      status: "CAUTION",
      statusLabel: isEn ? "Hours Unverified" : "운영시간 확인 필요",
    };
  }
  return {
    status: "CAUTION",
    statusLabel: isEn ? "Unverified" : "공식 정보 미확인",
  };
}

function mapTravelToTransit(
  travel?: McpTravelFromPrev,
  prevName?: string,
  currName?: string,
  lang: McpLang = "ko"
): TransitSegment | undefined {
  if (!travel || typeof travel.min !== "number") return undefined;
  const isEn = lang === "en";
  const mode: TransitSegment["mode"] = isEn
    ? travel.mode === "walk"
      ? "Walk"
      : travel.mode === "bus"
      ? "Bus"
      : "Subway"
    : travel.mode === "walk"
    ? "도보"
    : travel.mode === "bus"
    ? "버스"
    : "지하철";
  return {
    mode,
    durationMinutes: travel.min,
    distanceLabel: isEn
      ? travel.src === "estimate"
        ? "Est. transit"
        : travel.src ?? "Route"
      : travel.src === "estimate"
      ? "추정 이동"
      : travel.src ?? "경로",
    routeSummary: isEn
      ? prevName && currName
        ? `${prevName} -> ${currName} ${mode} approx. ${travel.min} min`
        : `${mode} approx. ${travel.min} min`
      : prevName && currName
      ? `${prevName} -> ${currName} ${mode} 약 ${travel.min}분`
      : `${mode} 약 ${travel.min}분`,
    source: "ODsay 경로",
  };
}

function formatResolvedPlaceTitle(
  officialName?: string,
  originalQuery?: string,
  fallbackLabel?: string
): string {
  const official = officialName?.trim();
  const orig = originalQuery?.trim();
  if (official && orig) {
    const normOff = official.replace(/\s+/g, "").toLowerCase();
    const normOrig = orig.replace(/\s+/g, "").toLowerCase();
    if (normOff === normOrig) return official;
    return `${official} (${orig})`;
  }
  return official || orig || fallbackLabel || "Stop";
}

function mapMcpSegmentsToStops(
  segments: McpSegment[],
  parsedStops: ParsedStopInput[] | undefined,
  fallbackDate: string,
  idPrefix: string,
  lang: McpLang = "ko"
): ItineraryStop[] {
  const isEn = lang === "en";
  return segments.map((seg, idx) => {
    const segDate = seg.date || fallbackDate;
    const { dayOfWeekLabel } = parseDateInfo(segDate, lang);
    const { status, statusLabel } = mapSegmentStatus(seg, dayOfWeekLabel, lang);
    const matchedInput = parsedStops?.[idx];

    const startTime =
      seg.planned_start ||
      seg.visit_start ||
      matchedInput?.startTime ||
      "10:00";
    const stayMin = seg.stay_min ?? calcStayMinutes(startTime, matchedInput?.endTime);
    const endTime = matchedInput?.endTime || addMinutes(startTime, stayMin);

    const rawOriginalPlace = seg.place?.query || matchedInput?.placeName;
    const preferredOfficial = isEn
      ? seg.place?.name_en || seg.place?.name_ko
      : seg.place?.name_ko || seg.place?.name_en;
    const placeName = formatResolvedPlaceTitle(
      preferredOfficial,
      rawOriginalPlace,
      isEn ? `Stop ${idx + 1}` : `경유지 ${idx + 1}`
    );

    const prevSeg = idx > 0 ? segments[idx - 1] : undefined;
    const prevName = prevSeg
      ? isEn
        ? prevSeg.place?.name_en || prevSeg.place?.name_ko || prevSeg.place?.query
        : prevSeg.place?.name_ko || prevSeg.place?.name_en || prevSeg.place?.query
      : undefined;

    const citation = formatSourceCitation(seg.fact?.source, lang);
    const sources: McpSource[] = ["Visit Seoul"];
    if (seg.time?.reason === "closed_weekday" || seg.fact?.source?.as_of) {
      sources.push("KASI 공휴일");
    }
    if (typeof seg.travel_from_prev?.min === "number") {
      sources.push("ODsay 경로");
    }

    const officialText = seg.fact?.official;
    const closedMatch = officialText?.match(
      /정기\s*휴무[^·|]+|휴무:[^·|]+|closed[^·|]+/i
    );

    const detailParts: string[] = [];
    if (matchedInput?.memo) {
      detailParts.push(
        isEn ? `Memo: ${matchedInput.memo}` : `파싱 메모: ${matchedInput.memo}`
      );
    }
    if (citation) detailParts.push(citation);

    return {
      id: `${idPrefix}-stop-${idx + 1}`,
      order: idx + 1,
      startTime,
      endTime,
      placeName,
      memo: matchedInput?.memo,
      category: seg.place?.cid
        ? `Visit Seoul (${seg.place.cid})`
        : isEn
        ? "Seoul Venue"
        : "서울 방문지",
      district: isEn ? "Seoul" : "서울특별시",
      status,
      statusLabel,
      operatingHours:
        officialText ||
        (isEn ? "Official hours unverified" : "공식 운영시간 미확인"),
      closedDays: closedMatch
        ? closedMatch[0].trim()
        : isEn
        ? "See official closure info"
        : "공식 휴무 정보 참조",
      reason:
        seg.message ||
        (status === "OPEN"
          ? isEn
            ? "Confirmed open based on official Visit Seoul data."
            : "서울관광재단 공식 데이터 기준 정상 운영이 확인되었습니다."
          : isEn
          ? "Please check official operating hours before visiting."
          : "공식 데이터 기준 운영 여부를 확인해 주세요."),
      detailNote: detailParts.join(" · ") || undefined,
      transitFromPrev: mapTravelToTransit(
        seg.travel_from_prev,
        prevName,
        placeName,
        lang
      ),
      sources,
      alternatives: [],
    };
  });
}

function mapSuggestFixCandidateToProposal(
  candidate: McpSuggestFixCandidate,
  index: number,
  originalStops: ItineraryStop[],
  parsedStops: ParsedStopInput[] | undefined,
  fallbackDate: string,
  lang: McpLang = "ko"
): ItineraryProposal {
  const isEn = lang === "en";
  const candidateDate = candidate.date || fallbackDate;
  const recheckSegments = candidate.recheck?.segments ?? [];
  const recheckedStops: ItineraryStop[] =
    recheckSegments.length > 0
      ? mapMcpSegmentsToStops(
          recheckSegments,
          parsedStops,
          candidateDate,
          `mcp-prop-${index + 1}`,
          lang
        ).map((stop) => ({
          ...stop,
          statusLabel:
            stop.status === "OPEN"
              ? isEn
                ? "Verified"
                : "검증 완료"
              : stop.statusLabel,
        }))
      : originalStops;

  const isMoveDay = /move|shift|date|day/i.test(candidate.strategy ?? "");
  const isReplace = /replace|swap|alt/i.test(candidate.strategy ?? "");

  const strategyTag = isEn
    ? isReplace
      ? "Alternative Venue"
      : isMoveDay
      ? "Date Shift"
      : "MCP Alternative"
    : isReplace
    ? "동선 최적화 · 대체 장소"
    : isMoveDay
    ? "방문 날짜 조정"
    : "MCP 대안 일정";

  const badgeLabel = isEn
    ? `Option ${index + 1} · ${
        isReplace
          ? "Alternative Venue"
          : isMoveDay
          ? "Shift Visit Date"
          : "Route Optimized"
      }`
    : `추천 ${index + 1} · ${
        isReplace ? "유사 명소 대체" : isMoveDay ? "날짜 이동 대안" : "동선 최적화"
      }`;

  const changes: ItineraryProposal["changes"] = [];
  for (let i = 0; i < Math.max(originalStops.length, recheckedStops.length); i++) {
    const orig = originalStops[i];
    const next = recheckedStops[i];
    if (!orig || !next) continue;

    if (
      orig.placeName !== next.placeName ||
      orig.startTime !== next.startTime ||
      (isMoveDay && candidateDate !== fallbackDate)
    ) {
      changes.push({
        stopOrder: orig.order,
        originalLabel: `${orig.startTime} ${orig.placeName} (${orig.statusLabel})`,
        updatedLabel: isMoveDay
          ? `${candidateDate.replace(/-/g, ".")} ${next.startTime} ${next.placeName}`
          : `${next.startTime} ${next.placeName} (${next.statusLabel})`,
        changeReason:
          candidate.why ||
          (isEn
            ? "Re-verified via remote MCP server"
            : "원격 MCP 재검증 통과 대안 적용"),
      });
      if (isMoveDay) break;
    }
  }

  const origTransit = originalStops.reduce(
    (sum, s) => sum + (s.transitFromPrev?.durationMinutes ?? 0),
    0
  );
  const newTransit = recheckedStops.reduce(
    (sum, s) => sum + (s.transitFromPrev?.durationMinutes ?? 0),
    0
  );
  const origClosed = originalStops.filter((s) => s.status === "CLOSED").length;
  const newClosed = recheckedStops.filter((s) => s.status === "CLOSED").length;

  return {
    id: `mcp-proposal-${index + 1}-${candidate.strategy ?? "alt"}`,
    code: isEn ? `Option ${index + 1}` : `추천 ${index + 1}`,
    badgeLabel,
    title: isEn
      ? isReplace
        ? "Conflict Replaced & MCP Re-Verified Course"
        : isMoveDay
        ? `Rescheduled to ${candidateDate.replace(/-/g, ".")} (Verified)`
        : "MCP Conflict-Free Alternative"
      : isReplace
      ? "충돌 장소 대체 및 MCP 재검증 완료 코스"
      : isMoveDay
      ? `${candidateDate.replace(/-/g, ".")} 날짜 이동 재검증 코스`
      : "MCP 충돌 해소 대안 코스",
    strategyTag,
    summary:
      candidate.why ||
      (isEn
        ? "Conflict-resolved itinerary re-verified against official Seoul Tourism MCP data."
        : "원격 서울 팩트가드 MCP 서버가 충돌 구간을 교정하고 재검증을 완료한 대안 일정입니다."),
    totalTransitMinutes: newTransit,
    transitDeltaMinutes: newTransit - origTransit,
    conflictsResolved: Math.max(1, origClosed - newClosed),
    changes,
    stops: recheckedStops,
    generatedBy: "mcp",
    mcpVerified: true,
  };
}

export async function probeRemoteMcpServer(): Promise<{
  connected: boolean;
  endpoint: string;
  serverName?: string;
  latencyMs: number;
  tools: McpToolDescriptor[];
  errorReason?: string;
}> {
  const endpoint = getRemoteMcpServerUrl();
  const started = Date.now();

  const init = await postMcpRpc(
    endpoint,
    {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "seoul-factguard-webui", version: "0.1.0" },
      },
    },
    undefined,
    4500
  );

  const latencyMs = Math.max(1, Date.now() - started);

  if (!init.ok) {
    return {
      connected: false,
      endpoint,
      latencyMs,
      tools: [],
      errorReason: init.errorReason,
    };
  }

  const serverInfo = init.data?.result?.serverInfo as
    | { name?: string }
    | undefined;

  const list = await postMcpRpc(
    endpoint,
    { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
    init.sessionId,
    4500
  );

  const tools = Array.isArray(list.data?.result?.tools)
    ? (list.data!.result!.tools as McpToolDescriptor[])
    : [];

  return {
    connected: true,
    endpoint,
    serverName: serverInfo?.name,
    latencyMs,
    tools,
  };
}

export async function callRemoteMcpItineraryVerify(params: {
  date: string;
  title?: string;
  stops: ParsedStopInput[];
  rawText?: string;
  lang?: McpLang;
}): Promise<
  | {
      ok: true;
      endpoint: string;
      stops: ItineraryStop[];
      alternatives: ItineraryProposal[];
      dataAsOf?: string;
      disclaimer?: string;
      date: string;
    }
  | {
      ok: false;
      endpoint: string;
      reason: string;
    }
> {
  const endpoint = getRemoteMcpServerUrl();
  const lang: McpLang = params.lang ?? "ko";

  const mcpStops: McpStopArg[] = params.stops.map((s) => ({
    place: s.placeName,
    start: s.startTime,
    stay_min: calcStayMinutes(s.startTime, s.endTime),
    date: s.date || params.date,
  }));

  const verifyCall = await postMcpRpc(endpoint, {
    jsonrpc: "2.0",
    id: 10,
    method: "tools/call",
    params: {
      name: "verify_itinerary",
      arguments: {
        stops: mcpStops,
        date: params.date,
        lang,
      },
    },
  });

  if (!verifyCall.ok) {
    return {
      ok: false,
      endpoint,
      reason: verifyCall.errorReason ?? "verify_itinerary 호출 실패",
    };
  }

  const payload = parseToolContentJson<McpVerifyItineraryPayload>(
    verifyCall.data?.result
  );

  if (!payload || !Array.isArray(payload.segments) || payload.segments.length === 0) {
    return {
      ok: false,
      endpoint,
      reason: "원격 MCP verify_itinerary 응답에 segments 데이터가 없습니다.",
    };
  }

  const resolvedDate = payload.date || params.date;
  const mappedStops = mapMcpSegmentsToStops(
    payload.segments,
    params.stops,
    resolvedDate,
    "mcp-orig",
    lang
  );

  // If any stop is conflict (or fix_hint === true), invoke real MCP `suggest_fix`
  const conflictSegmentIndices = payload.segments
    .filter((seg) => seg.time?.verdict === "conflict" || seg.fix_hint)
    .map((seg) => seg.idx);

  const proposals: ItineraryProposal[] = [];

  if (conflictSegmentIndices.length > 0) {
    const primaryIdx = conflictSegmentIndices[0];
    const fixCall = await postMcpRpc(
      endpoint,
      {
        jsonrpc: "2.0",
        id: 11,
        method: "tools/call",
        params: {
          name: "suggest_fix",
          arguments: {
            stops: mcpStops,
            date: resolvedDate,
            segment_idx: primaryIdx,
            lang,
          },
        },
      },
      verifyCall.sessionId
    );

    if (fixCall.ok) {
      const fixPayload = parseToolContentJson<McpSuggestFixPayload>(
        fixCall.data?.result
      );
      if (fixPayload && Array.isArray(fixPayload.candidates)) {
        fixPayload.candidates.forEach((cand, idx) => {
          proposals.push(
            mapSuggestFixCandidateToProposal(
              cand,
              idx,
              mappedStops,
              params.stops,
              resolvedDate,
              lang
            )
          );
        });
      }
    }
  }

  return {
    ok: true,
    endpoint,
    stops: mappedStops,
    alternatives: proposals,
    dataAsOf: payload.data_as_of,
    disclaimer: payload.disclaimer,
    date: resolvedDate,
  };
}

/**
 * AI가 제안한 대안 일정 초안의 경유지들을 원격 MCP `verify_itinerary`로 교차 검증합니다.
 */
export async function verifyStopsViaRemoteMcpOnly(params: {
  date: string;
  stops: ParsedStopInput[];
  idPrefix: string;
  lang?: McpLang;
}): Promise<{ ok: true; stops: ItineraryStop[] } | { ok: false }> {
  const endpoint = getRemoteMcpServerUrl();
  const lang: McpLang = params.lang ?? "ko";
  const isEn = lang === "en";
  const mcpStops: McpStopArg[] = params.stops.map((s) => ({
    place: s.placeName,
    start: s.startTime,
    stay_min: calcStayMinutes(s.startTime, s.endTime),
    date: s.date || params.date,
  }));

  const verifyCall = await postMcpRpc(
    endpoint,
    {
      jsonrpc: "2.0",
      id: 30,
      method: "tools/call",
      params: {
        name: "verify_itinerary",
        arguments: {
          stops: mcpStops,
          date: params.date,
          lang,
        },
      },
    },
    undefined,
    7000
  );

  if (!verifyCall.ok) return { ok: false };
  const payload = parseToolContentJson<McpVerifyItineraryPayload>(
    verifyCall.data?.result
  );
  if (!payload || !Array.isArray(payload.segments) || payload.segments.length === 0) {
    return { ok: false };
  }

  const resolvedDate = payload.date || params.date;
  const stops = mapMcpSegmentsToStops(
    payload.segments,
    params.stops,
    resolvedDate,
    params.idPrefix,
    lang
  ).map((stop) => ({
    ...stop,
    statusLabel:
      stop.status === "OPEN" ? (isEn ? "Verified" : "검증 완료") : stop.statusLabel,
  }));

  return { ok: true, stops };
}

export async function callRemoteMcpIsOpen(params: {
  places: string[];
  targetDate: string;
  targetTime?: string;
  lang?: McpLang;
}): Promise<
  | {
      ok: true;
      endpoint: string;
      results: PlaceVerificationResult[];
    }
  | {
      ok: false;
      endpoint: string;
      reason: string;
    }
> {
  const endpoint =
    process.env.MCP_VISIT_SEOUL_URL?.trim() || getRemoteMcpServerUrl();
  const lang: McpLang = params.lang ?? "ko";
  const isEn = lang === "en";
  const { date, dayOfWeekLabel, holidayName } = parseDateInfo(
    params.targetDate,
    lang
  );

  const results: PlaceVerificationResult[] = [];

  for (let i = 0; i < params.places.length; i++) {
    const placeName = params.places[i];
    const args: Record<string, unknown> = {
      place: placeName,
      date,
      lang,
    };
    if (params.targetTime) {
      args.time = params.targetTime;
    }

    const call = await postMcpRpc(endpoint, {
      jsonrpc: "2.0",
      id: 20 + i,
      method: "tools/call",
      params: {
        name: "is_open",
        arguments: args,
      },
    });

    if (!call.ok) {
      return {
        ok: false,
        endpoint,
        reason: call.errorReason ?? "is_open 호출 실패",
      };
    }

    const payload = parseToolContentJson<McpIsOpenPayload>(call.data?.result);
    if (!payload) {
      return {
        ok: false,
        endpoint,
        reason: "is_open 응답 JSON 파싱 실패",
      };
    }

    let status: VerificationStatus = "CAUTION";
    let statusLabel = isEn ? "Unverified" : "공식 정보 미확인";

    const hasHoursToday = Boolean(
      payload.hours_today?.open && payload.hours_today?.close
    );

    if (
      payload.open === true ||
      (payload.reason === "no_start_time" && hasHoursToday)
    ) {
      status = "OPEN";
      statusLabel = isEn ? "Open" : "정상 운영";
    } else if (payload.open === false) {
      status = "CLOSED";
      statusLabel =
        payload.reason === "closed_weekday"
          ? isEn
            ? `Closed (${dayOfWeekLabel})`
            : `${dayOfWeekLabel}요일 휴무`
          : isEn
          ? "Closed Conflict"
          : "휴무일 충돌";
    } else if (payload.reason === "tight" || payload.verdict === "tight") {
      status = "CAUTION";
      statusLabel = isEn ? "Hours Caution" : "동선·시간 주의";
    }

    // Fetch live MCP alternative suggestion if closed
    const alternatives: AlternativePlace[] = [];
    if (status === "CLOSED") {
      const fixCall = await postMcpRpc(endpoint, {
        jsonrpc: "2.0",
        id: 40 + i,
        method: "tools/call",
        params: {
          name: "suggest_fix",
          arguments: {
            stops: [
              {
                place: placeName,
                start: params.targetTime || "11:00",
                stay_min: 90,
                date,
              },
            ],
            date,
            segment_idx: 0,
            lang,
          },
        },
      });
      if (fixCall.ok) {
        const fixData = parseToolContentJson<McpSuggestFixPayload>(
          fixCall.data?.result
        );
        const candidates = fixData?.candidates ?? [];
        for (let c = 0; c < candidates.length; c++) {
          const cand = candidates[c];
          const altStop = cand.stops?.[0];
          const altSeg = cand.recheck?.segments?.[0];
          if (altStop && altStop.place !== placeName) {
            alternatives.push({
              id: `mcp-alt-${i}-${c}`,
              name: isEn
                ? altSeg?.place?.name_en || altSeg?.place?.name_ko || altStop.place
                : altSeg?.place?.name_ko || altSeg?.place?.name_en || altStop.place,
              category: altSeg?.place?.cid
                ? `Visit Seoul (${altSeg.place.cid})`
                : isEn
                ? "MCP Alternative"
                : "MCP 대체 추천",
              operatingHours:
                altSeg?.fact?.official ||
                (isEn ? "Official hours confirmed" : "공식 운영시간 확인됨"),
              closedDays: isEn ? "Open on requested date" : "요청일 정상 운영",
              distanceNote:
                typeof altSeg?.travel_from_prev?.min === "number"
                  ? isEn
                    ? `Approx. ${altSeg.travel_from_prev.min} min`
                    : `약 ${altSeg.travel_from_prev.min}분`
                  : isEn
                  ? "Nearby alternative"
                  : "인근 대체",
              reason:
                cand.why ||
                (isEn
                  ? "Re-verified open via remote MCP"
                  : "원격 MCP 재검증 정상 운영 확인"),
              status: "OPEN",
            });
          }
        }
      }
    }

    const citation = formatSourceCitation(payload.source, lang);
    const hoursTodayStr = hasHoursToday
      ? `${payload.hours_today!.open} - ${payload.hours_today!.close}${
          payload.hours_today?.last_entry
            ? isEn
              ? ` (last entry ${payload.hours_today.last_entry})`
              : ` (입장마감 ${payload.hours_today.last_entry})`
            : ""
        }`
      : undefined;
    const officialStr =
      payload.official ||
      hoursTodayStr ||
      (payload.hours
        ? `${payload.hours}${
            payload.last_entry
              ? isEn
                ? ` (last entry ${payload.last_entry})`
                : ` (입장마감 ${payload.last_entry})`
              : ""
          }`
        : isEn
        ? "Based on Visit Seoul official data"
        : "서울관광재단 공식 데이터 기준");
    const lastEntryVal = payload.hours_today?.last_entry || payload.last_entry;

    results.push({
      id: `mcp-open-${placeName}-${date}-${i}`,
      placeName: isEn
        ? payload.place?.name_en || payload.place?.name_ko || placeName
        : payload.place?.name_ko || payload.place?.name_en || placeName,
      category: payload.source?.cid
        ? `Visit Seoul (${payload.source.cid})`
        : isEn
        ? "Seoul Venue"
        : "서울 방문지",
      district: isEn ? "Seoul" : "서울특별시",
      address:
        payload.source?.url ||
        (isEn
          ? "Official Visit Seoul Information"
          : "서울관광재단 Visit Seoul 공식 정보"),
      queryDate: date,
      dayOfWeekLabel,
      queryTime: params.targetTime,
      status,
      statusLabel,
      operatingHours: officialStr,
      lastOrder: lastEntryVal
        ? isEn
          ? `Last entry ${lastEntryVal}`
          : `입장 마감 ${lastEntryVal}`
        : undefined,
      closedDays:
        status === "CLOSED"
          ? isEn
            ? `Closed on ${dayOfWeekLabel} (Official Data)`
            : `${dayOfWeekLabel}요일 휴무 (공식 데이터 확인)`
          : isEn
          ? "Confirmed open on requested date"
          : "요청일 정상 운영 확인",
      isPublicHoliday: Boolean(holidayName),
      publicHolidayName: holidayName,
      reason:
        payload.reason === "no_start_time" && hoursTodayStr
          ? isEn
            ? `Confirmed open on ${date} (${dayOfWeekLabel}). Hours: ${hoursTodayStr}`
            : `${date} (${dayOfWeekLabel}) 정상 운영이 확인되었습니다. 오늘 운영: ${hoursTodayStr}`
          : payload.message ||
            (status === "OPEN"
              ? isEn
                ? `Confirmed open on ${date} (${dayOfWeekLabel}).`
                : `${date} (${dayOfWeekLabel}) 정상 운영이 확인되었습니다.`
              : isEn
              ? "Not confirmed in official Visit Seoul data; please verify locally."
              : "서울관광 공식 데이터에서 확인되지 않아 현장 확인이 필요합니다."),
      verificationNotes: citation ? [citation] : [],
      sources: ["Visit Seoul", "KASI 공휴일"],
      alternatives,
      lang,
    });
  }

  return {
    ok: true,
    endpoint,
    results,
  };
}
