"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Upload, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatMoney, monthRange } from "@/lib/format";
import type { Transaction } from "@/lib/types";
import { useData } from "@/components/DataProvider";
import TxnRow from "@/components/TxnRow";

export default function TransactionsPage() {
  const supabase = useMemo(() => createClient(), []);
  const { version, bump, categories, accounts, catById, accById, currency } = useData();
  const init = monthRange();
  const [from, setFrom] = useState(init.start);
  const [to, setTo] = useState(init.end);
  const [type, setType] = useState("");
  const [cat, setCat] = useState("");
  const [acc, setAcc] = useState("");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let query = supabase
      .from("transactions")
      .select("*")
      .gte("txn_date", from)
      .lte("txn_date", to)
      .order("txn_date", { ascending: false })
      .order("created_at", { ascending: false });
    if (type) query = query.eq("type", type);
    if (cat) query = query.eq("category_id", cat);
    if (acc) query = query.eq("account_id", acc);
    setLoading(true);
    query.then(({ data }) => {
      setRows((data as Transaction[]) ?? []);
      setLoading(false);
    });
  }, [supabase, version, from, to, type, cat, acc]);

  const filtered = rows.filter((r) => {
    if (!q) return true;
    const s = q.toLowerCase();
    return (
      (r.note ?? "").toLowerCase().includes(s) ||
      (catById(r.category_id)?.name ?? "").toLowerCase().includes(s) ||
      r.tags?.some((t) => t.toLowerCase().includes(s)) ||
      String(r.amount).includes(s)
    );
  });

  const inc = filtered.filter((r) => r.type === "income").reduce((s, r) => s + Number(r.amount), 0);
  const exp = filtered.filter((r) => r.type === "expense").reduce((s, r) => s + Number(r.amount), 0);

  function exportCSV() {
    const head = ["Date", "Type", "Category", "Account", "Amount", "Payment Mode", "Note", "Tags"];
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = filtered.map((r) =>
      [
        r.txn_date,
        r.type,
        catById(r.category_id)?.name ?? "",
        accById(r.account_id)?.name ?? "",
        String(r.amount),
        r.payment_mode ?? "",
        r.note ?? "",
        (r.tags ?? []).join(" "),
      ].map(esc).join(",")
    );
    const blob = new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `expenses_${from}_to_${to}.csv`;
    a.click();
  }

  /** Import CSV with columns: Date, Type, Category, Account, Amount, Payment Mode, Note */
  async function importCSV(file: File) {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean).slice(1);
    const parse = (line: string) =>
      (line.match(/("([^"]|"")*"|[^,]*)(,|$)/g) ?? []).map((c) =>
        c.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"').trim()
      );
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const toInsert = lines
      .map(parse)
      .filter((c) => c[0] && Number(c[4]) > 0)
      .map((c) => {
        const t = c[1]?.toLowerCase() === "income" ? "income" : "expense";
        return {
          user_id: user!.id,
          txn_date: c[0],
          type: t,
          category_id: categories.find((x) => x.name.toLowerCase() === c[2]?.toLowerCase() && x.type === t)?.id ?? null,
          account_id: accounts.find((x) => x.name.toLowerCase() === c[3]?.toLowerCase())?.id ?? null,
          amount: Number(c[4]),
          payment_mode: c[5] || null,
          note: c[6] || null,
        };
      });
    if (!toInsert.length) return alert("No valid rows found.");
    const { error } = await supabase.from("transactions").insert(toInsert);
    if (error) return alert(error.message);
    alert(`Imported ${toInsert.length} transactions`);
    bump();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Transactions</h1>
        <div className="flex gap-2">
          <input ref={fileRef} type="file" accept=".csv" hidden onChange={(e) => e.target.files?.[0] && importCSV(e.target.files[0])} />
          <button onClick={() => fileRef.current?.click()} className="btn-ghost"><Upload size={16} /> Import</button>
          <button onClick={exportCSV} className="btn-ghost"><Download size={16} /> CSV</button>
        </div>
      </div>

      <div className="card p-4 grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="col-span-2 relative">
          <Search size={16} className="absolute left-3 top-2.5 text-muted" />
          <input className="input pl-9" placeholder="Search note, tag, amount…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
        <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
        <select className="input" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
        </select>
        <select className="input md:col-start-6" value={acc} onChange={(e) => setAcc(e.target.value)}>
          <option value="">All accounts</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-3 gap-3 text-sm">
        <div className="card p-3">Income<div className="font-semibold text-emerald-600">{formatMoney(inc, currency)}</div></div>
        <div className="card p-3">Expense<div className="font-semibold text-red-500">{formatMoney(exp, currency)}</div></div>
        <div className="card p-3">Net<div className="font-semibold">{formatMoney(inc - exp, currency)}</div></div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <p className="p-4 text-sm text-muted">Loading…</p>
        ) : filtered.length === 0 ? (
          <p className="p-4 text-sm text-muted">No transactions for these filters.</p>
        ) : (
          <div className="divide-y divide-border">{filtered.map((r) => <TxnRow key={r.id} t={r} />)}</div>
        )}
      </div>
    </div>
  );
}

