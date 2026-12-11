-- 0086 — Orzeszki: pracownicy ze stałą stawką netto (bez dodatków), widoczni tylko dla adminów.
-- Dlaczego tak:
--  • okresy w osobnej tabeli (tylko admin), bo `profiles` czytają wszyscy;
--  • „zapłacone” liczone z płatności, bez kolumny w `work_hours` (pracownik czyta swoje wiersze);
--  • ukrycie w RLS i w RPC, nie tylko w UI;
--  • jeden wzór kosztu pracy (`private.labor_cost`) we wszystkich funkcjach finansowych,
--    żeby Pulpit, Finanse, Raporty i Rezultat się nie rozjechały.

-- ── Schemat pomocniczy (niewidoczny w API) ────────────────────────────────────
create schema if not exists private;
revoke all on schema private from public;
-- polityki RLS wywołują funkcję z tego schematu w imieniu zalogowanego
grant usage on schema private to authenticated;

-- ── Tabele ────────────────────────────────────────────────────────────────────
create table public.orzeszki (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  since date not null,
  until date,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  constraint orzeszki_period check (until is null or until >= since)
);
-- jeden otwarty okres na osobę
create unique index orzeszki_open_unique on public.orzeszki (profile_id) where until is null;
create index orzeszki_profile_idx on public.orzeszki (profile_id);
alter table public.orzeszki enable row level security;
create policy orzeszki_select on public.orzeszki for select to authenticated
  using ((select public.is_admin()));

create table public.orzeszki_payments (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  month date not null,
  hours numeric(7, 2) not null,
  amount numeric(12, 2) not null,
  paid_on date not null default ((now() at time zone 'Europe/Stockholm')::date),
  note text,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint orzeszki_payments_month check (month = date_trunc('month', month)::date),
  constraint orzeszki_payments_hours check (hours > 0)
);
create index orzeszki_payments_profile_month_idx on public.orzeszki_payments (profile_id, month);
alter table public.orzeszki_payments enable row level security;
-- zapis tylko przez RPC (kwota liczona na serwerze); usuwanie bezpośrednio przez admina
create policy orzeszki_payments_select on public.orzeszki_payments for select to authenticated
  using ((select public.is_admin()));
create policy orzeszki_payments_delete on public.orzeszki_payments for delete to authenticated
  using ((select public.is_admin()));

-- ── Funkcje pomocnicze ────────────────────────────────────────────────────────
create or replace function private.is_orzeszek(p_profile uuid, p_date date)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.orzeszki o
    where o.profile_id = p_profile and o.since <= p_date
      and (o.until is null or o.until >= p_date)
  );
$$;

-- osoby ukryte teraz (otwarty okres albo koniec dziś/później)
create or replace function private.orzeszki_now_ids()
returns uuid[] language sql stable set search_path = '' as $$
  select coalesce(array_agg(distinct o.profile_id), '{}'::uuid[])
  from public.orzeszki o
  where o.until is null or o.until >= (now() at time zone 'Europe/Stockholm')::date;
$$;

-- kogo nie pokazywać wołającemu: admin widzi wszystkich, orzeszek widzi siebie
create or replace function private.hidden_profile_ids()
returns uuid[] language sql stable security definer set search_path = '' as $$
  select case when public.is_admin() then '{}'::uuid[]
    else array_remove(private.orzeszki_now_ids(), (select auth.uid())) end;
$$;

-- koszt pracy: stawka × godziny × (1 dla orzeszka danego dnia, inaczej narzut z ustawień)
create or replace function private.labor_cost(p_profile uuid, p_date date, p_hours numeric, p_mult numeric)
returns numeric language sql stable set search_path = '' as $$
  select p_hours * public.employee_wage_at(p_profile, p_date)
    * case when private.is_orzeszek(p_profile, p_date) then 1 else p_mult end;
$$;

-- wpisy z okresów orzeszków w podanym zakresie (podawać pełne miesiące).
-- „paid”: zatwierdzone wpisy po kolei (data, utworzenie) mieszczą się w sumie godzin płatności miesiąca.
create or replace function private.orzeszek_entries(p_from date, p_to date)
returns table (
  id uuid, employee_id uuid, month date, date date, created_at timestamptz,
  project_id uuid, hours numeric, status text, wage numeric, paid boolean
)
language sql stable set search_path = '' as $$
  with e as (
    select w.id, w.employee_id, date_trunc('month', w.date)::date as month, w.date, w.created_at,
      w.project_id, w.hours, w.status, public.employee_wage_at(w.employee_id, w.date) as wage
    from public.work_hours w
    where w.date between p_from and p_to
      and exists (
        select 1 from public.orzeszki o
        where o.profile_id = w.employee_id and o.since <= w.date
          and (o.until is null or o.until >= w.date)
      )
  ),
  ap as (
    select e.id,
      sum(e.hours) over (partition by e.employee_id, e.month order by e.date, e.created_at, e.id) as cum
    from e where e.status in ('approved', 'invoiced')
  ),
  pay as (
    select p.profile_id, p.month, sum(p.hours) as h
    from public.orzeszki_payments p group by p.profile_id, p.month
  )
  select e.id, e.employee_id, e.month, e.date, e.created_at, e.project_id, e.hours, e.status, e.wage,
    coalesce(ap.cum <= coalesce(pay.h, 0), false) as paid
  from e
  left join ap on ap.id = e.id
  left join pay on pay.profile_id = e.employee_id and pay.month = e.month;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.hidden_profile_ids() to authenticated;

