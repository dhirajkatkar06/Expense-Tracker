"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Account, Category, Transaction } from "@/lib/types";
import TransactionForm from "@/components/TransactionForm";

interface DataCtx {
  categories: Category[];
  accounts: Account[];
  currency: string;
  /** Increments whenever transactions change, so pages can refetch. */
  version: number;
  bump: () => void;
  reloadMeta: () => Promise<void>;
  openForm: (txn?: Transaction | null) => void;
  catById: (id: string | null) => Category | undefined;
  accById: (id: string | null) => Account | undefined;
}

const Ctx = createContext<DataCtx | null>(null);

export function useData() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useData must be used inside DataProvider");
  return c;
}

export default function DataProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [currency, setCurrency] = useState("INR");
  const [version, setVersion] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);

  const reloadMeta = useCallback(async () => {
    const [c, a, p] = await Promise.all([
      supabase.from("categories").select("*").order("name"),
      supabase.from("accounts").select("*").order("created_at"),
      supabase.from("profiles").select("currency").maybeSingle(),
    ]);
    setCategories((c.data as Category[]) ?? []);
    setAccounts((a.data as Account[]) ?? []);
    if (p.data?.currency) setCurrency(p.data.currency);
  }, [supabase]);

  useEffect(() => {
    reloadMeta();
  }, [reloadMeta]);

  const value: DataCtx = {
    categories,
    accounts,
    currency,
    version,
    bump: () => setVersion((v) => v + 1),
    reloadMeta,
    openForm: (txn) => {
      setEditing(txn ?? null);
      setFormOpen(true);
    },
    catById: (id) => categories.find((c) => c.id === id),
    accById: (id) => accounts.find((a) => a.id === id),
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      {formOpen && (
        <TransactionForm
          txn={editing}
          onClose={() => setFormOpen(false)}
          onSaved={() => {
            setFormOpen(false);
            setVersion((v) => v + 1);
          }}
        />
      )}
    </Ctx.Provider>
  );
}

