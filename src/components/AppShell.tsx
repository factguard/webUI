"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarCheck2,
  Home,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useFactGuard } from "@/context/FactGuardContext";

const NAV_ITEMS = [
  {
    href: "/",
    mobileLabel: "홈",
    desktopLabel: "홈 대시보드",
    icon: Home,
  },
  {
    href: "/query",
    mobileLabel: "장소 질의",
    desktopLabel: "장소·운영 실시간 질의",
    icon: MessageSquareText,
  },
  {
    href: "/itinerary",
    mobileLabel: "일정 검증",
    desktopLabel: "여행 일정 검증",
    icon: CalendarCheck2,
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { mcpSyncedAt, mcpTools, mcpMode, refreshMcpStatus } = useFactGuard();

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col md:flex-row">
      {/* PC Left Fixed Sidebar (>= 768px) */}
      <aside className="hidden md:flex md:flex-col md:w-64 md:fixed md:inset-y-0 md:left-0 bg-white border-r border-slate-200 z-30">
        {/* Brand Header */}
        <div className="px-5 py-6 border-b border-slate-100">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-lg bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <p className="text-[15px] font-bold tracking-tight text-slate-900 leading-tight">
                서울 팩트가드
              </p>
              <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                Seoul FactGuard
              </p>
            </div>
          </Link>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="주 메뉴">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            워크스페이스
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-blue-50 text-[#1D4ED8] font-semibold"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    active ? "text-[#1D4ED8]" : "text-slate-400"
                  }`}
                  strokeWidth={active ? 2.2 : 1.8}
                />
                <span>{item.desktopLabel}</span>
              </Link>
            );
          })}
        </nav>

        {/* PC MCP Real-time Connection Status Panel */}
        <div className="p-4 border-t border-slate-100">
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-semibold text-slate-800">
                  MCP 실시간 연동
                </span>
              </div>
              <button
                type="button"
                onClick={() => void refreshMcpStatus()}
                className="text-slate-400 hover:text-slate-700 p-1 rounded transition-colors"
                title="MCP 동기화 상태 새로고침"
                aria-label="MCP 동기화 상태 새로고침"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2">
              {mcpTools.map((tool) => (
                <div
                  key={tool.id}
                  className="flex items-center justify-between text-[11px]"
                >
                  <span className="text-slate-600 font-medium">{tool.name}</span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    정상
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex items-center justify-between text-[10px] text-slate-500">
              <span>{mcpMode === "live_mcp" ? "Live MCP" : "결정론적 검증"}</span>
              <span>{mcpSyncedAt}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Top Brand Header (< 768px) */}
      <header className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" strokeWidth={2.2} />
          </div>
          <span className="text-[15px] font-bold tracking-tight text-slate-900">
            서울 팩트가드
          </span>
        </Link>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-700">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span>Visit Seoul 동기화</span>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-5 pb-24 md:px-8 md:py-8 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Fixed Navigation Bar (< 768px) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 h-16 px-2 flex items-center justify-around"
        aria-label="하단 내비게이션"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 flex-1 h-full transition-colors ${
                active ? "text-[#1D4ED8]" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon
                className="w-5 h-5"
                strokeWidth={active ? 2.2 : 1.8}
              />
              <span
                className={`text-[11px] leading-none ${
                  active ? "font-bold" : "font-medium"
                }`}
              >
                {item.mobileLabel}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
