export type VerificationStatus = "OPEN" | "CAUTION" | "CLOSED";

export type IntentType = "place_query" | "itinerary_verify";

export type McpLang = "ko" | "en";

export type DetectedLang = "ko" | "en" | "ja" | "zh";

export type McpSource = "Visit Seoul" | "KASI 공휴일" | "ODsay 경로";

export interface AlternativePlace {
  id: string;
  name: string;
  category: string;
  operatingHours: string;
  closedDays: string;
  distanceNote: string;
  reason: string;
  status: VerificationStatus;
}

export interface TransitSegment {
  mode: "도보" | "지하철" | "버스" | "Walk" | "Subway" | "Bus";
  durationMinutes: number;
  distanceLabel: string;
  routeSummary: string;
  source: "ODsay 경로";
}

export interface PlaceVerificationResult {
  id: string;
  placeName: string;
  category: string;
  district: string;
  address: string;
  queryDate: string; // YYYY-MM-DD
  dayOfWeekLabel: string; // e.g. "월"
  queryTime?: string; // HH:mm
  status: VerificationStatus;
  statusLabel: string; // e.g. "정상 운영", "브레이크타임 주의", "월요일 휴무", "휴무일 충돌"
  operatingHours: string;
  breakTime?: string;
  lastOrder?: string;
  closedDays: string;
  nightOpeningNote?: string;
  isPublicHoliday: boolean;
  publicHolidayName?: string;
  reason: string;
  verificationNotes: string[];
  sources: McpSource[];
  alternatives: AlternativePlace[];
  lang?: McpLang;
}

export interface AiGroundedAnswer {
  summary: string;
  model: string;
  groundedSources: McpSource[];
  generatedAt: string;
}

export interface PlaceQueryResponse {
  intent: IntentType;
  query: string;
  targetDate: string;
  targetTime?: string;
  lang?: McpLang;
  detectedLang?: DetectedLang;
  results: PlaceVerificationResult[];
  aiAnswer?: AiGroundedAnswer;
  mcpMeta: {
    mode: "live_mcp" | "deterministic_local";
    syncedAt: string;
    sourcesUsed: McpSource[];
  };
}

export interface ParsedStopInput {
  date?: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  placeName: string;
  memo?: string;
}

export interface ItineraryStop {
  id: string;
  order: number;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  placeName: string;
  memo?: string;
  category: string;
  district: string;
  status: VerificationStatus;
  statusLabel: string; // "정상 운영" | "검증 완료" | "브레이크타임 주의" | "동선·시간 주의" | "휴무일 충돌" | "월요일 휴무"
  operatingHours: string;
  breakTime?: string;
  closedDays: string;
  reason: string;
  detailNote?: string;
  transitFromPrev?: TransitSegment;
  sources: McpSource[];
  alternatives: AlternativePlace[];
  lang?: McpLang;
}

export interface ProposalChangeItem {
  stopOrder: number;
  originalLabel: string;
  updatedLabel: string;
  changeReason: string;
}

export interface ItineraryProposal {
  id: string;
  code: string; // e.g. "추천 1"
  badgeLabel: string; // e.g. "추천 1 · 동선 최적화"
  title: string;
  strategyTag: string; // e.g. "동선 최적화" | "유사 고궁 대체"
  summary: string;
  totalTransitMinutes: number;
  transitDeltaMinutes: number; // negative means saved minutes
  conflictsResolved: number;
  changes: ProposalChangeItem[];
  stops: ItineraryStop[];
  generatedBy?: "mcp" | "ai_mcp";
  model?: string;
  mcpVerified?: boolean;
}

export interface ItineraryPlan {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  dayOfWeekLabel: string; // "월" | "Mon"
  lang?: McpLang;
  detectedLang?: DetectedLang;
  region: string;
  sourceLabel?: string; // e.g. "기본 코스" | "일정표 업로드" | "자연어 입력"
  verifiedAt: string;
  conflictCount: number;
  cautionCount: number;
  closedCount: number;
  stops: ItineraryStop[];
  alternatives: ItineraryProposal[];
  appliedProposalId?: string | null;
  originalStopsSnapshot?: ItineraryStop[];
  pipelineMeta?: {
    fileName?: string;
    fileExtension?: ".txt" | ".pdf" | ".md";
    parserMode: "ai_llm" | "structured_ai_extractor" | "direct_stops";
    parsedStopCount: number;
    mcpMode: "live_mcp" | "deterministic_local";
    mcpEndpoint: string;
    remoteFallbackReason?: string;
  };
}

export interface ItineraryVerificationResponse {
  intent: "itinerary_verify";
  itinerary: ItineraryPlan;
  parsedStops?: ParsedStopInput[];
  mcpMeta: {
    mode: "live_mcp" | "deterministic_local";
    endpoint?: string;
    remoteFallbackReason?: string;
    syncedAt: string;
    sourcesUsed: McpSource[];
  };
}

export type ItineraryErrorCode =
  | "INVALID_FILE_TYPE"
  | "FILE_TOO_LARGE"
  | "UNREADABLE_PDF"
  | "NO_STOPS_EXTRACTED"
  | "INTERNAL_ERROR";

export interface ItineraryErrorResponse {
  errorCode: ItineraryErrorCode;
  error: string;
  suggestion?: string;
  allowManualInput?: boolean;
}

export interface QueryConversationItem {
  id: string;
  createdAt: string;
  query: string;
  targetDate: string;
  targetTime?: string;
  lang?: McpLang;
  detectedLang?: DetectedLang;
  results: PlaceVerificationResult[];
  aiAnswer?: AiGroundedAnswer;
}

export interface McpToolStatus {
  id: string;
  name: McpSource;
  endpointLabel: string;
  status: "connected" | "degraded";
  latencyMs: number;
  lastSyncedAt: string;
  description: string;
}
