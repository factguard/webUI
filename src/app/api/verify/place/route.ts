import { NextResponse } from "next/server";
import { verifyPlacesViaMcp } from "@/lib/mcp/client";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      query?: string;
      targetDate?: string;
      targetTime?: string;
    };

    const query = body.query?.trim();
    if (!query) {
      return NextResponse.json(
        { error: "질의할 장소 또는 운영 조건을 입력해 주세요." },
        { status: 400 }
      );
    }

    const result = await verifyPlacesViaMcp({
      query,
      targetDate: body.targetDate,
      targetTime: body.targetTime,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "장소 운영 정보 검증 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
