import { NextResponse } from "next/server";
import { verifyItineraryViaMcp } from "@/lib/mcp/client";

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
      let extractedFileText = "";

      if (file instanceof File) {
        fileName = file.name;
        const lowerName = file.name.toLowerCase();
        if (
          lowerName.endsWith(".txt") ||
          lowerName.endsWith(".md") ||
          lowerName.endsWith(".csv") ||
          file.type.startsWith("text/")
        ) {
          extractedFileText = await file.text();
        }
      }

      const combinedText = [rawTextInput, extractedFileText]
        .filter(Boolean)
        .join("\n");

      const response = await verifyItineraryViaMcp({
        title: titleInput,
        date: dateInput,
        rawText: combinedText,
        fileName,
      });

      return NextResponse.json(response);
    }

    const body = (await request.json()) as {
      title?: string;
      date?: string;
      rawText?: string;
      fileName?: string;
      stops?: { startTime: string; endTime: string; placeName: string }[];
    };

    const response = await verifyItineraryViaMcp({
      title: body.title,
      date: body.date,
      rawText: body.rawText,
      fileName: body.fileName,
      stops: body.stops,
    });

    return NextResponse.json(response);
  } catch {
    return NextResponse.json(
      { error: "여행 일정 검증 요청을 처리하는 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
