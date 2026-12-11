"use client";

import React from "react";
import Link from "next/link";

interface SegmentedModeTabsProps {
  active: "query" | "itinerary";
}

export function SegmentedModeTabs({ active }: SegmentedModeTabsProps) {
  return (
    <div
      className="grid grid-cols-2 p-1 rounded-xl bg-slate-200/75 border border-slate-200"
      role="tablist"
      aria-label="검증 모드 전환"
    >
      <Link
        href="/query"
        role="tab"
        aria-selected={active === "query"}
        className={`py-2 px-3 rounded-lg text-center text-xs sm:text-sm font-semibold transition-all ${
          active === "query"
            ? "bg-white text-[#1D4ED8] shadow-xs"
            : "text-slate-600 hover:text-slate-900"
        }`}
      >
        장소·운영 질의
      </Link>
      <Link
        href="/itinerary"
        role="tab"
        aria-selected={active === "itinerary"}
        className={`py-2 px-3 rounded-lg text-center text-xs sm:text-sm font-semibold transition-all ${
          active === "itinerary"
            ? "bg-white text-[#1D4ED8] shadow-xs"
            : "text-slate-600 hover:text-slate-900"
        }`}
      >
        여행 일정 검증
      </Link>
    </div>
  );
}
