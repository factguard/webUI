"use client";

import React from "react";
import {
  Calendar,
  Clock,
  Info,
  MapPin,
  Moon,
  Navigation,
  ShieldCheck,
} from "lucide-react";
import type { PlaceVerificationResult } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

interface PlaceVerificationCardProps {
  result: PlaceVerificationResult;
}

export function PlaceVerificationCard({ result }: PlaceVerificationCardProps) {
  const isEn = result.lang === "en";
  const borderAccent =
    result.status === "CLOSED"
      ? "border-rose-200"
      : result.status === "CAUTION"
      ? "border-amber-200"
      : "border-slate-200";

  return (
    <article
      className={`bg-white rounded-2xl border ${borderAccent} p-4 sm:p-5 flex flex-col justify-between shadow-2xs`}
    >
      <div>
        {/* Header Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <span>{result.category}</span>
              <span aria-hidden="true">·</span>
              <span>{result.district}</span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-0.5 tracking-tight">
              {result.placeName}
            </h3>
          </div>
          <StatusBadge
            status={result.status}
            label={result.statusLabel}
            size="md"
          />
        </div>

        {/* Deterministic Reason Box */}
        <div
          className={`mt-3.5 rounded-xl px-3.5 py-2.5 text-xs leading-relaxed border ${
            result.status === "CLOSED"
              ? "bg-rose-50/70 border-rose-200/80 text-rose-900"
              : result.status === "CAUTION"
              ? "bg-amber-50/70 border-amber-200/80 text-amber-900"
              : "bg-emerald-50/60 border-emerald-200/80 text-emerald-900"
          }`}
        >
          <p className="font-medium">{result.reason}</p>
        </div>

        {/* Structured Operational Facts */}
        <dl className="mt-4 space-y-2 text-xs">
          <div className="flex items-start gap-2.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
            <dt className="text-slate-500 w-20 shrink-0">
              {isEn ? "Date" : "검증 기준일"}
            </dt>
            <dd className="text-slate-800 font-medium">
              {result.queryDate.replace(/-/g, ".")} ({result.dayOfWeekLabel})
              {result.queryTime ? ` · ${result.queryTime}` : ""}
              {result.isPublicHoliday && result.publicHolidayName
                ? isEn
                  ? ` · Holiday (${result.publicHolidayName})`
                  : ` · 공휴일(${result.publicHolidayName})`
                : ""}
            </dd>
          </div>

          <div className="flex items-start gap-2.5">
            <Clock className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
            <dt className="text-slate-500 w-20 shrink-0">
              {isEn ? "Hours" : "운영 시간"}
            </dt>
            <dd className="text-slate-800 font-medium">
              {result.operatingHours}
            </dd>
          </div>

          <div className="flex items-start gap-2.5">
            <Info className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
            <dt className="text-slate-500 w-20 shrink-0">
              {isEn ? "Closed" : "정기 휴무"}
            </dt>
            <dd className="text-slate-800 font-medium">{result.closedDays}</dd>
          </div>

          {result.breakTime && (
            <div className="flex items-start gap-2.5">
              <Clock className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
              <dt className="text-slate-500 w-20 shrink-0">
                {isEn ? "Break Time" : "브레이크타임"}
              </dt>
              <dd className="text-amber-800 font-semibold">
                {result.breakTime}
              </dd>
            </div>
          )}

          {result.nightOpeningNote && (
            <div className="flex items-start gap-2.5">
              <Moon className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
              <dt className="text-slate-500 w-20 shrink-0">
                {isEn ? "Night Hours" : "야간 운영"}
              </dt>
              <dd className="text-slate-700">{result.nightOpeningNote}</dd>
            </div>
          )}

          <div className="flex items-start gap-2.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
            <dt className="text-slate-500 w-20 shrink-0">
              {isEn ? "Address" : "주소"}
            </dt>
            <dd className="text-slate-600">{result.address}</dd>
          </div>
        </dl>

        {/* Deterministic Alternatives when CLOSED or CAUTION */}
        {result.status !== "OPEN" && result.alternatives.length > 0 && (
          <div className="mt-4 pt-3.5 border-t border-slate-100">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">
              {isEn ? "Verified Open Alternatives" : "정상 운영 대체 장소 제안"}
            </p>
            <div className="space-y-2">
              {result.alternatives.map((alt) => (
                <div
                  key={alt.id}
                  className="rounded-lg bg-[#F8FAFC] border border-slate-200/80 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {alt.name}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {alt.reason}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8] shrink-0">
                    <Navigation className="w-3 h-3" />
                    {alt.distanceNote}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer Sources */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <ShieldCheck className="w-3.5 h-3.5 text-[#1D4ED8]" />
          <span>{isEn ? "MCP Fact Verified" : "MCP 사실 검증"}</span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {result.sources.map((src) => (
            <span
              key={src}
              className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium"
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
  );
}
