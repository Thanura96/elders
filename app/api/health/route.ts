import { NextResponse } from "next/server";
import { missingProductionEnvironmentVariables } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const missing = missingProductionEnvironmentVariables();
  if (process.env.NODE_ENV === "production" && missing.length) {
    return NextResponse.json({ status: "misconfigured" }, { status: 503 });
  }
  return NextResponse.json({ status: "ok" });
}
