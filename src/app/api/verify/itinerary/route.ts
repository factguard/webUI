import { NextResponse } from "next/server";
import { verifyItineraryViaMcp } from "@/lib/mcp/client";
import { extractTextFromUploadedFile } from "@/lib/parser/file-extractor";
import type { ItineraryErrorResponse, ParsedStopInput } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const rawTextInput = String(formData.get("rawText") ?? "").trim();
      const dateInput = String(formData.get("date") ?? "").trim() || undefined;
      const titleInput = String(formData.get("title") ?? "").trim() || undefined;

      let fileName: string | undefined;
      let fileExtension: ".txt" | ".pdf" | ".md" | undefined;
      let extractedFileText = "";

      if (file instanceof File) {
        const extraction = await extractTextFromUploadedFile(file);
        if (!extraction.ok) {
          const status =
            extraction.errorCode === "INVALID_FILE_TYPE" ||
            extraction.errorCode === "FILE_TOO_LARGE"
              ? 400
              : 422;
          const body: ItineraryErrorResponse = {
            errorCode: extraction.errorCode,
            error: extraction.error,
            suggestion: extraction.suggestion,
            allowManualInput: extraction.allowManualInput,
          };
          return NextResponse.json(body, { status });
        }

        fileName = extraction.fileName;
        fileExtension = extraction.extension;
        extractedFileText = extraction.text;
      }

      const combinedText = [rawTextInput, extractedFileText]
        .filter(Boolean)
        .join("\n");

      if (!combinedText.trim()) {
        const body: ItineraryErrorResponse = {
          errorCode: "NO_STOPS_EXTRACTED",
          error: "분석할 일정 텍스트가 비어 있습니다.",
          suggestion:
            "시간과 장소가 포함된 .txt, .pdf, .md 파일을 첨부하거나 텍스트로 직접 일정을 입력해 주세요.",
          allowManualInput: true,
        };
        return NextResponse.json(body, { status: 400 });
      }

      const response = await verifyItineraryViaMcp({
        title: titleInput,
        date: dateInput,
        rawText: combinedText,
        fileName,
        fileExtension,
      });

      return NextResponse.json(response);
    }

    const body = (await request.json()) as {
      title?: string;
      date?: string;
      rawText?: string;
      fileName?: string;
      stops?: ParsedStopInput[];
    };

    const response = await verifyItineraryViaMcp({
      title: body.title,
      date: body.date,
      rawText: body.rawText,
      fileName: body.fileName,
      stops: body.stops,
    });

    return NextResponse.json(response);
  } catch (err) {
    if (err instanceof Error && err.message === "NO_STOPS_EXTRACTED") {
      const body: ItineraryErrorResponse = {
        errorCode: "NO_STOPS_EXTRACTED",
        error:
          "첨부된 파일 또는 입력 문구에서 방문 시각·장소 일정을 식별하지 못했습니다.",
        suggestion:
          "추측으로 일정을 생성하지 않습니다. '09:30 경복궁', '12:00 창덕궁' 형식으로 일정 텍스트를 직접 입력해 주세요.",
        allowManualInput: true,
      };
      return NextResponse.json(body, { status: 422 });
    }

    const body: ItineraryErrorResponse = {
      errorCode: "INTERNAL_ERROR",
      error: "여행 일정 분석 및 MCP 검증 중 오류가 발생했습니다.",
      suggestion: "잠시 후 다시 시도하거나 일정 텍스트를 직접 입력해 주세요.",
      allowManualInput: true,
    };
    return NextResponse.json(body, { status: 500 });
  }
}
