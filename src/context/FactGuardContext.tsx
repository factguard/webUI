"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  ItineraryPlan,
  McpToolStatus,
  PlaceQueryResponse,
  QueryConversationItem,
} from "@/lib/types";
import { formatKstTimeShort } from "@/lib/kst-time";

const STORAGE_KEYS = {
  itineraries: "seoul_factguard_itineraries_v1",
  activeItineraryId: "seoul_factguard_active_itinerary_v1",
  queryHistory: "seoul_factguard_query_history_v1",
} as const;

interface FactGuardContextValue {
  itineraries: ItineraryPlan[];
  activeItineraryId: string | null;
  activeItinerary: ItineraryPlan | null;
  selectItinerary: (id: string) => void;
  addAndActivateItinerary: (plan: ItineraryPlan, bannerMessage?: string) => void;
  deleteItinerary: (id: string) => void;
  applyProposal: (itineraryId: string, proposalId: string) => void;
  revertToOriginal: (itineraryId: string) => void;
  queryHistory: QueryConversationItem[];
  appendQueryResult: (response: PlaceQueryResponse) => void;
  clearQueryHistory: () => void;
  mcpSyncedAt: string;
  mcpMode: "live_mcp" | "deterministic_local";
  mcpTools: McpToolStatus[];
  refreshMcpStatus: () => Promise<void>;
  routingNotice: string | null;
  clearRoutingNotice: () => void;
}

const FactGuardContext = createContext<FactGuardContextValue | null>(null);

const DEFAULT_TOOLS: McpToolStatus[] = [
  {
    id: "visit-seoul",
    name: "Visit Seoul",
    endpointLabel: "Synced Cache",
    status: "connected",
    latencyMs: 42,
    lastSyncedAt: "",
    description: "서울시 고궁·박물관·식당 공식 운영시간 및 휴무일",
  },
  {
    id: "kasi-holiday",
    name: "KASI 공휴일",
    endpointLabel: "2026 Calendar",
    status: "connected",
    latencyMs: 28,
    lastSyncedAt: "",
    description: "법정 공휴일 및 대체공휴일 결정론적 판별",
  },
  {
    id: "odsay-route",
    name: "ODsay 경로",
    endpointLabel: "Transit Graph",
    status: "connected",
    latencyMs: 56,
    lastSyncedAt: "",
    description: "경유지 간 이동 소요시간 및 동선 최적화",
  },
];

function safeReadStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteStorage(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function FactGuardProvider({ children }: { children: React.ReactNode }) {
  const [itineraries, setItineraries] = useState<ItineraryPlan[]>([]);
  const [activeItineraryId, setActiveItineraryId] = useState<string | null>(
    null
  );
  const [queryHistory, setQueryHistory] = useState<QueryConversationItem[]>([]);
  const [storageHydrated, setStorageHydrated] = useState(false);

  const [mcpSyncedAt, setMcpSyncedAt] = useState<string>("동기화 중...");
  const [mcpMode, setMcpMode] = useState<"live_mcp" | "deterministic_local">(
    "deterministic_local"
  );
  const [mcpTools, setMcpTools] = useState<McpToolStatus[]>(DEFAULT_TOOLS);
  const [routingNotice, setRoutingNotice] = useState<string | null>(null);

  // Hydrate user-saved itineraries & queries from localStorage on client mount
  useEffect(() => {
    const savedItineraries = safeReadStorage<ItineraryPlan[]>(
      STORAGE_KEYS.itineraries,
      []
    );
    const savedActiveId = safeReadStorage<string | null>(
      STORAGE_KEYS.activeItineraryId,
      null
    );
    const savedQueries = safeReadStorage<QueryConversationItem[]>(
      STORAGE_KEYS.queryHistory,
      []
    );

    if (Array.isArray(savedItineraries)) {
      setItineraries(savedItineraries);
      if (
        savedActiveId &&
        savedItineraries.some((item) => item.id === savedActiveId)
      ) {
        setActiveItineraryId(savedActiveId);
      } else if (savedItineraries.length > 0) {
        setActiveItineraryId(savedItineraries[0].id);
      }
    }

    if (Array.isArray(savedQueries)) {
      const sortedQueries = [...savedQueries].sort((a, b) => {
        const aTs = Number(a.id.replace(/^qh-/, "")) || 0;
        const bTs = Number(b.id.replace(/^qh-/, "")) || 0;
        return aTs - bTs;
      });
      setQueryHistory(sortedQueries);
    }

    setStorageHydrated(true);
  }, []);

  // Persist user itineraries
  useEffect(() => {
    if (!storageHydrated) return;
    safeWriteStorage(STORAGE_KEYS.itineraries, itineraries);
  }, [itineraries, storageHydrated]);

  // Persist active itinerary selection
  useEffect(() => {
    if (!storageHydrated) return;
    safeWriteStorage(STORAGE_KEYS.activeItineraryId, activeItineraryId);
  }, [activeItineraryId, storageHydrated]);

  // Persist user query history
  useEffect(() => {
    if (!storageHydrated) return;
    safeWriteStorage(STORAGE_KEYS.queryHistory, queryHistory);
  }, [queryHistory, storageHydrated]);

  const refreshMcpStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/mcp/status", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        syncedAt: string;
        mode: "live_mcp" | "deterministic_local";
        tools: McpToolStatus[];
      };
      setMcpSyncedAt(data.syncedAt);
      setMcpMode(data.mode);
      if (Array.isArray(data.tools) && data.tools.length > 0) {
        setMcpTools(data.tools);
      }
    } catch {
      // keep existing status
    }
  }, []);

  useEffect(() => {
    void refreshMcpStatus();
  }, [refreshMcpStatus]);

  const activeItinerary = useMemo<ItineraryPlan | null>(() => {
    if (itineraries.length === 0) return null;
    if (!activeItineraryId) return itineraries[0];
    return (
      itineraries.find((item) => item.id === activeItineraryId) ??
      itineraries[0] ??
      null
    );
  }, [itineraries, activeItineraryId]);

  const selectItinerary = useCallback((id: string) => {
    setActiveItineraryId(id);
  }, []);

  const addAndActivateItinerary = useCallback(
    (plan: ItineraryPlan, bannerMessage?: string) => {
      setItineraries((prev) => [plan, ...prev]);
      setActiveItineraryId(plan.id);
      if (bannerMessage) {
        setRoutingNotice(bannerMessage);
      }
    },
    []
  );

  const deleteItinerary = useCallback((id: string) => {
    setItineraries((prev) => {
      const next = prev.filter((item) => item.id !== id);
      setActiveItineraryId((curr) =>
        curr === id ? (next[0]?.id ?? null) : curr
      );
      return next;
    });
  }, []);

  const applyProposal = useCallback((itineraryId: string, proposalId: string) => {
    setItineraries((prev) =>
      prev.map((plan) => {
        if (plan.id !== itineraryId) return plan;
        const proposal = plan.alternatives.find((alt) => alt.id === proposalId);
        if (!proposal) return plan;

        const snapshot = plan.originalStopsSnapshot ?? plan.stops;
        const closedCount = proposal.stops.filter((s) => s.status === "CLOSED").length;
        const cautionCount = proposal.stops.filter((s) => s.status === "CAUTION").length;
        return {
          ...plan,
          originalStopsSnapshot: snapshot,
          stops: proposal.stops,
          conflictCount: closedCount + cautionCount,
          cautionCount,
          closedCount,
          appliedProposalId: proposal.id,
        };
      })
    );
  }, []);

  const revertToOriginal = useCallback((itineraryId: string) => {
    setItineraries((prev) =>
      prev.map((plan) => {
        if (plan.id !== itineraryId || !plan.originalStopsSnapshot) return plan;
        const orig = plan.originalStopsSnapshot;
        const closedCount = orig.filter((s) => s.status === "CLOSED").length;
        const cautionCount = orig.filter((s) => s.status === "CAUTION").length;
        return {
          ...plan,
          stops: orig,
          closedCount,
          cautionCount,
          conflictCount: closedCount + cautionCount,
          appliedProposalId: null,
        };
      })
    );
  }, []);

  const appendQueryResult = useCallback((response: PlaceQueryResponse) => {
    const newItem: QueryConversationItem = {
      id: `qh-${Date.now()}`,
      createdAt: formatKstTimeShort(),
      query: response.query,
      targetDate: response.targetDate,
      targetTime: response.targetTime,
      lang: response.lang,
      detectedLang: response.detectedLang,
      results: response.results,
      aiAnswer: response.aiAnswer,
    };
    setQueryHistory((prev) => [...prev, newItem]);
  }, []);

  const clearQueryHistory = useCallback(() => {
    setQueryHistory([]);
  }, []);

  const clearRoutingNotice = useCallback(() => {
    setRoutingNotice(null);
  }, []);

  const value = useMemo<FactGuardContextValue>(
    () => ({
      itineraries,
      activeItineraryId,
      activeItinerary,
      selectItinerary,
      addAndActivateItinerary,
      deleteItinerary,
      applyProposal,
      revertToOriginal,
      queryHistory,
      appendQueryResult,
      clearQueryHistory,
      mcpSyncedAt,
      mcpMode,
      mcpTools,
      refreshMcpStatus,
      routingNotice,
      clearRoutingNotice,
    }),
    [
      itineraries,
      activeItineraryId,
      activeItinerary,
      selectItinerary,
      addAndActivateItinerary,
      deleteItinerary,
      applyProposal,
      revertToOriginal,
      queryHistory,
      appendQueryResult,
      clearQueryHistory,
      mcpSyncedAt,
      mcpMode,
      mcpTools,
      refreshMcpStatus,
      routingNotice,
      clearRoutingNotice,
    ]
  );

  return (
    <FactGuardContext.Provider value={value}>
      {children}
    </FactGuardContext.Provider>
  );
}

export function useFactGuard() {
  const ctx = useContext(FactGuardContext);
  if (!ctx) {
    throw new Error("useFactGuard must be used within FactGuardProvider");
  }
  return ctx;
}
