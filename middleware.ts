import { NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth'

// Rotas que exigem sessão de admin:
//  - tudo em /api/admin/* (exceto login/logout/session)
//  - /api/upload
//  - /api/products* para qualquer método que não seja GET (criar/editar/excluir)
function needsAuth(req: NextRequest): boolean {
  const { pathname } = req.nextUrl
  const method = req.method.toUpperCase()

  if (pathname.startsWith('/api/admin/')) {
    return !['/api/admin/login', '/api/admin/logout', '/api/admin/session'].includes(pathname)
  }
  if (pathname === '/api/upload' || pathname.startsWith('/api/upload/')) return true
  if (pathname === '/api/products' || pathname.startsWith('/api/products/')) {
    return method !== 'GET' && method !== 'HEAD'
  }
  return false
}

export async function middleware(req: NextRequest) {
  if (!needsAuth(req)) return NextResponse.next()

  const ok = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value)
  if (!ok) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/api/admin/:path*', '/api/upload/:path*', '/api/upload', '/api/products', '/api/products/:path*'],
}
