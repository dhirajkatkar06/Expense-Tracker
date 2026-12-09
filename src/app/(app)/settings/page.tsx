"use client";

import { useEffect, useMemo, useState } from "react";
import { Sheet, ExternalLink, RefreshCw, Trash2, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Account, SheetSettings, TxnType } from "@/lib/types";
import { useData } from "@/components/DataProvider";

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD", "CAD", "JPY"];

export default function SettingsPage() {
  const supabase = useMemo(() => createClient(), []);
  const { categories, accounts, reloadMeta, currency } = useData();
  const [sheet, setSheet] = useState<SheetSettings | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [msg, setMsg] = useState("");
  const now = new Date();
  const [exportMonth, setExportMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);

  const [accName, setAccName] = useState("");
  const [accKind, setAccKind] = useState<Account["kind"]>("bank");
  const [accBal, setAccBal] = useState("");

  const [catName, setCatName] = useState("");
  const [catIcon, setCatIcon] = useState("🏷️");
  const [catColor, setCatColor] = useState("#10b981");
  const [catType, setCatType] = useState<TxnType>("expense");

  async function loadSheet() {
    const { data } = await supabase.from("sheet_settings").select("*").maybeSingle();
    setSheet(data as SheetSettings | null);
  }
  useEffect(() => {
    loadSheet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function uid() {
    return (await supabase.auth.getUser()).data.user!.id;
  }

  async function setMode(mode: SheetSettings["sync_mode"]) {
    await supabase.from("sheet_settings").upsert({ user_id: await uid(), sync_mode: mode });
    loadSheet();
  }

  async function exportNow() {
    setSyncing(true);
    setMsg("");
    const res = await fetch("/api/sheets/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ months: [exportMonth] }),
    });
    const json = await res.json().catch(() => ({ ok: false, error: "Unexpected response" }));
    setSyncing(false);
    setMsg(json.ok ? "✅ Exported to Google Sheets" : `❌ ${json.error}`);
    loadSheet();
  }

  async function reconnectGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/settings`,
        scopes: "https://www.googleapis.com/auth/drive.file",
        queryParams: { access_type: "offline", prompt: "consent" },
      },
    });
  }

  async function setCurrency(c: string) {
    await supabase.from("profiles").update({ currency: c }).eq("id", await uid());
    reloadMeta();
  }

  async function addAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!accName.trim()) return;
    await supabase.from("accounts").insert({ user_id: await uid(), name: accName.trim(), kind: accKind, opening_balance: Number(accBal) || 0 });
    setAccName("");
    setAccBal("");
    reloadMeta();
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    await supabase.from("categories").insert({ user_id: await uid(), name: catName.trim(), icon: catIcon || "🏷️", color: catColor, type: catType });
    setCatName("");
    reloadMeta();
  }

  async function del(table: "accounts" | "categories", id: string) {
    if (!confirm("Delete? Existing transactions will keep their amounts but lose this link.")) return;
    await supabase.from(table).delete().eq("id", id);
    reloadMeta();
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Settings</h1>

      {/* Google Sheets */}
      <section className="card p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-green-600 text-white flex items-center justify-center"><Sheet size={20} /></div>
          <div>
            <h2 className="font-semibold">Google Sheets sync</h2>
            <p className="text-xs text-muted">Your data goes into a spreadsheet in your own Google Drive.</p>
          </div>
        </div>

        <div>
          <label className="label">Automatic sync</label>
          <div className="grid grid-cols-3 gap-2">
            {(["off", "daily", "monthly"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`btn border ${sheet?.sync_mode === m ? "border-emerald-500 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400" : "border-border"}`}
              >
                {m === "off" ? "Off" : m === "daily" ? "Daily" : "Monthly"}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">
            Daily: runs every night at midnight (IST). Monthly: on the 1st, exports the previous month.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="label">Export a month now</label>
            <input type="month" className="input" value={exportMonth} onChange={(e) => setExportMonth(e.target.value)} />
          </div>
          <button onClick={exportNow} disabled={syncing} className="btn-primary">
            <RefreshCw size={16} className={syncing ? "animate-spin" : ""} /> {syncing ? "Exporting…" : "Export now"}
          </button>
          {sheet?.spreadsheet_url && (
            <a href={sheet.spreadsheet_url} target="_blank" rel="noreferrer" className="btn-ghost">
              <ExternalLink size={16} /> Open my sheet
            </a>
          )}
          <button type="button" onClick={reconnectGoogle} className="btn-ghost text-xs">
            Reconnect Google
          </button>
        </div>

        {msg && <p className="text-sm">{msg}</p>}
        <div className="text-xs text-muted">
          Last synced: {sheet?.last_synced_at ? new Date(sheet.last_synced_at).toLocaleString("en-IN") : "never"}
        </div>
        {sheet?.last_error && (
          <div className="rounded-xl bg-red-500/10 p-3 text-sm text-red-600">
            {sheet.last_error}
            <button onClick={reconnectGoogle} className="ml-2 underline">Reconnect Google</button>
          </div>
        )}
      </section>

      {/* Currency */}
      <section className="card p-5">
        <h2 className="font-semibold mb-3">Currency</h2>
        <select className="input max-w-xs" value={currency} onChange={(e) => setCurrency(e.target.value)}>
          {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </section>

      {/* Accounts */}
      <section className="card p-5 space-y-3">
        <h2 className="font-semibold">Accounts & wallets</h2>
        <form onSubmit={addAccount} className="grid grid-cols-2 sm:grid-cols-[1fr_auto_auto_auto] gap-2">
          <input className="input col-span-2 sm:col-span-1" placeholder="Name (e.g. HDFC Bank)" value={accName} onChange={(e) => setAccName(e.target.value)} />
          <select className="input" value={accKind} onChange={(e) => setAccKind(e.target.value as Account["kind"])}>
            <option value="cash">Cash</option>
            <option value="bank">Bank</option>
            <option value="upi">UPI</option>
            <option value="card">Card</option>
            <option value="other">Other</option>
          </select>
          <input className="input" inputMode="decimal" placeholder="Opening balance" value={accBal} onChange={(e) => setAccBal(e.target.value)} />
          <button className="btn-primary col-span-2 sm:col-span-1"><Plus size={16} /> Add</button>
        </form>
        <div className="divide-y divide-border">
          {accounts.map((a) => (
            <div key={a.id} className="flex items-center justify-between py-2 text-sm">
              <span>{a.name} <span className="text-xs text-muted uppercase">{a.kind}</span></span>
              <button onClick={() => del("accounts", a.id)} className="text-muted hover:text-red-500"><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="card p-5 space-y-3">
        <h2 className="font-semibold">Categories</h2>
        <form onSubmit={addCategory} className="grid grid-cols-[4rem_1fr] sm:grid-cols-[4rem_1fr_auto_auto_auto] gap-2">
          <input className="input text-center" value={catIcon} onChange={(e) => setCatIcon(e.target.value)} maxLength={4} />
          <input className="input" placeholder="Category name" value={catName} onChange={(e) => setCatName(e.target.value)} />
          <select className="input" value={catType} onChange={(e) => setCatType(e.target.value as TxnType)}>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
          <input type="color" className="input h-10 w-16 p-1" value={catColor} onChange={(e) => setCatColor(e.target.value)} />
          <button className="btn-primary"><Plus size={16} /> Add</button>
        </form>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <span key={c.id} className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-sm" style={{ borderColor: c.color }}>
              {c.icon} {c.name}
              <span className="text-[10px] text-muted uppercase">{c.type}</span>
              <button onClick={() => del("categories", c.id)} className="text-muted hover:text-red-500"><Trash2 size={13} /></button>
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}

