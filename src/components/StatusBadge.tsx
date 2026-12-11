"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import type { VerificationStatus } from "@/lib/types";

interface StatusBadgeProps {
  status: VerificationStatus;
  label: string;
  size?: "sm" | "md";
  showIcon?: boolean;
}

const STYLE_MAP: Record<VerificationStatus, string> = {
  OPEN: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CAUTION: "bg-amber-50 text-amber-700 border-amber-200",
  CLOSED: "bg-rose-50 text-rose-700 border-rose-200",
};

export function StatusBadge({
  status,
  label,
  size = "sm",
  showIcon = true,
}: StatusBadgeProps) {
  const Icon =
    status === "OPEN"
      ? CheckCircle2
      : status === "CAUTION"
      ? AlertTriangle
      : XCircle;

  const sizeClass =
    size === "sm"
      ? "px-2 py-0.5 text-[11px] gap-1"
      : "px-2.5 py-1 text-xs gap-1.5";

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full border whitespace-nowrap leading-none ${STYLE_MAP[status]} ${sizeClass}`}
    >
      {showIcon && <Icon className={size === "sm" ? "w-3 h-3 shrink-0" : "w-3.5 h-3.5 shrink-0"} />}
      <span>{label}</span>
    </span>
  );
}
