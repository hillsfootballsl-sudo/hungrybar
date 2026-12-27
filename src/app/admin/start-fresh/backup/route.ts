// The backup Start fresh offers before clearing: everything it can clear, as one JSON file. Owner only.
import { NextResponse } from "next/server";
import { staffOrNull } from "@/lib/auth";
import { freshBackup } from "@/lib/freshStart";
import { colomboDateKey } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await staffOrNull(["OWNER"]);
  if (!s) return NextResponse.json({ error: "Owner only" }, { status: 401 });
  const data = await freshBackup();
  return new NextResponse(JSON.stringify(data, null, 1), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="hungry-bar-backup-${colomboDateKey()}.json"`,
      "cache-control": "no-store",
    },
  });
}
