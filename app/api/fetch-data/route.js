import { NextResponse } from "next/server";
import { fetchAllData } from "../../../lib/teltrip";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const debug = searchParams.get("debug");
    const data = await fetchAllData();
    if (debug === "1") {
      return NextResponse.json({ ok: true, count: data.length, sample: data.slice(0, 3) });
    }
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("Teltrip API error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Unknown error" },
      { status: 500 }
    );
  }
}
