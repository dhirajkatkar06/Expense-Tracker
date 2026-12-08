"use client";

import { useEffect, useMemo, useState } from "react";
import { PiggyBank, Bell, CheckCircle2, Trash2, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatMoney, prettyDate, toISODate, today } from "@/lib/format";
import type { BillReminder, SavingsGoal } from "@/lib/types";
import { useData } from "@/components/DataProvider";

function nextMonthISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const next = new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate()));
  return toISODate(next);
}

export default function GoalsPage() {
  const supabase = useMemo(() => createClient(), []);
  const { currency } = useData();
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [bills, setBills] = useState<BillReminder[]>([]);
  const [reload, setReload] = useState(0);

  // Goal form
  const [gIcon, setGIcon] = useState("📱");
  const [gName, setGName] = useState("");
  const [gTarget, setGTarget] = useState("");
  const [gDate, setGDate] = useState("");
  const [addAmt, setAddAmt] = useState<Record<string, string>>({});

  // Bill form
  const [bTitle, setBTitle] = useState("");
  const [bAmt, setBAmt] = useState("");
  const [bDue, setBDue] = useState(today());
  const [bMonthly, setBMonthly] = useState(true);

  // Daily reminder
  const [dailyOn, setDailyOn] = useState(false);
  const [dailyTime, setDailyTime] = useState("21:00");
  const [notifPerm, setNotifPerm] = useState<string>("default");

  useEffect(() => {
    Promise.all([
      supabase.from("savings_goals").select("*").order("created_at", { ascending: false }),
      supabase.from("bill_reminders").select("*").order("paid").order("due_date"),
    ]).then(([g, b]) => {
      setGoals((g.data as SavingsGoal[]) ?? []);
      setBills((b.data as BillReminder[]) ?? []);
    });
  }, [supabase, reload]);

  useEffect(() => {
    setDailyOn(localStorage.getItem("daily_reminder_on") === "1");
    setDailyTime(localStorage.getItem("daily_reminder_time") || "21:00");
    if (typeof Notification !== "undefined") setNotifPerm(Notification.permission);
  }, []);

  async function uid() {
    return (await supabase.auth.getUser()).data.user!.id;
  }

  async function createGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!gName.trim() || !(Number(gTarget) > 0)) return;
    const { error } = await supabase.from("savings_goals").insert({
      user_id: await uid(),
      icon: gIcon || "🎯",
      name: gName.trim(),
      target_amount: Number(gTarget),
      target_date: gDate || null,
    });
    if (error) return alert(error.message);
    setGName("");
    setGTarget("");
    setGDate("");
    setReload((x) => x + 1);
  }

  async function contribute(g: SavingsGoal, delta: number) {
    if (!(delta > 0)) return;
    const next = Math.min(Number(g.saved_amount) + delta, Number(g.target_amount) * 10);
    await supabase.from("savings_goals").update({ saved_amount: next }).eq("id", g.id);
    setAddAmt((prev) => ({ ...prev, [g.id]: "" }));
    setReload((x) => x + 1);
  }

  async function createBill(e: React.FormEvent) {
    e.preventDefault();
    if (!bTitle.trim() || !(Number(bAmt) > 0)) return;
    const { error } = await supabase.from("bill_reminders").insert({
      user_id: await uid(),
      title: bTitle.trim(),
      amount: Number(bAmt),
      due_date: bDue,
      repeat_monthly: bMonthly,
    });
    if (error) return alert(error.message);
    setBTitle("");
    setBAmt("");
    setReload((x) => x + 1);
  }

  async function markPaid(b: BillReminder) {
    if (b.repeat_monthly) {
      await supabase.from("bill_reminders").update({ due_date: nextMonthISO(b.due_date) }).eq("id", b.id);
    } else {
      await supabase.from("bill_reminders").update({ paid: !b.paid }).eq("id", b.id);
    }
    setReload((x) => x + 1);
  }

  async function del(table: "savings_goals" | "bill_reminders", id: string) {
    if (!confirm("Delete?")) return;
    await supabase.from(table).delete().eq("id", id);
    setReload((x) => x + 1);
  }

  async function toggleDaily(next: boolean) {
    if (next && typeof Notification !== "undefined" && Notification.permission === "default") {
      const p = await Notification.requestPermission();
      setNotifPerm(p);
    }
    setDailyOn(next);
    localStorage.setItem("daily_reminder_on", next ? "1" : "0");
  }

  function updateTime(t: string) {
    setDailyTime(t);
    localStorage.setItem("daily_reminder_time", t);
  }

  function testNotification() {
    if (typeof Notification === "undefined") return alert("Notifications are not supported in this browser.");
    if (Notification.permission !== "granted") {
      Notification.requestPermission().then((p) => {
        setNotifPerm(p);
        if (p === "granted") new Notification("Expense Tracker", { body: "Did you log today's expenses?" });
      });
      return;
    }
    new Notification("Expense Tracker", { body: "Did you log today's expenses?" });
  }

  const t = today();
  const soon = toISODate(new Date(Date.now() + 3 * 86400000));

  return (
    <div className="space-y-8">
      {/* Savings Goals */}
      <section className="space-y-4">
        <h1 className="text-2xl font-bold flex items-center gap-2"><PiggyBank size={24} className="text-emerald-600" /> Savings goals</h1>

        <form onSubmit={createGoal} className="card p-4 grid grid-cols-[4rem_1fr] sm:grid-cols-[4rem_1fr_1fr_auto_auto] gap-2">
          <input className="input text-center" maxLength={4} value={gIcon} onChange={(e) => setGIcon(e.target.value)} />
          <input className="input" placeholder="Goal (e.g. New Phone)" value={gName} onChange={(e) => setGName(e.target.value)} />
          <input className="input" inputMode="decimal" placeholder="Target (₹)" value={gTarget} onChange={(e) => setGTarget(e.target.value)} />
          <input type="date" className="input" value={gDate} onChange={(e) => setGDate(e.target.value)} title="Target date (optional)" />
          <button className="btn-primary col-span-2 sm:col-span-1"><Plus size={16} /> Add goal</button>
        </form>

        {goals.length === 0 ? (
          <p className="card p-4 text-sm text-muted">No savings goals yet. Add one above!</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {goals.map((g) => {
              const saved = Number(g.saved_amount);
              const target = Number(g.target_amount);
              const pct = Math.min(100, Math.round((saved / target) * 100));
              const done = saved >= target;
              return (
                <div key={g.id} className="card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-base">{g.icon} {g.name}</div>
                      {g.target_date && <div className="text-xs text-muted">Target: {prettyDate(g.target_date)}</div>}
                    </div>
                    <button onClick={() => del("savings_goals", g.id)} className="text-muted hover:text-red-500"><Trash2 size={16} /></button>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span>{formatMoney(saved, currency)} saved</span>
                      <span className="font-medium">{pct}% of {formatMoney(target, currency)}</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                      <div className={`h-full ${done ? "bg-emerald-500" : "bg-teal-500"}`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-1 text-xs text-muted">
                      {done ? "🎉 Goal reached!" : `${formatMoney(target - saved, currency)} to go`}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button type="button" onClick={() => contribute(g, 500)} className="btn-ghost text-xs px-2.5 py-1.5">+500</button>
                    <button type="button" onClick={() => contribute(g, 1000)} className="btn-ghost text-xs px-2.5 py-1.5">+1000</button>
                    <input
                      className="input text-xs py-1"
                      inputMode="decimal"
                      placeholder="Custom"
                      value={addAmt[g.id] ?? ""}
                      onChange={(e) => setAddAmt((p) => ({ ...p, [g.id]: e.target.value }))}
                    />
                    <button
                      type="button"
                      onClick={() => contribute(g, Number(addAmt[g.id]))}
                      className="btn-primary text-xs px-3 py-1.5"
                    >
                      Add
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bill Reminders */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold flex items-center gap-2"><Bell size={20} className="text-amber-500" /> Bill reminders</h2>

        <form onSubmit={createBill} className="card p-4 grid grid-cols-2 sm:grid-cols-[1fr_1fr_auto_auto_auto] gap-2 items-center">
          <input className="input col-span-2 sm:col-span-1" placeholder="Bill (e.g. Wi-Fi, Electricity)" value={bTitle} onChange={(e) => setBTitle(e.target.value)} />
          <input className="input" inputMode="decimal" placeholder="Amount (₹)" value={bAmt} onChange={(e) => setBAmt(e.target.value)} />
          <input type="date" className="input" value={bDue} onChange={(e) => setBDue(e.target.value)} />
          <label className="flex items-center gap-2 text-xs px-2 cursor-pointer">
            <input type="checkbox" checked={bMonthly} onChange={(e) => setBMonthly(e.target.checked)} /> Monthly
          </label>
          <button className="btn-primary col-span-2 sm:col-span-1"><Plus size={16} /> Add bill</button>
        </form>

        <div className="card divide-y divide-border">
          {bills.length === 0 && <p className="p-4 text-sm text-muted">No bill reminders yet.</p>}
          {bills.map((b) => {
            const overdue = !b.paid && b.due_date < t;
            const dueSoon = !b.paid && !overdue && b.due_date <= soon;
            return (
              <div key={b.id} className={`flex items-center gap-3 p-4 text-sm ${b.paid ? "opacity-50" : ""}`}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`font-medium ${b.paid ? "line-through" : ""}`}>{b.title}</span>
                    {overdue && <span className="rounded-full bg-red-500/15 text-red-600 px-2 py-0.5 text-[11px] font-medium">Overdue</span>}
                    {dueSoon && <span className="rounded-full bg-amber-500/15 text-amber-600 px-2 py-0.5 text-[11px] font-medium">Due soon</span>}
                    {b.repeat_monthly && <span className="rounded-full bg-black/5 dark:bg-white/10 px-2 py-0.5 text-[11px] text-muted">Monthly</span>}
                  </div>
                  <div className="text-xs text-muted">Due {prettyDate(b.due_date)}</div>
                </div>
                <span className="font-semibold">{formatMoney(Number(b.amount), currency)}</span>
                <button onClick={() => markPaid(b)} className="btn-ghost text-xs px-2.5 py-1.5">
                  <CheckCircle2 size={14} className="text-emerald-600" /> {b.repeat_monthly ? "Paid (next mo)" : b.paid ? "Undo" : "Mark paid"}
                </button>
                <button onClick={() => del("bill_reminders", b.id)} className="text-muted hover:text-red-500"><Trash2 size={16} /></button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Daily Expense Reminder */}
      <section className="card p-5 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold">Daily &ldquo;Did you log today?&rdquo; reminder</h2>
            <p className="text-xs text-muted">
              Shows a reminder in the app (and a browser notification if allowed) if you haven&apos;t logged anything after your chosen time.
            </p>
          </div>
          <input
            type="checkbox"
            className="h-5 w-5 accent-emerald-600 cursor-pointer"
            checked={dailyOn}
            onChange={(e) => toggleDaily(e.target.checked)}
          />
        </div>
        {dailyOn && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="text-xs text-muted">Remind after:</label>
            <input type="time" className="input w-auto" value={dailyTime} onChange={(e) => updateTime(e.target.value)} />
            <button type="button" onClick={testNotification} className="btn-ghost text-xs">Test notification</button>
            {notifPerm === "denied" && (
              <span className="text-xs text-red-500">Browser notifications are blocked; in-app reminder will still show.</span>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

