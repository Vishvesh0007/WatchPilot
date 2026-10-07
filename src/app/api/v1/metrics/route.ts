import { NextResponse } from "next/server";
import { metrics } from "@/lib/metrics";

export async function GET() {
  const snapshot = metrics.getSnapshot();
  return NextResponse.json(
    {
      status: "ok",
      metrics: snapshot,
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