-- ── Ukrycie dla nie-adminów ───────────────────────────────────────────────────
alter policy profiles_select on public.profiles
  using ((id = (select auth.uid()))
    or (public.is_active() and id <> all ((select private.hidden_profile_ids())::uuid[])));

alter policy work_hours_select on public.work_hours
  using (public.is_admin()
    or (public.has_perm('hours_view_all') and employee_id <> all ((select private.hidden_profile_ids())::uuid[]))
    or (employee_id = (select auth.uid())));

alter policy absences_select on public.absences
  using (public.is_admin()
    or (public.has_perm('absences_view_all') and employee_id <> all ((select private.hidden_profile_ids())::uuid[]))
    or (employee_id = (select auth.uid())));

-- karta projektu: „kto dziś pracuje” bez ukrytych osób (suma godzin bez zmian)
create or replace function public.project_stats()
 returns table(project_id uuid, total_hours numeric, workers jsonb, client_name text, client_type text)
 language sql
 security definer
 set search_path to 'public'
as $function$
  select p.id as project_id,
         case when public.is_admin()
                or public.has_perm('hours_view_all')
                or coalesce(p.estimated_hours, 0) > 0
              then coalesce(sum(wh.hours), 0)::numeric
              else 0::numeric
         end as total_hours,
         coalesce(
           jsonb_agg(distinct jsonb_build_object('name', pr.full_name, 'avatar_path', pr.avatar_path))
             filter (where wh.date = (now() at time zone 'Europe/Stockholm')::date and pr.full_name is not null
                     and pr.id <> all ((select private.hidden_profile_ids())::uuid[])),
           '[]'::jsonb
         ) as workers,
         c.name as client_name,
         c.type::text as client_type
  from public.projects p
  left join public.work_hours wh on wh.project_id = p.id
  left join public.profiles pr on pr.id = wh.employee_id
  left join public.clients c on c.id = p.client_id
  where (select public.is_admin() or public.has_perm('projects_view') or public.has_perm('projects_edit'))
  group by p.id, c.name, c.type;
$function$;

create or replace function public.report_absences(p_from date, p_to date)
 returns table(employee_id uuid, name text, type text, days integer)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not (is_admin() or has_perm('reports_view')) then
    raise exception 'Brak uprawnień do raportu';
  end if;
  return query
    select a.employee_id,
           pr.full_name,
           a.type::text,
           sum(greatest(0, (least(a.date_to, p_to) - greatest(a.date_from, p_from) + 1)))::int as days
    from public.absences a
    join public.profiles pr on pr.id = a.employee_id
    where a.date_from <= p_to and a.date_to >= p_from
      and a.employee_id <> all (private.hidden_profile_ids())
    group by a.employee_id, pr.full_name, a.type
    having sum(greatest(0, (least(a.date_to, p_to) - greatest(a.date_from, p_from) + 1))) > 0;
end;
$function$;

-- specyfikacja faktury: nie-admin nie widzi imienia ukrytej osoby (godziny zostają)
create or replace function public.invoice_spec_items(p_project uuid, p_from date, p_to date)
 returns table(entry_date date, employee_name text, activity_name text, hours numeric, note text)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_hidden uuid[] := private.hidden_profile_ids();
begin
  if not (public.is_admin() or public.has_perm('invoices_manage')) then
    raise exception 'Brak uprawnień do specyfikacji faktury';
  end if;

  return query
  select
    w.date as entry_date,
    case when pr.id = any (v_hidden) then '' else pr.full_name end as employee_name,
    a.name as activity_name,
    w.hours as hours,
    w.description as note
  from public.work_hours w
  join public.profiles pr on pr.id = w.employee_id
  left join public.project_activities a on a.id = w.activity_id
  where w.project_id = p_project
    and w.date between p_from and p_to
  order by w.date asc, pr.full_name asc, a.name asc nulls first;
end;
$function$;

-- powiadomienie o nieobecności orzeszka: tylko do adminów
create or replace function public.notify_absence_created()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_employee text;
  v_range text;
  v_hidden boolean := new.employee_id = any (private.orzeszki_now_ids());
