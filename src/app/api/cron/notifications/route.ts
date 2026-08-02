import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  sendPushNotification,
  advanceFireTime,
  type NotificationPayload,
} from "@/lib/app/web-push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/cron/notifications
 *
 * Cron job endpoint — called every minute by Vercel Cron.
 * Finds all active reminders whose nextFireAt has passed, sends a push
 * notification for each, then advances the next fire time (or deactivates
 * one-time reminders).
 *
 * Security: protected by the CRON_SECRET env var. The caller must pass it via
 * the `Authorization: Bearer <secret>` header. Vercel Cron does this
 * automatically when configured.
 */

export async function POST(req: Request) {
  // Validate the secret.
  const authHeader = req.headers.get("authorization");
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    console.error("[/api/cron/notifications] CRON_SECRET is not set.");
    return NextResponse.json(
      { error: "Cron secret not configured." },
      { status: 503 },
    );
  }

  if (authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const now = new Date();

  try {
    // Find all due reminders (with their subscription for sending).
    const dueReminders = await db.reminder.findMany({
      where: {
        isActive: true,
        nextFireAt: { lte: now },
      },
      include: {
        subscription: true,
      },
      take: 100, // Process at most 100 per run to avoid timeouts.
    });

    if (dueReminders.length === 0) {
      return NextResponse.json({
        ok: true,
        checked: true,
        sent: 0,
        time: now.toISOString(),
      });
    }

    let sent = 0;
    let failed = 0;

    // Process each due reminder.
    await Promise.all(
      dueReminders.map(async (reminder) => {
        const payload: NotificationPayload = {
          title: "💊 Medicine Reminder",
          body: `Time to take your medicine:\n${reminder.medicineName} ${reminder.dosage}`,
          url: "/",
          tag: `reminder-${reminder.medicineId}-${reminder.id}`,
          actions: [
            { action: "take", title: "✓ Take Now" },
            { action: "snooze", title: "⏰ Snooze 15min" },
            { action: "dismiss", title: "✕ Dismiss" },
          ],
          medicineId: reminder.medicineId,
          scheduledTime: reminder.time,
        };

        const ok = await sendPushNotification(reminder.subscription, payload);

        if (ok) {
          sent++;
        } else {
          failed++;
        }

        // Advance the next fire time (or deactivate one-time reminders).
        const nextFire = advanceFireTime(reminder);

        if (nextFire === null) {
          // One-time reminder — deactivate.
          await db.reminder.update({
            where: { id: reminder.id },
            data: { isActive: false },
          });
        } else {
          await db.reminder.update({
            where: { id: reminder.id },
            data: { nextFireAt: nextFire },
          });
        }
      }),
    );

    return NextResponse.json({
      ok: true,
      checked: true,
      due: dueReminders.length,
      sent,
      failed,
      time: now.toISOString(),
    });
  } catch (error) {
    console.error("[/api/cron/notifications] Error:", error);
    return NextResponse.json(
      { error: "Failed to process notifications." },
      { status: 500 },
    );
  }
}

/** GET handler — health check (does not require auth). */
export async function GET() {
  const count = await db.pushSubscription.count();
  const activeReminders = await db.reminder.count({
    where: { isActive: true },
  });
  const due = await db.reminder.count({
    where: { isActive: true, nextFireAt: { lte: new Date() } },
  });
  return NextResponse.json({
    endpoint: "/api/cron/notifications",
    subscriptions: count,
    activeReminders,
    dueNow: due,
    time: new Date().toISOString(),
  });
}
