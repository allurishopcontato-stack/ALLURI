-- ════════════════════════════════════════════════════════════════
-- ALLURI — Financeiro e Notinhas
-- Como usar: Supabase → SQL Editor → New query → cole tudo → Run.
-- Pode rodar mais de uma vez sem problema.
-- ════════════════════════════════════════════════════════════════

-- Vendas lançadas manualmente no painel (aba Financeiro)
create table if not exists public.sales (
  id             bigint generated always as identity primary key,
  created_at     timestamptz not null default now(),
  sale_date      date        not null default current_date,
  product_id     bigint,
  product_name   text        not null,
  qty            integer     not null default 1 check (qty > 0),
  unit_cost      numeric(12,2) not null default 0 check (unit_cost >= 0),
  unit_price     numeric(12,2) not null default 0 check (unit_price >= 0),
  payment_method text        not null default 'pix',
  customer_name  text        not null default '',
  notes          text        not null default ''
);
create index if not exists sales_sale_date_idx on public.sales (sale_date desc);

-- Notinhas: quem está devendo (aba Notinhas)
create table if not exists public.debts (
  id             bigint generated always as identity primary key,
  created_at     timestamptz not null default now(),
  customer_name  text        not null,
  customer_phone text        not null default '',
  description    text        not null default '',
  purchase_date  date        not null default current_date,
  due_date       date,
  total          numeric(12,2) not null default 0 check (total >= 0),
  -- histórico de pagamentos: [{ "date": "2026-11-30", "amount": 50 }]
  payments       jsonb       not null default '[]'::jsonb,
  notes          text        not null default ''
);
create index if not exists debts_due_date_idx on public.debts (due_date);

-- Segurança: com RLS ligado e sem políticas, só o servidor (service key) acessa.
-- Ninguém consegue ler essas tabelas direto pelo navegador.
alter table public.sales enable row level security;
alter table public.debts enable row level security;