begin
  select full_name into v_employee from public.profiles where id = new.employee_id;
  v_range := case
    when new.date_from = new.date_to then to_char(new.date_from, 'DD.MM.YYYY')
    else to_char(new.date_from, 'DD.MM') || '–' || to_char(new.date_to, 'DD.MM.YYYY')
  end;

  insert into public.notifications (recipient_id, type, title, body)
  select
    p.id,
    'absence',
    case p.lang
      when 'sv' then 'Ny frånvaro'
      when 'en' then 'New absence'
      when 'uk' then 'Нова відсутність'
      else 'Nowa nieobecność'
    end,
    coalesce(v_employee, '?') || ': '
      || case p.lang
           when 'sv' then case new.type when 'sick' then 'Sjukfrånvaro' when 'vacation' then 'Semester' when 'unpaid' then 'Obetald' when 'vab' then 'VAB' else 'Övrigt' end
           when 'en' then case new.type when 'sick' then 'Sick leave' when 'vacation' then 'Vacation' when 'unpaid' then 'Unpaid' when 'vab' then 'VAB' else 'Other' end
           when 'uk' then case new.type when 'sick' then 'Лікарняний' when 'vacation' then 'Відпустка' when 'unpaid' then 'Неоплачувана' when 'vab' then 'VAB' else 'Інше' end
           else case new.type when 'sick' then 'Chorobowe' when 'vacation' then 'Urlop' when 'unpaid' then 'Bezpłatny' when 'vab' then 'VAB' else 'Inne' end
         end
      || ' • ' || v_range
  from public.profiles p
  where p.active
    and p.id <> new.created_by
    and (p.role = 'admin' or (not v_hidden and coalesce((p.permissions->>'absences_manage')::boolean, false)));

  return new;
end;
$function$;

-- zadanie na check-liście od orzeszka: nie-admini dostają je bez imienia autora
create or replace function public.notify_checklist_created()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_creator text;
  v_project text;
  v_hidden boolean := new.created_by = any (private.orzeszki_now_ids());
begin
  if new.scope <> 'company' then
    return new;
  end if;

  select full_name into v_creator from public.profiles where id = new.created_by;
  select name into v_project from public.projects where id = new.project_id;

  insert into public.notifications (recipient_id, type, title, body)
  select
    p.id,
    'checklist',
    case p.lang
      when 'sv' then 'Ny uppgift på checklistan'
      when 'en' then 'New task on the checklist'
      when 'uk' then 'Нове завдання в чек-листі'
      else 'Nowe zadanie na check-liście'
    end,
    case when p.role = 'admin' or not v_hidden then coalesce(v_creator || ': ', '') else '' end
      || new.text || coalesce(' • ' || v_project, '')
  from public.profiles p
  where p.active and p.id <> new.created_by;

  return new;
end;
$function$;

-- ── Koszt pracy: jeden wzór w 5 funkcjach ─────────────────────────────────────
create or replace function public.finance_daily(p_from date, p_to date)
 returns table(day date, hours numeric, labor_cost numeric, revenue numeric, expenses numeric)
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_mult numeric := public.finance_cost_multiplier();
begin
  if not (public.is_admin() or public.has_perm('finance_view')) then
    raise exception 'Brak uprawnień do danych finansowych';
  end if;

  return query
  select
    d.day::date,
    coalesce(h.hours, 0),
    coalesce(h.cost, 0),
    coalesce(h.revenue, 0),
    coalesce(e.total, 0)
  from generate_series(p_from, p_to, interval '1 day') d(day)
  left join (
    select
      wh.date,
      sum(wh.hours) as hours,
      round(sum(private.labor_cost(wh.employee_id, wh.date, wh.hours, v_mult)), 2) as cost,
      sum(public.hours_revenue(wh.project_id, wh.hours)) as revenue
    from public.work_hours wh
    join public.projects p on p.id = wh.project_id
    where wh.date between p_from and p_to
    group by wh.date
  ) h on h.date = d.day::date
  left join (
    select ex.date, sum(ex.amount_gross) as total
    from public.expenses ex
    where ex.date between p_from and p_to
    group by ex.date
  ) e on e.date = d.day::date
  order by 1;
end;
$function$;

create or replace function public.finance_month_balance()
 returns table(revenue_hours numeric, labor_cost numeric, expenses numeric, awaiting_invoiced numeric, awaiting_fixed numeric)
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_mult numeric := public.finance_cost_multiplier();
  v_from date := date_trunc('month', now() at time zone 'Europe/Stockholm')::date;
  v_to date := (date_trunc('month', now() at time zone 'Europe/Stockholm') + interval '1 month - 1 day')::date;
