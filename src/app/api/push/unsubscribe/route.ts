import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * POST /api/push/unsubscribe
 *
 * Removes a push subscription from the database (e.g., on logout or when the
 * user revokes notification permission). Also removes associated reminders.
 *
 * Body: { endpoint: string }
 */
export async function POST(req: Request) {
  console.log("[/api/push/unsubscribe] POST request received");
  
  let body: unknown;
  try {
    body = await req.json();
    console.log("[/api/push/unsubscribe] Request body parsed");
  } catch (err) {
    console.error("[/api/push/unsubscribe] Failed to parse JSON:", err);
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { endpoint } = body as { endpoint?: string };

  console.log("[/api/push/unsubscribe] Endpoint:", endpoint?.slice(0, 50) + "...");

  if (!endpoint || typeof endpoint !== "string") {
    console.error("[/api/push/unsubscribe] Missing or invalid endpoint");
    return NextResponse.json(
      { error: "Missing or invalid endpoint." },
      { status: 400 },
    );
  }

  try {
    await db.pushSubscription.delete({
      where: { endpoint },
    });
    console.log("[/api/push/unsubscribe] Subscription deleted successfully");
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.warn("[/api/push/unsubscribe] Subscription not found (already deleted):", err);
    // Already deleted — that's fine.
    return NextResponse.json({ ok: true }, { status: 200 });
  }
}
