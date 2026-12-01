import { NextResponse } from 'next/server'
import { unstable_noStore as noStore } from 'next/cache'

// Acesso às tabelas `sales` e `debts` (ver supabase/financeiro.sql)

const SB_URL = process.env.SUPABASE_URL!
const SB_KEY = process.env.SUPABASE_SERVICE_KEY!

const headers = {
  apikey: SB_KEY,
  Authorization: `Bearer ${SB_KEY}`,
  'Content-Type': 'application/json',
  Prefer: 'return=representation',
}

export type Table = 'sales' | 'debts' | 'withdrawals'

// ─── Validação (nunca confiar no que vem do navegador) ─────────────

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function str(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}
function money(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v)
  if (!Number.isFinite(n) || n < 0) return 0
  return Math.round(Math.min(n, 99_999_999) * 100) / 100
}
function date(v: unknown): string | null {
  if (typeof v !== 'string' || !DATE_RE.test(v)) return null
  const d = new Date(`${v}T12:00:00Z`)
  return Number.isNaN(d.getTime()) ? null : v
}
function today(): string {
  // Data de hoje no fuso de Brasília
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}

const PAY_METHODS = ['pix', 'dinheiro', 'cartao', 'fiado', 'outro']

export class ValidationError extends Error {}

export function sanitizeSale(b: Record<string, unknown>) {
  const product_name = str(b.product_name, 200)
  if (!product_name) throw new ValidationError('Informe o produto.')
  const qty = Math.floor(Number(b.qty))
  if (!Number.isFinite(qty) || qty < 1 || qty > 99999) throw new ValidationError('Quantidade inválida.')
  const pid = Number(b.product_id)
  const pay = str(b.payment_method, 20)
  return {
    sale_date: date(b.sale_date) ?? today(),
    product_id: Number.isFinite(pid) && pid > 0 ? pid : null,
    product_name,
    qty,
    unit_cost: money(b.unit_cost),
    unit_price: money(b.unit_price),
    payment_method: PAY_METHODS.includes(pay) ? pay : 'outro',
    customer_name: str(b.customer_name, 200),
    notes: str(b.notes, 1000),
  }
}

export function sanitizeDebt(b: Record<string, unknown>) {
  const customer_name = str(b.customer_name, 200)
  if (!customer_name) throw new ValidationError('Informe o nome do cliente.')
  const rawPayments = Array.isArray(b.payments) ? b.payments.slice(0, 500) : []
  const payments = rawPayments
    .map((p) => {
      const o = (p ?? {}) as Record<string, unknown>
      return { date: date(o.date) ?? today(), amount: money(o.amount) }
    })
    .filter((p) => p.amount > 0)
  const row: Record<string, unknown> = {
    customer_name,
    customer_phone: str(b.customer_phone, 30),
    description: str(b.description, 1000),
    purchase_date: date(b.purchase_date) ?? today(),
    due_date: date(b.due_date),
    total: money(b.total),
    payments,
    notes: str(b.notes, 1000),
  }
  // Colunas novas (supabase/atualizacao.sql): só envia quando usadas, para continuar
  // funcionando mesmo antes de o SQL de atualização ser rodado
  const cost = money(b.cost)
  const saleId = Number(b.sale_id)
  if (cost > 0 || b.cost === 0 || b.cost === '0') row.cost = cost
  if (Number.isInteger(saleId) && saleId > 0) row.sale_id = saleId
  else if (b.sale_id === null && 'sale_id' in b) row.sale_id = null
  return row
}

export const PARTNERS = ['brenda', 'anna']

// Movimentações do caixa: retirada de sócia, aporte (sócia investiu do próprio bolso) ou despesa da empresa
export const MOVE_KINDS = ['retirada', 'aporte', 'despesa']

export function sanitizeWithdrawal(b: Record<string, unknown>) {
  const kind = str(b.kind, 20).toLowerCase() || 'retirada'
  if (!MOVE_KINDS.includes(kind)) throw new ValidationError('Tipo de movimentação inválido.')
  const partner = str(b.partner, 20).toLowerCase()
  if (kind !== 'despesa' && !PARTNERS.includes(partner)) throw new ValidationError('Escolha a sócia.')
  const amount = money(b.amount)
  if (!amount) throw new ValidationError('Informe o valor.')
  const notes = str(b.notes, 1000)
  if (kind === 'despesa' && !notes) throw new ValidationError('Descreva a despesa.')
  const row: Record<string, unknown> = {
    partner: kind === 'despesa' ? null : partner,
    amount,
    withdrawal_date: date(b.withdrawal_date) ?? today(),
    notes,
  }
  // "retirada" é o padrão da coluna; só envia o tipo quando é aporte/despesa,
  // para retiradas funcionarem mesmo antes do SQL de atualização
  // (kind_explicit: ao editar algo que era aporte/despesa e virou retirada, o tipo precisa ser gravado)
  if (kind !== 'retirada' || b.kind_explicit === true) row.kind = kind
  return row
}

export function parseId(raw: string): number {
  const id = Number(raw)
  if (!Number.isInteger(id) || id <= 0) throw new ValidationError('ID inválido.')
  return id
}

// ─── CRUD genérico ─────────────────────────────────────────────────

const ORDER: Record<Table, string> = {
  sales: 'sale_date.desc,id.desc',
  debts: 'id.desc',
  withdrawals: 'withdrawal_date.desc,id.desc',
}

class SupabaseError extends Error {}

async function check(res: Response) {
  if (!res.ok) throw new SupabaseError(await res.text())
}

export async function dbList(table: Table) {
  noStore()
  const res = await fetch(`${SB_URL}/rest/v1/${table}?select=*&order=${ORDER[table]}`, {
    headers,
    cache: 'no-store',
  })
  await check(res)
  return res.json()
}

export async function dbInsert(table: Table, row: object) {
  const res = await fetch(`${SB_URL}/rest/v1/${table}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(row),
  })
  await check(res)
  const [created] = await res.json()
  return created
}

export async function dbUpdate(table: Table, id: number, row: object) {
  const res = await fetch(`${SB_URL}/rest/v1/${table}?id=eq.${id}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(row),
  })
  await check(res)
  const [updated] = await res.json()
  if (!updated) throw new ValidationError('Registro não encontrado.')
  return updated
}

export async function dbDelete(table: Table, id: number) {
  const res = await fetch(`${SB_URL}/rest/v1/${table}?id=eq.${id}`, {
    method: 'DELETE',
    headers: { ...headers, Prefer: 'return=minimal' },
  })
  await check(res)
}

// ─── Respostas de erro ─────────────────────────────────────────────

export function errorResponse(err: unknown, tag: string) {
  if (err instanceof ValidationError) {
    return NextResponse.json({ error: err.message }, { status: 400 })
  }
  const msg = err instanceof Error ? err.message : String(err)
  // Coluna nova ainda não criada (falta rodar supabase/caixa.sql) ou restrição antiga
  if (/PGRST204|Could not find the '.*' column|column .* does not exist|42703|withdrawals_partner_check|23502/i.test(msg)) {
    return NextResponse.json(
      { error: 'Falta rodar o SQL de atualização no Supabase (supabase/atualizacao.sql).', code: 'setup_update' },
      { status: 503 },
    )
  }
  if (/PGRST205|42P01|does not exist|Could not find the table/i.test(msg)) {
    return NextResponse.json(
      { error: 'As tabelas do financeiro ainda não foram criadas no Supabase.', code: 'setup' },
      { status: 503 },
    )
  }
  console.error(tag, err)
  return NextResponse.json({ error: 'Erro no servidor. Tente novamente.' }, { status: 500 })
}
