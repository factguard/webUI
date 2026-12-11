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
import {
  buildInitialQueryHistory,
  buildSavedItineraries,
} from "@/lib/mcp/seoul-facts";

interface FactGuardContextValue {
  itineraries: ItineraryPlan[];
  activeItineraryId: string;
  activeItinerary: ItineraryPlan;
  selectItinerary: (id: string) => void;
  addAndActivateItinerary: (plan: ItineraryPlan, bannerMessage?: string) => void;
  applyProposal: (itineraryId: string, proposalId: string) => void;
  revertToOriginal: (itineraryId: string) => void;
  queryHistory: QueryConversationItem[];
  appendQueryResult: (response: PlaceQueryResponse) => void;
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
    lastSyncedAt: "2026.12.12 05:10",
    description: "서울시 고궁·박물관·식당 공식 운영시간 및 휴무일",
  },
  {
    id: "kasi-holiday",
    name: "KASI 공휴일",
    endpointLabel: "2026 Calendar",
    status: "connected",
    latencyMs: 28,
    lastSyncedAt: "2026.12.12 05:10",
    description: "법정 공휴일 및 대체공휴일 결정론적 판별",
  },
  {
    id: "odsay-route",
    name: "ODsay 경로",
    endpointLabel: "Transit Graph",
    status: "connected",
    latencyMs: 56,
    lastSyncedAt: "2026.12.12 05:10",
    description: "경유지 간 이동 소요시간 및 동선 최적화",
  },
];

export function FactGuardProvider({ children }: { children: React.ReactNode }) {
  const [itineraries, setItineraries] = useState<ItineraryPlan[]>(() =>
    buildSavedItineraries()
  );
  const [activeItineraryId, setActiveItineraryId] = useState<string>(
    "itin-jongno-20261214"
  );
  const [queryHistory, setQueryHistory] = useState<QueryConversationItem[]>(() =>
    buildInitialQueryHistory()
  );
  const [mcpSyncedAt, setMcpSyncedAt] = useState<string>("2026.12.12 05:10");
  const [mcpMode, setMcpMode] = useState<"live_mcp" | "deterministic_local">(
    "deterministic_local"
  );
  const [mcpTools, setMcpTools] = useState<McpToolStatus[]>(DEFAULT_TOOLS);
  const [routingNotice, setRoutingNotice] = useState<string | null>(null);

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
      // keep default connected status
    }
  }, []);

  useEffect(() => {
    void refreshMcpStatus();
  }, [refreshMcpStatus]);

  const activeItinerary = useMemo(() => {
    return (
      itineraries.find((item) => item.id === activeItineraryId) ?? itineraries[0]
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
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const newItem: QueryConversationItem = {
      id: `qh-${Date.now()}`,
      createdAt: `${hh}:${mm}`,
      query: response.query,
      targetDate: response.targetDate,
      targetTime: response.targetTime,
      results: response.results,
    };
    setQueryHistory((prev) => [newItem, ...prev]);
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
      applyProposal,
      revertToOriginal,
      queryHistory,
      appendQueryResult,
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
      applyProposal,
      revertToOriginal,
      queryHistory,
      appendQueryResult,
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