begin
  if not (public.is_admin() or public.has_perm('finance_view')) then
    raise exception 'Brak uprawnień do danych finansowych';
  end if;

  return query
  select
    -- przychód miesiąca: godziny × stawka + część ryczałtów (jak w Rezultacie)
    coalesce((
      select sum(public.hours_revenue(wh.project_id, wh.hours))
      from work_hours wh
      where wh.date between v_from and v_to
    ), 0),
    coalesce((
      select round(sum(private.labor_cost(wh.employee_id, wh.date, wh.hours, v_mult)), 2)
      from work_hours wh
      where wh.date between v_from and v_to
    ), 0),
    coalesce((
      select sum(e.amount_gross) from expenses e where e.date between v_from and v_to
    ), 0),
    -- wystawione, nieopłacone faktury (wszystkie projekty, bez limitu czasu)
    coalesce((
      select sum(pi.amount) from project_invoices pi where pi.paid_at is null
    ), 0),
    -- aktywne fastpris/mixed: część umówionej kwoty jeszcze niezafakturowana
    coalesce((
      select sum(greatest(coalesce(p.fixed_value, 0) - coalesce(inv.total, 0), 0))
      from projects p
      left join (
        select pi.project_id, sum(pi.amount) as total
        from project_invoices pi group by pi.project_id
      ) inv on inv.project_id = p.id
      where p.status = 'active' and p.billing_type in ('fixed', 'mixed')
    ), 0);
end;
$function$;

create or replace function public.finance_project_summary(p_from date, p_to date)
 returns table(project_id uuid, name text, color text, status text, billing_type text, hourly_rate numeric, fixed_value numeric, hours_range numeric, labor_cost_range numeric, hours_total numeric, labor_cost_total numeric, expenses_range numeric, expenses_total numeric, additional_approved numeric, invoiced_total numeric, paid_total numeric, awaiting_total numeric, paid_range_total numeric, invoice_count bigint, next_due_at date)
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_mult numeric := public.finance_cost_multiplier();
begin
  if not (public.is_admin() or public.has_perm('finance_view')) then
    raise exception 'Brak uprawnień do danych finansowych';
  end if;

  return query
  with wage_cost as (
    select
      wh.project_id,
      wh.date,
      wh.hours,
      private.labor_cost(wh.employee_id, wh.date, wh.hours, v_mult) as cost
    from public.work_hours wh
  ),
  invoices as (
    select
      pi.project_id,
      sum(pi.amount) as invoiced_total,
      sum(pi.amount) filter (where pi.paid_at is not null) as paid_total,
      sum(pi.amount) filter (where pi.paid_at is null) as awaiting_total,
      sum(pi.amount) filter (where pi.paid_at between p_from and p_to)
        as paid_range_total,
      count(*) as invoice_count,
      min(pi.due_at) filter (where pi.paid_at is null) as next_due_at
    from public.project_invoices pi
    group by pi.project_id
  )
  select
    p.id,
    p.name,
    p.color,
    p.status,
    p.billing_type,
    p.hourly_rate,
    p.fixed_value,
    coalesce(sum(wc.hours) filter (where wc.date between p_from and p_to), 0),
    coalesce(round(sum(wc.cost) filter (where wc.date between p_from and p_to), 2), 0),
    coalesce(sum(wc.hours), 0),
    coalesce(round(sum(wc.cost), 2), 0),
    (select coalesce(sum(e.amount_gross), 0) from public.expenses e
      where e.project_id = p.id and e.date between p_from and p_to),
    (select coalesce(sum(e.amount_gross), 0) from public.expenses e
      where e.project_id = p.id),
    (select coalesce(sum(aw.value), 0) from public.additional_works aw
      where aw.project_id = p.id and aw.status in ('approved', 'invoiced')),
    coalesce(max(i.invoiced_total), 0),
    coalesce(max(i.paid_total), 0),
    coalesce(max(i.awaiting_total), 0),
    coalesce(max(i.paid_range_total), 0),
    coalesce(max(i.invoice_count), 0),
    max(i.next_due_at)
  from public.projects p
  left join wage_cost wc on wc.project_id = p.id
  left join invoices i on i.project_id = p.id
  group by p.id;
end;
$function$;

-- raport: nie-admin nie widzi ukrytych osób w podziale na osoby; sumy projektów bez zmian
create or replace function public.report_hours(p_from date, p_to date)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_finance boolean := public.is_admin() or public.has_perm('finance_view');
  v_mult numeric := public.finance_cost_multiplier();
  v_hidden uuid[] := private.hidden_profile_ids();
  v_by_employee jsonb;
  v_by_project jsonb;
  v_total numeric;
  v_expenses numeric;
