export type TxnType = "expense" | "income";

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: TxnType;
}

export interface Account {
  id: string;
  name: string;
  kind: "cash" | "bank" | "upi" | "card" | "other";
  opening_balance: number;
}

export interface Transaction {
  id: string;
  account_id: string | null;
  category_id: string | null;
  type: TxnType;
  amount: number;
  txn_date: string; // YYYY-MM-DD
  note: string | null;
  payment_mode: string | null;
  tags: string[];
}

export interface Budget {
  id: string;
  category_id: string;
  limit_amount: number;
}

export interface Recurring {
  id: string;
  account_id: string | null;
  category_id: string | null;
  type: TxnType;
  amount: number;
  note: string | null;
  frequency: "daily" | "weekly" | "monthly" | "yearly";
  next_run: string;
  active: boolean;
}

export interface SheetSettings {
  user_id: string;
  spreadsheet_id: string | null;
  spreadsheet_url: string | null;
  sync_mode: "off" | "daily" | "monthly";
  last_synced_at: string | null;
  last_error: string | null;
}

export interface SavingsGoal {
  id: string;
  name: string;
  icon: string;
  target_amount: number;
  saved_amount: number;
  target_date: string | null;
}

export interface BillReminder {
  id: string;
  title: string;
  amount: number;
  due_date: string;
  repeat_monthly: boolean;
  paid: boolean;
}

