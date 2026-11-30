import { NextResponse } from "next/server";
import { generateIndeedXml } from "@/lib/indeedFeed";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const xml = generateIndeedXml();

    return new NextResponse(xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (err: any) {
    console.error("Error generating Indeed XML feed:", err);
    return new NextResponse(
      `<?xml version="1.0" encoding="utf-8"?><error>Internal server error generating feed</error>`,
      {
        status: 500,
        headers: { "Content-Type": "application/xml; charset=utf-8" },
      }
    );
  }
}