begin
  if not (public.is_admin() or public.has_perm('reports_view') or v_finance) then
    raise exception 'Brak uprawnień do raportów';
  end if;

  with wh as (
    select
      w.employee_id, w.project_id, w.hours, w.status,
      case when v_finance then
        private.labor_cost(w.employee_id, w.date, w.hours, v_mult)
      else 0 end as labor_cost
    from public.work_hours w
    where w.date between p_from and p_to
  )
  select
    (select coalesce(jsonb_agg(e order by (e ->> 'name')), '[]'::jsonb) from (
      select jsonb_build_object(
        'id', pr.id,
        'name', pr.full_name,
        'avatar_path', pr.avatar_path,
        'total', sum(wh.hours),
        'approved', sum(wh.hours) filter (where wh.status = 'approved'),
        'draft', sum(wh.hours) filter (where wh.status = 'draft'),
        'invoiced', sum(wh.hours) filter (where wh.status = 'invoiced'),
        'labor_cost', case when v_finance then round(sum(wh.labor_cost), 2) else null end,
        'projects', (
          select jsonb_agg(jsonb_build_object('name', p2.name, 'color', p2.color, 'hours', sub.h) order by sub.h desc)
          from (select wh2.project_id, sum(wh2.hours) as h from wh wh2 where wh2.employee_id = pr.id group by wh2.project_id) sub
          join public.projects p2 on p2.id = sub.project_id
        )
      ) as e
      from wh join public.profiles pr on pr.id = wh.employee_id
      where pr.id <> all (v_hidden)
      group by pr.id, pr.full_name, pr.avatar_path
    ) emps),
    (select coalesce(jsonb_agg(pj order by (pj ->> 'name')), '[]'::jsonb) from (
      select jsonb_build_object(
        'id', p.id, 'name', p.name, 'color', p.color, 'billing_type', p.billing_type,
        'total', sum(wh.hours), 'employees', count(distinct wh.employee_id),
        'labor_cost', case when v_finance then round(sum(wh.labor_cost), 2) else null end,
        'hourly_rate', case when v_finance then p.hourly_rate else null end,
        'billable', case when v_finance and p.billing_type in ('hourly', 'mixed')
          then round(sum(wh.hours) * coalesce(p.hourly_rate, 0), 2) else null end
      ) as pj
      from wh join public.projects p on p.id = wh.project_id
      group by p.id
    ) projs),
    (select coalesce(sum(hours), 0) from wh),
    case when v_finance then (
      select coalesce(sum(amount_gross), 0) from public.expenses where date between p_from and p_to
    ) else null end
  into v_by_employee, v_by_project, v_total, v_expenses;

  return jsonb_build_object(
    'by_employee', v_by_employee, 'by_project', v_by_project,
    'total_hours', v_total, 'expenses', v_expenses, 'finance', v_finance
  );
end;
$function$;

-- link „Udostępnij raport”: orzeszki bez imienia i bez osobnej pozycji (także u admina),
-- ich godziny zostają w sumach projektów
create or replace function public.report_share_create(p_from date, p_to date, p_title text default null::text, p_include_amounts boolean default true)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_snapshot jsonb;
  v_token text;
  v_orz uuid[] := private.orzeszki_now_ids();
begin
  if not (public.is_admin() or public.has_perm('reports_view') or public.has_perm('finance_view')) then
    raise exception 'Brak uprawnień do raportów';
  end if;

  v_snapshot := public.report_hours(p_from, p_to);

  v_snapshot := jsonb_set(v_snapshot, '{by_employee}', (
    select coalesce(jsonb_agg(e), '[]'::jsonb)
    from jsonb_array_elements(v_snapshot -> 'by_employee') e
    where (e ->> 'id')::uuid <> all (v_orz)
  ));

  if not p_include_amounts then
    v_snapshot := jsonb_set(v_snapshot, '{finance}', 'false'::jsonb);
    v_snapshot := jsonb_set(v_snapshot, '{by_employee}', (
      select coalesce(jsonb_agg(e - 'labor_cost'), '[]'::jsonb)
      from jsonb_array_elements(v_snapshot -> 'by_employee') e
    ));
    v_snapshot := jsonb_set(v_snapshot, '{by_project}', (
      select coalesce(jsonb_agg(p - 'labor_cost' - 'billable' - 'hourly_rate'), '[]'::jsonb)
      from jsonb_array_elements(v_snapshot -> 'by_project') p
    ));
  end if;

  -- Nieobecności w okresie: kto, kiedy, jaki typ — bez notatek
  v_snapshot := jsonb_set(v_snapshot, '{absences}', (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'name', pr.full_name,
          'type', a.type,
          'date_from', a.date_from,
          'date_to', a.date_to
        )
        order by pr.full_name, a.date_from
      ),
      '[]'::jsonb
    )
    from public.absences a
    join public.profiles pr on pr.id = a.employee_id
    where a.date_from <= p_to and a.date_to >= p_from
      and a.employee_id <> all (v_orz)
  ), true);

  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.report_shares (token, title, period_from, period_to, snapshot, created_by)
  values (v_token, nullif(trim(coalesce(p_title, '')), ''), p_from, p_to, v_snapshot, auth.uid());
  return v_token;
end;
$function$;

