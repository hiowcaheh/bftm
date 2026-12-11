-- 0085 — powiadomienia (dzwonek + push) bez długiego myślnika „—”.
-- Mateusz: „—” w treści wygląda jak typowy tekst z AI. Zamiast niego:
-- dwukropek (nazwa: godziny / kwota), kropka (dwa zdania), „•” (separator,
-- jak już w tych samych powiadomieniach). Ciała funkcji z produkcji
-- (pg_get_functiondef), zmienione tylko teksty. create or replace zachowuje
-- uprawnienia (revoke z 0035/0081 zostaje).

-- Przypomnienie o godzinach (20:00, dni robocze)
create or replace function public.daily_hours_reminder()
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_local timestamp := now() at time zone 'Europe/Stockholm';
  v_today date;
begin
  if extract(hour from v_local) <> 20 then return; end if;
  v_today := v_local::date;
  -- weekend = wolne od przypomnień
  if extract(isodow from v_today) in (6, 7) then return; end if;

  insert into notifications (recipient_id, type, title, body)
  select
    p.id,
    'hours_reminder',
    case p.lang
      when 'sv' then 'Glöm inte dina timmar'
      when 'en' then 'Don''t forget your hours'
      when 'uk' then 'Не забудьте про години'
      else 'Nie zapomnij o godzinach'
    end,
    case p.lang
      when 'sv' then 'Du har inga timmar registrerade i dag. Fyll i dem i appen.'
      when 'en' then 'You have no hours logged today. Fill them in the app.'
      when 'uk' then 'Сьогодні у вас немає записаних годин. Заповніть їх у застосунку.'
      else 'Nie masz dziś wpisanych godzin. Uzupełnij je w aplikacji.'
    end
  from profiles p
  where p.active
    and p.role = 'employee'
    and exists (select 1 from push_subscriptions ps where ps.profile_id = p.id)
    and not exists (select 1 from work_hours w where w.employee_id = p.id and w.date = v_today)
    and not exists (
      select 1 from absences ab
      where ab.employee_id = p.id and ab.date_from <= v_today and ab.date_to >= v_today
    );
end;
$function$;

-- Klient otworzył ofertę: „OF-2026-007 • tytuł • klient • 2×”
create or replace function public.notify_offer_viewed()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_client text;
begin
  v_client := coalesce(new.client_snapshot->>'name', '');

  insert into public.notifications (recipient_id, type, title, body)
  select
    p.id,
    'offer_viewed',
    case p.lang
      when 'sv' then 'Kunden öppnade offerten'
      when 'en' then 'Client opened the offer'
      when 'uk' then 'Клієнт відкрив пропозицію'
      else 'Klient otworzył ofertę'
    end,
    coalesce(new.number, '') || coalesce(' • ' || nullif(new.title, ''), '')
      || case when v_client <> '' then ' • ' || v_client else '' end
      || ' • ' || new.view_count || '×'
  from public.profiles p
  where p.active
    and (p.role = 'admin' or coalesce((p.permissions->>'offers_edit')::boolean, false));

  return new;
end;
$function$;

-- Status punktu wizualizacji: „Wizualizacja • Gotowe • opis”
create or replace function public.notify_viz_point_status()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_title text;
begin
  select title into v_title from public.visualizations where id = new.visualization_id;

  insert into public.notifications (recipient_id, type, title, body)
  select
    p.id,
    'viz_point_status',
    case p.lang
      when 'sv' then 'Punktstatus ändrad'
      when 'en' then 'Point status changed'
      when 'uk' then 'Статус точки змінено'
      else 'Zmiana statusu punktu'
    end,
    coalesce(nullif(v_title, ''), 'Wizualizacja') || ' • '
      || case when new.status = 'done'
           then case p.lang when 'sv' then 'Klart' when 'en' then 'Done' when 'uk' then 'Готово' else 'Gotowe' end
           else case p.lang when 'sv' then 'Ej klart' when 'en' then 'To do' when 'uk' then 'Не зроблено' else 'Niezrobione' end
         end
      || case when coalesce(new.description, '') <> '' then ' • ' || left(new.description, 60) else '' end
  from public.profiles p
  where p.active
    and (
      p.role = 'admin'
      or coalesce((p.permissions->>'visualizations_manage')::boolean, false)
      or coalesce((p.permissions->>'visualizations_work')::boolean, false)
    );

  return new;
end;
$function$;

-- Faktura po terminie (8:00, co 7 dni): „Dellensvägen 5: 41 840 kr, 42 dni po terminie.”
create or replace function public.overdue_invoice_reminder()
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_local timestamp := now() at time zone 'Europe/Stockholm';
  v_today date;
