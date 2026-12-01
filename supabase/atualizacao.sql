-- ════════════════════════════════════════════════════════════════
-- ALLURI — Atualização: caixa da empresa + custo nas notinhas
--
-- 1) Movimentações do caixa na tabela de retiradas, com 3 tipos:
--    retirada (sócia tirou dinheiro), aporte (sócia investiu do
--    próprio bolso) e despesa (gasto da empresa: embalagem, frete...).
-- 2) Notinhas guardam o custo e a venda ligada no Financeiro.
--
-- Como usar: Supabase → SQL Editor → New query → cole tudo → Run.
-- Pode rodar mais de uma vez sem problema. Não apaga nada.
-- ════════════════════════════════════════════════════════════════

-- 1) Caixa
alter table public.withdrawals add column if not exists kind text not null default 'retirada';
alter table public.withdrawals alter column partner drop not null;

alter table public.withdrawals drop constraint if exists withdrawals_partner_check;
alter table public.withdrawals add constraint withdrawals_partner_check
  check (partner is null or partner in ('brenda', 'anna'));

alter table public.withdrawals drop constraint if exists withdrawals_kind_check;
alter table public.withdrawals add constraint withdrawals_kind_check
  check (kind in ('retirada', 'aporte', 'despesa') and (kind = 'despesa' or partner is not null));

-- 2) Notinhas com custo
alter table public.debts add column if not exists cost numeric(12,2) not null default 0;
alter table public.debts add column if not exists sale_id bigint;
