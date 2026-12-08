"use client";

import { useEffect, useMemo, useState } from "react";
import { Printer } from "lucide-react";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Legend, LineChart, Line, CartesianGrid,
} from "recharts";
import { createClient } from "@/lib/supabase/client";
import { formatMoney, monthLabel, toISODate } from "@/lib/format";
import type { Transaction } from "@/lib/types";
import { useData } from "@/components/DataProvider";

export default function ReportsPage() {
  const supabase = useMemo(() => createClient(), []);
  const { version, catById, currency } = useData();
  const now = new Date();
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [txns, setTxns] = useState<Transaction[]>([]);

  // Load the selected month + previous 5 months
  useEffect(() => {
    const [y, m] = month.split("-").map(Number);
    const start = toISODate(new Date(y, m - 6, 1));
    const end = toISODate(new Date(y, m, 0));
    supabase
      .from("transactions")
      .select("*")
      .gte("txn_date", start)
      .lte("txn_date", end)
      .then(({ data }) => setTxns((data as Transaction[]) ?? []));
  }, [supabase, month, version]);

  const inMonth = txns.filter((t) => t.txn_date.startsWith(month));
  const expenses = inMonth.filter((t) => t.type === "expense");
  const totalExp = expenses.reduce((s, t) => s + Number(t.amount), 0);
  const totalInc = inMonth.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);

  const byCat = Object.values(
    expenses.reduce<Record<string, { name: string; value: number; color: string; icon: string }>>((acc, t) => {
      const c = catById(t.category_id);
      const key = t.category_id ?? "none";
      acc[key] ??= { name: c?.name ?? "Uncategorized", value: 0, color: c?.color ?? "#64748b", icon: c?.icon ?? "📦" };
      acc[key].value += Number(t.amount);
      return acc;
    }, {})
  ).sort((a, b) => b.value - a.value);

  const [y, m] = month.split("-").map(Number);
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(y, m - 6 + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const list = txns.filter((t) => t.txn_date.startsWith(key));
    return {
      name: monthLabel(key),
      Income: list.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount), 0),
      Expense: list.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0),
    };
  });

  const daysInMonth = new Date(y, m, 0).getDate();
  const daily = Array.from({ length: daysInMonth }, (_, i) => {
    const d = `${month}-${String(i + 1).padStart(2, "0")}`;
    return { day: i + 1, Spent: expenses.filter((t) => t.txn_date === d).reduce((s, t) => s + Number(t.amount), 0) };
  });

  const money = (v: unknown) => formatMoney(Number(v), currency);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Reports</h1>
        <div className="flex gap-2">
          <input type="month" className="input w-auto" value={month} onChange={(e) => setMonth(e.target.value)} />
          <button onClick={() => window.print()} className="btn-ghost"><Printer size={16} /> PDF</button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 text-sm">
        <div className="card p-3">Income<div className="font-semibold text-emerald-600">{money(totalInc)}</div></div>
        <div className="card p-3">Expense<div className="font-semibold text-red-500">{money(totalExp)}</div></div>
        <div className="card p-3">Savings<div className="font-semibold">{money(totalInc - totalExp)}</div></div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="card p-4">
          <h2 className="font-semibold mb-2">Spending by category</h2>
          {byCat.length === 0 ? (
            <p className="text-sm text-muted">No expenses this month.</p>
          ) : (
            <>
              <div className="h-64">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={byCat} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>
                      {byCat.map((c) => <Cell key={c.name} fill={c.color} />)}
                    </Pie>
                    <Tooltip formatter={money} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1 text-sm">
                {byCat.map((c) => (
                  <div key={c.name} className="flex justify-between">
                    <span>{c.icon} {c.name}</span>
                    <span>{money(c.value)} <span className="text-muted">({Math.round((c.value / totalExp) * 100)}%)</span></span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="card p-4">
          <h2 className="font-semibold mb-2">Income vs expense (6 months)</h2>
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={monthly}>
                <XAxis dataKey="name" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip formatter={money} />
                <Legend />
                <Bar dataKey="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expense" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card p-4">
        <h2 className="font-semibold mb-2">Daily spending — {monthLabel(month)}</h2>
        <div className="h-64">
          <ResponsiveContainer>
            <LineChart data={daily}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="day" fontSize={11} />
              <YAxis fontSize={11} />
              <Tooltip formatter={money} />
              <Line type="monotone" dataKey="Spent" stroke="#059669" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

