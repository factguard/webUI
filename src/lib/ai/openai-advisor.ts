import type {
  AiGroundedAnswer,
  ItineraryProposal,
  ItineraryStop,
  McpSource,
  ParsedStopInput,
  PlaceVerificationResult,
} from "@/lib/types";
import { formatKstNowShort } from "@/lib/kst-time";
import type { SeoulPlaceRecord } from "@/lib/mcp/seoul-facts";

export const DEFAULT_OPENAI_MODEL = "gpt-6-luna";

export function getOpenAiApiKey(): string | undefined {
  const key = process.env.OPENAI_API_KEY?.trim();
  return key && key.length > 0 ? key : undefined;
}

export function getOpenAiModel(): string {
  return (
    process.env.OPENAI_MODEL?.trim() ||
    process.env.OPENAI_PARSER_MODEL?.trim() ||
    DEFAULT_OPENAI_MODEL
  );
}

async function callOpenAiChat(params: {
  systemPrompt: string;
  userPrompt: string;
  jsonMode?: boolean;
  timeoutMs?: number;
}): Promise<{ content: string; model: string } | null> {
  const apiKey = getOpenAiApiKey();
  if (!apiKey) return null;

  const model = getOpenAiModel();
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    params.timeoutMs ?? 20000
  );

  try {
    const body: Record<string, unknown> = {
      model,
      messages: [
        { role: "system", content: params.systemPrompt },
        { role: "user", content: params.userPrompt },
      ],
    };

    if (params.jsonMode) {
      body.response_format = { type: "json_object" };
    }

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as {
      model?: string;
      choices?: { message?: { content?: string | null } }[];
    };

    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) return null;

    return {
      content,
      model: data.model || model,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function parseJsonSafe<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) {
      try {
        return JSON.parse(fenced[1].trim()) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * 자유 질의에서 정규식/사전으로 장소를 찾지 못했을 때,
 * OpenAI를 통해 MCP로 검증할 서울 장소 후보(1~3곳)를 추출합니다.
 */
export async function extractPlaceCandidatesWithOpenAI(
  query: string,
  knownPlaces: SeoulPlaceRecord[]
): Promise<string[]> {
  const catalogNames = knownPlaces.map((p) => p.name).join(", ");
  const res = await callOpenAiChat({
    systemPrompt: [
      "You extract Seoul travel place names from a user's Korean or English question so that an MCP verification tool can check their official opening hours.",
      "Prefer exact names from the provided Seoul catalog when relevant, or return real Seoul attractions/restaurants mentioned or implied by the query.",
      'Return ONLY valid JSON: {"places": ["장소명1", "장소명2"]} with 1 to 3 places. If no Seoul place can be inferred, return {"places": []}.',
    ].join(" "),
    userPrompt: `Known Seoul catalog: ${catalogNames}\nUser question: ${query}`,
    jsonMode: true,
    timeoutMs: 10000,
  });

  if (!res) return [];
  const parsed = parseJsonSafe<{ places?: unknown }>(res.content);
  if (!parsed || !Array.isArray(parsed.places)) return [];

  return parsed.places
    .filter((p): p is string => typeof p === "string" && p.trim().length >= 2)
    .map((p) => p.trim())
    .slice(0, 3);
}

/**
 * MCP 검증 결과(Visit Seoul · KASI 공휴일 · ODsay 경로)만을 근거로
 * 사용자 질문에 대한 자연스럽고 결정론적인 한국어 답변을 OpenAI로 생성합니다.
 */
export async function generateGroundedPlaceAnswer(params: {
  query: string;
  targetDate: string;
  targetTime?: string;
  results: PlaceVerificationResult[];
  mcpMode: "live_mcp" | "deterministic_local";
}): Promise<AiGroundedAnswer | undefined> {
  if (params.results.length === 0) return undefined;

  const compactFacts = params.results.map((r) => ({
    placeName: r.placeName,
    category: r.category,
    district: r.district,
    queryDate: `${r.queryDate} (${r.dayOfWeekLabel}요일)`,
    queryTime: r.queryTime ?? null,
    status: r.status,
    statusLabel: r.statusLabel,
    operatingHours: r.operatingHours,
    closedDays: r.closedDays,
    breakTime: r.breakTime ?? null,
    lastOrder: r.lastOrder ?? null,
    nightOpeningNote: r.nightOpeningNote ?? null,
    isPublicHoliday: r.isPublicHoliday,
    publicHolidayName: r.publicHolidayName ?? null,
    reason: r.reason,
    sources: r.sources,
    verifiedAlternatives: r.alternatives.map((a) => ({
      name: a.name,
      operatingHours: a.operatingHours,
      closedDays: a.closedDays,
      distanceNote: a.distanceNote,
      reason: a.reason,
    })),
  }));

  const systemPrompt = [
    "당신은 '서울 팩트가드(Seoul FactGuard)'의 공식 데이터 기반 서울 여행 어시스턴트입니다.",
    "반드시 제공된 MCP 검증 데이터(Visit Seoul, KASI 공휴일, ODsay 경로)만 근거로 한국어 답변을 작성하세요.",
    "규칙:",
    "1. MCP 데이터에 없는 운영시간·휴무일·브레이크타임을 절대 추측하거나 지어내지 마세요.",
    "2. 각 장소의 상태(정상 운영 / 주의 / 휴무), 핵심 운영시간·휴무일·브레이크타임 사유를 한눈에 이해되게 정리하세요.",
    "3. 휴무(CLOSED) 또는 주의(CAUTION) 장소가 있으면 검증된 대체 장소(verifiedAlternatives)나 방문 시간 조정 팁을 구체적으로 제안하세요.",
    "4. 마크다운 헤딩(#)은 쓰지 말고, 짧은 요약 문장 1~2줄과 간결한 불릿('- ') 3~5개로 가독성 높게 답변하세요.",
    "5. 모든 날짜와 시각은 KST 기준으로 안내하세요.",
  ].join("\n");

  const userPrompt = JSON.stringify(
    {
      userQuery: params.query,
      targetDateKst: params.targetDate,
      targetTimeKst: params.targetTime ?? null,
      mcpMode: params.mcpMode,
      verifiedMcpFacts: compactFacts,
    },
    null,
    2
  );

  const response = await callOpenAiChat({
    systemPrompt,
    userPrompt,
    jsonMode: false,
    timeoutMs: 18000,
  });

  if (!response) return undefined;

  const sourcesSet = new Set<McpSource>();
  params.results.forEach((r) => r.sources.forEach((s) => sourcesSet.add(s)));

  return {
    summary: response.content,
    model: response.model,
    groundedSources:
      sourcesSet.size > 0 ? [...sourcesSet] : ["Visit Seoul", "KASI 공휴일"],
    generatedAt: formatKstNowShort(),
  };
}

export interface AiProposalDraft {
  strategyTag: string;
  badgeTitle: string;
  title: string;
  summary: string;
  why: string;
  stops: ParsedStopInput[];
}

/**
 * MCP로 검증된 원본 일정의 충돌/주의 사항을 분석해,
 * OpenAI를 통해 서로 다른 전략의 다중 수정 추천안 초안(2~3개)을 생성합니다.
 * 생성된 각 추천안은 호출측에서 반드시 MCP로 재검증(교차 검증)됩니다.
 */
export async function generateAiItineraryProposalDrafts(params: {
  date: string;
  dayOfWeekLabel: string;
  originalStops: ItineraryStop[];
  existingProposals: ItineraryProposal[];
  catalogPlaces: SeoulPlaceRecord[];
  desiredCount?: number;
}): Promise<{ drafts: AiProposalDraft[]; model: string } | null> {
  const desiredCount = params.desiredCount ?? 3;

  const compactOriginal = params.originalStops.map((s) => ({
    order: s.order,
    startTime: s.startTime,
    endTime: s.endTime,
    placeName: s.placeName,
    status: s.status,
    statusLabel: s.statusLabel,
    operatingHours: s.operatingHours,
    breakTime: s.breakTime ?? null,
    closedDays: s.closedDays,
    reason: s.reason,
  }));

  const compactCatalog = params.catalogPlaces.map((p) => ({
    name: p.name,
    category: p.category,
    district: p.district,
    operatingHours: p.operatingHoursText,
    closedDays: p.closedDaysText,
    breakTime: p.breakTimeText ?? null,
  }));

  const existingSummary = params.existingProposals.map((p) => ({
    title: p.title,
    strategyTag: p.strategyTag,
    places: p.stops.map((s) => `${s.startTime} ${s.placeName}`),
  }));

  const systemPrompt = [
    "You are the AI itinerary optimization engine for Seoul FactGuard.",
    "You receive an original Seoul travel itinerary that has ALREADY been verified by MCP tools (Visit Seoul, KASI holidays, ODsay transit), including CLOSED/CAUTION conflicts.",
    `Generate ${desiredCount} DISTINCT, realistic, conflict-free alternative itinerary proposals in Korean JSON.`,
    "Each proposal MUST follow a genuinely different strategy so the user can compare meaningful choices:",
    "- Strategy A (동선 최적화): Minimize travel distance/time, shift meal times before break times, replace closed venues with nearby open venues.",
    "- Strategy B (유사 테마 대체): Keep the original time slots and cultural/food theme, replacing ONLY conflicted venues with verified open venues of a similar theme.",
    "- Strategy C (여유·순서 재배치): Reorder stops or adjust schedule pacing (e.g., indoor museum + walking/night view balance) so every stop is comfortably open without tight transitions.",
    "STRICT RULES:",
    "1. NEVER choose a replacement venue that is closed on the target weekday (check closedDays in catalogPlaces!).",
    "2. Avoid restaurant break times and last-order cutoffs.",
    "3. Keep 24-hour HH:mm format for startTime and endTime, in chronological order.",
    "4. Prefer exact place names from catalogPlaces when choosing replacements so MCP can deterministically verify them, while preserving healthy original stops.",
    "5. Do NOT duplicate an existing proposal's exact place+time sequence.",
    'Return ONLY valid JSON matching: {"proposals": [{"strategyTag": string, "badgeTitle": string, "title": string, "summary": string, "why": string, "stops": [{"date": "YYYY-MM-DD", "startTime": "HH:mm", "endTime": "HH:mm", "placeName": string, "memo": string | null}]}]}',
  ].join("\n");

  const userPrompt = JSON.stringify(
    {
      targetDateKst: params.date,
      weekdayKorean: `${params.dayOfWeekLabel}요일`,
      originalVerifiedStops: compactOriginal,
      existingMcpProposals: existingSummary,
      verifiedSeoulCatalog: compactCatalog,
    },
    null,
    2
  );

  const response = await callOpenAiChat({
    systemPrompt,
    userPrompt,
    jsonMode: true,
    timeoutMs: 25000,
  });

  if (!response) return null;

  const parsed = parseJsonSafe<{
    proposals?: {
      strategyTag?: string;
      badgeTitle?: string;
      title?: string;
      summary?: string;
      why?: string;
      stops?: {
        date?: string;
        startTime?: string;
        endTime?: string;
        placeName?: string;
        memo?: string | null;
      }[];
    }[];
  }>(response.content);

  if (!parsed || !Array.isArray(parsed.proposals)) return null;

  const drafts: AiProposalDraft[] = [];

  for (const raw of parsed.proposals) {
    if (!Array.isArray(raw.stops) || raw.stops.length === 0) continue;

    const validStops: ParsedStopInput[] = raw.stops
      .filter(
        (s) =>
          typeof s.placeName === "string" &&
          s.placeName.trim().length >= 2 &&
          typeof s.startTime === "string" &&
          /^\d{1,2}:\d{2}$/.test(s.startTime.trim())
      )
      .map((s) => {
        const start = s.startTime!.trim().padStart(5, "0");
        const end =
          s.endTime && /^\d{1,2}:\d{2}$/.test(s.endTime.trim())
            ? s.endTime.trim().padStart(5, "0")
            : start;
        return {
          date:
            s.date && /^\d{4}-\d{2}-\d{2}$/.test(s.date)
              ? s.date
              : params.date,
          startTime: start,
          endTime: end,
          placeName: s.placeName!.trim(),
          memo: s.memo?.trim() || undefined,
        };
      });

    if (validStops.length === 0) continue;

    drafts.push({
      strategyTag: raw.strategyTag?.trim() || "AI 추천 대안",
      badgeTitle: raw.badgeTitle?.trim() || raw.strategyTag?.trim() || "AI 대안",
      title: raw.title?.trim() || "AI · MCP 교차 검증 추천 코스",
      summary:
        raw.summary?.trim() ||
        "MCP 검증 데이터를 바탕으로 충돌을 해소하도록 재구성한 AI 추천 일정입니다.",
      why:
        raw.why?.trim() ||
        raw.summary?.trim() ||
        "AI 최적화 및 MCP 재검증을 통과한 대안 일정",
      stops: validStops,
    });
  }

  return drafts.length > 0 ? { drafts, model: response.model } : null;
}
