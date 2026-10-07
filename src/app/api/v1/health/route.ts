import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cache } from "@/lib/cache";

export async function GET() {
  let dbStatus = "connected";

  try {
    await db.$queryRaw`SELECT 1`;
  } catch {
    dbStatus = "disconnected_or_not_started";
  }

  const cacheStatus = cache.status();

  const isHealthy = dbStatus === "connected" || process.env.NODE_ENV !== "production";

  return NextResponse.json(
    {
      status: isHealthy ? "healthy" : "degraded",
      timestamp: new Date().toISOString(),
      services: {
        database: dbStatus,
        cache: cacheStatus,
      },
      version: "0.1.0",
    },
    { status: isHealthy ? 200 : 503 }
  );
}
