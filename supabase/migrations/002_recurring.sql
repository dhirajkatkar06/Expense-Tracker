-- =====================================================================
-- Recurring transactions: materialise everything that is due.
-- Called by the daily cron (/api/cron/sync) and can also be scheduled
-- with pg_cron directly (see bottom of this file).
-- =====================================================================
create or replace function public.process_recurring()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  created integer := 0;
begin
  for r in select * from public.recurring where active and next_run <= current_date for update loop
    while r.next_run <= current_date loop
      insert into public.transactions (user_id, account_id, category_id, type, amount, txn_date, note, recurring_id)
      values (r.user_id, r.account_id, r.category_id, r.type, r.amount, r.next_run,
              coalesce(r.note, 'Recurring'), r.id);
      created := created + 1;
      r.next_run := case r.frequency
        when 'daily'   then r.next_run + interval '1 day'
        when 'weekly'  then r.next_run + interval '7 days'
        when 'monthly' then r.next_run + interval '1 month'
        when 'yearly'  then r.next_run + interval '1 year'
      end;
    end loop;
    update public.recurring set next_run = r.next_run where id = r.id;
  end loop;
  return created;
end $$;

revoke execute on function public.process_recurring() from public, anon, authenticated;

-- Optional (free): enable "pg_cron" in Database -> Extensions, then run:
-- select cron.schedule('process-recurring', '5 0 * * *', $$select public.process_recurring()$$);

