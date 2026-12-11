"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarCheck2,
  ChevronRight,
  Clock,
  FolderKanban,
  MapPin,
  MessageSquareText,
  Plus,
  Route,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useFactGuard } from "@/context/FactGuardContext";
import { StatusBadge } from "@/components/StatusBadge";

export default function HomePage() {
  const router = useRouter();
  const {
    itineraries,
    activeItinerary,
    selectItinerary,
    deleteItinerary,
    queryHistory,
    mcpSyncedAt,
  } = useFactGuard();

  const openCount = activeItinerary
    ? activeItinerary.stops.filter((s) => s.status === "OPEN").length
    : 0;
  const totalTransit = activeItinerary
    ? activeItinerary.stops.reduce(
        (sum, s) => sum + (s.transitFromPrev?.durationMinutes ?? 0),
        0
      )
    : 0;

  const handleOpenItinerary = (id: string) => {
    selectItinerary(id);
    router.push("/itinerary");
  };

  return (
    <div className="space-y-5 lg:space-y-7">
      {/* PC Top Dashboard Header + Quick Action Button Group */}
      <header className="hidden md:flex items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Visit Seoul · KASI · ODsay 실시간 동기화
            </span>
            <span aria-hidden="true">·</span>
            <span>최종 갱신 {mcpSyncedAt}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            서울 여행 팩트 검증 대시보드
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/query"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-sm font-semibold text-slate-800 hover:bg-slate-50 hover:border-slate-400 transition-colors"
          >
            <MessageSquareText className="w-4 h-4 text-[#1D4ED8]" />
            <span>장소·운영 실시간 질의</span>
          </Link>
          <Link
            href="/itinerary?new=1"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-sm font-semibold text-white transition-colors shadow-2xs"
          >
            <Plus className="w-4 h-4" />
            <span>새 일정 검증하기</span>
          </Link>
        </div>
      </header>

      {/* Mobile Quick Action 2-Column Cards (< 768px) */}
      <section className="md:hidden grid grid-cols-2 gap-3" aria-label="빠른 실행">
        <Link
          href="/itinerary?new=1"
          className="rounded-2xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white p-4 flex flex-col justify-between min-h-[126px] transition-colors shadow-xs"
        >
          <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
            <CalendarCheck2 className="w-5 h-5 text-white" strokeWidth={2} />
          </div>
          <div className="mt-4">
            <p className="text-[15px] font-bold leading-snug tracking-tight">
              새 일정 검증하기
            </p>
            <p className="text-[11px] text-blue-100 mt-1">
              휴무·브레이크타임 체크
            </p>
          </div>
        </Link>

        <Link
          href="/query"
          className="rounded-2xl bg-white border border-slate-200 hover:border-slate-300 text-slate-900 p-4 flex flex-col justify-between min-h-[126px] transition-colors shadow-2xs"
        >
          <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center">
            <MessageSquareText
              className="w-5 h-5 text-[#1D4ED8]"
              strokeWidth={2}
            />
          </div>
          <div className="mt-4">
            <p className="text-[15px] font-bold leading-snug tracking-tight text-slate-900">
              장소·운영 실시간 질의
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              궁궐·식당 운영시간 확인
            </p>
          </div>
        </Link>
      </section>

      {/* Main Responsive Grid: Mobile Vertical Stack / PC 12-Col (7 + 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left 7 Columns: Active Travel Itinerary Overview Card or Empty State */}
        <section
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden"
          aria-labelledby="active-itinerary-heading"
        >
          {activeItinerary ? (
            <>
              <div className="p-4 sm:p-6 border-b border-slate-100">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-[#1D4ED8] tracking-tight">
                    내 여행 일정 한눈에 보기
                  </span>
                  {activeItinerary.conflictCount > 0 ? (
                    <StatusBadge
                      status="CAUTION"
                      label={`충돌 ${activeItinerary.conflictCount}건`}
                      size="md"
                    />
                  ) : (
                    <StatusBadge status="OPEN" label="검증 완료" size="md" />
                  )}
                </div>

                <h2
                  id="active-itinerary-heading"
                  className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight"
                >
                  {activeItinerary.title}
                </h2>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {activeItinerary.region}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    경유지 {activeItinerary.stops.length}곳 (정상 {openCount}곳)
                  </span>
                  {totalTransit > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Route className="w-3.5 h-3.5 text-slate-400" />
                      예상 이동 {totalTransit}분
                    </span>
                  )}
                </div>

                {/* PC Quick Metrics Strip */}
                <div className="hidden sm:grid grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-slate-100">
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 px-3 py-2.5">
                    <p className="text-[11px] text-slate-500 font-medium">
                      정상 운영
                    </p>
                    <p className="text-base font-bold text-emerald-700 mt-0.5">
                      {openCount}곳
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 px-3 py-2.5">
                    <p className="text-[11px] text-slate-500 font-medium">
                      휴무일 충돌
                    </p>
                    <p className="text-base font-bold text-rose-700 mt-0.5">
                      {activeItinerary.closedCount}건
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 px-3 py-2.5">
                    <p className="text-[11px] text-slate-500 font-medium">
                      브레이크·시간 주의
                    </p>
                    <p className="text-base font-bold text-amber-700 mt-0.5">
                      {activeItinerary.cautionCount}건
                    </p>
                  </div>
                </div>
              </div>

              {/* Timeline Summary List */}
              <div className="p-4 sm:p-6">
                <ol className="relative space-y-3">
                  {activeItinerary.stops.map((stop, idx) => {
                    const dotColor =
                      stop.status === "OPEN"
                        ? "bg-emerald-500 ring-emerald-100"
                        : stop.status === "CAUTION"
                        ? "bg-amber-500 ring-amber-100"
                        : "bg-rose-500 ring-rose-100";

                    return (
                      <li key={stop.id} className="relative flex gap-3.5">
                        {idx < activeItinerary.stops.length - 1 && (
                          <span
                            aria-hidden="true"
                            className="absolute left-[7px] top-5 bottom-[-16px] w-[2px] bg-slate-200"
                          />
                        )}
                        <span
                          className={`mt-1.5 w-4 h-4 rounded-full ring-4 shrink-0 z-10 ${dotColor}`}
                        />
                        <div
                          className={`flex-1 min-w-0 rounded-xl border p-3 transition-colors ${
                            stop.status === "CLOSED"
                              ? "bg-rose-50/40 border-rose-200/80"
                              : stop.status === "CAUTION"
                              ? "bg-amber-50/40 border-amber-200/80"
                              : "bg-[#F8FAFC] border-slate-200/80"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                                {stop.startTime} - {stop.endTime}
                              </span>
                              <p className="text-sm font-bold text-slate-900 truncate mt-0.5">
                                {stop.placeName}
                              </p>
                            </div>
                            <StatusBadge
                              status={stop.status}
                              label={stop.statusLabel}
                              size="sm"
                            />
                          </div>
                          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                            {stop.reason}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>

                {/* CTA Button */}
                <div className="mt-5">
                  <Link
                    href="/itinerary"
                    className="w-full py-3 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                  >
                    <span>타임라인 상세 및 수정안 보기</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </>
          ) : (
            <div className="p-6 sm:p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-[#1D4ED8] flex items-center justify-center mx-auto">
                <CalendarCheck2 className="w-6 h-6" />
              </div>
              <div className="max-w-md mx-auto space-y-1.5">
                <h2
                  id="active-itinerary-heading"
                  className="text-base sm:text-lg font-bold text-slate-900 tracking-tight"
                >
                  아직 검증된 여행 일정이 없습니다
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                  방문 코스를 직접 입력하거나 일정표 파일(.txt, .pdf, .md)을
                  업로드하면 Visit Seoul·KASI 공휴일·ODsay 경로 기준으로 즉시
                  검증하고 이곳에 저장합니다.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                <Link
                  href="/itinerary?new=1"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-sm font-semibold text-white transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>새 일정 검증하기</span>
                </Link>
                <Link
                  href="/query"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors"
                >
                  <MessageSquareText className="w-4 h-4 text-[#1D4ED8]" />
                  <span>장소 운영시간 질의</span>
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* Right 5 Columns: Saved Itineraries & Recent Place Queries */}
        <div className="lg:col-span-5 space-y-5">
          {/* Saved Itineraries Widget */}
          <section
            className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-5"
            aria-labelledby="saved-itineraries-heading"
          >
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-[#1D4ED8]" />
                <h2
                  id="saved-itineraries-heading"
                  className="text-sm sm:text-base font-bold text-slate-900"
                >
                  저장된 일정
                </h2>
              </div>
              <span className="text-xs font-medium text-slate-500">
                총 {itineraries.length}개
              </span>
            </div>

            {itineraries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-5 text-center space-y-1.5">
                <p className="text-xs font-semibold text-slate-700">
                  저장된 일정이 없습니다
                </p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  사용자가 검증한 여행 일정만 브라우저에 자동 저장됩니다.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {itineraries.map((plan) => {
                  const isSelected = activeItinerary?.id === plan.id;
                  return (
                    <div
                      key={plan.id}
                      className={`rounded-xl border p-3.5 transition-all ${
                        isSelected
                          ? "border-[#1D4ED8] bg-blue-50/30 ring-1 ring-[#1D4ED8]/20"
                          : "border-slate-200 bg-[#F8FAFC] hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => selectItinerary(plan.id)}
                          className="text-left min-w-0 flex-1"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-semibold text-slate-500">
                              {plan.region}
                            </span>
                            {isSelected && (
                              <span className="text-[10px] font-semibold text-[#1D4ED8] bg-blue-100/80 px-1.5 py-0.5 rounded">
                                활성 일정
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-bold text-slate-900 mt-1 leading-snug">
                            {plan.title}
                          </p>
                        </button>

                        {plan.conflictCount > 0 ? (
                          <StatusBadge
                            status="CAUTION"
                            label={`충돌 ${plan.conflictCount}건`}
                            size="sm"
                          />
                        ) : (
                          <StatusBadge status="OPEN" label="검증 완료" size="sm" />
                        )}
                      </div>

                      <div className="mt-2.5 pt-2.5 border-t border-slate-200/70 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="truncate">
                          경유지 {plan.stops.length}곳 · {plan.verifiedAt}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => deleteItinerary(plan.id)}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="저장된 일정 삭제"
                            aria-label="저장된 일정 삭제"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenItinerary(plan.id)}
                            className="inline-flex items-center gap-0.5 font-semibold text-[#1D4ED8] hover:underline"
                          >
                            <span>상세 보기</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recent Place & Operation Query History Widget */}
          <section
            className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-5"
            aria-labelledby="recent-queries-heading"
          >
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
                <h2
                  id="recent-queries-heading"
                  className="text-sm sm:text-base font-bold text-slate-900"
                >
                  최근 장소·운영 질의 내역
                </h2>
              </div>
              {queryHistory.length > 0 && (
                <Link
                  href="/query"
                  className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                >
                  전체 보기
                </Link>
              )}
            </div>

            {queryHistory.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-5 text-center space-y-2">
                <p className="text-xs font-semibold text-slate-700">
                  최근 질의 내역이 없습니다
                </p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  장소 운영시간·휴무일·브레이크타임을 조회하면 이곳에 기록됩니다.
                </p>
                <div className="pt-1">
                  <Link
                    href="/query"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
                  >
                    <span>장소 질의 시작하기</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {[...queryHistory].reverse().slice(0, 3).map((item) => (
                  <Link
                    key={item.id}
                    href="/query"
                    className="block rounded-xl border border-slate-200 bg-[#F8FAFC] hover:border-slate-300 p-3.5 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>기준일 {item.targetDate.replace(/-/g, ".")}</span>
                      <span>{item.createdAt}</span>
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 mt-1 line-clamp-1">
                      {item.query}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {item.results.map((r) => (
                        <div
                          key={r.id}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200 px-2 py-1"
                        >
                          <span className="text-[11px] font-semibold text-slate-800">
                            {r.placeName}
                          </span>
                          <StatusBadge
                            status={r.status}
                            label={r.statusLabel}
                            size="sm"
                            showIcon={false}
                          />
                        </div>
                      ))}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