create or replace function public.results_year(p_year integer)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_from date := make_date(p_year, 1, 1);
  v_to date := make_date(p_year, 12, 31);
  v_mult numeric := public.finance_cost_multiplier();
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
      and coalesce((p.permissions ->> 'results_view')::boolean, false)
  ) then
    raise exception 'Brak uprawnień do zakładki Rezultat';
  end if;

  return (
    with wh as (
      select w.date, extract(month from w.date)::int as m, w.hours, w.employee_id, w.project_id,
        private.labor_cost(w.employee_id, w.date, w.hours, v_mult) as cost,
        public.hours_revenue(w.project_id, w.hours) as rev
      from public.work_hours w
      join public.projects p on p.id = w.project_id
      where w.date between v_from and v_to
    ),
    firsts as (
      select project_id, min(date) as first_day from public.work_hours group by project_id
    )
    select jsonb_build_object(
      'year', p_year,
      'firstDay', (select min(date) from public.work_hours),
      'months', coalesce((
        select jsonb_agg(jsonb_build_object(
          'm', m, 'hours', hours, 'people', people, 'projects', projects, 'workDays', work_days,
          'personDays', person_days, 'weekendDays', weekend_days, 'weekendHours', weekend_hours,
          'revenue', round(rev, 2), 'labor', round(cost, 2),
          'newProjects', (select count(*) from firsts f
                          where f.first_day between v_from and v_to and extract(month from f.first_day) = mm.m),
          'expenses', coalesce((select sum(e.amount_gross) from public.expenses e
                                where e.date between v_from and v_to and extract(month from e.date) = mm.m), 0)
        ) order by m)
        from (
          select m, sum(hours) as hours, count(distinct employee_id) as people,
            count(distinct project_id) as projects, count(distinct date) as work_days,
            count(distinct (employee_id, date)) as person_days,
            count(distinct date) filter (where extract(isodow from date) >= 6) as weekend_days,
            coalesce(sum(hours) filter (where extract(isodow from date) >= 6), 0) as weekend_hours,
            sum(rev) as rev, sum(cost) as cost
          from wh group by m
        ) mm
      ), '[]'::jsonb),
      'projects', coalesce((
        select jsonb_agg(jsonb_build_object(
          'm', x.m, 'id', p.id, 'name', p.name, 'color', p.color, 'status', p.status,
          'clientId', c.id, 'client', c.name,
          'hours', x.hours, 'revenue', round(x.rev, 2), 'cost', round(x.cost, 2)
        ))
        from (select m, project_id, sum(hours) as hours, sum(rev) as rev, sum(cost) as cost
              from wh group by m, project_id) x
        join public.projects p on p.id = x.project_id
        left join public.clients c on c.id = p.client_id
      ), '[]'::jsonb),
      'team', coalesce((
        select jsonb_agg(jsonb_build_object(
          'm', x.m, 'id', pr.id, 'name', pr.full_name, 'avatar', pr.avatar_path,
          'hours', x.hours, 'days', x.days
        ))
        from (select m, employee_id, sum(hours) as hours, count(distinct date) as days
              from wh group by m, employee_id) x
        join public.profiles pr on pr.id = x.employee_id
      ), '[]'::jsonb),
      'invoices', coalesce((
        select jsonb_agg(jsonb_build_object(
          'amount', i.amount, 'sent', i.sent_at, 'due', i.due_at, 'paid', i.paid_at,
          'clientId', p.client_id
        ))
        from public.project_invoices i
        join public.projects p on p.id = i.project_id
        where i.sent_at between v_from and v_to or i.paid_at between v_from and v_to
      ), '[]'::jsonb),
      'clientPayDays', coalesce((
        select jsonb_object_agg(cid, days) from (
          select p.client_id as cid, round(avg(i.paid_at - i.sent_at)) as days
          from public.project_invoices i join public.projects p on p.id = i.project_id
          where i.paid_at is not null and p.client_id is not null
          group by p.client_id
        ) s
      ), '{}'::jsonb),
      'absences', coalesce((
        select jsonb_agg(jsonb_build_object(
          'm', m, 'type', type, 'days', days, 'name', name, 'from', d_from, 'to', d_to
        ))
        from (
          select extract(month from d)::int as m, a.type,
            count(*) filter (where extract(isodow from d) < 6) as days,
            split_part(pr.full_name, ' ', 1) as name,
            min(d)::date as d_from, max(d)::date as d_to
          from public.absences a
          join public.profiles pr on pr.id = a.employee_id
          cross join lateral generate_series(greatest(a.date_from, v_from), least(a.date_to, v_to), interval '1 day') d
          where a.date_to >= v_from and a.date_from <= v_to
          group by a.id, 1, a.type, pr.full_name
        ) s
        where days > 0
      ), '[]'::jsonb)
    )
  );
end;
$function$;

-- ── RPC zakładki Orzeszki (tylko admin) ───────────────────────────────────────

