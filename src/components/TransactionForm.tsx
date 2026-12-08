"use client";

import { useState } from "react";
import { X, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { today } from "@/lib/format";
import type { Transaction, TxnType } from "@/lib/types";
import { useData } from "./DataProvider";

const PAYMENT_MODES = ["Cash", "UPI", "Debit Card", "Credit Card", "Net Banking", "Other"];

export default function TransactionForm({
  txn,
  onClose,
  onSaved,
}: {
  txn: Transaction | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { categories, accounts } = useData();
  const [type, setType] = useState<TxnType>(txn?.type ?? "expense");
  const [amount, setAmount] = useState(txn ? String(txn.amount) : "");
  const [categoryId, setCategoryId] = useState(txn?.category_id ?? "");
  const [accountId, setAccountId] = useState(txn?.account_id ?? accounts[0]?.id ?? "");
  const [date, setDate] = useState(txn?.txn_date ?? today());
  const [note, setNote] = useState(txn?.note ?? "");
  const [mode, setMode] = useState(txn?.payment_mode ?? "UPI");
  const [tags, setTags] = useState((txn?.tags ?? []).join(", "));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const cats = categories.filter((c) => c.type === type);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!value || value <= 0) return setError("Enter a valid amount");
    setSaving(true);
    setError("");
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const row = {
      user_id: user!.id,
      type,
      amount: value,
      category_id: categoryId || null,
      account_id: accountId || null,
      txn_date: date,
      note: note.trim() || null,
      payment_mode: mode,
      tags: tags
        .split(",")
        .map((t) => t.trim().replace(/^#/, ""))
        .filter(Boolean),
      updated_at: new Date().toISOString(),
    };
    const res = txn
      ? await supabase.from("transactions").update(row).eq("id", txn.id)
      : await supabase.from("transactions").insert(row);
    setSaving(false);
    if (res.error) return setError(res.error.message);
    onSaved();
  }

  async function remove() {
    if (!txn || !confirm("Delete this transaction?")) return;
    const supabase = createClient();
    const { error } = await supabase.from("transactions").delete().eq("id", txn.id);
    if (error) return setError(error.message);
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" onClick={onClose}>
      <form
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="card w-full sm:max-w-md rounded-b-none sm:rounded-2xl p-5 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">{txn ? "Edit" : "Add"} transaction</h2>
          <button type="button" onClick={onClose} className="p-1 text-muted"><X size={20} /></button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-4 rounded-xl bg-black/5 dark:bg-white/5 p-1">
          {(["expense", "income"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setType(t);
                setCategoryId("");
              }}
              className={`rounded-lg py-2 text-sm font-medium capitalize ${
                type === t ? (t === "expense" ? "bg-red-500 text-white" : "bg-emerald-600 text-white") : ""
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <label className="label">Amount (₹)</label>
        <input
          autoFocus
          inputMode="decimal"
          className="input text-2xl font-semibold mb-3"
          placeholder="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
        />

        <label className="label">Category</label>
        <div className="grid grid-cols-4 gap-2 mb-3">
          {cats.map((c) => (
            <button
              type="button"
              key={c.id}
              onClick={() => setCategoryId(c.id)}
              className={`rounded-xl border p-2 text-center text-[11px] leading-tight ${
                categoryId === c.id ? "border-emerald-500 ring-2 ring-emerald-500/40" : "border-border"
              }`}
            >
              <div className="text-xl">{c.icon}</div>
              <div className="truncate">{c.name}</div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <label className="label">Date</label>
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="label">Account</label>
            <select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">—</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
        </div>

        <label className="label">Payment mode</label>
        <select className="input mb-3" value={mode} onChange={(e) => setMode(e.target.value)}>
          {PAYMENT_MODES.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>

        <label className="label">Note</label>
        <input className="input mb-3" placeholder="e.g. Lunch with team" value={note} onChange={(e) => setNote(e.target.value)} />

        <label className="label">Tags (comma separated)</label>
        <input className="input mb-4" placeholder="trip-goa, office" value={tags} onChange={(e) => setTags(e.target.value)} />

        {error && <p className="mb-3 text-sm text-red-500">{error}</p>}

        <div className="flex gap-2">
          {txn && (
            <button type="button" onClick={remove} className="btn-danger"><Trash2 size={16} /></button>
          )}
          <button disabled={saving} className="btn-primary flex-1 py-3">
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}

