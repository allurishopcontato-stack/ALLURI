import { NextRequest, NextResponse } from 'next/server'
import { isAdminRequest } from '@/lib/auth'
import {
  Table,
  dbList,
  dbInsert,
  dbUpdate,
  dbDelete,
  errorResponse,
  parseId,
  sanitizeSale,
  sanitizeDebt,
  sanitizeWithdrawal,
} from '@/lib/finance'

// Gera os handlers de /api/admin/sales e /api/admin/debts.
// Todas exigem sessão de admin (middleware + checagem aqui).

const sanitizers = { sales: sanitizeSale, debts: sanitizeDebt, withdrawals: sanitizeWithdrawal }

const unauthorized = () => NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })

async function readBody(req: NextRequest): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => null)
  return body && typeof body === 'object' && !Array.isArray(body) ? body : {}
}

export function collectionHandlers(table: Table) {
  return {
    async GET(req: NextRequest) {
      if (!(await isAdminRequest(req))) return unauthorized()
      try {
        return NextResponse.json(await dbList(table))
      } catch (err) {
        return errorResponse(err, `[GET /api/admin/${table}]`)
      }
    },
    async POST(req: NextRequest) {
      if (!(await isAdminRequest(req))) return unauthorized()
      try {
        const row = sanitizers[table](await readBody(req))
        return NextResponse.json(await dbInsert(table, row))
      } catch (err) {
        return errorResponse(err, `[POST /api/admin/${table}]`)
      }
    },
  }
}

type Ctx = { params: { id: string } }

export function itemHandlers(table: Table) {
  return {
    async PUT(req: NextRequest, { params }: Ctx) {
      if (!(await isAdminRequest(req))) return unauthorized()
      try {
        const id = parseId(params.id)
        const row = sanitizers[table](await readBody(req))
        return NextResponse.json(await dbUpdate(table, id, row))
      } catch (err) {
        return errorResponse(err, `[PUT /api/admin/${table}]`)
      }
    },
    async DELETE(req: NextRequest, { params }: Ctx) {
      if (!(await isAdminRequest(req))) return unauthorized()
      try {
        await dbDelete(table, parseId(params.id))
        return NextResponse.json({ ok: true })
      } catch (err) {
        return errorResponse(err, `[DELETE /api/admin/${table}]`)
      }
    },
  }
}
