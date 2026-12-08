"use client";

import { useEffect, useMemo, useState } from "react";
import { Trash2, Repeat } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatMoney, monthRange, prettyDate, today } from "@/lib/format";
import type { Budget, Recurring, Transaction } from "@/lib/types";
import { useData } from "@/components/DataProvider";

export default function BudgetsPage() {
  const supabase = useMemo(() => createClient(), []);
  const { version, categories, accounts, catById, currency } = useData();
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [spent, setSpent] = useState<Record<string, number>>({});
  const [recurring, setRecurring] = useState<Recurring[]>([]);
  const [reload, setReload] = useState(0);

  // budget form
  const [bCat, setBCat] = useState("");
  const [bAmt, setBAmt] = useState("");

  // recurring form
  const [rAmt, setRAmt] = useState("");
  const [rCat, setRCat] = useState("");
  const [rAcc, setRAcc] = useState("");
  const [rNote, setRNote] = useState("");
  const [rFreq, setRFreq] = useState<Recurring["frequency"]>("monthly");
  const [rNext, setRNext] = useState(today());

  useEffect(() => {
    const { start, end } = monthRange();
    Promise.all([
      supabase.from("budgets").select("*"),
      supabase.from("transactions").select("category_id,amount").eq("type", "expense").gte("txn_date", start).lte("txn_date", end),
      supabase.from("recurring").select("*").order("next_run"),
    ]).then(([b, t, r]) => {
      setBudgets((b.data as Budget[]) ?? []);
      const map: Record<string, number> = {};
      ((t.data as Pick<Transaction, "category_id" | "amount">[]) ?? []).forEach((x) => {
        if (x.category_id) map[x.category_id] = (map[x.category_id] ?? 0) + Number(x.amount);
      });
      setSpent(map);
      setRecurring((r.data as Recurring[]) ?? []);
    });
  }, [supabase, version, reload]);

  async function uid() {
    return (await supabase.auth.getUser()).data.user!.id;
  }

  async function saveBudget(e: React.FormEvent) {
    e.preventDefault();
    if (!bCat || !(Number(bAmt) > 0)) return;
    const { error } = await supabase
      .from("budgets")
      .upsert({ user_id: await uid(), category_id: bCat, limit_amount: Number(bAmt) }, { onConflict: "user_id,category_id" });
    if (error) return alert(error.message);
    setBCat("");
    setBAmt("");
    setReload((x) => x + 1);
  }

  async function saveRecurring(e: React.FormEvent) {
    e.preventDefault();
    if (!(Number(rAmt) > 0)) return;
    const { error } = await supabase.from("recurring").insert({
      user_id: await uid(),
      amount: Number(rAmt),
      category_id: rCat || null,
      account_id: rAcc || null,
      note: rNote || null,
      frequency: rFreq,
      next_run: rNext,
      type: catById(rCat)?.type ?? "expense",
    });
    if (error) return alert(error.message);
    setRAmt("");
    setRNote("");
    setReload((x) => x + 1);
  }

  async function del(table: "budgets" | "recurring", id: string) {
    if (!confirm("Delete?")) return;
    await supabase.from(table).delete().eq("id", id);
    setReload((x) => x + 1);
  }

  async function toggleRecurring(r: Recurring) {
    await supabase.from("recurring").update({ active: !r.active }).eq("id", r.id);
    setReload((x) => x + 1);
  }

  const totalLimit = budgets.reduce((s, b) => s + Number(b.limit_amount), 0);
  const totalSpent = budgets.reduce((s, b) => s + (spent[b.category_id] ?? 0), 0);

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h1 className="text-2xl font-bold">Monthly budgets</h1>

        {budgets.length > 0 && (
          <div className="card p-4">
            <div className="flex justify-between text-sm mb-2">
              <span>Overall</span>
              <span>{formatMoney(totalSpent, currency)} / {formatMoney(totalLimit, currency)}</span>
            </div>
            <Bar pct={(totalSpent / totalLimit) * 100} />
          </div>
        )}

        <form onSubmit={saveBudget} className="card p-4 grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3">
          <select className="input" value={bCat} onChange={(e) => setBCat(e.target.value)}>
            <option value="">Choose category</option>
            {categories.filter((c) => c.type === "expense").map((c) => (
              <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
            ))}
          </select>
          <input className="input" inputMode="decimal" placeholder="Monthly limit (₹)" value={bAmt} onChange={(e) => setBAmt(e.target.value)} />
          <button className="btn-primary">Set budget</button>
        </form>

        <div className="grid sm:grid-cols-2 gap-3">
          {budgets.map((b) => {
            const c = catById(b.category_id);
            const s = spent[b.category_id] ?? 0;
            const pct = (s / Number(b.limit_amount)) * 100;
            return (
              <div key={b.id} className="card p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium">{c?.icon} {c?.name}</span>
                  <button onClick={() => del("budgets", b.id)} className="text-muted hover:text-red-500"><Trash2 size={16} /></button>
                </div>
                <Bar pct={pct} />
                <div className="mt-2 flex justify-between text-xs text-muted">
                  <span>{formatMoney(s, currency)} spent</span>
                  <span>{pct >= 100 ? "Over by " + formatMoney(s - Number(b.limit_amount), currency) : formatMoney(Number(b.limit_amount) - s, currency) + " left"}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold flex items-center gap-2"><Repeat size={20} /> Recurring (rent, EMI, subscriptions)</h2>
        <form onSubmit={saveRecurring} className="card p-4 grid grid-cols-2 md:grid-cols-6 gap-3">
          <input className="input" inputMode="decimal" placeholder="Amount" value={rAmt} onChange={(e) => setRAmt(e.target.value)} />
          <select className="input" value={rCat} onChange={(e) => setRCat(e.target.value)}>
            <option value="">Category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
          </select>
          <select className="input" value={rAcc} onChange={(e) => setRAcc(e.target.value)}>
            <option value="">Account</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <select className="input" value={rFreq} onChange={(e) => setRFreq(e.target.value as Recurring["frequency"])}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
          <input type="date" className="input" value={rNext} onChange={(e) => setRNext(e.target.value)} title="Next date" />
          <input className="input" placeholder="Note (e.g. Netflix)" value={rNote} onChange={(e) => setRNote(e.target.value)} />
          <button className="btn-primary col-span-2 md:col-span-6">Add recurring</button>
        </form>
        <p className="text-xs text-muted">Due items are added automatically every day by the scheduled job.</p>

        <div className="card divide-y divide-border">
          {recurring.length === 0 && <p className="p-4 text-sm text-muted">No recurring transactions.</p>}
          {recurring.map((r) => {
            const c = catById(r.category_id);
            return (
              <div key={r.id} className={`flex items-center gap-3 p-4 text-sm ${r.active ? "" : "opacity-50"}`}>
                <span className="text-lg">{c?.icon ?? "🔁"}</span>
                <div className="flex-1">
                  <div className="font-medium">{r.note || c?.name}</div>
                  <div className="text-xs text-muted capitalize">{r.frequency} · next {prettyDate(r.next_run)}</div>
                </div>
                <span className="font-semibold">{formatMoney(Number(r.amount), currency)}</span>
                <button onClick={() => toggleRecurring(r)} className="btn-ghost text-xs">{r.active ? "Pause" : "Resume"}</button>
                <button onClick={() => del("recurring", r.id)} className="text-muted hover:text-red-500"><Trash2 size={16} /></button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Bar({ pct }: { pct: number }) {
  const color = pct >= 100 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className="h-2.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
      <div className={`h-full ${color}`} style={{ width: `${Math.min(pct, 100)}%` }} />
    </div>
  );
}

