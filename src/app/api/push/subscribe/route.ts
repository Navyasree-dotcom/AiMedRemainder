import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { PushSubscriptionData } from "@/lib/app/web-push";

/**
 * POST /api/push/subscribe
 *
 * Registers or updates a push subscription in the database.
 * Prevents duplicates by using the endpoint as a unique key.
 *
 * Body:
 *   { subscription: PushSubscriptionData, userId?: string, userAgent?: string }
 */
export async function POST(req: Request) {
  console.log("[/api/push/subscribe] POST request received");
  
  let body: unknown;
  try {
    body = await req.json();
    console.log("[/api/push/subscribe] Request body parsed");
  } catch (err) {
    console.error("[/api/push/subscribe] Failed to parse JSON:", err);
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { subscription, userId, userAgent } = body as {
    subscription?: PushSubscriptionData;
    userId?: string;
    userAgent?: string;
  };

  console.log("[/api/push/subscribe] Validating subscription...");
  console.log("[/api/push/subscribe] Endpoint present:", !!subscription?.endpoint);
  console.log("[/api/push/subscribe] p256dh present:", !!subscription?.keys?.p256dh);
  console.log("[/api/push/subscribe] auth present:", !!subscription?.keys?.auth);

  if (!subscription?.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
    console.error("[/api/push/subscribe] Invalid subscription object. Missing required fields.");
    return NextResponse.json(
      { error: "Invalid subscription object. Missing endpoint or keys." },
      { status: 400 },
    );
  }

  console.log("[/api/push/subscribe] Subscription valid. Saving to database...");
  console.log("[/api/push/subscribe] Endpoint:", subscription.endpoint.slice(0, 50) + "...");
  console.log("[/api/push/subscribe] UserId:", userId || "anonymous");

  try {
    const saved = await db.pushSubscription.upsert({
      where: { endpoint: subscription.endpoint },
      create: {
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        userId: userId || null,
        userAgent: userAgent || null,
      },
      update: {
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        userId: userId || null,
        userAgent: userAgent || null,
        updatedAt: new Date(),
      },
    });

    console.log("[/api/push/subscribe] Subscription saved successfully. ID:", saved.id);
    return NextResponse.json({
      ok: true,
      id: saved.id,
      endpoint: saved.endpoint.slice(0, 50) + "...", // partial for debugging
    }, { status: 200 });
  } catch (error) {
    console.error("[/api/push/subscribe] DB error:", error);
    if (error instanceof Error) {
      console.error("[/api/push/subscribe] Error message:", error.message);
      console.error("[/api/push/subscribe] Error stack:", error.stack);
    }
    return NextResponse.json(
      { error: "Failed to save subscription." },
      { status: 500 },
    );
  }
}
