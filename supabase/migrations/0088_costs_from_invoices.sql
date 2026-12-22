-- 0088 — Koszty z faktur dostawców.
--  • `expenses` dostaje status (propozycja → zatwierdzony / odrzucony), dane z faktury
--    i ślad, kto zatwierdził i kto poprawił. Dopóki koszt nie jest zatwierdzony,
--    nie liczy się NIGDZIE.
--  • Zysk liczymy z kwot BEZ moms i tylko z zatwierdzonych (5 funkcji niżej); wcześniej
--    odejmowały brutto. Moms wraca do firmy, więc nie jest kosztem.
--  • `notifications.link`: kliknięcie powiadomienia otwiera konkretny koszt.
--  • `invoice_mail_items`: dziennik skrzynki, żeby żadna faktura nie weszła dwa razy,
--    także po usunięciu kosztu.
--  • Cron co 10 minut; bez `app_secrets.invoice_mail_since` nic nie robi.
set local lock_timeout = '5s';

-- ── Koszty ──────────────────────────────────────────────────────────────────
alter table public.expenses
  add column status text not null default 'approved'
    check (status in ('pending', 'approved', 'rejected')),
  add column source text not null default 'manual'
    check (source in ('manual', 'email', 'photo', 'file')),
  add column doc_type text not null default 'invoice'
    check (doc_type in ('invoice', 'credit_note', 'receipt', 'reminder')),
  add column supplier_org_nr text,
  add column invoice_number text,
  add column due_date date,
  add column currency text not null default 'SEK',
  add column file_name text,
  add column file_pages integer,
  -- po czym rozpoznano projekt (numer, adres, nazwa) i jakie słowa to pokazały
  add column match_kind text check (match_kind in ('number', 'address', 'name')),
  add column match_text text,
  -- pola, których odczyt nie jest pewny: świecą się w formularzu
  add column needs_check text[] not null default '{}',
  -- odczyt się nie udał, koszt trzeba wypełnić ręcznie
  add column unread boolean not null default false,
  add column received_at timestamptz,
  add column approved_by uuid references public.profiles (id) on delete set null,
  add column approved_at timestamptz,
  add column updated_by uuid references public.profiles (id) on delete set null,
  add column updated_at timestamptz;

create index expenses_pending_idx on public.expenses (created_at) where status = 'pending';

create or replace function public.expenses_track()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- koszt dodany lub zmieniony przez kogoś spoza adminów zawsze czeka na zatwierdzenie
  if auth.uid() is not null and not public.is_admin() then
    new.status := 'pending';
  end if;

  if tg_op = 'INSERT' then
    if new.status = 'approved' then
      new.approved_by := auth.uid();
      new.approved_at := now();
    end if;
    return new;
  end if;

  new.created_by := old.created_by;
  if new.status is distinct from old.status then
    new.approved_by := case when new.status = 'approved' then auth.uid() end;
    new.approved_at := case when new.status = 'approved' then now() end;
    -- po cofnięciu i ponownym zatwierdzeniu stara „poprawka” nic już nie mówi
    new.updated_by := null;
    new.updated_at := null;
  elsif auth.uid() is not null and (
       new.project_id is distinct from old.project_id
    or new.description is distinct from old.description
    or new.supplier is distinct from old.supplier
    or new.category is distinct from old.category
    or new.date is distinct from old.date
    or new.amount_net is distinct from old.amount_net
    or new.vat_amount is distinct from old.vat_amount
    or new.amount_gross is distinct from old.amount_gross
  ) then
    new.updated_by := auth.uid();
    new.updated_at := now();
  end if;
  return new;
end;
$$;
revoke execute on function public.expenses_track() from public, anon, authenticated;

create trigger expenses_track
  before insert or update on public.expenses
  for each row execute function public.expenses_track();

-- Moms i zakupy po miesiącach (data faktury). Bez security definer: RLS wystarcza.
create or replace function public.costs_vat_months()
returns table (month date, invoices bigint, net numeric, vat numeric)
language sql
stable
set search_path = public
as $$
  select date_trunc('month', e.date)::date, count(*), sum(e.amount_net), sum(e.vat_amount)
  from public.expenses e
  where e.status = 'approved'
  group by 1
  order by 1 desc;
