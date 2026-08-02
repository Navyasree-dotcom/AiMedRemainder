import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { computeNextFireTime } from "@/lib/app/web-push";

/**
 * POST /api/push/reminders
 *
 * Syncs the client's medicine schedule to the server so push notifications can
 * be scheduled server-side (independent of whether the app is open).
 *
 * This endpoint replaces ALL existing reminders for the given subscription
 * endpoint with the new set (full sync strategy — simpler than diffing).
 *
 * Body:
 *   {
 *     endpoint: string,
 *     reminders: [{
 *       medicineId: string,
 *       medicineName: string,
 *       dosage: string,
 *       type: string,
 *       time: string,          // HH:MM
 *       frequency: "daily" | "weekly" | "monthly" | "once",
 *       dayOfWeek?: number,
 *       dayOfMonth?: number,
 *       specificDate?: string  // YYYY-MM-DD
 *     }]
 *   }
 */

interface ReminderInput {
  medicineId: string;
  medicineName: string;
  dosage: string;
  type: string;
  time: string;
  frequency: string;
  dayOfWeek?: number | null;
  dayOfMonth?: number | null;
  specificDate?: string | null;
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { endpoint, reminders } = body as {
    endpoint?: string;
    reminders?: ReminderInput[];
  };

  if (!endpoint || typeof endpoint !== "string") {
    return NextResponse.json({ error: "Missing endpoint." }, { status: 400 });
  }

  if (!Array.isArray(reminders)) {
    return NextResponse.json({ error: "reminders must be an array." }, { status: 400 });
  }

  // Verify the subscription exists.
  const subscription = await db.pushSubscription.findUnique({
    where: { endpoint },
  });

  if (!subscription) {
    return NextResponse.json(
      { error: "Subscription not found. Please subscribe first." },
      { status: 404 },
    );
  }

  // Validate each reminder.
  for (const [i, r] of reminders.entries()) {
    if (!r.medicineId || !r.medicineName || !r.time || !r.frequency) {
      return NextResponse.json(
        { error: `Reminder ${i} is missing required fields.` },
        { status: 400 },
      );
    }
    if (!/^\d{2}:\d{2}$/.test(r.time)) {
      return NextResponse.json(
        { error: `Reminder ${i} has invalid time format (expected HH:MM).` },
        { status: 400 },
      );
    }
  }

  try {
    // Delete all existing reminders for this subscription (full sync).
    await db.reminder.deleteMany({
      where: { subscriptionEndpoint: endpoint },
    });

    // Create new reminders with computed nextFireAt.
    if (reminders.length > 0) {
      await db.reminder.createMany({
        data: reminders.map((r) => ({
          medicineId: r.medicineId,
          medicineName: r.medicineName,
          dosage: r.dosage || "",
          type: r.type || "Tablet",
          time: r.time,
          frequency: r.frequency,
          dayOfWeek: r.dayOfWeek ?? null,
          dayOfMonth: r.dayOfMonth ?? null,
          specificDate: r.specificDate ?? null,
          subscriptionEndpoint: endpoint,
          nextFireAt: computeNextFireTime(
            r.time,
            r.frequency,
            r.dayOfWeek,
            r.dayOfMonth,
            r.specificDate,
          ),
          isActive: true,
        })),
      });
    }

    return NextResponse.json({
      ok: true,
      synced: reminders.length,
      endpoint: endpoint.slice(0, 50) + "...",
    });
  } catch (error) {
    console.error("[/api/push/reminders] DB error:", error);
    return NextResponse.json(
      { error: "Failed to sync reminders." },
      { status: 500 },
    );
  }
}
