import { NextResponse } from "next/server";
import { sendPushNotification } from "@/lib/app/web-push";
import { db } from "@/lib/db";

/**
 * POST /api/push/test
 *
 * Sends a test push notification to a specific subscription.
 * Used for debugging and testing the push notification system.
 *
 * Body: { endpoint: string }
 */
export async function POST(req: Request) {
  console.log("[/api/push/test] POST request received");

  let body: unknown;
  try {
    body = await req.json();
    console.log("[/api/push/test] Request body parsed");
  } catch (err) {
    console.error("[/api/push/test] Failed to parse JSON:", err);
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { endpoint } = body as { endpoint?: string };

  console.log("[/api/push/test] Endpoint:", endpoint?.slice(0, 50) + "...");

  if (!endpoint || typeof endpoint !== "string") {
    console.error("[/api/push/test] Missing or invalid endpoint");
    return NextResponse.json(
      { error: "Missing or invalid endpoint." },
      { status: 400 },
    );
  }

  try {
    console.log("[/api/push/test] Fetching subscription from database...");
    const subscription = await db.pushSubscription.findUnique({
      where: { endpoint },
    });

    if (!subscription) {
      console.error("[/api/push/test] Subscription not found in database");
      return NextResponse.json(
        { error: "Subscription not found." },
        { status: 404 },
      );
    }

    console.log("[/api/push/test] Subscription found. Sending test notification...");
    const success = await sendPushNotification(subscription, {
      title: "Test Notification",
      body: "This is a test notification from Dad's Care. If you see this, push notifications are working!",
      tag: "test-notification",
      url: "/",
    });

    if (!success) {
      console.error("[/api/push/test] Failed to send notification");
      return NextResponse.json(
        { error: "Failed to send notification." },
        { status: 500 },
      );
    }

    console.log("[/api/push/test] Test notification sent successfully");
    return NextResponse.json({ ok: true, message: "Test notification sent" }, { status: 200 });
  } catch (err) {
    console.error("[/api/push/test] Error:", err);
    if (err instanceof Error) {
      console.error("[/api/push/test] Error message:", err.message);
      console.error("[/api/push/test] Error stack:", err.stack);
    }
    return NextResponse.json(
      { error: "Failed to send test notification." },
      { status: 500 },
    );
  }
}
