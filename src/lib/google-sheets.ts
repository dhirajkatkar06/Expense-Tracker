import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Google Sheets sync (server-only).
 * Uses the user's stored refresh token + the drive.file scope, so the app can
 * only read/write spreadsheets it created itself.
 *
 * Layout of the user's spreadsheet:
 *   - "Summary" tab: monthly totals for all time + category breakdown of the latest synced month
 *   - one tab per month, e.g. "2026-12": every transaction of that month (rewritten on each sync)
 */

const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";

type Row = (string | number)[];

interface TxnRow {
  txn_date: string;
  type: string;
  amount: number;
  note: string | null;
  payment_mode: string | null;
  tags: string[] | null;
  category_id: string | null;
  account_id: string | null;
}

async function g<T = unknown>(token: string, url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text();
    const err = new Error(`Google API ${res.status}: ${body.slice(0, 300)}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return (await res.json()) as T;
}

export async function getAccessToken(refreshToken: string): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(
      json.error === "invalid_grant"
        ? "Google access expired or was revoked. Sign out and sign in again with Google."
        : `Token error: ${json.error_description ?? json.error}`
    );
  }
  return json.access_token as string;
}

async function createSpreadsheet(token: string, title: string) {
  const ss = await g<{ spreadsheetId: string; spreadsheetUrl: string; sheets: { properties: { sheetId: number } }[] }>(
    token,
    SHEETS,
    { method: "POST", body: JSON.stringify({ properties: { title }, sheets: [{ properties: { title: "Summary" } }] }) }
  );
  return { id: ss.spreadsheetId, url: ss.spreadsheetUrl };
}

async function sheetTitles(token: string, id: string) {
  const meta = await g<{ sheets: { properties: { title: string; sheetId: number } }[] }>(
    token,
    `${SHEETS}/${id}?fields=sheets.properties(title,sheetId)`
  );
  return meta.sheets.map((s) => s.properties);
}

async function ensureTab(token: string, id: string, title: string, existing: { title: string }[]) {
  if (existing.some((s) => s.title === title)) return;
  await g(token, `${SHEETS}/${id}:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({
      requests: [{ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } }],
    }),
  });
  existing.push({ title });
}

async function writeTab(token: string, id: string, title: string, rows: Row[]) {
  const range = encodeURIComponent(`'${title}'`);
  await g(token, `${SHEETS}/${id}/values/${range}:clear`, { method: "POST", body: "{}" });
  await g(token, `${SHEETS}/${id}/values/${range}!A1?valueInputOption=USER_ENTERED`, {
    method: "PUT",
    body: JSON.stringify({ values: rows }),
  });
}

