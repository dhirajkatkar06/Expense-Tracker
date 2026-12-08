"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownCircle, ArrowUpCircle, CalendarDays, AlertTriangle, Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatMoney, monthRange, prettyDate, toISODate, today, weekStart } from "@/lib/format";
import type { BillReminder, Budget, Transaction } from "@/lib/types";
import { useData } from "@/components/DataProvider";
import TxnRow from "@/components/TxnRow";

type Lite = Pick<Transaction, "type" | "amount" | "account_id">;

export default function DashboardPage() {
  const supabase = useMemo(() => createClient(), []);
  const { version, accounts, currency, catById, openForm } = useData();
  const [monthTxns, setMonthTxns] = useState<Transaction[]>([]);
  const [allLite, setAllLite] = useState<Lite[]>([]);
  const [recent, setRecent] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [upcomingBills, setUpcomingBills] = useState<BillReminder[]>([]);
  const [showDailyPrompt, setShowDailyPrompt] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { start, end } = monthRange();
    const weekAhead = toISODate(new Date(Date.now() + 7 * 86400000));
    Promise.all([
      supabase.from("transactions").select("*").gte("txn_date", start).lte("txn_date", end),
      supabase.from("transactions").select("type,amount,account_id"),
      supabase.from("transactions").select("*").order("txn_date", { ascending: false }).order("created_at", { ascending: false }).limit(8),
      supabase.from("budgets").select("*"),
      supabase.from("bill_reminders").select("*").eq("paid", false).lte("due_date", weekAhead).order("due_date"),
    ]).then(([m, a, r, b, bills]) => {
      const mData = (m.data as Transaction[]) ?? [];
      setMonthTxns(mData);
      setAllLite((a.data as Lite[]) ?? []);
      setRecent((r.data as Transaction[]) ?? []);
      setBudgets((b.data as Budget[]) ?? []);
      setUpcomingBills((bills.data as BillReminder[]) ?? []);
      setLoading(false);

      // Check daily log reminder
      if (localStorage.getItem("daily_reminder_on") === "1") {
        const target = localStorage.getItem("daily_reminder_time") || "21:00";
        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        const tStr = today();
        const hasToday = mData.some((x) => x.txn_date === tStr);
        if (!hasToday && hhmm >= target) {
          setShowDailyPrompt(true);
          if (typeof Notification !== "undefined" && Notification.permission === "granted" && localStorage.getItem("daily_notified") !== tStr) {
            new Notification("Expense Tracker", { body: "Did you log today's expenses?" });
            localStorage.setItem("daily_notified", tStr);
          }
        } else {
          setShowDailyPrompt(false);
        }
      }
    });
  }, [supabase, version]);

  const t = today();
  const ws = weekStart();
  const sum = (arr: Transaction[], type: string) =>
    arr.filter((x) => x.type === type).reduce((s, x) => s + Number(x.amount), 0);

  const income = sum(monthTxns, "income");
  const expense = sum(monthTxns, "expense");
  const todayExp = sum(monthTxns.filter((x) => x.txn_date === t), "expense");
  const weekExp = sum(monthTxns.filter((x) => x.txn_date >= ws), "expense");

  const balances = accounts.map((a) => {
    const flow = allLite
      .filter((x) => x.account_id === a.id)
      .reduce((s, x) => s + (x.type === "income" ? 1 : -1) * Number(x.amount), 0);
    return { ...a, balance: Number(a.opening_balance) + flow };
  });
  const totalBalance = balances.reduce((s, a) => s + a.balance, 0);

  const alerts = budgets
    .map((b) => {
      const spent = monthTxns
        .filter((x) => x.type === "expense" && x.category_id === b.category_id)
        .reduce((s, x) => s + Number(x.amount), 0);
      return { ...b, spent, pct: (spent / Number(b.limit_amount)) * 100 };
    })
    .filter((b) => b.pct >= 80);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-muted">{new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</p>
      </div>

      <div className="card p-5 bg-gradient-to-br from-emerald-600 to-teal-600 text-white border-0">
        <div className="text-sm opacity-80">Total balance</div>
        <div className="text-3xl font-bold mt-1">{formatMoney(totalBalance, currency)}</div>
        <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div className="flex items-center gap-2"><ArrowUpCircle size={18} /> Income {formatMoney(income, currency)}</div>
          <div className="flex items-center gap-2"><ArrowDownCircle size={18} /> Spent {formatMoney(expense, currency)}</div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          ["Today", todayExp],
          ["This week", weekExp],
          ["This month", expense],
        ].map(([label, val]) => (
          <div key={label as string} className="card p-4">
            <div className="flex items-center gap-1 text-xs text-muted"><CalendarDays size={14} /> {label}</div>
            <div className="mt-1 text-lg font-semibold">{formatMoney(val as number, currency)}</div>
          </div>
        ))}
      </div>

      {showDailyPrompt && (
        <div className="card p-4 border-emerald-500/50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm">
            <Bell size={18} className="text-emerald-600 shrink-0" />
            <span>You haven&apos;t logged any expenses today yet.</span>
          </div>
          <button onClick={() => openForm()} className="btn-primary text-xs px-3 py-1.5 shrink-0">Log now</button>
        </div>
      )}

      {upcomingBills.length > 0 && (
        <div className="card p-4 border-amber-400/60">
          <div className="flex items-center justify-between mb-2">
            <span className="flex items-center gap-2 font-medium text-amber-600"><Bell size={18} /> Upcoming bills</span>
            <Link href="/goals" className="text-xs text-emerald-600">Manage</Link>
          </div>
          <div className="space-y-1 text-sm">
            {upcomingBills.map((b) => (
              <div key={b.id} className="flex justify-between">
                <span>{b.title} <span className={`text-xs ${b.due_date < t ? "text-red-500 font-medium" : "text-muted"}`}>({b.due_date < t ? "overdue · " : ""}{prettyDate(b.due_date)})</span></span>
                <span className="font-medium">{formatMoney(Number(b.amount), currency)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {alerts.length > 0 && (
        <div className="card p-4 border-amber-400/60">
          <div className="flex items-center gap-2 font-medium text-amber-600 mb-2"><AlertTriangle size={18} /> Budget alerts</div>
          {alerts.map((a) => {
            const c = catById(a.category_id);
            return (
              <div key={a.id} className="text-sm">
                {c?.icon} {c?.name}: {formatMoney(a.spent, currency)} of {formatMoney(Number(a.limit_amount), currency)}{" "}
                <b className={a.pct >= 100 ? "text-red-500" : "text-amber-600"}>({Math.round(a.pct)}%)</b>
              </div>
            );
          })}
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-6">
        <div className="card md:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <h2 className="font-semibold">Recent transactions</h2>
            <Link href="/transactions" className="text-sm text-emerald-600">View all</Link>
          </div>
          {loading ? (
            <p className="p-4 text-sm text-muted">Loading…</p>
          ) : recent.length === 0 ? (
            <p className="p-4 text-sm text-muted">No transactions yet. Tap “+” to add your first one.</p>
          ) : (
            <div className="divide-y divide-border">{recent.map((x) => <TxnRow key={x.id} t={x} />)}</div>
          )}
        </div>

        <div className="card p-4">
          <h2 className="font-semibold mb-3">Accounts</h2>
          <div className="space-y-2">
            {balances.map((a) => (
              <div key={a.id} className="flex justify-between text-sm">
                <span>{a.name} <span className="text-xs text-muted uppercase">{a.kind}</span></span>
                <span className={a.balance < 0 ? "text-red-500" : ""}>{formatMoney(a.balance, currency)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