-- miesiąc: osoby z okresem w tym miesiącu, godziny, koszt, płatności, projekty
create or replace function public.orzeszki_month(p_month date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_from date := date_trunc('month', p_month)::date;
  v_to date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
begin
  if not public.is_admin() then raise exception 'Ta operacja wymaga uprawnień administratora'; end if;

  return (
    with e as (select * from private.orzeszek_entries(v_from, v_to)),
    people as (
      select pr.id, pr.full_name, pr.avatar_path,
        min(o.since) as since,
        case when bool_or(o.until is null) then null else max(o.until) end as until
      from public.orzeszki o
      join public.profiles pr on pr.id = o.profile_id
      where o.since <= v_to and (o.until is null or o.until >= v_from)
      group by pr.id, pr.full_name, pr.avatar_path
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', pe.id,
      'name', pe.full_name,
      'avatar_path', pe.avatar_path,
      'since', pe.since,
      'until', pe.until,
      'rate', public.employee_wage_at(pe.id, least(v_to, coalesce(pe.until, v_to))),
      'hours', coalesce((select sum(e.hours) from e where e.employee_id = pe.id), 0),
      'hours_approved', coalesce((select sum(e.hours) from e
        where e.employee_id = pe.id and e.status in ('approved', 'invoiced')), 0),
      'hours_draft', coalesce((select sum(e.hours) from e
        where e.employee_id = pe.id and e.status = 'draft'), 0),
      'cost', coalesce((select round(sum(e.hours * e.wage), 2) from e where e.employee_id = pe.id), 0),
      'paid_hours', coalesce((select sum(p.hours) from public.orzeszki_payments p
        where p.profile_id = pe.id and p.month = v_from), 0),
      'paid_amount', coalesce((select sum(p.amount) from public.orzeszki_payments p
        where p.profile_id = pe.id and p.month = v_from), 0),
      'projects', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', pj.id, 'name', pj.name, 'color', pj.color, 'hours', x.h, 'cost', round(x.c, 2)
        ) order by x.h desc, pj.name)
        from (select e.project_id, sum(e.hours) as h, sum(e.hours * e.wage) as c
              from e where e.employee_id = pe.id group by e.project_id) x
        join public.projects pj on pj.id = x.project_id
      ), '[]'::jsonb),
      'payments', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', p.id, 'hours', p.hours, 'amount', p.amount, 'paid_on', p.paid_on, 'note', p.note
        ) order by p.paid_on, p.created_at)
        from public.orzeszki_payments p
        where p.profile_id = pe.id and p.month = v_from
      ), '[]'::jsonb)
    ) order by pe.full_name), '[]'::jsonb)
    from people pe
  );
end; $$;

-- „do zapłaty łącznie”: dodatnie zaległości osób, zsumowane po miesiącach
create or replace function public.orzeszki_outstanding()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Ta operacja wymaga uprawnień administratora'; end if;

  return (
    with e as (
      select * from private.orzeszek_entries(
        coalesce((select min(o.since) from public.orzeszki o), current_date),
        (now() at time zone 'Europe/Stockholm')::date + 366)
    ),
    cost as (select employee_id as pid, month, sum(hours * wage) as c from e group by 1, 2),
    paid as (select profile_id as pid, month, sum(amount) as a from public.orzeszki_payments group by 1, 2),
    lefts as (
      select coalesce(c.month, p.month) as month,
        round(coalesce(c.c, 0) - coalesce(p.a, 0), 2) as l
      from cost c full join paid p on p.pid = c.pid and p.month = c.month
    ),
    months as (select month, sum(l) as amount from lefts where l > 0 group by month)
    select jsonb_build_object(
      'total', coalesce((select sum(amount) from months), 0),
      'months', coalesce((select jsonb_agg(jsonb_build_object('month', month, 'amount', amount)
        order by month) from months), '[]'::jsonb)
    )
  );
end; $$;

-- dni orzeszka w miesiącu (lista wpisów i podpowiedź pełnych dni w „Zapłać”)
create or replace function public.orzeszek_days(p_profile uuid, p_month date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_from date := date_trunc('month', p_month)::date;
  v_to date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
begin
  if not public.is_admin() then raise exception 'Ta operacja wymaga uprawnień administratora'; end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', e.id, 'date', e.date, 'hours', e.hours, 'status', e.status, 'paid', e.paid,
      'wage', e.wage, 'project_id', pj.id, 'project_name', pj.name, 'project_color', pj.color
    ) order by e.date, e.created_at, e.id)
    from private.orzeszek_entries(v_from, v_to) e
    join public.projects pj on pj.id = e.project_id
    where e.employee_id = p_profile
  ), '[]'::jsonb);
end; $$;

-- id zapłaconych wpisów w zakresie (niebieski „Zapłacone” w Godzinach); nie-admin: pusto
create or replace function public.orzeszki_paid_entries(p_from date, p_to date)
returns uuid[] language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then return '{}'::uuid[]; end if;

  return coalesce((
    select array_agg(e.id)
    from private.orzeszek_entries(
      date_trunc('month', p_from)::date,
      (date_trunc('month', p_to) + interval '1 month - 1 day')::date) e
    where e.paid and e.date between p_from and p_to
  ), '{}'::uuid[]);