$$;
revoke execute on function public.costs_vat_months() from public, anon;
grant execute on function public.costs_vat_months() to authenticated;

-- ── Powiadomienia z linkiem ─────────────────────────────────────────────────
alter table public.notifications
  add column link text check (link like '/%');

create or replace function public.notify_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_secret text;
begin
  -- wysyłamy tylko, gdy odbiorca ma jakąkolwiek subskrypcję push
  if not exists (select 1 from public.push_subscriptions where profile_id = new.recipient_id) then
    return new;
  end if;
  select value into v_secret from public.app_secrets where key = 'push_fn_secret';
  if v_secret is null then
    return new;
  end if;
  perform net.http_post(
    url := 'https://ixositdqghamqeproryp.supabase.co/functions/v1/push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-push-secret', v_secret
    ),
    body := jsonb_build_object(
      'recipient_id', new.recipient_id,
      'title', new.title,
      'body', coalesce(new.body, ''),
      'type', new.type,
      'link', new.link,
      -- trigger AFTER INSERT: count obejmuje właśnie wstawiony wiersz
      'unread', (
        select count(*) from public.notifications
        where recipient_id = new.recipient_id and read_at is null
      )
    )
  );
  return new;
end;
$$;

-- „Nowy koszt: 12 480 kr” do wszystkich adminów; klik otwiera ten koszt
create or replace function public.expense_notify_admins(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.expenses;
  v_project text;
  v_amount text;
begin
  select * into e from public.expenses where id = p_id and status = 'pending';
  if e.id is null then return; end if;
  select name into v_project from public.projects where id = e.project_id;
  v_amount := replace(to_char(round(e.amount_net), 'FM999,999,990'), ',', ' ')
    || case when e.currency = 'SEK' then ' kr' else ' ' || e.currency end;

  insert into public.notifications (recipient_id, type, title, body, link)
  select
    r.id,
    'new_cost',
    case r.lang
      when 'sv' then case when e.unread then 'Ny kostnad att fylla i' else 'Ny kostnad: ' || v_amount end
      when 'en' then case when e.unread then 'New cost to fill in' else 'New cost: ' || v_amount end
      when 'uk' then case when e.unread then 'Нова витрата для заповнення' else 'Нова витрата: ' || v_amount end
      else case when e.unread then 'Nowy koszt do uzupełnienia' else 'Nowy koszt: ' || v_amount end
    end,
    coalesce(e.supplier, e.description) || ' • ' || coalesce(v_project, case r.lang
      when 'sv' then 'inget projekt'
      when 'en' then 'no project'
      when 'uk' then 'без проєкту'
      else 'brak projektu'
    end) || E'\n' || case
      when e.unread then case r.lang
        when 'sv' then 'Fakturan gick inte att läsa automatiskt.'
        when 'en' then 'The invoice could not be read automatically.'
        when 'uk' then 'Рахунок не вдалося прочитати автоматично.'
        else 'Faktury nie udało się odczytać automatycznie.' end
      when e.project_id is null then case r.lang
        when 'sv' then 'Öppna för att välja projekt.'
        when 'en' then 'Open to choose a project.'
        when 'uk' then 'Відкрий, щоб вибрати проєкт.'
        else 'Wejdź, aby wybrać projekt.' end
      else case r.lang
        when 'sv' then 'Öppna för att godkänna.'
        when 'en' then 'Open to approve.'
        when 'uk' then 'Відкрий, щоб підтвердити.'
        else 'Wejdź, aby zatwierdzić.' end
    end,
    '/koszty?k=' || e.id
  from public.profiles r
  where r.active and r.role = 'admin';
end;
$$;
revoke execute on function public.expense_notify_admins(uuid) from public, anon, authenticated;
grant execute on function public.expense_notify_admins(uuid) to service_role;

-- ── Skrzynka z fakturami ────────────────────────────────────────────────────
create table public.invoice_mail_items (
  id uuid primary key default gen_random_uuid(),
  uid_validity bigint not null,
  uid bigint not null,
  part text not null default '',
  encoding text,
  file_name text,
  size integer,
  subject text,
  sender text,
  received_at timestamptz not null,
  status text not null default 'new'
    check (status in ('new', 'working', 'done', 'skipped', 'duplicate', 'failed')),
  attempts integer not null default 0,
  sha256 text,
  note text,
  expense_id uuid references public.expenses (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (uid_validity, uid, part)
);
-- dostęp wyłącznie dla Edge Function (service_role), dlatego RLS bez polityk
alter table public.invoice_mail_items enable row level security;
revoke all on public.invoice_mail_items from anon, authenticated;
create index invoice_mail_items_expense_idx on public.invoice_mail_items (expense_id);
create index invoice_mail_items_sha_idx on public.invoice_mail_items (sha256);

create or replace function public.invoice_mail_unseen(p_validity bigint, p_uids bigint[])
returns setof bigint
language sql
stable
security definer
set search_path = public
as $$
  select u.uid
  from unnest(p_uids) as u(uid)
  where not exists (
    select 1 from public.invoice_mail_items i
    where i.uid_validity = p_validity and i.uid = u.uid
  )
  order by u.uid desc
  limit 200;
$$;
revoke execute on function public.invoice_mail_unseen(bigint, bigint[]) from public, anon, authenticated;
grant execute on function public.invoice_mail_unseen(bigint, bigint[]) to service_role;

-- Następna faktura do odczytu; najnowsze najpierw, żeby świeża nie czekała na zaległe.
-- `working` starsze niż 10 minut = funkcja padła w trakcie, próbujemy ponownie.
create or replace function public.invoice_mail_claim(p_validity bigint)
returns setof public.invoice_mail_items
language sql
security definer
set search_path = public
as $$
  update public.invoice_mail_items i
  set status = 'working', attempts = i.attempts + 1, updated_at = now()
  where i.id = (
    select c.id from public.invoice_mail_items c
    where c.uid_validity = p_validity
      and (
        c.status = 'new'
        or (c.status = 'failed' and c.updated_at < now() - interval '15 minutes')
        or (c.status = 'working' and c.updated_at < now() - interval '10 minutes')
      )
    order by c.received_at desc
    limit 1
    for update skip locked
  )
  returning i.*;
$$;
revoke execute on function public.invoice_mail_claim(bigint) from public, anon, authenticated;
grant execute on function public.invoice_mail_claim(bigint) to service_role;

-- Ta sama faktura u tego samego dostawcy. Datę porównuje wołający: ubezpieczyciel
-- wystawia co miesiąc nową fakturę z tym samym numerem.
create or replace function public.expense_find_duplicate(p_supplier text, p_org_nr text, p_number text)
returns table (id uuid, amount_gross numeric, date date, status text)
language sql
stable
security definer
set search_path = public
as $$
  select e.id, e.amount_gross, e.date, e.status
  from public.expenses e
  where regexp_replace(lower(e.invoice_number), '[^a-z0-9]', '', 'g')
      = regexp_replace(lower(p_number), '[^a-z0-9]', '', 'g')
    and (
      e.supplier_org_nr = p_org_nr
      or lower(split_part(e.supplier, ' ', 1)) = lower(split_part(p_supplier, ' ', 1))
    )
  order by e.date desc;
$$;
revoke execute on function public.expense_find_duplicate(text, text, text) from public, anon, authenticated;
grant execute on function public.expense_find_duplicate(text, text, text) to service_role;

-- Wynik sprawdzenia skrzynki. Po dobie bez sukcesu jedno powiadomienie do adminów,
-- żeby faktury nie przestały przychodzić po cichu (zmienione hasło, brak środków na AI).
create or replace function public.invoice_mail_report(p_ok boolean, p_reason text default 'mail')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_last timestamptz;
  v_alerted text;
begin
  if p_ok then
    insert into public.app_secrets (key, value)
    values ('invoice_mail_last_ok', now()::text), ('invoice_mail_alerted', 'no')
    on conflict (key) do update set value = excluded.value;
    return;
  end if;
  select value::timestamptz into v_last from public.app_secrets where key = 'invoice_mail_last_ok';
  select value into v_alerted from public.app_secrets where key = 'invoice_mail_alerted';
  if v_last is null then
    insert into public.app_secrets (key, value) values ('invoice_mail_last_ok', now()::text)
    on conflict (key) do nothing;
    return;
  end if;
  if v_last > now() - interval '24 hours' or v_alerted = 'yes' then return; end if;
  insert into public.app_secrets (key, value) values ('invoice_mail_alerted', 'yes')
  on conflict (key) do update set value = excluded.value;

  insert into public.notifications (recipient_id, type, title, body, link)
  select
    r.id,
    'cost_mail_error',
    case r.lang
      when 'sv' then 'Fakturor från mejlen kommer inte in'
      when 'en' then 'Invoices from the mailbox are not coming in'
      when 'uk' then 'Рахунки з пошти не надходять'
      else 'Faktury z maila nie wpadają do Kosztów'
    end,
    case when p_reason = 'ai' then case r.lang
      when 'sv' then 'Kontot för fakturaläsning (Claude) saknar pengar eller nyckeln fungerar inte.'
      when 'en' then 'The invoice reading account (Claude) is out of credit or its key does not work.'
      when 'uk' then 'На рахунку для читання рахунків (Claude) немає коштів або ключ не працює.'
      else 'Na koncie do odczytu faktur (Claude) skończyły się środki albo klucz nie działa.' end
    else case r.lang
      when 'sv' then 'Det går inte att logga in i fakturamejlen sedan ett dygn, kanske efter ett lösenordsbyte.'
      when 'en' then 'The invoice mailbox has been unreachable for a day, maybe after a password change.'
      when 'uk' then 'Уже добу не вдається увійти в пошту з рахунками, можливо, після зміни пароля.'
      else 'Od doby nie da się wejść do skrzynki z fakturami, być może po zmianie hasła.' end
    end,
    '/koszty'
  from public.profiles r
  where r.active and r.role = 'admin';
end;
$$;
revoke execute on function public.invoice_mail_report(boolean, text) from public, anon, authenticated;
grant execute on function public.invoice_mail_report(boolean, text) to service_role;

create or replace function public.invoice_mail_kick()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_secret text;
begin
  if not exists (select 1 from public.app_secrets where key = 'invoice_mail_since') then return; end if;
  select value into v_secret from public.app_secrets where key = 'invoice_mail_fn_secret';
  if v_secret is null then return; end if;
  perform net.http_post(
    url := 'https://ixositdqghamqeproryp.supabase.co/functions/v1/invoice-mail',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-mail-secret', v_secret),
    body := '{"mode":"run"}'::jsonb,
    timeout_milliseconds := 150000
  );
end;
$$;
revoke execute on function public.invoice_mail_kick() from public, anon, authenticated;

select cron.schedule('invoice-mail', '*/10 * * * *', 'select public.invoice_mail_kick()');

-- ── Zysk: zakupy bez moms i tylko zatwierdzone ──────────────────────────────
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
    select ex.date, sum(ex.amount_net) as total
    from public.expenses ex
    where ex.date between p_from and p_to and ex.status = 'approved'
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
      select sum(e.amount_net) from expenses e
      where e.date between v_from and v_to and e.status = 'approved'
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
    (select coalesce(sum(e.amount_net), 0) from public.expenses e
      where e.project_id = p.id and e.status = 'approved' and e.date between p_from and p_to),
    (select coalesce(sum(e.amount_net), 0) from public.expenses e
      where e.project_id = p.id and e.status = 'approved'),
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
      select coalesce(sum(amount_net), 0) from public.expenses
      where date between p_from and p_to and status = 'approved'
    ) else null end
  into v_by_employee, v_by_project, v_total, v_expenses;

  return jsonb_build_object(
    'by_employee', v_by_employee, 'by_project', v_by_project,
    'total_hours', v_total, 'expenses', v_expenses, 'finance', v_finance
  );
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
          'expenses', coalesce((select sum(e.amount_net) from public.expenses e
                                where e.status = 'approved' and e.date between v_from and v_to and extract(month from e.date) = mm.m), 0)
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
              from (
                select m, project_id, hours, rev, cost from wh
                union all
                -- zakupy do projektu obniżają jego wynik, także w miesiącu bez godzin
                select extract(month from e.date)::int, e.project_id, 0, 0, e.amount_net
                from public.expenses e
                where e.status = 'approved' and e.project_id is not null
                  and e.date between v_from and v_to
              ) y group by m, project_id) x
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
