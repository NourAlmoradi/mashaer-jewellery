import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { isBespokeAdmin } from "@/lib/bespokeAdmin";
import { MONTHS_TAG } from "@/lib/monthSetup";

/** Admin-only: drops the cached birth months, so the next page is built from the saved ones. */
export async function POST() {
  if (!(await isBespokeAdmin())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  revalidateTag(MONTHS_TAG);
  return NextResponse.json({ ok: true });
}
