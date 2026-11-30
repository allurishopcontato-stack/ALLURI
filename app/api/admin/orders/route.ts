import { NextRequest, NextResponse } from 'next/server'
import { dbGetOrders } from '@/lib/supabase'
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  // Checagem extra além do middleware: esta rota expõe dados de clientes
  if (!(await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value))) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })
  }
  try {
    const orders = await dbGetOrders()
    return NextResponse.json(orders)
  } catch (err) {
    console.error('[GET /api/admin/orders]', err)
    return NextResponse.json([], { status: 500 })
  }
}
