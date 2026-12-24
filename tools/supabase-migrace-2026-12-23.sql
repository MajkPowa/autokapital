-- =========================================================================
-- CashAuto — doplnění databáze založené před 23. 12. 2026. Spusťte spolu s nasazením nové administrace.
-- Spuštění: Supabase → SQL Editor → vložit celý soubor → Run. Lze spustit i opakovaně.
--
-- 1) Ochrana žádostí z webu: kdo pošle žádost mimo formulář, nemůže k ní podstrčit schválení výplaty,
--    splněnou kontrolu, řešitele, historii ani vlastní číslo případu.
-- 2) Klientská zóna: klient uvidí, od kdy je žádost v současném kroku, a že je uzavřená bez obchodu.
--    Důvod uzavření ani jiné interní údaje se klientovi neposílají. Bez této části by klient s uzavřeným
--    případem dál viděl otevřenou žádost a slib, že se ozveme.
--
-- Nemění žádné uložené případy. Nová databáze má obojí rovnou v supabase-schema.sql.
-- =========================================================================
begin;

-- 1) žádosti z webu
create or replace function public.cases_public_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  reklama boolean := coalesce(new.id ~ '^FB-[A-Za-z0-9_]{1,8}$', false);
  info text; cas text;
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') and not public.is_staff() then
    if jsonb_typeof(new.data) is distinct from 'object' then new.data := '{}'::jsonb; end if;
    info := new.data #>> '{activity,0,x}'; cas := new.data #>> '{activity,0,t}';
    -- žádost nese jen jednoduché hodnoty (texty, čísla, ano/ne); schválení, kontrola, historie, dokumenty
    -- a e-maily jsou seznamy, a tím odpadnou všechny najednou
    new.data := (
      select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
      from jsonb_each(new.data) as e
      where jsonb_typeof(e.value) in ('string', 'number', 'boolean')
        and e.key not in ('__proto__', 'owner', 'ownerName', 'due', 'dueNote', 'stageAt')
    );
    -- lead z reklamy na Facebooku zapisuje skript v tabulce leadů: ponechá se číslo FB-… (odkazuje na něj tabulka i e-mail
    -- a brání zdvojení) a jediný záznam historie s odpověďmi z formuláře
    if reklama and info like 'Lead z formuláře v reklamě. %' then
      new.data := new.data || jsonb_build_object('activity', jsonb_build_array(
        jsonb_build_object('t', left(coalesce(cas, ''), 40), 'k', 'info', 'x', left(info, 3000))));
    end if;
    new.created_at := now();
    new.updated_at := now();
    -- ostatní čísla přiděluje vždy databáze (vlastní číslo by mohlo zablokovat budoucí žádosti)
    if not reklama and new.id is distinct from 'AK-' || (select last_value from public.case_seq) then
      new.id := 'AK-' || nextval('public.case_seq');
    end if;
  end if;
  return new;
end $$;
drop trigger if exists cases_public_insert on public.cases;
create trigger cases_public_insert before insert on public.cases
  for each row execute function public.cases_public_insert();

-- 2) přehled pro klienta
drop function if exists public.my_cases();
create function public.my_cases()
returns table (id text, stage text, line text, created_at timestamptz, car text, vykup numeric, fee numeric, stage_at text, closed boolean)
language sql stable security definer set search_path = public as $$
  select c.id, c.stage, c.line, c.created_at, left(coalesce(c.data ->> 'car', ''), 120),
         case when c.data ->> 'vykup' ~ '^[0-9]+(\.[0-9]+)?$' then (c.data ->> 'vykup')::numeric end,
         case when c.data ->> 'fee' ~ '^[0-9]+(\.[0-9]+)?$' then (c.data ->> 'fee')::numeric end,
         left(c.data ->> 'stageAt', 40),
         coalesce(jsonb_typeof(c.data -> 'closed') = 'object', false)
  from public.cases c
  where auth.uid() is not null
    and coalesce(auth.jwt() ->> 'email', '') <> ''
    and lower(c.data ->> 'email') = lower(auth.jwt() ->> 'email')
  order by c.created_at desc
  limit 50;
$$;
revoke execute on function public.my_cases() from public, anon;
grant execute on function public.my_cases() to authenticated;

commit;
notify pgrst, 'reload schema';
