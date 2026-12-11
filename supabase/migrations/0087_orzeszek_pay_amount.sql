-- 0087 — Orzeszki: płatność kwotą (np. „dałem 5 000 kr”).
-- Zaznaczamy najbliższą liczbę pełnych godzin (wartość godzin najbliżej kwoty, przy remisie mniej),
-- a zapisujemy kwotę faktycznie daną; różnicę widać w rozliczeniu miesiąca.
-- Ta sama reguła co matchAmount() w features/orzeszki/pay.ts.
create or replace function public.orzeszek_pay_amount(
  p_profile uuid, p_month date, p_amount numeric, p_paid_on date default null, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_from date := date_trunc('month', p_month)::date;
  v_to date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  v_paid numeric;
  v_payable numeric;
  v_last_wage numeric;
  v_all numeric;
  v_hours numeric;
  v_id uuid;
begin
  if not public.is_admin() then raise exception 'Ta operacja wymaga uprawnień administratora'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'orz_amount_invalid'; end if;

  -- ta sama blokada co w orzeszek_pay: dwie płatności naraz nie pokryją tych samych godzin
  perform pg_advisory_xact_lock(hashtext('orzeszek_pay:' || p_profile::text));

  select coalesce(sum(hours), 0) into v_paid
    from public.orzeszki_payments where profile_id = p_profile and month = v_from;

  with ap as (
    select e.hours, e.wage,
      sum(e.hours) over (order by e.date, e.created_at, e.id) as cum
    from private.orzeszek_entries(v_from, v_to) e
    where e.employee_id = p_profile and e.status in ('approved', 'invoiced')
  ),
  tot as (
    select coalesce(max(cum), 0) - v_paid as payable,
      (select a.wage from ap a order by a.cum desc limit 1) as last_wage
    from ap
  ),
  -- kandydaci: 0, 1, 2 … pełne godziny (ostatni = reszta, gdy ułamkowa)
  cand as (
    select least(g::numeric, tot.payable) as h
    from tot, generate_series(0, greatest(ceil(tot.payable), 0)::int) g
  ),
  val as (
    select c.h,
      round(coalesce((
        select sum(greatest(0, least(a.cum, v_paid + c.h) - greatest(a.cum - a.hours, v_paid)) * a.wage)
        from ap a
      ), 0), 2) as v
    from cand c
  )
  select tot.payable, tot.last_wage,
    (select val.v from val order by val.h desc limit 1),
    (select val.h from val order by abs(val.v - p_amount), val.h limit 1)
  into v_payable, v_last_wage, v_all, v_hours
  from tot;

  if v_payable <= 0 then raise exception 'orz_nothing_to_pay'; end if;
  -- powyżej wartości wszystkich godzin + pół godziny: to już nie jest zaokrąglenie
  if p_amount > v_all + v_last_wage / 2 then raise exception 'orz_amount_too_large'; end if;
  if v_hours <= 0 then raise exception 'orz_amount_too_small'; end if;

  insert into public.orzeszki_payments (profile_id, month, hours, amount, paid_on, note)
  values (p_profile, v_from, v_hours, round(p_amount, 2),
    coalesce(p_paid_on, (now() at time zone 'Europe/Stockholm')::date), nullif(trim(coalesce(p_note, '')), ''))
  returning id into v_id;
  return v_id;
end; $$;

revoke execute on function public.orzeszek_pay_amount(uuid, date, numeric, date, text) from public, anon;
grant execute on function public.orzeszek_pay_amount(uuid, date, numeric, date, text) to authenticated;
