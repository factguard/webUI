"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUp,
  FileText,
  Loader2,
  MessageSquareText,
  Paperclip,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useFactGuard } from "@/context/FactGuardContext";
import { SegmentedModeTabs } from "@/components/SegmentedModeTabs";
import { PlaceVerificationCard } from "@/components/PlaceVerificationCard";
import { classifyIntent } from "@/lib/intent-router";
import {
  ITINERARY_FILE_ACCEPT,
  ITINERARY_UPLOAD_HELPER_TEXT,
  validateItineraryFile,
} from "@/lib/upload-validation";
import type {
  ItineraryErrorResponse,
  ItineraryVerificationResponse,
  PlaceQueryResponse,
} from "@/lib/types";

const QUICK_CHIPS = [
  {
    label: "오늘 궁궐 운영 비교",
    query: "오늘 경복궁과 창덕궁 운영 여부 비교해 줘",
  },
  {
    label: "식당 브레이크타임 조회",
    query: "광화문 국밥과 안국 깡통만두 브레이크타임 조회해 줘",
  },
  {
    label: "야간개장 운영 여부",
    query: "오늘 덕수궁과 경복궁 야간개장 운영 여부 확인해 줘",
  },
  {
    label: "월요일 종로 코스 검증",
    query:
      "월요일 09:30 경복궁 -> 12:00 창덕궁 -> 14:40 광화문 국밥 -> 17:00 청계천 코스 검증해 줘",
  },
];

function renderAiSummaryText(summary: string) {
  return summary.split("\n").map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={lineIdx} className={line.trim() === "" ? "h-2" : ""}>
        {parts.map((part, partIdx) =>
          part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
            <strong key={partIdx} className="font-semibold text-slate-900">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <React.Fragment key={partIdx}>{part}</React.Fragment>
          )
        )}
      </p>
    );
  });
}

