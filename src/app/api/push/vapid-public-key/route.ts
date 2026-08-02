import { NextResponse } from "next/server";

/**
 * GET /api/push/vapid-public-key
 *
 * Returns the public VAPID key so the client can create a push subscription.
 * This key is PUBLIC — it's safe to expose. The private key never leaves the
 * server.
 */
export async function GET() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!publicKey) {
    return NextResponse.json(
      { error: "VAPID public key is not configured." },
      { status: 503 },
    );
  }
  return NextResponse.json({ publicKey });
}
