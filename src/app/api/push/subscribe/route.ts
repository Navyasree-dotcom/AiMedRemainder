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
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { subscription, userId, userAgent } = body as {
    subscription?: PushSubscriptionData;
    userId?: string;
    userAgent?: string;
  };

  if (!subscription?.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
    return NextResponse.json(
      { error: "Invalid subscription object. Missing endpoint or keys." },
      { status: 400 },
    );
  }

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

    return NextResponse.json({
      ok: true,
      id: saved.id,
      endpoint: saved.endpoint.slice(0, 50) + "...", // partial for debugging
    });
  } catch (error) {
    console.error("[/api/push/subscribe] DB error:", error);
    return NextResponse.json(
      { error: "Failed to save subscription." },
      { status: 500 },
    );
  }
}