export default function QueryPage() {
  const router = useRouter();
  const {
    queryHistory,
    appendQueryResult,
    clearQueryHistory,
    addAndActivateItinerary,
  } = useFactGuard();

  const [inputText, setInputText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorSuggestion, setErrorSuggestion] = useState<string | null>(null);
  const [showManualRedirect, setShowManualRedirect] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (queryHistory.length > 0 || loading) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [queryHistory.length, loading]);

  const handleSelectFile = (picked: File | null) => {
    setErrorMessage(null);
    setErrorSuggestion(null);
    setShowManualRedirect(false);

    if (!picked) {
      setSelectedFile(null);
      return;
    }

    const validation = validateItineraryFile(picked);
    if (!validation.valid) {
      setSelectedFile(null);
      setErrorMessage(validation.error ?? ".txt, .pdf, .md 파일만 지원합니다.");
      setErrorSuggestion(
        "일정표 파일은 .txt, .pdf, .md 확장자(최대 5MB)만 업로드할 수 있습니다."
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setSelectedFile(picked);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    handleSelectFile(dropped);
  };

  const executeQuery = async (rawQuery: string, attachedFile: File | null) => {
    const trimmed = rawQuery.trim();
    if (!trimmed && !attachedFile) return;

    if (attachedFile) {
      const validation = validateItineraryFile(attachedFile);
      if (!validation.valid) {
        setErrorMessage(validation.error ?? ".txt, .pdf, .md 파일만 지원합니다.");
        setErrorSuggestion(null);
        return;
      }
    }

    setLoading(true);
    setErrorMessage(null);
    setErrorSuggestion(null);
    setShowManualRedirect(false);

    try {
      const intentResult = classifyIntent(trimmed, {
        hasAttachment: Boolean(attachedFile),
      });

      if (intentResult.intent === "itinerary_verify") {
        let res: Response;
        if (attachedFile) {
          const formData = new FormData();
          formData.append("file", attachedFile);
          if (trimmed) formData.append("rawText", trimmed);
          if (intentResult.extractedDate) {
            formData.append("date", intentResult.extractedDate);
          }
          res = await fetch("/api/verify/itinerary", {
            method: "POST",
            body: formData,
          });
        } else {
          res = await fetch("/api/verify/itinerary", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              rawText: trimmed,
              date: intentResult.extractedDate,
            }),
          });
        }

        if (!res.ok) {
          const errBody = (await res
            .json()
            .catch(() => null)) as ItineraryErrorResponse | null;
          setErrorMessage(
            errBody?.error ?? "일정 파일 분석 및 MCP 검증에 실패했습니다."
          );
          setErrorSuggestion(errBody?.suggestion ?? null);
          setShowManualRedirect(Boolean(errBody?.allowManualInput));
          return;
        }

        const data = (await res.json()) as ItineraryVerificationResponse;
        addAndActivateItinerary(data.itinerary, intentResult.confidenceReason);
        setInputText("");
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
        router.push("/itinerary");
        return;
      }

      const res = await fetch("/api/verify/place", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: trimmed,
          targetDate: intentResult.extractedDate,
          targetTime: intentResult.extractedTime,
        }),
      });

      if (!res.ok) {
        throw new Error("장소 운영 정보 조회에 실패했습니다.");
      }

      const data = (await res.json()) as PlaceQueryResponse;
      appendQueryResult(data);
      setInputText("");
      setSelectedFile(null);
    } catch {
      setErrorMessage(
        "MCP 검증 서버 응답 처리 중 오류가 발생했습니다. 다시 시도해 주세요."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void executeQuery(inputText, selectedFile);
  };

  const handleChipClick = (chipQuery: string) => {
    setInputText(chipQuery);
    void executeQuery(chipQuery, null);
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col min-h-[calc(100vh-8rem)] md:min-h-[calc(100vh-4rem)]">
      {/* Top Segmented Mode Tab */}
      <div className="mb-4 md:mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="md:hidden">
          <SegmentedModeTabs active="query" />
        </div>

        <div className="hidden md:block">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
            <ShieldCheck className="w-4 h-4" />
            <span>Visit Seoul · KASI 공휴일 결정론적 조회</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            장소·운영 실시간 질의
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            단일 장소 또는 복수 장소 비교 질의를 입력하거나, 일정표(.txt, .pdf, .md)를 첨부해 전체 코스를 검증하세요.
          </p>
        </div>

        <div className="hidden md:block w-72 shrink-0">
          <SegmentedModeTabs active="query" />
        </div>
      </div>

      {/* Conversational Verification Card List (oldest -> newest at bottom) */}
      <div className="flex-1 space-y-6 pb-44 md:pb-8">
        {queryHistory.length === 0 && !loading && (
          <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 text-center space-y-3 shadow-2xs">
            <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 text-[#1D4ED8] flex items-center justify-center mx-auto">
              <MessageSquareText className="w-5 h-5" />
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h2 className="text-base font-bold text-slate-900">
                서울 장소 운영시간·휴무일을 실시간으로 검증하세요
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                아래 입력창에 궁금한 장소와 날짜(KST 기준)를 입력하거나, 일정표
                파일(.txt, .pdf, .md)을 첨부해 전체 코스를 검증할 수 있습니다.
                질의 내역은 사용자가 조회한 항목만 저장됩니다.
              </p>
            </div>
          </div>
        )}

        {queryHistory.length > 0 && (
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-slate-500">
              저장된 질의 내역 {queryHistory.length}건
            </span>
            <button
              type="button"
              onClick={clearQueryHistory}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>기록 비우기</span>
            </button>
          </div>
        )}

        {queryHistory.map((turn) => {
          const isComparison = turn.results.length >= 2;
          const isEn = turn.lang === "en";
          return (
            <section
              key={turn.id}
              className="space-y-3"
              aria-label={isEn ? "Verification Result" : "질의 검증 결과"}
            >
              {/* User Query Bubble */}
              <div className="flex justify-end">
                <div className="max-w-[90%] sm:max-w-[80%] rounded-2xl rounded-tr-sm bg-[#1D4ED8] text-white px-4 py-3 shadow-2xs">
                  <p className="text-sm font-medium leading-relaxed">
                    {turn.query}
                  </p>
                  <div className="mt-1.5 flex items-center justify-end gap-2 text-[10px] text-blue-100">
                    <span>
                      {isEn ? "Date" : "기준일"}{" "}
                      {turn.targetDate.replace(/-/g, ".")}
                    </span>
                    {turn.targetTime && <span>· {turn.targetTime}</span>}
                    <span>· {turn.createdAt}</span>
                  </div>
                </div>
              </div>

              {/* OpenAI Grounded Answer Card (based strictly on MCP facts) */}
              {turn.aiAnswer && (
                <div className="rounded-2xl bg-white border border-blue-200/90 p-4 sm:p-5 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8]">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {isEn ? "AI Fact-Grounded Answer" : "AI 팩트 기반 답변"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[10px] font-semibold text-[#1D4ED8]">
                        {turn.aiAnswer.model}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {isEn ? "Grounded in MCP Data" : "MCP 검증 데이터 근거"}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs sm:text-sm text-slate-800 leading-relaxed space-y-1">
                    {renderAiSummaryText(turn.aiAnswer.summary)}
                  </div>
                </div>
              )}

              {/* Assistant Deterministic Verification Cards */}
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold text-slate-500">
                    {isEn ? "MCP Verified Evidence" : "MCP 공식 검증 근거"}
                    {isComparison
                      ? isEn
                        ? ` (${turn.results.length} places compared)`
                        : ` (${turn.results.length}곳 비교)`
                      : ""}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {isEn
                      ? "No Hallucination · Official Data"
                      : "추측 배제 · 공식 데이터 기반"}
                  </span>
                </div>

                <div
                  className={
                    isComparison
                      ? "grid grid-cols-1 md:grid-cols-2 gap-4"
                      : "grid grid-cols-1 gap-4"
                  }
                >
                  {turn.results.map((result) => (
                    <PlaceVerificationCard key={result.id} result={result} />
                  ))}
                </div>
              </div>
            </section>
          );
        })}

        {loading && (
          <div className="rounded-2xl bg-white border border-blue-200 p-4 flex items-center gap-3 text-sm text-slate-700 shadow-2xs">
            <Loader2 className="w-4 h-4 text-[#1D4ED8] animate-spin shrink-0" />
            <span>
              {selectedFile
                ? "첨부된 일정표에서 텍스트를 추출·AI 파싱하고 원격 MCP + OpenAI로 대안 일정을 검증하고 있습니다..."
                : "MCP 도구(Visit Seoul · KASI · ODsay) 공식 데이터를 조회하고 OpenAI 팩트 기반 답변을 생성하고 있습니다..."}
            </span>
          </div>
        )}

        {errorMessage && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3.5 space-y-1.5">
            <div className="flex items-start gap-2 text-xs sm:text-sm font-semibold text-rose-800">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
            {errorSuggestion && (
              <p className="text-xs text-rose-700 pl-6 leading-relaxed">
                {errorSuggestion}
              </p>
            )}
            {showManualRedirect && (
              <div className="pl-6 pt-1 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => router.push("/itinerary?new=1")}
                  className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                >
                  일정 직접 입력 창 열기
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    textInputRef.current?.focus();
                  }}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 underline"
                >
                  아래 입력창에 바로 입력
                </button>
              </div>
            )}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Unified Input Bar with Drag & Drop (.txt, .pdf, .md only) */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`fixed bottom-16 inset-x-0 z-30 backdrop-blur border-t px-3.5 py-3 transition-colors md:static md:mt-auto md:border md:rounded-2xl md:p-4 md:shadow-xs ${
          isDragging
            ? "bg-blue-50/95 border-[#1D4ED8] md:border-dashed"
            : "bg-white/95 border-slate-200 md:bg-white"
        }`}
      >
        <div className="max-w-4xl mx-auto">
          {isDragging && (
            <div className="mb-2.5 rounded-xl border border-dashed border-[#1D4ED8] bg-white/80 px-3 py-2 text-xs font-semibold text-[#1D4ED8]">
              여기에 일정표 파일(.txt, .pdf, .md)을 놓으면 AI 분석 후 MCP 검증이 준비됩니다.
            </div>
          )}

          {/* Selected Attachment Preview */}
          {selectedFile && (
            <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl bg-blue-50 border border-blue-200 px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                <span className="text-xs font-semibold text-slate-800 truncate">
                  {selectedFile.name}
                </span>
                <span className="text-[11px] text-[#1D4ED8] shrink-0">
                  AI 파싱 · MCP 검증
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleSelectFile(null)}
                className="p-1 rounded text-slate-500 hover:text-slate-800"
                aria-label="첨부 파일 제거"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept={ITINERARY_FILE_ACCEPT}
              className="hidden"
              onChange={(e) => handleSelectFile(e.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-10 h-10 rounded-xl border border-slate-300 bg-[#F8FAFC] hover:bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 transition-colors"
              title="일정표 파일 첨부 (.txt, .pdf, .md)"
              aria-label="일정표 파일 첨부"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <input
              ref={textInputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="장소 운영시간·휴무일 질문 또는 전체 여행 코스 입력"
              className="flex-1 min-w-0 h-10 px-3.5 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8]"
            />

            <button
              type="submit"
              disabled={loading || (!inputText.trim() && !selectedFile)}
              className="w-10 h-10 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white flex items-center justify-center shrink-0 transition-colors disabled:opacity-45"
              aria-label="질의 전송"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowUp className="w-4 h-4" />
              )}
            </button>
          </form>

          {/* Exact Helper Text */}
          <p className="mt-2 text-[11px] text-slate-500 px-1">
            {ITINERARY_UPLOAD_HELPER_TEXT}
          </p>

          {/* Quick Query Example Chips */}
          <div className="mt-2.5 flex items-center gap-2 overflow-x-auto pb-0.5 md:flex-wrap">
            {QUICK_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                disabled={loading}
                onClick={() => handleChipClick(chip.query)}
                className="px-3 py-1.5 rounded-full bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-xs font-medium text-slate-700 hover:text-[#1D4ED8] whitespace-nowrap transition-colors shrink-0"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
