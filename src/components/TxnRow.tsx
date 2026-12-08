"use client";

import { formatMoney, prettyDate } from "@/lib/format";
import type { Transaction } from "@/lib/types";
import { useData } from "./DataProvider";

export default function TxnRow({ t }: { t: Transaction }) {
  const { catById, accById, openForm, currency } = useData();
  const cat = catById(t.category_id);
  const acc = accById(t.account_id);
  return (
    <button
      onClick={() => openForm(t)}
      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-black/5 dark:hover:bg-white/5"
    >
      <div
        className="h-10 w-10 shrink-0 rounded-xl flex items-center justify-center text-lg"
        style={{ background: (cat?.color ?? "#64748b") + "22" }}
      >
        {cat?.icon ?? "📦"}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{t.note || cat?.name || "Uncategorized"}</div>
        <div className="truncate text-xs text-muted">
          {prettyDate(t.txn_date)} · {cat?.name ?? "—"}
          {acc ? ` · ${acc.name}` : ""}
          {t.tags?.length ? ` · ${t.tags.map((x) => "#" + x).join(" ")}` : ""}
        </div>
      </div>
      <div className={`text-sm font-semibold ${t.type === "expense" ? "text-red-500" : "text-emerald-600"}`}>
        {t.type === "expense" ? "−" : "+"}
        {formatMoney(Number(t.amount), currency)}
      </div>
    </button>
  );
}

