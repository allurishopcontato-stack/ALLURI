-- ════════════════════════════════════════════════════════════════
-- ALLURI — Retiradas das sócias (Financeiro → Divisão de lucros)
-- Como usar: Supabase → SQL Editor → New query → cole tudo → Run.
-- Pode rodar mais de uma vez sem problema.
-- ════════════════════════════════════════════════════════════════

create table if not exists public.withdrawals (
  id              bigint generated always as identity primary key,
  created_at      timestamptz not null default now(),
  partner         text        not null check (partner in ('brenda', 'anna')),
  amount          numeric(12,2) not null check (amount > 0),
  withdrawal_date date        not null default current_date,
  notes           text        not null default ''
);
create index if not exists withdrawals_date_idx on public.withdrawals (withdrawal_date desc);

-- Só o servidor da loja acessa
alter table public.withdrawals enable row level security;