begin
  if extract(hour from v_local) <> 8 then return; end if;
  v_today := v_local::date;

  insert into notifications (recipient_id, type, title, body)
  select
    r.id,
    'invoice_overdue',
    case r.lang
      when 'sv' then 'Förfallen faktura'
      when 'en' then 'Overdue invoice'
      when 'uk' then 'Прострочений рахунок'
      else 'Faktura po terminie'
    end,
    coalesce(p.name, '?') || ': '
      || replace(to_char(round(i.amount), 'FM999,999,990'), ',', ' ') || ' kr, '
      || case r.lang
        when 'sv' then d.n || case when d.n = 1 then ' dag' else ' dagar' end || ' efter förfallodagen.'
        when 'en' then d.n || case when d.n = 1 then ' day' else ' days' end || ' overdue.'
        when 'uk' then 'прострочено на ' || d.n || case
            when d.n % 10 = 1 and d.n % 100 <> 11 then ' день'
            when d.n % 10 between 2 and 4 and d.n % 100 not between 12 and 14 then ' дні'
            else ' днів' end || '.'
        else d.n || case when d.n = 1 then ' dzień' else ' dni' end || ' po terminie.'
      end
  from project_invoices i
  join projects p on p.id = i.project_id
  cross join lateral (select (v_today - i.due_at) as n) d
  cross join profiles r
  where i.paid_at is null
    and i.due_at is not null
    and d.n >= 1
    and (d.n - 1) % 7 = 0
    and r.active
    and (r.role = 'admin' or coalesce((r.permissions ->> 'finance_view')::boolean, false));
end;
$function$;

-- Podsumowanie tygodnia (niedziela 20:00): „• Serhii Dmytruk: 40 h”
create or replace function public.weekly_admin_summary()
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_local timestamp := now() at time zone 'Europe/Stockholm';
  v_from date;
  v_to date;
  v_week int;
  v_total numeric;
  v_emp_count int;
  v_proj_count int;
begin
  if extract(hour from v_local) <> 20 then return; end if;

  v_to := v_local::date;
  v_from := v_to - 6;
  v_week := extract(week from v_from);

  select coalesce(sum(hours), 0), count(distinct employee_id), count(distinct project_id)
    into v_total, v_emp_count, v_proj_count
  from work_hours where date between v_from and v_to;

  if v_total = 0 then return; end if;

  insert into notifications (recipient_id, type, title, body)
  select
    a.id,
    'weekly_summary',
    case a.lang
      when 'sv' then 'Veckosammanfattning v.' || v_week
      when 'en' then 'Weekly summary, week ' || v_week
      when 'uk' then 'Підсумок тижня №' || v_week
      else 'Podsumowanie tygodnia nr ' || v_week
    end,
    case a.lang when 'sv' then 'Vecka ' when 'en' then 'Week ' when 'uk' then 'Тиждень ' else 'Tydzień ' end
      || v_week || ' • ' || to_char(v_from, 'DD.MM') || '–' || to_char(v_to, 'DD.MM.YYYY') || E'\n'
      || case a.lang when 'sv' then 'Totalt: ' when 'en' then 'Total: ' when 'uk' then 'Разом: ' else 'Razem: ' end
      || trim_scale(round(v_total, 1)) || ' h • '
      || case a.lang when 'sv' then 'medarbetare: ' when 'en' then 'employees: ' when 'uk' then 'працівники: ' else 'pracownicy: ' end
      || v_emp_count || ' • '
      || case a.lang when 'sv' then 'projekt: ' when 'en' then 'projects: ' when 'uk' then 'проєкти: ' else 'projekty: ' end
      || v_proj_count || E'\n\n'
      || case a.lang when 'sv' then 'Medarbetare:' when 'en' then 'Employees:' when 'uk' then 'Працівники:' else 'Pracownicy:' end || E'\n'
      || coalesce((
           select string_agg('• ' || pr.full_name || ': ' || trim_scale(round(s.h, 1)) || ' h', E'\n' order by s.h desc)
           from (select employee_id, sum(hours) h from work_hours where date between v_from and v_to group by employee_id) s
           join profiles pr on pr.id = s.employee_id
         ), '') || E'\n\n'
      || case a.lang when 'sv' then 'Projekt:' when 'en' then 'Projects:' when 'uk' then 'Проєкти:' else 'Projekty:' end || E'\n'
      || coalesce((
           select string_agg('• ' || coalesce(p.name, '?') || ': ' || trim_scale(round(s.h, 1)) || ' h', E'\n' order by s.h desc)
           from (select project_id, sum(hours) h from work_hours where date between v_from and v_to group by project_id) s
           left join projects p on p.id = s.project_id
         ), '')
  from profiles a
  where a.active and a.role = 'admin';
end;
$function$;

-- Odpowiedź klienta na ofertę: „OF-2026-005 • Socklar på Tellusgatan”
create or replace function public.offer_respond(p_token text, p_accept boolean, p_comment text default null::text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  o public.offers;
begin
  select * into o from public.offers
    where public_token = p_token and status = 'sent';
  if not found then
    raise exception 'Offerten är inte längre aktiv';
  end if;

  update public.offers
    set status = case when p_accept then 'accepted' else 'rejected' end,
        responded_at = now(),
        response_comment = nullif(trim(coalesce(p_comment, '')), '')
    where id = o.id;

  insert into public.notifications (recipient_id, type, title, body)
  select p.id,
         'offer_response',
         case when p_accept then 'Oferta zaakceptowana 🎉' else 'Oferta odrzucona' end,
         o.number || coalesce(' • ' || o.title, '') || E'\n'
           || coalesce('Klient: ' || (o.client_snapshot ->> 'name') || E'\n', '')
           || coalesce('Komentarz: ' || nullif(trim(coalesce(p_comment, '')), ''), '')
  from public.profiles p
  where p.role = 'admin' and p.active;
end;
$function$;
