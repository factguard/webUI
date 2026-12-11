"use client";

import React, { useRef, useState } from "react";
import { Calendar, FileText, Loader2, Paperclip, X } from "lucide-react";
import type { ItineraryVerificationResponse } from "@/lib/types";

interface ItineraryInputModalProps {
  open: boolean;
  onClose: () => void;
  onVerified: (response: ItineraryVerificationResponse) => void;
}

const SAMPLE_COURSE = `09:30 - 11:30 경복궁
12:00 - 14:00 창덕궁 및 후원
14:40 - 16:00 광화문 국밥
17:00 - 19:00 청계천 광장`;

export function ItineraryInputModal({
  open,
  onClose,
  onVerified,
}: ItineraryInputModalProps) {
  const [date, setDate] = useState("2026-12-14");
  const [title, setTitle] = useState("");
  const [rawText, setRawText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim() && !file) {
      setError("일정 텍스트를 입력하거나 일정표 파일(PDF/TXT/이미지)을 첨부해 주세요.");
      return;
    }

    setSubmitting(true);
    setError(null);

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
        throw new Error("일정 검증 요청에 실패했습니다.");
      }

      const data = (await res.json()) as ItineraryVerificationResponse;
      onVerified(data);
      setTitle("");
      setRawText("");
      setFile(null);
      onClose();
    } catch {
      setError("일정 검증 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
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
              Visit Seoul · KASI 공휴일 · ODsay 경로 기준 결정론적 검증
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

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="itinerary-raw-text"
                className="text-xs font-semibold text-slate-700"
              >
                시간별 방문 코스 입력
              </label>
              <button
                type="button"
                onClick={() => setRawText(SAMPLE_COURSE)}
                className="text-[11px] font-semibold text-[#1D4ED8] hover:underline"
              >
                예시 코스 채우기
              </button>
            </div>
            <textarea
              id="itinerary-raw-text"
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={"09:30 경복궁\n12:00 창덕궁\n14:40 광화문 국밥\n17:00 청계천"}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] resize-none"
            />
          </div>

          {/* File Attachment */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0] ?? null;
                setFile(picked);
              }}
            />
            <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] px-3.5 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="text-xs text-slate-600 truncate">
                  {file
                    ? file.name
                    : "일정표(PDF/TXT/이미지) 첨부 시 전체 코스 자동 검증"}
                </span>
              </div>
              {file ? (
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="text-xs font-semibold text-rose-600 hover:underline shrink-0"
                >
                  제거
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  파일 첨부
                </button>
              )}
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </p>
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
              <span>{submitting ? "MCP 검증 중..." : "전체 일정 검증하기"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