end; $$;

-- płatność w godzinach: tylko zatwierdzone, nieopłacone; kwota ze stawek dni, które pokrywa
create or replace function public.orzeszek_pay(
  p_profile uuid, p_month date, p_hours numeric, p_paid_on date default null, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_from date := date_trunc('month', p_month)::date;
  v_to date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  v_paid numeric;
  v_approved numeric;
  v_amount numeric;
  v_id uuid;
begin
  if not public.is_admin() then raise exception 'Ta operacja wymaga uprawnień administratora'; end if;
  if p_hours is null or p_hours <= 0 then raise exception 'orz_hours_invalid'; end if;

  -- blokada, żeby dwie płatności naraz nie pokryły tych samych godzin
  -- (advisory, bo wiersz profilu często zmienia last_seen)
  perform pg_advisory_xact_lock(hashtext('orzeszek_pay:' || p_profile::text));

  select coalesce(sum(hours), 0) into v_paid
    from public.orzeszki_payments where profile_id = p_profile and month = v_from;

  with ap as (
    select e.date, e.hours, e.wage,
      sum(e.hours) over (order by e.date, e.created_at, e.id) as cum
    from private.orzeszek_entries(v_from, v_to) e
    where e.employee_id = p_profile and e.status in ('approved', 'invoiced')
  )
  select coalesce(sum(ap.hours), 0),
    coalesce(sum(greatest(0, least(ap.cum, v_paid + p_hours) - greatest(ap.cum - ap.hours, v_paid)) * ap.wage), 0)
  into v_approved, v_amount
  from ap;

  if p_hours > v_approved - v_paid then raise exception 'orz_too_many_hours'; end if;

  insert into public.orzeszki_payments (profile_id, month, hours, amount, paid_on, note)
  values (p_profile, v_from, p_hours, round(v_amount, 2),
    coalesce(p_paid_on, (now() at time zone 'Europe/Stockholm')::date), nullif(trim(coalesce(p_note, '')), ''))
  returning id into v_id;
  return v_id;
end; $$;

-- włączenie: nowy okres (albo zmiana „od kiedy” otwartego) + stawka od tej daty w historii stawek
create or replace function public.admin_orzeszek_on(p_profile uuid, p_rate numeric, p_since date)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Ta operacja wymaga uprawnień administratora'; end if;
  if not exists (select 1 from public.profiles where id = p_profile and role = 'employee') then
    raise exception 'orz_not_employee';
  end if;
  if p_rate is null or p_rate <= 0 or p_since is null then raise exception 'orz_invalid'; end if;
  if exists (select 1 from public.orzeszki
             where profile_id = p_profile and until is not null and until >= p_since) then
    raise exception 'orz_overlap';
  end if;

  update public.orzeszki set since = p_since where profile_id = p_profile and until is null;
  if not found then
    insert into public.orzeszki (profile_id, since) values (p_profile, p_since);
  end if;

  update public.employee_compensation set hourly_wage = p_rate
    where profile_id = p_profile and valid_from = p_since;
  if not found then
    insert into public.employee_compensation (profile_id, hourly_wage, valid_from)
    values (p_profile, p_rate, p_since);
  end if;
end; $$;

-- wyłączenie: zamyka okres (wcześniejsze miesiące zostają liczone 1:1, płatności zostają)
create or replace function public.admin_orzeszek_off(p_profile uuid, p_until date default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Ta operacja wymaga uprawnień administratora'; end if;
  update public.orzeszki
    set until = greatest(since, coalesce(p_until, (now() at time zone 'Europe/Stockholm')::date))
    where profile_id = p_profile and until is null;
end; $$;

revoke execute on function public.orzeszki_month(date) from public, anon;
revoke execute on function public.orzeszki_outstanding() from public, anon;
revoke execute on function public.orzeszek_days(uuid, date) from public, anon;
revoke execute on function public.orzeszki_paid_entries(date, date) from public, anon;
revoke execute on function public.orzeszek_pay(uuid, date, numeric, date, text) from public, anon;
revoke execute on function public.admin_orzeszek_on(uuid, numeric, date) from public, anon;
revoke execute on function public.admin_orzeszek_off(uuid, date) from public, anon;
grant execute on function public.orzeszki_month(date) to authenticated;
grant execute on function public.orzeszki_outstanding() to authenticated;
grant execute on function public.orzeszek_days(uuid, date) to authenticated;
grant execute on function public.orzeszki_paid_entries(date, date) to authenticated;
grant execute on function public.orzeszek_pay(uuid, date, numeric, date, text) to authenticated;
grant execute on function public.admin_orzeszek_on(uuid, numeric, date) to authenticated;
grant execute on function public.admin_orzeszek_off(uuid, date) to authenticated;
