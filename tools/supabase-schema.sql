-- =========================================================================
-- CashAuto — databáze pro ostrý provoz (Supabase / PostgreSQL)
-- Spusťte JEDNOU celé v Supabase → SQL Editor. Postup: tools/OSTRY-PROVOZ.md
--
-- Co to dělá:
--   profiles  … profil každého účtu; role 'client' nebo 'staff'
--   cases     … případy (žádosti z webu a celá CRM pipeline)
--   mail_accounts, mail_messages … pošta v administraci (adresy správců a přehled odeslaných)
--   pravidla (RLS): klient vidí jen svůj profil a přehled svých případů (funkce my_cases, podle potvrzeného e-mailu),
--                   správce vidí a mění vše, nepřihlášený smí jen podat žádost.
--   Roli 'staff' nejde nastavit z webu — jen zde v SQL Editoru (viz konec souboru).
-- =========================================================================

-- ---------- profily ----------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text,
  name       text not null default '',
  company    text not null default '',
  ico        text not null default '',
  phone      text not null default '',
  role       text not null default 'client' check (role in ('client', 'staff')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'staff');
$$;

drop policy if exists "profil cteni" on public.profiles;
create policy "profil cteni" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
drop policy if exists "profil zalozeni" on public.profiles;
create policy "profil zalozeni" on public.profiles for insert to authenticated
  with check (id = auth.uid() and role = 'client');
drop policy if exists "profil uprava" on public.profiles;
create policy "profil uprava" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Z webu (role anon / authenticated) nejde změnit roli, id ani e-mail profilu.
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    new.role := old.role;
    new.id := old.id;
    new.email := old.email;
  end if;
  new.ico := left(regexp_replace(coalesce(new.ico, ''), '\D', '', 'g'), 8);
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

-- Profil se založí sám při registraci (údaje z registračního formuláře).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name, company, ico, phone)
  values (
    new.id, new.email,
    left(coalesce(new.raw_user_meta_data ->> 'name', ''), 120),
    left(coalesce(new.raw_user_meta_data ->> 'company', ''), 160),
    left(regexp_replace(coalesce(new.raw_user_meta_data ->> 'ico', ''), '\D', '', 'g'), 8),
    left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 30)
  )
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- případy ----------
create sequence if not exists public.case_seq start 6000;
create table if not exists public.cases (
  id         text primary key default ('AK-' || nextval('public.case_seq')),
  stage      text not null default 'lead' check (stage in ('lead', 'call', 'scoring', 'technik', 'approval', 'insurance', 'done')),
  position   integer not null default 0,
  line       text not null default 'auto' check (line in ('auto', 'agro', 'tech')),
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cases_stage_idx on public.cases (stage, position);
create index if not exists cases_email_idx on public.cases (lower(data ->> 'email'));
alter table public.cases enable row level security;

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists cases_touch on public.cases;
create trigger cases_touch before update on public.cases
  for each row execute function public.touch_updated_at();

drop policy if exists "pripady spravce" on public.cases;
create policy "pripady spravce" on public.cases for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
-- Klient NEČTE tabulku cases přímo (obsahuje i interní poznámky, posouzení a dokumenty).
-- Své žádosti dostane jen přes funkci my_cases(): číslo, fáze a od kdy trvá, vůz, dvě čísla nabídky a zda je
-- žádost uzavřená bez obchodu (důvod uzavření je interní a klient ho nevidí).
drop policy if exists "pripady klient cte sve" on public.cases;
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
-- Žádost z webu: kdokoliv smí VLOŽIT nový případ do fáze „lead“ (číst ho už nesmí).
drop policy if exists "pripady zadost z webu" on public.cases;
create policy "pripady zadost z webu" on public.cases for insert to anon, authenticated
  with check (stage = 'lead' and position = 0 and pg_column_size(data) < 20000);
grant usage on sequence public.case_seq to anon, authenticated;
-- Žádost lze poslat i mimo formulář. Interní pole (schválení výplaty, kontrola, řešitel, historie…), číslo a časy
-- si proto odesílatel nastavit nemůže; doplňuje je jen databáze a správci.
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

-- ---------- pošta v administraci ----------
-- mail_accounts: ze které adresy smí který správce psát. shared = společná adresa (info@) pro všechny správce.
-- Hesla ke schránkám tu NEJSOU — jsou jen v tajných proměnných serverové funkce send-mail.
create table if not exists public.mail_accounts (
  address      text primary key check (address = lower(address)),
  user_id      uuid references auth.users (id) on delete set null,
  display_name text not null,
  signature    text not null default '',
  shared       boolean not null default false,
  created_at   timestamptz not null default now()
);
alter table public.mail_accounts enable row level security;
drop policy if exists "posta adresy cteni" on public.mail_accounts;
create policy "posta adresy cteni" on public.mail_accounts for select to authenticated
  using (public.is_staff() and (shared or user_id = auth.uid()));
-- Zápis jen vlastník projektu v SQL Editoru (žádné pravidlo pro insert/update/delete).

-- mail_messages: každá zpráva odeslaná z administrace (i neúspěšný pokus). Zapisuje jen serverová funkce.
create table if not exists public.mail_messages (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  sent_by      uuid references auth.users (id) on delete set null,
  sender_name  text not null default '',
  from_address text not null,
  to_address   text not null,
  cc           text not null default '',
  subject      text not null,
  body         text not null,
  case_id      text not null default '',
  status       text not null check (status in ('sent', 'failed')),
  error        text
);
create index if not exists mail_messages_created_idx on public.mail_messages (created_at desc);
create index if not exists mail_messages_sender_idx on public.mail_messages (sent_by, created_at desc);
alter table public.mail_messages enable row level security;
drop policy if exists "posta odeslane cteni" on public.mail_messages;
create policy "posta odeslane cteni" on public.mail_messages for select to authenticated
  using (public.is_staff());
--
-- PŘIŘAZENÍ ADRES (po založení schránek a účtů správců; konkrétní adresy nechte v souboru *.local.sql):
--   insert into public.mail_accounts (address, display_name, shared)
--     values ('info@cashauto.cz', 'CashAuto', true);
--   insert into public.mail_accounts (address, user_id, display_name, signature)
--     select 'jmeno@cashauto.cz', id, 'Jméno Příjmení | CashAuto', E'Jméno Příjmení\nCashAuto · Habitanti mining s.r.o.\n+420 …'
--     from auth.users where email = 'prihlasovaci@email.cz';

-- =========================================================================
-- PRVNÍ SPRÁVCE: nejdřív si na webu založte běžný účet (prihlaseni.html → Nový účet),
-- potvrďte e-mail a pak zde spusťte (se svým e-mailem):
--
--   update public.profiles set role = 'staff' where email = 'vas@email.cz';
--
-- Odebrání práv správce:
--   update public.profiles set role = 'client' where email = 'vas@email.cz';
-- =========================================================================
