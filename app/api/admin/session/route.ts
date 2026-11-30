import { NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth'

export const dynamic = 'force-dynamic'

// Diz ao painel se já existe uma sessão válida (para não pedir login de novo)
export async function GET(req: NextRequest) {
  const ok = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value)
  return NextResponse.json({ authenticated: ok })
}
