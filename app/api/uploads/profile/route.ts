import { NextRequest, NextResponse } from "next/server";
import { AccessError, requireActiveUser } from "@/lib/access";
import { checkRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { csrfErrorResponse, getClientIdentifier, hasSameOrigin } from "@/lib/security";
import { uploadProfileImage } from "@/lib/uploads";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return csrfErrorResponse();
  try {
    const user = await requireActiveUser();
    const rate = checkRateLimit(`upload:${user.id}:${getClientIdentifier(request)}`, 10, 60 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Too many uploads. Please try again later." }, { status: 429, headers: rateLimitHeaders(rate.retryAfterSeconds) });
    }
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
    const url = await uploadProfileImage(user.id, file);
    return NextResponse.json({ url });
  } catch (error) {
    if (error instanceof AccessError) return NextResponse.json({ error: error.message }, { status: error.status });
    const message = error instanceof Error ? error.message : "Upload failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
