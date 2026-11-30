// Sessão de admin assinada com HMAC-SHA256.
// Usa só Web Crypto, então funciona tanto no middleware (Edge) quanto nas rotas (Node).

export const SESSION_COOKIE = 'alluri_admin'
export const SESSION_MAX_AGE = 60 * 60 * 8 // 8 horas

const enc = new TextEncoder()

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return toHex(await crypto.subtle.sign('HMAC', key, enc.encode(data)))
}

// Comparação em tempo constante (para strings de mesmo tamanho)
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

function getSecret(): string | null {
  const s = process.env.ADMIN_SESSION_SECRET
  return s && s.length >= 32 ? s : null
}

/** Confere usuário e senha contra as variáveis de ambiente. */
export async function checkCredentials(user: string, pass: string): Promise<boolean> {
  const expectedUser = process.env.ADMIN_USER || 'Admin'
  const expectedPass = process.env.ADMIN_PASSWORD
  const secret = getSecret()
  if (!expectedPass || !secret) return false // falha fechada se não configurado

  // Compara HMACs (mesmo tamanho) para não vazar o tamanho/conteúdo pelo tempo
  const [a, b, c, d] = await Promise.all([
    hmac(secret, user),
    hmac(secret, expectedUser),
    hmac(secret, pass),
    hmac(secret, expectedPass),
  ])
  const userOk = safeEqual(a, b)
  const passOk = safeEqual(c, d)
  return userOk && passOk
}

/** Cria o valor do cookie de sessão: "<expira>.<assinatura>" */
export async function createSessionToken(): Promise<string | null> {
  const secret = getSecret()
  if (!secret) return null
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE
  const payload = `admin.${exp}`
  return `${payload}.${await hmac(secret, payload)}`
}

/** Confere a sessão de admin de uma requisição (checagem extra além do middleware). */
export async function isAdminRequest(req: { cookies: { get(name: string): { value: string } | undefined } }) {
  return verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value)
}

/** Valida o cookie de sessão. */
export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  const secret = getSecret()
  if (!secret || !token) return false
  const parts = token.split('.')
  if (parts.length !== 3 || parts[0] !== 'admin') return false
  const exp = Number(parts[1])
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false
  const expected = await hmac(secret, `${parts[0]}.${parts[1]}`)
  return safeEqual(parts[2], expected)
}
