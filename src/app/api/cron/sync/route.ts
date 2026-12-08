import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { istDate, syncUser } from "@/lib/google-sheets";

export const maxDuration = 60;

/**
 * Scheduled job (run once a day at ~00:00 IST, i.e. 18:30 UTC).
 *  1. Adds due recurring transactions.
 *  2. Daily-sync users: exports yesterday's month (and today's if it changed).
 *  3. Monthly-sync users: on the 1st, exports the month that just ended.
 *
 * Protected by CRON_SECRET (Vercel Cron sends it automatically as a Bearer token;
 * GitHub Actions / cron-job.org can send the same header).
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: recurringCreated } = await admin.rpc("process_recurring");

  const todayIST = istDate(0);
  const yesterdayIST = istDate(-1);
  const isFirstOfMonth = todayIST.endsWith("-01");

  const { data: users } = await admin.from("sheet_settings").select("user_id,sync_mode").neq("sync_mode", "off");

  const results: { user: string; ok: boolean; error?: string }[] = [];
  for (const u of users ?? []) {
    let months: string[] = [];
    if (u.sync_mode === "daily") months = [yesterdayIST.slice(0, 7), todayIST.slice(0, 7)];
    if (u.sync_mode === "monthly" && isFirstOfMonth) months = [yesterdayIST.slice(0, 7)];
    if (!months.length) continue;

    const r = await syncUser(admin, u.user_id, months);
    results.push({ user: u.user_id, ok: r.ok, error: r.ok ? undefined : r.error });
    await new Promise((res) => setTimeout(res, 300)); // stay well under Sheets API rate limits
  }

  return NextResponse.json({ recurringCreated, synced: results.length, results });
}

