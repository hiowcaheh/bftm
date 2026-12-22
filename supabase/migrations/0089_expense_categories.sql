-- 0089 — dwa nowe rodzaje kosztów: wywóz śmieci i administracja firmy.
-- Bez nich księgowość, ubezpieczenie i wywóz gruzu lądowały razem w „Inne”.
set local lock_timeout = '5s';

alter table public.expenses
  drop constraint expenses_category_check,
  add constraint expenses_category_check check (
    category in ('materials', 'equipment', 'waste', 'fuel', 'subcontractor', 'administration', 'other')
  );
