import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { syncUser } from "@/lib/google-sheets";

/** "Export now": sync one or more months for the logged-in user. */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false, error: "Not signed in" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const months: string[] = Array.isArray(body.months)
    ? body.months.filter((m: unknown) => typeof m === "string" && /^\d{4}-\d{2}$/.test(m)).slice(0, 24)
    : [];
  if (!months.length) {
    const d = new Date();
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }

  const result = await syncUser(createAdminClient(), user.id, months);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}

