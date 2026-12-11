"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  FileText,
  Loader2,
  Paperclip,
  Upload,
  X,
} from "lucide-react";
import type {
  ItineraryErrorResponse,
  ItineraryVerificationResponse,
} from "@/lib/types";
import {
  ITINERARY_FILE_ACCEPT,
  ITINERARY_UPLOAD_HELPER_TEXT,
  validateItineraryFile,
} from "@/lib/upload-validation";
import { getKstTodayDateString } from "@/lib/kst-time";

interface ItineraryInputModalProps {
  open: boolean;
  onClose: () => void;
  onVerified: (response: ItineraryVerificationResponse) => void;
}

const SAMPLE_COURSE = `09:30 - 11:30 경복궁 (오전 관람)
12:00 - 14:00 창덕궁 및 후원 (후원 사전예약)
14:40 - 16:00 광화문 국밥 (늦은 점심)
17:00 - 19:00 청계천 광장 (야간 산책)`;

export function ItineraryInputModal({
  open,
  onClose,
  onVerified,
}: ItineraryInputModalProps) {
  const [date, setDate] = useState(() => getKstTodayDateString());
  const [title, setTitle] = useState("");
  const [rawText, setRawText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  if (!open) return null;

  const handleSelectFile = (picked: File | null) => {
    setError(null);
    setSuggestion(null);
    if (!picked) {
      setFile(null);
      return;
    }

    const validation = validateItineraryFile(picked);
    if (!validation.valid) {
      setFile(null);
      setError(validation.error ?? ".txt, .pdf, .md 파일만 지원합니다.");
      setSuggestion("지원 확장자(.txt, .pdf, .md, 최대 5MB)를 선택하거나 아래에 텍스트로 직접 입력해 주세요.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setFile(picked);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    handleSelectFile(dropped);
  };

  const handleFocusManualInput = () => {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    textareaRef.current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim() && !file) {
      setError("일정 텍스트를 입력하거나 일정표 파일(.txt, .pdf, .md)을 첨부해 주세요.");
      setSuggestion(null);
      return;
    }

    if (file) {
      const validation = validateItineraryFile(file);
      if (!validation.valid) {
        setError(validation.error ?? ".txt, .pdf, .md 파일만 지원합니다.");
        setSuggestion(null);
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    setSuggestion(null);

    try {
      let res: Response;
      if (file) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("date", date);
        if (title.trim()) formData.append("title", title.trim());
        if (rawText.trim()) formData.append("rawText", rawText.trim());
        res = await fetch("/api/verify/itinerary", {
          method: "POST",
          body: formData,
        });
      } else {
        res = await fetch("/api/verify/itinerary", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            date,
            title: title.trim() || undefined,
            rawText: rawText.trim(),
          }),
        });
      }

      if (!res.ok) {
        const errData = (await res.json().catch(() => null)) as ItineraryErrorResponse | null;
        setError(
          errData?.error ?? "일정 검증 처리 중 오류가 발생했습니다."
        );
        setSuggestion(errData?.suggestion ?? null);
        return;
      }

      const data = (await res.json()) as ItineraryVerificationResponse;
      onVerified(data);
      setTitle("");
      setRawText("");
      setFile(null);
      onClose();
    } catch {
      setError("일정 검증 처리 중 네트워크 오류가 발생했습니다.");
      setSuggestion("잠시 후 다시 시도해 주세요.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-itinerary-title"
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2
              id="new-itinerary-title"
              className="text-base font-bold text-slate-900"
            >
              새 여행 일정 검증하기
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              AI 일정 파싱 → 원격 MCP 검증 → 충돌 해결 및 대안 추천
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="itinerary-date"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                방문 날짜
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="itinerary-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="itinerary-title"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                일정 이름 (선택)
              </label>
              <input
                id="itinerary-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: 서울 종로·광화문 코스"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8]"
              />
            </div>
          </div>

          {/* Drag & Drop File Upload (.txt, .pdf, .md only) */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept={ITINERARY_FILE_ACCEPT}
              className="hidden"
              onChange={(e) => handleSelectFile(e.target.files?.[0] ?? null)}
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-xl border border-dashed px-3.5 py-3 transition-colors ${
                isDragging
                  ? "border-[#1D4ED8] bg-blue-50/70"
                  : file
                  ? "border-blue-300 bg-blue-50/40"
                  : "border-slate-300 bg-[#F8FAFC]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {file ? (
                    <FileText className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                  ) : (
                    <Upload className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-700 truncate">
                      {file ? file.name : ITINERARY_UPLOAD_HELPER_TEXT}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {file
                        ? `${(file.size / 1024).toFixed(1)} KB · AI 파싱 및 MCP 검증 대기`
                        : "파일을 끌어다 놓거나 선택하세요 (.txt, .pdf, .md · 최대 5MB)"}
                    </p>
                  </div>
                </div>

                {file ? (
                  <button
                    type="button"
                    onClick={() => handleSelectFile(null)}
                    className="text-xs font-semibold text-rose-600 hover:underline shrink-0"
                  >
                    제거
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    파일 선택
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="itinerary-raw-text"
                className="text-xs font-semibold text-slate-700"
              >
                시간별 방문 코스 직접 입력
              </label>
              <button
                type="button"
                onClick={() => {
                  setRawText(SAMPLE_COURSE);
                  setError(null);
                  setSuggestion(null);
                }}
                className="text-[11px] font-semibold text-[#1D4ED8] hover:underline"
              >
                예시 코스 채우기
              </button>
            </div>
            <textarea
              ref={textareaRef}
              id="itinerary-raw-text"
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={"09:30 경복궁 (오전 관람)\n12:00 창덕궁\n14:40 광화문 국밥\n17:00 청계천"}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] resize-none"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-3 space-y-1.5">
              <div className="flex items-start gap-2 text-xs font-semibold text-rose-800">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              {suggestion && (
                <p className="text-[11px] text-rose-700 pl-6 leading-relaxed">
                  {suggestion}
                </p>
              )}
              <div className="pl-6 pt-1">
                <button
                  type="button"
                  onClick={handleFocusManualInput}
                  className="text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                >
                  텍스트로 직접 입력하기
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="py-2.5 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-sm font-semibold text-white transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {submitting ? "AI 분석 · MCP 검증 중..." : "전체 일정 검증하기"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
