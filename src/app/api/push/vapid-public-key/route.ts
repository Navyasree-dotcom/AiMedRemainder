import { NextResponse } from "next/server";

/**
 * GET /api/push/vapid-public-key
 *
 * Returns the public VAPID key so the client can create a push subscription.
 * This key is PUBLIC — it's safe to expose. The private key never leaves the
 * server.
 */
export async function GET() {
  console.log("[/api/push/vapid-public-key] GET request received");
  
  // Try both NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PUBLIC_KEY
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY;
  
  console.log("[/api/push/vapid-public-key] NEXT_PUBLIC_VAPID_PUBLIC_KEY:", process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ? "SET" : "NOT SET");
  console.log("[/api/push/vapid-public-key] VAPID_PUBLIC_KEY:", process.env.VAPID_PUBLIC_KEY ? "SET" : "NOT SET");
  
  if (!publicKey) {
    console.error("[/api/push/vapid-public-key] VAPID public key is not configured in environment variables");
    return NextResponse.json(
      { error: "VAPID public key is not configured. Set NEXT_PUBLIC_VAPID_PUBLIC_KEY or VAPID_PUBLIC_KEY environment variable." },
      { status: 503 },
    );
  }
  
  console.log("[/api/push/vapid-public-key] Returning VAPID key (length:", publicKey.length, ")");
  return NextResponse.json({ publicKey }, { status: 200 });
}
