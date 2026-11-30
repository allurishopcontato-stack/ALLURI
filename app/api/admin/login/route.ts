import { NextRequest, NextResponse } from 'next/server'
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  checkCredentials,
  createSessionToken,
} from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const { user, pass } = await req.json()
    if (typeof user !== 'string' || typeof pass !== 'string') {
      return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 })
    }

    const ok = await checkCredentials(user.trim(), pass)
    if (!ok) {
      // Atraso pequeno para dificultar tentativas em sequência
      await new Promise((r) => setTimeout(r, 800))
      return NextResponse.json({ error: 'Usuário ou senha incorretos.' }, { status: 401 })
    }

    const token = await createSessionToken()
    if (!token) {
      console.error('[admin login] ADMIN_SESSION_SECRET ausente ou curto demais')
      return NextResponse.json({ error: 'Servidor não configurado.' }, { status: 500 })
    }

    const res = NextResponse.json({ ok: true })
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: SESSION_MAX_AGE,
    })
    return res
  } catch (err) {
    console.error('[POST /api/admin/login]', err)
    return NextResponse.json({ error: 'Erro interno.' }, { status: 500 })
  }
}
