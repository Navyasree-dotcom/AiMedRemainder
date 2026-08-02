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
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { endpoint } = body as { endpoint?: string };

  if (!endpoint || typeof endpoint !== "string") {
    return NextResponse.json(
      { error: "Missing or invalid endpoint." },
      { status: 400 },
    );
  }

  try {
    await db.pushSubscription.delete({
      where: { endpoint },
    });
    return NextResponse.json({ ok: true });
  } catch {
    // Already deleted — that's fine.
    return NextResponse.json({ ok: true });
  }
}
