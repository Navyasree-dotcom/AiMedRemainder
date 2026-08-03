import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/cron/notifications
 *
 * Cron job endpoint — called by Vercel Cron.
 * 
 * Note: Medicine reminders are handled entirely client-side via:
 * - Service Worker for web PWA
 * - Capacitor native notifications for Android
 * This endpoint is kept as a health-check placeholder for future backend integration.
 *
 * Security: protected by CRON_SECRET env var.
 */
export async function POST(req: Request) {
  const authHeader = req.headers.get("authorization");
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    console.error("[/api/cron/notifications] CRON_SECRET is not set.");
    return NextResponse.json(
      { error: "Cron secret not configured." },
      { status: 503 }
    );
  }

  if (authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    console.log("[/api/cron/notifications] Cron job executed. Reminders handled client-side.");
    return NextResponse.json(
      {
        ok: true,
        message: "Cron executed successfully",
        mode: "client-side",
        time: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[/api/cron/notifications] Error:", error);
    return NextResponse.json(
      { error: "Cron job failed" },
      { status: 500 }
    );
  }
}

/**
 * GET handler — health check (does not require auth)
 */
export async function GET() {
  return NextResponse.json({
    status: "healthy",
    endpoint: "/api/cron/notifications",
    mode: "client-side reminders",
    time: new Date().toISOString(),
  });
}
