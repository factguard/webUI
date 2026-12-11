import type {
  AiGroundedAnswer,
  DetectedLang,
  ItineraryProposal,
  ItineraryStop,
  McpLang,
  McpSource,
  ParsedStopInput,
  PlaceVerificationResult,
} from "@/lib/types";
import { formatKstNowShort } from "@/lib/kst-time";
import {
  getLocalizedPlaceMeta,
  type SeoulPlaceRecord,
} from "@/lib/mcp/seoul-facts";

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

function getLanguageInstruction(
  detectedLang: DetectedLang,
  languageName: string
): string {
  if (detectedLang === "ko") {
    return "반드시 자연스러운 한국어로 작성하세요.";
  }
  if (detectedLang === "en") {
    return "You MUST write the entire response in the EXACT same language as the user's input (English, or if the user wrote in another Latin-script language, use that exact language). Do NOT reply in Korean.";
  }
  return `You MUST write the entire response in ${languageName} (matching the user's input language). Do NOT reply in Korean.`;
}

/**
 * MCP 검증 결과(Visit Seoul · KASI 공휴일 · ODsay 경로)만을 근거로
 * 사용자 입력 언어에 맞춰 자연스럽고 결정론적인 답변을 OpenAI로 생성합니다.
 */
export async function generateGroundedPlaceAnswer(params: {
  query: string;
  targetDate: string;
  targetTime?: string;
  results: PlaceVerificationResult[];
  mcpMode: "live_mcp" | "deterministic_local";
  lang?: McpLang;
  detectedLang?: DetectedLang;
  languageName?: string;
}): Promise<AiGroundedAnswer | undefined> {
  if (params.results.length === 0) return undefined;

  const lang: McpLang = params.lang ?? "ko";
  const detectedLang: DetectedLang = params.detectedLang ?? lang;
  const languageName =
    params.languageName ?? (lang === "en" ? "English" : "Korean");

  const compactFacts = params.results.map((r) => ({
    placeName: r.placeName,
    category: r.category,
    district: r.district,
    queryDate: `${r.queryDate} (${r.dayOfWeekLabel})`,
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
    "You are the official fact-grounded Seoul travel assistant for 'Seoul FactGuard'.",
    getLanguageInstruction(detectedLang, languageName),
    "Base your answer EXCLUSIVELY on the provided MCP verification data (Visit Seoul, KASI public holidays, ODsay transit).",
    "RULES:",
    "1. NEVER guess or invent opening hours, closed days, or break times not present in the MCP data.",
    "2. Clearly state each venue's status (Open / Caution / Closed), exact operating hours, regular closed days, and break time / last entry.",
    "3. If a venue is CLOSED or CAUTION, recommend the verified alternatives (verifiedAlternatives) or practical timing adjustments.",
    "4. Do NOT use markdown headings (#). Format cleanly with a 1-2 sentence summary followed by 3-5 concise bullet points ('- ').",
    "5. Keep all times in KST and preserve exact numbers (hours, dates, phone numbers, distances).",
  ].join("\n");

  const userPrompt = JSON.stringify(
    {
      userQuery: params.query,
      detectedLanguage: languageName,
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
  lang?: McpLang;
  detectedLang?: DetectedLang;
  languageName?: string;
}): Promise<{ drafts: AiProposalDraft[]; model: string } | null> {
  const desiredCount = params.desiredCount ?? 3;
  const lang: McpLang = params.lang ?? "ko";
  const detectedLang: DetectedLang = params.detectedLang ?? lang;
  const languageName =
    params.languageName ?? (lang === "en" ? "English" : "Korean");
  const isEn = lang === "en";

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

  const compactCatalog = params.catalogPlaces.map((p) => {
    const meta = getLocalizedPlaceMeta(p, lang);
    return {
      name: meta.name,
      category: meta.category,
      district: meta.district,
      operatingHours: meta.operatingHours,
      closedDays: meta.closedDays,
      breakTime: meta.breakTime ?? null,
    };
  });

  const existingSummary = params.existingProposals.map((p) => ({
    title: p.title,
    strategyTag: p.strategyTag,
    places: p.stops.map((s) => `${s.startTime} ${s.placeName}`),
  }));

  const systemPrompt = [
    "You are the AI itinerary optimization engine for Seoul FactGuard.",
    "You receive an original Seoul travel itinerary that has ALREADY been verified by MCP tools (Visit Seoul, KASI holidays, ODsay transit), including CLOSED/CAUTION conflicts.",
    getLanguageInstruction(detectedLang, languageName),
    `Generate ${desiredCount} DISTINCT, realistic, conflict-free alternative itinerary proposals in JSON, with ALL natural-language fields (strategyTag, badgeTitle, title, summary, why, placeName, memo) written in ${languageName}.`,
    "Each proposal MUST follow a genuinely different strategy so the user can compare meaningful choices:",
    isEn
      ? "- Strategy A (Route Optimized): Minimize travel distance/time, shift meal times before break times, replace closed venues with nearby open venues."
      : "- Strategy A (동선 최적화): Minimize travel distance/time, shift meal times before break times, replace closed venues with nearby open venues.",
    isEn
      ? "- Strategy B (Similar Theme): Keep the original time slots and cultural/food theme, replacing ONLY conflicted venues with verified open venues of a similar theme."
      : "- Strategy B (유사 테마 대체): Keep the original time slots and cultural/food theme, replacing ONLY conflicted venues with verified open venues of a similar theme.",
    isEn
      ? "- Strategy C (Balanced Pacing): Reorder stops or adjust schedule pacing (e.g., indoor museum + walking/night view balance) so every stop is comfortably open without tight transitions."
      : "- Strategy C (여유·순서 재배치): Reorder stops or adjust schedule pacing (e.g., indoor museum + walking/night view balance) so every stop is comfortably open without tight transitions.",
    "STRICT RULES:",
    "1. NEVER choose a replacement venue that is closed on the target weekday (check closedDays in verifiedSeoulCatalog!).",
    "2. Avoid restaurant break times and last-order cutoffs.",
    "3. Keep 24-hour HH:mm format for startTime and endTime, in chronological order.",
    "4. Prefer exact place names from verifiedSeoulCatalog when choosing replacements so MCP can deterministically verify them, while preserving healthy original stops.",
    "5. Do NOT duplicate an existing proposal's exact place+time sequence.",
    'Return ONLY valid JSON matching: {"proposals": [{"strategyTag": string, "badgeTitle": string, "title": string, "summary": string, "why": string, "stops": [{"date": "YYYY-MM-DD", "startTime": "HH:mm", "endTime": "HH:mm", "placeName": string, "memo": string | null}]}]}',
  ].join("\n");

  const userPrompt = JSON.stringify(
    {
      targetDateKst: params.date,
      weekday: params.dayOfWeekLabel,
      outputLanguage: languageName,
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
      strategyTag:
        raw.strategyTag?.trim() || (isEn ? "AI Recommendation" : "AI 추천 대안"),
      badgeTitle:
        raw.badgeTitle?.trim() ||
        raw.strategyTag?.trim() ||
        (isEn ? "AI Option" : "AI 대안"),
      title:
        raw.title?.trim() ||
        (isEn
          ? "AI + MCP Cross-Verified Course"
          : "AI · MCP 교차 검증 추천 코스"),
      summary:
        raw.summary?.trim() ||
        (isEn
          ? "AI-optimized alternative itinerary cross-verified against official MCP data."
          : "MCP 검증 데이터를 바탕으로 충돌을 해소하도록 재구성한 AI 추천 일정입니다."),
      why:
        raw.why?.trim() ||
        raw.summary?.trim() ||
        (isEn
          ? "AI-optimized and re-verified via MCP"
          : "AI 최적화 및 MCP 재검증을 통과한 대안 일정"),
      stops: validStops,
    });
  }

  return drafts.length > 0 ? { drafts, model: response.model } : null;
}