async function boldHeaders(token: string, id: string) {
  const tabs = await sheetTitles(token, id);
  await g(token, `${SHEETS}/${id}:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({
      requests: tabs.map((t) => ({
        repeatCell: {
          range: { sheetId: t.sheetId, startRowIndex: 0, endRowIndex: 1 },
          cell: { userEnteredFormat: { textFormat: { bold: true }, backgroundColor: { red: 0.85, green: 0.95, blue: 0.9 } } },
          fields: "userEnteredFormat(textFormat,backgroundColor)",
        },
      })),
    }),
  });
}

function monthBounds(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const last = new Date(y, m, 0).getDate();
  return { start: `${ym}-01`, end: `${ym}-${String(last).padStart(2, "0")}` };
}

/**
 * Sync the given months (YYYY-MM) for one user into their Google Sheet.
 * `admin` must be a service-role Supabase client.
 */
export async function syncUser(admin: SupabaseClient, userId: string, months: string[]) {
  const [{ data: tok }, { data: settings }, { data: cats }, { data: accs }, { data: profile }] = await Promise.all([
    admin.from("google_tokens").select("refresh_token").eq("user_id", userId).maybeSingle(),
    admin.from("sheet_settings").select("*").eq("user_id", userId).maybeSingle(),
    admin.from("categories").select("id,name").eq("user_id", userId),
    admin.from("accounts").select("id,name").eq("user_id", userId),
    admin.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
  ]);

  try {
    if (!tok?.refresh_token) {
      throw new Error("Google Sheets not connected. Sign out and sign in again with Google to grant access.");
    }
    const token = await getAccessToken(tok.refresh_token);

    // Create the spreadsheet on first sync (or if the user deleted it)
    let id: string | null = settings?.spreadsheet_id ?? null;
    let url: string | null = settings?.spreadsheet_url ?? null;
    let tabs: { title: string; sheetId?: number }[] = [];
    if (id) {
      try {
        tabs = await sheetTitles(token, id);
      } catch (e) {
        const status = (e as { status?: number }).status;
        if (status === 404 || status === 403) id = null;
        else throw e;
      }
    }
    if (!id) {
      const name = profile?.full_name ? ` – ${profile.full_name}` : "";
      const created = await createSpreadsheet(token, `My Expenses${name}`);
      id = created.id;
      url = created.url;
      tabs = [{ title: "Summary" }];
    }

    const catName = new Map((cats ?? []).map((c) => [c.id, c.name]));
    const accName = new Map((accs ?? []).map((a) => [a.id, a.name]));

    // Month tabs
    for (const ym of [...new Set(months)].sort()) {
      const { start, end } = monthBounds(ym);
      const { data } = await admin
        .from("transactions")
        .select("txn_date,type,amount,note,payment_mode,tags,category_id,account_id")
        .eq("user_id", userId)
        .gte("txn_date", start)
        .lte("txn_date", end)
        .order("txn_date");
      const txns = (data as TxnRow[]) ?? [];
      const rows: Row[] = [["Date", "Type", "Category", "Account", "Amount", "Payment Mode", "Note", "Tags"]];
      txns.forEach((t) =>
        rows.push([
          t.txn_date,
          t.type === "income" ? "Income" : "Expense",
          catName.get(t.category_id ?? "") ?? "",
          accName.get(t.account_id ?? "") ?? "",
          t.type === "income" ? Number(t.amount) : -Number(t.amount),
          t.payment_mode ?? "",
          t.note ?? "",
          (t.tags ?? []).map((x) => "#" + x).join(" "),
        ])
      );
      const n = rows.length;
      rows.push([]);
      rows.push(["", "", "", "Total income", `=SUMIF(E2:E${n},">0")`]);
      rows.push(["", "", "", "Total expense", `=-SUMIF(E2:E${n},"<0")`]);
      rows.push(["", "", "", "Net", `=SUM(E2:E${n})`]);

      await ensureTab(token, id, ym, tabs);
      await writeTab(token, id, ym, rows);
    }

    // Summary tab (all-time monthly totals + latest month by category)
    const { data: all } = await admin
      .from("transactions")
      .select("txn_date,type,amount,category_id")
      .eq("user_id", userId);
    const byMonth = new Map<string, { inc: number; exp: number }>();
    (all ?? []).forEach((t) => {
      const k = (t.txn_date as string).slice(0, 7);
      const v = byMonth.get(k) ?? { inc: 0, exp: 0 };
      if (t.type === "income") v.inc += Number(t.amount);
      else v.exp += Number(t.amount);
      byMonth.set(k, v);
    });
    const latest = [...months].sort().at(-1)!;
    const catTotals = new Map<string, number>();
    (all ?? [])
      .filter((t) => t.type === "expense" && (t.txn_date as string).startsWith(latest))
      .forEach((t) => {
        const name = catName.get(t.category_id ?? "") ?? "Uncategorized";
        catTotals.set(name, (catTotals.get(name) ?? 0) + Number(t.amount));
      });

    const summary: Row[] = [["Month", "Income", "Expense", "Savings", "Savings %"]];
    [...byMonth.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .forEach(([m, v]) =>
        summary.push([m, v.inc, v.exp, v.inc - v.exp, v.inc ? `${Math.round(((v.inc - v.exp) / v.inc) * 100)}%` : "—"])
      );
    summary.push([]);
    summary.push([`Spending by category (${latest})`, "Amount"]);
    [...catTotals.entries()].sort((a, b) => b[1] - a[1]).forEach(([n, v]) => summary.push([n, v]));
    summary.push([]);
    summary.push([`Last synced: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`]);

    await ensureTab(token, id, "Summary", tabs);
    await writeTab(token, id, "Summary", summary);
    await boldHeaders(token, id).catch(() => {});

    await admin.from("sheet_settings").upsert({
      user_id: userId,
      spreadsheet_id: id,
      spreadsheet_url: url,
      sync_mode: settings?.sync_mode ?? "off",
      last_synced_at: new Date().toISOString(),
      last_error: null,
    });
    return { ok: true as const, url };
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    const message =
      raw.includes("insufficient") || raw.includes("ACCESS_TOKEN_SCOPE_INSUFFICIENT")
        ? "Google Drive permission was not granted. Click 'Reconnect Google' and check the box for Google Drive access."
        : raw;
    await admin.from("sheet_settings").upsert({
      user_id: userId,
      spreadsheet_id: settings?.spreadsheet_id ?? null,
      spreadsheet_url: settings?.spreadsheet_url ?? null,
      sync_mode: settings?.sync_mode ?? "off",
      last_synced_at: settings?.last_synced_at ?? null,
      last_error: message,
    });
    return { ok: false as const, error: message };
  }
}

/** YYYY-MM-DD in India time (cron runs in UTC). */
export function istDate(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}

