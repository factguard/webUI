import { NextResponse } from "next/server";
import { getMcpSystemStatus } from "@/lib/mcp/client";

export async function GET() {
  const status = await getMcpSystemStatus();
  return NextResponse.json(status);
}
