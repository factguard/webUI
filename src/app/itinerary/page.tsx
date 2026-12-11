"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  Footprints,
  MapPin,
  MessageSquareText,
  Plus,
  RotateCcw,
  Route,
  ShieldCheck,
  Sparkles,
  TrainFront,
  Trash2,
  X,
} from "lucide-react";
import { useFactGuard } from "@/context/FactGuardContext";
import { StatusBadge } from "@/components/StatusBadge";
import { SegmentedModeTabs } from "@/components/SegmentedModeTabs";
import { ItineraryInputModal } from "@/components/ItineraryInputModal";
import type { ItineraryProposal, ItineraryStop } from "@/lib/types";

function TimelineCardList({
  stops,
  isAppliedView,
  isEn,
}: {
  stops: ItineraryStop[];
  isAppliedView: boolean;
  isEn: boolean;
}) {
  return (
    <ol className="relative space-y-4">
      {stops.map((stop, idx) => {
        const nodeColor =
          stop.status === "OPEN"
            ? "bg-emerald-500 ring-emerald-100"
            : stop.status === "CAUTION"
            ? "bg-amber-500 ring-amber-100"
            : "bg-rose-500 ring-rose-100";

        const cardBorder =
          stop.status === "CLOSED"
            ? "border-rose-300 bg-rose-50/30"
            : stop.status === "CAUTION"
            ? "border-amber-300 bg-amber-50/30"
            : "border-slate-200 bg-white";

        const TransitIcon =
          stop.transitFromPrev?.mode === "도보" ||
          stop.transitFromPrev?.mode === "Walk"
            ? Footprints
            : TrainFront;

        return (
          <li key={stop.id} className="relative flex gap-3.5">
            {/* Vertical Connector Line */}
            {idx < stops.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute left-[9px] top-6 bottom-[-20px] w-[2px] bg-slate-200"
              />
            )}

            {/* Left Status Node */}
            <div className="flex flex-col items-center shrink-0 pt-1.5 z-10">
              <span className={`w-5 h-5 rounded-full ring-4 ${nodeColor}`} />
            </div>

            {/* Right Timeline Card */}
            <div className="flex-1 min-w-0 space-y-2">
              {stop.transitFromPrev && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-600">
                  <TransitIcon className="w-3 h-3 text-slate-500" />
                  <span>
                    {isEn
                      ? `${stop.transitFromPrev.mode} ${stop.transitFromPrev.durationMinutes} min (${stop.transitFromPrev.distanceLabel})`
                      : `${stop.transitFromPrev.mode} ${stop.transitFromPrev.durationMinutes}분 (${stop.transitFromPrev.distanceLabel})`}
                  </span>
                  <span className="text-slate-400">· ODsay</span>
                </div>
              )}

              <article
                className={`rounded-2xl border p-4 transition-all shadow-2xs ${cardBorder}`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        {stop.startTime} - {stop.endTime}
                      </span>
                      <span className="text-slate-300">|</span>
                      <span className="font-medium text-slate-500 truncate">
                        {stop.district}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1 tracking-tight">
                      {stop.placeName}
                    </h3>
                    <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                      {stop.category}
                    </p>
                  </div>

                  <StatusBadge
                    status={stop.status}
                    label={
                      isAppliedView && stop.status === "OPEN"
                        ? isEn
                          ? "Verified"
                          : "검증 완료"
                        : stop.statusLabel
                    }
                    size="md"
                  />
                </div>

                {/* Deterministic Verification Reason */}
                <div
                  className={`mt-3 rounded-xl px-3 py-2.5 text-xs leading-relaxed border ${
                    stop.status === "CLOSED"
                      ? "bg-rose-50 border-rose-200 text-rose-900"
                      : stop.status === "CAUTION"
                      ? "bg-amber-50 border-amber-200 text-amber-900"
                      : "bg-[#F8FAFC] border-slate-200/80 text-slate-700"
                  }`}
                >
                  <p className="font-semibold">{stop.reason}</p>
                  {stop.memo && (
                    <p className="mt-1 text-[11px] font-medium text-slate-600">
                      {isEn ? `Memo: ${stop.memo}` : `파싱 메모: ${stop.memo}`}
                    </p>
                  )}
                  {stop.detailNote && !stop.memo && (
                    <p className="mt-1 text-[11px] opacity-85">
                      {stop.detailNote}
                    </p>
                  )}
                </div>

                {/* Operational Meta */}
                <div className="mt-3 pt-2.5 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <div className="space-x-2">
                    <span>
                      {isEn ? "Hours:" : "운영:"} {stop.operatingHours}
                    </span>
                    {stop.breakTime && (
                      <span className="text-amber-700 font-semibold">
                        · {isEn ? "Break Time" : "브레이크타임"} {stop.breakTime}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {stop.sources.map((src) => (
                      <span
                        key={src}
                        className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium"
                      >
                        {isEn
                          ? src === "KASI 공휴일"
                            ? "KASI Holidays"
                            : src === "ODsay 경로"
                            ? "ODsay Transit"
                            : src
                          : src}
                      </span>
                    ))}
                  </div>
                </div>
              </article>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function ConflictResolutionPanel({
  proposals,
  selectedProposalId,
  onSelectProposal,
  appliedProposalId,
  conflictCount,
  closedCount,
  cautionCount,
  onKeepOriginal,
  onApplySelected,
  onRevertOriginal,
  isMobileMode,
  isEn,
}: {
  proposals: ItineraryProposal[];
  selectedProposalId: string;
  onSelectProposal: (id: string) => void;
  appliedProposalId?: string | null;
  conflictCount: number;
  closedCount: number;
  cautionCount: number;
  onKeepOriginal: () => void;
  onApplySelected: () => void;
  onRevertOriginal: () => void;
  isMobileMode: boolean;
  isEn: boolean;
}) {
  const selectedProposal =
    proposals.find((p) => p.id === selectedProposalId) ?? proposals[0];

  if (proposals.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-700" />
        </div>
        <h2 className="text-base font-bold text-slate-900">
          {isEn
            ? "No Conflicts · Full Itinerary Verified"
            : "충돌 없음 · 전체 일정 검증 완료"}
        </h2>
        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
          {isEn
            ? "All stops meet Visit Seoul operating hours, KASI holiday rules, and ODsay transit guidelines. No itinerary changes are required."
            : "모든 경유지가 Visit Seoul 운영시간, KASI 공휴일, ODsay 이동 시간 기준을 충족합니다. 별도의 일정 수정이 필요하지 않습니다."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {isEn
                  ? "AI · MCP Conflict Resolution Engine"
                  : "AI · MCP 충돌 해결 엔진"}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[10px] font-bold text-[#1D4ED8]">
                {isEn ? `${proposals.length} Options` : `추천안 ${proposals.length}개`}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-1 tracking-tight">
              {isEn
                ? "Conflict Resolution & Alternatives"
                : "충돌 해결 및 대안 일정 제안"}
            </h2>
          </div>

          {appliedProposalId ? (
            <StatusBadge
              status="OPEN"
              label={isEn ? "Applied" : "수정안 반영됨"}
              size="md"
            />
          ) : (
            <StatusBadge
              status="CAUTION"
              label={
                isEn
                  ? `${conflictCount} Conflict${conflictCount > 1 ? "s" : ""}`
                  : `충돌 ${conflictCount}건 감지`
              }
              size="md"
            />
          )}
        </div>

        <p className="text-xs text-slate-600 mt-2 leading-relaxed">
          {appliedProposalId
            ? isEn
              ? "The selected alternative has been applied to your itinerary. You can switch to another option or revert to your original plan anytime."
              : "선택한 대안 일정이 현재 코스에 반영되어 모든 휴무일·브레이크타임 충돌이 해소되었습니다. 다른 추천안으로 전환하거나 원본 일정으로 되돌릴 수 있습니다."
            : isEn
            ? `Detected ${closedCount} closure conflict(s) and ${cautionCount} timing/break-time caution(s). Select an AI + MCP cross-verified alternative below.`
            : `휴무일 충돌 ${closedCount}건, 브레이크타임·시간 주의 ${cautionCount}건을 MCP 공공데이터 기준으로 자동 교정했습니다. 원하시는 대안을 선택해 반영하세요.`}
        </p>
      </div>

      {/* Single-Select Radio Proposal Cards */}
      <div
        className="space-y-3.5"
        role="radiogroup"
        aria-label={isEn ? "Select alternative itinerary" : "대안 일정 선택"}
      >
        {proposals.map((proposal) => {
          const isSelected = selectedProposal?.id === proposal.id;
          const isApplied = appliedProposalId === proposal.id;

          return (
            <div
              key={proposal.id}
              role="radio"
              aria-checked={isSelected}
              tabIndex={0}
              onClick={() => onSelectProposal(proposal.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectProposal(proposal.id);
                }
              }}
              className={`cursor-pointer rounded-2xl border p-4 sm:p-5 transition-all ${
                isSelected
                  ? "bg-white border-[#1D4ED8] ring-2 ring-[#1D4ED8]/15 shadow-xs"
                  : "bg-white border-slate-200 hover:border-slate-300"
              }`}
            >
              {/* Radio Top Row */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3" strokeWidth={3} />}
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-bold ${
                          isSelected ? "text-[#1D4ED8]" : "text-slate-700"
                        }`}
                      >
                        {proposal.badgeLabel}
                      </span>
                      {proposal.generatedBy === "ai_mcp" ? (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] font-semibold text-indigo-700">
                          {isEn ? "AI + MCP Verified" : "AI + MCP 교차 검증"}
                          {proposal.model ? ` · ${proposal.model}` : ""}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-600">
                          {isEn ? "MCP Auto-Fix" : "MCP 자동 교정"}
                        </span>
                      )}
                      {isSelected && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[10px] font-bold text-[#1D4ED8]">
                          {isEn ? "Selected" : "선택됨"}
                        </span>
                      )}
                      {isApplied && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                          {isEn ? "Applied" : "현재 반영 중"}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 mt-1">
                      {proposal.title}
                    </h3>
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-600 mt-2.5 leading-relaxed pl-8">
                {proposal.summary}
              </p>

              {/* Metrics Strip */}
              <div className="mt-3.5 pl-8 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold">
                  <CheckCircle2 className="w-3 h-3" />
                  {proposal.stops.every((s) => s.status === "OPEN")
                    ? isEn
                      ? `All ${Math.max(1, proposal.conflictsResolved)} Conflicts Resolved`
                      : `충돌 ${Math.max(1, proposal.conflictsResolved)}건 전체 해소`
                    : proposal.conflictsResolved > 0
                    ? isEn
                      ? `${proposal.conflictsResolved} Conflict(s) Improved`
                      : `충돌 ${proposal.conflictsResolved}건 개선`
                    : isEn
                    ? "MCP Re-Verified"
                    : "MCP 재검증 완료"}
                </span>
                {proposal.totalTransitMinutes > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-slate-200 text-slate-700 font-medium">
                    <Route className="w-3 h-3 text-[#1D4ED8]" />
                    {isEn
                      ? `Total Transit ${proposal.totalTransitMinutes} min${
                          proposal.transitDeltaMinutes < 0
                            ? ` (-${Math.abs(proposal.transitDeltaMinutes)} min)`
                            : ""
                        }`
                      : `총 이동 ${proposal.totalTransitMinutes}분${
                          proposal.transitDeltaMinutes < 0
                            ? ` (${Math.abs(proposal.transitDeltaMinutes)}분 단축)`
                            : ""
                        }`}
                  </span>
                )}
              </div>

              {/* Change Diff Preview */}
              <div className="mt-3.5 ml-8 rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3 space-y-2.5">
                <p className="text-[11px] font-semibold text-slate-500">
                  {isEn ? "Key Changes" : "주요 변경 사항"}
                </p>
                {proposal.changes.map((chg) => (
                  <div key={`${proposal.id}-${chg.stopOrder}`} className="text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-slate-400 line-through">
                        {chg.originalLabel}
                      </span>
                      <ArrowRight className="w-3 h-3 text-[#1D4ED8] shrink-0" />
                      <span className="font-semibold text-slate-900">
                        {chg.updatedLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {chg.changeReason}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom 2-Column Action Buttons */}
      <div
        className={`grid grid-cols-2 gap-3 pt-1 ${
          isMobileMode
            ? "sticky bottom-16 bg-[#F8FAFC]/95 backdrop-blur py-3 border-t border-slate-200 -mx-4 px-4"
            : ""
        }`}
      >
        {appliedProposalId ? (
          <button
            type="button"
            onClick={onRevertOriginal}
            className="py-3 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 transition-colors inline-flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isEn ? "Keep Original" : "기존 일정 유지"}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onKeepOriginal}
            className="py-3 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 transition-colors"
          >
            {isEn ? "Keep Original" : "기존 일정 유지"}
          </button>
        )}

        <button
          type="button"
          onClick={onApplySelected}
          disabled={!selectedProposal || appliedProposalId === selectedProposal.id}
          className="py-3 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs sm:text-sm font-semibold text-white transition-colors disabled:opacity-50"
        >
          {selectedProposal
            ? isEn
              ? `Apply ${selectedProposal.code}`
              : `${selectedProposal.code} 일정으로 반영하기`
            : isEn
            ? "Apply Alternative"
            : "대안 일정 반영하기"}
        </button>
      </div>
    </div>
  );
}

function ItineraryContent() {
  const searchParams = useSearchParams();
  const {
    itineraries,
    activeItinerary,
    selectItinerary,
    addAndActivateItinerary,
    deleteItinerary,
    applyProposal,
    revertToOriginal,
    routingNotice,
    clearRoutingNotice,
  } = useFactGuard();

  const [mobileView, setMobileView] = useState<"timeline" | "resolve">(
    "timeline"
  );
  const [selectedProposalId, setSelectedProposalId] = useState<string>(
    activeItinerary?.alternatives[0]?.id ?? ""
  );
  const [showNewModal, setShowNewModal] = useState<boolean>(false);

  // Sync ?new=1 query param
  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setShowNewModal(true);
    }
  }, [searchParams]);

  // Reset selected proposal when switching itineraries
  useEffect(() => {
    setSelectedProposalId(
      activeItinerary?.appliedProposalId ??
        activeItinerary?.alternatives[0]?.id ??
        ""
    );
    setMobileView("timeline");
  }, [
    activeItinerary?.id,
    activeItinerary?.appliedProposalId,
    activeItinerary?.alternatives,
  ]);

  const appliedProposal = useMemo(
    () =>
      activeItinerary?.alternatives.find(
        (alt) => alt.id === activeItinerary.appliedProposalId
      ),
    [activeItinerary?.alternatives, activeItinerary?.appliedProposalId]
  );

  // On PC split view, if user wants to compare original vs applied, left column displays current stops (or original snapshot toggle)
  const [showOriginalOnLeft, setShowOriginalOnLeft] = useState(false);

  useEffect(() => {
    setShowOriginalOnLeft(false);
  }, [activeItinerary?.id, activeItinerary?.appliedProposalId]);

  if (!activeItinerary) {
    return (
      <div className="space-y-5">
        <div className="lg:hidden">
          <SegmentedModeTabs active="itinerary" />
        </div>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 text-center space-y-4 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-[#1D4ED8] flex items-center justify-center mx-auto">
            <CalendarCheck2 className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              검증된 여행 일정이 아직 없습니다
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              시간별 방문 코스를 직접 입력하거나 .txt, .pdf, .md 일정표 파일을
              업로드하면 KST 기준 날짜와 Visit Seoul·KASI·ODsay 공식 데이터로
              일정을 검증하고 저장합니다.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-sm font-semibold text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>새 여행 일정 검증하기</span>
            </button>
            <Link
              href="/query"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors"
            >
              <MessageSquareText className="w-4 h-4 text-[#1D4ED8]" />
              <span>장소·운영 실시간 질의</span>
            </Link>
          </div>
        </section>

        <ItineraryInputModal
          open={showNewModal}
          onClose={() => setShowNewModal(false)}
          onVerified={(response) => {
            addAndActivateItinerary(
              response.itinerary,
              "새 여행 일정에 대한 MCP 결정론적 검증이 완료되었습니다."
            );
          }}
        />
      </div>
    );
  }

  const isEn = activeItinerary.lang === "en";

  const displayedTimelineStops =
    showOriginalOnLeft && activeItinerary.originalStopsSnapshot
      ? activeItinerary.originalStopsSnapshot
      : activeItinerary.stops;

  const handleApplyProposal = () => {
    if (!selectedProposalId) return;
    applyProposal(activeItinerary.id, selectedProposalId);
    setMobileView("timeline");
  };

  const handleKeepOriginal = () => {
    if (activeItinerary.appliedProposalId) {
      revertToOriginal(activeItinerary.id);
    }
    setMobileView("timeline");
  };

  return (
    <div className="space-y-5">
      {/* Auto-Routed Intent Banner */}
      {routingNotice && (
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{routingNotice}</span>
          </div>
          <button
            type="button"
            onClick={clearRoutingNotice}
            className="text-slate-400 hover:text-slate-700 p-1"
            aria-label="안내 닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Mobile Top Controls (< 1024px) */}
      <div className="lg:hidden space-y-3">
        {mobileView === "timeline" ? (
          <SegmentedModeTabs active="itinerary" />
        ) : (
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMobileView("timeline")}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>타임라인으로 돌아가기</span>
            </button>
            <span className="text-xs font-medium text-slate-500">
              MCP 대안 비교
            </span>
          </div>
        )}
      </div>

      {/* Header Summary Bar (Shared Desktop & Mobile Timeline) */}
      <header
        className={`bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs ${
          mobileView === "resolve" ? "hidden lg:block" : "block"
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8]">
                <Calendar className="w-3.5 h-3.5" />
                {activeItinerary.date.replace(/-/g, ".")} (
                {activeItinerary.dayOfWeekLabel})
              </span>
              <span className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <MapPin className="w-3.5 h-3.5" />
                {activeItinerary.region}
              </span>
              {activeItinerary.conflictCount > 0 ? (
                <StatusBadge
                  status="CAUTION"
                  label={
                    isEn
                      ? `${activeItinerary.conflictCount} Conflict${
                          activeItinerary.conflictCount > 1 ? "s" : ""
                        }`
                      : `충돌 ${activeItinerary.conflictCount}건`
                  }
                  size="sm"
                />
              ) : (
                <StatusBadge
                  status="OPEN"
                  label={isEn ? "Verified" : "검증 완료"}
                  size="sm"
                />
              )}
            </div>

            <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-1.5 tracking-tight">
              {activeItinerary.title}
            </h1>

            {activeItinerary.pipelineMeta && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                {activeItinerary.pipelineMeta.fileName && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-medium">
                    {isEn ? "File:" : "파일:"}{" "}
                    {activeItinerary.pipelineMeta.fileName}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-[#1D4ED8] font-medium">
                  {isEn
                    ? `AI Parsed ${activeItinerary.pipelineMeta.parsedStopCount} Stops`
                    : `AI 파싱 ${activeItinerary.pipelineMeta.parsedStopCount}개 경유지`}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-medium">
                  {activeItinerary.pipelineMeta.mcpMode === "live_mcp"
                    ? isEn
                      ? "Live MCP Verified"
                      : "원격 MCP 실시간 검증"
                    : isEn
                    ? "MCP Deterministic Fallback"
                    : "MCP 결정론적 폴백 검증"}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {itineraries.length > 1 && (
              <select
                aria-label="저장된 일정 선택"
                value={activeItinerary.id}
                onChange={(e) => selectItinerary(e.target.value)}
                className="h-9 px-3 rounded-lg border border-slate-300 bg-[#F8FAFC] text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#1D4ED8]"
              >
                {itineraries.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.title}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => deleteItinerary(activeItinerary.id)}
              className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-600 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              title="현재 일정 삭제"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>삭제</span>
            </button>

            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="h-9 px-3.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>새 일정 검증</span>
            </button>
          </div>
        </div>

        {/* Applied Proposal Notice Bar */}
        {appliedProposal && (
          <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? `${appliedProposal.badgeLabel} has been applied.`
                  : `${appliedProposal.badgeLabel} 일정이 반영되어 모든 충돌이 해소되었습니다.`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowOriginalOnLeft((v) => !v)}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline underline-offset-2"
              >
                {showOriginalOnLeft
                  ? isEn
                    ? "View Applied Plan"
                    : "반영된 일정 보기"
                  : isEn
                  ? "Compare Original"
                  : "원본 충돌 일정 비교"}
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => revertToOriginal(activeItinerary.id)}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline"
              >
                {isEn ? "Revert to Original" : "원본으로 되돌리기"}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Responsive Layout: Mobile Toggle View vs PC 12-Col (6 + 6) Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 6 Cols: Original / Verified Timeline */}
        <section
          className={`lg:col-span-6 space-y-4 ${
            mobileView === "resolve" ? "hidden lg:block" : "block"
          }`}
          aria-labelledby="timeline-section-heading"
        >
          <div className="flex items-center justify-between px-1">
            <div>
              <h2
                id="timeline-section-heading"
                className="text-sm sm:text-base font-bold text-slate-900"
              >
                {showOriginalOnLeft
                  ? isEn
                    ? "Original Timeline (Comparison)"
                    : "원본 일정 타임라인 검증 결과 (비교)"
                  : appliedProposal
                  ? isEn
                    ? "Updated Verified Timeline"
                    : "수정 반영된 일정 타임라인"
                  : isEn
                  ? "Verified Itinerary Timeline"
                  : "일정 타임라인 검증 결과"}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isEn
                  ? `${displayedTimelineStops.length} Stops · Visit Seoul / KASI / ODsay Verified`
                  : `경유지 ${displayedTimelineStops.length}곳 · Visit Seoul / KASI / ODsay 검증`}
              </p>
            </div>

            {activeItinerary.conflictCount > 0 && !showOriginalOnLeft && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                <AlertTriangle className="w-3.5 h-3.5" />
                {isEn
                  ? `${activeItinerary.conflictCount} Issue${
                      activeItinerary.conflictCount > 1 ? "s" : ""
                    } to Resolve`
                  : `조치 필요 ${activeItinerary.conflictCount}건`}
              </span>
            )}
          </div>

          <TimelineCardList
            stops={displayedTimelineStops}
            isAppliedView={Boolean(appliedProposal) && !showOriginalOnLeft}
            isEn={isEn}
          />

          {/* Mobile Primary CTA to Switch to Conflict Resolution View */}
          {activeItinerary.alternatives.length > 0 && (
            <div className="lg:hidden pt-2">
              <button
                type="button"
                onClick={() => setMobileView("resolve")}
                className="w-full py-3.5 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 shadow-xs"
              >
                <span>
                  {appliedProposal
                    ? isEn
                      ? "Compare Other Alternatives"
                      : "다른 대안 일정 제안 비교하기"
                    : isEn
                    ? "View Conflict Fixes & Alternatives"
                    : "충돌 일정 자동 수정 및 대안 추천 보기"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>

        {/* Right 6 Cols: MCP Conflict Resolution & Proposals (Split View on PC, Toggled View on Mobile) */}
        <section
          className={`lg:col-span-6 ${
            mobileView === "timeline" ? "hidden lg:block" : "block"
          }`}
          aria-label="MCP 충돌 해결 및 대안 일정 제안"
        >
          <ConflictResolutionPanel
            proposals={activeItinerary.alternatives}
            selectedProposalId={selectedProposalId}
            onSelectProposal={setSelectedProposalId}
            appliedProposalId={activeItinerary.appliedProposalId}
            conflictCount={activeItinerary.conflictCount}
            closedCount={activeItinerary.closedCount}
            cautionCount={activeItinerary.cautionCount}
            onKeepOriginal={handleKeepOriginal}
            onApplySelected={handleApplyProposal}
            onRevertOriginal={() => revertToOriginal(activeItinerary.id)}
            isMobileMode={mobileView === "resolve"}
            isEn={isEn}
          />
        </section>
      </div>

      {/* New Itinerary Verification Modal */}
      <ItineraryInputModal
        open={showNewModal}
        onClose={() => setShowNewModal(false)}
        onVerified={(response) => {
          addAndActivateItinerary(
            response.itinerary,
            "새 여행 일정에 대한 MCP 결정론적 검증이 완료되었습니다."
          );
        }}
      />
    </div>
  );
}

export default function ItineraryPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
          여행 일정 타임라인을 불러오는 중입니다...
        </div>
      }
    >
      <ItineraryContent />
    </Suspense>
  );
}
